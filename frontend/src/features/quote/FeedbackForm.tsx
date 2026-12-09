"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import { Button } from "@/components/Button";
import { ErrorNote } from "@/components/Card";
import { api, type Recommendation } from "@/lib/api";
import { money } from "@/lib/format";
import { numberValue } from "./QuoteForm";

export function FeedbackForm({ rec }: { rec: Recommendation }) {
  const queryClient = useQueryClient();
  const [accepted, setAccepted] = useState(true);
  const [expertPrice, setExpertPrice] = useState<number>(rec.recommended_price);
  const [trust, setTrust] = useState<number | null>(null);
  const [reason, setReason] = useState("");

  const mutation = useMutation({
    mutationFn: () =>
      api.feedback(rec.id, {
        accepted,
        expert_price: accepted ? null : expertPrice,
        trust_rating: trust,
        reason: reason.trim() || null,
      }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["history"] }),
  });

  if (mutation.isSuccess) {
    return (
      <p role="status" className="text-sm text-emerald-800">
        ✓ Feedback saved. It shows on the History page next to this recommendation.
      </p>
    );
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    mutation.mutate();
  }

  return (
    <form onSubmit={submit} className="space-y-4" aria-label="Feedback">
      <fieldset className="space-y-2 text-sm">
        <legend className="mb-1 font-medium text-slate-700">Would you quote {money(rec.recommended_price)}?</legend>
        <label className="flex items-center gap-2">
          <input type="radio" name="accepted" checked={accepted} onChange={() => setAccepted(true)} className="accent-orange-600" />
          Yes, use the recommended price
        </label>
        <label className="flex items-center gap-2">
          <input type="radio" name="accepted" checked={!accepted} onChange={() => setAccepted(false)} className="accent-orange-600" />
          No, I&apos;d charge
          <input
            type="number"
            aria-label="Your price"
            min={5}
            step={5}
            disabled={accepted}
            required={!accepted}
            value={numberValue(expertPrice)}
            onChange={(e) => setExpertPrice(e.target.valueAsNumber)}
            className="w-24 rounded-md border border-slate-300 px-2 py-1 disabled:bg-slate-100"
          />
        </label>
      </fieldset>
      <fieldset className="text-sm">
        <legend className="mb-1 font-medium text-slate-700">How much do you trust this price?</legend>
        <div className="flex gap-1">
          {[1, 2, 3, 4, 5].map((n) => (
            <button
              key={n}
              type="button"
              aria-pressed={trust === n}
              onClick={() => setTrust(trust === n ? null : n)}
              className="size-9 rounded-md border border-slate-300 text-sm aria-pressed:border-orange-600 aria-pressed:bg-orange-50 aria-pressed:font-semibold"
            >
              {n}
            </button>
          ))}
        </div>
      </fieldset>
      <label className="block text-sm font-medium text-slate-700">
        Why? <span className="font-normal text-slate-500">(optional)</span>
        <textarea
          rows={2}
          maxLength={500}
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          className="mt-1 block w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
        />
      </label>
      {mutation.isError && <ErrorNote error={mutation.error} />}
      <Button type="submit" variant="secondary" loading={mutation.isPending}>
        Save feedback
      </Button>
    </form>
  );
}
