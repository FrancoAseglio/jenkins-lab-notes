#!/usr/bin/env bash
# Hand the controller's public key to the image's own start script.
set -euo pipefail
export JENKINS_AGENT_SSH_PUBKEY="$(cat /run/secrets/agent_key_pub)"
exec setup-sshd
