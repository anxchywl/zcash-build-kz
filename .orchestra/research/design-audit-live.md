# Design audit of the live site, Dec 20 ~06:00 (UTC+5), main 4093020

QA agent, 375 px and 1280 px, nothing paid. Worst first.

1. No served receipt a judge can open from the site. A served testnet receipt exists: `/calls/a5tdeap75g2c` (translation, DeepSeek). Link it from the landing hero ("See a paid receipt") and from the README; the README receipt link points to localhost.
2. Name confusion: URL z402, product Zatoll, and the comparison lists "oynozan/z402" as unrelated. Add "Zatoll (repo and URL: z402)" under the hero.
3. Landing secondary button, header "Dashboard" and the call 404 page lead to a sign-in wall. Landing: "See a paid receipt" instead; 404 page (`web/src/app/calls/[id]/not-found.tsx`): link to `/try`.
4. `/try` at 375 px: after "Get a summary" the QR is below the fold. Scroll the payment panel into view on success; move "Start over" below it.
5. `/try`: "Pay before 02:00 your time" reads like a countdown (`payment-panel.tsx:74`). "Pay within 10 minutes (by 02:00)" or a live countdown.
6. Three Timeline components in different step orders (`features/try/timeline.tsx`, `features/receipt/Timeline.tsx`, `features/dashboard/timeline.tsx`); DESIGN.md wants one in `components/ui`. No elapsed seconds while waiting.
7. Unpaid receipt: "Copy receipt link" is the filled button; "Open the payment page" should be. Row "Confirmed: No payment on chain now" should read "Not yet".
8. `/.well-known/zatoll.json` is one minified line and nothing links it. Pretty-print, link from landing.
9. Landing never shows an agent paying (Claude through MCP); both code blocks show `withPaywall`. Replace the second with the 402 and the agent's retry.
10. "Live, testnet" label sits in a different place on each page and is missing on /dashboard; "Try it" and "Try a paid call" name the same thing.

Strongest for the video: the `/try` payment panel at 1280 px (TAZ amount, fee, QR, wallet link, timeline); the receipt's "What Zcash hides and what still leaks" table; the 5-line `withPaywall` code and the comparison table.
