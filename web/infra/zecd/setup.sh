#!/bin/bash
# Sets up two zecd daemons for one network, so the password the web server holds can never spend.
#   setup.sh        testnet: agent (spends) and watch (watch-only, from a separate paywall seed)
#   setup.sh main   mainnet, real money: treasury (spends) and treasury_watch (watch-only twin)
# Safe to rerun: existing wallets are kept. Seeds exist only encrypted inside zecd datadirs that no
# watch daemon mounts; no seed, viewing key or log is written anywhere else, and none is printed.
#
# Optional variables:
#   Z402_ZECD_HOME        parent of all datadirs (default ~/.z402/zecd)
#   Z402_PORT_OFFSET      added to every port, when the defaults are taken (default 0)
#   Z402_COMPOSE_PROJECT  prefix of the compose project names (default z402-zecd)
#   Z402_READY_TIMEOUT    seconds to wait for each /readyz (default 180)
set -euo pipefail
umask 077

say() { printf '%s\n' "$*"; }
die() { printf 'setup: %s\n' "$*" >&2; exit 1; }

# The watch wallet is imported from the viewing key of wallet $seed, in its own datadir. On testnet
# that seed is not the agent's, or the server would see everything the agent spends.
case "$#:${1:-test}" in
  0:test|1:test) network=test server=https://testnet.zec.rocks:443 spend=agent watch=watch seed=paywall ;;
  1:main) network=main server=https://zec.rocks:443 spend=treasury watch=treasury_watch seed=treasury ;;
  *) die "usage: setup.sh [test|main]. Without an argument it sets up testnet." ;;
esac

here=$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd -P)
repo=$(cd "$here/../../.." && pwd -P)
image=ghcr.io/zecrocks/zecd:0.11.0-rc1
project=${Z402_COMPOSE_PROJECT:-z402-zecd}
offset=${Z402_PORT_OFFSET:-0}
ready_timeout=${Z402_READY_TIMEOUT:-180}
Z402_UID=$(id -u); Z402_GID=$(id -g); export Z402_UID Z402_GID

# fail <message> <tool output>: stops with the last lines of the output, with anything that looks
# like a viewing key, an age key, seed words or another long token removed.
redact() {
  sed -E -e $'s/\033\\[[0-9;]*m//g' \
    -e 's/AGE-[A-Z0-9-]+/[redacted]/g' -e 's/[Uu][Vv][Ii][Ee][Ww][A-Za-z0-9]*/[redacted]/g' \
    -e 's/([a-z]{3,8}[[:space:]]+){11,}[a-z]{3,8}/[redacted]/g' -e 's/[A-Za-z0-9+=_-]{40,}/[redacted]/g'
}
fail() {
  printf 'setup: %s\n' "$1" >&2
  printf '%s\n' "$2" | redact | sed '/^[[:space:]]*$/d' | tail -n 3 | cut -c1-300 | sed 's/^/  /' >&2
  exit 1
}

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
mkdir -p "$home/$network"
home=$(cd "$home/$network" && pwd -P)
case "$home/" in "$repo"/*) die "Z402_ZECD_HOME is inside the repo. Choose a folder outside it." ;; esac

# A datadir is named after its only wallet: $home/<wallet>/<wallet>/keys.toml.
rpc_port() {
  case $1 in watch) echo $((18232 + offset)) ;; agent) echo $((18242 + offset)) ;;
    treasury) echo $((8232 + offset)) ;; treasury_watch) echo $((8242 + offset)) ;; esac
}
health_port() {
  case $1 in watch) echo $((9233 + offset)) ;; agent) echo $((9243 + offset)) ;;
    treasury) echo $((9244 + offset)) ;; treasury_watch) echo $((9234 + offset)) ;; esac
}

# compose <wallet> <args>: docker compose for that wallet's daemon.
compose() {
  local name=$1; shift
  Z402_DATADIR=$home/$name Z402_RPC_PORT=$(rpc_port "$name") Z402_HEALTH_PORT=$(health_port "$name") \
    docker compose -p "$project-$name" -f "$here/compose.yml" "$@"
}
running() { [ -n "$(compose "$1" ps -q --status running zecd 2>/dev/null)" ]; }

# zecd <wallet> <args>: one-shot CLI on that wallet's datadir. No docker log driver, so docker keeps
# no copy of the output either. Callers capture both streams, they can hold keys.
zecd() {
  local dir=$home/$1; shift
  docker run --rm --log-driver none --user "$Z402_UID:$Z402_GID" \
    --mount "type=bind,source=$dir,target=/var/lib/zecd" "$image" "$@" --datadir /var/lib/zecd
}

# has_wallet <wallet>: true when it exists, stops on a half-created one.
has_wallet() {
  [ -f "$home/$1/$1/keys.toml" ] && return 0
  [ ! -e "$home/$1/$1" ] || die "$home/$1/$1 exists but has no keys.toml. Nothing was changed. An interrupted setup leaves no seed there; check it, move it away and rerun."
  return 1
}
# has_seed <wallet>: the same for a wallet with a seed, which also needs its age identity.
has_seed() {
  has_wallet "$1" || return 1
  [ -s "$home/$1/identity.txt" ] || die "$home/$1/identity.txt is missing, so the seed of wallet $1 cannot be decrypted. Nothing was changed. Restore the file from your backup and rerun."
}

# init_wallet <wallet> [--ufvk <key>]: without a key it makes a seed. zecd prints the new mnemonic
# on stdout once; it is discarded, the seed stays encrypted in keys.toml.
init_wallet() {
  local name=$1 err; shift
  if [ ! -s "$home/birthday.txt" ]; then
    err=$(docker run --rm "$image" chain-info --network "$network" --server "$server" 2>&1) || fail "could not reach $server:" "$err"
    printf '%s\n' "$err" | sed -n 's/^birthday for new[[:space:]]*\([0-9][0-9]*\).*/\1/p' >"$home/birthday.txt"
    [ -s "$home/birthday.txt" ] || fail "could not read the chain height:" "$err"
  fi
  # init needs the datadir lock, so the daemon must be down.
  if [ "$name" != paywall ] && running "$name"; then
    compose "$name" stop zecd >/dev/null 2>&1 || die "could not stop the daemon of $name."
  fi
  err=$(zecd "$name" init --wallet "$name" --network "$network" --server "$server" \
    --birthday "$(cat "$home/birthday.txt")" "$@" 2>&1 >/dev/null) || fail "could not create wallet $name:" "$err"
  has_wallet "$name" || die "wallet $name did not appear in $home/$name."
  say "Created wallet $name in $home/$name"
}

