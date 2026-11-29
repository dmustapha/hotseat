#!/usr/bin/env bash
# Clean-room check: clone the committed HEAD into a fresh temp directory with NO .env files,
# then install, typecheck, test, verify claims and build. Proves the repo stands on its own.
# Scaffold: extend with the hosted checks in Phase 6.
set -euo pipefail

repo_root="$(cd "$(dirname "$0")/.." && pwd)"
work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT

git clone --quiet "$repo_root" "$work/app"
cd "$work/app"

test ! -e .env.local || { echo "FAIL: .env.local is tracked"; exit 1; }

npm ci --silent
npm run typecheck
npm test
npm run verify:c0
npm run build
echo "clean-room: OK"
