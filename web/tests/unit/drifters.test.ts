import { describe, expect, it } from "vitest";
import { APART, overlaps, scatter, TEXT_GAP, type Box } from "@/features/landing/hero/text-boxes";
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

describe("scatter over the page", () => {
  // a 2000 px page with a 1120 px column of five sections, each a heading and a block of content
  const area: Box = { left: -432, top: 0, right: 1552, bottom: 3000 };
  const sections: Box[] = [0, 600, 1200, 1800, 2400].map((top) => ({ left: 0, right: 1120, top, bottom: top + 600 }));
  const content: Box[] = sections.flatMap(({ top }) => [
    { left: 0, right: 300, top: top + 20, bottom: top + 100 },
    { left: 380, right: 1120, top: top + 20, bottom: top + 520 },
  ]);
  const spots = scatter(area, content, sections, false);
  const centre = (s: { x: number; y: number; size: number }) => ({ x: s.x + s.size / 2, y: s.y + s.size / 2 });

  it("is the same on every run", () => {
    expect(scatter(area, content, sections, false)).toEqual(spots);
  });

  it("keeps every shape in the page and clear of the content", () => {
    expect(spots.length).toBeGreaterThan(10);
    for (const s of spots) {
      expect(s.x).toBeGreaterThanOrEqual(area.left);
      expect(s.x + s.size).toBeLessThanOrEqual(area.right);
      for (const box of content) {
        const kept = { left: box.left - TEXT_GAP, top: box.top - TEXT_GAP, right: box.right + TEXT_GAP, bottom: box.bottom + TEXT_GAP };
        expect(overlaps(s.x, s.y, s.size, kept)).toBe(false);
      }
    }
  });

  it("never puts two shapes close together", () => {
    spots.forEach((a, i) =>
      spots.slice(i + 1).forEach((b) => expect(Math.hypot(centre(a).x - centre(b).x, centre(a).y - centre(b).y)).toBeGreaterThanOrEqual(APART)),
    );
  });

  it("spreads them over the sections, on both sides", () => {
    const inSection = sections.filter((box) => spots.some((s) => centre(s).y >= box.top && centre(s).y < box.bottom));
    expect(inSection.length).toBeGreaterThanOrEqual(4);
    expect(spots.some((s) => s.x + s.size < 0)).toBe(true);
    expect(spots.some((s) => s.x > 1120)).toBe(true);
  });

  it("shows at most two shapes beside a section on a narrow screen, and none where there is no room", () => {
    const narrow = scatter({ left: -8, top: 0, right: 760, bottom: 3000 }, content, sections, true);
    for (const box of sections) expect(narrow.filter((s) => centre(s).y >= box.top && centre(s).y < box.bottom).length).toBeLessThanOrEqual(2);
    expect(scatter(area, [area], sections, false)).toEqual([]);
  });
});
