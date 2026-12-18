#!/usr/bin/env bash
# Removes everything the Jenkins labs created: containers, volumes, Lab 10's
# Kubernetes release, images (built, pulled, and pulled by Kubernetes), the
# build cache, and the local working copies and secrets.
# Safe to run after any lab, from any folder, any number of times.
set -u
cd "$(dirname "$0")/.."

say() { printf '\n== %s\n' "$1"; }

say "containers and volumes"
docker compose -p jenkins-lab down --volumes --remove-orphans 2>&1 | grep -v '^$'
# made outside Compose (Lab 11's restore, Lab 12's scan cache): down does not see them
for v in jenkins-lab_jenkins-home-11 jenkins-lab-trivy-cache; do
  docker volume rm "$v" >/dev/null 2>&1 && echo "volume $v removed"
done

say "Lab 10: Jenkins on Kubernetes"
if kubectl --context docker-desktop get namespace jenkins-lab >/dev/null 2>&1; then
  helm uninstall jenkins -n jenkins-lab --kube-context docker-desktop
  kubectl --context docker-desktop delete namespace jenkins-lab
else
  echo "namespace jenkins-lab: not there"
fi
helm repo remove jenkins >/dev/null 2>&1 && echo "helm repo jenkins removed"
pkill -f 'port-forward svc/jenkins 8086:8080' 2>/dev/null && echo "port-forward stopped"

say "images"
# By ID: images pulled by Docker Desktop's Kubernetes are listed as name@digest,
# and `docker image rm name:tag` does not find them.
patterns='^(jenkins-lab/|localhost:5002/items-app$'
patterns+='|(docker\.io/)?jenkins/(jenkins|ssh-agent|inbound-agent)$'
patterns+='|(docker\.io/|quay\.io/)?kiwigrid/k8s-sidecar$'
patterns+='|(docker\.io/)?(library/)?node$'
patterns+='|(docker\.io/)?(library/)?docker$'
patterns+='|(docker\.io/)?aquasec/trivy$'
patterns+='|(docker\.io/)?gitea/gitea$'
patterns+='|(docker\.io/)?(library/)?registry$)'
ids=$(docker image ls --format '{{.ID}} {{.Repository}}' | awk -v p="$patterns" '$2 ~ p {print $1}' | sort -u)
if [ -n "$ids" ]; then
  echo "$ids" | xargs docker image rm -f >/dev/null && echo "removed $(echo "$ids" | wc -l | tr -d ' ') images"
else
  echo "none left"
fi

say "build cache"
docker builder prune -af 2>&1 | tail -1

say "working copies, secrets, backups"
rm -rf items-repo lib-repo deploy-repo backups lab-env/secrets && echo "removed"

say "check: each line below should be empty"
echo "containers: $(docker ps -a --filter name=jenkins-lab --format '{{.Names}}' | tr '\n' ' ')"
echo "volumes:    $(docker volume ls --filter name=jenkins-lab --format '{{.Name}}' | tr '\n' ' ')"
echo "images:     $(docker image ls --format '{{.Repository}}' | awk -v p="$patterns" '$1 ~ p' | tr '\n' ' ')"
