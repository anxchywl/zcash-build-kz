import { useEffect, type RefObject } from "react";
import { textBoxes, wayOut, type Box } from "./text-boxes";

/** Distance from the edge of a shape at which the pointer starts to push it, px. */
const REACH = 54;
const DAMPING = 0.95;
/** Pull back to the home place. */
const SPRING = 0.002;
/** Shapes turn back this far from the side of the page, and this far above and below the layer, px.
 *  On a phone the header ends 32 px above it. */
const PAGE_EDGE = 8;
const ABOVE = 22;
const BELOW = 40;
/** A pointer that has not moved for this long pushes nothing, ms. */
const FRESH = 120;
/** Slower than this, px per frame, and this close to home, px, a shape is at rest. */
const REST_SPEED = 0.03;
const REST_OFFSET = 0.5;

const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(value, max));

/** Shapes rest until a pointer pushes them, come back and never cover the text. Adapted from drifters.tsx in
 *  anxchywl/GoogleDevelopersGroup (MIT, Copyright (c) 2026 nu-datathon contributors). */
export function useDrift(layer: RefObject<HTMLDivElement | null>) {
  useEffect(() => {
    const node = layer.current;
    if (!node) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    const shapes = Array.from(node.children, (el) => ({
      el: el as SVGSVGElement, shown: false, size: 0, homeX: 0, homeY: 0, x: 0, y: 0, vx: 0, vy: 0, left: 0, top: 0,
    }));
    type Shape = (typeof shapes)[number];
    let texts: Box[] = [];
    let pointer = { x: -1e4, y: -1e4, dx: 0, dy: 0, at: -1e4 };
    let frame = 0;
    let left = false;

    const bounds = (size: number) => {
      const origin = node.getBoundingClientRect();
      const pageWidth = document.documentElement.clientWidth;
      return {
        minX: PAGE_EDGE - origin.left,
        maxX: pageWidth - PAGE_EDGE - origin.left - size,
        minY: -ABOVE,
        maxY: origin.height + BELOW - size,
      };
    };
    const place = (s: Shape) => {
      s.el.style.translate = `${(s.x - s.left).toFixed(1)}px ${(s.y - s.top).toFixed(1)}px`;
    };

    /** Finds a home next to the text for every shape and puts it there. A shape with no room stays hidden. */
    const settle = () => {
      if (left) return;
      texts = textBoxes(node);
      for (const s of shapes) {
        // offsetLeft and offsetTop do not exist on svg, so the places come from the computed style
        const style = getComputedStyle(s.el);
        s.left = parseFloat(style.left);
        s.top = parseFloat(style.top);
        s.size = parseFloat(style.width);
        const { minX, maxX, minY, maxY } = bounds(s.size);
        // inside the page first, also for a shape that ends up hidden: it would make the page scroll sideways
        s.homeX = clamp(s.left, minX, maxX);
        s.homeY = s.top;
        for (let i = 0; i < texts.length; i++) {
          const way = wayOut(s.homeX, s.homeY, s.size, texts);
          if (!way) break;
          s.homeX += way.dx;
          s.homeY += way.dy;
        }
        const fits = s.homeX >= minX && s.homeX <= maxX && s.homeY >= minY && s.homeY <= maxY;
        const free = fits && !wayOut(s.homeX, s.homeY, s.size, texts);
        s.el.style.opacity = free ? "" : "0";
        s.shown = free && style.visibility !== "hidden";
        if (!free) s.homeX = clamp(s.homeX, minX, maxX);
        Object.assign(s, { x: s.homeX, y: s.homeY, vx: 0, vy: 0 });
        place(s);
      }
    };

    const push = (s: Shape, origin: DOMRect) => {
      const dx = origin.left + s.x + s.size / 2 - pointer.x;
      const dy = origin.top + s.y + s.size / 2 - pointer.y;
      const distance = Math.max(Math.hypot(dx, dy), 1);
      const radius = s.size / 2 + REACH;
      if (distance >= radius) return;
      const force = (1 - distance / radius) * 1.9;
      s.vx += (dx / distance) * force + pointer.dx * 0.12;
      s.vy += (dy / distance) * force + pointer.dy * 0.12;
    };

    const step = (now: number) => {
      const fresh = now - pointer.at < FRESH;
      const origin = node.getBoundingClientRect();
      let moving = fresh;
      for (const s of shapes) {
        if (!s.shown) continue;
        s.vx += (s.homeX - s.x) * SPRING;
        s.vy += (s.homeY - s.y) * SPRING;
        if (fresh) push(s, origin);
        s.vx *= DAMPING;
        s.vy *= DAMPING;
        const { minX, maxX, minY, maxY } = bounds(s.size);
        const x = clamp(s.x + s.vx, minX, maxX);
        const y = clamp(s.y + s.vy, minY, maxY);
        // a shape stops at the text and slides along it
        const way = wayOut(x, y, s.size, texts);
        if (x !== s.x + s.vx || way?.dx) s.vx *= -0.5;
        if (y !== s.y + s.vy || way?.dy) s.vy *= -0.5;
        s.x = x + (way?.dx ?? 0);
        s.y = y + (way?.dy ?? 0);
        // one that the text keeps from its home rests where it is
        const arrived = way !== null || Math.hypot(s.homeX - s.x, s.homeY - s.y) < REST_OFFSET;
        if (!arrived || Math.hypot(s.vx, s.vy) > REST_SPEED) moving = true;
        place(s);
      }
      const onScreen = origin.bottom > 0 && origin.top < window.innerHeight;
      frame = moving && onScreen ? requestAnimationFrame(step) : 0;
    };
    const wake = () => {
      if (!frame && !reduced.matches) frame = requestAnimationFrame(step);
    };

    const moveTo = (x: number, y: number) => {
      const origin = node.getBoundingClientRect();
      if (y < origin.top - REACH * 2 || y > origin.bottom + REACH * 2) return;
      const now = performance.now();
      const known = now - pointer.at < FRESH;
      pointer = { x, y, dx: known ? x - pointer.x : 0, dy: known ? y - pointer.y : 0, at: now };
      wake();
    };
    const onPointer = (event: PointerEvent) => {
      if (event.pointerType !== "touch") moveTo(event.clientX, event.clientY);
    };
    // passive: a finger throws the shapes it passes and still scrolls the page
    const onTouch = (event: TouchEvent) => moveTo(event.touches[0].clientX, event.touches[0].clientY);

    settle();
    void document.fonts.ready.then(settle);
    window.addEventListener("resize", settle);
    window.addEventListener("pointermove", onPointer, { passive: true });
    window.addEventListener("touchmove", onTouch, { passive: true });
    reduced.addEventListener("change", settle);
    return () => {
      left = true;
      cancelAnimationFrame(frame);
      window.removeEventListener("resize", settle);
      window.removeEventListener("pointermove", onPointer);
      window.removeEventListener("touchmove", onTouch);
      reduced.removeEventListener("change", settle);
    };
  }, [layer]);
}
