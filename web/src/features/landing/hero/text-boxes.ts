/** Shapes keep this far from the text column, px. More than the push in useDrift, so a pushed shape stays clear. */
export const TEXT_GAP = 24;
/** Shapes keep this far from each other and from the keeper, px. */
const SHAPE_GAP = 12;
/** Homes are looked for on a grid this fine, px. */
const STEP = 8;

export type Box = { left: number; top: number; right: number; bottom: number };
export type Wish = { x: number; y: number; size: number };

const grow = (box: Box, by: number): Box => ({ left: box.left - by, top: box.top - by, right: box.right + by, bottom: box.bottom + by });

const inLayer = (el: Element | null | undefined, origin: DOMRect): Box[] => {
  if (!el) return [];
  const { left, top, right, bottom } = el.getBoundingClientRect();
  return [{ left: left - origin.left, top: top - origin.top, right: right - origin.left, bottom: bottom - origin.top }];
};

/** The text column (headline, lead, buttons and proof line as one box) and the keeper, in the layer's px. */
export function textBoxes(layer: HTMLElement): { text: Box[]; art: Box[] } {
  const origin = layer.getBoundingClientRect();
  const hero = layer.parentElement;
  return {
    text: inLayer(hero?.querySelector("h1")?.parentElement, origin),
    art: inLayer(hero?.querySelector("[data-testid=keeper]"), origin),
  };
}

export const overlaps = (x: number, y: number, size: number, box: Box) =>
  x + size > box.left && x < box.right && y + size > box.top && y < box.bottom;

/** The free place nearest to each wish: inside the area, clear of the text, the keeper and the shapes placed
 *  before it. Clear of the keeper only if there is room; null when even the text leaves no room. */
export function placeShapes(wishes: Wish[], area: Box, text: Box[], art: Box[]): ({ x: number; y: number } | null)[] {
  const keepOut = text.map((box) => grow(box, TEXT_GAP));
  const placed: Box[] = [];
  return wishes.map(({ x, y, size }) => {
    const free = (cx: number, cy: number, avoid: Box[]) =>
      !keepOut.some((box) => overlaps(cx, cy, size, box)) && !avoid.some((box) => overlaps(cx, cy, size, box));
    const nearest = (avoid: Box[]) => {
      let best: { x: number; y: number } | null = null;
      let bestDistance = Infinity;
      for (let cy = area.top; cy + size <= area.bottom; cy += STEP) {
        for (let cx = area.left; cx + size <= area.right; cx += STEP) {
          const distance = (cx - x) ** 2 + (cy - y) ** 2;
          if (distance < bestDistance && free(cx, cy, avoid)) [best, bestDistance] = [{ x: cx, y: cy }, distance];
        }
      }
      return best;
    };
    const others = placed.map((box) => grow(box, SHAPE_GAP));
    const spot = nearest([...others, ...art.map((box) => grow(box, SHAPE_GAP))]) ?? nearest(others);
    if (spot) placed.push({ left: spot.x, top: spot.y, right: spot.x + size, bottom: spot.y + size });
    return spot;
  });
}
