# Agents

For any AI agent in this repo (Codex, Antigravity, Gemini, Cursor, Claude or other):

1. Read `CLAUDE.md`. Its rules apply to every agent, not only Claude.
2. Read `.orchestra/BOARD.md`, then run `.orchestra/board.sh` for the live state.
3. If you were given a brief in `.orchestra/briefs/`, do only that brief, in only its files.
4. Never read or print `.env`. Never commit a key, seed phrase, viewing key or token. Add files by name, never `git add -A`.
5. Before you finish, run `.orchestra/check.sh`; it must exit 0.
6. Never push to `main`, never merge, never force-push, never edit `BOARD.md` on a package branch.
