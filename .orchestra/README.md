# .orchestra

Process material from the build weekend: how our team of three and its AI coding agents planned, split and checked the work. Nothing here is needed to run, test or judge the app; that is all in [`web/`](../web/) and the [README](../README.md).

| Path | What it is |
|---|---|
| [SPEC.md](SPEC.md) | what we set out to build, the demo and the edge cases |
| [DESIGN.md](DESIGN.md), [STANDARDS.md](STANDARDS.md) | the look, and the rules for design, copy and edge cases |
| [briefs/](briefs/) | one written brief per package of work, each built on its own branch |
| [BOARD.md](BOARD.md) | tasks and decisions; lanes reported on `status/<lane>` branches instead of in chat |
| [research/](research/) | spikes and notes, such as the zecd setup in `research/spike-1.md` |
| [video.md](video.md) | our production plan for the demo video |
| `check.sh`, `board.sh` and other scripts | the repo checks and helpers the sessions ran |

How the work ran:
- **One moderator, three lanes.** Claude Code sessions worked in parallel git worktrees, in an API, a Zcash and an interface lane. The moderator session planned the work and was the only one that merged.
- **Review.** A reviewer subagent that had not written the code checked packages. Two early packages were merged before that review ended, and the fixes followed. After that the review came before the push.
- **Scoring.** A `judge` subagent scored the plan and the repository against the rubric, and we worked on its list. Both agents are in [.claude/agents/](../.claude/agents/).
- **Side work.** Codex and Antigravity did smaller tasks.
