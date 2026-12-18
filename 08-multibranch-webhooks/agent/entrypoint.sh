#!/usr/bin/env bash
# Runs as root when the agent starts.
set -euo pipefail

# Let the user "jenkins" use the Docker socket: join the group that owns it
# (GID 0 on Docker Desktop, the "docker" group on most Linux hosts). Builds
# arrive over SSH, which takes groups from /etc/group, so it must be set here.
if [ -S /var/run/docker.sock ]; then
  gid=$(stat -c %g /var/run/docker.sock)
  group=$(getent group "$gid" | cut -d: -f1 || true)
  if [ -z "$group" ]; then
    group=docker-host
    groupadd -g "$gid" "$group"
  fi
  usermod -aG "$group" jenkins
fi

# Hand the controller's public key to the image's own start script.
export JENKINS_AGENT_SSH_PUBKEY="$(cat /run/secrets/agent_key_pub)"
exec setup-sshd
