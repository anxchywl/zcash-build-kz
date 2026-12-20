import { expect, test, type Page } from "@playwright/test";
import callsFixture from "../../fixtures/api/calls.json";
import statsFixture from "../../fixtures/api/stats.json";

// The two operator routes and the session route are stubbed, so these tests hold before and after api-4.
const BANNER = "Fixture data, no payment was made";
type Reply = { status?: number; json: unknown };

async function stub(page: Page, replies: { stats?: () => Reply; calls?: () => Reply } = {}) {
  await page.route("**/api/stats", (route) => route.fulfill(replies.stats?.() ?? { json: statsFixture }));
  await page.route("**/api/calls?*", (route) => route.fulfill(replies.calls?.() ?? { json: callsFixture }));
}

// Seed rows only: other specs add requested calls to the shared store during the run.
const rows = (page: Page) => page.getByTestId("call-row").filter({ has: page.locator('a[href^="/calls/fx00000000"]') });

test("fixtures show totals and five rows, one per status", async ({ page }) => {
  const errors: string[] = [];
  page.on("console", (msg) => msg.type() === "error" && errors.push(msg.text()));
  // Totals from the fixture: other specs serve calls from the shared store during the run.
  await page.route("**/api/stats", (route) => route.fulfill({ json: statsFixture }));
  await page.goto("/dashboard");
  await expect(page.getByText(BANNER, { exact: true })).toBeVisible();
  await expect(page.getByText(/^Live,/)).toHaveCount(0);

  const totals = page.getByRole("region", { name: "Totals" });
  await expect(totals).toContainText("0.001 TAZ");
  await expect(totals).toContainText("$0.0008");
  await expect(totals).toContainText("Margin (testnet, nominal)$0.40");
  await expect(totals).toContainText("$49.80");
  await expect(totals).toContainText("dddddddddd...dddddddd");

  await expect(rows(page)).toHaveCount(5);
  const statuses = ["Confirmed", "Seen", "Underpaid", "Requested", "Expired"];
  for (const [i, status] of statuses.entries()) {
    await expect(rows(page).nth(i).getByText(status, { exact: true })).toBeVisible();
  }
  await expect(rows(page).first()).toContainText("testnet, nominal");
  await expect(rows(page).first().getByRole("listitem")).toHaveText([
    "402 issued, done",
    /^Payment seen, done in 4 seconds4 s$/,
    /^Answer served, done in 6 seconds6 s$/,
    /^Confirmed on chain, done in 52 seconds52 s, block 4760290$/,
  ]);
  await expect(rows(page).nth(2)).toContainText("paid 0.0004 TAZ");
  await expect(rows(page).first().getByRole("link")).toHaveAttribute("href", "/calls/fx0000000001");

  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow).toBeLessThanOrEqual(0);
  expect(errors).toEqual([]);
});

test("live data follows the network and shows no fixture banner", async ({ page }) => {
  const live = { ...statsFixture, source: "zecd", overpaySource: "live" };
  let network = "test";
  await stub(page, { stats: () => ({ json: { ...live, network } }) });
  await page.goto("/dashboard");
  await expect(page.getByText("Margin (testnet, nominal)").first()).toBeAttached();
  await expect(page.getByText(BANNER)).toHaveCount(0);
  network = "main";
  await expect(page.getByText("Margin", { exact: true }).first()).toBeAttached();
  await expect(page.getByText("Margin (testnet, nominal)")).toHaveCount(0);
});

test("a late call does not push the table off a tablet", async ({ page }) => {
  const [first] = callsFixture.calls;
  const at = first.createdAt;
  const late = { ...first, servedAt: at + 702, payment: { ...first.payment, seenAt: at + 639, confirmedAt: at + 700, late: true } };
  await page.setViewportSize({ width: 768, height: 900 });
  await stub(page, { calls: () => ({ json: { calls: [late] } }) });
  await page.goto("/dashboard");
  await expect(page.getByText("Confirmed on chain, done in 11 minutes 40 seconds")).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(768);
});

test("empty list links to the try page", async ({ page }) => {
  await stub(page, { calls: () => ({ json: { calls: [] } }) });
  await page.goto("/dashboard");
  await expect(page.getByText("No calls yet.")).toBeVisible();
  await expect(page.getByRole("main").getByRole("link", { name: "Try a paid call" })).toHaveAttribute("href", "/try");
});

test("a failed list keeps the totals, and retry recovers", async ({ page }) => {
  let down = true;
  await stub(page, {
    stats: () => ({ json: { ...statsFixture, overpayBalanceCents: null, lastTopup: null } }),
    calls: () => (down ? { status: 503, json: { error: "chain unavailable" } } : { json: callsFixture }),
  });
  await page.goto("/dashboard");
  const calls = page.getByRole("region", { name: "Calls" });
  await expect(calls.getByRole("alert")).toContainText("Calls could not be loaded. chain unavailable");
  const totals = page.getByRole("region", { name: "Totals" });
  await expect(totals).toContainText("Overpay balanceunavailable");
  await expect(totals).toContainText("no rate yet");
  down = false;
  await calls.getByRole("button", { name: "Try again" }).click();
  await expect(rows(page)).toHaveCount(5);
  down = true;
  await expect(calls.getByRole("alert")).toContainText("Calls could not be refreshed.", { timeout: 8_000 });
  await expect(rows(page)).toHaveCount(5);
});

