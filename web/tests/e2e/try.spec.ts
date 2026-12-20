import { expect, test, type Page } from "@playwright/test";
import calls from "../../fixtures/api/calls-public.json";
import challenge from "../../fixtures/api/challenge.json";
import { PaymentChallengeSchema, type PaymentChallenge } from "../../src/features/paywall/schema";

const field = (page: Page) => page.getByLabel("Text to summarize");
const qr = (page: Page) => page.getByRole("img", { name: /QR code to pay/ });
// demo calls the fixture server seeds; this browser never had their text
const REQUESTED_ID = "fx0000000004";
const EXPIRED_ID = "fx0000000005";
const main = (page: Page) => page.getByRole("main");
const receipt = (page: Page) => page.getByRole("link", { name: "Open the receipt" });
const getSummary = (page: Page) => page.getByRole("button", { name: "Get a summary" });

// The paywall allows 10 new calls a minute per address, so every test calls from its own.
test.beforeEach(async ({ page }) => {
  const byte = () => Math.floor(Math.random() * 256);
  await page.context().setExtraHTTPHeaders({ "x-forwarded-for": `10.${byte()}.${byte()}.${byte()}` });
});

/** Fixture mode pays a new call in full after 4 seconds. Other states come from fixtures/api under the real id. */
async function stubStatus(page: Page, fixture: "seen" | "underpaid" | "expired") {
  const call = calls.calls.find((c) => c.payment.status === fixture)!;
  await page.route("**/api/calls/*", (route) =>
    route.fulfill({ json: { ...call, id: new URL(route.request().url()).pathname.split("/").pop() } }),
  );
}

// The simulated payment takes 4 seconds and the page polls every 2.
const PAID = { timeout: 12_000 };

/** Answers the retry (the request with the payment header); the first request still hits the real route. */
async function stubRetry(page: Page, status: number, json: object) {
  await page.route("**/api/summarize", (route) =>
    route.request().headers()["x-payment"] ? route.fulfill({ status, json }) : route.fallback(),
  );
}

/** Submits the example text and returns the challenge the page got. */
async function openRequest(page: Page): Promise<PaymentChallenge> {
  await page.goto("/try");
  const response = page.waitForResponse("**/api/summarize");
  await getSummary(page).click();
  const body = PaymentChallengeSchema.parse(await (await response).json());
  await expect(page).toHaveURL(`/try?call=${body.accepts[0].extra.callId}`);
  return body;
}

async function expectNoSidewaysScroll(page: Page) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
}

test("shows the QR and amount of a real 402, then the paid summary", async ({ page }) => {
  const { accepts } = await openRequest(page);
  await expect(main(page).getByText("Fixture data, no payment was made")).toBeVisible();
  await expect(qr(page)).toBeVisible();
  await expect(page.getByText("0.001 TAZ")).toBeVisible();
  await expect(page.getByText("testnet, no real value")).toBeVisible();
  await expect(page.getByText(/in shielded TAZ, testnet coins with no value/)).toBeVisible();
  const until = new Date(accepts[0].extra.expiresAt * 1000).toISOString();
  await expect(page.getByText(/^Pay by \d\d:\d\d your time\.$/).locator("time")).toHaveAttribute("datetime", until);
  const timeline = page.getByLabel("Call timeline");
  await expect(timeline.getByRole("listitem").first()).toHaveText("402 issued, done");
  await expect(timeline.locator('[aria-current="step"]')).toContainText(/^Payment seen, in progress, waiting [1-9] seconds?waiting [1-9] s/);
  await expect(timeline.locator('[aria-current="step"]')).toContainText("Waiting for your wallet to send the payment");
  await expect(page.getByRole("button", { name: "Check payment now" })).toHaveCount(0);
  await expect(page.getByRole("link", { name: "Open in wallet" })).toHaveAttribute("href", accepts[0].extra.uri);
  await expectNoSidewaysScroll(page);

  await expect(receipt(page)).toBeVisible(PAID);
  await expect(receipt(page)).toHaveAttribute("href", `/calls/${accepts[0].extra.callId}`);
  await expect(page.getByRole("heading", { name: "Summary", exact: true })).toBeFocused();
  await expect(page.getByLabel("Call timeline")).toContainText("Payment seen, done in 4 seconds");
  await expect(page.getByText(/^Payment seen 4 s after the request, at \d\d:\d\d your time\. Receipt /)).toBeVisible();
  await expect(main(page).getByText("Fixture data, no payment was made")).toBeVisible();
  await expect(qr(page)).toHaveCount(0);
  await expectNoSidewaysScroll(page);
});

