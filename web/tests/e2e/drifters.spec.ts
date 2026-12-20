import { expect, test, type Page } from "@playwright/test";

type Rect = { left: number; top: number; right: number; bottom: number };

/** The shapes, every content block of the hero and each section, and the sections, in page px. */
const scene = (page: Page) =>
  page.evaluate(() => {
    const page = (r: DOMRect) => ({ left: r.left + scrollX, top: r.top + scrollY, right: r.right + scrollX, bottom: r.bottom + scrollY });
    const layer = document.querySelector("[data-testid=drifters]")!;
    const blocks = Array.from(layer.parentElement!.children).filter((el) => el !== layer);
    // a grid stretches headings to the height of their section, so text counts as far as its words reach
    const words = (el: Element) => {
      const range = document.createRange();
      range.selectNodeContents(el);
      return range.getBoundingClientRect();
    };
    const content = blocks.flatMap((block) => [
      ...Array.from(block.querySelectorAll("h1, h2, p"), (el) => page(words(el))),
      ...Array.from(block.querySelectorAll("a, button, pre, table, ol, dl, figure, [data-testid=keeper]"), (el) => page(el.getBoundingClientRect())),
    ]);
    const shapes = Array.from(layer.querySelectorAll<SVGElement>(":scope > svg"), (el, index) => ({
      index,
      translate: el.style.translate,
      box: page(el.getBoundingClientRect()),
    }));
    return { content, shapes, sections: blocks.map((el) => page(el.getBoundingClientRect())) };
  });

const hits = (a: Rect, b: Rect) => a.right > b.left && a.left < b.right && a.bottom > b.top && a.top < b.bottom;
const shift = (translate: string) => {
  const [x, y] = translate.split(" ").map(parseFloat);
  return Math.hypot(x || 0, y || 0);
};

for (const width of [1024, 1280, 1920, 2000]) {
  test(`shapes spread over the page clear of all content at ${width} px, and give way a little to the pointer`, async ({ page }) => {
    await page.setViewportSize({ width, height: 1000 });
    await page.goto("/");
    await expect(page.getByTestId("drifters")).toHaveAttribute("data-placed", "");

    const { content, shapes, sections } = await scene(page);
    expect(content.length).toBeGreaterThan(20);
    for (const shape of shapes) for (const box of content) expect(hits(shape.box, box), `shape ${shape.index}`).toBe(false);
    const beside = sections.filter((s) => shapes.some(({ box }) => (box.top + box.bottom) / 2 >= s.top && (box.top + box.bottom) / 2 < s.bottom + 96));
    expect(beside.length).toBeGreaterThanOrEqual(4);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);

    // a shape far down the page, scrolled into view
    const far = shapes.filter((s) => s.box.top > 1200)[0];
    expect(far, "a shape below the first screen").toBeDefined();
    const shape = page.getByTestId("drifters").locator("svg").nth(far.index);
    await shape.scrollIntoViewIfNeeded();
    const box = (await shape.boundingBox())!;
    const middle = box.y + box.height / 2;
    await page.mouse.move(box.x - 120, middle);
    await page.mouse.move(box.x - 10, middle, { steps: 8 });
    const translate = () => shape.evaluate((el) => (el as SVGElement).style.translate);
    await expect.poll(async () => shift(await translate())).toBeGreaterThan(0.5);
    expect(shift(await translate())).toBeLessThanOrEqual(9);

    await page.waitForTimeout(3000);
    await expect(shape).toBeVisible();
    expect(shift(await translate())).toBeLessThan(0.5);
  });
}

for (const width of [375, 768]) {
  test(`at most two shapes beside a section and none on content at ${width} px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/");
    await expect(page.getByTestId("drifters")).toHaveAttribute("data-placed", "");
    const { content, shapes, sections } = await scene(page);
    for (const shape of shapes) for (const box of content) expect(hits(shape.box, box)).toBe(false);
    for (const s of sections) {
      expect(shapes.filter(({ box }) => (box.top + box.bottom) / 2 >= s.top && (box.top + box.bottom) / 2 < s.bottom).length).toBeLessThanOrEqual(2);
    }
  });
}

test("with reduced motion the shapes do not move", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width: 1280, height: 1000 });
  await page.goto("/");
  await expect(page.getByTestId("drifters")).toHaveAttribute("data-placed", "");
  const { shapes } = await scene(page);
  for (const { box } of shapes.filter((s) => s.box.bottom < 1000)) await page.mouse.move(box.left - 4, box.top + 4, { steps: 3 });
  await page.waitForTimeout(300);
  expect((await scene(page)).shapes.every((s) => shift(s.translate) === 0)).toBe(true);
});