test("rows say the source is unknown while the totals fail", async ({ page }) => {
  let down = true;
  await stub(page, {
    stats: () => (down ? { status: 503, json: { error: "chain unavailable" } } : { json: statsFixture }),
  });
  await page.goto("/dashboard");
  const note = page.getByText("Source unknown, totals did not load", { exact: true });
  await expect(note).toBeVisible();
  await expect(rows(page)).toHaveCount(5);
  await expect(page.getByText(BANNER)).toHaveCount(0);
  down = false;
  await expect(page.getByText(BANNER, { exact: true })).toBeVisible({ timeout: 8_000 });
  await expect(note).toHaveCount(0);
  await expect(rows(page)).toHaveCount(5);
});

test("rows wait for slow totals, so they never show without a source", async ({ page }) => {
  await stub(page);
  let release = () => {};
  const held = new Promise<void>((resolve) => (release = resolve));
  await page.route("**/api/stats", async (route) => {
    await held;
    await route.fulfill({ json: statsFixture });
  });
  const callsLoaded = page.waitForResponse("**/api/calls?*");
  await page.goto("/dashboard");
  await (await callsLoaded).finished();
  // a second read of the list proves the first one was handled and still held back
  await page.waitForResponse("**/api/calls?*");
  await expect(rows(page)).toHaveCount(0);
  await expect(page.getByText("Loading calls")).toBeAttached();
  release();
  await expect(rows(page)).toHaveCount(5);
  await expect(page.getByText(BANNER, { exact: true })).toBeVisible();
});

test("an unreadable answer gets plain words and a retry", async ({ page }) => {
  await stub(page);
  let broken = true;
  await page.route("**/api/calls?*", (route) =>
    route.fulfill(broken ? { contentType: "text/html", body: "<html>proxy</html>" } : { json: callsFixture }),
  );
  await page.goto("/dashboard");
  const calls = page.getByRole("region", { name: "Calls" });
  await expect(calls.getByRole("alert")).toContainText(
    "Calls could not be loaded. The server sent an unreadable answer.",
  );
  broken = false;
  await calls.getByRole("button", { name: "Try again" }).click();
  await expect(rows(page)).toHaveCount(5);
});

test("a long list and recent times", async ({ page }) => {
  const createdAt = Math.floor(Date.now() / 1000) - 7_200;
  const calls = Array.from({ length: 50 }, (_, i) => ({
    ...callsFixture.calls[i % 5],
    id: `fx${String(i).padStart(10, "0")}`,
    createdAt,
  }));
  await stub(page, { calls: () => ({ json: { calls } }) });
  await page.goto("/dashboard");
  await expect(rows(page)).toHaveCount(50);
  await expect(rows(page).first()).toContainText("2 h ago");
  await expect(page.getByText("Showing the latest 50 calls.")).toBeVisible();
});

test("sign in with the keyboard, wrong token, rate limit, then sign out", async ({ page }) => {
  let signedIn = false;
  let session: Reply = { status: 401, json: { error: "unauthorized" } };
  const unauthorized = { status: 401, json: { error: "unauthorized" } };
  await stub(page, {
    stats: () => (signedIn ? { json: statsFixture } : unauthorized),
    calls: () => (signedIn ? { json: callsFixture } : unauthorized),
  });
  const bodies: unknown[] = [];
  await page.route("**/api/operator/session", async (route) => {
    if (route.request().method() === "DELETE") signedIn = false;
    else bodies.push(route.request().postDataJSON());
    await route.fulfill(route.request().method() === "DELETE" ? { json: { ok: true } } : session);
  });

  await page.goto("/dashboard");
  const token = page.getByLabel("Operator token");
  await expect(page.getByRole("main").getByRole("link", { name: "Try a paid call" })).toHaveAttribute("href", "/try");
  await expect(token).toHaveAttribute("type", "password");
  await expect(page.getByText(/the dashboard shows the paid calls, the earnings and the payments of this server\. It is for the operator/)).toBeVisible();
  await expect(rows(page)).toHaveCount(0);
  await token.press("Enter");
  await expect(page.getByText("Enter the operator token")).toBeVisible();
  expect(bodies).toEqual([]);

  await token.fill("not-the-token");
  await token.press("Enter");
  await expect(page.getByText("This token does not match")).toBeVisible();
  await expect(token).toHaveValue("not-the-token");
  expect(bodies).toEqual([{ token: "not-the-token" }]);

  session = { status: 429, json: { error: "rate limited" } };
  await page.keyboard.press("Tab");
  await expect(page.getByRole("button", { name: "Sign in" })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.getByText("Too many tries, wait a minute")).toBeVisible();

  session = { json: { ok: true } };
  signedIn = true;
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(rows(page)).toHaveCount(5);

  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page.getByLabel("Operator token")).toBeVisible();
  await expect(page.getByLabel("Operator token")).toHaveValue("");
  await expect(rows(page)).toHaveCount(0);
});

test("polling stops while the tab is hidden", async ({ page }) => {
  let reads = 0;
  await stub(page, {
    calls: () => {
      reads += 1;
      return { json: callsFixture };
    },
  });
  await page.clock.install();
  await page.goto("/dashboard");
  await expect(rows(page)).toHaveCount(5);
  const before = reads;
  await page.clock.runFor(3_100);
  await expect.poll(() => reads).toBe(before + 1);

  const setHidden = (hidden: boolean) =>
    page.evaluate((value) => {
      Object.defineProperty(document, "hidden", { value, configurable: true });
      document.dispatchEvent(new Event("visibilitychange"));
    }, hidden);
  await setHidden(true);
  await page.clock.runFor(30_000);
  expect(reads).toBe(before + 1);
  await setHidden(false);
  await expect.poll(() => reads).toBe(before + 2);
});
