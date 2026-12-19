# Design plan, Dec 20 (from five reviews)

Max: keep the restraint; better type and page plan; a new palette with a clear 60-30-10; a mascot that is alive but never distracting; a nicer QR.

## Palette A, "shielded ink" (navy and Zcash gold)

| Token | Light | Dark |
|---|---|---|
| bg (60) | #F5F7FA | #0B1220 |
| surface | #FFFFFF | #131C2E |
| text | #0E1726 | #E7ECF3 |
| muted | #4B5668 | #9CA8BA |
| border | #D8DEE7 | #25324A |
| primary (30): headings accents, links, focus, keeper coat | #1E3A5F | #9DB7E0 |
| on-primary | #FFFFFF | #0B1220 |
| accent (10): the pay button, the coin, active step | #F4B728 | #F4B728 |
| on-accent | #1A1405 | #1A1405 |
| ok | #1C6B4A | #5CC596 |
| danger | #B0281F | #F28B82 |

Contrast (WCAG 2): text 16.7, muted 6.9, link 10.7, on-accent 10.2; dark text 15.8, muted 7.8, link 9.2. Gold is a fill only in light mode, never text or a focus ring (1.7:1).

## Type
Display Bricolage Grotesque (h1, h2), body Inter, mono JetBrains Mono with ligatures off, all through `next/font/google`.
Scale: display 52/34 px, h2 28/22, h3 18/17, lead 19/17, body 16, small 14, mono 14/13 (desktop/375). Sentence-case labels, no uppercase. Use `clamp()`. Digit grouping for zatoshi: 100 000.

## Landing plan
1. Hero: "Let AI agents pay for your API, one call at a time"; lead "An HTTP 402 paywall. Agents pay each call in shielded ZEC, with no account, key or card."; buttons; proof line. Mascot at the right, under the buttons on phones.
2. "Make a route paid with one wrapper": the code.
3. "Four requests, one shielded payment": the steps.
4. "The real 402 from the live site": trace, first 12 lines, "Show the full exchange".
5. "Who learns what when an agent pays": the privacy compare.
6. "What a call costs": three figures.
7. Close: "Try a paid call on testnet" and a link to For agents. Footer with links and the z402 name note.
Sections divided by a top border and 96 px space.

## Who does what (files do not overlap)
- **api-9 (Max lane)**: tokens, fonts and scale in `globals.css`, `layout.tsx`, DESIGN.md; `components/ui/*` (Button, SiteHeader 44 px targets and no shift for the live label, Timeline full contrast at once and screen reader text); landing plan and copy (`Landing.tsx`, `content.ts`, `Landing.module.css`, not `hero/`); receipt, dashboard (sign-in at once, no skeleton or Sign out flash), `/agents` ("Copy MCP config" button, ligatures off).
- **core-28 mascot (Askar)**, `features/landing/hero/*` only: calm timings (idle 9 to 15 s, none off screen, drifters rest until pushed, never over the headline), stroke weights 3.5 and 2.5, coin larger, hand meets coin, play "paid" once on scroll on phones, coin goes behind the shield, robot screen shows 402 on click, guard near the bar at most every 10 s, colours from `--color-primary` and `--color-accent`.
- **core-29 QR and payment (Askar)**, `features/try/*` only: designed QR (error correction H, rounded modules, finder frames, centre mark, caption, unit test, phone scan), "Open in wallet" first under 768 px, fade the QR on seen with "Payment seen, do not pay again", a paid block with the real seen time and receipt link, one waiting line, timeline on the left at desktop, URI shortened in the middle, sentence-case step labels, token sizes not px.

Order: api-9 tokens land first (target 1 h); Askar builds behaviour now and switches colours to the new tokens when api-9 is merged.
