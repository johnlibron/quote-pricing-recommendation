import { test as base, expect, type Locator, type Page } from "@playwright/test";

export const DEMO = process.env.DEMO === "1";

/** Headless Chrome draws no mouse pointer, so recorded demos show this dot instead; it shrinks on click. */
const CURSOR_SCRIPT = `
  window.addEventListener("DOMContentLoaded", () => {
    const dot = document.createElement("div");
    dot.setAttribute("aria-hidden", "true");
    dot.style.cssText = "position:fixed;z-index:2147483647;width:18px;height:18px;margin:-9px 0 0 -9px;border-radius:50%;background:rgba(234,88,12,.35);border:2px solid #ea580c;pointer-events:none;transition:transform .12s;left:-50px;top:-50px";
    document.body.appendChild(dot);
    const last = JSON.parse(sessionStorage.getItem("demo-cursor") || "null");
    if (last) { dot.style.left = last[0] + "px"; dot.style.top = last[1] + "px"; }
    addEventListener("mousemove", (e) => {
      dot.style.left = e.clientX + "px";
      dot.style.top = e.clientY + "px";
      sessionStorage.setItem("demo-cursor", JSON.stringify([e.clientX, e.clientY]));
    }, true);
    addEventListener("mousedown", () => { dot.style.transform = "scale(.6)"; }, true);
    addEventListener("mouseup", () => { dot.style.transform = "scale(1)"; }, true);
  });
`;

export const test = base.extend({
  page: async ({ page }, use) => {
    if (DEMO) await page.addInitScript(CURSOR_SCRIPT);
    await use(page);
  },
});

export { expect };

/** Holds the frame so a recorded demo shows the result. No-op in normal runs. */
export async function beat(page: Page, ms = 1500) {
  if (DEMO) await page.waitForTimeout(ms);
}

/** Glides the pointer to the middle of an element (or a point inside it) the way a person moves a mouse. */
export async function point(page: Page, target: Locator, at: { x?: number; y?: number } = {}) {
  await target.scrollIntoViewIfNeeded();
  const box = await target.boundingBox();
  if (!box) return;
  const x = box.x + box.width * (at.x ?? 0.5);
  const y = box.y + box.height * (at.y ?? 0.5);
  await page.mouse.move(x, y, { steps: DEMO ? 30 : 1 });
  await beat(page, 350);
}

export async function click(page: Page, target: Locator) {
  await point(page, target);
  await target.click();
}

export async function choose(page: Page, select: Locator, option: string) {
  await point(page, select);
  await select.selectOption(option);
  await beat(page, 700);
}

export async function typeInto(page: Page, field: Locator, text: string) {
  await click(page, field);
  await field.fill("");
  await field.pressSequentially(text, { delay: DEMO ? 90 : 0 });
}

/** Drags a range slider's thumb to a value, then pins the exact value. */
export async function slide(page: Page, slider: Locator, value: number) {
  const [min, max, current] = await slider.evaluate((el: HTMLInputElement) => [
    Number(el.min),
    Number(el.max),
    Number(el.value),
  ]);
  const box = (await slider.boundingBox())!;
  const xFor = (v: number) => box.x + 8 + ((box.width - 16) * (v - min)) / (max - min);
  const y = box.y + box.height / 2;
  await page.mouse.move(xFor(current), y, { steps: DEMO ? 25 : 1 });
  await page.mouse.down();
  await page.mouse.move(xFor(value), y, { steps: DEMO ? 30 : 1 });
  await page.mouse.up();
  await slider.fill(String(value));
  await beat(page, 600);
}

/** Moves the pointer across a chart from left to right, stopping at each fraction of its width. */
export async function sweep(page: Page, chart: Locator, xs: number[], y = 0.55, hold = 1100) {
  for (const x of xs) {
    await point(page, chart, { x, y });
    await beat(page, hold);
  }
}

export async function scrollToTop(page: Page) {
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: "smooth" }));
  await beat(page, 900);
}