# prepare <wallet>: datadir, password, config and free ports for that wallet's daemon.
prepare() {
  local name=$1 dir=$home/$1 out port
  mkdir -p "$dir"; chmod 700 "$home" "$dir"
  [ -s "$dir/rpcpass.txt" ] || openssl rand -hex 24 >"$dir/rpcpass.txt"
  [ -f "$dir/zecd.toml" ] || sed -e "s|@network@|$network|" -e "s|@server@|$server|" \
    -e "s|@wallet@|$name|g" "$here/zecd.toml.example" >"$dir/zecd.toml"
  grep -q "^\[wallets\.$name\]" "$dir/zecd.toml" || die "$dir/zecd.toml has no [wallets.$name] section. Add it and rerun."
  out=$(zecd "$name" config check --quiet --conf /var/lib/zecd/zecd.toml 2>&1) \
    || fail "zecd cannot read $dir/zecd.toml. With Colima or Docker Desktop the folder must be shared with the VM (your home folder is)." "$out"
  running "$name" && return
  for port in $(rpc_port "$name") $(health_port "$name"); do
    ! (exec 3<>"/dev/tcp/127.0.0.1/$port") 2>/dev/null \
      || die "port $port is in use. Set Z402_PORT_OFFSET, for example to 100, and rerun."
  done
}

# start <wallet>: runs the daemon and waits until it is ready.
start() {
  local name=$1 out started=$SECONDS
  out=$(compose "$name" up -d 2>&1) || fail "could not start the daemon of $name:" "$out"
  until curl -fsS -m 5 -o /dev/null "http://127.0.0.1:$(health_port "$name")/readyz" 2>/dev/null; do
    [ $((SECONDS - started)) -lt "$ready_timeout" ] \
      || die "$name was not ready after $ready_timeout s. Check: docker compose -p $project-$name logs --tail 50. Rerunning is safe."
    sleep 2
  done
  say "Daemon $name is ready on 127.0.0.1:$(rpc_port "$name") after $((SECONDS - started)) s"
}

# rpc <wallet whose password> <wallet to call> <method> [curl args]: the password goes through stdin,
# not through the process list.
rpc() {
  local user=$1 name=$2 method=$3; shift 3
  printf 'user = "z402-%s:%s"\n' "$user" "$(tr -d '\r\n' <"$home/$user/rpcpass.txt")" | curl -sS -m 30 -K - "$@" \
    -H 'content-type: text/plain' --data-binary "{\"jsonrpc\":\"1.0\",\"id\":\"setup\",\"method\":\"$method\",\"params\":[]}" \
    "http://127.0.0.1:$(rpc_port "$name")/wallet/$name"
}

