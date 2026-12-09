"use client";

import { useQuery } from "@tanstack/react-query";
import { Card, ErrorNote } from "@/components/Card";
import { api } from "@/lib/api";
import { money, percent, when } from "@/lib/format";

function Tile({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm">
      <p className="text-xs uppercase tracking-wide text-slate-500">{label}</p>
      <p className="mt-1 text-2xl font-semibold text-slate-900">{value}</p>
    </div>
  );
}

export default function HistoryPage() {
  const history = useQuery({ queryKey: ["history"], queryFn: api.history, staleTime: 0 });

  if (history.isPending) return <p className="text-sm text-slate-500">Loading…</p>;
  if (history.isError) return <ErrorNote error={history.error} />;

  const { stats, items } = history.data;
  const override = stats.average_override_percent;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold text-slate-900">Recommendation history</h1>
        <p className="mt-1 max-w-prose text-sm text-slate-600">
          Every price the service suggests is logged with the inputs it saw and the model version. Feedback from the
          person quoting is the data a real team would use to retrain and check the model.
        </p>
      </div>
      <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
        <Tile label="Recommendations" value={stats.recommendations.toLocaleString("en-AU")} />
        <Tile label="With feedback" value={stats.with_feedback.toLocaleString("en-AU")} />
        <Tile label="Accepted as is" value={stats.accepted.toLocaleString("en-AU")} />
        <Tile label="Average override" value={override === null ? "–" : `${override > 0 ? "+" : ""}${override}%`} />
      </div>
      <Card>
        {items.length === 0 ? (
          <p className="text-sm text-slate-500">No recommendations yet. Price a quote to see it here.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 text-xs uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="py-2 pr-4 font-medium">When</th>
                  <th className="py-2 pr-4 font-medium">Job</th>
                  <th className="py-2 pr-4 font-medium">Target</th>
                  <th className="py-2 pr-4 text-right font-medium">Recommended</th>
                  <th className="py-2 pr-4 text-right font-medium">Win chance</th>
                  <th className="py-2 font-medium">Feedback</th>
                </tr>
              </thead>
              <tbody>
                {items.map((item) => {
                  const fb = item.feedback.at(-1);
                  return (
                    <tr key={item.id} className="border-b border-slate-100 align-top">
                      <td className="py-2 pr-4 whitespace-nowrap text-slate-600">{when(item.created_at)}</td>
                      <td className="py-2 pr-4">
                        <div className="font-medium text-slate-900">
                          {item.inputs.property_type}, {item.inputs.region} {item.inputs.state}
                        </div>
                        <div className="text-xs text-slate-500">
                          {item.inputs.client_type} · {money(item.inputs.property_value)} · {item.inputs.turnaround_days}-day
                        </div>
                      </td>
                      <td className="py-2 pr-4">{percent(item.target_win_rate)}</td>
                      <td className="py-2 pr-4 text-right font-medium">{money(item.recommended_price)}</td>
                      <td className="py-2 pr-4 text-right">{percent(item.predicted_win_probability)}</td>
                      <td className="py-2 text-slate-700">
                        {!fb && <span className="text-slate-400">–</span>}
                        {fb?.accepted && <span>✓ Accepted</span>}
                        {fb && !fb.accepted && fb.expert_price !== null && <span>Would charge {money(fb.expert_price)}</span>}
                        {fb?.trust_rating && <span className="ml-2 text-xs text-slate-500">trust {fb.trust_rating}/5</span>}
                        {fb?.reason && <div className="text-xs text-slate-500">“{fb.reason}”</div>}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
