# 🏗️ Jenkins Lab Notes

Hands-on Jenkins labs that run **entirely on your laptop**: no cloud account, no GitHub access needed by Jenkins.     
You start from the setup wizard and a Jenkins configured by clicking, then make it reproducible:    
plugins pinned in an image, every setting and job in **configuration as code**, secrets in files outside Git. 

From there you build the same Node.js + MongoDB app used in my other lab notes with **pipelines as code**:      
agents over SSH and in Kubernetes pods, Docker images, test reports, credentials, **multibranch** builds started by webhooks, a 
**shared library**, permissions and backups, and a delivery pipeline that scans its images and deploys by commit.

Everything runs in Docker Compose next to a local Git server (Gitea) and a local image registry,     
so every lab shows real output and you can break anything without consequences.

Notes from my own learning path. Not perfect, but hopefully useful. Issues and PRs welcome!

## The labs

| # | Lab | What you learn |
|---|-----|----------------|
| 1 | [`01-local-jenkins`](01-local-jenkins/) | Jenkins in a container, the setup wizard, `JENKINS_HOME`, a first pipeline, why a build on the controller is a risk |
| 2 | [`02-jenkins-as-code`](02-jenkins-as-code/) | Plugins pinned in an image, JCasC, a job from Job DSL, secrets as files, a disposable home |
| 3 | [`03-first-pipeline`](03-first-pipeline/) | The app's repo in Gitea, a Jenkinsfile from SCM, stages and `post`, polling, a red build, Replay |
| 4 | [`04-agents`](04-agents/) | An SSH agent defined in JCasC, a controller with 0 executors, labels, what a build on an agent can reach |
| 5 | [`05-docker-builds`](05-docker-builds/) | Tests in a container, images tagged by build number and pushed, why the Docker socket is root on the host |
| 6 | [`06-tests-artifacts`](06-tests-artifacts/) | Parallel stages, JUnit reports, artifacts and fingerprints, stash, `timeout` and `retry` |
| 7 | [`07-params-credentials`](07-params-credentials/) | Parameters, approvals with `input`, `withCredentials`, where masking fails, credential scope, parameters as input |
| 8 | [`08-multibranch-webhooks`](08-multibranch-webhooks/) | A multibranch job, a Gitea webhook, a job per branch and pull request, commit statuses, `when { branch }` |
| 9 | [`09-shared-libraries`](09-shared-libraries/) | Steps in `vars/`, a library pinned to a tag, a whole pipeline as a step, why library code is trusted |
| 10 | [`10-jenkins-on-kubernetes`](10-jenkins-on-kubernetes/) | The Helm chart, JCasC in values, a pod per build, `helm upgrade` with a live reload, what a pod restart keeps |
| 11 | [`11-security-maintenance`](11-security-maintenance/) | A permission matrix, the sandbox and script approval, backing up and restoring `JENKINS_HOME`, updates |
| 12 | [`12-delivery-pipeline`](12-delivery-pipeline/) | Test, build, scan with Trivy, push, deploy by commit to dev and, after approval, prod; a GitHub Actions comparison |

Suggested order: follow the numbers. Each lab builds on the one before:
the app's repo in Gitea (from Lab 3) and the platform stay, and each lab
starts its own Jenkins. Each README lists its **starting state**, and a
**Bootstrap** section that rebuilds it if you start there.

Test yourself afterwards with the [interactive quiz](quiz/): run `make quiz`, or open
`quiz/index.html` in a browser.

## The lab platform

```text
                          your Mac
  ┌──────────────────────────────────────────────────────────────────┐
  │  browser / curl         git push              docker push / curl │
  │  localhost:8085         localhost:3301        localhost:5002     │
  └──────┬───────────────────────┬──────────────────────────┬────────┘
         │                       │                          │
  ┌──────▼────────────┐   ┌──────▼─────────────┐   ┌────────▼────────┐
  │ jenkins           │   │ gitea              │   │ registry        │
  │ controller, JCasC │◄──┤ jenkins-lab/items  │   │ items-app:1.0.N │
  │ 0 executors       ├──►│ .../pipeline-lib   │   └────────▲────────┘
  └──────┬────────────┘   │ .../deploy         │            │ push
         │ SSH            └────────────────────┘            │
  ┌──────▼────────────┐   Gitea's webhook → jenkins:8080    │
  │ agent             │                                     │
  │ Node 22, Docker   ├─────────────────────────────────────┘
  │ CLI, host socket  │       Compose project "jenkins-lab"
  └───────────────────┘
```

