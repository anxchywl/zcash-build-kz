#!/bin/bash
# moderator's eyes on GitHub: prints one line per change, silent otherwise
# run it under the Monitor tool so the moderator wakes only when a teammate pushes or CI finishes
# usage: .orchestra/watch.sh [interval_seconds]
cd "$(git rev-parse --show-toplevel)" || exit 1
every=${1:-60}
state() { git for-each-ref --format='%(refname:short) %(objectname:short) %(authorname)' refs/remotes/origin | grep -v ' HEAD' | sort; }
runs() { gh run list -L 15 --json databaseId,headBranch,name,conclusion,status --jq '.[] | select(.status=="completed") | "\(.databaseId) \(.headBranch) \(.name) \(.conclusion)"' 2>/dev/null | sort; }
git fetch -q --prune origin 2>/dev/null
old_refs=$(state); old_runs=$(runs)
while sleep "$every"; do
  git fetch -q --prune origin 2>/dev/null || continue
  new_refs=$(state); new_runs=$(runs)
  comm -13 <(printf '%s\n' "$old_refs") <(printf '%s\n' "$new_refs") | grep -v '^origin/board ' | sed 's/^/push    /'
  comm -23 <(printf '%s\n' "$old_refs" | cut -d' ' -f1) <(printf '%s\n' "$new_refs" | cut -d' ' -f1) | sed 's/^/deleted /'
  comm -13 <(printf '%s\n' "$old_runs") <(printf '%s\n' "$new_runs") | awk '{print "ci      " $2 " " $3 " " $NF}'
  old_refs=$new_refs; old_runs=$new_runs
done
