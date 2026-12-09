"""Browse the synthetic quote history the model was trained on."""

from dataclasses import dataclass

import numpy as np

from app import synthetic
from app.model import WinModel

BANDS = [
    ("Below −20%", 0.0, 0.8),
    ("−20 to −10%", 0.8, 0.9),
    ("−10 to 0%", 0.9, 1.0),
    ("0 to +10%", 1.0, 1.1),
    ("+10 to +20%", 1.1, 1.2),
    ("+20 to +30%", 1.2, 1.3),
    ("+30 to +40%", 1.3, 1.4),
    ("Above +40%", 1.4, float("inf")),
]


@dataclass(frozen=True)
class PastQuotes:
    history: synthetic.QuoteHistory
    typical_fee: np.ndarray

    @classmethod
    def for_model(cls, model: WinModel) -> "PastQuotes":
        history = synthetic.generate(model.training_rows, model.training_seed)
        typical = np.array(
            [model.anchor(t, r) for t, r in zip(history.property_type, history.region, strict=True)]
        )
        return cls(history, typical)

    def query(self, filters: dict[str, str | None], outcome: str | None, page: int, per_page: int):
        h = self.history
        mask = np.ones(len(h), dtype=bool)
        for name, value in filters.items():
            if value:
                mask &= getattr(h, name) == value
        ratio = h.price / self.typical_fee

        summary = {
            "quotes": int(mask.sum()),
            "win_rate": round(float(h.won[mask].mean()), 4) if mask.any() else None,
            "median_price": float(np.median(h.price[mask])) if mask.any() else None,
        }
        bands = []
        for label, low, high in BANDS:
            in_band = mask & (ratio >= low) & (ratio < high)
            count = int(in_band.sum())
            bands.append(
                {
                    "label": label,
                    "quotes": count,
                    "win_rate": round(float(h.won[in_band].mean()), 4) if count else None,
                }
            )

        if outcome:
            mask &= h.won == (outcome == "won")
        rows = np.flatnonzero(mask)
        start = (page - 1) * per_page
        items = [
            {
                "id": int(i) + 1,
                "client_type": str(h.client_type[i]),
                "property_type": str(h.property_type[i]),
                "region": str(h.region[i]),
                "state": str(h.state[i]),
                "property_value": float(h.property_value[i]),
                "turnaround_days": int(h.turnaround_days[i]),
                "price": float(h.price[i]),
                "typical_fee": float(self.typical_fee[i]),
                "price_vs_typical": round(float(ratio[i]) - 1, 4),
                "won": bool(h.won[i]),
            }
            for i in rows[start : start + per_page]
        ]
        return {
            "total": int(len(rows)),
            "page": page,
            "per_page": per_page,
            "summary": summary,
            "bands": bands,
            "items": items,
        }