Inside the Compose network the services reach each other by name: Jenkins clones from `http://gitea:3000`,      
Gitea's webhook calls `http://jenkins:8080`, the controller reaches the agent at `agent:22`.    
From your Mac they are on `localhost`, bound to `127.0.0.1` only.

Lab 10 moves Jenkins to Docker Desktop's Kubernetes with Helm;     
its pods reach Gitea and the registry through `host.docker.internal`.

The shared pieces live in [`lab-env/`](lab-env/):

| File | What it is |
|---|---|
| `compose.yaml` | Gitea and the registry, included by every lab's `compose.yaml` from Lab 3 on |
| `gitea-init.sh` | Creates the Gitea user `jenkins-lab` and the repo `items`; safe to run again |
| `cleanup.sh` | Removes everything the labs created, after any lab: see **Remove everything** |
| `secrets/` | Passwords and the agents' SSH key pair, made by the labs; gitignored |

## The repositories

These labs play several teams, each with its own Git repository:

- **This repository** holds the labs: each lab's Jenkins (`compose.yaml`,
  `controller/`, `agent/`, `casc/`) and the files it changes elsewhere
  (`app-changes/`, `lib/`, `deploy/`).
- **`items-repo/`** is the app team's repo (`jenkins-lab/items` in Gitea),
  created in Lab 3 from [`app/`](app/). Its `Jenkinsfile` changes in most
  labs: copy it from the lab's `app-changes/`, commit, push.
- **`lib-repo/`** is the shared library (`jenkins-lab/pipeline-lib`),
  from Lab 9.
- **`deploy-repo/`** says what runs in dev and prod (`jenkins-lab/deploy`),
  from Lab 12. Jenkins commits to it: `git pull` before you change it.

All three are their own Git repositories, gitignored here.

## Ports

| Port | Service | From lab |
|---|---|---|
| 8085 | Jenkins | 1 |
| 3301 | Gitea (`jenkins-lab` / password in `lab-env/secrets/gitea_password`) | 3 |
| 5002 | The image registry | 3 |
| 8086 | Port-forward to Jenkins on Kubernetes | 10 |

The ports avoid the usual 8080, 3000 and 5000, so the labs can run next to
a Jenkins you already have, or my other lab repos.

## Shortcuts

The [`Makefile`](Makefile) runs the scripts for you. From the root of the repository:

| Command | What it does |
|---|---|
| `make gitea` | Create the Gitea user and the repo items (Gitea must be running) |
| `make cleanup` | Remove everything the labs created, and Docker's build cache |
| `make quiz` | Open the interactive quiz in your browser |

`make` alone lists them. Inside a lab folder, add `-C ..`: `make -C .. gitea`.

## Prerequisites

- [Docker Desktop](https://docs.docker.com/desktop/) (or Docker Engine
  with Compose v2). Give it at least **4 GB of memory**: a controller,
  an agent and Gitea use about 1.2 GB, plus the builds
