import { describe, expect, it } from "vitest";
import { overlaps, placeShapes, TEXT_GAP, type Box } from "@/features/landing/hero/text-boxes";
import { easeToward, MAX_PUSH, pushFrom } from "@/features/landing/hero/useDrift";

describe("push and return", () => {
  it("pushes a shape away from a near pointer by at most a few px", () => {
    const push = pushFrom(10, 0, 40);
    expect(push.x).toBeGreaterThan(0);
    expect(push.y).toBe(0);
    expect(Math.hypot(push.x, push.y)).toBeLessThanOrEqual(MAX_PUSH);
    expect(Math.hypot(...Object.values(pushFrom(0, 0, 40)))).toBeCloseTo(MAX_PUSH);
    expect(MAX_PUSH).toBeLessThan(TEXT_GAP);
  });

  it("pushes less the farther the pointer is, and nothing beyond reach", () => {
    expect(pushFrom(-30, 0, 40).x).toBeLessThan(0);
    expect(Math.abs(pushFrom(-30, 0, 40).x)).toBeLessThan(Math.abs(pushFrom(-10, 0, 40).x));
    expect(pushFrom(0, 200, 40)).toEqual({ x: 0, y: 0 });
  });

  it("eases back to rest without overshooting", () => {
    let at = pushFrom(5, 5, 40);
    const start = Math.hypot(at.x, at.y);
    for (let frame = 0; frame < 90; frame++) {
      const next = easeToward(at, { x: 0, y: 0 }, 16);
      expect(Math.sign(next.x)).not.toBe(-Math.sign(at.x));
      expect(Math.hypot(next.x, next.y)).toBeLessThan(Math.hypot(at.x, at.y));
      at = next;
    }
    expect(Math.hypot(at.x, at.y)).toBeLessThan(start / 100);
  });
});

describe("homes clear of the text", () => {
  const area: Box = { left: 0, top: 0, right: 1000, bottom: 600 };
  const text: Box = { left: 0, top: 0, right: 600, bottom: 500 };
  const keeper: Box = { left: 680, top: 150, right: 1000, bottom: 450 };
  const clear = (spot: { x: number; y: number } | null, size: number, box: Box) =>
    spot !== null && !overlaps(spot.x, spot.y, size, { left: box.left - TEXT_GAP, top: box.top - TEXT_GAP, right: box.right + TEXT_GAP, bottom: box.bottom + TEXT_GAP });

  it("moves a wish on the text to the nearest place beside it", () => {
    const [spot] = placeShapes([{ x: 560, y: 100, size: 40 }], area, [text], []);
    expect(clear(spot, 40, text)).toBe(true);
    expect(spot!.x).toBeLessThanOrEqual(600 + TEXT_GAP + 8);
  });

  it("keeps every shape in the area, off the text, off the keeper and off each other", () => {
    const wishes = [10, 300, 560, 640, 900].flatMap((x) => [{ x, y: 20, size: 48 }, { x, y: 540, size: 40 }]);
    const spots = placeShapes(wishes, area, [text], [keeper]);
    spots.forEach((spot, i) => {
      const { size } = wishes[i];
      expect(clear(spot, size, text)).toBe(true);
      expect(overlaps(spot!.x, spot!.y, size, keeper)).toBe(false);
      expect(spot!.x).toBeGreaterThanOrEqual(0);
      expect(spot!.y + size).toBeLessThanOrEqual(600);
      spots.slice(0, i).forEach((other, j) => {
        expect(overlaps(spot!.x, spot!.y, size, { left: other!.x, top: other!.y, right: other!.x + wishes[j].size, bottom: other!.y + wishes[j].size })).toBe(false);
      });
    });
  });

  it("sits behind the keeper when nothing else is free, and gives up only when the text fills the area", () => {
    const [behind] = placeShapes([{ x: 700, y: 10, size: 40 }], area, [{ ...text, right: 640 }], [{ left: 680, top: 0, right: 1000, bottom: 600 }]);
    expect(behind).not.toBeNull();
    expect(placeShapes([{ x: 0, y: 0, size: 40 }], area, [area], [])).toEqual([null]);
  });
});
