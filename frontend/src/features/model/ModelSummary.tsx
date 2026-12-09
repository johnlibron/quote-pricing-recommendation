"use client";

import { useQuery } from "@tanstack/react-query";
import { ErrorNote } from "@/components/Card";
import { api } from "@/lib/api";
import { CalibrationChart } from "./CalibrationChart";
import { money, percent, when } from "@/lib/format";

export function ModelSummary() {
  const info = useQuery({ queryKey: ["model"], queryFn: api.modelInfo });
  if (info.isPending) return <p className="text-sm text-slate-500">Loading…</p>;
  if (info.isError) return <ErrorNote error={info.error} />;

  const { metrics } = info.data;
  const rows: [string, string, string][] = [
    ["AUC", metrics.auc.toFixed(3), "How well it ranks won quotes above lost ones (0.5 = coin flip, 1 = perfect)."],
    [
      "Brier score",
      `${metrics.brier.toFixed(3)} vs ${metrics.brier_baseline.toFixed(3)}`,
      "Average squared error of the probabilities, against always guessing the overall win rate. Lower is better.",
    ],
    [
      "Error vs the hidden market",
      percent(metrics.mean_abs_error_vs_true_probability, 1),
      "Only possible with synthetic data: how far predictions sit from the true win chance used to generate it.",
    ],
    ["Training / test quotes", `${metrics.training_rows.toLocaleString("en-AU")} / ${metrics.test_rows.toLocaleString("en-AU")}`, "An 80/20 split, stratified on won/lost."],
  ];

  return (
    <div className="space-y-6">
      <p className="text-sm text-slate-600">
        <span className="font-medium text-slate-900">{info.data.version}</span>, trained {when(info.data.trained_at)}.{" "}
        {info.data.algorithm}.
      </p>
      <table className="w-full text-left text-sm">
        <tbody>
          {rows.map(([label, value, hint]) => (
            <tr key={label} className="border-b border-slate-100 align-top">
              <th className="py-2 pr-4 font-medium text-slate-700">{label}</th>
              <td className="py-2 pr-4 font-semibold whitespace-nowrap text-slate-900">{value}</td>
              <td className="py-2 text-slate-500">{hint}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <div>
        <h3 className="mb-1 text-sm font-semibold text-slate-900">Can the percentages be trusted?</h3>
        <p className="mb-3 text-sm text-slate-600">
          Held-out quotes grouped by predicted win chance, against how many were actually won. Points near the dashed
          line mean a predicted 70% really is won about 70% of the time, which is what the target win rate relies on.
        </p>
        <CalibrationChart points={info.data.calibration} />
      </div>
      <div>
        <h3 className="mb-2 text-sm font-semibold text-slate-900">Segments the price range is anchored to</h3>
        <table className="w-full text-left text-sm">
          <thead className="border-b border-slate-200 text-xs uppercase tracking-wide text-slate-500">
            <tr>
              <th className="py-2 font-medium">Property type</th>
              <th className="py-2 font-medium">Region</th>
              <th className="py-2 text-right font-medium">Past quotes</th>
              <th className="py-2 text-right font-medium">Median fee</th>
            </tr>
          </thead>
          <tbody>
            {info.data.segments.map((s) => (
              <tr key={`${s.property_type}-${s.region}`} className="border-b border-slate-100">
                <td className="py-1.5">{s.property_type}</td>
                <td className="py-1.5">{s.region}</td>
                <td className="py-1.5 text-right">
                  {s.quotes.toLocaleString("en-AU")}
                  {s.thin && <span className="ml-1 text-amber-700" title="Below the thin-segment threshold">⚠ thin</span>}
                </td>
                <td className="py-1.5 text-right">{s.median_price === null ? "–" : money(s.median_price)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="mt-2 text-xs text-slate-500">
          Segments with fewer than {info.data.thin_segment_threshold} past quotes fall back to the median of all quotes.
        </p>
      </div>
    </div>
  );
}
