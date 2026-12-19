# Status (moderator memory)

## Event
- Build: Sat Dec 19 11:00 to Sun Dec 20 23:59, UTC+5. Feature freeze Sun 15:00, code freeze 20:00, submit by 21:30.
- Opening call notes:

## Decision
- Idea: open. Team still deciding; top 3 to be revised after r5 and r6.
- Category: Challenge:
- Submitter: Max. All three of us are Kazakhstan residents.
- Team: Max (api lane, moderator role), Askar (core lane), Nurs (ui lane)

## Approvals
- Checkpoint pushes to the team repo: standing yes from Max (Dec 19 02:35) for briefs, BOARD.md and STATUS.md to main. Product code merges only after review.
- Repo public at submission:
- Deploy:

## Spend (percent of 5-hour window / weekly, per account)
| Checkpoint | Max | Askar | Nurs | Codex |
|---|---|---|---|---|

## Questions for the 11:00 opening call (answers from the opening slides, buildz.cash FAQ and hackmd guide, 13:20)
Ask in the Builders topic as well, so the answer is in writing; paste the message link next to each answer.
1. Double entry: can one project win a category prize and a challenge prize? Guide section 16 says "each project may receive one prize in one entry option"; Telegram on Dec 18 said both. Answer: Opening slides: one category plus one challenge ("You can also enter one challenge", second form entry). buildz.cash FAQ says a project "can win prizes in both"; hackmd guide still says one prize, and says official rules take precedence. Treat as allowed; confirm in Builders topic.
2. If yes: must the challenge entry be the same repo and commit, so a Zingo change lives inside our repo as a patch or subfolder rather than a separate fork? Answer:
3. Testnet: does a testnet-only project score the same as mainnet on Functionality and Use of Zcash? Answer: Both mainnet and testnet are accepted (hackmd guide and FAQ). Scoring parity not stated.
4. Live link: do judges expect a deployed URL, or are a local run from the README and the video enough? Answer: Not required. README checklist: "Application URL, if available".
5. Faucet: fauzec.com is paying on a stale chain (TAZ never arrives). Can organisers send TAZ to teams or fix it? Answer: Not answered. Toolkit still lists fauzec and valargroup; use valargroup.
6. Video: is 3:00 a hard cut, and is a Russian voice with English captions fine? Answer: Max 3 minutes, posted at t.me/zcashkz/595. Event language English; projects in any language. No rule on voice.
7. Results date: the guide says payout Dec 28 but the countdown ends Dec 29. Which? Answer: About one week after; payout target Dec 28 subject to confirmation. Still open.
8. Do challenge sponsors score with the same five-criterion rubric and thresholds (80, 70, 60)? Answer: hackmd: challenges follow the same judging, payout and redistribution rules.

## Risks and open questions
- S1: fauzec.com pays on a stale chain; TAZ only from faucet.testnet.valargroup.dev (0.125 per IP per day). Received funds spend only after 10 confirmations, about 4 minutes.
- A watch-only wallet initialised without --birthday scans from block 1.8M (seen in the moderator's probe). Always pass the birthday.
- Codex sandbox cannot write the worktree's git index (S3: index.lock blocked), so Codex runs leave files uncommitted; the moderator reviews and commits them on the branch.
- Network here is slow at times (npm fetches of 100+ s, one DNS failure at 06:00). Install dependencies early on every laptop.
- The root `.env.example` is outside what this session may edit. Max adds `ZCASH_NETWORK=test` and `CHAIN_SOURCE=fixture` (both are also the defaults).
- S3 done: ZNS resolve works on testnet and the SDK does not send the queried name; Zcash.me has mainnet profiles only. Nurs still owes the S3 payment (step 5).
- Guide section 16 says "each project may receive one prize in one entry option"; Telegram (Dec 18) says category plus challenge can both win. Ask at the 11:00 call.
- A challenge entry must use the same repo and commit as the category entry, so any Zingo PC change has to live inside our repo (patch or subfolder), not only in a separate fork.
- r5 and r6 read. Top 3 now: 1 Open notary (Records), 2 Shielded pay-per-call for APIs and agents (Dev Tools), 3 Check-before-you-pay names (Identity + Zingo, only if Zingo PC builds in under 2 h). Details in local OPTIONS.md.

## Submission
- Final commit:
- Video message link:
- Form confirmation (category):
- Form confirmation (challenge):
