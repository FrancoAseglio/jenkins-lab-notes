# A build agent: the official SSH agent image, Node.js 22, and the Docker CLI.
FROM node:22-bookworm-slim AS node
FROM docker:29.10.2-cli AS docker

FROM jenkins/ssh-agent:9.10.0-jdk21
COPY --from=node /usr/local/bin/node /usr/local/bin/node
COPY --from=node /usr/local/lib/node_modules /usr/local/lib/node_modules
RUN ln -s ../lib/node_modules/npm/bin/npm-cli.js /usr/local/bin/npm \
 && ln -s ../lib/node_modules/npm/bin/npx-cli.js /usr/local/bin/npx

# The Docker CLI and buildx; the daemon is the host's, through its socket.
COPY --from=docker /usr/local/bin/docker /usr/local/bin/docker
COPY --from=docker /usr/local/libexec/docker/cli-plugins/docker-buildx /usr/local/libexec/docker/cli-plugins/docker-buildx

# The controller's public key comes from a Docker secret, not from the image.
COPY entrypoint.sh /usr/local/bin/agent-entrypoint.sh
ENTRYPOINT ["/usr/local/bin/agent-entrypoint.sh"]
