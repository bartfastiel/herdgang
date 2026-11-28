#!/usr/bin/env bash
# Brings up the WireGuard tunnel (if WG_CI_KEY is set), writes the SSH key from DEPLOY_SSH_KEY
# and adds DEPLOY_HOST to known_hosts. With the tunnel, DEPLOY_HOST is 10.77.0.1.
set -euo pipefail
: "${DEPLOY_HOST:?}" "${DEPLOY_SSH_KEY:?}"
"$(dirname "$0")/wg-up.sh"
mkdir -p ~/.ssh && chmod 700 ~/.ssh
printf '%s\n' "$DEPLOY_SSH_KEY" > ~/.ssh/id_ed25519 && chmod 600 ~/.ssh/id_ed25519
ssh-keyscan -H "$DEPLOY_HOST" >> ~/.ssh/known_hosts 2>/dev/null
