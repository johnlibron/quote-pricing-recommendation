# Architecture

How the quote-pricing demo is built and why. For running it, see the [README](../README.md).

## Overview

```text
┌──────────────── Browser ────────────────┐
│ Next.js app (React 19, TanStack Query)  │
│ Quote form · charts · feedback · history│
└───────────────┬─────────────────────────┘
                │ JSON over HTTP, validated with Zod
                ▼
┌──────────────── FastAPI ────────────────┐        ┌──────────────────────┐
│ /recommendations  ──► recommender ──────┼──────► │ WinModel (pickle)    │
│ /past-quotes, /feedback, /model         │        │ trained by app.train │
└───────────────┬─────────────────────────┘        └──────────▲───────────┘
                │ SQLAlchemy                                  │ fit on
                ▼                                             │
        SQLite: recommendations, feedback          synthetic quote history
```

1. **Train.** `app.train` generates 20,000 past quotes from a hidden market, fits the win-probability model and saves it. The Docker image does this at build time. Locally, the API trains one on first start if none exists.
2. **Recommend.** For a new job, the recommender scores a grid of prices, picks one and logs the result with the model version.
3. **Learn.** Feedback (accepted, or the expert's price with a trust rating) is stored against the recommendation. That is the data a real team would use to retrain and audit the model.

## The synthetic market

`app/synthetic.py` and `app/catalog.py` define a made-up market so the demo needs no real data:

- A **fair fee** that depends on property type, region, state, property value and rush turnaround (2 days or less).
- Past quotes priced **around** the fair fee with log-normal noise. That inconsistency is what lets a model learn how price changes the odds.
- A **true win chance** per client type: `sigmoid(base + rush − sensitivity × ln(price / fair))`. Banks accept fair quotes readily but walk away quickly when the price rises. Private clients care less about the exact fee.

The model only ever sees the generated rows (job details, price, won or lost), never these formulas. Because the truth is known, the API can report something a real system can't: how far its predictions sit from the true win chance (about 5 points on average).

## The model

| Choice | Why |
|---|---|
| `HistGradientBoostingClassifier` | Handles categorical features natively and captures interactions (client × region × price) without hand-built features. Trains in about two seconds. |
| Price as `log(price / segment median)` | Puts a $400 house quote and an $800 rural quote on the same scale, so the model learns "how far above typical" rather than raw dollars. |
| Segment = property type × region | The median past fee anchors both the feature and the price grid. Segments under 150 quotes fall back to the overall median and are flagged as thin. |
| Monotonic constraint on price | A dearer quote can never look more winnable. Without it, trees can learn small upticks from noise, and the "highest price that meets the target" search would misbehave. |
| Sigmoid (Platt) calibration, 3-fold | The recommendation compares probabilities to a target, so a predicted 70% has to mean about 70%. Isotonic calibration was tried first. It scored the same but turned the curve into visible steps, so sigmoid was kept. |
| Hold-out metrics | AUC for ranking, Brier score against always guessing the base rate, log loss, and error against the true probability. |
| Calibration points | Held-out quotes are grouped into ten bins of predicted win chance; each bin's average prediction is stored against its actual win rate (bins under 20 quotes are dropped). The How it works page plots them against the diagonal. |

## Choosing the price

`app/recommender.py`:

1. Build a price grid from 0.5× to 2× the segment median in $5 steps.
2. Predict the win chance at each price. The curve is non-increasing by construction.
3. **Recommended price** = the highest price whose win chance is at least the target. If no price reaches it, return the most winnable price and set `target_met: false`.
4. **Revenue-maximising price** = argmax of price × win chance, returned alongside so the user sees the volume-versus-margin trade-off.

The whole curve is returned, so the UI can chart it without a second call.

## Past quotes

The training history isn't stored. The model records the row count and seed it was trained with, and `PastQuotes.for_model` regenerates exactly the same 20,000 rows when the API starts. Each row's typical fee is the same anchor the model used (the segment median, or the overall median for a thin segment), so the "vs typical" column and the price bands show the feature the model learns from.

Totals and price bands follow the client, property, region and state filters but ignore the outcome filter. A win rate over only won quotes would always be 100%.

The model file also carries a format number. When a saved model is older than the code (for example one saved before calibration points existed), the API retrains instead of loading it.

## API and storage

- FastAPI with Pydantic models. Category fields are `Literal` types built from the catalogue, so an unknown region is a `422` before any model code runs.
- `create_app(settings)` builds the app, so tests get their own SQLite file and a small pre-trained model.
- Two tables: `recommendations` (inputs as JSON, target, price, win chance, segment, model version) and `feedback` (accepted, expert price, trust 1–5, reason). An override without a price is rejected.
- SQLite drops time zones, so stored times are read back as UTC before they're serialised.

## Web app

- Four client-rendered pages, in the order of the demo: **Past quotes**, **How it works**, **Price a quote** and **History**. TanStack Query handles fetching, mutations and cache invalidation (saving feedback refreshes History).
- Every API response is parsed with Zod, so a contract drift fails loudly at the edge instead of deep in a component.
- The charts are hand-written SVG (no chart library): one series per chart and one y-axis each. Win chance and expected revenue are separate charts rather than a dual-axis plot. Each chart has a crosshair tooltip that snaps to the nearest price, line-style markers with a legend, and a "Show as a table" view. The price-band bar chart has a tooltip per bar and the calibration chart one per point; both also have a table view.

## Tests

| Layer | What's covered |
|---|---|
| pytest (27) | Reproducible data; the model beats the baseline and stays near the true market; the curve never rises with price; a higher target never gives a higher price; thin-segment fallback; an older saved model is retrained; calibration stays near the diagonal; past-quote filters, paging and bands; every endpoint, including validation, 404 and UTC times |
| Jest + RTL (13) | Form submission, target and thin-data messages, chart tables, the feedback payload, past-quote filters and paging, API error messages and schema rejection |
| Playwright (1) | The whole demo flow against the real API and web app; it also records the demo video |

## What a production version would add

- Train on real quote outcomes from a warehouse, with model artefacts in object storage and a version registry.
- Join actual won or lost outcomes back to each recommendation, and correct for the bias the model introduces once it starts setting prices (keep some price exploration).
- Postgres with migrations instead of SQLite and `create_all`.
- Authentication, per-user feedback, and monitoring of calibration drift.
