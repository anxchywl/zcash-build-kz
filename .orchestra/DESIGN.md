# Design: Zatoll

A developer tool that reads like a well made terminal and a clean bank statement: calm surfaces, real numbers, monospace where the protocol shows through. Rules are in `STANDARDS.md` Part B; this file fixes the values.

## Tokens (`web/src/app/globals.css`, owned by ui-1)
| Token | Light | Dark | Use |
|---|---|---|---|
| `--color-bg` | `#fbfaf8` | `#151514` | page |
| `--color-surface` | `#ffffff` | `#1d1d1b` | raised panels (one level only) |
| `--color-text` | `#1c1b19` | `#ecebe8` | body |
| `--color-text-muted` | `#5d5a54` | `#a6a39c` | secondary text, at least 4.5:1 on bg |
| `--color-border` | `#dedad3` | `#33322f` | hairlines, 1 px |
| `--color-accent` | `#8f5200` | `#f0b25a` | primary button, current state, links |
| `--color-on-accent` | `#ffffff` | `#1c1b19` | text on accent |
| `--color-ok` | `#1f6b45` | `#7fc4a3` | served, confirmed |
| `--color-danger` | `#a3271f` | `#f08a80` | expired, underpaid, errors |

- **Type.** Inter with Cyrillic subsets through `next/font/google` for text; `ui-monospace` stack for addresses, txids, amounts, URIs and code. Sizes 13, 15, 17, 22, 32 px; weights 400 and 600. Tabular figures for every number.
- **Spacing.** 4 px grid: 4, 8, 12, 16, 24, 32, 48, 64. Content max width 1120 px; reading measure 68ch.
- **Radii.** 6 px controls, 10 px panels. No third radius.
- **Payment QR** (`features/try/qr.tsx`). Error correction H, connected modules with round corners, finder squares as round frames, the keeper's shield in at most 20 percent of the width, always dark on a light tile. Once the payment is seen it fades and loses its finder squares, so it cannot be scanned and paid again.
- **Icons.** Lucide, stroke 1.5, sizes 16 and 20, `currentColor`. Used only for copy, external link, back, check and alert.
- **Motion.** 180 ms ease-out on state changes in the call timeline; none with `prefers-reduced-motion`.
- **Breakpoints.** 375 one column; 768 two columns where a screen has a side panel; 1280 and 1600 the same layout with the max width, never stretched.

## Components (`web/src/components/ui/`, ui-1)
`Button` (primary filled accent, secondary outline, text; pending state with disabled double submit), `Field` (label above, inline error on blur), `Mono` (monospace span with optional copy button and middle truncation that keeps the first 10 and last 8 characters), `Amount` (integer zatoshi in, ZEC out with up to 8 decimals and the unit, tabular), `Status` (text plus a 8 px dot in the status color, never a pill cluster), `Timeline` (the signature detail below), `Skeleton`, `ErrorNote` (what happened, what to do, retry button), `FixtureBanner` (one line, "Fixture data, no payment was made", shown on `/try`, the dashboard and the receipt whenever `source` is `fixture`), `SourceLabel` (on every page in the header and only there: "Live, testnet" or "Live, mainnet" with a dot in `--color-ok` when a synced `zecd` answers; "Syncing, testnet" while the node catches up and "Chain unavailable" when the health check fails, both with a muted dot).

## Signature detail: the call timeline
Every call shows one horizontal line of its life, in monospace, with real elapsed seconds between steps:

```
402 issued ── seen 3.8 s ── served 6.1 s
```

Steps: `402 issued`, `seen` (mempool), `confirmed` (block N), `served`. Future steps are muted, the current one is in the accent, failures (`expired`, `underpaid`) in danger with the reason. The steps that happened come in the order they happened, then the ones to come: `served` before `confirmed` when the route answers from the mempool, after it when the route asks for confirmations. On `/try` the current step counts the seconds while the payer waits. Where the line does not fit, as on phones and in the `/try` panel, it wraps to a vertical list with the same labels. It appears on `/try`, on each dashboard row (compact, no labels for future steps) and on the receipt. It is the one place the product shows how fast a shielded payment is seen.

## Landing hero
The one place with an illustration and free motion; every other screen stays calm.
- **The toll keeper** (`features/landing/hero/Keeper.tsx`): a keeper with a shield takes a coin from a small agent robot and lifts the bar. Flat inline SVG, one outline width, colors mixed from the tokens, so dark mode needs nothing extra. It breathes, blinks, follows the mouse with its eyes and plays a short action every 4 to 7 seconds. "Paid" plays when the main button is pointed at or focused, and when the keeper is clicked.
- **Drifting shapes** (`Drifters.tsx`): coins, QR tiles, "402" tiles and shields at 20 percent opacity behind the text. They move away from the cursor and never take a click or a touch. Below 1024 px only those beside the text stay.
- Both are hidden from screen readers and stand still with `prefers-reduced-motion`, in a hidden tab, and (the shapes) off screen.

## Screens and states
| Screen | Job | Primary action | Empty | Loading | Error | Success |
|---|---|---|---|---|---|---|
| `/` landing | explain Zatoll in 10 seconds and show the route code, the 402 and the retry | Try a paid call | n/a | static | n/a | n/a |
| `/try` | pay for one summary as a human | Get a summary, then Pay in wallet | text area with a prefilled example the user can clear | skeleton of the challenge panel | ErrorNote next to the step that failed; text kept | summary, timeline, link to the receipt |
| `/dashboard` sign-in | prove you are the operator | Sign in | one field "Operator token" (password type) | button pending | 401: "This token does not match", input kept; 429: "Too many tries, wait a minute" | the dashboard loads |
| `/dashboard` | see what the API sold and what AI cost | Try a paid call (only when empty) | one sentence and a link to `/try` | skeleton rows | ErrorNote per panel; Overpay balance can fail alone; 401 returns to sign-in | stats row and the calls table |
| `/calls/[id]` | prove one call was paid and served | Copy receipt link | n/a | skeleton | "No call with this id" with a link to the dashboard | receipt table, timeline, hidden and visible table |

Layout notes:
- `/try` on desktop: text and result on the left, the payment panel (QR 240 px, URI, amount, timeline) on the right. On phones the payment panel follows the text, QR full width up to 320 px, primary action in the lower half.
- `/dashboard`: operator only. Signed out it shows the sign-in panel alone, centred in the reading measure, with a "Sign out" text button in the header once signed in. Stats as plain numbers in one row (earned, served calls, AI cost, margin, Overpay balance; on testnet the margin label reads "Margin (testnet, nominal)" because earned TAZ has no value), then a table: time, status, amount, AI cost, timeline, txid (`Mono`, copy), receipt link. Address, memo and txids appear only here. Numbers right-aligned. On phones the table becomes a list of rows with the same fields.
- Copy: English first; `/try` gets Russian and Kazakh if nice-to-have 4 lands.
- `/calls/[id]` is public to anyone with the call id, so it shows status, amounts, block height, timeline, model and AI cost, and never the address, memo or txid. One line says why: it would republish what the viewing key protects; the payer has the txid in their wallet.
