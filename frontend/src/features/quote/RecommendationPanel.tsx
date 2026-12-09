import { Card } from "@/components/Card";
import type { Recommendation } from "@/lib/api";
import { money, percent } from "@/lib/format";
import { LineChart, type Marker } from "./LineChart";

function Stat({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div>
      <dt className="text-xs uppercase tracking-wide text-slate-500">{label}</dt>
      <dd className="mt-1 text-lg font-semibold text-slate-900">{value}</dd>
      {hint && <dd className="text-xs text-slate-500">{hint}</dd>}
    </div>
  );
}

export function RecommendationPanel({ rec }: { rec: Recommendation }) {
  const markers: Marker[] = [
    { x: rec.recommended_price, label: `Recommended ${money(rec.recommended_price)}` },
    { x: rec.revenue_max_price, label: `Best expected revenue ${money(rec.revenue_max_price)}`, style: "dashed" },
    { x: rec.segment_median, label: `Typical fee ${money(rec.segment_median)}`, style: "dotted" },
  ];
  const winPoints = rec.curve.map((p) => ({ x: p.price, y: p.win_probability }));
  const revenuePoints = rec.curve.map((p) => ({ x: p.price, y: p.expected_revenue }));

  return (
    <div className="space-y-6">
      <Card>
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-sm text-slate-500">Recommended fee</p>
            <p className="text-4xl font-bold tracking-tight text-slate-900" data-testid="recommended-price">
              {money(rec.recommended_price)}
            </p>
            <p className="mt-1 text-sm text-slate-600">
              {percent(rec.predicted_win_probability)} chance the client accepts
            </p>
          </div>
          <span
            className={`rounded-full px-3 py-1 text-xs font-medium ${
              rec.target_met ? "bg-emerald-50 text-emerald-800" : "bg-amber-50 text-amber-800"
            }`}
          >
            {rec.target_met
              ? `✓ Meets the ${percent(rec.target_win_rate)} target`
              : `⚠ No price reaches ${percent(rec.target_win_rate)}; this is the most winnable`}
          </span>
        </div>
        <dl className="mt-5 grid grid-cols-2 gap-4 border-t border-slate-100 pt-4 sm:grid-cols-3">
          <Stat
            label="Best expected revenue"
            value={money(rec.revenue_max_price)}
            hint={`wins ${percent(rec.revenue_max_win_probability)} of the time`}
          />
          <Stat
            label={rec.thin_segment ? "Typical fee, all segments" : "Typical fee for this segment"}
            value={money(rec.segment_median)}
            hint={
              rec.thin_segment
                ? "median of all past quotes"
                : `median of ${rec.segment_size.toLocaleString("en-AU")} past quotes`
            }
          />
          <Stat label="Model" value={rec.model_version} />
        </dl>
        {rec.thin_segment && (
          <p className="mt-4 rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900">
            ⚠ Only {rec.segment_size} past quotes for this property type and region, so the price is anchored to the
            all-segment median. Treat it as a starting point and check it yourself.
          </p>
        )}
      </Card>

      <Card>
        <LineChart
          title="Chance of winning at each price"
          points={winPoints}
          yMax={1}
          yLabel="Win chance"
          formatX={(x) => money(x)}
          formatY={(y) => percent(y)}
          markers={markers}
          reference={{ y: rec.target_win_rate, label: `Target ${percent(rec.target_win_rate)}` }}
        />
      </Card>

      <Card>
        <LineChart
          title="Expected revenue per quote (price × win chance)"
          points={revenuePoints}
          yLabel="Expected revenue"
          formatX={(x) => money(x)}
          formatY={(y) => money(y)}
          markers={markers}
          height={220}
        />
      </Card>
    </div>
  );
}
