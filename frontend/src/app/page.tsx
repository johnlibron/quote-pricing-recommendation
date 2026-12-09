"use client";

import { useMutation, useQuery } from "@tanstack/react-query";
import { Card, ErrorNote } from "@/components/Card";
import { FeedbackForm } from "@/features/quote/FeedbackForm";
import { QuoteForm } from "@/features/quote/QuoteForm";
import { RecommendationPanel } from "@/features/quote/RecommendationPanel";
import { api } from "@/lib/api";

export default function QuotePage() {
  const options = useQuery({ queryKey: ["options"], queryFn: api.options });
  const recommend = useMutation({ mutationFn: api.recommend });

  return (
    <div className="grid gap-6 lg:grid-cols-[22rem_1fr]">
      <div className="space-y-6">
        <Card title="Quote details">
          {options.isPending && <p className="text-sm text-slate-500">Loading…</p>}
          {options.isError && <ErrorNote error={options.error} />}
          {options.data && <QuoteForm options={options.data} loading={recommend.isPending} onSubmit={recommend.mutate} />}
        </Card>
        {recommend.data && (
          <Card title="Your call">
            <FeedbackForm key={recommend.data.id} rec={recommend.data} />
          </Card>
        )}
      </div>

      <div>
        {recommend.isError && <ErrorNote error={recommend.error} />}
        {recommend.data ? (
          <RecommendationPanel rec={recommend.data} />
        ) : (
          !recommend.isError && (
            <Card>
              <h1 className="text-xl font-semibold text-slate-900">What should we charge for this valuation?</h1>
              <p className="mt-2 max-w-prose text-sm text-slate-600">
                Describe the job and pick how often you want quotes like it to be accepted. The model estimates the
                chance of winning at every price, then recommends the highest fee that still meets your target.
              </p>
            </Card>
          )
        )}
      </div>
    </div>
  );
}
