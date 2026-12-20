import { expect, test, type Page } from "@playwright/test";
import fixtures from "../../fixtures/api/calls-public.json";

const [servedCall] = fixtures.calls;

async function mockCall(page: Page, change: { payment?: object } & Record<string, unknown>) {
  const { payment, ...rest } = change;
  const json = { ...servedCall, ...rest, payment: { ...servedCall.payment, ...payment } };
  await page.route("**/api/calls/*", (route) => route.fulfill({ json }));
}

async function expectNoSideScroll(page: Page) {
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow).toBeLessThanOrEqual(0);
}

async function expectNothingPrivate(page: Page) {
  const html = await page.content();
  expect(html).not.toMatch(/\b(u|utest|zs|ztestsapling)1[a-z0-9]{20,}/);
  expect(html).not.toMatch(/z402:/);
  expect(html).not.toMatch(/\b[0-9a-f]{64}\b/);
}

test("served call shows proof, timeline and what leaks, under the fixture banner", async ({ page }) => {
  await page.goto("/calls/fx0000000001");
  await expect(page.getByText("Paid and served")).toBeVisible();
  await expect(page.getByText("Fixture data, no payment was made")).toBeVisible();
  await expect(page.getByText("4760290")).toHaveCount(0);
  await expect(page.getByText("openai/gpt-5-mini")).toBeVisible();
  await expect(page.getByText("$0.0008")).toBeVisible();
  await expect(page.getByRole("list", { name: "Call timeline" }).getByRole("listitem")).toHaveText([
    "402 issued, done",
    /^Payment seen, done in 4 seconds4 s$/,
    /^Answer served, done in 6 seconds6 s$/,
    /^Confirmed on chain, done in 52 seconds52 s$/,
  ]);
  const table = page.getByRole("table");
  for (const detail of ["Sender", "Amount", "Memo", "Link between calls"]) {
    await expect(table.getByRole("row").filter({ has: page.getByRole("rowheader", { name: detail }) })).toContainText("Hidden");
  }
  await expect(table).toContainText("Overpay and the model provider");
  const summary = page.getByRole("main").locator("header");
  await expect(summary.getByText("fx0000000001")).toBeVisible();
  await expect(summary.getByRole("button", { name: "Copy call id" })).toBeVisible();
  await expect(summary.getByText("Amount paid")).toBeVisible();
  for (const group of ["Payment", "Timing", "Result"]) {
    await expect(page.getByRole("heading", { name: group, exact: true })).toBeVisible();
  }
  await expect(page.getByText("19 Dec 2025, 14:00 UTC").first()).toBeVisible();
  await expect(page.getByText(/result text is not on this public receipt/)).toBeVisible();
  await expect(page.getByText("npm run audit:payments")).toBeVisible();
  const footer = page.getByRole("navigation", { name: "Receipt" });
  await expect(footer.getByRole("link", { name: "Try a paid call" })).toHaveAttribute("href", "/try");
  await expect(footer.getByRole("link", { name: "Back to the start" })).toHaveAttribute("href", "/");
  await expectNothingPrivate(page);
  await expectNoSideScroll(page);
});

test("unpaid call shows the price, not an amount paid, and no result yet", async ({ page }) => {
  await page.goto("/calls/fx0000000004");
  await expect(page.getByText("Not paid yet", { exact: true })).toBeVisible();
  await expect(page.getByText("Price", { exact: true }).first()).toBeVisible();
  await expect(page.getByText("Amount paid")).toHaveCount(0);
  await expect(page.getByText(/No result yet/)).toBeVisible();
  await expect(page.getByText(/payer has the transaction id/)).toHaveCount(0);
});

for (const width of [320, 375, 768, 1280, 1920]) {
  test(`receipt fits a ${width} px viewport`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/calls/fx0000000001");
    await expect(page.getByText("Paid and served")).toBeVisible();
    await expectNoSideScroll(page);
    const widest = await page.evaluate(() =>
      Math.max(...[...document.querySelectorAll("main *")].map((el) => el.getBoundingClientRect().right)),
    );
    expect(widest).toBeLessThanOrEqual(width);
  });
}

test("receipt never shows address, memo or txid, even if the API leaked them", async ({ page }) => {
  const txid = "ab".repeat(32);
  const address = `utest1${"q".repeat(60)}`;
  await mockCall(page, { address, memo: "z402:fx0000000001", payment: { txids: [txid] } });
  const api = page.waitForResponse("**/api/calls/*");
  await page.goto("/calls/fx0000000001");
  expect(await (await api).text()).toContain(txid);
  await expect(page.getByText("Paid and served")).toBeVisible();
  await expectNothingPrivate(page);
});

test("public call API carries no address, memo or txids", async ({ request }) => {
  const call = await (await request.get("/api/calls/fx0000000001")).json();
  expect(call).not.toHaveProperty("address");
  expect(call).not.toHaveProperty("memo");
  expect(call).not.toHaveProperty("payment.txids");
});

test("underpaid call states the missing amount", async ({ page }) => {
  await page.goto("/calls/fx0000000003");
  await expect(page.getByText("Underpaid, not served", { exact: true })).toBeVisible();
  await expect(page.getByText("Underpaid, missing 0.0006 TAZ")).toBeVisible();
  await expectNoSideScroll(page);
});

