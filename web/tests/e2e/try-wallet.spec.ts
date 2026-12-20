import { expect, test, type Browser, type Page } from "@playwright/test";

const wallet = (page: Page) => page.getByRole("link", { name: "Open in wallet" });
const qr = (page: Page) => page.getByRole("img", { name: /QR code to pay/ });
const HINT = "Opens a Zcash wallet on this computer, if you have one. Otherwise scan the code with your phone.";

test.skip(({ viewport }) => viewport?.width !== 1280, "the contexts set their own size and touch");

async function openPanel(browser: Browser, width: number, height: number, touch: boolean) {
  const context = await browser.newContext({ viewport: { width, height }, hasTouch: touch, isMobile: touch });
  const byte = () => Math.floor(Math.random() * 256);
  await context.setExtraHTTPHeaders({ "x-forwarded-for": `10.${byte()}.${byte()}.${byte()}` });
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  const page = await context.newPage();
  // held, so the payment code stays up while the test looks at it
  await page.route("**/api/calls/*", () => new Promise(() => {}));
  await page.goto("/try");
  await page.getByRole("button", { name: "Get a summary" }).click();
  await expect(qr(page)).toBeVisible();
  return { context, page };
}

/** Both in one go: the page still scrolls to the panel, so two reads one after the other would not match. */
async function places(page: Page) {
  const code = await qr(page).elementHandle();
  return wallet(page).evaluate((el, qrEl) => {
    const at = ({ top, bottom }: DOMRect) => ({ top, bottom });
    return { link: at(el.getBoundingClientRect()), code: at(qrEl!.getBoundingClientRect()) };
  }, code);
}

test("a phone gets the gold wallet link above the code", async ({ browser }) => {
  const { context, page } = await openPanel(browser, 375, 812, true);
  const { link, code } = await places(page);
  expect(link.bottom).toBeLessThanOrEqual(code.top);
  await expect(page.getByText(HINT)).toBeHidden();
  expect(await wallet(page).evaluate((el) => getComputedStyle(el).backgroundColor)).not.toBe("rgba(0, 0, 0, 0)");
  await context.close();
});

for (const [width, height] of [[1280, 800], [375, 812]] as const) {
  test(`a computer at ${width} px gets the code first and the link says when no wallet opened`, async ({ browser }) => {
    const { context, page } = await openPanel(browser, width, height, false);
    const { link, code } = await places(page);
    expect(link.top).toBeGreaterThanOrEqual(code.bottom);
    await expect(page.getByText(HINT)).toBeVisible();
    expect(await wallet(page).evaluate((el) => getComputedStyle(el).backgroundColor)).toBe("rgba(0, 0, 0, 0)");
    const size = async (el: ReturnType<typeof wallet>) => el.evaluate((node) => [node.clientWidth, node.clientHeight]);
    const before = await size(wallet(page));
    // the test browser has no handler for zcash: links, so nothing takes the page's focus
    await wallet(page).click();
    const missing = page.getByRole("link", { name: "No wallet found, scan the code" });
    await expect(missing).toBeVisible({ timeout: 4_000 });
    await expect(page.getByRole("status").filter({ hasText: "No Zcash wallet opened." })).toHaveCount(1);
    expect(await size(missing)).toEqual(before);
    await expect(wallet(page)).toBeVisible({ timeout: 6_000 });
    await expect(qr(page)).toBeVisible();
    await context.close();
  });
}

test("the copy button says Copied in its own label, then goes back", async ({ browser }) => {
  const { context, page } = await openPanel(browser, 375, 812, true);
  const button = page.getByRole("button", { name: "Copy payment link" });
  // offsets inside the page, so a scroll from the click does not count as a shift
  const place = (el: ReturnType<typeof page.getByText>) =>
    el.evaluate((node: HTMLElement) => [node.offsetTop, node.offsetWidth, node.offsetHeight]);
  const before = await place(button);
  const below = await place(page.getByText(/^Pay from a shielded balance/));
  await button.click();
  const copied = page.getByRole("button", { name: "Copied", exact: true });
  await expect(copied).toBeVisible();
  expect(await place(copied)).toEqual(before);
  expect(await place(page.getByText(/^Pay from a shielded balance/))).toEqual(below);
  await expect(page.getByRole("status").filter({ hasText: "Copied the payment link." })).toHaveCount(1);
  expect(await page.evaluate(() => navigator.clipboard.readText())).toMatch(/^zcash:/);
  await expect(button).toBeVisible({ timeout: 3_000 });
  await context.close();
});