# print_vars <prefix> <wallet variable> <wallet>: what to put in web/.env for one daemon.
print_vars() {
  say "  $1_RPC_URL=http://127.0.0.1:$(rpc_port "$3")"
  say "  $2=$3"
  say "  $1_RPC_USER=z402-$3"
  say "  $1_RPC_PASSWORD: the contents of $home/$3/rpcpass.txt"
}

say "Setting up network $network in $home"
docker image inspect "$image" >/dev/null 2>&1 || docker pull -q "$image" >/dev/null || die "could not pull $image."
prepare "$spend"
prepare "$watch"
mkdir -p "$home/$seed"; chmod 700 "$home/$seed"
has_seed "$spend" || init_wallet "$spend"
if has_wallet "$watch"; then
  has_seed "$seed" || die "wallet $watch exists but its seed is not in $home/$seed, so it may watch the wrong wallet. Nothing was changed. Use a fresh Z402_ZECD_HOME."
else
  has_seed "$seed" || init_wallet "$seed"
  out=$(zecd "$seed" export-ufvk --wallet "$seed" --network "$network" 2>&1) || fail "could not export the viewing key of $seed:" "$out"
  ufvk=$(printf '%s\n' "$out" | sed -n 's/^\(uview[a-z0-9]*\).*/\1/p')
  [ -n "$ufvk" ] || fail "zecd exported no viewing key for $seed:" "$out"
  # zecd 0.11.0-rc1 takes the key only as an argument (no stdin, file or variable), so local users
  # can see it in ps while this one command runs. It is never written to a file outside a datadir.
  init_wallet "$watch" --ufvk "$ufvk"
  unset ufvk out
fi

# A watch daemon may hold watch-only wallets only, including any added by hand later.
for file in "$home/$watch"/*/keys.toml; do
  ! grep -qE '^mnemonic' "$file" || die "$file holds a seed, and a watch daemon must be watch-only. Move that wallet away and rerun."
done
[ ! -e "$home/$watch/identity.txt" ] || die "$home/$watch holds an age identity.txt, which only a wallet with a seed has. Move it away and rerun."

start "$spend"
start "$watch"
rpc "$spend" "$spend" getwalletinfo -f >/dev/null || die "wallet $spend does not answer."
rpc "$watch" "$watch" getwalletinfo -f >/dev/null || die "wallet $watch does not answer."
code=$(rpc "$watch" "$spend" getwalletinfo -o /dev/null -w '%{http_code}') || die "could not reach $spend."
[ "$code" = 401 ] || die "the $spend daemon answered $code to the password of $watch, expected 401. Do not use this setup."
say "Checked: the $spend daemon refuses the password of $watch"

if [ "$network" = test ]; then
  address_file=$home/agent-address.txt
  if [ ! -s "$address_file" ]; then
    address=$(rpc agent agent getnewaddress -f | sed -n 's/.*"result":"\(utest1[a-z0-9]*\)".*/\1/p') || true
    [ -n "$address" ] || die "wallet agent returned no testnet address."
    printf '%s\n' "$address" >"$address_file"
  fi
  printf '\nAgent receiving address (testnet):\n%s\n' "$(cat "$address_file")"
fi

printf '\nSet these in web/.env yourself; this script does not write it. For the web server:\n'
if [ "$network" = test ]; then
  say "  ZECD_HEALTH_URL=http://127.0.0.1:$(health_port watch)"
  print_vars ZECD ZECD_WALLET watch
  say "Only for npm run agent:"
  print_vars ZECD_AGENT ZECD_AGENT_WALLET agent
  cat <<DONE
Also CHAIN_SOURCE=zecd, and OPERATOR_TOKEN from: openssl rand -hex 24

Next:
  1. Send test coins to the address above from https://faucet.testnet.valargroup.dev
  2. Wait for 10 confirmations, about 4 minutes
  3. In web/, run: npm run agent -- --split 12
DONE
else
  say "  ZECD_MAIN_HEALTH_URL=http://127.0.0.1:$(health_port treasury_watch)"
  print_vars ZECD_MAIN_WATCH ZECD_MAIN_WATCH_WALLET treasury_watch
  say "Only for npm run topup:"
  print_vars ZECD_MAIN ZECD_MAIN_WALLET treasury
  say "The server reads mainnet only with ZCASH_NETWORK=main. Back up the treasury before it receives anything."
fi

printf '\nBack up by hand, offline. These files are the only copy of each seed:\n'
for name in $(printf '%s\n' "$spend" "$seed" | sort -u); do
  say "  $name: $home/$name/$name/keys.toml and $home/$name/identity.txt"
done
cat <<DONE
keys.toml is the encrypted seed and identity.txt decrypts it. Together they can spend, so store them
apart. To restore, put both back in place. zecd shows the seed words only once, during init, and has
no command to show them again; this script discards them.
DONE
