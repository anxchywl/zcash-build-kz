#!/bin/bash
# fast gate, runs as the Stop hook: secrets in uncommitted work, copy rules, typecheck of changed code
# exit 2 keeps the session working until it is fixed
root="${CLAUDE_PROJECT_DIR:-$(git rev-parse --show-toplevel 2>/dev/null)}"
cd "$root" || exit 0
problems=""

# 1. secrets in staged and unstaged changes
if command -v gitleaks >/dev/null 2>&1; then
  for mode in "--staged" ""; do
    out=$(gitleaks git --pre-commit $mode --redact -v --no-banner -c .gitleaks.toml . 2>&1)
    [ $? -ne 0 ] && problems+="possible secret in uncommitted changes:"$'\n'"$(printf '%s\n' "$out" | grep -E 'RuleID|File|Line')"$'\n'
  done
else
  problems+="gitleaks is missing: brew install gitleaks"$'\n'
fi
git ls-files -co --exclude-standard | grep -E '(^|/)\.env($|\.)' | grep -v '\.env\.example$' | grep -q . && \
  problems+=".env file is not ignored; check .gitignore"$'\n'
[ -n "$(git ls-files .orchestra/local .orchestra/private 2>/dev/null)" ] && \
  problems+="local notes are tracked; run git rm -r --cached .orchestra/local .orchestra/private"$'\n'

# 2. copy rules and typecheck per app folder listed in .orchestra/app_dir
[ -f .orchestra/app_dir ] && while read -r app; do
  [ -n "$app" ] && [ -d "$root/$app" ] || continue
  cd "$root/$app" || continue
  dirs=(); for d in src app components lib messages locales; do [ -d "$d" ] && dirs+=("$d"); done
  if [ ${#dirs[@]} -gt 0 ]; then
    files=$(git ls-files -co --exclude-standard -- "${dirs[@]}" | grep -E '\.(tsx?|jsx?|json|html|css|md|rs|py)$')
    if [ -n "$files" ]; then
      punct=$(printf '%s\n' "$files" | tr '\n' '\0' | xargs -0 perl -CSD -ne \
        'print "$ARGV:$.: $_" if /\x{2014}|\x{2013}| \x{00B7} |\x{2026}|[\x{1F300}-\x{1FAFF}\x{2700}-\x{27BF}]/; close ARGV if eof' 2>/dev/null)
      [ -n "$punct" ] && problems+="$app: banned punctuation or emoji (long dash, middle dot, ellipsis, emoji):"$'\n'"$punct"$'\n'
      words=$(printf '%s\n' "$files" | tr '\n' '\0' | xargs -0 grep -HniE \
        '\b(seamless(ly)?|leverag(e|es|ing)|unlock(s|ing)?|elevate|empower|delve|robust|effortless(ly)?|game-?changer|supercharge|revolutioni[sz]e)\b' 2>/dev/null)
      [ -n "$words" ] && problems+="$app: banned filler words:"$'\n'"$words"$'\n'
    fi
  fi
  # typecheck only when typescript changed since the last commit, incremental to keep turns fast
  if [ -f tsconfig.json ] && [ -x node_modules/.bin/tsc ] && git status --porcelain -- . | grep -qE '\.tsx?$'; then
    tsc_out=$(node_modules/.bin/tsc --noEmit --incremental --tsBuildInfoFile node_modules/.cache/tsc.tsbuildinfo -p . 2>&1 | head -20)
    [ -n "$tsc_out" ] && problems+="$app: typecheck errors:"$'\n'"$tsc_out"$'\n'
  fi
done < "$root/.orchestra/app_dir"

if [ -n "$problems" ]; then
  printf '%s' "$problems" | head -60 >&2
  echo "fix these before finishing; rules are in CLAUDE.md" >&2
  exit 2
fi
exit 0
