import { useEffect, type RefObject } from "react";
import { placeShapes, textBoxes } from "./text-boxes";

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
/** Shapes stay this far from the side of the page, px. */
const PAGE_EDGE = 8;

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

/** Shapes rest beside the text and give way a few px to a nearby pointer or finger, then ease back. Adapted from
 *  drifters.tsx in anxchywl/GoogleDevelopersGroup (MIT, Copyright (c) 2026 nu-datathon contributors). */
export function useDrift(layer: RefObject<HTMLDivElement | null>) {
  useEffect(() => {
    const node = layer.current;
    if (!node) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    const shapes = Array.from(node.children, (el) => ({
      el: el as SVGSVGElement, shown: false, size: 0, left: 0, top: 0, homeX: 0, homeY: 0, off: { x: 0, y: 0 },
    }));
    type Shape = (typeof shapes)[number];
    let pointer = { x: 0, y: 0, at: -1e4 };
    let frame = 0;
    let last = 0;
    let left = false;

    const place = (s: Shape) => {
      s.el.style.translate = `${(s.homeX + s.off.x - s.left).toFixed(1)}px ${(s.homeY + s.off.y - s.top).toFixed(1)}px`;
    };

    /** Finds a home clear of the text for every shown shape. A shape with no room stays hidden. */
    const settle = () => {
      if (left) return;
      const origin = node.getBoundingClientRect();
      const { text, art } = textBoxes(node);
      const shown = shapes.filter((s) => {
        // offsetLeft and offsetTop do not exist on svg, so the places come from the computed style
        const style = getComputedStyle(s.el);
        Object.assign(s, { left: parseFloat(style.left), top: parseFloat(style.top), size: parseFloat(style.width), off: { x: 0, y: 0 } });
        s.shown = style.visibility !== "hidden";
        return s.shown;
      });
      const area = {
        left: PAGE_EDGE - origin.left,
        right: document.documentElement.clientWidth - PAGE_EDGE - origin.left,
        top: 0,
        bottom: origin.height,
      };
      const homes = placeShapes(shown.map((s) => ({ x: s.left, y: s.top, size: s.size })), area, text, art);
      shown.forEach((s, i) => {
        const home = homes[i];
        s.shown = home !== null;
        s.el.style.opacity = home ? "" : "0";
        Object.assign(s, { homeX: home?.x ?? s.left, homeY: home?.y ?? s.top });
        place(s);
      });
      node.dataset.placed = "";
    };

    const step = (now: number) => {
      const ms = Math.min(now - last, 64);
      last = now;
      const fresh = now - pointer.at < HOLD;
      const origin = node.getBoundingClientRect();
      let moving = fresh;
      for (const s of shapes) {
        if (!s.shown) continue;
        const target = fresh
          ? pushFrom(origin.left + s.homeX + s.size / 2 - pointer.x, origin.top + s.homeY + s.size / 2 - pointer.y, s.size)
          : { x: 0, y: 0 };
        s.off = easeToward(s.off, target, ms);
        if (Math.hypot(target.x - s.off.x, target.y - s.off.y) < REST) s.off = target;
        else moving = true;
        place(s);
      }
      const onScreen = origin.bottom > 0 && origin.top < window.innerHeight;
      frame = moving && onScreen ? requestAnimationFrame(step) : 0;
    };

    const moveTo = (x: number, y: number) => {
      const origin = node.getBoundingClientRect();
      if (y < origin.top - REACH * 2 || y > origin.bottom + REACH * 2 || reduced.matches) return;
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
    let resizing = 0;
    const onResize = () => {
      cancelAnimationFrame(resizing);
      resizing = requestAnimationFrame(settle);
    };

    settle();
    void document.fonts.ready.then(settle);
    window.addEventListener("resize", onResize);
    window.addEventListener("pointermove", onPointer, { passive: true });
    window.addEventListener("touchstart", onTouch, { passive: true });
    window.addEventListener("touchmove", onTouch, { passive: true });
    reduced.addEventListener("change", settle);
    return () => {
      left = true;
      cancelAnimationFrame(frame);
      cancelAnimationFrame(resizing);
      window.removeEventListener("resize", onResize);
      window.removeEventListener("pointermove", onPointer);
      window.removeEventListener("touchstart", onTouch);
      window.removeEventListener("touchmove", onTouch);
      reduced.removeEventListener("change", settle);
    };
  }, [layer]);
}
