import { expect, test } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  const byte = () => Math.floor(Math.random() * 256);
  await page.context().setExtraHTTPHeaders({ "x-forwarded-for": `10.${byte()}.${byte()}.${byte()}` });
});

test("the payment step tells the payer to keep the memo and which server this site reads", async ({ page }) => {
  await page.goto("/try");
  await page.getByRole("button", { name: "Get a summary" }).click();
  await expect(page.getByRole("button", { name: "Copy payment link" })).toBeVisible();
  await expect(page.getByText("Leave the memo as it is. It lets you find this call in your wallet history.")).toBeVisible();
  await expect(page.getByText("If your wallet asks for a server, testnet.zec.rocks:443 is the one this site reads.")).toBeVisible();
});
