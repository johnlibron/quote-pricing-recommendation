# Quote Pricing Recommendation

A small, end-to-end demo of a **quote-pricing recommendation service**: describe a property valuation job, pick how often you want quotes like it to be accepted, and the service recommends the fee. A machine-learning model estimates the chance of winning at every price. The service then picks the highest fee that still meets your target.

| Part | Stack |
|---|---|
| API | Python 3.12, FastAPI, scikit-learn, SQLAlchemy 2 (SQLite) |
| Web | Next.js 16, React 19, TypeScript 6, TanStack Query 5, Zod 4, Tailwind CSS 4 |
| Tests | pytest, Jest + React Testing Library, Playwright |

All the quote history is **synthetic**: a made-up market of client types, property types and regions. No real clients, prices or outcomes are used.

![The quote page: recommended fee, win-chance curve and expected-revenue curve](docs/screenshot-quote.png)

| Past quotes | How it works |
|---|---|
| ![Past quotes: filters, totals, win rate by price band and the quote table](docs/screenshot-past-quotes.png) | ![How it works: steps, model metrics and the calibration chart](docs/screenshot-how-it-works.png) |

## What it does

- **Show the data:** the Past quotes page lists the 20,000 synthetic quotes the model learns from, with filters, totals and a chart of the win rate by how far the fee was above or below the typical fee.
- **Recommend a fee:** returns the highest price whose predicted win chance meets the target, plus the price with the best expected revenue (price × win chance) for comparison.
- **Show the trade-off:** charts the win chance and expected revenue at every price from half to double the typical fee, with a crosshair tooltip and a table view.
- **Flag thin data:** when a property type and region have too little history, the price is anchored to the overall median and the UI warns the user to check it.
- **Log and learn:** every recommendation is stored with its inputs and model version. The person quoting can accept it, or give the price they would charge with a 1–5 trust rating. The History page totals acceptances and the average override.
- **Explain itself:** the How it works page shows the steps, the live model's metrics, a calibration chart (predicted against actual win rate on held-out quotes) and the segment medians.

## Demo

A walkthrough of the finished app, about two and a half minutes long, recorded by Playwright against the local stack. The orange dot is the mouse pointer; it shrinks on each click. It follows the live demo below: past quotes and the win rate by price band, the calibration check, pricing a quote at 70%, 90% and 50% targets, a private client, a thin segment, feedback, and the History page.

https://github.com/user-attachments/assets/de696096-98ed-4a3d-abc1-0c2420bea54f

The API on its own, in Swagger UI (about a minute): filtering past quotes, asking for a recommendation, and reading the model's metrics and calibration.

https://github.com/user-attachments/assets/1d7efe61-5375-44e7-957c-792e9841aac3

Both files are also in `docs/` ([`demo-web.mp4`](docs/demo-web.mp4), [`demo-api.mp4`](docs/demo-api.mp4)); `make demo` re-records them.

