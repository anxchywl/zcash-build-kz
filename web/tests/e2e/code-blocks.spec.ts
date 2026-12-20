import { expect, test } from "@playwright/test";

const BLOCKS = [
  { path: "/", name: "Copy the route", starts: 'import { z } from "zod";', ends: ");" },
  { path: "/", name: "Copy the full exchange", starts: "POST /api/summarize", ends: 'amount of a payment."}' },
  { path: "/setup", name: "Copy the commands", starts: "git clone", ends: "npm run dev" },
  { path: "/agents", name: "Copy MCP config", starts: "{", ends: "}" },
  { path: "/agents", name: "Copy curl example", starts: "# 1. ask", ends: '"X-PAYMENT: $PAYMENT"' },
];

for (const { path, name, starts, ends } of BLOCKS) {
  test(`${name}: the button itself says Copied and goes back`, async ({ page, context }) => {
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    await page.goto(path);
    const button = page.getByRole("button", { name, exact: true });
    const face = (state: string) => button.locator(`[data-face=${state}]`);
    await expect(face("idle")).toHaveCSS("opacity", "1");
    const before = await button.boundingBox();
    const height = await page.evaluate(() => document.documentElement.scrollHeight);

    await button.click();
    await expect(face("copied")).toHaveCSS("opacity", "1");
    await expect(face("idle")).toHaveCSS("opacity", "0");
    await expect(page.getByRole("status").filter({ hasText: /^Copied$/ })).toHaveCount(1);
    const after = await button.boundingBox();
    expect([after?.width, after?.height]).toEqual([before?.width, before?.height]);
    expect(await page.evaluate(() => document.documentElement.scrollHeight)).toBe(height);
    const copied = await page.evaluate(() => navigator.clipboard.readText());
    expect(copied.startsWith(starts)).toBe(true);
    expect(copied.endsWith(ends)).toBe(true);

    await expect(face("idle")).toHaveCSS("opacity", "1", { timeout: 4_000 });
    await expect(page.getByRole("status").filter({ hasText: "Copied" })).toHaveCount(0);
  });
}

test("a blocked clipboard is said on the button", async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "clipboard", { value: { writeText: () => Promise.reject(new Error("blocked")) } });
  });
  await page.goto("/agents");
  const button = page.getByRole("button", { name: "Copy curl example" });
  await button.click();
  await expect(button.locator("[data-face=failed]")).toHaveCSS("opacity", "1");
  await expect(page.getByRole("status").filter({ hasText: "Copy failed, select the text instead" })).toHaveCount(1);
});
