import { expect, test } from "@playwright/test";

// Fixture mode only: CI has no wallet, no keys and no network access to the chain.
test("shell shows the chain interface answering from fixtures", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  const status = page.getByTestId("chain-status");
  await expect(status).toContainText("Fixture data, not a live chain");
  await expect(status).toContainText("Testnet");
});

test("health route reports fixture source", async ({ request }) => {
  const res = await request.get("/api/health");
  expect(res.status()).toBe(200);
  expect((await res.json()).chain.source).toBe("fixture");
});
