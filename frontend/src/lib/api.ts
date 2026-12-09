import { z } from "zod";

export const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8100";

export const curvePointSchema = z.object({
  price: z.number(),
  win_probability: z.number(),
  expected_revenue: z.number(),
});

export const recommendationSchema = z.object({
  id: z.string(),
  model_version: z.string(),
  recommended_price: z.number(),
  predicted_win_probability: z.number(),
  target_win_rate: z.number(),
  target_met: z.boolean(),
  revenue_max_price: z.number(),
  revenue_max_win_probability: z.number(),
  segment_median: z.number(),
  segment_size: z.number(),
  thin_segment: z.boolean(),
  curve: z.array(curvePointSchema),
});

export const optionsSchema = z.object({
  client_types: z.array(z.string()),
  property_types: z.array(z.string()),
  regions: z.array(z.string()),
  states: z.array(z.string()),
});

export const feedbackSchema = z.object({
  id: z.string(),
  created_at: z.string(),
  accepted: z.boolean(),
  expert_price: z.number().nullable(),
  trust_rating: z.number().nullable(),
  reason: z.string().nullable(),
});

export const quoteInputsSchema = z.object({
  client_type: z.string(),
  property_type: z.string(),
  region: z.string(),
  state: z.string(),
  property_value: z.number(),
  turnaround_days: z.number(),
});

export const historySchema = z.object({
  stats: z.object({
    recommendations: z.number(),
    with_feedback: z.number(),
    accepted: z.number(),
    average_override_percent: z.number().nullable(),
  }),
  items: z.array(
    z.object({
      id: z.string(),
      created_at: z.string(),
      model_version: z.string(),
      inputs: quoteInputsSchema,
      target_win_rate: z.number(),
      recommended_price: z.number(),
      predicted_win_probability: z.number(),
      target_met: z.boolean(),
      revenue_max_price: z.number(),
      segment_median: z.number(),
      segment_size: z.number(),
      feedback: z.array(feedbackSchema),
    }),
  ),
});

export const calibrationPointSchema = z.object({
  predicted: z.number(),
  actual: z.number(),
  quotes: z.number(),
});

export const pastQuotesSchema = z.object({
  total: z.number(),
  page: z.number(),
  per_page: z.number(),
  summary: z.object({
    quotes: z.number(),
    win_rate: z.number().nullable(),
    median_price: z.number().nullable(),
  }),
  bands: z.array(z.object({ label: z.string(), quotes: z.number(), win_rate: z.number().nullable() })),
  items: z.array(
    z.object({
      id: z.number(),
      client_type: z.string(),
      property_type: z.string(),
      region: z.string(),
      state: z.string(),
      property_value: z.number(),
      turnaround_days: z.number(),
      price: z.number(),
      typical_fee: z.number(),
      price_vs_typical: z.number(),
      won: z.boolean(),
    }),
  ),
});

export const modelInfoSchema = z.object({
  version: z.string(),
  trained_at: z.string(),
  algorithm: z.string(),
  features: z.array(z.string()),
  metrics: z.record(z.string(), z.number()),
  thin_segment_threshold: z.number(),
  segments: z.array(
    z.object({
      property_type: z.string(),
      region: z.string(),
      median_price: z.number().nullable(),
      quotes: z.number(),
      thin: z.boolean(),
    }),
  ),
  calibration: z.array(calibrationPointSchema),
});

export type CurvePoint = z.infer<typeof curvePointSchema>;
export type Recommendation = z.infer<typeof recommendationSchema>;
export type Options = z.infer<typeof optionsSchema>;
export type QuoteInputs = z.infer<typeof quoteInputsSchema>;
export type QuoteRequest = QuoteInputs & { target_win_rate: number };
export type FeedbackRequest = {
  accepted: boolean;
  expert_price?: number | null;
  trust_rating?: number | null;
  reason?: string | null;
};
export type History = z.infer<typeof historySchema>;
export type ModelInfo = z.infer<typeof modelInfoSchema>;
export type CalibrationPoint = z.infer<typeof calibrationPointSchema>;
export type PastQuotes = z.infer<typeof pastQuotesSchema>;
export type PriceBand = PastQuotes["bands"][number];
export type PastQuoteFilters = {
  client_type?: string;
  property_type?: string;
  region?: string;
  state?: string;
  outcome?: "won" | "lost";
  page?: number;
  per_page?: number;
};

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

async function request<T>(path: string, schema: z.ZodType<T>, init?: RequestInit): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${API_URL}${path}`, {
      ...init,
      headers: { "Content-Type": "application/json", ...init?.headers },
    });
  } catch {
    throw new ApiError(`Can't reach the pricing API at ${API_URL}. Is it running?`, 0);
  }
  const body = await response.json().catch(() => null);
  if (!response.ok) {
    const detail = body?.detail;
    const message =
      typeof detail === "string"
        ? detail
        : Array.isArray(detail)
          ? detail.map((d: { msg: string }) => d.msg).join("; ")
          : `Request failed (${response.status})`;
    throw new ApiError(message, response.status);
  }
  return schema.parse(body);
}

export const api = {
  options: () => request("/api/v1/options", optionsSchema),
  modelInfo: () => request("/api/v1/model", modelInfoSchema),
  history: () => request("/api/v1/recommendations", historySchema),
  pastQuotes: (filters: PastQuoteFilters) => {
    const params = new URLSearchParams();
    for (const [key, value] of Object.entries(filters)) {
      if (value !== undefined && value !== "") params.set(key, String(value));
    }
    const query = params.toString();
    return request(`/api/v1/past-quotes${query ? `?${query}` : ""}`, pastQuotesSchema);
  },
  recommend: (quote: QuoteRequest) =>
    request("/api/v1/recommendations", recommendationSchema, { method: "POST", body: JSON.stringify(quote) }),
  feedback: (id: string, feedback: FeedbackRequest) =>
    request(`/api/v1/recommendations/${encodeURIComponent(id)}/feedback`, feedbackSchema, {
      method: "POST",
      body: JSON.stringify(feedback),
    }),
};
