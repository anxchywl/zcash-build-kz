import { expect, test, type Page } from "@playwright/test";

const theme = (page: Page) => page.locator("html").getAttribute("data-theme");
const stored = (page: Page) => page.evaluate(() => localStorage.getItem("zatoll-theme"));
const background = (page: Page) => page.evaluate(() => getComputedStyle(document.body).backgroundColor);
const LIGHT = "rgb(245, 247, 250)";
const DARK = "rgb(20, 19, 17)";

// The paywall allows 10 new calls a minute per address, so every test calls from its own.
test.beforeEach(async ({ page }) => {
  const byte = () => Math.floor(Math.random() * 256);
  await page.context().setExtraHTTPHeaders({ "x-forwarded-for": `10.${byte()}.${byte()}.${byte()}` });
});

/** Keeps the theme the page has when its body appears, which is before anything is painted. */
const watchFirstTheme = (page: Page) =>
  page.addInitScript(() => {
    new MutationObserver((_, observer) => {
      if (!document.body) return;
      (window as unknown as { firstTheme?: string }).firstTheme = document.documentElement.dataset.theme;
      observer.disconnect();
    }).observe(document, { childList: true, subtree: true });
  });

test("the switch sets the theme, stores it and keeps it over a reload without a flash", async ({ page }) => {
  await watchFirstTheme(page);
  await page.goto("/");
  expect(await theme(page)).toBe("light");
  expect(await stored(page)).toBeNull();
  expect(await background(page)).toBe(LIGHT);

  await page.getByRole("button", { name: "Switch to dark theme" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  expect(await stored(page)).toBe("dark");
  expect(await background(page)).toBe(DARK);

  await page.reload();
  expect(await page.evaluate(() => (window as unknown as { firstTheme?: string }).firstTheme)).toBe("dark");
  expect(await background(page)).toBe(DARK);
  await page.getByRole("button", { name: "Switch to light theme" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  expect(await stored(page)).toBe("light");
});

test("without a choice the page follows the system, and a choice wins over it", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "dark" });
  await page.goto("/agents");
  expect(await theme(page)).toBe("dark");
  await expect(page.getByRole("button", { name: "Switch to light theme" })).toBeVisible();
  await page.emulateMedia({ colorScheme: "light" });
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");

  await page.getByRole("button", { name: "Switch to dark theme" }).click();
  await page.emulateMedia({ colorScheme: "dark" });
  await page.emulateMedia({ colorScheme: "light" });
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
});

test("works when the browser blocks storage", async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, "localStorage", { get: () => { throw new Error("blocked"); } });
  });
  await page.goto("/");
  await page.getByRole("button", { name: "Switch to dark theme" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  // a change of the system does not undo the pick
  await page.emulateMedia({ colorScheme: "dark" });
  await page.emulateMedia({ colorScheme: "light" });
  await expect(page.getByRole("button", { name: "Switch to light theme" })).toBeVisible();
  expect(await theme(page)).toBe("dark");
});

test("another tab follows a pick", async ({ page, context }) => {
  await page.goto("/");
  const other = await context.newPage();
  await other.goto("/agents");
  await page.getByRole("button", { name: "Switch to dark theme" }).click();
  await expect(other.locator("html")).toHaveAttribute("data-theme", "dark");
  await expect(other.getByRole("button", { name: "Switch to light theme" })).toHaveCount(1);
});

test("no fade with reduced motion", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await page.evaluate(() => {
    document.startViewTransition = () => { throw new Error("a fade started"); };
  });
  await page.getByRole("button", { name: "Switch to dark theme" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
});

test("a dark page prints in light colors", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "dark" });
  await page.goto("/calls/fx0000000001");
  expect(await background(page)).toBe(DARK);
  await page.emulateMedia({ media: "print", colorScheme: "dark" });
  expect(await background(page)).toBe(LIGHT);
});

