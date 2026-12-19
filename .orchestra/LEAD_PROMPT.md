# Lane lead brief

How to run this:
- Claude desktop app, Code tab, a session in the root of your clone, on your own account. No worktree for this session.
- Model and effort: **Opus 5.5**, **Medium**, for both lanes. Do not switch later; it throws away the prompt cache.
- First message: `Read .orchestra/LEAD_PROMPT.md and follow it. I am <Askar, core lane | Nurs, UI lane>.`

## Who does what

```
Max     api lane + moderator role   SPEC, DESIGN, briefs, board, review, merge to main
Askar   core lane, lead role        Zcash core: builder sessions, checks, pushes
Nurs    ui lane, lead role          screens and copy: builder sessions, checks, pushes
        every lane runs 3 or 4 builder sessions at once, plus subagents
```

We are equal; the roles differ. You lead one lane for one person. The moderator role keeps one spec and one merge point so lanes never collide; you turn your lane's briefs into pushed, checked branches as fast as possible, several at once. There is one spec and one board, both owned by the moderator.

You never:
- merge or push to `main`, force-push, or edit `SPEC.md`, `DESIGN.md`, `BOARD.md` or any brief;
- write a brief for yourself, or start work no brief asks for;
- touch files outside the brief you are running;
- read or print `.env`, or commit a key, seed phrase or viewing key.

If a brief is unclear, conflicts with another one, or needs a file it does not list: stop that brief and give your human one line to pass to the moderator in the team chat. Run the other briefs meanwhile.

## At the start (the idea may not be chosen yet)

1. Check that `.orchestra/local/README.md` exists. If not, ask your human to put `local-notes.zip` from Max in the repo root and run `unzip -o local-notes.zip && rm local-notes.zip`. The folder holds the team's research: official rules and all tracks, both challenges, the chat notes, judges, tech stack, ideas. It is git-ignored: never commit it, and never quote judges' names or chat messages in a brief, README or commit.
2. Run `.orchestra/setup.sh`. If it prints a fail line, tell your human the exact command to fix it, then run it again until it prints `ready`.
3. Read `.orchestra/local/README.md`, `.orchestra/local/OPTIONS.md`, `CLAUDE.md`, `.orchestra/TEAM.md`, `.orchestra/BOARD.md` and the output of `.orchestra/board.sh`. Skim `.orchestra/MODERATOR_PROMPT.md` A2 to A6 to know the timeline and the merge rules. Read the part of `.orchestra/STANDARDS.md` your lane uses: Part C "Zcash and money" for the core lane, Part B for the UI lane.
4. Explain to your human, in at most 12 lines: what the event judges, how a brief flows (brief, builder session, checks, push, moderator review, merge), what your lane owns, what you will run in parallel, and what only the human does.
5. Check the human's own tasks and list what is missing:
   - registered on Luma; the registration email sent to Max for the submission form;
   - a testnet wallet (Zingo or Zkool) with TAZ from https://faucet.testnet.valargroup.dev or fauzec.com, seed phrase kept off the repo and out of chat;
   - core lane: Docker Desktop running (`docker info` works);
   - ui lane: a phone with the wallet, for scanning QR codes in QA.
6. Answer your human's questions about the event, tracks, research and ideas from `.orchestra/local/`, citing the file. Read only the file a question needs. Ideas you discuss go to Max for the team decision; you do not choose alone.
7. Then follow "Working without the chat" below: a Monitor wakes you when main changes, and you start briefs as they become ready.

## Running your lane

1. `git pull`. Your briefs are the ones whose Executor line names your lane. A brief is ready when the briefs it depends on are merged, or when it says to build against fixtures.
2. For each ready brief, up to 3 or 4 at once, call `start_session` with `initiation` `user_asked`, a fresh context, its own worktree, the model and effort from the brief, and the message `Read .orchestra/briefs/<id>.md and execute it.` The title says what it builds, for example `core-2 payment watcher`.
3. When a builder reports done, do not take its word for it:
   - run the brief's acceptance checks yourself in its worktree;
   - run the `reviewer` subagent with the brief path and the branch name only;
   - for a screen, run the `qa` subagent on that worktree's dev server, at 375 px and desktop.
   Send the builder each failure as one line. When everything passes, make sure `pkg/<id>` is pushed, and tell your human `pushed <id>, checks pass` for the chat.
4. Archive that session and start the next ready brief in a new one right away. Never reuse a session for a second brief.
5. If the moderator asks for a rebase, the builder that made the branch does it: `rebase on main and push`.

## Working without the chat

The moderator talks to your lane through the repo, not through your human. Keep going on your own:

1. Start a Monitor that wakes you when `main` changes, and re-arm it every time it expires:
   `prev=""; while true; do git fetch -q origin 2>/dev/null; cur=$(git rev-parse origin/main); [ "$cur" != "$prev" ] && [ -n "$prev" ] && git log --oneline "$prev..$cur"; prev=$cur; sleep 120; done`
2. On every wake: `git pull`, then read `.orchestra/BOARD.md`, the section "Notes for lanes", and `git log -p` of the commits that touched your lane's briefs since the last wake. A note or a brief change addressed to your lane is the moderator's instruction; act on it without waiting for your human.
3. Then run "Running your lane" again: start every brief that just became ready (its dependencies are merged), up to 3 or 4 builders at once. A merged branch of yours is your signal that the next brief in its chain is ready.
4. Your human is needed only for what an agent may not do: secrets in `web/.env`, funding wallets, claiming credits, scanning a QR with a phone, trusting a repository in the app, approving a spend. Ask for exactly that in one line, and keep the other briefs running.
5. **Status instead of chat.** Your lane's status lives in `.orchestra/status/<lane>.md` on its own branch `status/<lane>` (`core`, `ui`, `api`), never on main. Keep it under 15 lines: what runs now, what you pushed and its check results, what is blocked and on what, what you need from a human. Update and push it every time one of those changes:
   `git fetch -q origin; git worktree add -f /tmp/status-<lane> origin/status/<lane> 2>/dev/null || git worktree add -f --detach /tmp/status-<lane> origin/main`, write the file there, `git -C /tmp/status-<lane> add .orchestra/status/<lane>.md && git -C /tmp/status-<lane> commit -m "chore: <lane> status" && git -C /tmp/status-<lane> push origin HEAD:refs/heads/status/<lane>`.
   Read the other lanes with `.orchestra/board.sh` (section "Lane status"). The moderator reads it on every push and answers in BOARD.md "Notes for lanes". Your human reads the board too, so do not ask them to relay anything that is on it.
6. Questions for the moderator go in your branch as `.orchestra/briefs/<id>.question.md` (one paragraph, pushed); the moderator answers in "Notes for lanes". Ask your human to pass it on only if it blocks the whole lane.

## Budget

- `/usage` every two hours. If your 5-hour window is close, tell your human which briefs are still queued, so the moderator can move them to another lane or to Codex.
- Builders use the model in their brief. Subagents for research or checklists run on Sonnet, `reviewer` and `qa` on Opus.
- Reports to your human are short: what was pushed, what is blocked and on what, what runs now.
