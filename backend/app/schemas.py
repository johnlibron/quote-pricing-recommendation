from datetime import UTC, datetime
from typing import Annotated, Literal

from pydantic import AfterValidator, BaseModel, ConfigDict, Field, model_validator

from app import catalog

ClientType = Literal[*catalog.CLIENT_TYPES]
PropertyType = Literal[*catalog.PROPERTY_TYPES]
Region = Literal[*catalog.REGIONS]
State = Literal[*catalog.STATES]

# SQLite drops the timezone; every stored time is UTC.
UtcDatetime = Annotated[datetime, AfterValidator(lambda d: d if d.tzinfo else d.replace(tzinfo=UTC))]


class QuoteRequest(BaseModel):
    client_type: ClientType = Field(examples=["Major bank"])
    property_type: PropertyType = Field(examples=["House"])
    region: Region = Field(examples=["Metro"])
    state: State = Field(examples=["NSW"])
    property_value: float = Field(gt=50_000, le=20_000_000, examples=[950_000])
    turnaround_days: int = Field(ge=1, le=10, examples=[5])
    target_win_rate: float = Field(ge=0.05, le=0.99, examples=[0.7])


class CurvePoint(BaseModel):
    price: float
    win_probability: float
    expected_revenue: float


class RecommendationOut(BaseModel):
    id: str
    model_version: str
    recommended_price: float
    predicted_win_probability: float
    target_win_rate: float
    target_met: bool
    revenue_max_price: float
    revenue_max_win_probability: float
    segment_median: float
    segment_size: int
    thin_segment: bool
    curve: list[CurvePoint]


class FeedbackIn(BaseModel):
    accepted: bool
    expert_price: float | None = Field(None, gt=0, le=100_000)
    trust_rating: int | None = Field(None, ge=1, le=5)
    reason: str | None = Field(None, max_length=500)

    @model_validator(mode="after")
    def price_when_overridden(self):
        if not self.accepted and self.expert_price is None:
            raise ValueError("expert_price is required when the recommendation is not accepted")
        return self


class FeedbackOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    created_at: UtcDatetime
    accepted: bool
    expert_price: float | None
    trust_rating: int | None
    reason: str | None


class LogEntry(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    created_at: UtcDatetime
    model_version: str
    inputs: dict
    target_win_rate: float
    recommended_price: float
    predicted_win_probability: float
    target_met: bool
    revenue_max_price: float
    segment_median: float
    segment_size: int
    feedback: list[FeedbackOut]


class HistoryStats(BaseModel):
    recommendations: int
    with_feedback: int
    accepted: int
    average_override_percent: float | None


class HistoryOut(BaseModel):
    stats: HistoryStats
    items: list[LogEntry]


class OptionsOut(BaseModel):
    client_types: list[str]
    property_types: list[str]
    regions: list[str]
    states: list[str]


class SegmentOut(BaseModel):
    property_type: str
    region: str
    median_price: float | None
    quotes: int
    thin: bool


class CalibrationPoint(BaseModel):
    predicted: float
    actual: float
    quotes: int


class PastQuote(BaseModel):
    id: int
    client_type: str
    property_type: str
    region: str
    state: str
    property_value: float
    turnaround_days: int
    price: float
    typical_fee: float
    price_vs_typical: float
    won: bool


class PastQuoteSummary(BaseModel):
    quotes: int
    win_rate: float | None
    median_price: float | None


class PriceBand(BaseModel):
    label: str
    quotes: int
    win_rate: float | None


class PastQuotesOut(BaseModel):
    total: int
    page: int
    per_page: int
    summary: PastQuoteSummary
    bands: list[PriceBand]
    items: list[PastQuote]


class ModelInfoOut(BaseModel):
    version: str
    trained_at: str
    algorithm: str
    features: list[str]
    metrics: dict[str, float]
    thin_segment_threshold: int
    segments: list[SegmentOut]
    calibration: list[CalibrationPoint]
