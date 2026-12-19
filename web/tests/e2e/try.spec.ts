import { expect, test, type Page } from "@playwright/test";
import calls from "../../fixtures/api/calls-public.json";
import challenge from "../../fixtures/api/challenge.json";
import paid from "../../fixtures/api/paid.json";

const CALL_ID = "fx0000000004";
const field = (page: Page) => page.getByLabel("Text to summarize");
const qr = (page: Page) => page.getByRole("img", { name: /QR code to pay/ });
const callWith = (id: string) => ({ ...calls.calls.find((c) => c.id === id)!, id: CALL_ID });

async function stubStatus(page: Page, id: string) {
  await page.route(`**/api/calls/${CALL_ID}`, (route) => route.fulfill({ json: callWith(id) }));
}

/** Answers the retry (the request with the payment header); the first request still hits the real stub. */
async function stubRetry(page: Page, status: number, json: object) {
  await page.route("**/api/summarize", (route) =>
    route.request().headers()["x-payment"] ? route.fulfill({ status, json }) : route.fallback(),
  );
}

async function openRequest(page: Page) {
  await page.goto("/try");
  await page.getByRole("button", { name: "Get a summary" }).click();
  await expect(page).toHaveURL(`/try?call=${CALL_ID}`);
}

async function expectNoSidewaysScroll(page: Page) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
}

test("pays for a summary on fixtures", async ({ page }) => {
  await openRequest(page);
  await expect(page.getByText("Fixture data, no payment was made")).toBeVisible();
  await expect(qr(page)).toBeVisible();
  await expect(page.getByText("0.001 TAZ")).toBeVisible();
  await expect(page.getByText("testnet, no real value")).toBeVisible();
  const uri = challenge.accepts[0].extra.uri;
  await expect(page.getByRole("link", { name: "Open in wallet" })).toHaveAttribute("href", uri);
  await expectNoSidewaysScroll(page);

  await page.getByRole("button", { name: "Check payment now" }).click();
  await expect(page.getByText(paid.output)).toBeVisible();
  await expect(page.getByRole("link", { name: "Open the receipt" })).toHaveAttribute("href", paid.receiptUrl);
  await expect(page.getByLabel("Call timeline")).toContainText("seen 4 s");
  await expect(qr(page)).toHaveCount(0);
  await expectNoSidewaysScroll(page);
});

test("fetches the summary by itself once the payment is seen, with the x402 header", async ({ page }) => {
  await openRequest(page);
  await expect(qr(page)).toBeVisible();
  const retry = page.waitForRequest((r) => Boolean(r.headers()["x-payment"]));
  await stubStatus(page, "fx0000000002");
  const request = await retry;
  expect(JSON.parse(Buffer.from(request.headers()["x-payment"], "base64url").toString())).toEqual({
    x402Version: 1,
    scheme: "zcash-shielded",
    network: "zcash-testnet",
    payload: { callId: CALL_ID },
  });
  expect(request.postDataJSON().text).toBe(await field(page).inputValue());
  await expect(page.getByText(paid.output)).toBeVisible();
});

test("keeps the call and the text over refresh and back", async ({ page }) => {
  await page.goto("/try");
  const text = "Қазақстан туралы ұзақ мәтін. Длинный текст о Казахстане. ".repeat(130);
  await field(page).fill(text);
  await page.getByRole("button", { name: "Get a summary" }).click();
  await expect(qr(page)).toBeVisible();
  await page.reload();
  await expect(qr(page)).toBeVisible();
  await expect(field(page)).toHaveValue(text.trim());
  await page.goBack();
  await expect(page).toHaveURL("/try");
  await expect(page.getByRole("button", { name: "Get a summary" })).toBeVisible();
});

test("explains an empty and a too long text next to the field", async ({ page }) => {
  await page.goto("/try");
  await page.getByRole("button", { name: "Clear text" }).click();
  await page.getByRole("button", { name: "Get a summary" }).click();
  await expect(page.getByText("Paste some text to summarize.")).toBeVisible();
  await field(page).fill("a".repeat(8001));
  await expect(page.getByText("The text is 1 over the limit of 8000 characters.")).toBeVisible();
  await expect(page).toHaveURL("/try");
});

