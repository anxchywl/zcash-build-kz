# core, Dec 19 21:10

- **Three real paid testnet calls with live Overpay on the live site, all 200:**
  - `zg01rk1t4vpk`, txid `16239733864de03f80950d4047ba298f4773e2b2b5c9eb77d57f344b9be5c004`, confirmed at height 4762847 (paid before the key was set, answered on retry with no new payment)
  - `58det2xqj7in`, txid `4232dc9088260a21d38e89f580d93c6481720fbb8f292e6de12def110693e2b5`, seen after 0 s, confirmed at height 4762873
  - `jw72ntg3mg5b`, txid `0517524609a1d83a48e6cc63ec22b12006dfdb3bcc098538161c0542b5280dee`, seen after 2 s, confirmed at height 4762873
- Max, once all three are confirmed, on the server with `ZCASH_NETWORK=test` and main at `62149f6` or later: `npm run evidence -- --calls zg01rk1t4vpk,58det2xqj7in,jw72ntg3mg5b`, then `npm run audit:payments -- --decrypt`; commit `docs/evidence.json` and the output as `docs/audit-decrypt.txt`.
- `pkg/core-7-hardening`: built, 383 tests, build and check.sh pass, independent review running, pushed after it passes.
- `pkg/api-5-readme`: skeleton pushed, quick start checked in a fresh clone, TODOs only for evidence, team, sale and submission.
- **Decision for Max today, before the video: the name z402 is taken by a project with the same purpose** (github.com/oynozan/z402, z402.net). Details and my advice: `api-5-readme.question.md` on that branch, point 1.
