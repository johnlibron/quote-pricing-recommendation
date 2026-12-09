"""The win-probability model: given a quote's details and a price, how likely is the client to accept?"""

import pickle
from dataclasses import dataclass, field
from datetime import UTC, datetime
from pathlib import Path

import numpy as np
from sklearn.calibration import CalibratedClassifierCV
from sklearn.ensemble import HistGradientBoostingClassifier
from sklearn.metrics import brier_score_loss, log_loss, roc_auc_score
from sklearn.model_selection import train_test_split

from app import catalog, synthetic

CATEGORICAL = {
    "client_type": catalog.CLIENT_TYPES,
    "property_type": catalog.PROPERTY_TYPES,
    "region": catalog.REGIONS,
    "state": catalog.STATES,
}
FEATURES = [*CATEGORICAL, "log_property_value", "turnaround_days", "log_price_ratio"]
THIN_SEGMENT = 150
# Bump when WinModel gains fields, so an older saved model is retrained instead of loaded.
MODEL_FORMAT = 2


@dataclass(frozen=True)
class QuoteFeatures:
    client_type: str
    property_type: str
    region: str
    state: str
    property_value: float
    turnaround_days: int


@dataclass
class WinModel:
    classifier: CalibratedClassifierCV
    segment_medians: dict[tuple[str, str], float]
    segment_sizes: dict[tuple[str, str], int]
    global_median: float
    version: str
    trained_at: str
    training_rows: int
    training_seed: int
    metrics: dict[str, float] = field(default_factory=dict)
    calibration: list[dict[str, float]] = field(default_factory=list)
    format: int = MODEL_FORMAT

    def anchor(self, property_type: str, region: str) -> float:
        """The typical fee prices are measured against: the segment median, or the overall median
        when the segment is thin."""
        key = (property_type, region)
        if self.segment_sizes.get(key, 0) < THIN_SEGMENT:
            return self.global_median
        return self.segment_medians[key]

    def segment(self, quote: QuoteFeatures) -> tuple[float, int]:
        """The typical fee for this property type and region, and how many quotes it rests on."""
        size = self.segment_sizes.get((quote.property_type, quote.region), 0)
        return self.anchor(quote.property_type, quote.region), size

    def win_probabilities(self, quote: QuoteFeatures, prices: np.ndarray) -> np.ndarray:
        median, _ = self.segment(quote)
        n = len(prices)
        rows = _matrix(
            client_type=np.full(n, quote.client_type),
            property_type=np.full(n, quote.property_type),
            region=np.full(n, quote.region),
            state=np.full(n, quote.state),
            property_value=np.full(n, quote.property_value),
            turnaround_days=np.full(n, quote.turnaround_days),
            price_ratio=np.asarray(prices) / median,
        )
        probs = self.classifier.predict_proba(rows)[:, 1]
        # Guards the business rule against float noise between the three calibrated folds: a higher
        # price must never look more winnable.
        return np.minimum.accumulate(probs)

    def save(self, path: Path) -> None:
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_bytes(pickle.dumps(self))

    @staticmethod
    def load(path: Path) -> "WinModel":
        return pickle.loads(path.read_bytes())


def _codes(values: np.ndarray, categories: list[str]) -> np.ndarray:
    index = {name: i for i, name in enumerate(categories)}
    return np.array([index[v] for v in values], dtype=float)


def _matrix(
    *, client_type, property_type, region, state, property_value, turnaround_days, price_ratio
) -> np.ndarray:
    return np.column_stack(
        [
            _codes(client_type, catalog.CLIENT_TYPES),
            _codes(property_type, catalog.PROPERTY_TYPES),
            _codes(region, catalog.REGIONS),
            _codes(state, catalog.STATES),
            np.log(np.asarray(property_value, dtype=float)),
            np.asarray(turnaround_days, dtype=float),
            np.log(np.asarray(price_ratio, dtype=float)),
        ]
    )