/** Every text under 4.5:1 on the nearest background behind it. */
const lowContrast = (page: Page) =>
  page.evaluate(() => {
    const ctx = document.createElement("canvas").getContext("2d", { willReadFrequently: true })!;
    // the canvas turns any color syntax into bytes
    const bytes = (color: string) => {
      ctx.clearRect(0, 0, 1, 1);
      ctx.fillStyle = color;
      ctx.fillRect(0, 0, 1, 1);
      return Array.from(ctx.getImageData(0, 0, 1, 1).data);
    };
    const light = (rgb: number[]) => {
      const [r, g, b] = rgb.map((v) => v / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
      return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    };
    const found: string[] = [];
    for (const el of document.querySelectorAll("body *")) {
      const box = el.getBoundingClientRect();
      const hasText = Array.from(el.childNodes).some((node) => node.nodeType === Node.TEXT_NODE && node.textContent?.trim());
      if (!hasText || box.width <= 1 || el.closest("svg, script, [aria-hidden=true], :disabled")) continue;
      let behind: Element | null = el;
      while (behind && bytes(getComputedStyle(behind).backgroundColor)[3] < 255) behind = behind.parentElement;
      const [a, b] = [getComputedStyle(el).color, getComputedStyle(behind ?? document.body).backgroundColor]
        .map((color) => light(bytes(color).slice(0, 3)))
        .sort((x, y) => y - x);
      const ratio = (a + 0.05) / (b + 0.05);
      if (ratio < 4.5) found.push(`${ratio.toFixed(2)} ${el.tagName} ${el.textContent?.trim().slice(0, 30)}`);
    }
    return found;
  });

for (const colorScheme of ["light", "dark"] as const) {
  test(`text holds 4.5:1 on every page in the ${colorScheme} theme`, async ({ page }) => {
    await page.emulateMedia({ colorScheme, reducedMotion: "reduce" });
    for (const path of ["/", "/agents", "/setup", "/evidence", "/pricing", "/calls/fx0000000001", "/dashboard", "/try"]) {
      await page.goto(path);
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      expect(await lowContrast(page), path).toEqual([]);
    }
    await page.route("**/api/calls/*", () => new Promise(() => {}));
    await page.getByRole("button", { name: "Get a summary" }).click();
    const code = page.getByRole("img", { name: /QR code to pay/ });
    await expect(code).toBeVisible();
    expect(await lowContrast(page), "payment").toEqual([]);
    // dark modules on a light tile in both themes, many wallets cannot read an inverted code
    expect(await code.evaluate((el) => [getComputedStyle(el).fill, getComputedStyle(el.closest("figure")!).backgroundColor]))
      .toEqual(["rgb(14, 23, 38)", "rgb(255, 255, 255)"]);
  });
}

test("the header stays in sight, and the focus in it leaves the page where it is", async ({ page }) => {
  await page.goto("/");
  const header = page.getByRole("banner");
  await page.mouse.wheel(0, 900);
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(400);
  await expect(header.getByRole("link", { name: "For agents" })).toBeInViewport({ ratio: 1 });
  const box = (await header.boundingBox())!;
  expect(box.y + box.height).toBeLessThanOrEqual(66);
  // a keyboard user gets the hidden row back
  const before = await page.evaluate(() => window.scrollY);
  await header.getByRole("link", { name: "Try a paid call" }).focus();
  await page.keyboard.press("Tab");
  await page.keyboard.press("Shift+Tab");
  await page.keyboard.press("Shift+Tab");
  await expect(header.getByRole("link", { name: "Zatoll" })).toBeFocused();
  await expect(header.getByRole("link", { name: "Zatoll" })).toBeInViewport({ ratio: 1 });
  expect(await page.evaluate(() => window.scrollY)).toBe(before);
});

test("the header does not cover the payment step the page scrolls to", async ({ page }) => {
  await page.setViewportSize({ width: 768, height: 600 });
  await page.route("**/api/calls/*", () => new Promise(() => {}));
  await page.goto("/try");
  await page.getByRole("button", { name: "Get a summary" }).click();
  const heading = page.getByRole("heading", { name: "Pay for this summary" });
  await expect(heading).toBeInViewport({ ratio: 1 });
  // both in one read, and again until the smooth scroll has ended
  const gap = () =>
    heading.evaluate((el) => el.getBoundingClientRect().top - document.querySelector("header")!.getBoundingClientRect().bottom);
  let last = NaN;
  await expect.poll(async () => {
    const [before, now] = [last, await gap()];
    last = now;
    return before === now;
  }, { intervals: [200] }).toBe(true);
  expect(last).toBeGreaterThanOrEqual(0);
  expect(last).toBeLessThan(40);
});

test("a page that does not exist keeps the picked theme", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "light" });
  await page.goto("/");
  await page.getByRole("button", { name: "Switch to dark theme" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  for (const path of ["/calls/aaaaaaaaaaaa", "/nope"]) {
    await page.goto(path);
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
    await expect(page.getByRole("button", { name: "Switch to light theme" })).toBeVisible();
  }
});
