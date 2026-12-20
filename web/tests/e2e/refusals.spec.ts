import { expect, test } from "@playwright/test";

// Fixture mode holds none of the published calls, so the reused call gets 404 here; the live
// testnet site holds it and answers 409. The page shows whatever the server said.
test("evidence sends real requests the paywall refuses and shows each answer", async ({ page }) => {
  await page.goto("/evidence");
  const section = page.getByRole("region", { name: "What the server refuses" });
  await expect(section.getByText("Real answers from this server. Nothing is paid.")).toBeVisible();
  await expect(section.getByRole("status")).toHaveText(["Not sent yet.", "Not sent yet.", "Not sent yet."]);

  const cases: [string, string, RegExp][] = [
    ["reuse", "Reuse a paid call for another text", /^HTTP (409: This call was issued for a different request body|404: Unknown call id)\./],
    ["unknown", "Claim a call that does not exist", /^HTTP 404: Unknown call id\. Send the request without X-PAYMENT/],
    ["network", "Pay with coins of the other network", /^HTTP 400: X-PAYMENT is for zcash-mainnet, this server runs on another network\. It runs on zcash-testnet\.$/],
  ];
  for (const [id, label, answer] of cases) {
    const item = section.locator(`[data-probe="${id}"]`);
    const response = page.waitForResponse((r) => r.url().endsWith("/api/summarize"));
    await item.getByRole("button", { name: label }).click();
    const status = (await response).status();
    await expect(item.getByRole("status")).toHaveText(answer);
    await expect(item.getByRole("status")).toContainText(`HTTP ${status}:`);
  }
});

test("a refused probe creates no call and asks for no payment", async ({ page }) => {
  await page.goto("/evidence");
  const statuses: number[] = [];
  page.on("response", (r) => {
    if (r.url().endsWith("/api/summarize")) statuses.push(r.status());
  });
  for (const label of ["Reuse a paid call for another text", "Claim a call that does not exist", "Pay with coins of the other network"]) {
    await page.getByRole("button", { name: label }).click();
  }
  await expect.poll(() => statuses.length).toBe(3);
  expect(statuses).not.toContain(402);
  expect(statuses).not.toContain(200);
});
