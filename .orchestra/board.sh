#!/bin/bash
# live team board built from git: briefs, branches, merges and recent commits
# usage: .orchestra/board.sh   prints the board; the board action publishes it to the board branch
cd "$(git rev-parse --show-toplevel)" || exit 1
git fetch -q --prune origin 2>/dev/null || echo "(offline: showing the last fetched state)" >&2

main=origin/main
git rev-parse -q --verify "$main" >/dev/null || main=main

ago() { git log -1 --format='%cr, %an' "$1" 2>/dev/null; }

board() {
  echo "# Team board, live part"
  echo
  echo "Updated $(date -u '+%Y-%m-%d %H:%M') UTC from git by .orchestra/board.sh. Do not edit by hand."
  echo
  echo "### Packages"
  echo "| Brief | Executor | Branch | State | Last commit |"
  echo "|-------|----------|--------|-------|-------------|"
  known=""
  for f in $(git ls-tree --name-only "$main" .orchestra/briefs/ 2>/dev/null | grep -v '/_template.md$' | sort); do
    text=$(git show "$main:$f")
    title=$(echo "$text" | grep -m1 '^# ' | sed 's/^# //')
    exec=$(echo "$text" | grep -m1 '^\*\*Executor:\*\*' | sed 's/^\*\*Executor:\*\* *//' | cut -c1-40)
    br=$(echo "$text" | grep -m1 '^\*\*Branch:\*\*' | grep -o '`[^`]*`' | head -1 | tr -d '`')
    known="$known $br"
    ref="origin/$br"
    if ! git rev-parse -q --verify "$ref" >/dev/null; then
      if git log --oneline "$main" --grep="$br" | grep -q .; then state="done"; last=""; else state="todo"; last=""; fi
    else
      ahead=$(git rev-list --count "$main..$ref")
      if [ "$ahead" -gt 0 ]; then state="in progress, $ahead ahead"
      elif git log --oneline "$main" --grep="$br" | grep -q .; then state="done"
      else state="started, no commits"; fi
      last=$(ago "$ref")
    fi
    echo "| $title | ${exec:-?} | \`${br:-?}\` | $state | $last |"
  done
  echo
  echo "### Lane status (branches status/<lane>, file .orchestra/status/<lane>.md)"
  st=0
  for ref in $(git for-each-ref --format='%(refname:short)' 'refs/remotes/origin/status/*'); do
    lane=${ref#origin/status/}
    echo "#### $lane, updated $(ago "$ref")"
    git show "$ref:.orchestra/status/$lane.md" 2>/dev/null | head -20 || echo "- no status file"
    st=1
  done
  [ $st -eq 0 ] && echo "- no lane has posted a status yet"
  echo
  echo "### Branches without a brief"
  others=0
  for ref in $(git for-each-ref --format='%(refname:short)' refs/remotes/origin | grep -v -e '^origin/HEAD$' -e '^origin/main$' -e '^origin/board$' -e '^origin$' -e '^origin/status/'); do
    b=${ref#origin/}
    case " $known " in *" $b "*) continue ;; esac
    echo "- \`$b\`: $(git rev-list --count "$main..$ref") ahead of main, $(ago "$ref")"
    others=1
  done
  [ $others -eq 0 ] && echo "- none"
  echo
  echo "### Last commits on main"
  git log -8 --format='- %h %s (%cr, %an)' "$main"
}

board
