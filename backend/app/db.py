"""The recommendation log: every price the service suggested, and what people thought of it."""

import uuid
from datetime import UTC, datetime
from pathlib import Path

from sqlalchemy import JSON, ForeignKey, String, create_engine
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column, relationship, sessionmaker


class Base(DeclarativeBase):
    pass


def _now() -> datetime:
    return datetime.now(UTC)


class RecommendationLog(Base):
    __tablename__ = "recommendations"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    created_at: Mapped[datetime] = mapped_column(default=_now, index=True)
    model_version: Mapped[str] = mapped_column(String(50))
    inputs: Mapped[dict] = mapped_column(JSON)
    target_win_rate: Mapped[float]
    recommended_price: Mapped[float]
    predicted_win_probability: Mapped[float]
    target_met: Mapped[bool]
    revenue_max_price: Mapped[float]
    segment_median: Mapped[float]
    segment_size: Mapped[int]

    feedback: Mapped[list["Feedback"]] = relationship(
        back_populates="recommendation", order_by="Feedback.created_at", lazy="selectin"
    )


class Feedback(Base):
    __tablename__ = "feedback"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    recommendation_id: Mapped[str] = mapped_column(ForeignKey("recommendations.id"), index=True)
    created_at: Mapped[datetime] = mapped_column(default=_now)
    accepted: Mapped[bool]
    expert_price: Mapped[float | None]
    trust_rating: Mapped[int | None]
    reason: Mapped[str | None] = mapped_column(String(500))

    recommendation: Mapped[RecommendationLog] = relationship(back_populates="feedback")


def make_sessionmaker(database_url: str) -> sessionmaker:
    if database_url.startswith("sqlite:///"):
        Path(database_url.removeprefix("sqlite:///")).parent.mkdir(parents=True, exist_ok=True)
    engine = create_engine(database_url, connect_args={"check_same_thread": False})
    Base.metadata.create_all(engine)
    return sessionmaker(engine, expire_on_commit=False)
