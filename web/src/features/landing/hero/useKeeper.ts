import { useEffect, type RefObject } from "react";
import styles from "./keeper.module.css";

/** How long each action runs, ms. The same numbers are in keeper.module.css. */
const ACTIONS = {
  paid: 3000, look: 2000, tip: 1400, guard: 1600, beep: 1400, ask: 1800,
  twitch: 1200, watch: 2400, wiggle: 1600, wave: 1800, glance: 2400, peek: 2400,
} as const;
type Action = keyof typeof ACTIONS;
const IDLE: Action[] = ["look", "tip", "beep", "twitch", "watch", "wiggle", "wave", "glance"];
/** The keeper lifts the bar a little, sees no coin and lowers it: about one idle action in ten. */
const RARE: Action = "peek";
const BLINK = 200;
/** An idle action that a payment interrupts runs to its end this many times faster. */
const HURRY = 4;
/** The keeper guards the bar when the mouse comes this close to it, px, and not more often than this, ms. */
const GUARD_REACH = 24;
const GUARD_PAUSE = 10_000;
/** How much of the scene a phone shows before the one payment it plays by itself. */
const SHOWN = 0.6;

const between = (min: number, max: number) => min + Math.random() * (max - min);

/** Adapted from site/mascot.js in anxchywl/Shumy, see README. Rare idle actions, blinking, a gaze that follows the mouse,
 *  and an answer to what the visitor does: the hero button, the keeper, the robot, the bar. Nothing runs off screen. */
export function useKeeper(scene: RefObject<HTMLDivElement | null>) {
  useEffect(() => {
    const node = scene.current;
    if (!node) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    const gaze = node.querySelector<SVGGElement>(`.${styles.gaze}`);
    const bar = node.querySelector("[data-bar]");
    const payLink = node.closest("[data-hero]")?.querySelector("[data-pay]");
    const timers = { act: 0, next: 0, blink: 0, open: 0 };
    let last: Action | null = null;
    let until = 0;
    let queued: Action | null = null;
    let paying = false;
    let visible = false;
    let shownOnTouch = !window.matchMedia("(hover: none)").matches;
    let guardedAt = -GUARD_PAUSE;
    const canMove = () => visible && !reduced.matches && !document.hidden;

    const play = (action: Action) => {
      queued = null;
      // two actions can share an animation, and without a style update between them it would run on instead of starting again
      delete node.dataset.act;
      node.getBoundingClientRect();
      node.dataset.act = last = action;
      until = performance.now() + ACTIONS[action];
      timers.act = window.setTimeout(() => {
        delete node.dataset.act;
        paying = false;
      }, ACTIONS[action]);
    };
    /** Answers the visitor: what is running now finishes fast, then the action plays. */
    const respond = (action: Action) => {
      if (!node.dataset.act) return play(action);
      const hurried = queued !== null;
      queued = action;
      if (hurried) return;
      clearTimeout(timers.act);
      for (const animation of node.getAnimations({ subtree: true })) {
        if (animation.effect?.getComputedTiming().iterations !== Infinity) animation.updatePlaybackRate(HURRY);
      }
      timers.act = window.setTimeout(() => queued && play(queued), Math.max(until - performance.now(), 0) / HURRY);
    };
    const pay = () => {
      // a payment runs to its end: the bar never drops on the agent half way
      if (!canMove() || paying) return;
      paying = true;
      respond("paid");
    };

    const scheduleNext = () => {
      timers.next = window.setTimeout(() => {
        const choices = IDLE.filter((action) => action !== last);
        const rare = last !== RARE && Math.random() < 0.1;
        if (!node.dataset.act) play(rare ? RARE : choices[Math.floor(Math.random() * choices.length)]);
        scheduleNext();
      }, between(9000, 15000));
    };
    const scheduleBlink = () => {
      timers.blink = window.setTimeout(() => {
        node.dataset.blink = "";
        timers.open = window.setTimeout(() => delete node.dataset.blink, BLINK);
        scheduleBlink();
      }, between(6000, 10000));
    };
    const stop = () => {
      Object.values(timers).forEach(clearTimeout);
      paying = false;
      queued = null;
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
    const answer = (event: MouseEvent) => {
      const action = (event.target as Element).closest("[data-robot]") ? "ask" : "tip";
      if (canMove() && !paying && node.dataset.act !== action) respond(action);
    };
    const guard = (event: PointerEvent) => {
      if (!bar || node.dataset.act || performance.now() - guardedAt < GUARD_PAUSE) return;
      const box = bar.getBoundingClientRect();
      const dx = Math.max(box.left - event.clientX, event.clientX - box.right, 0);
      const dy = Math.max(box.top - event.clientY, event.clientY - box.bottom, 0);
      if (Math.hypot(dx, dy) > GUARD_REACH) return;
      guardedAt = performance.now();
      play("guard");
    };
    const follow = (event: PointerEvent) => {
      if (event.pointerType !== "mouse" || !gaze || !canMove()) return;
      guard(event);
      const box = node.getBoundingClientRect();
      const dx = event.clientX - (box.left + box.width * 0.27);
      const dy = event.clientY - (box.top + box.height * 0.48);
      const distance = Math.max(Math.hypot(dx, dy), 1);
      const reach = Math.min(distance / 60, 1) * 6;
      gaze.style.transform = `translate(${(dx / distance) * reach}px, ${(dy / distance) * reach}px)`;
    };

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (visible !== entry.isIntersecting) {
          visible = entry.isIntersecting;
          sync();
        }
        if (shownOnTouch || entry.intersectionRatio < SHOWN) return;
        shownOnTouch = true;
        pay();
      },
      { threshold: [0, SHOWN] },
    );

    observer.observe(node);
    payLink?.addEventListener("pointerenter", pay);
    payLink?.addEventListener("focusin", pay);
    node.addEventListener("click", answer);
    window.addEventListener("pointermove", follow, { passive: true });
    document.addEventListener("visibilitychange", sync);
    reduced.addEventListener("change", sync);
    return () => {
      stop();
      observer.disconnect();
      payLink?.removeEventListener("pointerenter", pay);
      payLink?.removeEventListener("focusin", pay);
      node.removeEventListener("click", answer);
      window.removeEventListener("pointermove", follow);
      document.removeEventListener("visibilitychange", sync);
      reduced.removeEventListener("change", sync);
    };
  }, [scene]);
}
