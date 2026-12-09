import { expect, test, type Page } from "@playwright/test";

const demo = process.env.DEMO === "1";
const pause = (page: Page, ms = 1200) => (demo ? page.waitForTimeout(ms) : Promise.resolve());

async function recommendedPrice(page: Page) {
  const text = await page.getByTestId("recommended-price").textContent();
  return Number(text!.replace(/[^0-9.]/g, ""));
}

test("price a quote, compare targets, give feedback and see it logged", async ({ page }) => {
  await page.goto("/");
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

  await page.getByRole("link", { name: "How it works" }).click();
  await expect(page.getByRole("row", { name: /AUC/ })).toBeVisible();
  await expect(page.getByText("⚠ thin").first()).toBeVisible();
  await pause(page, 2500);
});
