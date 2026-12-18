# Lab 5: Docker builds

**Work from this directory:** `cd 05-docker-builds`

**Goal:** the pipeline's real output is an **image**, not a green tick.  
The tests run inside a `node:22-alpine` container (the tools come with the image, not with the agent), then the agent builds the app's image, tags it with the build number and pushes it to the lab registry.

**Starting state:** Lab 4: Jenkins, Gitea, the registry, `agent-1`; `../items-repo` pushed to Gitea.  
**Ending state:** the same, with a Docker CLI on the agent; `localhost:5002/items-app:1.0.<build>` in the registry.

| File | What it is |
|---|---|
| `compose.yaml` | Lab 4's services; the agent mounts the host's Docker socket |
| `agent/Dockerfile` | Lab 4's agent plus the Docker CLI and buildx |
| `agent/entrypoint.sh` | Lab 4's, plus: puts `jenkins` in the group that owns the socket |
| `controller/plugins.txt` | Lab 4's plugins plus `docker-workflow` (`agent { docker { ... } }`) |
| `casc/jenkins.yaml` | Lab 4's, with the label `docker` on `agent-1` |
| `app-changes/Jenkinsfile` | Test in a container, build the image, push it |

---

## Golden rule

**Build once, tag once, never retag.**  
One build makes one image with one version; everything after it (scan, deploy) uses that version.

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

    docker compose ps --format '{{.Name}}'     # jenkins, agent, gitea, registry
    curl -s localhost:5002/v2/_catalog         # {"repositories":[]}

All match: go straight to Step 1.

### Bootstrap (if anything above is missing)

Passwords or the agent key missing from `../lab-env/secrets/`:

    mkdir -p ../lab-env/secrets && cd ../lab-env/secrets
    [ -f admin_password ] || openssl rand -hex 12 > admin_password
    [ -f gitea_password ] || openssl rand -hex 12 > gitea_password
    [ -f agent_key ] || ssh-keygen -q -t ed25519 -N '' -C jenkins-lab-agent -f agent_key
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

## Step 1: An agent that can build images

**Do**

Read the files in the table.  
Then:

    docker compose up -d --build --remove-orphans
    docker compose exec -u jenkins agent docker version --format '{{.Client.Version}} / {{.Server.Version}}'

**Expect**

- the agent and the controller are recreated (new images `:5`)
- `29.10.2 / ` followed by your Docker Desktop's engine version
- **Nodes**: `agent-1` online, labels `linux node22 docker`

**Why**

