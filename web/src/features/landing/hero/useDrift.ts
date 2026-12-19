import { useEffect, type RefObject } from "react";

/** Distance from the edge of a shape at which the pointer starts to push it, px. */
const REACH = 54;
const DAMPING = 0.95;
/** Pull back to the home place, so shapes never pile up in a corner. */
const SPRING = 0.0006;
/** Shapes turn back this far from the side of the page, and this far above and below the layer, px.
 *  On a phone the header ends 32 px above it. */
const PAGE_EDGE = 8;
const ABOVE = 22;
const BELOW = 40;
/** A pointer that has not moved for this long pushes nothing, ms. */
const FRESH = 120;

const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(value, max));

/** Moves the children of the layer. Adapted from drifters.tsx in anxchywl/GoogleDevelopersGroup (MIT, Copyright (c) 2026 nu-datathon contributors). */
export function useDrift(layer: RefObject<HTMLDivElement | null>) {
  useEffect(() => {
    const node = layer.current;
    if (!node) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    const shapes = Array.from(node.children, (el, i) => ({ el: el as SVGSVGElement, phase: i * 1.7, x: 0, y: 0, vx: 0, vy: 0 }));
    // offsetLeft and offsetTop do not exist on svg, so the home places come from the computed style
    const homes = () => shapes.map(({ el }) => {
      const { left, top, width } = getComputedStyle(el);
      return { left: parseFloat(left), top: parseFloat(top), size: parseFloat(width) };
    });
    let home = homes();
    const onResize = () => { home = homes(); };
    let pointer = { x: -1e4, y: -1e4, dx: 0, dy: 0, at: -1e4 };
    let frame = 0;
    let visible = true;

    const moveTo = (x: number, y: number) => {
      const now = performance.now();
      const known = now - pointer.at < FRESH;
      pointer = { x, y, dx: known ? x - pointer.x : 0, dy: known ? y - pointer.y : 0, at: now };
    };
    const onPointer = (event: PointerEvent) => {
      if (event.pointerType !== "touch") moveTo(event.clientX, event.clientY);
    };
    // passive: a finger throws the shapes it passes and still scrolls the page
    const onTouch = (event: TouchEvent) => moveTo(event.touches[0].clientX, event.touches[0].clientY);

    const step = (now: number) => {
      const fresh = now - pointer.at < FRESH;
      const origin = node.getBoundingClientRect();
      const pageWidth = document.documentElement.clientWidth;
      shapes.forEach((s, i) => {
        const { left, top, size } = home[i];
        s.vx += Math.sin(now * 0.00042 + s.phase) * 0.016 - s.x * SPRING;
        s.vy += Math.cos(now * 0.00031 + s.phase) * 0.016 - s.y * SPRING;
        if (fresh) {
          const dx = origin.left + left + s.x + size / 2 - pointer.x;
          const dy = origin.top + top + s.y + size / 2 - pointer.y;
          const distance = Math.max(Math.hypot(dx, dy), 1);
          const radius = size / 2 + REACH;
          if (distance < radius) {
            const force = (1 - distance / radius) * 1.9;
            s.vx += (dx / distance) * force + pointer.dx * 0.12;
            s.vy += (dy / distance) * force + pointer.dy * 0.12;
          }
        }
        s.vx *= DAMPING;
        s.vy *= DAMPING;
        const x = clamp(s.x + s.vx, PAGE_EDGE - origin.left - left, pageWidth - PAGE_EDGE - origin.left - left - size);
        const y = clamp(s.y + s.vy, -ABOVE - top, origin.height + BELOW - top - size);
        if (x !== s.x + s.vx) s.vx *= -0.5;
        if (y !== s.y + s.vy) s.vy *= -0.5;
        s.x = x;
        s.y = y;
        s.el.style.translate = `${s.x.toFixed(1)}px ${s.y.toFixed(1)}px`;
      });
      frame = requestAnimationFrame(step);
    };
    const sync = () => {
      cancelAnimationFrame(frame);
      if (visible && !document.hidden && !reduced.matches) frame = requestAnimationFrame(step);
    };
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      sync();
    });

    observer.observe(node);
    window.addEventListener("resize", onResize);
    window.addEventListener("pointermove", onPointer, { passive: true });
    window.addEventListener("touchmove", onTouch, { passive: true });
    document.addEventListener("visibilitychange", sync);
    reduced.addEventListener("change", sync);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      window.removeEventListener("resize", onResize);
      window.removeEventListener("pointermove", onPointer);
      window.removeEventListener("touchmove", onTouch);
      document.removeEventListener("visibilitychange", sync);
      reduced.removeEventListener("change", sync);
    };
  }, [layer]);
}
