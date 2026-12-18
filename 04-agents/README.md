# Lab 4: Agents

**Work from this directory:** `cd 04-agents`

**Goal:** take the builds off the controller.  
The controller gets **0 executors** and only schedules; a separate **agent** container, reached over SSH, runs the builds.  
The pipeline asks for an agent by **label**, and now installs, lints and tests the app with Node.js.

**Starting state:** Lab 3: Jenkins, Gitea, the registry; `../items-repo` pushed to Gitea.  
**Ending state:** the same, plus `jenkins-lab-agent-1`; `items` builds on `agent-1`.

| File | What it is |
|---|---|
| `compose.yaml` | Lab 3's services plus `agent`; the SSH key pair as Docker secrets |
| `agent/Dockerfile` | `jenkins/ssh-agent` plus Node.js 22 |
| `agent/entrypoint.sh` | Hands the controller's public key to the image's SSH server |
| `controller/plugins.txt` | Lab 3's plugins plus `ssh-slaves` (SSH agents) |
| `casc/jenkins.yaml` | `numExecutors: 0`, the node `agent-1`, the credential `agent-key` |
| `app-changes/Jenkinsfile` | `agent { label 'node22' }`; Install, Lint, Test |

---

## Golden rule

**The controller never builds.**  
Code from a Jenkinsfile runs where its agent is: keep that away from the process that holds every credential.

## Prerequisites

    docker version             # Docker Desktop running
    docker compose version     # v2
    git --version
    openssl version

Ports **8085** (Jenkins), **3301** (Gitea) and **5002** (registry) must be free on your Mac.

**Logins**

Jenkins: <http://localhost:8085>, user `admin`, password `cat ../lab-env/secrets/admin_password`.  
Gitea: <http://localhost:3301>, user `jenkins-lab`, password `cat ../lab-env/secrets/gitea_password`.

---

## Starting checks

    docker compose ps --format '{{.Name}}'     # jenkins, gitea, registry
    git -C ../items-repo log --oneline -1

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

## Step 1: A key pair for the agents

**Do**

    ssh-keygen -t ed25519 -N '' -C jenkins-lab-agent -f ../lab-env/secrets/agent_key
    ls ../lab-env/secrets

**Expect**

- `admin_password  agent_key  agent_key.pub  gitea_password`

**Why**

The controller connects to the agent over SSH, like Ansible to a server.  
The private key goes to the controller only (as the credential `agent-key`, scope `SYSTEM`: Jenkins may use it, pipelines may not); the public key goes to the agent.  
Both stay in `lab-env/secrets/`, out of Git.

---

## Step 2: The agent

**Do**

Read the files in the table.  
Then:

    docker compose up -d --build --remove-orphans
    docker compose exec agent node --version

Open **Manage Jenkins** > **Nodes**.

**Expect**

- `v22.24.0`
- two nodes: **Built-In Node** with 0 executors, and **agent-1**, online, 2 executors, labels `linux node22`

**Why**

`agent-1` is defined in `casc/jenkins.yaml` like everything else: where it is (`host: agent`, the Compose service), how to log in (`agent-key`), where it works (`/home/jenkins/agent`), how many builds at once (2), and its **labels**.  
`retentionStrategy: always` keeps it connected.

`nonVerifyingKeyVerificationStrategy` skips checking the agent's SSH host key: acceptable for a container on a private Compose network that changes key at every rebuild; on real servers use `knownHostsFileKeyVerificationStrategy`.

Node.js comes into the agent image, copied from the official `node` image: the build tools belong on the agents, never on the controller.

---

## Step 3: Build on the agent

**Do**

Read `app-changes/Jenkinsfile`: what changed from Lab 3?  
Then:

    cp app-changes/Jenkinsfile ../items-repo/
    cd ../items-repo && git commit -am "build on an agent: install, lint, test" && git push && cd -

This lab's Jenkins home is new, so start the first build by hand: **items** > **Build Now**.

**Expect**

- `Running on agent-1 in /home/jenkins/agent/workspace/items`
- `v22.24.0`, `10.9.9`, `added 133 packages`
- `npm run lint`, then `✔` four times, `ℹ pass 4`, `ℹ fail 0`
- `Finished: SUCCESS`, in about 15 seconds

