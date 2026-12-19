import { expect, test } from "@playwright/test";

// Fixture mode only: CI has no wallet, no keys and no network access to the chain.
test("landing explains Zatoll and links to the try page and the dashboard", async ({ page }) => {
  await page.goto("/");
  await expect(page).toHaveTitle(/Zatoll/);
  const main = page.getByRole("main");
  await expect(main.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(main).toContainText("HTTP 402 paywall");
  await expect(main.getByText("export const POST = withPaywall(").first()).toBeVisible();
  await expect(main.getByRole("listitem")).toHaveCount(4);
  await expect(main.getByRole("link", { name: "Try a paid call" })).toHaveAttribute("href", "/try");
  await expect(main.getByRole("link", { name: "See a paid receipt" })).toHaveAttribute("href", "https://z402.anxchywl.dev/calls/fznxrgnvs5dh");
  await expect(main.getByRole("table", { name: "Who learns what when an agent pays" }).getByRole("row")).toHaveCount(6);
  for (const name of ["CipherPay x402", "Kage", "oynozan/z402"]) await expect(main.getByRole("link", { name })).toBeVisible();
});

for (const path of ["/", "/try", "/dashboard", "/calls/fx0000000001"]) {
  test(`title of ${path} names Zatoll once`, async ({ page }) => {
    await page.goto(path);
    expect((await page.title()).match(/Zatoll/g)).toHaveLength(1);
  });
}

test("the toll keeper takes a coin when the hero button is pointed at, then rests", async ({ page }) => {
  await page.goto("/");
  const keeper = page.getByTestId("keeper");
  await expect(keeper).toBeVisible();
  await page.getByRole("main").getByRole("link", { name: "Try a paid call" }).first().hover();
  await expect(keeper).toHaveAttribute("data-act", "paid");
  await expect(keeper).not.toHaveAttribute("data-act", "paid", { timeout: 6000 });
});

test("a payment waits for the running action to end", async ({ page }) => {
  await page.goto("/");
  const keeper = page.getByTestId("keeper");
  await expect(keeper).toHaveAttribute("data-act", /look|tip|guard|beep/, { timeout: 9000 });
  await page.getByRole("main").getByRole("link", { name: "Try a paid call" }).first().hover();
  expect(await keeper.getAttribute("data-act")).not.toBe("paid");
  await expect(keeper).toHaveAttribute("data-act", "paid", { timeout: 1000 });
});

test("nothing moves in the hero with reduced motion", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await page.getByRole("main").getByRole("link", { name: "Try a paid call" }).first().hover();
  await expect(page.getByTestId("keeper")).not.toHaveAttribute("data-act");
  const moving = () => page.evaluate(() => document.getAnimations().filter((a) => a instanceof CSSAnimation).length);
  expect(await moving()).toBe(0);
  expect(await page.locator("main svg[style*=translate]").count()).toBe(0);
});

test("shapes hidden on a phone drift after the window grows", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("/");
  await page.setViewportSize({ width: 1280, height: 900 });
  await expect(page.getByTestId("drifters").locator("svg:not([style*=translate])")).toHaveCount(0);
  const places = () => page.getByTestId("drifters").locator("svg").evaluateAll((all) => all.map((el) => (el as SVGElement).style.translate));
  const before = await places();
  await expect.poll(async () => (await places()).every((place, i) => place !== before[i])).toBe(true);
});

test("long code scrolls inside its panel on a phone", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("/");
  const code = page.getByRole("region", { name: "The real 402 from the live site" }).getByRole("group", { name: "Code" });
  expect(await code.evaluate((el) => el.scrollWidth > el.clientWidth)).toBe(true);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375);
});

test("header never claims live data in fixture mode", async ({ page }) => {
  const health = page.waitForResponse("**/api/health");
  await page.goto("/");
  await (await health).finished();
  await expect(page.getByRole("banner")).toContainText("Zatoll");
  await expect(page.getByRole("banner")).not.toContainText("Live");
});

test("header names the network when zecd answers", async ({ page }) => {
  await page.route("**/api/health", (route) =>
    route.fulfill({ json: { ok: true, chain: { source: "zecd", network: "test" } } }),
  );
  await page.goto("/");
  await expect(page.getByRole("banner")).toContainText("Live, testnet");
  // the same place on every page, and only there
  for (const path of ["/try", "/agents", "/dashboard", "/calls/fx0000000001"]) {
    await page.goto(path);
    await expect(page.getByRole("banner")).toContainText("Live, testnet");
    await expect(page.getByText("Live, testnet", { exact: true })).toHaveCount(1);
  }
});

test("header says when the node is not ready, and recovers", async ({ page }) => {
  let answer: { status: number; json: object } = { status: 503, json: { ok: false, error: "zecd is down" } };
  await page.route("**/api/health", (route) => route.fulfill(answer));
  const banner = page.getByRole("banner");
  for (const path of ["/dashboard", "/calls/fx0000000001"]) {
    await page.goto(path);
    await expect(banner).toContainText("Chain unavailable");
  }
  answer = { status: 503, json: { ok: false, chain: { source: "zecd", network: "test", ready: false } } };
  await expect(banner).toContainText("Syncing, testnet", { timeout: 10_000 });
  answer = { status: 200, json: { ok: true, chain: { source: "zecd", network: "test", ready: true } } };
  await expect(banner).toContainText("Live, testnet", { timeout: 10_000 });
});

for (const width of [375, 768, 1280, 1600]) {
  test(`landing has no sideways scroll and 44 px targets at ${width} px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/");
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    for (const target of await page.locator("a, button").all()) {
      const box = await target.boundingBox();
      expect(box?.height).toBeGreaterThanOrEqual(44);
      expect(box?.width).toBeGreaterThanOrEqual(44);
    }
  });
}

test("landing shows the 402 and the retry with the same call id", async ({ page }) => {
  await page.goto("/");
  const section = page.getByRole("region", { name: "The real 402 from the live site" });
  const code = section.getByRole("group", { name: "Code" });
  await expect(code).toContainText("HTTP/2 402");
  await expect(code).not.toContainText("X-PAYMENT");
  await section.getByRole("button", { name: "Show the full exchange" }).click();
  await expect(code).toContainText('"payload":{"callId":"s8ef25oepg2v"}');
});

test("health route reports fixture source", async ({ request }) => {
  const res = await request.get("/api/health");
  expect(res.status()).toBe(200);
  expect((await res.json()).chain.source).toBe("fixture");
});
