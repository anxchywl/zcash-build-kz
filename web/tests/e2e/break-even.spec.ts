import { expect, test } from "@playwright/test";

test("pricing shows the price, the stored model cost and the break-even, labelled as fixture data", async ({ page }) => {
  await page.goto("/pricing");
  const section = page.getByRole("region", { name: "What one call costs us" });
  await expect(section.getByText(/^One summary costs [\d\s]+ zat \([\d.]+ TAZ\)\. Testnet coins have no price/)).toBeVisible();
  await expect(section.getByText(/^Overpay charged a median of [\d.]+ cents for one summary, over the \d+ orders?/)).toBeVisible();
  await expect(section.getByText("Fixture data: these orders are synthetic, not real Overpay charges.")).toBeVisible();
  await expect(section.getByText(/^One call pays for its model while 1 ZEC is worth more than [\d.]+ USD\. At 666 USD per ZEC/)).toBeVisible();
});

test("pricing explains the confirmations column and rounds cents to two decimals", async ({ page }) => {
  await page.goto("/pricing");
  await expect(page.getByText("0 means it is served as soon as the payment is seen, before it is in a block.")).toBeVisible();
  const text = await page.getByRole("region", { name: "What one call costs us" }).innerText();
  expect(text).not.toMatch(/\d\.\d{3,} cents/);
});
