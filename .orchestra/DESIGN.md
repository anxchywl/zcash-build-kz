# Design: Zatoll

A developer tool that reads like a well made terminal and a clean bank statement: calm surfaces, real numbers, monospace where the protocol shows through. Rules are in `STANDARDS.md` Part B; this file fixes the values.

## Tokens (`web/src/app/globals.css`), palette A "shielded ink"
60 percent the cool bg and surface, 30 percent navy primary, 10 percent Zcash gold.
Dark (Dec 20, Max: the navy dark looked generic): warm graphite instead of navy, off-white text, a stone primary, gold kept rare. No blue in dark. Contrast of each pair still checked at 4.5:1 or more.

| Token | Light | Dark | Use |
|---|---|---|---|
| `--color-bg` | `#f5f7fa` | `#141311` | page (the 60) |
| `--color-surface` | `#ffffff` | `#1c1b18` | raised panels (one level only) |
| `--color-text` | `#0e1726` | `#e6e1d8` | body, 16.7:1 and 14.3:1 |
| `--color-text-muted` | `#4b5668` | `#a39d92` | secondary text, 6.9:1 and 7.8:1 |
| `--color-border` | `#d8dee7` | `#2e2b26` | hairlines, 1 px |
| `--color-primary` | `#1e3a5f` | `#d8d1c4` | the 30: primary buttons, links, focus ring, section headings, the keeper's coat |
| `--color-on-primary` | `#ffffff` | `#141311` | text on primary |
| `--color-accent` | `#f4b728` | `#f4b728` | the 10, a fill only: the pay button, the coin, the current timeline step. Never text or a focus ring (1.7:1 on bg) |
| `--color-on-accent` | `#1a1405` | `#1a1405` | text on accent, 10.2:1 |
| `--color-ok` | `#1c6b4a` | `#86b89c` | served, confirmed |
| `--color-danger` | `#b0281f` | `#e0958c` | expired, underpaid, errors |

`--color-link` and `--color-focus` point at `--color-primary`. Button variants: `primary` (navy fill), `pay` (gold fill, the pay action only), `secondary` (outline), `text`.

- **Type.** All through `next/font/google`: Bricolage Grotesque for h1 and h2 (`--font-display`), Inter with Cyrillic for text (`--font-body`), JetBrains Mono for addresses, txids, amounts, URIs and code (`--font-mono`), with contextual ligatures off so `=>` and `!=` read as typed. Weights 400 and 600. Tabular figures for every number; zatoshi grouped with a no-break space, as in 100 000.
- **Scale** (desktop / 375 px, fluid with `clamp()`): `--text-display` 52/34, `--text-h2` 28/22, `--text-h3` 18/17, `--text-lead` 19/17, `--text-body` 16, `--text-small` 14, `--text-mono` 14/13. Sentence-case labels, never uppercase. The older `--text-13` to `--text-32` names alias these until `features/try` and the hero move over.
- **Spacing.** 4 px grid: 4, 8, 12, 16, 24, 32, 48, 64, 96 (`--space-9`, between landing sections, each with a top border). Content max width 1120 px; reading measure 68ch.
- **Radii.** 6 px controls, 10 px panels. No third radius.
- **Payment QR** (`features/try/qr.tsx`). Error correction H, connected modules with round corners, finder squares as round frames, the keeper's shield in at most 20 percent of the width, always dark on a light tile. Once the payment is seen it fades and loses its finder squares, so it cannot be scanned and paid again.
- **Icons.** Lucide, stroke 1.5, sizes 16 and 20, `currentColor`. Used only for copy, external link, back, check and alert.
- **Motion.** 180 ms ease-out on state changes in the call timeline; none with `prefers-reduced-motion`.
- **Breakpoints.** 375 one column; 768 two columns where a screen has a side panel; 1280 and 1600 the same layout with the max width, never stretched.

## Components (`web/src/components/ui/`, ui-1)
`Button` (primary navy fill, pay gold fill, secondary outline, text; pending state with disabled double submit), `Field` (label above, inline error on blur), `Mono` (monospace span with optional copy button and middle truncation that keeps the first 10 and last 8 characters), `Amount` (integer zatoshi in, ZEC out with up to 8 decimals and the unit, tabular), `Status` (text plus a 8 px dot in the status color, never a pill cluster), `Timeline` (the signature detail below), `Skeleton`, `ErrorNote` (what happened, what to do, retry button), `FixtureBanner` (one line, "Fixture data, no payment was made", shown on `/try`, the dashboard and the receipt whenever `source` is `fixture`). The header carries no data source label: live data is unlabelled, and fixture data always shows the banner.

## Signature detail: the call timeline
Every call shows one horizontal line of its life, in monospace, with real elapsed seconds between steps:

