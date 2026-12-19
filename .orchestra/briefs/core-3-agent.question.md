# core-3, notes for the moderator

Nothing here blocks the merge of core-3.

1. An automated security review flagged two medium issues in api-1 files on main. They are not ours, so we changed nothing.
   - `web/src/lib/rate-limit.ts`, `clientIp`: the first `x-forwarded-for` entry is set by the client, so anyone can change it on each request and skip the rate limit. Keys are never evicted from `hits`. Suggested: take the rightmost entry added by a known proxy, drop expired keys, cap the number of keys.
   - `web/src/features/paywall/with-paywall.ts`: the whole body is read before the size check. Suggested: reject on `content-length` first, then count bytes while reading the stream.
2. With no local env file, `npm run agent` prints "not found. Continuing without it." twice before our first line. It comes from the `--env-file-if-exists` flag in `package.json`, so the CLI cannot label it. Is that fine for the rule that every line starts with the simulated label?
