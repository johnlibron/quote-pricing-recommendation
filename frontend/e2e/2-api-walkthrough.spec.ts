import type { Locator, Page } from "@playwright/test";
import { beat, choose, click, DEMO, expect, point, test, typeInto } from "./demo";

test.skip(!DEMO, "Recorded walkthrough; run with `npm run e2e:demo`");
test.setTimeout(300_000);

const API_URL = "http://localhost:8100";

function operation(page: Page, path: string): Locator {
  return page
    .locator(".opblock")
    .filter({ has: page.locator(".opblock-summary-path", { hasText: new RegExp(`^${path}$`) }) })
    .first();
}

async function openAndTry(page: Page, op: Locator) {
  await click(page, op.locator(".opblock-summary"));
  await beat(page, 1200);
  await click(page, op.getByRole("button", { name: "Try it out" }));
  await beat(page, 800);
}

async function execute(page: Page, op: Locator) {
  await click(page, op.getByRole("button", { name: "Execute" }));
  const response = op.locator(".live-responses-table");
  await expect(response).toBeVisible();
  await point(page, response.locator(".highlight-code").first(), { x: 0.5, y: 0.3 });
  await beat(page, 2500);
  await page.mouse.wheel(0, 450);
  await beat(page, 3000);
}

test("api walkthrough in Swagger UI: past quotes, a recommendation and the model", async ({ page }) => {
  await page.goto(`${API_URL}/docs`);
  await expect(page.locator(".opblock").first()).toBeVisible();
  await beat(page, 3000);

  const pastQuotes = operation(page, "/api/v1/past-quotes");
  await openAndTry(page, pastQuotes);
  await choose(page, pastQuotes.getByRole("row", { name: /^client_type/ }).getByRole("combobox"), "Private client");
  await typeInto(page, pastQuotes.locator('input[placeholder="per_page"]'), "3");
  await execute(page, pastQuotes);
  await click(page, pastQuotes.locator(".opblock-summary"));
  await beat(page, 1000);

  const recommend = page.locator(".opblock-post").filter({
    has: page.locator(".opblock-summary-path", { hasText: /^\/api\/v1\/recommendations$/ }),
  });
  await openAndTry(page, recommend);
  const body = recommend.locator("textarea.body-param__text");
  await click(page, body);
  await body.fill(
    JSON.stringify(
      {
        client_type: "Major bank",
        property_type: "House",
        region: "Metro",
        state: "NSW",
        property_value: 950000,
        turnaround_days: 5,
        target_win_rate: 0.7,
      },
      null,
      2,
    ),
  );
  await beat(page, 2500);
  await execute(page, recommend);
  await click(page, recommend.locator(".opblock-summary"));
  await beat(page, 1000);

  const modelInfo = operation(page, "/api/v1/model");
  await openAndTry(page, modelInfo);
  await execute(page, modelInfo);
  await page.mouse.wheel(0, 900);
  await beat(page, 3500);
});
