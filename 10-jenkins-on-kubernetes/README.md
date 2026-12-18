# Lab 10: Jenkins on Kubernetes

**Work from this directory:** `cd 10-jenkins-on-kubernetes`

**Goal:** run Jenkins the way many teams do: on Kubernetes, installed with the official **Helm chart**, configured from one `values.yaml`.  
Agents stop being machines: each build gets a **pod**, made for it and deleted after it.

**Starting state:** Lab 9: the Compose platform (Gitea, the registry, and Lab 9's Jenkins); Docker Desktop's Kubernetes on, `kubectl` context `docker-desktop`; `helm` installed.  
**Ending state:** the Compose platform unchanged; nothing left in Kubernetes (Cleanup).

| File | What it is |
|---|---|
| `values.yaml` | The chart's settings that differ from its defaults: image, plugins, admin Secret, JCasC, persistence |
| `app-changes/Jenkinsfile.k8s` | A pipeline whose agent is a pod: `node:22-alpine` plus Jenkins' own container |

---

## Golden rule

**Agents are cattle.**  
A build gets a fresh pod and leaves nothing behind: no leftover files, no tools someone installed by hand, no "works on agent 3".

## Prerequisites

    docker version             # Docker Desktop running, Kubernetes on
    kubectl version --client
    helm version               # 3.x or later
    git --version

Ports **3301** (Gitea), **5002** (registry) and **8086** (the port-forward) must be free on your Mac.

**Logins**

Jenkins: <http://localhost:8086>, user `admin`, password `cat ../lab-env/secrets/admin_password`.  
Gitea: <http://localhost:3301>, user `jenkins-lab`, password `cat ../lab-env/secrets/gitea_password`.

---

## Starting checks

    kubectl config current-context   # docker-desktop
    kubectl get nodes                # Ready
    docker compose -p jenkins-lab ps --format '{{.Name}}'   # gitea and registry, at least

All match: go straight to Step 1.

### Bootstrap (if anything above is missing)

Passwords or the agent key missing from `../lab-env/secrets/`:

    mkdir -p ../lab-env/secrets && cd ../lab-env/secrets
    [ -f admin_password ] || openssl rand -hex 12 > admin_password
    [ -f gitea_password ] || openssl rand -hex 12 > gitea_password
    cd -

Gitea not running, or not set up yet:

    docker compose -p jenkins-lab -f ../lab-env/compose.yaml up -d
    ../lab-env/gitea-init.sh

`gitea-init.sh` fails, or a `git push` below says `Authentication failed`: Gitea's data is from an earlier run, with another password.  
Run `../lab-env/cleanup.sh`, then this Bootstrap from the top.

Gitea's `items` repo is empty (a fresh Gitea), so no `../items-repo` yet:

    rm -rf ../items-repo
    G=$(cat ../lab-env/secrets/gitea_password)
    git clone http://jenkins-lab:$G@localhost:3301/jenkins-lab/items.git ../items-repo
    cd ../items-repo && git checkout -b main
    cp -R ../app/. . && cp ../03-first-pipeline/app-changes/Jenkinsfile Jenkinsfile
    git add -A && git commit -m "the items app, with a Jenkinsfile" && git push -u origin main
    cd -

---

## Step 1: The chart, and its values

**Do**

    helm repo add jenkins https://charts.jenkins.io
    helm repo update jenkins
    helm search repo jenkins/jenkins --versions | head -3

Read `values.yaml`.  
Then put the two passwords in Kubernetes Secrets:

    kubectl create namespace jenkins-lab
    kubectl -n jenkins-lab create secret generic jenkins-admin \
      --from-literal=jenkins-admin-user=admin \
      --from-file=jenkins-admin-password=../lab-env/secrets/admin_password
    kubectl -n jenkins-lab create secret generic jenkins-lab-gitea \
      --from-file=password=../lab-env/secrets/gitea_password

**Expect**

- `jenkins/jenkins  5.15.12  2.580.3` (or newer: this lab pins 5.15.12)
- `secret/jenkins-admin created`, `secret/jenkins-lab-gitea created`

**Why**

The chart is the Compose files of Labs 2 to 9, for Kubernetes: a StatefulSet for the controller, a Service, RBAC so Jenkins may create pods, and JCasC already wired in.  
`values.yaml` holds only what is different here, and every part of it is familiar:

- `installPlugins`: `plugins.txt`, with `kubernetes` (pod agents) added; installed by an init container at each start
- `admin.existingSecret`, `additionalExistingSecrets`: the Docker secrets of Lab 2, now Kubernetes Secrets.  
  A Secret named `jenkins-lab-gitea` with the key `password` becomes `${jenkins-lab-gitea-password}` in JCasC
- `JCasC.configScripts`: `casc/`, merged with the chart's own config (the Kubernetes cloud, the agent template)

Gitea and the registry stay in Compose.  
Pods reach them through `host.docker.internal`, Docker Desktop's name for your machine.

---

## Step 2: Install

**Do**

    helm install jenkins jenkins/jenkins --version 5.15.12 -n jenkins-lab -f values.yaml --wait --timeout 10m
    kubectl -n jenkins-lab get pods

In a second terminal (leave it running):

    kubectl -n jenkins-lab port-forward svc/jenkins 8086:8080

Open <http://localhost:8086>, log in as `admin`.  
Open **Manage Jenkins** > **Nodes**, then **Manage Jenkins** > **Clouds**.

**Expect**

- a warning, `Persistence is disabled!!!`, then the install ends, in about a minute
- `jenkins-0   2/2   Running`
- the banner `jenkins-lab on Kubernetes: configured as code, in values.yaml`, and a job **items-k8s**
- **Nodes**: only **Built-In Node**, 0 executors; **Clouds**: one, `kubernetes`

**Why**

Two containers in `jenkins-0`: Jenkins, and `config-reload`, a sidecar that watches the JCasC ConfigMaps (Step 5).  
There are no agents: the `kubernetes` cloud makes them on demand.  
Jenkins talks to the Kubernetes API with its ServiceAccount; the agent pods connect back to it through the Service (`jenkins-agent`, port 50000).

`persistence.enabled: false` keeps `JENKINS_HOME` on an `emptyDir`, gone with the pod (Step 6).  
On a real cluster you keep it on a volume; Docker Desktop's cluster may have no working storage provisioner (the claim stays `Pending`), and this lab does not need one.

---

## Step 3: A pod per build

**Do**

Read `app-changes/Jenkinsfile.k8s`.  
Then:

    cp app-changes/Jenkinsfile.k8s ../items-repo/
    cd ../items-repo && git add Jenkinsfile.k8s && git commit -m "a pipeline for Jenkins on Kubernetes" && git push && cd -

In a third terminal:

    kubectl -n jenkins-lab get pods -w

**items-k8s** > **Build Now**, and watch the pods.

**Expect**

- a pod `items-k8s-1-...`: `ContainerCreating`, `Running` with `2/2`, then `Terminating`, then gone
- in the console: `Created Pod: kubernetes jenkins-lab/items-k8s-1-...`, `Running on items-k8s-1-...`, `v22.24.0`, `uid=1000(node) gid=1000(node)`, `openjdk version "25...`, `ℹ pass 4`; `Finished: SUCCESS`, in about a minute the first time (image pulls)

**Why**

`agent { kubernetes { yaml ... } }` describes the pod in the Jenkinsfile: the tools (`node:22-alpine`), their resources, the user.  
Jenkins adds its own container, `jnlp`, the agent that talks to the controller; steps run in `defaultContainer 'node'` unless `container('jnlp') { }` says otherwise.  
Both share the workspace.

The `requests` and `limits` matter here: Kubernetes places the pod where the CPU and memory are, and a build that leaks memory is killed at 512 MiB instead of taking the node down.

This agent has no Docker socket, on purpose (Lab 5, Step 5).  
Images are built in pods with tools that need no daemon: BuildKit (rootless), Buildah, or Kaniko's maintained forks.

---

## Step 4: Two at once

**Do**

**Build Now**, wait five seconds, **Build Now** again.  
Watch the pods.

**Expect**

- two pods, `items-k8s-2-...` and `items-k8s-3-...`, running side by side; both builds green; both pods gone after

**Why**

No executors to count, no agents to add: the cluster's capacity is the limit (`containerCap` on the cloud sets one).  
Two clicks within the same second become one build: Jenkins merges identical requests while they wait in the queue.

---

## Step 5: Change the config with Helm

**Do**

In `values.yaml`, change the `systemMessage` to `jenkins-lab on Kubernetes: upgraded by Helm`.  
Then:

    helm upgrade jenkins jenkins/jenkins --version 5.15.12 -n jenkins-lab -f values.yaml
    kubectl -n jenkins-lab get pods

Reload <http://localhost:8086> for up to a minute.  
Then put the message back and upgrade again.

**Expect**

- `REVISION: 2`; `jenkins-0` not restarted (its age keeps growing)
- the new banner within about 40 seconds

**Why**

`helm upgrade` rewrites the JCasC ConfigMap; `config-reload` sees the change and asks Jenkins to reload its configuration as code (the button of Lab 2, Step 4).  
No restart, no lost builds.  
Changes that need a restart (plugins, the image) restart the pod instead: `helm history jenkins -n jenkins-lab` lists every revision, `helm rollback` goes back to one.

Two config files that set the same value are a conflict: JCasC refuses to reload, and `config-reload`'s log says why (`kubectl -n jenkins-lab logs jenkins-0 -c config-reload`).

---

## Step 6: Delete the controller

**Do**

    kubectl -n jenkins-lab delete pod jenkins-0
    kubectl -n jenkins-lab wait --for=condition=Ready pod/jenkins-0 --timeout=300s

The port-forward stops (`lost connection to pod`): start it again.  
Open **items-k8s**.

**Expect**

- `jenkins-0` back in under a minute
- **items-k8s** is there; its build history is empty

**Why**

The StatefulSet recreates the pod; JCasC rebuilds the configuration, the credentials and the job from `values.yaml` and the Secrets.  
What lived only in `JENKINS_HOME` (builds, logs, test results, artifacts) went with the `emptyDir`.

That is the split to aim for.  
Configuration: in Git, rebuilt at every start.  
History: on a volume that is backed up (Lab 11), or not kept at all.  
Nothing done by hand in the UI.

---

## End of Lab 10: checkpoint

- [ ] you saw a build's pod appear and disappear
- [ ] **items-k8s** came back after the pod was deleted, without its history

## Cleanup

Stop the port-forward (Ctrl-C), then:

    helm uninstall jenkins -n jenkins-lab
    kubectl delete namespace jenkins-lab
    kubectl get ns jenkins-lab                 # NotFound

The Compose platform stays for Lab 11.

**Stopping here for good?** From this folder:

    ../lab-env/cleanup.sh

It removes everything the labs created so far: containers, volumes, Lab 10's Kubernetes release, every image the labs built or pulled, the build cache, `../items-repo` and the other working copies, and `../lab-env/secrets/`.  
It ends with a check that should print nothing.  
To come back, start again from a lab's **Bootstrap**.

---

## Troubleshooting

| Symptom | Check |
|---|---|
| `jenkins-0` `Pending`, the claim `jenkins` `Pending` | Persistence is on and the cluster has no storage provisioner: `persistence.enabled: false` |
| `jenkins-0` `Init:0/1` for minutes | The init container downloads plugins: `kubectl -n jenkins-lab logs jenkins-0 -c init` |
| `Init:CrashLoopBackOff` | A plugin version does not exist, or needs a newer Jenkins: the `init` log names it |
| Login fails | The Secret `jenkins-admin` was created after the install: `kubectl -n jenkins-lab rollout restart statefulset jenkins` |
| `Couldn't find any revision` / `could not read from remote` | Gitea from the pod: `http://host.docker.internal:3301`, and the Secret `jenkins-lab-gitea` |
| The agent pod `ErrImagePull` | No network to Docker Hub from the cluster, or a typo in the image |
| The build waits: `Waiting for next available executor on ‘items-k8s-...’` | The pod does not start: `kubectl -n jenkins-lab describe pod items-k8s-...` |
| The port-forward exited | The pod it pointed at was replaced: run it again |

## Done when you can, without looking

- [ ] install Jenkins with Helm from a values file, secrets kept out of it
- [ ] describe a pod agent in a Jenkinsfile, with resources, and run a step in another container
- [ ] change the configuration with `helm upgrade`, and say when the pod restarts
- [ ] say what survives a controller pod's deletion, and what does not

## Stretch ideas

- Add a second container to the pod (`alpine/git`, say) and run a step in it with `container('git')`.
- Set `agent.containerCap: 1` in `values.yaml`, upgrade, and start two builds.  
  What does the second one wait for?
