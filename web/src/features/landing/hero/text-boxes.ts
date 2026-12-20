import { useEffect, useState, type RefObject } from "react";

/** Shapes keep this far from any content, px. More than the push in useDrift plus a turned corner. */
export const TEXT_GAP = 24;
/** One shape at most per cell of this grid, px, so they spread evenly. */
const CELL = 220;
/** The share of free cells that get a shape. */
const DENSITY = 0.55;
/** Places tried in a cell before it stays empty. */
const TRIES = 6;
/** Centres of two shapes stay this far apart, px. */
export const APART = 150;
/** At most this many shapes on each side of one section, on a wide and on a narrow screen. */
const PER_SIDE = { wide: 2, narrow: 1 };
/** Below this width the page has one column and no gutter, px. */
export const NARROW = 1024;
const SIZES = [32, 40, 48, 56, 64];
/** Shapes stay this far from the side of the page, px. */
const PAGE_EDGE = 8;

export type Box = { left: number; top: number; right: number; bottom: number };
export type Spot = { x: number; y: number; size: number; kind: number; turn: number };

const grow = (box: Box, by: number): Box => ({ left: box.left - by, top: box.top - by, right: box.right + by, bottom: box.bottom + by });

export const overlaps = (x: number, y: number, size: number, box: Box) =>
  x + size > box.left && x < box.right && y + size > box.top && y < box.bottom;

/** A small seeded random source, so the layout is the same on every load. */
function seeded(seed: number) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Shapes on a jittered grid over the area: clear of the content, apart from each other, a few on each side of a section. */
export function scatter(area: Box, content: Box[], sections: Box[], narrow: boolean, seed = 402): Spot[] {
  const random = seeded(seed);
  const keepOut = content.map((box) => grow(box, TEXT_GAP));
  const cap = narrow ? PER_SIDE.narrow : PER_SIDE.wide;
  const middle = (area.left + area.right) / 2;
  const count = new Map<string, number>();
  const spots: Spot[] = [];
  for (let top = area.top; top < area.bottom; top += CELL) {
    for (let left = area.left; left < area.right; left += CELL) {
      // every cell draws the same numbers whether it keeps a shape or not, so one cell never moves another
      const size = SIZES[Math.floor(random() * SIZES.length)];
      const kind = Math.floor(random() * 4);
      const turn = Math.round((random() * 2 - 1) * 16);
      const keep = random() <= DENSITY;
      const tries = Array.from({ length: TRIES }, () => ({ x: left + random() * (CELL - size), y: top + random() * (CELL - size) }));
      const spot = tries.find(({ x, y }) =>
        x + size <= area.right && y + size <= area.bottom && !keepOut.some((box) => overlaps(x, y, size, box)));
      if (!keep || !spot) continue;
      const { x, y } = spot;
      const near = spots.some((s) => Math.hypot(s.x + s.size / 2 - x - size / 2, s.y + s.size / 2 - y - size / 2) < APART);
      const section = sections.findIndex((box) => y + size / 2 >= box.top && y + size / 2 < box.bottom);
      const side = `${section} ${x + size / 2 < middle ? "left" : "right"}`;
      if (near || (count.get(side) ?? 0) >= cap) continue;
      count.set(side, (count.get(side) ?? 0) + 1);
      spots.push({ x, y, size, kind, turn });
    }
  }
  return spots;
}

/** The hero and each section of the landing page, and every block inside them, in the layer's px. */
export function contentBoxes(layer: HTMLElement): { content: Box[]; sections: Box[] } {
  const origin = layer.getBoundingClientRect();
  const inLayer = (el: Element): Box => {
    const { left, top, right, bottom } = el.getBoundingClientRect();
    return { left: left - origin.left, top: top - origin.top, right: right - origin.left, bottom: bottom - origin.top };
  };
  // a grid stretches a heading to the height of its section, so a block counts as far as its contents reach
  const contents = (el: Element): Box => {
    const range = document.createRange();
    range.selectNodeContents(el);
    const { left, top, right, bottom } = range.getBoundingClientRect();
    return { left: left - origin.left, top: top - origin.top, right: right - origin.left, bottom: bottom - origin.top };
  };
  const blocks = Array.from(layer.parentElement?.children ?? []).filter((el) => el !== layer);
  const boxes = blocks.map(inLayer);
  const sections = boxes.map((box, i) => ({ ...box, bottom: boxes[i + 1]?.top ?? origin.height }));
  // the gaps between sections belong to the column too: shapes go beside a section, not between two
  const gaps = boxes.slice(1).map((box, i) => ({ ...box, top: boxes[i].bottom, bottom: box.top + 1 }));
  return { content: [...blocks.flatMap((block) => Array.from(block.children, contents)), ...gaps], sections };
}

/** The shapes for the page as it is laid out now; null until the fonts have loaded. */
export function useScatter(layer: RefObject<HTMLDivElement | null>): Spot[] | null {
  const [spots, setSpots] = useState<Spot[] | null>(null);
  useEffect(() => {
    const node = layer.current;
    const page = node?.parentElement;
    if (!node || !page) return;
    let left = false;
    let frame = 0;
    const lay = () => {
      if (left) return;
      const origin = node.getBoundingClientRect();
      const { content, sections } = contentBoxes(node);
      const width = document.documentElement.clientWidth;
      const area = { left: PAGE_EDGE - origin.left, right: width - PAGE_EDGE - origin.left, top: 0, bottom: origin.height };
      setSpots(scatter(area, content, sections, width < NARROW));
    };
    const later = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(lay);
    };
    const watch = new ResizeObserver(later);
    void document.fonts.ready.then(() => {
      if (left) return;
      lay();
      watch.observe(page);
    });
    window.addEventListener("resize", later);
    return () => {
      left = true;
      cancelAnimationFrame(frame);
      watch.disconnect();
      window.removeEventListener("resize", later);
    };
  }, [layer]);
  return spots;
}
