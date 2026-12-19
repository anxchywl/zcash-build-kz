# core-6c, a small change from your note

1. The default stays `docs/evidence.json` of the repository, because `npm run audit:payments` and the README read it there. A default inside `web/` would split the two. Instead `npm run evidence` now stops before reading anything when the folder does not exist, and takes `--file`.
2. For the mainnet export in the container: copy the committed `docs/evidence.json` to `web/evidence.json` first, so the testnet entries are kept. Then run `npm run evidence -- --calls <id> --file evidence.json` with `ZCASH_NETWORK=main`, move the file back to `docs/evidence.json` and commit it. Always pass `--file` there: a container that ran the old version still has a `/docs` folder until it is recreated.