**Why**

`agent { label 'node22' }` asks for any agent with that label, not for a machine by name: add `agent-2` with the same label and builds spread over both.  
A label is a promise ("has Node 22"); keep labels about capabilities, not about hosts.

The test stage runs the app's tests (`node --test`, in `app/test/`): they check the health routes and the item model without a database.

---

## Step 4: A label nobody has

**Do**

Open the last build > **Replay**.  
Change `label 'node22'` to `label 'gpu'`, **Run**.  
Open **Build Queue** on the dashboard (or hover the waiting build).  
Then stop it: the build's page > the red **X**, or **Abort**.

**Expect**

- the build waits: `There are no nodes with the label ‘gpu’`
- after the abort: `ABORTED`

**Why**

A build that asks for something no agent offers waits forever: it does not fail, and does not fall back to the controller (0 executors).  
Watch the queue after a label change: a typo in a label looks like "Jenkins is slow".

---

## Step 5: What the agent cannot see

**Do**

**Replay** the last green build.  
Under `sh 'node --version && npm --version'`, add:

    sh 'ls /var/jenkins_home/secrets || echo "no controller secrets here"'

**Run**, and read the console.

**Expect**

- `ls: cannot access '/var/jenkins_home/secrets': No such file or directory`
- `no controller secrets here`, and a green build

**Why**

Lab 1, Step 5 listed `master.key` from a build.  
On the agent, the build is in another container, as another process: Jenkins' home, keys and config are not there.  
A malicious Jenkinsfile can still misuse what the agent can reach (Lab 7, credentials), but it cannot take over Jenkins.

---

## Step 6: When the agent goes away

**Do**

    docker compose stop agent

Wait a few seconds, check **Nodes**, then **items** > **Build Now**.  
Then bring it back:

    docker compose start agent

**Expect**

- `agent-1` offline (a red cross)
- the build stops at `[Pipeline] node`; the **Build Queue** says `‘agent-1’ is offline`; a few seconds after `start`, `agent-1` is online again and the build runs, green

**Why**

Builds queue instead of failing when their agents are gone, and Jenkins reconnects SSH agents by itself.  
Agents are replaceable: Lab 10 goes further, with a fresh agent pod for every build that disappears afterwards.

---

## End of Lab 4: checkpoint

- [ ] **Nodes**: Built-In Node with 0 executors, `agent-1` online
- [ ] the last `items` build says `Running on agent-1` and ran 4 tests

## Cleanup

Keep everything for Lab 5.

**Stopping here for good?** From this folder:

    ../lab-env/cleanup.sh

It removes everything the labs created so far: containers, volumes, Lab 10's Kubernetes release, every image the labs built or pulled, the build cache, `../items-repo` and the other working copies, and `../lab-env/secrets/`.  
It ends with a check that should print nothing.  
To come back, start again from a lab's **Bootstrap**.

---

## Troubleshooting

| Symptom | Check |
|---|---|
| `agent-1` offline, log: `Authentication failed` | The key pair changed after the agent started: `docker compose up -d --force-recreate agent jenkins` |
| `agent-1` offline, log: `Connection refused` | The agent container is not running: `docker compose ps agent` |
| `secret "agent_key" ... no such file` | Step 1 was skipped |
| Builds wait, `no nodes with the label` | The label in the Jenkinsfile and `labelString` in `casc/jenkins.yaml` differ |
| `npm: not found` | The build ran somewhere without Node: the agent image was not rebuilt (`--build`) |
| The node's log page: `Agent JVM has not reported exit code` | A short network blip; it reconnects by itself |

## Done when you can, without looking

- [ ] explain why the controller gets 0 executors
- [ ] define an SSH agent in JCasC, with its key from a secret
- [ ] use labels for capabilities, and read a stuck build in the queue
- [ ] say what a build on an agent can and cannot reach

## Stretch ideas

- Add `agent-2` (a second service in `compose.yaml`, a second node in `jenkins.yaml`, same label), and start two builds at once.
- Give `agent-2` only the label `linux`, and a stage with `agent { label 'linux && node22' }`.  
  Where does it run?
