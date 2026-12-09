import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { PastQuotes } from "@/lib/api";
import { jsonResponse, options } from "@/test/fixtures";
import { renderWithQuery } from "@/test/render";
import { PastQuotesView } from "./PastQuotesView";

function pastQuotes(overrides: Partial<PastQuotes> = {}): PastQuotes {
  return {
    total: 60,
    page: 1,
    per_page: 25,
    summary: { quotes: 60, win_rate: 0.65, median_price: 400 },
    bands: [
      { label: "Below −20%", quotes: 20, win_rate: 0.9 },
      { label: "Above +40%", quotes: 40, win_rate: 0.3 },
    ],
    items: [
      {
        id: 7,
        client_type: "Major bank",
        property_type: "Unit",
        region: "Regional",
        state: "TAS",
        property_value: 1_678_000,
        turnaround_days: 1,
        price: 570,
        typical_fee: 405,
        price_vs_typical: 0.407,
        won: false,
      },
    ],
    ...overrides,
  };
}

function stubApi(pages: PastQuotes[]) {
  let call = 0;
  return jest.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
    const url = String(input);
    if (url.includes("/options")) return jsonResponse(options);
    return jsonResponse(pages[Math.min(call++, pages.length - 1)]);
  });
}

afterEach(() => jest.restoreAllMocks());

test("shows totals, the price-band chart and each past quote", async () => {
  stubApi([pastQuotes()]);
  renderWithQuery(<PastQuotesView />);

  expect(await screen.findByText("60")).toBeInTheDocument();
  expect(screen.getByText("65%")).toBeInTheDocument();
  expect(screen.getByRole("img", { name: /Win rate by price band/ })).toBeInTheDocument();
  const row = screen.getByRole("row", { name: /Unit, Regional TAS/ });
  expect(within(row).getByText("+41%")).toBeInTheDocument();
  expect(within(row).getByText("1 day")).toBeInTheDocument();
  expect(within(row).getByText(/Lost/)).toBeInTheDocument();
  expect(screen.getByText("1–25 of 60")).toBeInTheDocument();
});

test("filters reset to page 1 and are sent to the API", async () => {
  const fetchMock = stubApi([pastQuotes(), pastQuotes({ page: 2 }), pastQuotes({ total: 3 })]);
  renderWithQuery(<PastQuotesView />);

  await userEvent.click(await screen.findByRole("button", { name: "Next" }));
  await userEvent.selectOptions(await screen.findByLabelText("Client"), "Private client");
  await userEvent.selectOptions(screen.getByLabelText("Outcome"), "lost");

  const urls = fetchMock.mock.calls.map(([input]) => String(input)).filter((u) => u.includes("past-quotes"));
  expect(urls[1]).toContain("page=2");
  expect(urls.at(-1)).toContain("client_type=Private+client");
  expect(urls.at(-1)).toContain("outcome=lost");
  expect(urls.at(-1)).toContain("page=1");
  expect(await screen.findByText(/ignore the Outcome filter/)).toBeInTheDocument();
});
