import { useEffect, type RefObject } from "react";
import styles from "./keeper.module.css";

/** How long each action runs, ms. The same numbers are in keeper.module.css. */
const ACTIONS = { paid: 3000, look: 2000, tip: 1400, guard: 1600, beep: 1400 } as const;
type Action = keyof typeof ACTIONS;
const IDLE: Action[] = ["look", "tip", "guard", "beep"];
const BLINK = 200;
/** An idle action that a payment interrupts runs to its end this many times faster. */
const HURRY = 4;

const between = (min: number, max: number) => min + Math.random() * (max - min);

/** Adapted from site/mascot.js in anxchywl/Shumy, see README. Idle actions, blinking, a gaze that follows the mouse, and "paid" when the hero button is pointed at. */
export function useKeeper(scene: RefObject<HTMLDivElement | null>) {
  useEffect(() => {
    const node = scene.current;
    if (!node) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    const gaze = node.querySelector<SVGGElement>(`.${styles.gaze}`);
    const payLink = node.closest("[data-hero]")?.querySelector("[data-pay]");
    const timers = { act: 0, next: 0, blink: 0, open: 0 };
    let last: Action | null = null;
    let until = 0;
    let paying = false;
    const canMove = () => !reduced.matches && !document.hidden;

    const play = (action: Action) => {
      node.dataset.act = last = action;
      until = performance.now() + ACTIONS[action];
      timers.act = window.setTimeout(() => {
        delete node.dataset.act;
        paying = false;
      }, ACTIONS[action]);
    };
    const pay = () => {
      // a payment runs to its end: the bar never drops on the agent half way
      if (!canMove() || paying) return;
      paying = true;
      if (!node.dataset.act) return play("paid");
      clearTimeout(timers.act);
      for (const animation of node.getAnimations({ subtree: true })) {
        if (animation.effect?.getComputedTiming().iterations !== Infinity) animation.updatePlaybackRate(HURRY);
      }
      timers.act = window.setTimeout(() => play("paid"), Math.max(until - performance.now(), 0) / HURRY);
    };

    const scheduleNext = () => {
      timers.next = window.setTimeout(() => {
        const choices = IDLE.filter((action) => action !== last);
        if (!node.dataset.act) play(choices[Math.floor(Math.random() * choices.length)]);
        scheduleNext();
      }, between(4000, 7000));
    };
    const scheduleBlink = () => {
      timers.blink = window.setTimeout(() => {
        node.dataset.blink = "";
        timers.open = window.setTimeout(() => delete node.dataset.blink, BLINK);
        scheduleBlink();
      }, between(1800, 4800));
    };
    const stop = () => {
      Object.values(timers).forEach(clearTimeout);
      paying = false;
      delete node.dataset.act;
      delete node.dataset.blink;
      gaze?.style.removeProperty("transform");
    };
    const sync = () => {
      stop();
      if (!canMove()) return;
      scheduleNext();
      scheduleBlink();
    };
    const follow = (event: PointerEvent) => {
      if (event.pointerType !== "mouse" || !gaze || !canMove()) return;
      const box = node.getBoundingClientRect();
      const dx = event.clientX - (box.left + box.width * 0.27);
      const dy = event.clientY - (box.top + box.height * 0.48);
      const distance = Math.max(Math.hypot(dx, dy), 1);
      const reach = Math.min(distance / 60, 1) * 6;
      gaze.style.transform = `translate(${(dx / distance) * reach}px, ${(dy / distance) * reach}px)`;
    };

    sync();
    payLink?.addEventListener("pointerenter", pay);
    payLink?.addEventListener("focusin", pay);
    node.addEventListener("click", pay);
    window.addEventListener("pointermove", follow, { passive: true });
    document.addEventListener("visibilitychange", sync);
    reduced.addEventListener("change", sync);
    return () => {
      stop();
      payLink?.removeEventListener("pointerenter", pay);
      payLink?.removeEventListener("focusin", pay);
      node.removeEventListener("click", pay);
      window.removeEventListener("pointermove", follow);
      document.removeEventListener("visibilitychange", sync);
      reduced.removeEventListener("change", sync);
    };
  }, [scene]);
}