test("a seen payment fades the code and takes the wallet link away", async ({ page }) => {
  await stubStatus(page, "seen");
  await page.route("**/api/summarize", async (route) => {
    if (!route.request().headers()["x-payment"]) return route.fallback();
    await new Promise((resolve) => setTimeout(resolve, 3000));
    await route.fulfill({ status: 502, json: { error: "model failed" } });
  });
  await openRequest(page);
  await expect(page.getByText("Payment seen, do not pay again")).toBeVisible();
  await expect(qr(page)).toHaveCount(0);
  await expect(page.getByRole("link", { name: "Open in wallet" })).toHaveCount(0);
});

test("asks for the summary with the x402 header and the same text", async ({ page }) => {
  const { accepts } = await openRequest(page);
  const retry = page.waitForRequest((r) => Boolean(r.headers()["x-payment"]));
  const request = await retry;
  expect(JSON.parse(Buffer.from(request.headers()["x-payment"], "base64url").toString())).toEqual({
    x402Version: 1,
    scheme: "zcash-shielded",
    network: "zcash-testnet",
    payload: { callId: accepts[0].extra.callId },
  });
  expect(request.postDataJSON().text).toBe(await field(page).inputValue());
  await expect(receipt(page)).toBeVisible(PAID);
});

test("keeps the call and the text over refresh and back", async ({ page }) => {
  await page.goto("/try");
  const text = "Қазақстан туралы ұзақ мәтін. Длинный текст о Казахстане. ".repeat(130);
  await field(page).fill(text);
  await getSummary(page).click();
  await expect(qr(page)).toBeVisible();
  await page.reload();
  await expect(qr(page)).toBeVisible();
  await expect(field(page)).toHaveValue(text.trim());
  await page.goBack();
  await expect(page).toHaveURL("/try");
  await expect(getSummary(page)).toBeVisible();
});

test("explains an empty and a too long text next to the field", async ({ page }) => {
  await page.goto("/try");
  await page.getByRole("button", { name: "Clear text" }).click();
  await getSummary(page).click();
  await expect(page.getByText("Paste some text to summarize.")).toBeVisible();
  await field(page).fill("a".repeat(8001));
  await expect(page.getByText("The text is 1 over the limit of 8000 characters.")).toBeVisible();
  await expect(page).toHaveURL("/try");
});

test("shows the missing zatoshi and asks only for the rest", async ({ page }) => {
  // a shape the client could not build itself, so a rewritten URI fails here
  const uri = "zcash:utest1fixtureremainder?memo=ejQwMjpmeDAwMDAwMDAwMDQ&amount=0.00060000";
  let answer = () => {};
  const held = new Promise<void>((resolve) => (answer = resolve));
  await page.route("**/api/summarize", async (route) => {
    if (!route.request().headers()["x-payment"]) return route.fallback();
    await held;
    // the real route answers first, then the missing part is written into its terms
    const body = (await (await route.fetch()).json()) as PaymentChallenge;
    Object.assign(body.accepts[0].extra, { uri, status: "underpaid", missingZat: 60000 });
    await route.fulfill({ status: 402, json: body });
  });
  await stubStatus(page, "underpaid");
  await openRequest(page);
  await expect(page.getByText("The payment is 60000 zatoshi short.")).toBeVisible();
  await expect(page.getByText("Send 0.0006 TAZ more to the same address.")).toBeVisible();
  // the first code asks for the full price, so it must be gone before the new one arrives
  await expect(page.getByText("Getting a new payment code for the amount still due.")).toBeVisible();
  await expect(qr(page)).toHaveCount(0);
  answer();
  await expect(qr(page).or(receipt(page))).toBeVisible();
  await expect(page.getByRole("link", { name: "Open in wallet" })).toHaveAttribute("href", uri);
  // shown shortened, copied and opened whole
  await expect(page.getByText(`${uri.slice(0, 18)}...${uri.slice(-8)}`, { exact: true })).toBeVisible();
});

