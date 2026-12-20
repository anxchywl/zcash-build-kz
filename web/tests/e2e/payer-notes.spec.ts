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

test("the try page says the two routes are demos and links to the guide for any API", async ({ page }) => {
  await page.goto("/try");
  await expect(page.getByText("Summarize and translate are demo routes, and inspect is a demo route that needs no AI. Zatoll puts the same paywall in front of any API route.")).toBeVisible();
  const link = page.getByRole("link", { name: "Use it in your own API (opens GitHub)" });
  await expect(link).toHaveAttribute("href", "https://github.com/anxchywl/zcash-build-kz#use-it-in-your-own-api");
  await expect(link).toHaveAttribute("target", "_blank");
  expect((await link.boundingBox())!.height).toBeGreaterThanOrEqual(44);
});