[`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) explains the model, the API and the design choices.

### Talking through it live

The story runs **past quotes → model → recommendation → feedback**, which is the order of the pages in the header.

1. **Past quotes: what we learn from.** 20,000 past jobs, each with the fee quoted and whether it was won. The chart is the key point: quotes priced more than 20% under the typical fee were won 92% of the time, and those more than 40% over only 31%. Filter to Private client to show a gentler slope: they care less about the fee.
2. **How it works: why the numbers can be trusted.** Walk the five steps, then the calibration chart. Held-out quotes predicted around 75% were actually won about 77% of the time. The points hug the diagonal, which is what makes a target win rate meaningful.
3. **Price a quote.** Keep the defaults (Major bank, House, Metro NSW, $950k, 5 days, 70%) and click **Recommend a price**. You get about $425 at a 70% win chance.
4. **Read the curve.** Hover the win-chance chart: cheap quotes are almost always won, and above the typical fee the chance drops fast. The dashed target line meets the curve at the recommended price.
5. **Volume or margin.** Point out **Best expected revenue** (about $375). It wins more often but earns less per quote; the target slider chooses where on that trade-off to sit. Set 90% and re-run: the price drops.
6. **Thin data.** Choose Vacant land, Remote. The amber warning explains why the price is less certain.
7. **Feedback.** Choose "No, I'd charge", enter a price and a trust rating, and save. Open **History** to see it logged next to the recommendation. That's the data a real team would retrain on.

## Repository layout

```text
backend/    FastAPI service: synthetic data, model, recommender, API
frontend/   Next.js app
docs/       Architecture notes, demo video, screenshots
```

## Quick start (Docker only)

Needs Docker with Compose v2 and Make.

```bash
make up
```

| Service | URL |
|---|---|
| Web app | <http://localhost:3100> |
| API docs (Swagger) | <http://localhost:8100/docs> |

The API image trains the model while it builds, so the stack serves as soon as it starts. Stop with `make down`, or `make reset` to also delete the recommendation log. To use other ports, copy `.env.example` to `.env` and change them.

## Local development

Needs Python 3.12 and Node.js 22.12 or newer (`frontend/.nvmrc` pins 26). Run `make help` to see every task.

```bash
make api-setup   # virtualenv, packages, and a first trained model
make api         # http://localhost:8100, reloads on change
```

In a second terminal:

```bash
make web-setup
make web         # http://localhost:3100
```

| Task | Command |
|---|---|
| Backend tests (pytest) | `make api-test` |
| Backend lint (ruff) | `make api-lint` |
| Retrain the model | `make api-train` |
| Frontend tests (Jest + RTL) | `make web-test` |
| Frontend lint and type-check | `make web-lint` |
| Every frontend check plus a production build | `make web-ci` |
| End-to-end test (Playwright) | `make e2e` |
| Re-record the demo videos (needs ffmpeg) | `make demo` |

### Configuration

| Variable | Default | Used by |
|---|---|---|
| `API_PORT`, `WEB_PORT` | `8100`, `3100` | Makefile, Docker Compose |
| `DATABASE_URL` | `sqlite:///backend/data/quotes.db` | API |
| `MODEL_PATH` | `backend/data/model.pkl` | API (trains one on start if missing) |
| `WEB_ORIGINS` | `http://localhost:3100` | API CORS, comma-separated |
| `TRAINING_ROWS`, `TRAINING_SEED` | `20000`, `7` | `make api-train` |
| `NEXT_PUBLIC_API_URL` | `http://localhost:8100` | Web app (`frontend/.env.local`) |

## API

Everything is under `/api/v1`. Interactive docs are at `/docs`.

| Method and path | What it does |
|---|---|
| `GET /options` | The client types, property types, regions and states the model knows |
| `POST /recommendations` | Recommends a price for a quote and logs it. Returns the price, its win chance, whether the target was met, the revenue-maximising price, the segment median and the full curve |
| `GET /past-quotes` | The synthetic training history, 25 a page. Filters: `client_type`, `property_type`, `region`, `state`, `outcome` (`won` or `lost`), `page`, `per_page` (up to 100). Also returns totals and the win rate per price band; those ignore `outcome` |
| `GET /recommendations?limit=50` | Recent recommendations with their feedback, plus totals |
| `POST /recommendations/{id}/feedback` | Accept the recommendation, or give the price you'd charge (`expert_price` is required then), a `trust_rating` of 1–5 and a reason |
| `GET /model` | Model version, algorithm, features, hold-out metrics, calibration points and segment sizes |
| `GET /up` | Health check |

Example:

```bash
curl -s -X POST localhost:8100/api/v1/recommendations \
  -H 'Content-Type: application/json' \
  -d '{"client_type":"Major bank","property_type":"House","region":"Metro","state":"NSW",
       "property_value":950000,"turnaround_days":5,"target_win_rate":0.7}'
```

Invalid input returns `422` with FastAPI's per-field `detail` list; an unknown recommendation id returns `404`.