test("offers a new request when the call expired", async ({ page }) => {
  await stubStatus(page, "expired");
  await openRequest(page);
  await expect(page.getByText("This request expired.")).toBeVisible();
  await expect(qr(page)).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Get a new request" })).toBeEnabled();
});

test("keeps the payment when the model fails and retries", async ({ page }) => {
  await stubStatus(page, "seen");
  await stubRetry(page, 502, { error: "model failed" });
  await openRequest(page);
  await expect(page.getByText("Your payment is kept and you will not pay again.")).toBeVisible();
  await expect(qr(page)).toHaveCount(0);
  await expect(page.getByLabel("Call timeline")).not.toContainText("waiting");
  await page.unrouteAll();
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(receipt(page)).toBeVisible(PAID);
});

test("offers to restore the text on 409", async ({ page }) => {
  await stubRetry(page, 409, { error: "body changed" });
  await openRequest(page);
  await expect(page.getByText("This text differs from the one the call was issued for.")).toBeVisible(PAID);
  await page.unrouteAll();
  await page.getByRole("button", { name: "Restore the original text" }).click();
  await expect(receipt(page)).toBeVisible(PAID);
});

test("asks for the text when the link is opened in another tab", async ({ page, context }) => {
  const { accepts } = await openRequest(page);
  const other = await context.newPage();
  await other.goto(`/try?call=${accepts[0].extra.callId}`);
  await expect(other.getByText("This tab does not have the text of this call.")).toBeVisible();
  await expect(field(other)).toHaveValue("");
  await field(other).fill("A different text.");
  await other.getByRole("button", { name: /Continue this call|Get the summary/ }).click();
  await expect(other.getByText("This text differs from the one the call was issued for.")).toBeVisible();
  await field(other).fill(await field(page).inputValue());
  await other.getByRole("button", { name: /Continue this call|Get the summary/ }).click();
  await expect(receipt(other)).toBeVisible(PAID);
});

test("never mentions a payment in another tab while the call is unpaid", async ({ page }) => {
  await stubRetry(page, 409, { error: "body changed" });
  await page.goto(`/try?call=${REQUESTED_ID}`);
  await expect(page.getByText("Paste the exact text it was issued for to see its payment code.")).toBeVisible();
  await field(page).fill("A different text.");
  await page.getByRole("button", { name: "Continue this call" }).click();
  await expect(page.getByText("Send the exact original text to go on with this call.")).toBeVisible();
  await expect(page.getByText("The payment is kept.")).toHaveCount(0);
});