test("shows the missing zatoshi and asks only for the rest", async ({ page }) => {
  // a shape the client could not build itself, so a rewritten URI fails here
  const uri = "zcash:utest1fixtureremainder?memo=ejQwMjpmeDAwMDAwMDAwMDQ&amount=0.00060000";
  const [terms] = challenge.accepts;
  const rest = { ...terms, extra: { ...terms.extra, uri, status: "underpaid", missingZat: 60000 } };
  let answer = () => {};
  const held = new Promise<void>((resolve) => (answer = resolve));
  await page.route("**/api/summarize", async (route) => {
    if (!route.request().headers()["x-payment"]) return route.fallback();
    await held;
    await route.fulfill({ status: 402, json: { ...challenge, accepts: [rest] } });
  });
  await stubStatus(page, "fx0000000003");
  await openRequest(page);
  await expect(page.getByText("The payment is 60000 zatoshi short.")).toBeVisible();
  await expect(page.getByText("Send 0.0006 TAZ more to the same address.")).toBeVisible();
  // the first code asks for the full price, so it must be gone before the new one arrives
  await expect(page.getByText("Getting a new payment code for the amount still due.")).toBeVisible();
  await expect(qr(page)).toHaveCount(0);
  answer();
  await expect(qr(page)).toBeVisible();
  await expect(page.getByRole("link", { name: "Open in wallet" })).toHaveAttribute("href", uri);
  await expect(page.getByText(uri, { exact: true })).toBeVisible();
});

test("offers a new request when the call expired", async ({ page }) => {
  await stubStatus(page, "fx0000000005");
  await openRequest(page);
  await expect(page.getByText("This request expired.")).toBeVisible();
  await expect(qr(page)).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Get a new request" })).toBeEnabled();
});

test("keeps the payment when the model fails and retries", async ({ page }) => {
  await stubStatus(page, "fx0000000002");
  await stubRetry(page, 502, { error: "model failed" });
  await openRequest(page);
  await expect(page.getByText("Your payment is kept and you will not pay again.")).toBeVisible();
  await stubRetry(page, 200, paid);
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(page.getByText(paid.output)).toBeVisible();
});

test("offers to restore the text on 409", async ({ page }) => {
  await stubRetry(page, 409, { error: "body changed" });
  await openRequest(page);
  await page.getByRole("button", { name: "Check payment now" }).click();
  await expect(page.getByText("This text differs from the one the call was issued for.")).toBeVisible();
  await stubRetry(page, 200, paid);
  await page.getByRole("button", { name: "Restore the original text" }).click();
  await expect(page.getByText(paid.output)).toBeVisible();
});

test("asks for the text when the link is opened in another tab", async ({ page }) => {
  await page.goto(`/try?call=${CALL_ID}`);
  await expect(page.getByText("This tab does not have the text of this call.")).toBeVisible();
  await page.getByRole("button", { name: "Get the summary" }).click();
  await expect(page.getByText(paid.output)).toBeVisible();
});

test("says when there is no such call", async ({ page }) => {
  await page.goto("/try?call=aaaaaaaaaaaa");
  await expect(page.getByText("No call with this id.")).toBeVisible();
  await page.getByRole("button", { name: "Start a new call" }).click();
  await expect(page.getByRole("button", { name: "Get a summary" })).toBeVisible();
});

test("keeps the text when the first request fails", async ({ page }) => {
  await page.route("**/api/summarize", (route) => route.fulfill({ status: 429, json: { error: "slow down" } }));
  await page.goto("/try");
  await page.getByRole("button", { name: "Get a summary" }).click();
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
  await expect(page.getByText("Live, mainnet")).toBeVisible();
  await expect(page.getByText("mainnet, real ZEC")).toBeVisible();
  await expect(page.getByText("0.001 ZEC")).toBeVisible();
  await expect(page.getByText("Fixture data")).toHaveCount(0);
});

for (const answer of ["retry", "status"] as const) {
  test(`reports an expired call without its text, from the ${answer} answer`, async ({ page }) => {
    if (answer === "retry") await stubRetry(page, 410, { error: "expired" });
    else await stubStatus(page, "fx0000000005");
    await page.goto(`/try?call=${CALL_ID}`);
    if (answer === "retry") await page.getByRole("button", { name: "Get the summary" }).click();
    await expect(page.getByText("This request expired.")).toBeVisible();
    await page.unroute(`**/api/calls/${CALL_ID}`);
    await page.route("**/api/summarize", (route) => {
      const body = JSON.parse(JSON.stringify(challenge).replaceAll(CALL_ID, "fx0000000002"));
      return route.fulfill({ status: 402, json: body });
    });
    await page.getByRole("button", { name: "Get a new request" }).click();
    await expect(page).toHaveURL("/try?call=fx0000000002");
  });
}

