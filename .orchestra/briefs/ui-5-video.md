# Brief ui-5-video: Video script and recording

**Lane:** ui
**Executor:** Nurs
**Branch:** `pkg/ui-5-video`, in its own worktree, cut from `main` after `docs: audit, pre-mortem and consistency pass`
**Depends on:** all demo-path packages merged; write the script now

Read this brief and `.orchestra/SPEC.md`. For any screen, also read `.orchestra/DESIGN.md`. For edge cases, `.orchestra/STANDARDS.md` Part C.
Do not read the rest of the repository unless a file below points you there.

## Goal
A video of at most 3 minutes that shows the real flow on testnet and the real mainnet top-up, following the demo script, ready to post on Telegram before Sunday 22:00.

## Context
- `docs/video.md` already holds the video kit written by the moderator; you own the file and add the shot list and the posted link to it.
- The demo script and exact inputs are in SPEC.md. Every transaction on screen is real; fixture data never appears in the video. A recorded part (the credited balance after 3 confirmations) shows its recording time on screen. The voice says that testnet earnings have no value and the mainnet top-up is the real money part; the loop is closed only by the one mainnet sale, and the voice says that.
- Record only with `CHAIN_SOURCE=zecd` and `OVERPAY_SOURCE=live`, live badge in frame. Ask Askar to refill and split the agent wallet into 12 notes 30 minutes before. The voice says "seen after" with the real number, never a promised one; if the team chose the 1-confirmation fallback at Sunday 12:00, it says "confirmed at block N". Beat 5 is the real mainnet sale core-4 recorded (Max pays one call, the top-up spends it), shown with its time.
- In beat 4 or 5, show the `--decrypt` audit output (`docs/audit-decrypt.txt` from core-6) for two or three seconds: txid to callId to amount, our own payments only.
- No keys, seeds, `.env`, emails or phone numbers on screen. Hide the terminal history.
- Voice in English, plain and specific; subtitles optional.

## Files you own
Create or change only these (paths under `web/` unless they start with `.`):
- `docs/video.md`

If you need to change a file not on this list, stop and ask the moderator.

## Interfaces to respect
none

## Steps
1. Read `docs/video.md`: it already holds the video kit (style, prompts and findings from earlier videos). Keep the kit; add below it the shot list with timings, what is on screen, the voice line for each shot, and a pre-recording checklist (wallet split, live label, top-up clip ready).
2. Dry run on fixtures to time it.
3. Record on testnet after the freeze (Sunday 18:00), cut to 3:00 or less.
4. Post on t.me/zcashkz/595 and paste the link in `docs/video.md`.

Every step must be verifiable. Never "improve", "clean up" or "make it nice".

## Edge cases to cover
- Demo: exact inputs work on the build; a recorded fallback for zecd and Overpay exists.

## Acceptance checks
Run each one and paste the real output in your report.
1. `npm run build` passes.
2. `docs/video.md` complete with timings that sum to 3:00 or less.
3. The posted video link.
5. `.orchestra/check.sh` exits 0.

## Out of scope
Editing effects, music with unclear licence.

## When you are done
- Commit on your branch in small conventional commits (`feat:`, `fix:`): lowercase,
  imperative, subject only. Push the branch; do not merge.
- Report in at most 150 words: what you built, the check outputs, and anything left. Put
  longer notes next to the brief.
- Stop and ask the moderator instead of guessing if a step conflicts with `SPEC.md`, an
  interface, or a file you do not own.
