# Working on this team

For every human on the team. Max's session has the moderator role: it plans, assigns and merges. You build packages, test, and help with the README and the video.

## Setup (15 minutes, before Saturday 11:00)

1. **Event.** Register on Luma yourself with your real name and personal email (https://luma.com/eujxqyi8). Join https://t.me/zcashkz. All three of us live in Kazakhstan; Max submits with a +7 number.
2. **Tools** (Mac with Homebrew):
   ```bash
   brew install git node@22 gh jq gitleaks
   ```
   ```bash
   gh auth login
   ```
3. **Clone and check.** Max sends the repo URL.
   ```bash
   git clone <repo url> && cd <repo> && bash .orchestra/setup.sh
   ```
   Fix every line marked `missing` or `fail` until it prints `ready`. It also installs the pre-commit secret scan.
   Then put `local-notes.zip` from Max in the repo root and run `unzip -o local-notes.zip && rm local-notes.zip`. It fills `.orchestra/local/` with all the research; git ignores it. Your lead session can answer any question about it.
4. **Claude Code.** Claude desktop app, Code tab, a new session in the repo folder, signed in to your own account. Model and effort come from your brief (usually Opus 5.5, Medium).
5. **Turn off what you do not use** in the session's `+` menu: Figma, design, Higgsfield, Slack, Google, Notion and other connectors. Their instructions ride on every turn and pull the model off task.
6. **Testnet wallet.** Install Zingo PC or Zkool (testnet build) and get TAZ from https://faucet.testnet.valargroup.dev. Its seed phrase stays on paper or in your password manager, never in the repo, a chat or a screenshot.
7. **Read** `CLAUDE.md`, then the part of `.orchestra/STANDARDS.md` your work touches.
8. **Other agents** (Antigravity, Cursor, Gemini). Open the repo root, not a subfolder, and start the first message with "Read AGENTS.md and CLAUDE.md in full before anything else". Codex started through `.orchestra/codex_in.sh` gets this line already. These agents have no Stop hook, so the pre-commit hook and CI are what catch them.
8. Tell the team chat "setup done" with the last lines of `setup.sh`.

## During the weekend

- **Board.** `.orchestra/BOARD.md` shows what is done, in progress and next. Run `.orchestra/board.sh` for the live part. `git pull` often.
- **Getting work.** The moderator writes briefs in `.orchestra/briefs/<id>.md`; the Executor line names your letter.
  1. Open one lead session in the root of your clone: `Read .orchestra/LEAD_PROMPT.md and follow it. I am <Askar, core lane | Nurs, ui lane>.`
  2. The lead opens one builder session per ready brief of your lane (3 or 4 at once), each in its own worktree on branch `pkg/<id>`, checks the result and pushes it.
  3. One brief per builder session. When one is pushed, the lead starts the next ready brief in a new session right away.
- **Stay in your files.** Change only the files your brief lists. If you need another file, ask the moderator through the team chat first.
- **Before you say done:**
  1. The brief's acceptance checks pass; screens checked at phone and desktop width.
  2. `.orchestra/check.sh` exits 0.
  3. Push once the package is ready, not after every commit: `git push -u origin pkg/<id>`. The moderator's watcher sees it within a minute. Check CI: `gh run list --branch pkg/<id> -L 2`.
  4. Post in the team chat: branch, check outputs, anything left. Never push to `main`, never merge.
- **Between packages:** test `main` on your phone with your testnet wallet, write Kazakh and Russian copy, collect a real user quote for the README, review screens against `STANDARDS.md` Part B.

## Secrets

- Keys and viewing keys live only in `.env`. Max shares values outside the repo and outside Telegram groups.
- Add files by name (`git add src/x.ts`), never `git add -A` or `git add .`.
- The pre-commit hook blocks a commit with a secret. Never use `--no-verify`.

**If a secret reached GitHub** (pushed, even on a branch):
1. Tell the team chat at once.
2. Rotate or revoke it first: new API key at the provider, or move testnet funds to a new wallet. Deleting the commit does not help; it is already copied.
3. Put the new value in `.env` and in the deploy host's secrets.
4. Only then Max, who has admin rights on GitHub, cleans history (`git filter-repo --replace-text`), force-pushes once, and everyone re-clones.
5. Note it in `STATUS.md`. A public repo means assume the old value is gone for good.

## Commits

Small, conventional (`feat:`, `fix:`, `test:`, `docs:`, `chore:`), lowercase, imperative, subject only. Example: `feat: detect incoming memo payments`.
