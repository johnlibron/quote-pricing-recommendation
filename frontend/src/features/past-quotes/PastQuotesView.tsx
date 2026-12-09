"use client";

import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useId, useState } from "react";
import { Button } from "@/components/Button";
import { Card, ErrorNote } from "@/components/Card";
import { api, type PastQuoteFilters } from "@/lib/api";
import { money, percent } from "@/lib/format";
import { WinRateByBandChart } from "./WinRateByBandChart";

const PER_PAGE = 25;

type FilterProps = {
  label: string;
  value: string;
  options: string[];
  labels?: Record<string, string>;
  onChange: (v: string) => void;
};

function Filter({ label, value, options, labels, onChange }: FilterProps) {
  const id = useId();
  return (
    <div>
      <label htmlFor={id} className="block text-xs font-medium text-slate-600">
        {label}
      </label>
      <select
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="mt-1 block w-full rounded-md border border-slate-300 bg-white px-2 py-1.5 text-sm"
      >
        <option value="">All</option>
        {options.map((o) => (
          <option key={o} value={o}>
            {labels?.[o] ?? o}
          </option>
        ))}
      </select>
    </div>
  );
}

function Tile({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm">
      <p className="text-xs uppercase tracking-wide text-slate-500">{label}</p>
      <p className="mt-1 text-2xl font-semibold text-slate-900">{value}</p>
    </div>
  );
}

function signedPercent(value: number) {
  const rounded = Math.round(value * 100);
  return `${rounded > 0 ? "+" : rounded < 0 ? "−" : ""}${Math.abs(rounded)}%`;
}

export function PastQuotesView() {
  const [filters, setFilters] = useState<PastQuoteFilters>({});
  const [page, setPage] = useState(1);
  const options = useQuery({ queryKey: ["options"], queryFn: api.options });
  const quotes = useQuery({
    queryKey: ["past-quotes", filters, page],
    queryFn: () => api.pastQuotes({ ...filters, page, per_page: PER_PAGE }),
    placeholderData: keepPreviousData,
  });

  const setFilter = (key: keyof PastQuoteFilters) => (value: string) => {
    setFilters((f) => ({ ...f, [key]: value || undefined }));
    setPage(1);
  };

  const data = quotes.data;
  const pages = data ? Math.max(1, Math.ceil(data.total / PER_PAGE)) : 1;
  const first = data && data.total ? (page - 1) * PER_PAGE + 1 : 0;
  const last = data ? Math.min(page * PER_PAGE, data.total) : 0;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold text-slate-900">Past quotes</h1>
        <p className="mt-1 max-w-prose text-sm text-slate-600">
          The quote history the model learns from: what each job was, the fee quoted, and whether the client accepted.
          It is synthetic, generated from a made-up market where the true chance of winning is known.
        </p>
      </div>

      <Card>
        {options.isError && <ErrorNote error={options.error} />}
        {options.data && (
          <div className="grid grid-cols-2 gap-3 md:grid-cols-5" role="group" aria-label="Filters">
            <Filter label="Client" value={filters.client_type ?? ""} options={options.data.client_types} onChange={setFilter("client_type")} />
            <Filter label="Property type" value={filters.property_type ?? ""} options={options.data.property_types} onChange={setFilter("property_type")} />
            <Filter label="Region" value={filters.region ?? ""} options={options.data.regions} onChange={setFilter("region")} />
            <Filter label="State" value={filters.state ?? ""} options={options.data.states} onChange={setFilter("state")} />
            <Filter label="Outcome" value={filters.outcome ?? ""} options={["won", "lost"]} labels={{ won: "Won", lost: "Lost" }} onChange={setFilter("outcome")} />
          </div>
        )}
      </Card>

      {quotes.isError && <ErrorNote error={quotes.error} />}
      {quotes.isPending && <p className="text-sm text-slate-500">Loading…</p>}

      {data && (
        <>
          <div className="grid grid-cols-3 gap-4">
            <Tile label="Quotes" value={data.summary.quotes.toLocaleString("en-AU")} />
            <Tile label="Won" value={data.summary.win_rate === null ? "–" : percent(data.summary.win_rate)} />
            <Tile label="Median fee" value={data.summary.median_price === null ? "–" : money(data.summary.median_price)} />
          </div>
          {filters.outcome && (
            <p className="-mt-3 text-xs text-slate-500">
              The totals and chart ignore the Outcome filter, so the win rate stays meaningful; the table below applies it.
            </p>
          )}

          <Card>
            <WinRateByBandChart bands={data.bands} />
          </Card>

          <Card>
            {data.items.length === 0 ? (
              <p className="text-sm text-slate-500">No past quotes match these filters.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-slate-200 text-xs uppercase tracking-wide text-slate-500">
                    <tr>
                      <th className="py-2 pr-4 font-medium">#</th>
                      <th className="py-2 pr-4 font-medium">Client</th>
                      <th className="py-2 pr-4 font-medium">Job</th>
                      <th className="py-2 pr-4 text-right font-medium">Value</th>
                      <th className="py-2 pr-4 text-right font-medium">Turnaround</th>
                      <th className="py-2 pr-4 text-right font-medium">Fee quoted</th>
                      <th className="py-2 pr-4 text-right font-medium">vs typical</th>
                      <th className="py-2 font-medium">Outcome</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.items.map((q) => (
                      <tr key={q.id} className="border-b border-slate-100">
                        <td className="py-1.5 pr-4 text-slate-500">{q.id.toLocaleString("en-AU")}</td>
                        <td className="py-1.5 pr-4">{q.client_type}</td>
                        <td className="py-1.5 pr-4">
                          {q.property_type}, {q.region} {q.state}
                        </td>
                        <td className="py-1.5 pr-4 text-right">{money(q.property_value)}</td>
                        <td className="py-1.5 pr-4 text-right">{q.turnaround_days} {q.turnaround_days === 1 ? "day" : "days"}</td>
                        <td className="py-1.5 pr-4 text-right font-medium">{money(q.price)}</td>
                        <td className="py-1.5 pr-4 text-right text-slate-600" title={`Typical fee ${money(q.typical_fee)}`}>
                          {signedPercent(q.price_vs_typical)}
                        </td>
                        <td className="py-1.5">
                          {q.won ? (
                            <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-medium text-emerald-800">✓ Won</span>
                          ) : (
                            <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700">✕ Lost</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            <div className="mt-4 flex items-center justify-between text-sm text-slate-600">
              <span>
                {first.toLocaleString("en-AU")}–{last.toLocaleString("en-AU")} of {data.total.toLocaleString("en-AU")}
              </span>
              <div className="flex gap-2">
                <Button variant="secondary" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
                  Previous
                </Button>
                <Button variant="secondary" disabled={page >= pages} onClick={() => setPage((p) => p + 1)}>
                  Next
                </Button>
              </div>
            </div>
          </Card>
        </>
      )}
    </div>
  );
}
