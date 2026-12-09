"""Generates a history of past quotes: what was asked for, the fee quoted, and whether it was won."""

from dataclasses import dataclass

import numpy as np

from app import catalog


@dataclass(frozen=True)
class QuoteHistory:
    client_type: np.ndarray
    property_type: np.ndarray
    region: np.ndarray
    state: np.ndarray
    property_value: np.ndarray
    turnaround_days: np.ndarray
    price: np.ndarray
    won: np.ndarray

    def __len__(self) -> int:
        return len(self.price)


def fair_fee(property_type, region, state, property_value, turnaround_days):
    """The fee the made-up market treats as fair. Works on scalars or numpy arrays."""
    base = np.vectorize(catalog.BASE_FEE.get)(property_type)
    typical = np.vectorize(catalog.TYPICAL_VALUE.get)(property_type)
    region_f = np.vectorize(catalog.REGION_FACTOR.get)(region)
    state_f = np.vectorize(catalog.STATE_FACTOR.get)(state)
    value_f = np.clip(1 + 0.22 * np.log2(np.asarray(property_value) / typical), 0.8, 1.9)
    rush_f = np.where(np.asarray(turnaround_days) <= 2, 1.25, 1.0)
    return base * region_f * state_f * value_f * rush_f


def true_win_probability(client_type, price, fair, turnaround_days):
    base = np.vectorize(catalog.CLIENT_BASE_LOGIT.get)(client_type)
    sensitivity = np.vectorize(catalog.CLIENT_PRICE_SENSITIVITY.get)(client_type)
    rush_bonus = np.where(np.asarray(turnaround_days) <= 2, 0.3, 0.0)
    logit = base + rush_bonus - sensitivity * np.log(np.asarray(price) / fair)
    return 1 / (1 + np.exp(-logit))


def generate(n: int = 20_000, seed: int = 7) -> QuoteHistory:
    rng = np.random.default_rng(seed)
    client_type = rng.choice(catalog.CLIENT_TYPES, n, p=[0.32, 0.18, 0.2, 0.2, 0.1])
    property_type = rng.choice(catalog.PROPERTY_TYPES, n, p=[0.45, 0.25, 0.15, 0.08, 0.07])
    region = rng.choice(catalog.REGIONS, n, p=[0.68, 0.25, 0.07])
    state = rng.choice(catalog.STATES, n, p=[0.3, 0.26, 0.2, 0.1, 0.07, 0.03, 0.02, 0.02])
    typical = np.vectorize(catalog.TYPICAL_VALUE.get)(property_type)
    property_value = np.round(typical * rng.lognormal(0, 0.45, n), -3)
    turnaround_days = rng.choice(
        np.arange(1, 11), n, p=[0.06, 0.1, 0.18, 0.16, 0.2, 0.1, 0.1, 0.04, 0.03, 0.03]
    )

    fair = fair_fee(property_type, region, state, property_value, turnaround_days)
    # Past quoters priced inconsistently, which is what lets a model learn how price moves the odds.
    quoted = fair * rng.lognormal(0, 0.2, n)
    price = np.maximum(catalog.PRICE_STEP, np.round(quoted / catalog.PRICE_STEP) * catalog.PRICE_STEP)
    won = rng.random(n) < true_win_probability(client_type, price, fair, turnaround_days)

    return QuoteHistory(
        client_type=client_type,
        property_type=property_type,
        region=region,
        state=state,
        property_value=property_value,
        turnaround_days=turnaround_days,
        price=price,
        won=won,
    )
