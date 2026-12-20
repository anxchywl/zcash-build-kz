import { expect, test } from "@playwright/test";

test("the first Tab shows a skip link that moves focus past the header", async ({ page }) => {
  await page.goto("/pricing");
  await page.keyboard.press("Tab");
  const skip = page.getByRole("link", { name: "Skip to content" });
  await expect(skip).toBeFocused();
  await expect(skip).toBeInViewport();
  await page.keyboard.press("Enter");
  await expect(page.locator("#content")).toBeFocused();
  await expect(page.locator("#content main")).toHaveCount(1);
});

test("every footer link is a target at least 44 px tall", async ({ page }) => {
  await page.goto("/pricing");
  const links = page.getByRole("navigation", { name: "Footer" }).getByRole("link");
  await expect(links).toHaveCount(4);
  for (const box of await links.evaluateAll((els) => els.map((el) => el.getBoundingClientRect().height))) {
    expect(box).toBeGreaterThanOrEqual(44);
  }
});
