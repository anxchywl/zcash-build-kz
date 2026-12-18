#!/bin/bash
# PreToolUse hook: keeps agents away from secrets and from history-breaking git commands
# exit 2 blocks the tool call and shows the reason to the agent
input=$(cat)
tool=$(printf '%s' "$input" | jq -r '.tool_name // ""')
target=$(printf '%s' "$input" | jq -r '[.tool_input.command, .tool_input.file_path, .tool_input.path, .tool_input.pattern, .tool_input.glob] | map(select(. != null)) | join(" ")')

block() { echo "blocked by .orchestra/guard.sh: $1" >&2; exit 2; }

# any mention of a real env file, but .env.example is fine
envref=$(printf '%s' "$target" | grep -oE '(^|[^A-Za-z0-9_])\.env(\.[A-Za-z0-9_-]+)?' | grep -v '\.env\.example' | head -1)
if [ -n "$envref" ]; then
  case "$tool" in
    Read|Edit|Write|Grep|Glob|NotebookEdit) block "env files hold secrets; ask the team for the variable name, use .env.example" ;;
    Bash)
      printf '%s' "$target" | grep -qE '(cat|less|more|head|tail|grep|rg|sed|awk|cp|mv|open|source|\.|base64|xxd|strings|curl|scp)[^|;&]*\.env' && block "do not read or move env files"
      printf '%s' "$target" | grep -qE 'git (add|commit)[^|;&]*\.env' && block "env files are never committed" ;;
  esac
fi

if [ "$tool" = "Bash" ]; then
  printf '%s' "$target" | grep -qE '(^|[;&| ])(printenv|env)( |$|;|\|)' && block "printing the environment can leak keys"
  printf '%s' "$target" | grep -qE 'git add (-A|--all|\.( |$))' && block "add files by name, never all at once"
  printf '%s' "$target" | grep -qE 'git (commit|push)[^|;&]*--no-verify' && block "hooks must run; fix what they report"
  printf '%s' "$target" | grep -qE 'git push[^|;&]*(--force|-f( |$))' && block "no force pushes"
  printf '%s' "$target" | grep -qE 'git reset --hard|git clean -[a-z]*f' && block "destructive git command; ask the moderator"
  printf '%s' "$target" | grep -qE 'git config[^|;&]*core\.hooksPath' && block "hook settings are owned by setup.sh"
fi
exit 0
