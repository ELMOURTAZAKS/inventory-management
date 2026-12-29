#!/usr/bin/env bash
set -euo pipefail

# Run on the deployment machine. A POST with an unknown username must be
# rejected by Spring Security; this exercises Nginx, Spring and the database.
app_url="${1:?Usage: bash scripts/smoke-test.sh APP_URL}"
app_url="${app_url%/}"
probe_user="deployment-probe-$(date +%s)-${RANDOM}"
probe_body=$(jq -nc --arg user "$probe_user" '{userName:$user,password:"invalid-probe-password"}')

for ((attempt=1; attempt<=40; attempt++)); do
  frontend_code=$(curl --silent --max-time 5 --output /dev/null --write-out '%{http_code}' "$app_url/" || true)
  if [[ "$frontend_code" == 200 ]]; then
    echo 'Frontend returned HTTP 200.'
    break
  fi
  if (( attempt == 40 )); then
    echo 'Frontend did not become ready.' >&2
    exit 1
  fi
  sleep 3
done

for ((attempt=1; attempt<=40; attempt++)); do
  api_code=$(curl --silent --max-time 5 --output /dev/null --write-out '%{http_code}' \
    --header 'Content-Type: application/json' --data "$probe_body" "$app_url/Api/Auth/Login" || true)
  if [[ "$api_code" == 401 ]]; then
    echo 'Backend returned HTTP 401 for invalid credentials through Nginx.'
    exit 0
  fi
  if (( attempt == 40 )); then
    echo "Backend readiness probe failed (last HTTP status: ${api_code:-none})." >&2
    exit 1
  fi
  sleep 3
done
