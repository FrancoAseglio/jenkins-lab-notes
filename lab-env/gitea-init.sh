#!/usr/bin/env bash
# Creates the Gitea admin user "jenkins-lab" (password in secrets/gitea_password)
# and the private repo jenkins-lab/items with the app's code. Safe to run again.
set -euo pipefail
cd "$(dirname "$0")"
PASS=$(cat secrets/gitea_password)
GITEA="docker compose -p jenkins-lab exec -T -u git gitea gitea"

until curl -s -o /dev/null localhost:3301/api/healthz; do sleep 2; done

if ! $GITEA admin user list | grep -q jenkins-lab; then
  $GITEA admin user create --admin --username jenkins-lab --password "$PASS" \
    --email jenkins-lab@lab.local --must-change-password=false >/dev/null
  echo "user jenkins-lab created"
fi

API="curl -s -u jenkins-lab:$PASS -H Content-Type:application/json"
if [ "$($API -o /dev/null -w '%{http_code}' localhost:3301/api/v1/repos/jenkins-lab/items)" != 200 ]; then
  $API -X POST localhost:3301/api/v1/user/repos \
    -d '{"name":"items","private":true,"default_branch":"main"}' >/dev/null
  echo "repo jenkins-lab/items created"
fi
