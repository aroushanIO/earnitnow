#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
mkdir -p dist/server dist/.openai
mkdir -p dist/client
cp -R public/. dist/client/
cp worker/index.js worker/agent-chat.js worker/company-profile.js worker/agent-team.js worker/work-board.js dist/server/
cp worker/wrangler.json dist/server/wrangler.json
cp .openai/hosting.json dist/.openai/hosting.json