test("expired, unpaid and unserved calls are not shown as served", async ({ page }) => {
  for (const [id, label] of [
    ["fx0000000005", "Expired, not paid"],
    ["fx0000000004", "Not paid yet"],
    ["fx0000000002", "Paid, not served yet"],
  ]) {
    await page.goto(`/calls/${id}`);
    await expect(page.getByText(label, { exact: true })).toBeVisible();
    await expect(page.getByText("Not served", { exact: true })).toBeVisible();
    await expect(page.getByText("Paid and served")).toHaveCount(0);
  }
  await page.goto("/calls/fx0000000005");
  await expect(page.getByText("No result. The request expired before it was paid.")).toBeVisible();
});

test("a paid call with no answer yet says the payment is kept", async ({ page }) => {
  await page.goto("/calls/fx0000000002");
  await expect(page.getByText("No result yet. The payment is kept, and the payer can retry the call with no second payment.")).toBeVisible();
});

test("overpaid and late payments are stated", async ({ page }) => {
  await mockCall(page, { payment: { paidZat: 150000, late: true } });
  await page.goto("/calls/fx0000000001");
  await expect(page.getByText("Overpaid by 0.0005 TAZ")).toBeVisible();
  await expect(page.getByText(/arrived late, after the request expired/)).toBeVisible();
});

test("a served call whose payment left the chain says so", async ({ page }) => {
  await mockCall(page, { payment: { status: "requested", paidZat: 0, seenAt: null, confirmedAt: null } });
  await page.goto("/calls/fx0000000001");
  await expect(page.getByText("Served, payment no longer on chain")).toBeVisible();
  await expect(page.getByText(/payer has the transaction id/)).toHaveCount(0);
});

test("unknown and malformed ids link to a paid call", async ({ page }) => {
  for (const id of ["zz0000000000", "not-an-id"]) {
    await page.goto(`/calls/${id}`);
    await expect(page.getByRole("heading", { name: "No call with this id" })).toBeVisible();
    await expect(page.getByRole("main").getByRole("link", { name: "Try a paid call" })).toHaveAttribute("href", "/try");
  }
});

test("loading shows a skeleton, a failure can be retried from the keyboard", async ({ page }) => {
  let release = () => {};
  const held = new Promise<void>((resolve) => (release = resolve));
  let failing = true;
  await page.route("**/api/calls/*", async (route) => {
    await held;
    return failing ? route.fulfill({ status: 503, json: { error: "chain unavailable" } }) : route.continue();
  });
  await page.goto("/calls/fx0000000001");
  await expect(page.getByText("Loading the receipt")).toBeAttached();
  release();
  await expect(page.getByText(/cannot reach the Zcash chain/)).toBeVisible();
  failing = false;
  await page.getByRole("button", { name: "Try again" }).focus();
  await page.keyboard.press("Enter");
  await expect(page.getByText("Paid and served")).toBeVisible();
});

test("receipt waits for the source label before it claims a payment", async ({ page }) => {
  let release = () => {};
  const held = new Promise<void>((resolve) => (release = resolve));
  await page.route("**/api/health", async (route) => {
    await held;
    await route.continue();
  });
  const call = page.waitForResponse("**/api/calls/*");
  await page.goto("/calls/fx0000000001");
  await (await call).finished();
  // give React time to render the call it already has
  await page.waitForTimeout(300);
  await expect(page.getByText("Loading the receipt")).toBeAttached();
  await expect(page.getByText("Paid and served")).toHaveCount(0);
  release();
  await expect(page.getByText("Paid and served")).toBeVisible();
  await expect(page.getByText("Fixture data, no payment was made")).toBeVisible();
});

test("receipt still shows when the health check fails, and says so", async ({ page }) => {
  await page.route("**/api/health", (route) => route.abort());
  await page.goto("/calls/fx0000000001");
  await expect(page.getByText("Paid and served")).toBeVisible();
  await expect(page.getByText("Data source unavailable, the health check did not answer")).toBeVisible();
});

test("live sources show no fixture banner", async ({ page }) => {
  for (const [network, label] of [
    ["test", "Live, testnet"],
    ["main", "Live, mainnet"],
  ]) {
    await page.route("**/api/health", (route) =>
      route.fulfill({ json: { ok: true, chain: { source: "zecd", network, tipHeight: 1, ready: true } } }),
    );
    await page.goto("/calls/fx0000000001");
    await expect(page.getByText("Paid and served")).toBeVisible();
    await expect(page.getByRole("banner").getByText(label)).toHaveCount(0);
    await expect(page.getByText("Fixture data, no payment was made")).toHaveCount(0);
  }
});

test("copy button copies the receipt link and is a 44 px target", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto("/calls/fx0000000001");
  const button = page.getByRole("button", { name: "Copy receipt link" });
  expect((await button.boundingBox())?.height).toBeGreaterThanOrEqual(44);
  await button.click();
  await expect(page.getByText("Link copied")).toBeVisible();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(page.url());
});

test("prints on one page without controls", async ({ page }) => {
  await page.goto("/calls/fx0000000001");
  await expect(page.getByText("Paid and served")).toBeVisible();
  await page.emulateMedia({ media: "print" });
  await expect(page.getByRole("button", { name: "Copy receipt link" })).toBeHidden();
  await expect(page.getByText("Fixture data, no payment was made")).toBeVisible();
  for (const format of ["A4", "Letter"]) {
    const pdf = (await page.pdf({ format })).toString("latin1");
    expect(pdf.match(/\/Type\s*\/Page\b/g)).toHaveLength(1);
  }
});
