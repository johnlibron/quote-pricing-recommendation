import { beat, choose, click, DEMO, expect, point, scrollToTop, slide, sweep, test, typeInto } from "./demo";

test.skip(!DEMO, "Recorded walkthrough; run with `npm run e2e:demo`");
test.setTimeout(300_000);

test("web walkthrough: past quotes, model check, pricing, feedback and history", async ({ page }) => {
  await page.goto("/past-quotes");
  await expect(page.getByText("1–25 of 20,000")).toBeVisible();
  await beat(page, 3000);

  const bands = page.getByRole("img", { name: /Win rate by price band/ });
  await sweep(page, bands, [0.1, 0.3, 0.5, 0.7, 0.92], 0.65, 1600);

  await choose(page, page.getByLabel("Client"), "Private client");
  await expect(page.getByText(/of 2,031$/)).toBeVisible();
  await beat(page, 1500);
  await sweep(page, bands, [0.1, 0.92], 0.65, 1800);

  const table = page.getByRole("table").first();
  await point(page, table, { x: 0.5, y: 0.2 });
  await beat(page, 2000);
  await click(page, page.getByRole("button", { name: "Next" }));
  await beat(page, 2000);
  await scrollToTop(page);

  await click(page, page.getByRole("link", { name: "How it works" }));
  const calibration = page.getByRole("img", { name: /Calibration chart/ });
  await expect(calibration).toBeVisible();
  await beat(page, 3000);
  await point(page, page.getByText("Can the percentages be trusted?"));
  await beat(page, 1500);
  const dots = calibration.locator("circle[r='12']");
  for (const i of [1, 4, 7, 9]) {
    await point(page, dots.nth(i));
    await beat(page, 1500);
  }
  await point(page, page.getByText("Segments the price range is anchored to"));
  await beat(page, 2000);
  await scrollToTop(page);

  await click(page, page.getByRole("link", { name: "Price a quote" }));
  const recommend = page.getByRole("button", { name: "Recommend a price" });
  await expect(recommend).toBeVisible();
  await beat(page, 2500);
  await click(page, recommend);
  await expect(page.getByText(/Meets the 70% target/)).toBeVisible();
  await beat(page, 2500);

  const curve = page.getByRole("img", { name: /Chance of winning/ });
  await sweep(page, curve, [0.08, 0.25, 0.35, 0.42, 0.55, 0.75], 0.5, 1200);
  const revenue = page.getByRole("img", { name: /Expected revenue/ });
  await sweep(page, revenue, [0.15, 0.3, 0.45], 0.5, 1400);
  await scrollToTop(page);

  const slider = page.getByRole("slider");
  await slide(page, slider, 0.9);
  await click(page, recommend);
  await expect(page.getByText(/Meets the 90% target/)).toBeVisible();
  await beat(page, 3000);
  await slide(page, slider, 0.5);
  await click(page, recommend);
  await expect(page.getByText(/Meets the 50% target/)).toBeVisible();
  await beat(page, 3000);

  await choose(page, page.getByLabel("Client"), "Private client");
  await click(page, recommend);
  await beat(page, 3000);

  await choose(page, page.getByRole("combobox", { name: "Property type" }), "Vacant land");
  await choose(page, page.getByRole("combobox", { name: "Region" }), "Remote");
  await slide(page, slider, 0.7);
  await click(page, recommend);
  await expect(page.getByText(/past quotes for this property type and region/)).toBeVisible();
  await point(page, page.getByText(/past quotes for this property type and region/));
  await beat(page, 3500);

  await click(page, page.getByRole("radio", { name: /No, I'd charge/ }));
  await typeInto(page, page.getByLabel("Your price"), "520");
  await click(page, page.getByRole("button", { name: "3", exact: true }));
  await typeInto(page, page.getByLabel(/Why\?/), "Remote travel time");
  await beat(page, 800);
  await click(page, page.getByRole("button", { name: "Save feedback" }));
  await expect(page.getByText(/Feedback saved/)).toBeVisible();
  await beat(page, 2500);

  await click(page, page.getByRole("link", { name: "History" }));
  await expect(page.getByText("Remote travel time").first()).toBeVisible();
  await beat(page, 2000);
  await point(page, page.getByText("Remote travel time").first());
  await beat(page, 4000);
});
