#!/bin/bash
# usage: rpc.sh <wallet> <method> '<json params array>'
w=$1; m=$2; p=${3:-[]}
curl -s --user "spike:$(cat "$HOME/zecd-spike/data/rpcpass.txt")" -H 'content-type: text/plain' \
  --data-binary "{\"jsonrpc\":\"1.0\",\"id\":\"s\",\"method\":\"$m\",\"params\":$p}" "http://127.0.0.1:18232/wallet/$w"