The agent has the Docker **CLI** only.  
The daemon that builds is the host's, reached through `/var/run/docker.sock`, mounted into the agent.  
The user `jenkins` must be allowed to use that socket: Lab 4's entrypoint now adds it to the socket's group before starting SSH.  
(`group_add` in Compose is not enough: it applies to the container's first process, and builds arrive through new SSH sessions, which read `/etc/group`.)

---

## Step 2: Test in a container

**Do**

Read the `Test` stage in `app-changes/Jenkinsfile`.

**Expect**

- `agent { docker { image 'node:22-alpine'; reuseNode true } }`
- `npm_config_cache` set to a folder in the workspace

**Why**

`agent { docker { ... } }` (the `docker-workflow` plugin) runs the stage's steps inside a fresh container of that image, on the agent, with the workspace mounted.  
The agent needs only Docker; the Node version is in the Jenkinsfile, next to the code that needs it, and another project can ask for Node 24 without anyone changing the agents.

`reuseNode true` keeps the stage on the same agent and workspace as the rest of the pipeline.  
The container runs as the agent's user, which has no home in the image: hence npm's cache in the workspace.

---

## Step 3: Build and push

**Do**

    cp app-changes/Jenkinsfile ../items-repo/
    cd ../items-repo && git commit -am "test in a container, build and push the image" && git push && cd -

**items** > **Build Now** (new Jenkins home: the first build by hand).  
Then:

    curl -s localhost:5002/v2/items-app/tags/list
    docker run --rm --entrypoint printenv localhost:5002/items-app:1.0.1 APP_VERSION

(Use your build's number, if it is not 1.)

**Expect**

- in the console: `docker run -t -d ... --volumes-from ... node:22-alpine`, `v22.24.0`, `ℹ pass 4`, then `docker build`, `docker push`, `Pushed localhost:5002/items-app:1.0.1`; `Finished: SUCCESS`, in about 20 seconds
- `{"name":"items-app","tags":["1.0.1"]}`
- `1.0.1`

**Why**

`TAG = "1.0.${env.BUILD_NUMBER}"`: build numbers only grow, so a version is never made twice.  
A failed build uses up its number too: after a red build 1, the first image is `1.0.2`, and there is no `1.0.1`.  
That is fine: versions must be unique, not consecutive.

`--build-arg APP_VERSION=$TAG` bakes the version into the image; the app reports it at `/version`.  
(The app also needs MongoDB to start, so here the check reads the variable instead of running the server.)

`--volumes-from` in the log is how the test container gets the workspace: it borrows the agent's volumes (`/home/jenkins/agent`).

---

## Step 4: A second build, a second version

**Do**

    cd ../items-repo && echo "Built by Jenkins." >> README.md && git add README.md && git commit -m "readme" && git push && cd -

Wait for the poll (up to a minute), then:

    curl -s localhost:5002/v2/items-app/tags/list

**Expect**

- `Started by an SCM change`, green
- two tags, e.g. `["1.0.1","1.0.2"]`

**Why**

Each commit that passes the tests becomes its own image.  
Rolling back is choosing an older tag, never rebuilding an old commit and hoping for the same result.  
(`latest` is not pushed at all: it says nothing about what is inside.)

---

## Step 5: The socket is root on the host

**Do**

**Replay** the last green build.  
Under `sh 'docker push $IMAGE:$TAG'`, add:

    sh 'docker ps --format "{{.Names}}"'
    sh 'docker exec jenkins-lab-jenkins-1 ls /var/jenkins_home/secrets'

**Run**, and read the console.  
Then replay once more without the two lines, or simply let the next commit build.

**Expect**

- every container on your machine, Jenkins and Gitea included
- `master.key`, `hudson.util.Secret` and the rest of the controller's keys

**Why**

Lab 4 kept the controller's secrets away from the agent.  
The Docker socket gives that back: whoever can talk to the daemon can start any container, mount any folder, `exec` into any other container.  
A Jenkinsfile on a socket-mounted agent can read the controller's keys.

Ways out, from simplest to strongest: agents that build images only for trusted branches; rootless Docker or a remote BuildKit on a separate machine; daemonless builders (Kaniko, Buildah) in throwaway pods (Lab 10).

---

## End of Lab 5: checkpoint

- [ ] `curl -s localhost:5002/v2/items-app/tags/list` shows one tag per green build
- [ ] the test stage ran in `node:22-alpine`

## Cleanup

Keep everything for Lab 6.

**Stopping here for good?** From this folder:

    ../lab-env/cleanup.sh

It removes everything the labs created so far: containers, volumes, Lab 10's Kubernetes release, every image the labs built or pulled, the build cache, `../items-repo` and the other working copies, and `../lab-env/secrets/`.  
It ends with a check that should print nothing.  
To come back, start again from a lab's **Bootstrap**.

---

## Troubleshooting

| Symptom | Check |
|---|---|
| `permission denied while trying to connect to the docker API` | The agent started before the entrypoint change: `docker compose up -d --build --force-recreate agent` |
| `docker: not found` | The agent image was not rebuilt (`--build`) |
| `Cannot connect to the Docker daemon` | The socket is not mounted, or Docker Desktop is stopped |
| `npm ERR! EACCES ... /.npm` | `npm_config_cache` is missing from the `Test` stage |
| `push ... connection refused` | The registry is not running: `docker compose ps registry` |
| Builds wait, `no nodes with the label ‘docker’` | `labelString` in `casc/jenkins.yaml` lacks `docker`, or Jenkins still runs Lab 4's config |
| No build after a push, right after a Jenkins restart | JCasC re-created the job without the Jenkinsfile's `triggers` (Lab 3): **Build Now** once |

## Done when you can, without looking

- [ ] run a stage inside a container image, and say what `reuseNode` does
- [ ] tag images from the build number, and say why never `latest`
- [ ] explain why a mounted Docker socket is root on the host
- [ ] name two ways to build images without it

## Stretch ideas

- Add a stage that runs the new image with `--entrypoint printenv` and fails if `APP_VERSION` is not `$TAG`.
- Also tag the image with the commit (`GIT_COMMIT`, first 7 characters): two tags, one image.  
  Which one would you deploy?