test("never asks for money next to a kept payment, whatever the last status said", async ({ page }) => {
  await page.route("**/api/calls/*", (route) => route.fulfill({ status: 404, json: { error: "No call with this id" } }));
  await stubRetry(page, 502, { error: "model failed" });
  await openRequest(page);
  await expect(qr(page)).toBeVisible();
  await page.getByRole("button", { name: "Check payment now" }).click();
  await expect(page.getByText("Your payment is kept and you will not pay again.")).toBeVisible();
  await expect(qr(page)).toHaveCount(0);
  await expect(page.getByRole("link", { name: "Open in wallet" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Copy payment link" })).toHaveCount(0);

  // a retry can take minutes, and the code must stay away for all of it
  let answer = () => {};
  const held = new Promise<void>((resolve) => (answer = resolve));
  await page.route("**/api/summarize", async (route) => {
    await held;
    await route.fulfill({ status: 502, json: { error: "model failed" } });
  });
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(page.getByText("Asking the server for the summary.")).toBeVisible();
  await expect(qr(page)).toHaveCount(0);
  await expect(page.getByRole("link", { name: "Open in wallet" })).toHaveCount(0);
  answer();
  await expect(page.getByText("Your payment is kept and you will not pay again.")).toBeVisible();
});

test("hides the code when its time is over and the status is unknown", async ({ page }) => {
  await page.route("**/api/calls/*", (route) => route.abort());
  await page.route("**/api/summarize", async (route) => {
    const body = (await (await route.fetch()).json()) as PaymentChallenge;
    body.accepts[0].extra.expiresAt = Math.floor(Date.now() / 1000) + 3;
    await route.fulfill({ status: 402, json: body });
  });
  await openRequest(page);
  await expect(qr(page)).toBeVisible();
  await expect(page.getByText("This request expired.")).toBeVisible({ timeout: 8000 });
  await expect(qr(page)).toHaveCount(0);
  await expect(page.getByRole("link", { name: "Open in wallet" })).toHaveCount(0);
});

test("a link selected by hand is copied whole", async ({ page }) => {
  await page.route("**/api/calls/*", (route) => route.abort());
  const { accepts } = await openRequest(page);
  const copied = await main(page).locator("code").first().evaluate((el) => {
    const data = new DataTransfer();
    el.dispatchEvent(new ClipboardEvent("copy", { clipboardData: data, bubbles: true, cancelable: true }));
    return data.getData("text/plain");
  });
  expect(copied).toBe(accepts[0].extra.uri);
});

test("the links for a visitor without coins are 44 px targets", async ({ page }) => {
  await page.route("**/api/health", (route) =>
    route.fulfill({ json: { ok: true, chain: { network: "test", source: "zecd", tipHeight: 1, ready: true } } }),
  );
  await page.goto("/try");
  for (const name of ["faucet", "see a paid receipt"]) {
    const box = await main(page).getByRole("link", { name }).boundingBox();
    expect(box?.height).toBeGreaterThanOrEqual(44);
  }
});

test("live testnet offers the faucet and a paid receipt", async ({ page }) => {
  await page.route("**/api/health", (route) =>
    route.fulfill({ json: { ok: true, chain: { network: "test", source: "zecd", tipHeight: 1, ready: true } } }),
  );
  await page.goto("/try");
  await expect(main(page).getByRole("link", { name: "faucet" })).toBeVisible();
  await expect(main(page).getByRole("link", { name: "see a paid receipt" })).toHaveAttribute("href", /fznxrgnvs5dh$/);
});

test("says when there is no such call", async ({ page }) => {
  await page.goto("/try?call=aaaaaaaaaaaa");
  await expect(page.getByText("No call with this id.")).toBeVisible();
  await expect(page.getByText("Your text is kept")).toHaveCount(0);
  await expect(page.getByText("This tab does not have the text")).toHaveCount(0);
  await page.getByRole("button", { name: "Start a new call" }).click();
  await expect(getSummary(page)).toBeVisible();
});

test("keeps the text when the first request fails", async ({ page }) => {
  await page.route("**/api/summarize", (route) => route.fulfill({ status: 429, json: { error: "slow down" } }));
  await page.goto("/try");
  await getSummary(page).click();
  await expect(page.getByText("Too many requests from your network.")).toBeVisible();
  await expect(field(page)).not.toHaveValue("");
});

test("marks a mainnet call as real ZEC and live", async ({ page }) => {
  const [terms] = challenge.accepts;
  const mainnet = {
    ...challenge,
    accepts: [{ ...terms, network: "zcash-mainnet", extra: { ...terms.extra, network: "main" } }],
  };
  await page.route("**/api/health", (route) =>
    route.fulfill({ json: { ok: true, chain: { network: "main", source: "zecd", tipHeight: 1, ready: true } } }),
  );
  await page.route("**/api/summarize", (route) => route.fulfill({ status: 402, json: mainnet }));
  await openRequest(page);
  await expect(page.getByText("mainnet, real ZEC")).toBeVisible();
  await expect(page.getByText("0.001 ZEC")).toBeVisible();
  await expect(main(page).getByText("Fixture data")).toHaveCount(0);
});

for (const answer of ["retry", "status"] as const) {
  test(`reports an expired call without its text, from the ${answer} answer`, async ({ page }) => {
    const id = answer === "status" ? EXPIRED_ID : REQUESTED_ID;
    if (answer === "retry") await stubRetry(page, 410, { error: "expired" });
    await page.goto(`/try?call=${id}`);
    if (answer === "retry") {
      await field(page).fill("The text of another tab.");
      await page.getByRole("button", { name: "Continue this call" }).click();
    }
    await expect(page.getByText("This request expired.")).toBeVisible();
      await page.getByRole("button", { name: "Get a new request" }).click();
    await expect(qr(page)).toBeVisible();
    await expect(page).not.toHaveURL(new RegExp(id));
  });
}

test("explains a status 404 and lets the paid route decide", async ({ page }) => {
  await page.route("**/api/calls/*", (route) => route.fulfill({ status: 404, json: { error: "No call with this id" } }));
  const terms = await openRequest(page);
  await stubRetry(page, 402, terms);
  await expect(page.getByText("The server has no status for this call. After you pay, press Check payment now")).toBeVisible();
  await expect(qr(page)).toBeVisible();
  await page.reload();
  await expect(page.getByText("The server has no status for this call.", { exact: true })).toBeVisible();
  await expect(qr(page)).toHaveCount(0);
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(qr(page)).toBeVisible();
  await stubRetry(page, 404, { error: "Unknown call id" });
  await page.getByRole("button", { name: "Check payment now" }).click();
  await expect(page.getByText("No call with this id.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Start a new call" })).toBeVisible();
  await expect(qr(page)).toHaveCount(0);
});

test("shows no payment code after back and forward until the status is known", async ({ page }) => {
  let answer = () => {};
  const held = new Promise<void>((resolve) => (answer = resolve));
  await page.route("**/api/calls/*", async (route) => {
    await held;
    await route.fallback();
  });
  await openRequest(page);
  await expect(qr(page)).toBeVisible();
  for (let visit = 0; visit < 2; visit++) {
    await page.goBack();
    await expect(getSummary(page)).toBeVisible();
    await page.goForward();
    await expect(page.getByText("Checking the status of this call")).toBeVisible();
    await expect(qr(page)).toHaveCount(0);
    await expect(page.getByRole("link", { name: "Open in wallet" })).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Copy payment link" })).toHaveCount(0);
  }
  answer();
  await expect(qr(page).or(receipt(page))).toBeVisible();
});

test("holds the call until the data source is known", async ({ page }) => {
  let release = () => {};
  const held = new Promise<void>((resolve) => (release = resolve));
  await page.route("**/api/health", async (route) => {
    await held;
    await route.fallback();
  });
  await openRequest(page);
  // longer than the simulated payment, so its status or the summary would have shown by now
  await page.waitForTimeout(6_500);
  await expect(page.getByText("Loading the call")).toBeVisible();
  await expect(page.getByLabel("Call timeline")).toHaveCount(0);
  await expect(receipt(page)).toHaveCount(0);
  release();
  await expect(receipt(page)).toBeVisible(PAID);
  await expect(main(page).getByText("Fixture data, no payment was made")).toBeVisible();
});

for (const failure of ["abort", "503"] as const) {
  test(`labels the source as unavailable when the health check fails (${failure})`, async ({ page }) => {
    await page.route("**/api/health", (route) =>
      failure === "abort" ? route.abort() : route.fulfill({ status: 503, json: { ok: false, error: "down" } }),
    );
    await openRequest(page);
    await expect(receipt(page)).toBeVisible(PAID);
    await expect(main(page).getByText("Data source unavailable, the health check did not answer")).toBeVisible();
    await page.unroute("**/api/health");
    await expect(main(page).getByText("Fixture data, no payment was made")).toBeVisible({ timeout: 8_000 });
  });
}

test("works with the keyboard only", async ({ page }) => {
  const tabTo = async (name: string) => {
    for (let i = 0; i < 12; i++) {
      await page.keyboard.press("Tab");
      const focused = page.locator(":focus");
      // innerText leaves out the labels a button keeps hidden for its other states
      if ((await focused.innerText()).trim() !== name) continue;
      await expect(focused).toHaveCSS("outline-style", "solid");
      return;
    }
    throw new Error(`Tab never reached ${name}`);
  };
  // held, so the payment panel stays in place while the keyboard walks through it
  let answer = () => {};
  const held = new Promise<void>((resolve) => (answer = resolve));
  await page.route("**/api/calls/*", async (route) => {
    await held;
    await route.fallback();
  });
  await page.goto("/try");
  await expect(main(page).getByText("Fixture data, no payment was made")).toBeVisible();
  // a site header may put its own links first
  for (let i = 0; i < 8 && !(await field(page).evaluate((el) => el === document.activeElement)); i++) {
    await page.keyboard.press("Tab");
  }
  await expect(field(page)).toBeFocused();
  await page.keyboard.press("ControlOrMeta+a");
  await page.keyboard.type("A short text typed by hand.");
  await tabTo("Get a summary");
  await page.keyboard.press("Enter");
  await expect(page.getByRole("heading", { name: "Pay for this summary" })).toBeFocused();
  await tabTo("Open in wallet");
  await tabTo("Copy payment link");
  answer();
  await expect(page.getByRole("heading", { name: "Summary", exact: true })).toBeFocused(PAID);
  await tabTo("Open the receipt");
  await tabTo("Summarize another text");
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL("/try");
});

for (const status of ["slow", "failed"] as const) {
  test(`shows no payment code after a reload while the status is ${status}`, async ({ page }) => {
    await openRequest(page);
    await expect(qr(page)).toBeVisible();
    let answer = () => {};
    const held = new Promise<void>((resolve) => (answer = resolve));
    await page.route("**/api/calls/*", async (route) => {
      if (status === "failed") return route.abort();
      await held;
      await route.fallback();
    });
    await page.reload();
    if (status === "failed") await expect(page.getByText("Cannot check the payment right now.")).toBeVisible();
    else await expect(page.getByText("Checking the status of this call")).toBeVisible();
    await expect(qr(page)).toHaveCount(0);
    await expect(page.getByRole("link", { name: "Open in wallet" })).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Copy payment link" })).toHaveCount(0);
    if (status === "failed") await page.getByRole("button", { name: "Try again" }).click();
    answer();
    await expect(qr(page).or(receipt(page))).toBeVisible();
  });
}

test("shows the code of a fresh challenge before the first status answer", async ({ page }) => {
  await page.route("**/api/calls/*", (route) => route.abort());
  await openRequest(page);
  await expect(page.getByText("Cannot check the payment right now.")).toBeVisible();
  await expect(qr(page)).toBeVisible();
});

test("asks for a text when an expired call is renewed without one", async ({ page }) => {
  await page.goto(`/try?call=${EXPIRED_ID}`);
  await page.getByRole("button", { name: "Clear text" }).click();
  await page.getByRole("button", { name: "Get a new request" }).click();
  await expect(page.getByText("Paste some text to summarize.")).toBeVisible();
  await expect(page).toHaveURL(`/try?call=${EXPIRED_ID}`);
});

for (const failures of [1, 3]) {
  test(`${failures === 1 ? "stays quiet on one 503" : "shows the chain error after three 503s"} while polling`, async ({ page }) => {
    let polls = 0;
    let down = true;
    await page.route("**/api/calls/*", (route) => {
      polls++;
      return down && (failures === 3 || polls === 2)
        ? route.fulfill({ status: 503, json: { error: "the wallet is still syncing" } })
        : route.fallback();
    });
    await openRequest(page);
    const chainError = page.getByText("The Zcash node is unavailable.");
    if (failures === 1) {
      for (const seen of [1, 2, 3]) {
        await expect.poll(() => polls, { timeout: 5_000 }).toBeGreaterThanOrEqual(seen);
        await expect(chainError).toHaveCount(0);
      }
      await expect(receipt(page)).toBeVisible(PAID);
      return;
    }
    await expect.poll(() => polls, { timeout: 5_000 }).toBe(2);
    await expect(chainError).toHaveCount(0);
    await expect(chainError).toBeVisible();
    expect(polls).toBe(3);
    down = false;
    await expect(chainError).toHaveCount(0);
  });
}

test("gets the summary by itself after one 503 from the paid route", async ({ page }) => {
  let tries = 0;
  await page.route("**/api/summarize", (route) => {
    if (!route.request().headers()["x-payment"]) return route.fallback();
    tries++;
    return tries === 1
      ? route.fulfill({ status: 503, json: { error: "Chain unavailable" } })
      : route.fallback();
  });
  await openRequest(page);
  await expect(receipt(page)).toBeVisible(PAID);
  expect(tries).toBe(2);
});

for (const width of [375, 1280]) {
  test(`warns above the button while the model service is failing, at ${width} px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    const line = page.getByText(
      "The model service is failing right now. If you pay, your payment is kept and you can get the answer later with no second payment.",
    );
    const health = page.waitForResponse("**/api/health");
    await page.goto("/try");
    expect(await (await health).json()).toMatchObject({ modelDown: false });
    await expect(main(page).getByText("Fixture data")).toBeVisible();
    await expect(line).toHaveCount(0);

    await page.route("**/api/health", async (route) => {
      const response = await route.fetch();
      await route.fulfill({ response, json: { ...(await response.json()), modelDown: true } });
    });
    await page.reload();
    await expect(line).toBeVisible();
    const [text, button] = [(await line.boundingBox())!, (await getSummary(page).boundingBox())!];
    expect(text.y + text.height).toBeLessThanOrEqual(button.y);
    await expectNoSidewaysScroll(page);
    await getSummary(page).click();
    await expect(qr(page)).toBeVisible();
    await expect(line).toBeVisible();
    // compared in the page itself, because it is still scrolling
    const code = await qr(page).elementHandle();
    expect(await line.evaluate((el, other) => Boolean(el.compareDocumentPosition(other!) & Node.DOCUMENT_POSITION_FOLLOWING), code)).toBe(true);
    // once the payment is seen there is nothing left to warn about
    await expect(page.getByText("Payment seen, do not pay again").or(receipt(page))).toBeVisible(PAID);
    await expect(line).toHaveCount(0);
  });
}

test("the outage line follows the service with no reload, for a second call and in an open tab", async ({ page }) => {
  let modelDown = true;
  await page.route("**/api/health", async (route) => {
    const response = await route.fetch();
    await route.fulfill({ response, json: { ...(await response.json()), modelDown } });
  });
  const line = page.getByText("The model service is failing right now.");
  await page.clock.install();
  await openRequest(page);
  modelDown = false;
  await page.getByRole("button", { name: "Start over with another text" }).click();
  await expect(getSummary(page)).toBeVisible();
  await expect(line).toHaveCount(0);

  await getSummary(page).click();
  await expect(qr(page)).toBeVisible();
  modelDown = true;
  await page.goBack();
  await expect(line).toBeVisible();

  // a node that went down hides neither the news about the model nor the known source
  await page.unroute("**/api/health");
  await page.route("**/api/health", (route) => route.fulfill({ status: 503, json: { ok: false, error: "down", modelDown: false } }));
  await page.clock.fastForward(61_000);
  await expect(line).toHaveCount(0);
  await expect(main(page).getByText("Fixture data")).toBeVisible();
});
