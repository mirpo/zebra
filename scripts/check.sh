#!/usr/bin/env bash
set -u
LLAMA_MIN=1.1.1
NODE_MIN=$(cat "$(dirname "$0")/../frontend/.nvmrc")
status=0

if ! command -v llama-server >/dev/null; then
  echo "llama-server  missing  fix: brew install llama.cpp"
  status=1
else
  version=$(llama-server --version 2>&1 | sed -n 's/^version: \([0-9]*\.[0-9]*\.[0-9]*\).*/\1/p')
  if [ "$(printf '%s\n' "$LLAMA_MIN" "$version" | sort -V | head -1)" = "$LLAMA_MIN" ]; then
    echo "llama-server  $version  ok"
  else
    echo "llama-server  ${version:-old build}, needs $LLAMA_MIN or newer  fix: brew upgrade llama.cpp"
    status=1
  fi
fi

if command -v uv >/dev/null; then
  echo "uv            $(uv --version)  ok"
else
  echo "uv            missing  fix: brew install uv"
  status=1
fi

if ! command -v node >/dev/null; then
  echo "node          missing  fix: brew install node"
  status=1
else
  version=$(node --version | sed 's/^v//')
  if [ "$(printf '%s\n' "$NODE_MIN" "$version" | sort -V | head -1)" = "$NODE_MIN" ]; then
    echo "node          $version  ok"
  else
    echo "node          $version, needs $NODE_MIN or newer  fix: brew upgrade node"
    status=1
  fi
fi

if version=$(pnpm --version 2>/dev/null); then
  echo "pnpm          $version  ok"
else
  echo "pnpm          missing  fix: brew install pnpm"
  status=1
fi

exit $status
