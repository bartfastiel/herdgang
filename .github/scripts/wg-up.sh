#!/usr/bin/env bash
# Brings up a WireGuard tunnel to frag-daniel on a GitHub-hosted runner (called by ssh-setup.sh).
# Needs: secret WG_CI_KEY (this repo's own private key), variables WG_CI_ADDRESS (e.g. 10.77.0.11)
# and WG_SERVER_PUB. DEPLOY_HOST is then 10.77.0.1. Without WG_CI_KEY it does nothing (old setup keeps working).
set -euo pipefail
if [ -z "${WG_CI_KEY:-}" ]; then echo "WireGuard: no WG_CI_KEY, skipped"; exit 0; fi
: "${WG_CI_ADDRESS:?}" "${WG_SERVER_PUB:?}"
WG_CI_KEY=$(printf '%s' "$WG_CI_KEY" | tr -d '\r\n ')   # keys generated on Windows may carry a CR
command -v wg-quick >/dev/null || { sudo apt-get update -qq >/dev/null; sudo apt-get install -y -qq wireguard-tools >/dev/null; }
umask 077
{
  printf '[Interface]\nPrivateKey = %s\nAddress = %s/32\n\n' "$WG_CI_KEY" "$WG_CI_ADDRESS"
  printf '[Peer]\nPublicKey = %s\nEndpoint = 91.107.238.84:51820\nAllowedIPs = 10.77.0.1/32\nPersistentKeepalive = 25\n' "$WG_SERVER_PUB"
} | sudo tee /etc/wireguard/wg0.conf >/dev/null
sudo wg-quick up wg0 >/dev/null 2>&1
for i in 1 2 3 4 5 6 7 8 9 10; do
  if ping -c1 -W2 10.77.0.1 >/dev/null 2>&1; then echo "WireGuard: tunnel to 10.77.0.1 up"; exit 0; fi
  sleep 2
done
echo "::error::WireGuard tunnel to 10.77.0.1 not reachable" >&2; exit 1
