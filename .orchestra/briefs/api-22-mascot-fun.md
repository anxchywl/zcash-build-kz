# api-22-mascot-fun

From Max, Dec 20 ~16:10: more random, funny animations of the two mascots on the landing (the keeper and the robot). Push by 18:00 UTC+5, small commits, push after each. Freeze 20:00.

Today `features/landing/hero/useKeeper.ts` runs rare idle actions (look, tip, beep), blinking, gaze following the mouse, and reactions (paid, guard, ask). Add about five new idle actions, picked at random, never the same twice in a row, each 1 to 2.5 s, CSS keyframes on the existing SVG parts plus small new SVG parts where needed. Ideas, choose what reads well at hero size:
- the keeper yawns, or its moustache twitches;
- the keeper checks a pocket watch, or polishes the shield;
- the robot's antenna spins, or a tiny coin rolls out of its pocket and back;
- the robot waves at the cursor, or does a small hop;
- both glance at each other, the robot shrugs;
- a rare one (about 1 in 10): the keeper lifts the bar a little, sees no payment, lowers it.
Keep it calm and short: one action at a time, long quiet gaps (as today), never during a payment, nothing that looks like a payment happened. `prefers-reduced-motion` turns all of it off. No new library, no gradients or glow. Files stay under about 200 lines; split keyframes into a new css module if needed.

Files: `features/landing/hero/*` only, plus `tests/e2e` for the hero.
Checks: typecheck, `npm test`, `npm run test:e2e`, `.orchestra/check.sh`. Watch it in the built-in browser at 375 px and desktop, both themes, with reduced motion on and off, and record which actions you saw. Report on `status/api` (after api-21's report, do not overwrite it: add a section).
