import logging
from contextlib import asynccontextmanager
from typing import Annotated, Literal

from fastapi import APIRouter, Depends, FastAPI, HTTPException, Query, Request
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app import catalog, model, recommender, schemas
from app.config import Settings, settings
from app.db import Feedback, RecommendationLog, make_sessionmaker
from app.past_quotes import PastQuotes

log = logging.getLogger("quote_pricing")


def load_or_train(config: Settings) -> model.WinModel:
    if config.model_path.exists():
        saved = model.WinModel.load(config.model_path)
        if getattr(saved, "format", 1) == model.MODEL_FORMAT:
            return saved
        log.warning("Saved model is an older format; retraining")
    else:
        log.warning("No model at %s; training one now", config.model_path)
    trained = model.train(config.training_rows, config.training_seed)
    trained.save(config.model_path)
    return trained


def get_model(request: Request) -> model.WinModel:
    return request.app.state.model


def get_session(request: Request):
    with request.app.state.sessionmaker() as session:
        yield session


def get_past_quotes(request: Request) -> PastQuotes:
    return request.app.state.past_quotes


ModelDep = Annotated[model.WinModel, Depends(get_model)]
PastQuotesDep = Annotated[PastQuotes, Depends(get_past_quotes)]
SessionDep = Annotated[Session, Depends(get_session)]

router = APIRouter(prefix="/api/v1")


@router.get("/options", response_model=schemas.OptionsOut)
def options():
    return schemas.OptionsOut(
        client_types=catalog.CLIENT_TYPES,
        property_types=catalog.PROPERTY_TYPES,
        regions=catalog.REGIONS,
        states=catalog.STATES,
    )


@router.get("/model", response_model=schemas.ModelInfoOut)
def model_info(win_model: ModelDep):
    segments = [
        schemas.SegmentOut(
            property_type=ptype,
            region=region,
            median_price=win_model.segment_medians.get((ptype, region)),
            quotes=win_model.segment_sizes.get((ptype, region), 0),
            thin=win_model.segment_sizes.get((ptype, region), 0) < model.THIN_SEGMENT,
        )
        for ptype in catalog.PROPERTY_TYPES
        for region in catalog.REGIONS
    ]
    return schemas.ModelInfoOut(
        version=win_model.version,
        trained_at=win_model.trained_at,
        algorithm="Gradient-boosted trees (monotonic in price) with sigmoid (Platt) calibration",
        features=model.FEATURES,
        metrics=win_model.metrics,
        thin_segment_threshold=model.THIN_SEGMENT,
        segments=segments,
        calibration=win_model.calibration,
    )


@router.get("/past-quotes", response_model=schemas.PastQuotesOut)
def past_quotes(
    data: PastQuotesDep,
    client_type: schemas.ClientType | None = None,
    property_type: schemas.PropertyType | None = None,
    region: schemas.Region | None = None,
    state: schemas.State | None = None,
    outcome: Literal["won", "lost"] | None = None,
    page: Annotated[int, Query(ge=1)] = 1,
    per_page: Annotated[int, Query(ge=1, le=100)] = 25,
):
    filters = {
        "client_type": client_type,
        "property_type": property_type,
        "region": region,
        "state": state,
    }
    return data.query(filters, outcome, page, per_page)


@router.post("/recommendations", response_model=schemas.RecommendationOut, status_code=201)
def create_recommendation(
    body: schemas.QuoteRequest,
    win_model: ModelDep,
    session: SessionDep,
):
    inputs = body.model_dump(exclude={"target_win_rate"})
    result = recommender.recommend(win_model, model.QuoteFeatures(**inputs), body.target_win_rate)
    entry = RecommendationLog(
        model_version=win_model.version,
        inputs=inputs,
        target_win_rate=body.target_win_rate,
        recommended_price=result.recommended_price,
        predicted_win_probability=result.predicted_win_probability,
        target_met=result.target_met,
        revenue_max_price=result.revenue_max_price,
        segment_median=result.segment_median,
        segment_size=result.segment_size,
    )
    session.add(entry)
    session.commit()
    return schemas.RecommendationOut(
        id=entry.id,
        model_version=win_model.version,
        recommended_price=result.recommended_price,
        predicted_win_probability=result.predicted_win_probability,
        target_win_rate=result.target_win_rate,
        target_met=result.target_met,
        revenue_max_price=result.revenue_max_price,
        revenue_max_win_probability=result.revenue_max_win_probability,
        segment_median=result.segment_median,
        segment_size=result.segment_size,
        thin_segment=result.thin_segment,
        curve=[schemas.CurvePoint(**vars(p)) for p in result.curve],
    )


@router.get("/recommendations", response_model=schemas.HistoryOut)
def history(session: SessionDep, limit: Annotated[int, Query(ge=1, le=200)] = 50):
    items = session.scalars(
        select(RecommendationLog).order_by(RecommendationLog.created_at.desc()).limit(limit)
    ).all()
    total = session.scalar(select(func.count(RecommendationLog.id)))
    with_feedback = session.scalar(select(func.count(func.distinct(Feedback.recommendation_id))))
    accepted = session.scalar(select(func.count(Feedback.id)).where(Feedback.accepted.is_(True)))
    overrides = session.execute(
        select(Feedback.expert_price, RecommendationLog.recommended_price)
        .join(RecommendationLog)
        .where(Feedback.accepted.is_(False), Feedback.expert_price.is_not(None))
    ).all()
    average_override = (
        round(sum((e - r) / r for e, r in overrides) / len(overrides) * 100, 1) if overrides else None
    )
    return schemas.HistoryOut(
        stats=schemas.HistoryStats(
            recommendations=total,
            with_feedback=with_feedback,
            accepted=accepted,
            average_override_percent=average_override,
        ),
        items=items,
    )


@router.post(
    "/recommendations/{recommendation_id}/feedback",
    response_model=schemas.FeedbackOut,
    status_code=201,
)
def create_feedback(recommendation_id: str, body: schemas.FeedbackIn, session: SessionDep):
    if session.get(RecommendationLog, recommendation_id) is None:
        raise HTTPException(404, "Recommendation not found")
    feedback = Feedback(recommendation_id=recommendation_id, **body.model_dump())
    session.add(feedback)
    session.commit()
    return feedback


def create_app(config: Settings = settings) -> FastAPI:
    @asynccontextmanager
    async def lifespan(app: FastAPI):
        app.state.model = load_or_train(config)
        app.state.past_quotes = PastQuotes.for_model(app.state.model)
        app.state.sessionmaker = make_sessionmaker(config.database_url)
        yield

    app = FastAPI(
        title="Quote pricing recommendation API",
        version="1.0.0",
        description="Recommends a fee for a property valuation quote from a win-probability model.",
        lifespan=lifespan,
    )
    app.add_middleware(
        CORSMiddleware,
        allow_origins=config.cors_origins,
        allow_methods=["GET", "POST"],
        allow_headers=["Content-Type"],
    )

    @app.get("/up", include_in_schema=False)
    def up():
        return {"status": "ok"}

    app.include_router(router)
    return app


app = create_app()
