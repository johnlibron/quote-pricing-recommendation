"use client";

import { useState, type FormEvent } from "react";
import { Button } from "@/components/Button";
import type { Options, QuoteRequest } from "@/lib/api";
import { percent } from "@/lib/format";

export const DEFAULT_QUOTE: QuoteRequest = {
  client_type: "Major bank",
  property_type: "House",
  region: "Metro",
  state: "NSW",
  property_value: 950_000,
  turnaround_days: 5,
  target_win_rate: 0.7,
};

// An emptied number field reads as NaN, which an input can't display.
export const numberValue = (n: number) => (Number.isNaN(n) ? "" : n);

const fieldClass =
  "mt-1 block w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm shadow-sm focus:border-orange-500";

function Select({ label, value, options, onChange }: { label: string; value: string; options: string[]; onChange: (v: string) => void }) {
  return (
    <label className="block text-sm font-medium text-slate-700">
      {label}
      <select className={fieldClass} value={value} onChange={(e) => onChange(e.target.value)}>
        {options.map((o) => (
          <option key={o}>{o}</option>
        ))}
      </select>
    </label>
  );
}

type Props = { options: Options; loading: boolean; onSubmit: (quote: QuoteRequest) => void };

export function QuoteForm({ options, loading, onSubmit }: Props) {
  const [quote, setQuote] = useState<QuoteRequest>(DEFAULT_QUOTE);
  const set = <K extends keyof QuoteRequest>(key: K) => (value: QuoteRequest[K]) => setQuote((q) => ({ ...q, [key]: value }));

  function submit(event: FormEvent) {
    event.preventDefault();
    onSubmit(quote);
  }

  return (
    <form onSubmit={submit} className="space-y-4" aria-label="Quote details">
      <Select label="Client" value={quote.client_type} options={options.client_types} onChange={set("client_type")} />
      <Select label="Property type" value={quote.property_type} options={options.property_types} onChange={set("property_type")} />
      <div className="grid grid-cols-2 gap-3">
        <Select label="Region" value={quote.region} options={options.regions} onChange={set("region")} />
        <Select label="State" value={quote.state} options={options.states} onChange={set("state")} />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <label className="block text-sm font-medium text-slate-700">
          Estimated value ($)
          <input
            type="number"
            className={fieldClass}
            min={50_000}
            max={20_000_000}
            step={1_000}
            required
            value={numberValue(quote.property_value)}
            onChange={(e) => set("property_value")(e.target.valueAsNumber)}
          />
        </label>
        <label className="block text-sm font-medium text-slate-700">
          Turnaround (days)
          <input
            type="number"
            className={fieldClass}
            min={1}
            max={10}
            required
            value={numberValue(quote.turnaround_days)}
            onChange={(e) => set("turnaround_days")(e.target.valueAsNumber)}
          />
        </label>
      </div>
      <label className="block text-sm font-medium text-slate-700">
        <span className="flex justify-between">
          Target win rate <span className="font-semibold text-slate-900">{percent(quote.target_win_rate)}</span>
        </span>
        <input
          type="range"
          className="mt-2 w-full accent-orange-600"
          min={0.3}
          max={0.95}
          step={0.05}
          value={quote.target_win_rate}
          onChange={(e) => set("target_win_rate")(e.target.valueAsNumber)}
        />
        <span className="mt-1 block text-xs font-normal text-slate-500">
          Higher means a cheaper quote that is more likely to be accepted.
        </span>
      </label>
      <Button type="submit" loading={loading} className="w-full">
        Recommend a price
      </Button>
    </form>
  );
}
