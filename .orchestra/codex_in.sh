#!/bin/zsh
# usage: .orchestra/codex_in.sh <worktree> <name> <brief-file>
# model and effort: CODEX_MODEL=gpt-6.3-astra CODEX_EFFORT=high .orchestra/codex_in.sh ... (default gpt-6.2-sol, high)
# runs Codex on one brief in one worktree; the report lands in .orchestra/codex-runs/<name>/report.md
wt=$1 name=$2 brief=$3
codex=$(command -v codex || echo /Applications/ChatGPT.app/Contents/Resources/codex-cli/bin/codex)
out=${0:A:h}/codex-runs/$name; mkdir -p $out
repo=$(git -C "$wt" rev-parse --path-format=absolute --git-common-dir)
"$codex" exec -m ${CODEX_MODEL:-gpt-6.2-sol} -c model_reasoning_effort="\"${CODEX_EFFORT:-high}\"" -s workspace-write \
  -c sandbox_workspace_write.network_access=true \
  -c "sandbox_workspace_write.writable_roots=[\"$repo\",\"$HOME/.npm\",\"$HOME/.cache\"]" \
  -C "$wt" --json -o "$out/report.md" - < <(print "Read CLAUDE.md in full first; its rules apply to you.\n"; cat "$brief") > "$out/events.jsonl" 2> "$out/stderr.log"
echo "$name exit $?"