- Lab 10: Docker Desktop's **Kubernetes** turned on, `kubectl`, and
  [Helm](https://helm.sh/docs/intro/install/) 3.17 or 4
- `git`, `curl`, [`jq`](https://jqlang.org/), `openssl`, `ssh-keygen`, `make` (on a Mac: `xcode-select --install`)

On a Mac:

```bash
brew install kubectl helm jq
```

Quick check:

```bash
docker compose version
kubectl version --client           # lab 10
helm version --short               # lab 10
```

Every component is pinned (Jenkins 2.580.3 LTS and its plugins in each
lab's `plugins.txt`, jenkins/ssh-agent 9.10.0, the Jenkins chart 5.15.12,
Gitea 1.27.3, registry 3.1.4, Trivy 0.77.0, Node 22), so the labs show real output.

## Before you start

- **Run each lab from its own directory.** Paths like `../items-repo` and
  `../lab-env` assume it.
- **Never put a secret in a YAML file or a Jenkinsfile.** Passwords and
  keys go in `lab-env/secrets/` (gitignored) and reach Jenkins as Docker
  secrets: Lab 2 shows how.
- **Passwords are lab passwords**, random, made by the labs.
- **One Jenkins at a time.** Every lab uses the Compose project
  `jenkins-lab` and port 8085; starting a lab replaces the previous lab's
  Jenkins, while Gitea, the registry and their data stay.
- **Stop between sessions** with `docker compose -p jenkins-lab stop`, and
  `start` it again later. Each lab's Jenkins keeps its own home volume.

## Repository structure

```text
.
├── 01-local-jenkins/           # compose.yaml: the plain image, the wizard
├── 02-jenkins-as-code/         # controller/ (Dockerfile, plugins.txt), casc/
├── 03-first-pipeline/          # + Gitea and the registry, the job items, app-changes/
├── 04-agents/                  # + agent/ (SSH agent with Node 22)
├── 05-docker-builds/           # + the Docker CLI and socket on the agent
├── 06-tests-artifacts/
├── 07-params-credentials/
├── 08-multibranch-webhooks/    # the Gitea plugin, a multibranch job
├── 09-shared-libraries/        # lib/ (the library), lib-changes/
├── 10-jenkins-on-kubernetes/   # values.yaml for the Helm chart
├── 11-security-maintenance/    # matrix-auth, users
├── 12-delivery-pipeline/       # deploy/ (the deploy repo), a GitHub Actions workflow
├── app/                        # the Node.js + MongoDB app, with /version and tests
├── lab-env/                    # compose.yaml (Gitea, registry), gitea-init.sh, cleanup.sh, secrets/
├── quiz/                       # interactive quiz on all twelve labs
├── Makefile                    # shortcuts: `make` lists them
├── LICENSE
└── README.md
```

The app in `app/` is the one from the Docker lab notes,     
plus a `GET /version` endpoint that returns the `APP_VERSION` the image was built with,     
a `lint` script, and tests (`node --test`) that need no database and write a JUnit report.

## Remove everything

Each lab's **Cleanup** keeps what the next lab needs.     
When you stop, after any lab, one script removes everything the labs created and checks that nothing is left:

```bash
make cleanup
```

It removes, in order, whatever of this exists:

- the Compose project `jenkins-lab` with its volumes (every lab's Jenkins
  home, Gitea's repos, the registry's images), and the two volumes made
  outside Compose (`jenkins-lab_jenkins-home-11`, `jenkins-lab-trivy-cache`)
- Lab 10's Helm release and namespace `jenkins-lab`, the Helm repo
  `jenkins`, and a port-forward left running
- every image the labs built or pulled: `jenkins-lab/*`,
  `localhost:5002/items-app`, `jenkins/jenkins`, `jenkins/ssh-agent`,
  `node`, `docker`, `aquasec/trivy`, `gitea/gitea`, `registry`, and the
  ones Docker Desktop's Kubernetes pulled for Lab 10
  (`jenkins/inbound-agent`, `kiwigrid/k8s-sidecar`), removed by image ID
  because Kubernetes lists them as `name@digest`
- the build cache (`docker builder prune -af`)
- `items-repo/`, `lib-repo/`, `deploy-repo/`, `backups/` and
  `lab-env/secrets/`

Its last lines print the containers, volumes and images it looked for that are still there:     
all three must be empty. Running it twice is harmless.

Notes:

- `node:22-alpine`, `registry:3.1.4` and `gitea/gitea:1.27.3` are also
  used by my other lab repos; the script removes them, and the next lab
  that needs them pulls them again.
- `docker builder prune -af` clears the build cache of the whole machine,
  not only these labs'.
- What stays is Docker Desktop's own Kubernetes (`kindest/node`,
  `docker/desktop-*` and their volume): turning Kubernetes off in Docker
  Desktop's settings removes it.

## License

[MIT](LICENSE)
