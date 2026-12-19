#!/usr/bin/env bash
# Redeploys origin/main to the live testnet site and waits until /api/health is ready.
set -euo pipefail
# The server address lives outside git, in .orchestra/local/deploy-host.
ip=$(tr -d " \n" < "$(dirname "$0")/local/deploy-host")
host=root@$ip
url=https://z402.anxchywl.dev/api/health
git fetch -q origin
sha=$(git rev-parse --short origin/main)
git archive --format=tar origin/main | ssh "$host" 'cd /opt/z402/src && tar xf - && cd web && Z402_VARS=/opt/z402/secrets/z402.vars docker compose -p z402-app -f infra/deploy/compose.yml up -d --force-recreate' >/dev/null 2>&1
for _ in $(seq 1 40); do
  sleep 10
  if curl -s -m 5 --resolve "z402.anxchywl.dev:443:$ip" "$url" | grep -q '"ready":true'; then
    echo "live at $sha"
    exit 0
  fi
done
echo "not ready 400 s after deploying $sha"
exit 1
