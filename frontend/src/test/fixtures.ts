import type { Options, Recommendation } from "@/lib/api";

export const options: Options = {
  client_types: ["Major bank", "Private client"],
  property_types: ["House", "Unit"],
  regions: ["Metro", "Remote"],
  states: ["NSW", "VIC"],
};

export function recommendation(overrides: Partial<Recommendation> = {}): Recommendation {
  const curve = [300, 350, 400, 450, 500].map((price, i) => {
    const win_probability = [0.95, 0.85, 0.72, 0.5, 0.3][i];
    return { price, win_probability, expected_revenue: price * win_probability };
  });
  return {
    id: "rec-1",
    model_version: "1.0.0+test",
    recommended_price: 400,
    predicted_win_probability: 0.72,
    target_win_rate: 0.7,
    target_met: true,
    revenue_max_price: 400,
    revenue_max_win_probability: 0.72,
    segment_median: 395,
    segment_size: 6119,
    thin_segment: false,
    curve,
    ...overrides,
  };
}

export function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
}
