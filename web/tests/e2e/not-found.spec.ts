import { expect, test, type Page } from "@playwright/test";

async function expectNoSideScroll(page: Page) {
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow).toBeLessThanOrEqual(0);
}

test("an unknown page answers 404 with the site header and a link home", async ({ page }) => {
  const res = await page.goto("/no-such-page");
  expect(res?.status()).toBe(404);
  await expect(page).toHaveTitle("Page not found, Zatoll");
  await expect(page.getByRole("heading", { level: 1, name: "Page not found" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Zatoll" })).toBeVisible();
  const home = page.getByRole("main").getByRole("link", { name: "Go to the home page" });
  await expect(home).toHaveAttribute("href", "/");
  expect((await home.boundingBox())?.height).toBeGreaterThanOrEqual(44);
  await expectNoSideScroll(page);
  await home.click();
  await expect(page).toHaveURL("/");
});

test("a receipt for an unknown or malformed id answers 404", async ({ page }) => {
  for (const id of ["zz0000000000", "not-an-id"]) {
    const res = await page.goto(`/calls/${id}`);
    expect(res?.status()).toBe(404);
    await expect(page).toHaveTitle("No call with this id, Zatoll");
    await expect(page.getByRole("heading", { level: 1, name: "No call with this id" })).toBeVisible();
    await expect(page.getByRole("main").getByRole("link", { name: "Open the dashboard" })).toHaveAttribute("href", "/dashboard");
    await expectNoSideScroll(page);
  }
});

test("a known receipt still answers 200", async ({ page }) => {
  const res = await page.goto("/calls/fx0000000001");
  expect(res?.status()).toBe(200);
  await expect(page.getByText("Paid and served")).toBeVisible();
});

test("a receipt keeps its own error when the call API fails, not a 404", async ({ page }) => {
  await page.route("**/api/calls/*", (route) => route.fulfill({ status: 503, json: { error: "chain unavailable" } }));
  const res = await page.goto("/calls/fx0000000001");
  expect(res?.status()).toBe(200);
  await expect(page.getByText("The receipt did not load")).toBeVisible();
});
