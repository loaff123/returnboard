#!/bin/sh
set -eu
mkdir -p dist
node cli.mjs > dist/club.json
node cli.mjs --verify dist/club.json
node tests/core.mjs
python3 -B tests/oracle.py
if [ "${BENCH:-0}" = 1 ]; then node tests/bench.mjs; fi
if [ "${BROWSER:-0}" = 1 ]; then node tests/browser.mjs; fi
