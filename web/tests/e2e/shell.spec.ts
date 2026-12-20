import { expect, test, type Page } from "@playwright/test";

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
  await keeper.click({ position: { x: 100, y: 100 } });
  await expect(keeper).toHaveAttribute("data-act", "tip");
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
  const before = await places(page);
  await page.mouse.move(600, 160, { steps: 5 });
  expect(await places(page)).toEqual(before);
});

test("a touch screen plays the payment once by itself when the scene is in view", async ({ browser, baseURL }) => {
  const context = await browser.newContext({ baseURL, isMobile: true, hasTouch: true, viewport: { width: 375, height: 812 } });
  const page = await context.newPage();
  await page.goto("/");
  const keeper = page.getByTestId("keeper");
  await keeper.scrollIntoViewIfNeeded();
  await expect(keeper).toHaveAttribute("data-act", "paid");
  await expect(keeper).not.toHaveAttribute("data-act", { timeout: 6000 });
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await keeper.scrollIntoViewIfNeeded();
  await expect(keeper).not.toHaveAttribute("data-act", "paid");
  await context.close();
});

const places = (page: Page) =>
  page.getByTestId("drifters").locator("svg").evaluateAll((all) => all.map((el) => (el as SVGElement).style.translate));

test("shapes rest until the pointer pushes them, also after the window grows", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("/");
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(200);
  const before = await places(page);
  await page.waitForTimeout(500);
  expect(await places(page)).toEqual(before);
  const shape = page.getByTestId("drifters").locator("svg:not([style*='opacity: 0'])").first();
  const box = (await shape.boundingBox())!;
  await page.mouse.move(box.x - 40, box.y + box.height / 2);
  await page.mouse.move(box.x - 5, box.y + box.height / 2, { steps: 5 });
  await expect.poll(() => places(page)).not.toEqual(before);
});

for (const width of [375, 1024, 1280]) {
  test(`shapes stop asking for frames after a push at ${width} px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.addInitScript(() => {
      const ask = window.requestAnimationFrame.bind(window);
      Object.assign(window, { asked: 0 });
      window.requestAnimationFrame = (callback) => {
        (window as unknown as { asked: number }).asked++;
        return ask(callback);
      };
    });
    await page.goto("/");
    await page.mouse.move(10, 120);
    await page.mouse.move(width - 20, 320, { steps: 20 });
    const asked = () => page.evaluate(() => (window as unknown as { asked: number }).asked);
    expect(await asked()).toBeGreaterThan(0);
    await page.waitForTimeout(9000);
    const before = await asked();
    await page.waitForTimeout(1000);
    expect((await asked()) - before).toBe(0);
  });
}

for (const width of [375, 768, 1024, 1280, 1600]) {
  test(`no shape covers the hero text at ${width} px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/");
    await page.evaluate(() => document.fonts.ready);
    await page.mouse.move(width / 2, 140, { steps: 4 });
    await page.mouse.move(width / 4, 300, { steps: 12 });
    const covered = await page.evaluate(() => {
      const texts = Array.from(document.querySelector("h1")!.parentElement!.children, (el) => {
        const range = document.createRange();
        range.selectNodeContents(el);
        return range.getBoundingClientRect();
      });
      return Array.from(document.querySelectorAll("[data-testid=drifters] > svg")).filter((svg) => {
        const { opacity, visibility, width: size, left: home, top } = getComputedStyle(svg);
        if (opacity === "0" || visibility === "hidden") return false;
        const layer = svg.parentElement!.getBoundingClientRect();
        const [dx, dy] = (svg as SVGElement).style.translate.split(" ").map(parseFloat);
        const x = layer.left + parseFloat(home) + dx;
        const y = layer.top + parseFloat(top) + (dy || 0);
        const side = parseFloat(size);
        return texts.some((t) => x + side > t.left && x < t.right && y + side > t.top && y < t.bottom);
      }).length;
    });
    expect(covered).toBe(0);
  });
}

test("a click on the robot shows 402, and the keeper guards the bar at most once in 10 seconds", async ({ page }) => {
  await page.goto("/");
  const keeper = page.getByTestId("keeper");
  await keeper.scrollIntoViewIfNeeded();
  await expect(keeper).not.toHaveAttribute("data-act", { timeout: 6000 });
  await keeper.locator("[data-robot]").dispatchEvent("click");
  await expect(keeper).toHaveAttribute("data-act", "ask");
  await expect(keeper).not.toHaveAttribute("data-act", { timeout: 6000 });
  const bar = (await keeper.locator("[data-bar]").boundingBox())!;
  const reach = async () => {
    await page.mouse.move(bar.x + bar.width / 2, bar.y - 60);
    await page.mouse.move(bar.x + bar.width / 2, bar.y + 4);
  };
  await reach();
  await expect(keeper).toHaveAttribute("data-act", "guard");
  await expect(keeper).not.toHaveAttribute("data-act", { timeout: 6000 });
  await reach();
  await expect(keeper).not.toHaveAttribute("data-act", "guard");
});

test("a mouse that passes the bar on its way to the robot still gets its 402", async ({ page }) => {
  await page.goto("/");
  const keeper = page.getByTestId("keeper");
  await keeper.scrollIntoViewIfNeeded();
  await expect(keeper).not.toHaveAttribute("data-act", { timeout: 6000 });
  const robot = (await keeper.locator("[data-robot]").boundingBox())!;
  await page.mouse.move(robot.x + robot.width / 2, robot.y + robot.height - 30);
  await page.mouse.move(robot.x + robot.width / 2, robot.y + robot.height / 3, { steps: 4 });
  await page.mouse.down();
  await page.mouse.up();
  await expect(keeper).toHaveAttribute("data-act", "ask");

  // the payment that follows starts every animation again at normal speed
  await page.locator("[data-pay]").dispatchEvent("pointerenter");
  await expect(keeper).toHaveAttribute("data-act", "paid");
  const rates = await keeper.evaluate((el) => el.getAnimations({ subtree: true }).map((a) => a.playbackRate));
  expect(new Set(rates)).toEqual(new Set([1]));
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
