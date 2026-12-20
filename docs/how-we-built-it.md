# How we built it

How the team and the AI coding agents worked together during the build weekend. The disclosure of AI help and reused work is in the README, section "Existing work and AI assistance".

- **One moderator, three lanes.** Claude Code sessions worked in parallel git worktrees, in an API, a Zcash and an interface lane. The moderator session planned the work and was the only one that merged.
- **Briefs.** Most packages started from a written brief in [.orchestra/briefs/](../.orchestra/briefs/) and had their own branches.
- **A board instead of chat.** Tasks and decisions are in [.orchestra/BOARD.md](../.orchestra/BOARD.md). Lanes reported on `status/<lane>` branches.
- **Review.** A reviewer subagent that had not written the code checked packages. Two early packages were merged before that review ended, and the fixes followed. After that the review came before the push.
- **Scoring.** A `judge` subagent scored the plan and the repository against the rubric, and we worked on its list. Both are in [.claude/agents/](../.claude/agents/).
- **Side work.** Codex and Antigravity did smaller tasks.
