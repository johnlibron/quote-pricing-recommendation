"""Turns win probabilities into a price: the highest fee that still meets the target win rate."""

from dataclasses import dataclass

import numpy as np

from app import catalog
from app.model import THIN_SEGMENT, QuoteFeatures, WinModel

GRID_LOW, GRID_HIGH = 0.5, 2.0


@dataclass(frozen=True)
class CurvePoint:
    price: float
    win_probability: float
    expected_revenue: float


@dataclass(frozen=True)
class Recommendation:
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


def price_grid(median: float) -> np.ndarray:
    step = catalog.PRICE_STEP
    low = max(step, np.floor(median * GRID_LOW / step) * step)
    high = np.ceil(median * GRID_HIGH / step) * step
    return np.arange(low, high + step, step)


def pick_price(prices: np.ndarray, probs: np.ndarray, target: float) -> tuple[int, bool]:
    """Index of the dearest price whose win probability meets the target, or of the most winnable
    price when nothing does. Probabilities fall as price rises."""
    meets = np.flatnonzero(probs >= target)
    if meets.size:
        return int(meets[-1]), True
    return int(np.argmax(probs)), False


def recommend(model: WinModel, quote: QuoteFeatures, target_win_rate: float) -> Recommendation:
    median, size = model.segment(quote)
    prices = price_grid(median)
    probs = model.win_probabilities(quote, prices)
    revenue = prices * probs

    chosen, met = pick_price(prices, probs, target_win_rate)
    best = int(np.argmax(revenue))

    return Recommendation(
        recommended_price=float(prices[chosen]),
        predicted_win_probability=round(float(probs[chosen]), 4),
        target_win_rate=target_win_rate,
        target_met=met,
        revenue_max_price=float(prices[best]),
        revenue_max_win_probability=round(float(probs[best]), 4),
        segment_median=median,
        segment_size=size,
        thin_segment=size < THIN_SEGMENT,
        curve=[
            CurvePoint(float(p), round(float(w), 4), round(float(r), 2))
            for p, w, r in zip(prices, probs, revenue, strict=True)
        ],
    )