```
402 issued ── seen 3.8 s ── served 6.1 s
```

Steps: `402 issued`, `seen` (mempool), `confirmed` (block N), `served`. Future steps are muted, the current one sits on a gold fill, failures (`expired`, `underpaid`) in danger with the reason. The steps that happened come in the order they happened, then the ones to come: `served` before `confirmed` when the route answers from the mempool, after it when the route asks for confirmations. On `/try` the current step counts the seconds while the payer waits. Where the line does not fit, as on phones and in the `/try` panel, it wraps to a vertical list with the same labels. It appears on `/try`, on each dashboard row (compact, no labels for future steps) and on the receipt. It is the one place the product shows how fast a shielded payment is seen.

## Landing hero
The one place with an illustration and free motion; every other screen stays calm.
- **The toll keeper** (`features/landing/hero/Keeper.tsx`): a keeper with a shield takes a coin from a small agent robot and lifts the bar. Flat inline SVG, one outline width, colors mixed from the tokens in light; dark has its own warm palette in `hero/palette.module.css` (stone coat and shield, graphite robot, muted gold and stone bar, no white). It is still most of the time: a blink every 6 to 10 seconds, a small action every 9 to 15, nothing off screen. Everything else answers the visitor: the eyes follow the mouse, "paid" plays when the main button is pointed at or focused (once by itself on a phone), a click on the keeper tips his cap, a click on the robot shows 402 on its screen, and the keeper guards the bar when the mouse comes near, at most every 10 seconds. The paid coin goes behind the shield. Coat and shield are `--color-primary`, coins, shield rim and bar `--color-accent`.
- **Drifting shapes** (`Drifters.tsx`): coins, QR tiles, "402" tiles and shields at 20 percent opacity beside the text, never over it. They rest until the cursor or a finger pushes them, come back, and never take a click or a touch. Below 1024 px only those beside the text stay.
- Both are hidden from screen readers and stand still with `prefers-reduced-motion`, in a hidden tab, and (the shapes) off screen.

## Landing plan
Hero (headline, lead, Try a paid call, proof line; keeper at the right, under the buttons on phones), then sections divided by a top border and 96 px: "Make a route paid with one wrapper" (a whole route), "Four requests, one shielded payment", "The real 402 from the live site" (first 12 lines, then "Show the full exchange"), "Who learns what when an agent pays", "What a call costs" (three figures), "Try a paid call on testnet". Footer with links and the z402 name note.

## Screens and states
| Screen | Job | Primary action | Empty | Loading | Error | Success |
|---|---|---|---|---|---|---|
| `/` landing | explain Zatoll in 10 seconds and show the route code, the 402 and the retry | Try a paid call | n/a | static | n/a | n/a |
| `/try` | pay for one summary as a human | Get a summary, then Pay in wallet | text area with a prefilled example the user can clear | skeleton of the challenge panel | ErrorNote next to the step that failed; text kept | summary, timeline, link to the receipt |
| `/dashboard` sign-in | prove you are the operator | Sign in | one field "Operator token" (password type) | button pending | 401: "This token does not match", input kept; 429: "Too many tries, wait a minute" | the dashboard loads |
| `/dashboard` | see what the API sold and what AI cost | Try a paid call (only when empty) | one sentence and a link to `/try` | skeleton rows | ErrorNote per panel; Overpay balance can fail alone; 401 returns to sign-in | stats row and the calls table |
| `/calls/[id]` | prove one call was paid and served | Copy receipt link | n/a | skeleton | "No call with this id" with a link to `/try` | receipt table, timeline, hidden and visible table |

Layout notes:
- `/try` on desktop: text and result on the left, the payment panel (QR 240 px, URI, amount, timeline) on the right. On phones the payment panel follows the text, QR full width up to 320 px, primary action in the lower half.
- `/dashboard`: operator only. Signed out it shows the sign-in panel alone, centred in the reading measure, with a "Sign out" text button in the header once signed in. Stats as plain numbers in one row (earned, served calls, AI cost, margin, Overpay balance; on testnet the margin label reads "Margin (testnet, nominal)" because earned TAZ has no value), then a table: time, status, amount, AI cost, timeline, txid (`Mono`, copy), receipt link. Address, memo and txids appear only here. Numbers right-aligned. On phones the table becomes a list of rows with the same fields.
- Copy: English first; `/try` gets Russian and Kazakh if nice-to-have 4 lands.
- `/calls/[id]` is public to anyone with the call id, so it shows status, amounts, whether the payment is confirmed (yes or not yet, no block height), timeline, model and AI cost, and never the address, memo or txid. One line says why: it would republish what the viewing key protects; once the payment was seen, a second line adds that the payer has the txid in their wallet.
