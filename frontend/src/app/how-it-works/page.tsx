import type { Metadata } from "next";
import { Card } from "@/components/Card";
import { ModelSummary } from "@/features/model/ModelSummary";

export const metadata: Metadata = { title: "How it works" };

const STEPS = [
  {
    title: "1. Learn from past quotes",
    body: "Each past quote has the job's details, the fee quoted and whether the client accepted it. A gradient-boosted classifier learns the chance of winning from those details plus the price, measured against the typical fee for that property type and region.",
  },
  {
    title: "2. Keep price going the right way",
    body: "The model is constrained to be monotonic in price: a dearer quote can never look more winnable. Sigmoid (Platt) calibration then makes a predicted 70% mean roughly 70% of such quotes are won, and keeps the curve smooth.",
  },
  {
    title: "3. Sweep a price range",
    body: "For a new job the service scores every price from half to double the segment's typical fee, in $5 steps. That gives the win-chance curve and, multiplied by price, the expected revenue curve.",
  },
  {
    title: "4. Pick the price for your target",
    body: "The recommendation is the highest price whose win chance still meets your target. The price with the best expected revenue is shown alongside, so the trade-off between volume and margin is visible.",
  },
  {
    title: "5. Log it and ask for feedback",
    body: "Every recommendation is stored with its inputs and model version. The person quoting can accept it or give the price they would charge, with a trust rating. Those overrides are labelled corrections for the next training run.",
  },
];

export default function HowItWorksPage() {
  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <Card title="How a price is recommended">
        <ol className="space-y-4">
          {STEPS.map((s) => (
            <li key={s.title}>
              <h3 className="text-sm font-semibold text-slate-900">{s.title}</h3>
              <p className="mt-1 text-sm text-slate-600">{s.body}</p>
            </li>
          ))}
        </ol>
        <p className="mt-6 rounded-md bg-slate-50 px-3 py-2 text-xs text-slate-600">
          The quote history is synthetic: a made-up market where each client type has its own appetite for price. Because
          the true win chance is known, the page can show how close the model gets to it.
        </p>
      </Card>
      <Card title="The model being served">
        <ModelSummary />
      </Card>
    </div>
  );
}
