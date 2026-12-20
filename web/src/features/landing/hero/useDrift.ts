import { useEffect, type RefObject } from "react";
import type { Spot } from "./text-boxes";

/** Distance from the edge of a shape at which the pointer starts to push it, px. */
const REACH = 60;
/** The farthest a push moves a shape, px. Less than TEXT_GAP, so a pushed shape never reaches the text. */
export const MAX_PUSH = 8;
/** A pointer that has not moved for this long pushes nothing, so the shapes go home, ms. */
const HOLD = 250;
/** How fast a shape follows its target, ms: about two thirds of the way in this time. */
const EASE_MS = 140;
/** Closer than this to its target, px, a shape is at rest. */
const REST = 0.05;

type Point = { x: number; y: number };

/** Where a pointer at (dx, dy) from the centre of a shape pushes it: away, at most MAX_PUSH, nothing beyond reach. */
export function pushFrom(dx: number, dy: number, size: number): Point {
  const distance = Math.hypot(dx, dy);
  const radius = size / 2 + REACH;
  if (distance >= radius) return { x: 0, y: 0 };
  const strength = MAX_PUSH * (1 - distance / radius) ** 2;
  // a pointer right on the centre pushes the shape up
  if (distance < 1) return { x: 0, y: -strength };
  return { x: (dx / distance) * strength, y: (dy / distance) * strength };
}

/** One frame of easing from `now` toward `target` after `ms` milliseconds. */
export function easeToward(now: Point, target: Point, ms: number): Point {
  const t = 1 - Math.exp(-ms / EASE_MS);
  return { x: now.x + (target.x - now.x) * t, y: now.y + (target.y - now.y) * t };
}

/** Shapes give way a few px to a nearby pointer or finger, then ease back. Adapted from drifters.tsx in
 *  anxchywl/GoogleDevelopersGroup (MIT, Copyright (c) 2026 nu-datathon contributors). */
export function useDrift(layer: RefObject<HTMLDivElement | null>, spots: Spot[] | null) {
  useEffect(() => {
    const node = layer.current;
    if (!node || !spots) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    const shapes = Array.from(node.children, (el, i) => ({ el: el as SVGSVGElement, ...spots[i], off: { x: 0, y: 0 } }));
    let pointer = { x: 0, y: 0, at: -1e4 };
    let frame = 0;
    let last = 0;

    const step = (now: number) => {
      const ms = Math.min(now - last, 64);
      last = now;
      const fresh = now - pointer.at < HOLD;
      const origin = node.getBoundingClientRect();
      let moving = fresh;
      for (const s of shapes) {
        const target = fresh
          ? pushFrom(origin.left + s.x + s.size / 2 - pointer.x, origin.top + s.y + s.size / 2 - pointer.y, s.size)
          : { x: 0, y: 0 };
        if (target.x === s.off.x && target.y === s.off.y) continue;
        s.off = easeToward(s.off, target, ms);
        if (Math.hypot(target.x - s.off.x, target.y - s.off.y) < REST) s.off = target;
        else moving = true;
        s.el.style.translate = `${s.off.x.toFixed(1)}px ${s.off.y.toFixed(1)}px`;
      }
      frame = moving ? requestAnimationFrame(step) : 0;
    };

    // the pointer is always on screen, so only shapes on screen are ever pushed
    const moveTo = (x: number, y: number) => {
      if (reduced.matches) return;
      pointer = { x, y, at: performance.now() };
      if (!frame) {
        last = performance.now();
        frame = requestAnimationFrame(step);
      }
    };
    const onPointer = (event: PointerEvent) => {
      if (event.pointerType !== "touch") moveTo(event.clientX, event.clientY);
    };
    // passive: a finger nudges the shapes it touches and still scrolls the page
    const onTouch = (event: TouchEvent) => moveTo(event.touches[0].clientX, event.touches[0].clientY);

    window.addEventListener("pointermove", onPointer, { passive: true });
    window.addEventListener("touchstart", onTouch, { passive: true });
    window.addEventListener("touchmove", onTouch, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      for (const s of shapes) s.el.style.translate = "";
      window.removeEventListener("pointermove", onPointer);
      window.removeEventListener("touchstart", onTouch);
      window.removeEventListener("touchmove", onTouch);
    };
  }, [layer, spots]);
}
