#!/bin/bash
# submission gate: run on main after the freeze; prints the exact values for the buildz.cash form
# the fresh-clone command lives in .orchestra/fresh_check (one line, e.g. "npm ci && npm test")
cd "$(git rev-parse --show-toplevel)" || exit 1
fail=0
say()  { printf '%-6s %s\n' "$1" "$2"; }
bad()  { say "fail" "$1"; fail=1; }

[ "$(git branch --show-current)" = "main" ] && say ok "on main" || bad "switch to main"
[ -z "$(git status --porcelain)" ] && say ok "working tree clean" || bad "uncommitted changes: commit or drop them"
git fetch -q origin
[ "$(git rev-parse HEAD)" = "$(git rev-parse origin/main)" ] && say ok "main is pushed" || bad "main differs from origin/main: push it"

[ -f LICENSE ] && say ok "LICENSE present" || bad "add a LICENSE file"
[ -z "$(git ls-files .orchestra/local .orchestra/private)" ] && say ok "no local notes tracked" || bad "local notes are tracked: git rm -r --cached .orchestra/local .orchestra/private"
if [ -f README.md ]; then
  for h in "Team" "Project Description" "Zcash Integration" "Installation" "Running the Project" "Testing" "Project Limitations" "Existing work and AI assistance" "Submitted version and demo"; do
    grep -qiE "^#+ .*$h" README.md || bad "README has no section: $h"
  done
  grep -nE 'TODO|TBD|\(fill|lorem|placeholder' README.md && bad "README still has placeholders (lines above)"
  grep -qiE 'testnet|mainnet' README.md || bad "README must name the network used"
  grep -qiE 'category' README.md || bad "README must name the primary category"
else
  bad "README.md missing at the root"
fi

if gitleaks git --redact --no-banner -c .gitleaks.toml . >/dev/null 2>&1; then say ok "no secrets in full history"
else bad "gitleaks found secrets in history: run gitleaks git -v, rotate the key, then clean history"; fi
grep -rIlE '\+7[ (-]?[0-9]{3}' --exclude-dir={node_modules,.git,target,.next} . 2>/dev/null | head -3 | sed 's/^/warn   phone number pattern in /'

vis=$(gh repo view --json visibility --jq .visibility 2>/dev/null)
[ "$vis" = "PUBLIC" ] && say ok "repo is public" || say warn "repo is ${vis:-unknown}: make it public or give judges access before the form"

if [ -s .orchestra/fresh_check ]; then
  tmp=$(mktemp -d); git clone -q "$(git remote get-url origin)" "$tmp/repo"
  if (cd "$tmp/repo" && bash -c "$(cat .orchestra/fresh_check)") > "$tmp/log" 2>&1; then say ok "fresh clone passes: $(cat .orchestra/fresh_check)"
  else bad "fresh clone fails, see $tmp/log"; tail -15 "$tmp/log"; fi
else
  say warn "no .orchestra/fresh_check: the README install steps are untested on a clean clone"
fi

echo
echo "Repository   $(gh repo view --json url --jq .url 2>/dev/null)"
echo "Commit hash  $(git rev-parse HEAD)"
echo "Video        post it first in https://t.me/zcashkz/595, then copy the message link"
echo "Form         https://buildz.cash/submit (twice if the project also enters a challenge)"
[ $fail -eq 0 ] && echo "ready to submit" || { echo "fix the fail lines first"; exit 1; }
