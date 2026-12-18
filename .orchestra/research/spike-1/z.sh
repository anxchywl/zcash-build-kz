#!/bin/bash
# one-shot zecd CLI against the spike datadir
exec docker run --rm -v "$HOME/zecd-spike/data:/var/lib/zecd" ghcr.io/zecrocks/zecd:0.11.0-rc1 --datadir /var/lib/zecd --testnet --server https://testnet.zec.rocks:443 "$@"
