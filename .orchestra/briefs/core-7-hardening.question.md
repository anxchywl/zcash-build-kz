# core-7, notes for the moderator

1. The app port must not be reachable except through the one Caddy: the right-most `x-forwarded-for` entry is only trustworthy then.
2. Not in this package, small: `POST /api/operator/session` reads its body with no size limit. `request_body { max_size 128KB }` in the Caddy site block covers it, and also cuts uploads that go on after a 413.
3. Known limit: each full IPv6 address is its own key, so a client with a whole /64 can rotate addresses. Say so if you want the key to be the /64.
