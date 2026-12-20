import { expect, test, type Page } from "@playwright/test";

type Rect = { left: number; top: number; right: number; bottom: number };

/** The shown shapes and the headline, lead, buttons and proof line, in page px. */
const scene = (page: Page) =>
  page.evaluate(() => {
    const rect = (el: Element) => {
      const { left, top, right, bottom } = el.getBoundingClientRect();
      return { left, top, right, bottom };
    };
    const texts = Array.from(document.querySelector("h1")!.parentElement!.children, rect);
    const shapes = Array.from(document.querySelectorAll<SVGElement>("[data-testid=drifters] > svg"))
      .map((el, index) => ({ index, translate: el.style.translate, box: rect(el), style: getComputedStyle(el) }))
      .filter(({ style }) => style.opacity !== "0" && style.visibility !== "hidden")
      .map(({ index, translate, box }) => ({ index, translate, box }));
    return { texts, shapes };
  });

const hits = (a: Rect, b: Rect) => a.right > b.left && a.left < b.right && a.bottom > b.top && a.top < b.bottom;
const shift = (a: string, b: string) => {
  const [ax, ay] = a.split(" ").map(parseFloat);
  const [bx, by] = b.split(" ").map(parseFloat);
  return Math.hypot(ax - bx, (ay || 0) - (by || 0));
};

for (const width of [1024, 1280, 1920]) {
  test(`shapes keep off the hero text at ${width} px, and a lower shape gives way and comes back`, async ({ page }) => {
    await page.setViewportSize({ width, height: 1000 });
    await page.goto("/");
    await page.evaluate(() => document.fonts.ready);
    await expect(page.getByTestId("drifters")).toHaveAttribute("data-placed", "");

    const { texts, shapes } = await scene(page);
    expect(texts).toHaveLength(4);
    expect(shapes.length).toBeGreaterThanOrEqual(5);
    for (const shape of shapes) for (const text of texts) expect(hits(shape.box, text), `shape ${shape.index}`).toBe(false);

    const buttons = texts[2];
    const lower = shapes.filter((s) => s.box.top > buttons.bottom).sort((a, b) => b.box.bottom - a.box.bottom)[0];
    expect(lower, "a shape below the buttons").toBeDefined();
    const { box } = lower;
    const middle = (box.top + box.bottom) / 2;
    await page.mouse.move(box.left - 120, middle);
    await page.mouse.move(box.left - 10, middle, { steps: 8 });

    const shape = page.getByTestId("drifters").locator("svg").nth(lower.index);
    const translate = () => shape.evaluate((el) => (el as SVGElement).style.translate);
    await expect.poll(async () => shift(await translate(), lower.translate)).toBeGreaterThan(0.5);
    expect(shift(await translate(), lower.translate)).toBeLessThanOrEqual(9);

    await page.waitForTimeout(3000);
    await expect(shape).toBeVisible();
    expect(await shape.evaluate((el) => getComputedStyle(el).opacity)).not.toBe("0");
    expect(shift(await translate(), lower.translate)).toBeLessThan(0.5);
    const after = await scene(page);
    for (const s of after.shapes) for (const text of after.texts) expect(hits(s.box, text), `shape ${s.index}`).toBe(false);
  });
}

test("with reduced motion the shapes do not move", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width: 1280, height: 1000 });
  await page.goto("/");
  await expect(page.getByTestId("drifters")).toHaveAttribute("data-placed", "");
  const before = await scene(page);
  for (const { box } of before.shapes) await page.mouse.move(box.left - 4, box.top + 4, { steps: 3 });
  await page.waitForTimeout(300);
  expect((await scene(page)).shapes.map((s) => s.translate)).toEqual(before.shapes.map((s) => s.translate));
});

test("at most two shapes show on a narrow screen", async ({ page }) => {
  await page.setViewportSize({ width: 768, height: 1000 });
  await page.goto("/");
  await expect(page.getByTestId("drifters")).toHaveAttribute("data-placed", "");
  expect((await scene(page)).shapes.length).toBeLessThanOrEqual(2);
});
