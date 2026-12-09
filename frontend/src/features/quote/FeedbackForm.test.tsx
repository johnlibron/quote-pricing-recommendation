import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { jsonResponse, recommendation } from "@/test/fixtures";
import { renderWithQuery } from "@/test/render";
import { FeedbackForm } from "./FeedbackForm";

const saved = { id: "fb-1", created_at: "2026-12-09T00:00:00Z", accepted: false, expert_price: 450, trust_rating: 2, reason: null };

afterEach(() => jest.restoreAllMocks());

test("sends an override with the expert's price and trust rating", async () => {
  const fetchMock = jest.spyOn(globalThis, "fetch").mockResolvedValue(jsonResponse(saved, 201));
  renderWithQuery(<FeedbackForm rec={recommendation()} />);

  await userEvent.click(screen.getByRole("radio", { name: /No, I'd charge/ }));
  const price = screen.getByLabelText("Your price");
  await userEvent.clear(price);
  await userEvent.type(price, "450");
  await userEvent.click(screen.getByRole("button", { name: "2" }));
  await userEvent.click(screen.getByRole("button", { name: "Save feedback" }));

  expect(await screen.findByText(/Feedback saved/)).toBeInTheDocument();
  const [url, init] = fetchMock.mock.calls[0];
  expect(url).toMatch(/\/api\/v1\/recommendations\/rec-1\/feedback$/);
  expect(JSON.parse(init!.body as string)).toEqual({ accepted: false, expert_price: 450, trust_rating: 2, reason: null });
});

test("shows the API's validation message", async () => {
  jest
    .spyOn(globalThis, "fetch")
    .mockResolvedValue(jsonResponse({ detail: [{ msg: "Value error, expert_price is required" }] }, 422));
  renderWithQuery(<FeedbackForm rec={recommendation()} />);

  await userEvent.click(screen.getByRole("button", { name: "Save feedback" }));
  expect(await screen.findByRole("alert")).toHaveTextContent("expert_price is required");
});

test("an emptied price field stays empty and blocks saving", async () => {
  const fetchMock = jest.spyOn(globalThis, "fetch");
  const consoleError = jest.spyOn(console, "error");
  renderWithQuery(<FeedbackForm rec={recommendation()} />);

  await userEvent.click(screen.getByRole("radio", { name: /No, I'd charge/ }));
  await userEvent.clear(screen.getByLabelText("Your price"));
  await userEvent.click(screen.getByRole("button", { name: "Save feedback" }));

  expect(screen.getByLabelText("Your price")).toHaveValue(null);
  expect(fetchMock).not.toHaveBeenCalled();
  expect(consoleError).not.toHaveBeenCalled();
});