def _segments(history: synthetic.QuoteHistory):
    medians, sizes = {}, {}
    for ptype in catalog.PROPERTY_TYPES:
        for region in catalog.REGIONS:
            mask = (history.property_type == ptype) & (history.region == region)
            sizes[(ptype, region)] = int(mask.sum())
            if mask.any():
                medians[(ptype, region)] = float(np.median(history.price[mask]))
    return medians, sizes, float(np.median(history.price))


def _calibration(y: np.ndarray, p: np.ndarray, bins: int = 10) -> list[dict[str, float]]:
    edges = np.linspace(0, 1, bins + 1)
    which = np.clip(np.digitize(p, edges[1:-1]), 0, bins - 1)
    points = []
    for b in range(bins):
        mask = which == b
        if mask.sum() >= 20:
            points.append(
                {
                    "predicted": round(float(p[mask].mean()), 4),
                    "actual": round(float(y[mask].mean()), 4),
                    "quotes": int(mask.sum()),
                }
            )
    return points


def train(rows: int = 20_000, seed: int = 7) -> WinModel:
    history = synthetic.generate(rows, seed)
    medians, sizes, global_median = _segments(history)
    anchors = {key: (medians[key] if sizes[key] >= THIN_SEGMENT else global_median) for key in sizes}
    price_ratio = history.price / np.array(
        [anchors[(t, r)] for t, r in zip(history.property_type, history.region, strict=True)]
    )
    X = _matrix(
        client_type=history.client_type,
        property_type=history.property_type,
        region=history.region,
        state=history.state,
        property_value=history.property_value,
        turnaround_days=history.turnaround_days,
        price_ratio=price_ratio,
    )
    y = history.won.astype(int)
    idx_train, idx_test = train_test_split(np.arange(len(y)), test_size=0.2, random_state=seed, stratify=y)

    booster = HistGradientBoostingClassifier(
        categorical_features=[True, True, True, True, False, False, False],
        # Price is the only feature with a known direction: dearer never means likelier to win.
        monotonic_cst=[0, 0, 0, 0, 0, 0, -1],
        max_iter=300,
        learning_rate=0.06,
        max_leaf_nodes=24,
        l2_regularization=1.0,
        random_state=seed,
    )
    classifier = CalibratedClassifierCV(booster, method="sigmoid", cv=3)
    classifier.fit(X[idx_train], y[idx_train])

    p_test = classifier.predict_proba(X[idx_test])[:, 1]
    fair = synthetic.fair_fee(
        history.property_type[idx_test],
        history.region[idx_test],
        history.state[idx_test],
        history.property_value[idx_test],
        history.turnaround_days[idx_test],
    )
    p_true = synthetic.true_win_probability(
        history.client_type[idx_test], history.price[idx_test], fair, history.turnaround_days[idx_test]
    )
    base_rate = float(y[idx_train].mean())
    metrics = {
        "training_rows": int(len(idx_train)),
        "test_rows": int(len(idx_test)),
        "win_rate": round(float(y.mean()), 4),
        "auc": round(float(roc_auc_score(y[idx_test], p_test)), 4),
        "brier": round(float(brier_score_loss(y[idx_test], p_test)), 4),
        "brier_baseline": round(float(brier_score_loss(y[idx_test], np.full(len(idx_test), base_rate))), 4),
        "log_loss": round(float(log_loss(y[idx_test], p_test)), 4),
        "mean_abs_error_vs_true_probability": round(float(np.mean(np.abs(p_test - p_true))), 4),
    }

    trained_at = datetime.now(UTC)
    return WinModel(
        classifier=classifier,
        segment_medians=medians,
        segment_sizes=sizes,
        global_median=global_median,
        training_rows=rows,
        training_seed=seed,
        version=f"1.1.0+seed{seed}.n{rows}",
        trained_at=trained_at.isoformat(timespec="seconds"),
        metrics=metrics,
        calibration=_calibration(y[idx_test], p_test),
    )
