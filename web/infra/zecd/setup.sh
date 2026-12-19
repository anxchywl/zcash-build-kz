#!/bin/bash
# Sets up the testnet zecd daemon: a spending wallet (agent) and a watch-only wallet (watch) whose
# seed stays in a separate folder the daemon never sees. Safe to rerun: existing wallets are kept.
#
# Optional variables:
#   Z402_ZECD_HOME        where wallets and secrets live (default ~/.z402/zecd)
#   Z402_RPC_PORT         JSON-RPC port on 127.0.0.1 (default 18232)
#   Z402_HEALTH_PORT      health port on 127.0.0.1 (default 9233)
#   Z402_COMPOSE_PROJECT  compose project name (default z402-zecd)
#   Z402_READY_TIMEOUT    seconds to wait for /readyz (default 180)
set -euo pipefail
umask 077

here=$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd -P)
repo=$(cd "$here/../../.." && pwd -P)
image=ghcr.io/zecrocks/zecd:0.11.0-rc1
server=https://testnet.zec.rocks:443
project=${Z402_COMPOSE_PROJECT:-z402-zecd}
ready_timeout=${Z402_READY_TIMEOUT:-180}
export Z402_RPC_PORT=${Z402_RPC_PORT:-18232} Z402_HEALTH_PORT=${Z402_HEALTH_PORT:-9233}
Z402_UID=$(id -u); Z402_GID=$(id -g); export Z402_UID Z402_GID

say() { printf '%s\n' "$*"; }
die() { printf 'setup: %s\n' "$*" >&2; exit 1; }

missing=""
for tool in docker curl openssl; do command -v "$tool" >/dev/null 2>&1 || missing="$missing $tool"; done
[ -z "$missing" ] || die "missing:$missing. Install and rerun."
docker info >/dev/null 2>&1 || die "docker is installed but not running. Start it and rerun."
docker compose version >/dev/null 2>&1 || die "missing: the docker compose plugin. Install and rerun."

# Resolve the folder before creating it, so a path inside the repo leaves nothing behind.
home=${Z402_ZECD_HOME:-$HOME/.z402/zecd}
case "$home" in /*) ;; *) home="$PWD/$home" ;; esac
case "$home/" in */../*|*/./*) die "Z402_ZECD_HOME must not contain . or .. parts: $home" ;; esac
case "$home/" in "$repo"/*) die "Z402_ZECD_HOME is inside the repo. Choose a folder outside it." ;; esac
mkdir -p "$home"
home=$(cd "$home" && pwd -P)
case "$home/" in "$repo"/*) die "Z402_ZECD_HOME is inside the repo. Choose a folder outside it." ;; esac

data=$home/data          # mounted into the daemon
paywall=$home/paywall    # the paywall seed, never mounted into the daemon
secrets=$home/secrets    # mnemonics, viewing key, logs
passfile=$data/rpcpass.txt
ufvk_file=$secrets/paywall-ufvk.txt
address_file=$home/agent-address.txt
mkdir -p "$data" "$paywall" "$secrets"
chmod 700 "$home" "$data" "$paywall" "$secrets"
export Z402_ZECD_DATA=$data

compose() { docker compose -p "$project" -f "$here/compose.yml" "$@"; }
running() { [ -n "$(compose ps -q --status running zecd 2>/dev/null)" ]; }

# zecd <host datadir> <args>: one-shot CLI. Callers send both streams to files, they can hold keys.
zecd() {
  local dir=$1; shift
  docker run --rm --user "$Z402_UID:$Z402_GID" --mount "type=bind,source=$dir,target=/var/lib/zecd" \
    "$image" "$@" --datadir /var/lib/zecd
}

# has_wallet <datadir> <name>: true when it exists, stops on a half-created one.
has_wallet() {
  [ -f "$1/$2/keys.toml" ] && return 0
  [ ! -e "$1/$2" ] || die "$1/$2 exists but has no keys.toml. Nothing was changed. Check it, move it away and rerun."
  return 1
}

# new_seed <datadir> <name>: creates a spending wallet; the mnemonic goes only to a 0600 file.
new_seed() {
  local words=$secrets/$2-mnemonic.txt log=$secrets/$2-init.log
  [ ! -s "$words" ] || die "$words exists but wallet $2 does not. Nothing was changed. Move the file away and rerun."
  zecd "$1" init --wallet "$2" --testnet --server "$server" --birthday "$birthday" >"$words" 2>"$log" \
    || die "could not create wallet $2. See $log (it may contain keys, do not share it)."
  has_wallet "$1" "$2" || die "wallet $2 did not appear in $1."
  [ -s "$words" ] || die "wallet $2 was created but its mnemonic was not saved. Do not fund it."
  say "Created wallet $2. Its mnemonic is in $words"
}

if [ ! -s "$passfile" ]; then
  openssl rand -hex 24 >"$passfile"
  say "Generated the RPC password file"
fi
[ -f "$data/zecd.toml" ] || cp "$here/zecd.toml.example" "$data/zecd.toml"
for name in agent watch; do
  grep -q "^\[wallets\.$name\]" "$data/zecd.toml" || die "$data/zecd.toml has no [wallets.$name] section. Add it and rerun."
done

say "Checking the image, the config and the data folder"
docker image inspect "$image" >/dev/null 2>&1 || docker pull -q "$image" >/dev/null || die "could not pull $image."
zecd "$data" config check --quiet --conf /var/lib/zecd/zecd.toml >"$secrets/config-check.log" 2>&1 \
  || die "zecd cannot read $data/zecd.toml. With Colima or Docker Desktop the folder must be shared with the VM (your home folder is). See $secrets/config-check.log"

have_agent=no; has_wallet "$data" agent && have_agent=yes
have_watch=no; has_wallet "$data" watch && have_watch=yes
have_paywall=no; has_wallet "$paywall" paywall && have_paywall=yes
[ "$have_watch$have_paywall" != yesno ] \
  || die "wallet watch exists but its seed is not in $paywall, so it may show the agent's own payments. Nothing was changed. Use a fresh Z402_ZECD_HOME."

if [ "$have_agent$have_watch" != yesyes ]; then
  if [ ! -s "$home/birthday.txt" ]; then
    docker run --rm "$image" chain-info --testnet --server "$server" >"$secrets/chain-info.log" 2>&1 \
      || die "could not reach $server. See $secrets/chain-info.log"
    height=$(sed -n 's/^birthday for new[[:space:]]*\([0-9][0-9]*\).*/\1/p' "$secrets/chain-info.log")
    [ -n "$height" ] || die "could not read the chain height. See $secrets/chain-info.log"
    printf '%s\n' "$height" >"$home/birthday.txt"
  fi
  birthday=$(cat "$home/birthday.txt")

  # init needs the datadir lock, so the daemon must be down.
  if running; then
    say "Stopping the daemon to add a wallet"
    compose stop zecd >/dev/null 2>&1 || die "could not stop the daemon."
  fi
  [ "$have_agent" = yes ] || new_seed "$data" agent
  [ "$have_paywall" = yes ] || new_seed "$paywall" paywall
  if [ "$have_watch" = no ]; then
    zecd "$paywall" export-ufvk --wallet paywall --testnet >"$ufvk_file" 2>"$secrets/export.log" \
      || die "could not export the paywall viewing key. See $secrets/export.log (do not share it)."
    # zecd takes the key only as an argument, so other local users may see it while this runs.
    zecd "$data" init --wallet watch --testnet --server "$server" --birthday "$birthday" \
      --ufvk "$(tr -d '\r\n' <"$ufvk_file")" >"$secrets/watch-init.log" 2>&1 \
      || die "could not import wallet watch. See $secrets/watch-init.log (do not share it)."
    has_wallet "$data" watch || die "wallet watch did not appear in $data."
    say "Created watch-only wallet watch from the paywall viewing key"
  fi
