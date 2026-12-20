import { expect, test, type Page } from "@playwright/test";
import calls from "../../fixtures/api/calls-public.json";

const SIZES = [
  [320, 568], [375, 812], [430, 932], [812, 375], [768, 1024],
  [1024, 768], [1024, 1366], [1280, 800], [1600, 900], [1920, 1080],
] as const;

/** Everything in view that is too small to read or to touch, or wider than the page. */
const misfits = (page: Page, root: string) =>
  page.locator(root).evaluate((node) => {
    const width = document.documentElement.clientWidth;
    const found: string[] = [];
    if (document.documentElement.scrollWidth > width) found.push("the page scrolls sideways");
    for (const el of node.querySelectorAll("*")) {
      const box = el.getBoundingClientRect();
      // 1px boxes are text for screen readers
      if (box.width <= 1 || box.height <= 1 || el.closest("[aria-hidden=true], svg")) continue;
      const name = `${el.tagName} ${el.textContent?.trim().slice(0, 30)}`;
      const hasText = Array.from(el.childNodes).some((child) => child.nodeType === Node.TEXT_NODE && child.textContent?.trim());
      if (box.left < -0.5 || box.right > width + 0.5) found.push(`wider than the page: ${name}`);
      if (hasText && parseFloat(getComputedStyle(el).fontSize) < 14) found.push(`under 14px: ${name}`);
      if (el.matches("a, button, textarea") && Math.min(box.width, box.height) < 43.5) found.push(`small target: ${name}`);
    }
    return found;
  });

test("the payment page fits phones, tablets and desktops", async ({ page }, info) => {
  test.skip(info.project.name !== "desktop", "sets its own sizes");
  test.setTimeout(60_000);
  const requested = calls.calls.find((call) => call.payment.status === "requested")!;
  await page.route("**/api/calls/*", (route) =>
    route.fulfill({ json: { ...requested, id: new URL(route.request().url()).pathname.split("/").pop() } }),
  );
  await page.goto("/try");
  await expect(page.getByRole("button", { name: "Get a summary" })).toBeEnabled();
  for (const [width, height] of SIZES) {
    await page.setViewportSize({ width, height });
    expect(await misfits(page, "main"), `start at ${width}x${height}`).toEqual([]);
  }

  await page.getByRole("button", { name: "Get a summary" }).click();
  const code = page.getByRole("img", { name: /QR code to pay/ });
  await expect(code).toBeVisible();
  for (const [width, height] of SIZES) {
    await page.setViewportSize({ width, height });
    const at = `payment at ${width}x${height}`;
    expect(await misfits(page, "main"), at).toEqual([]);
    const lines = await page.locator("main code").evaluate((el) => {
      const range = document.createRange();
      range.selectNodeContents(el);
      return new Set(Array.from(range.getClientRects(), (line) => Math.round(line.top))).size;
    });
    expect(lines, `address lines, ${at}`).toBe(1);
    // beside the payment text on a tablet; this browser has no touch, so above the wallet link elsewhere
    const link = (await page.getByRole("link", { name: "Open in wallet" }).boundingBox())!;
    const qr = (await code.boundingBox())!;
    if (width >= 768 && width < 1120) expect(qr.x, at).toBeGreaterThan(link.x + link.width);
    else expect(link.y, at).toBeGreaterThan(qr.y + qr.height);
  }
});

test("the hero fits phones, tablets and desktops", async ({ page }, info) => {
  test.skip(info.project.name !== "desktop", "sets its own sizes");
  for (const [width, height] of SIZES) {
    await page.setViewportSize({ width, height });
    await page.goto("/");
    expect(await misfits(page, "[data-hero]"), `${width}x${height}`).toEqual([]);
  }
});
