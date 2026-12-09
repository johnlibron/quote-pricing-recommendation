import type { Page } from "@playwright/test";
import { expect, test } from "./demo";

const demo = process.env.DEMO === "1";
const pause = (page: Page, ms = 1200) => (demo ? page.waitForTimeout(ms) : Promise.resolve());

async function recommendedPrice(page: Page) {
  const text = await page.getByTestId("recommended-price").textContent();
  return Number(text!.replace(/[^0-9.]/g, ""));
}

test("past quotes, model check, price a quote, give feedback and see it logged", async ({ page }) => {
  await page.goto("/past-quotes");
  await expect(page.getByText("1–25 of 20,000")).toBeVisible();
  const bands = page.getByRole("img", { name: /Win rate by price band/ });
  const bandBox = (await bands.boundingBox())!;
  for (const x of [0.15, 0.5, 0.88]) {
    await page.mouse.move(bandBox.x + bandBox.width * x, bandBox.y + bandBox.height * 0.6, { steps: 6 });
    await pause(page, 700);
  }
  await expect(page.getByRole("status").filter({ hasText: /won/ })).toBeVisible();
  await page.getByLabel("Client").selectOption("Private client");
  await expect(page.getByText(/of 2,031$/)).toBeVisible();
  await pause(page);
  await page.getByLabel("Outcome").selectOption("lost");
  await expect(page.getByRole("row").filter({ hasText: "Lost" }).first()).toBeVisible();
  await expect(page.getByRole("row").filter({ hasText: "Won" })).toHaveCount(0);
  await pause(page, 1500);

  await page.getByRole("link", { name: "How it works" }).click();
  const calibration = page.getByRole("img", { name: /Calibration chart/ });
  await calibration.scrollIntoViewIfNeeded();
  await expect(calibration).toBeVisible();
  await pause(page, 2000);

  await page.getByRole("link", { name: "Price a quote" }).click();
  await expect(page.getByRole("heading", { name: "What should we charge for this valuation?" })).toBeVisible();
  await pause(page);

  await page.getByRole("button", { name: "Recommend a price" }).click();
  await expect(page.getByText(/Meets the 70% target/)).toBeVisible();
  const at70 = await recommendedPrice(page);
  await pause(page);

  const chart = page.getByRole("img", { name: /Chance of winning/ });
  const box = (await chart.boundingBox())!;
  for (const x of [0.3, 0.45, 0.6]) {
    await page.mouse.move(box.x + box.width * x, box.y + box.height / 2, { steps: 8 });
    await pause(page, 500);
  }
  await expect(page.getByRole("status").filter({ hasText: /at \$/ })).toBeVisible();

  const slider = page.getByRole("slider");
  await slider.fill("0.9");
  await page.getByRole("button", { name: "Recommend a price" }).click();
  await expect(page.getByText(/Meets the 90% target/)).toBeVisible();
  expect(await recommendedPrice(page)).toBeLessThan(at70);
  await pause(page);

  await page.getByRole("combobox", { name: "Property type" }).selectOption("Vacant land");
  await page.getByRole("combobox", { name: "Region" }).selectOption("Remote");
  await page.getByRole("button", { name: "Recommend a price" }).click();
  await expect(page.getByText(/past quotes for this property type and region/)).toBeVisible();
  await pause(page);

  await page.getByRole("radio", { name: /No, I'd charge/ }).check();
  await page.getByLabel("Your price").fill("520");
  await page.getByRole("button", { name: "4", exact: true }).click();
  await page.getByLabel(/Why\?/).fill("Remote travel time");
  await page.getByRole("button", { name: "Save feedback" }).click();
  await expect(page.getByText(/Feedback saved/)).toBeVisible();
  await pause(page);

  await page.getByRole("link", { name: "History" }).click();
  const row = page.getByRole("row").filter({ hasText: "Remote travel time" }).first();
  await expect(row).toContainText("Would charge $520");
  await expect(row).toContainText("trust 4/5");
  await pause(page, 2000);
});