else
  say "Wallets agent and watch exist, keeping them"
fi

if ! running; then
  for port in "$Z402_RPC_PORT" "$Z402_HEALTH_PORT"; do
    if (exec 3<>"/dev/tcp/127.0.0.1/$port") 2>/dev/null; then
      die "port $port is in use. Set Z402_RPC_PORT and Z402_HEALTH_PORT to free ports and rerun."
    fi
  done
fi
say "Starting zecd (compose project $project)"
compose up -d >"$secrets/compose.log" 2>&1 || die "could not start zecd. See $secrets/compose.log"

say "Waiting for /readyz, up to $ready_timeout s"
started=$SECONDS
until curl -fsS -m 5 -o /dev/null "http://127.0.0.1:$Z402_HEALTH_PORT/readyz" 2>/dev/null; do
  [ $((SECONDS - started)) -lt "$ready_timeout" ] \
    || die "zecd was not ready after $ready_timeout s. Check: docker compose -p $project logs --tail 50. Rerunning is safe."
  sleep 2
done
say "zecd is ready after $((SECONDS - started)) s"

# rpc <wallet> <method>: the password goes through stdin, not through the process list.
rpc() {
  printf 'user = "z402:%s"\n' "$(tr -d '\r\n' <"$passfile")" | curl -fsS -m 30 -K - \
    -H 'content-type: text/plain' --data-binary "{\"jsonrpc\":\"1.0\",\"id\":\"setup\",\"method\":\"$2\",\"params\":[]}" \
    "http://127.0.0.1:$Z402_RPC_PORT/wallet/$1"
}
rpc watch getwalletinfo >/dev/null || die "wallet watch does not answer on port $Z402_RPC_PORT."
if [ ! -s "$address_file" ]; then
  reply=$(rpc agent getnewaddress) || die "could not get an address from wallet agent."
  address=$(printf '%s' "$reply" | sed -n 's/.*"result":"\(utest1[a-z0-9]*\)".*/\1/p')
  [ -n "$address" ] || die "wallet agent returned no testnet address."
  printf '%s\n' "$address" >"$address_file"
fi

cat <<DONE

Agent receiving address (testnet):
$(cat "$address_file")

Set these in web/.env yourself; this script does not write it:
  CHAIN_SOURCE=zecd
  ZECD_RPC_URL=http://127.0.0.1:$Z402_RPC_PORT
  ZECD_HEALTH_URL=http://127.0.0.1:$Z402_HEALTH_PORT
  ZECD_WALLET=watch
  ZECD_AGENT_WALLET=agent
  ZECD_RPC_USER=z402
  ZECD_RPC_PASSWORD: the contents of $passfile
  OPERATOR_TOKEN: generate one with openssl rand -hex 24

Next:
  1. Send test coins to the address above from https://faucet.testnet.valargroup.dev
  2. Wait for 10 confirmations, about 4 minutes
  3. In web/, run: npm run agent -- --split 12

Back up $secrets offline. It holds both mnemonics.
DONE
