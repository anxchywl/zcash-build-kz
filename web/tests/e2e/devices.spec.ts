import { expect, test, type Page } from "@playwright/test";

// Viewports run here, so one project is enough.
test.beforeEach(({}, info) => test.skip(info.project.name !== "desktop"));

const SIZES = [
  [320, 568], [375, 812], [430, 932], [812, 375], [768, 1024],
  [1024, 768], [1024, 1366], [1280, 800], [1600, 900], [1920, 1080],
] as const;

const unauthorized = { status: 401, json: { error: "unauthorized" } };

const PAGES: { name: string; open: (page: Page) => Promise<void> }[] = [
  { name: "landing", open: async (page) => { await page.goto("/"); } },
  { name: "agents", open: async (page) => { await page.goto("/agents"); } },
  { name: "evidence", open: async (page) => { await page.goto("/evidence"); } },
  { name: "pricing", open: async (page) => { await page.goto("/pricing"); } },
  { name: "setup", open: async (page) => { await page.goto("/setup"); } },
  {
    name: "receipt",
    open: async (page) => {
      await page.goto("/calls/fx0000000001");
      await expect(page.getByText("Paid and served")).toBeVisible();
    },
  },
  {
    name: "dashboard signed out",
    open: async (page) => {
      await page.route(/\/api\/(stats|calls)(\?|$)/, (route) => route.fulfill(unauthorized));
      await page.goto("/dashboard");
      await expect(page.getByLabel("Operator token")).toBeVisible();
    },
  },
  {
    name: "unknown call",
    open: async (page) => {
      await page.goto("/calls/zz0000000000");
      await expect(page.getByRole("heading", { level: 1, name: "No call with this id" })).toBeVisible();
    },
  },
];

type Problem = { kind: string; what: string; value: number };

/** Measures the page in the browser. Decorative art (aria-hidden) and content inside a
 *  scrolling box such as a code panel are left out: they may be wider than the screen. */
async function measure(page: Page): Promise<{ scroll: number; problems: Problem[] }> {
  return page.evaluate(() => {
    const width = window.innerWidth;
    const problems: Problem[] = [];
    const label = (el: Element) =>
      `${el.tagName.toLowerCase()}.${String(el.className).split(" ")[0]} "${(el.textContent ?? "").trim().slice(0, 30)}"`;
    const skipped = (el: Element) => el.closest('[aria-hidden="true"]') !== null;
    const inScroller = (el: Element) => {
      for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) {
        if (["auto", "scroll"].includes(getComputedStyle(p).overflowX)) return true;
      }
      return false;
    };
    const shown = (el: Element) => {
      const r = el.getBoundingClientRect();
      return r.width > 1 && r.height > 1 && getComputedStyle(el).visibility !== "hidden";
    };
    for (const el of document.body.querySelectorAll("*")) {
      if (skipped(el) || !shown(el)) continue;
      const r = el.getBoundingClientRect();
      if ((r.right > width + 1 || r.left < -1) && !inScroller(el)) {
        problems.push({ kind: "wider than the viewport", what: label(el), value: Math.round(r.right) });
      }
      const ownText = [...el.childNodes].some((n) => n.nodeType === Node.TEXT_NODE && n.textContent!.trim());
      const size = parseFloat(getComputedStyle(el).fontSize);
      if (ownText && size < 14) problems.push({ kind: "text under 14 px", what: label(el), value: size });
      // a plain word split over two lines ("Hidde / n"), or a header link on two lines
      const text = (el.textContent ?? "").trim();
      const oneLine = el.closest("header") && el.matches("a") ? true : ownText && /^[A-Za-z]{2,20}$/.test(text);
      if (oneLine) {
        const range = document.createRange();
        range.selectNodeContents(el);
        const tops = new Set([...range.getClientRects()].filter((q) => q.width > 0).map((q) => Math.round(q.top)));
        if (tops.size > 1) problems.push({ kind: "breaks over lines", what: label(el), value: tops.size });
      }
      const target = el.matches("a[href], button, summary, input, select, textarea");
      if (target && !el.closest("code") && r.height < 44) {
        problems.push({ kind: "target under 44 px", what: label(el), value: Math.round(r.height) });
      }
    }
    return { scroll: document.documentElement.scrollWidth - width, problems };
  });
}

for (const { name, open } of PAGES) {
  test(`${name} fits every device size`, async ({ page }) => {
    const found: string[] = [];
    for (const [width, height] of SIZES) {
      await page.setViewportSize({ width, height });
      await open(page);
      const { scroll, problems } = await measure(page);
      if (scroll > 0) found.push(`${width}x${height}: scrolls sideways by ${scroll} px`);
      for (const p of problems) found.push(`${width}x${height}: ${p.kind}: ${p.what} (${p.value})`);
    }
    expect(found).toEqual([]);
  });
}

test("on a short landscape phone the first button is clear of the bottom edge", async ({ page }) => {
  await page.setViewportSize({ width: 812, height: 375 });
  await page.goto("/");
  const box = await page.getByRole("main").getByRole("link", { name: "Try a paid call" }).boundingBox();
  expect(box!.y + box!.height).toBeLessThanOrEqual(375 - 24);
});
