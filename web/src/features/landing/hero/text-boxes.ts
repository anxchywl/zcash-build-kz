/** Shapes keep this far from the text, px. */
const TEXT_GAP = 10;

export type Box = { left: number; top: number; right: number; bottom: number };

/** The lines next to the headline as boxes in the layer. A range is as wide as its text, an element as its column. */
export function textBoxes(layer: HTMLElement): Box[] {
  const origin = layer.getBoundingClientRect();
  const texts = layer.parentElement?.querySelector("h1")?.parentElement?.children ?? [];
  return Array.from(texts, (el) => {
    const range = document.createRange();
    range.selectNodeContents(el);
    const { left, top, right, bottom } = range.getBoundingClientRect();
    return {
      left: left - origin.left - TEXT_GAP,
      top: top - origin.top - TEXT_GAP,
      right: right - origin.left + TEXT_GAP,
      bottom: bottom - origin.top + TEXT_GAP,
    };
  });
}

/** The shortest way out of the first box a shape overlaps, or null. */
export function wayOut(x: number, y: number, size: number, boxes: Box[]): { dx: number; dy: number } | null {
  const hit = boxes.find((box) => x + size > box.left && x < box.right && y + size > box.top && y < box.bottom);
  if (!hit) return null;
  const ways = [
    { dx: hit.left - size - x, dy: 0 },
    { dx: hit.right - x, dy: 0 },
    { dx: 0, dy: hit.top - size - y },
    { dx: 0, dy: hit.bottom - y },
  ];
  return ways.sort((a, b) => Math.abs(a.dx + a.dy) - Math.abs(b.dx + b.dy))[0];
}