test("holds the call until the data source is known", async ({ page }) => {
  let release = () => {};
  const held = new Promise<void>((resolve) => (release = resolve));
  await page.route("**/api/health", async (route) => {
    await held;
    await route.fallback();
  });
  await stubStatus(page, "fx0000000002");
  await openRequest(page);
  // longer than one poll, so a payment status or a summary would have shown by now
  await page.waitForTimeout(2_500);
  await expect(page.getByText("Loading the call")).toBeVisible();
  await expect(page.getByLabel("Call timeline")).toHaveCount(0);
  await expect(page.getByText(paid.output)).toHaveCount(0);
  release();
  await expect(page.getByText(paid.output)).toBeVisible();
  await expect(page.getByText("Fixture data, no payment was made")).toBeVisible();
});

for (const failure of ["abort", "503"] as const) {
  test(`labels the source as unavailable when the health check fails (${failure})`, async ({ page }) => {
    await page.route("**/api/health", (route) =>
      failure === "abort" ? route.abort() : route.fulfill({ status: 503, json: { ok: false, error: "down" } }),
    );
    await stubStatus(page, "fx0000000002");
    await openRequest(page);
    await expect(page.getByText(paid.output)).toBeVisible();
    await expect(page.getByText("Data source unavailable, the health check did not answer")).toBeVisible();
    await page.unroute("**/api/health");
    await expect(page.getByText("Fixture data, no payment was made")).toBeVisible({ timeout: 8_000 });
  });
}

test("works with the keyboard only", async ({ page }) => {
  const tabTo = async (name: string) => {
    for (let i = 0; i < 12; i++) {
      await page.keyboard.press("Tab");
      const focused = page.locator(":focus");
      if ((await focused.textContent())?.trim() !== name) continue;
      await expect(focused).toHaveCSS("outline-style", "solid");
      return;
    }
    throw new Error(`Tab never reached ${name}`);
  };
  await page.goto("/try");
  await expect(page.getByText("Fixture data, no payment was made")).toBeVisible();
  await page.keyboard.press("Tab");
  await expect(field(page)).toBeFocused();
  await page.keyboard.press("ControlOrMeta+a");
  await page.keyboard.type("A short text typed by hand.");
  await tabTo("Get a summary");
  await page.keyboard.press("Enter");
  await expect(page.getByRole("heading", { name: "Pay for this summary" })).toBeFocused();
  await tabTo("Open in wallet");
  await tabTo("Copy payment link");
  await tabTo("Check payment now");
  await page.keyboard.press("Space");
  await expect(page.getByRole("heading", { name: "Summary", exact: true })).toBeFocused();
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
    await page.route(`**/api/calls/${CALL_ID}`, async (route) => {
      if (status === "failed") return route.abort();
      await held;
      await route.fallback();
    });
    await page.reload();
    if (status === "failed") await expect(page.getByText("The status of this call could not be checked.")).toBeVisible();
    else await expect(page.getByText("Checking the status of this call")).toBeVisible();
    await expect(qr(page)).toHaveCount(0);
    await expect(page.getByRole("link", { name: "Open in wallet" })).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Copy payment link" })).toHaveCount(0);
    if (status === "failed") {
      await stubRetry(page, 402, challenge);
      await page.getByRole("button", { name: "Try again" }).click();
    }
    answer();
    await expect(qr(page)).toBeVisible();
  });
}

test("shows the code of a fresh challenge before the first status answer", async ({ page }) => {
  await page.route(`**/api/calls/${CALL_ID}`, (route) => route.abort());
  await openRequest(page);
  await expect(page.getByText("Cannot check the payment right now.")).toBeVisible();
  await expect(qr(page)).toBeVisible();
});

test("asks for a text when an expired call is renewed without one", async ({ page }) => {
  await stubStatus(page, "fx0000000005");
  await page.goto(`/try?call=${CALL_ID}`);
  await page.getByRole("button", { name: "Clear text" }).click();
  await page.getByRole("button", { name: "Get a new request" }).click();
  await expect(page.getByText("Paste some text to summarize.")).toBeVisible();
  await expect(page).toHaveURL(`/try?call=${CALL_ID}`);
});
