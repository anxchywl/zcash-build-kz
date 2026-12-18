#!/bin/bash
# one-time check for a teammate machine; prints what is missing and how to fix it
cd "$(git rev-parse --show-toplevel 2>/dev/null || pwd)" || exit 1
ok=1
need() {
  if command -v "$1" >/dev/null 2>&1; then
    printf 'ok       %-9s %s\n' "$1" "$($1 --version 2>&1 | grep -m1 . | cut -c1-60)"
  else
    printf 'missing  %-9s install: %s\n' "$1" "$2"; ok=0
  fi
}
need git      "xcode-select --install"
need node     "brew install node@22"
need gh       "brew install gh"
need jq       "brew install jq"
need gitleaks "brew install gitleaks"
need perl     "ships with macOS"
if command -v node >/dev/null 2>&1; then
  major=$(node -p 'process.versions.node.split(".")[0]')
  [ "$major" -lt 20 ] && { echo "old      node $major, need 20 or newer: brew install node@22"; ok=0; }
fi
if command -v gh >/dev/null 2>&1; then
  if gh auth status >/dev/null 2>&1; then echo "ok       gh logged in as $(gh api user --jq .login 2>/dev/null)"
  else echo "missing  gh login: gh auth login (GitHub.com, HTTPS, browser)"; ok=0; fi
fi
git ls-remote origin >/dev/null 2>&1 && echo "ok       repo access" || { echo "missing  repo access: send Max your GitHub username"; ok=0; }
if [ -z "$(git config user.name)" ] || [ -z "$(git config user.email)" ]; then
  echo "missing  git identity: git config --global user.name \"Your Name\" and user.email"; ok=0
fi
# secret guard: hooks do not travel with git, so wire them on every clone
git config core.hooksPath .githooks && chmod +x .githooks/* .orchestra/*.sh && echo "ok       pre-commit secret scan installed"
if command -v gitleaks >/dev/null 2>&1; then
  if gitleaks git --redact --no-banner -c .gitleaks.toml . >/dev/null 2>&1; then echo "ok       history has no secrets"
  else echo "fail     gitleaks found something in history: tell the team chat now"; ok=0; fi
fi
[ -f .env ] || echo "note     no .env yet; copy names from .env.example and get values from Max"
if .orchestra/check.sh; then echo "ok       check hook runs"; else echo "fail     .orchestra/check.sh"; ok=0; fi
echo
[ $ok -eq 1 ] && echo "ready. tell the team chat: setup done" || echo "fix the lines marked missing or fail, then run this again"
