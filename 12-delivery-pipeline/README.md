# Lab 12: A delivery pipeline

**Work from this directory:** `cd 12-delivery-pipeline`

**Goal:** put the series together into one pipeline, from a commit to production.  
Every branch is tested, built and **scanned**; `main` also pushes its image, **deploys to dev** by writing the image's tag into a **deploy repo**, and deploys to **prod** after an approval.  
Then you compare it with the same pipeline in GitHub Actions.

**Starting state:** Lab 11: the Compose platform, Gitea with the webhook, `pipeline-lib` tagged `v2`; `../items-repo` on `main`.  
**Ending state:** the same, with this lab's Jenkins; the Gitea repo `deploy` and its working copy `../deploy-repo`, which says which image runs in dev and in prod.

| File | What it is |
|---|---|
| `compose.yaml`, `controller/`, `agent/`, `casc/` | Lab 11's, with this lab's images and Jenkins home |
| `deploy/` | The deploy repo's first commit: `environments/dev/items.yaml`, `environments/prod/items.yaml` |
| `app-changes/Jenkinsfile` | Test, Build, Scan, Push, Deploy to dev, Approve prod, Deploy to prod |
| `app-changes/Dockerfile` | The app's Dockerfile, without npm in the final image |
| `app-changes/github-actions-delivery.yml` | The same pipeline as a GitHub Actions workflow: to read, not to run |

---

## Golden rule

**Build once, promote the same image.**  
Prod gets the image that was tested, scanned and run in dev: the same tag, not a rebuild.

## Prerequisites

    docker version             # Docker Desktop running
    docker compose version     # v2
    git --version
    openssl version

Ports **8085** (Jenkins), **3301** (Gitea) and **5002** (registry) must be free on your Mac.

**Logins**

Jenkins: <http://localhost:8085>, user `admin`, password `cat ../lab-env/secrets/admin_password`.  
Gitea: <http://localhost:3301>, user `jenkins-lab`, password `cat ../lab-env/secrets/gitea_password`.  
Jenkins users `dev` and `viewer`: password `cat ../lab-env/secrets/users_password`.

---

## Starting checks

    docker compose ps --format '{{.Name}}'         # jenkins, agent, gitea, registry
    git -C ../items-repo status --short --branch   # ## main...origin/main

All match: go straight to Step 1.

### Bootstrap (if anything above is missing)

Passwords or the agent key missing from `../lab-env/secrets/`:

    mkdir -p ../lab-env/secrets && cd ../lab-env/secrets
    [ -f admin_password ] || openssl rand -hex 12 > admin_password
    [ -f gitea_password ] || openssl rand -hex 12 > gitea_password
    [ -f agent_key ] || ssh-keygen -q -t ed25519 -N '' -C jenkins-lab-agent -f agent_key
    [ -f users_password ] || openssl rand -hex 12 > users_password
    cd -

Gitea not running, or not set up yet:

    docker compose -p jenkins-lab -f ../lab-env/compose.yaml up -d
    ../lab-env/gitea-init.sh

`gitea-init.sh` fails, or a `git push` below says `Authentication failed`: Gitea's data is from an earlier run, with another password.  
Run `../lab-env/cleanup.sh`, then this Bootstrap from the top.

No library in Gitea yet (`pipeline-lib`, tagged `v1` and `v2` in Lab 9):

    rm -rf ../lib-repo
    G=$(cat ../lab-env/secrets/gitea_password)
    curl -s -u jenkins-lab:$G -H 'Content-Type: application/json' -o /dev/null \
      -X POST localhost:3301/api/v1/user/repos -d '{"name":"pipeline-lib","private":true}'
    git clone http://jenkins-lab:$G@localhost:3301/jenkins-lab/pipeline-lib.git ../lib-repo
    cd ../lib-repo && git checkout -b main
    cp -R ../09-shared-libraries/lib/. .
    git add -A && git commit -m "nodeTest, buildImage, nodeAppPipeline" && git push -u origin main
    git tag v1 && git push origin v1
    cp ../09-shared-libraries/lib-changes/vars/nodeTest.groovy vars/
    git commit -am "nodeTest: say which image, print node's version" && git push
    git tag v2 && git push origin v2
    cd -

Gitea's `items` repo is empty (a fresh Gitea), so no `../items-repo` yet:

    rm -rf ../items-repo
    G=$(cat ../lab-env/secrets/gitea_password)
    git clone http://jenkins-lab:$G@localhost:3301/jenkins-lab/items.git ../items-repo
    cd ../items-repo && git checkout -b main
    cp -R ../app/. . && cp ../09-shared-libraries/app-changes/Jenkinsfile.short Jenkinsfile
    git add -A && git commit -m "the whole pipeline from the library" && git push -u origin main
    cd -

No webhook on `items` (in Gitea, **items** > **Settings** > **Webhooks** is empty):

    curl -s -u jenkins-lab:$(cat ../lab-env/secrets/gitea_password) \
      -H 'Content-Type: application/json' -o /dev/null -w '%{http_code}\n' \
      -X POST localhost:3301/api/v1/repos/jenkins-lab/items/hooks \
      -d '{"type":"gitea","active":true,"events":["push","create","delete","pull_request"],
           "config":{"url":"http://jenkins:8080/gitea-webhook/post","content_type":"json"}}'

It prints `201`.

---

## Step 1: The deploy repo

**Do**

    docker compose up -d --build --remove-orphans
    G=$(cat ../lab-env/secrets/gitea_password)
    curl -s -u jenkins-lab:$G -H 'Content-Type: application/json' \
      -X POST localhost:3301/api/v1/user/repos -d '{"name":"deploy","private":true}' -o /dev/null -w '%{http_code}\n'
    git clone http://jenkins-lab:$G@localhost:3301/jenkins-lab/deploy.git ../deploy-repo
    cd ../deploy-repo
    git checkout -b main
    cp -R ../12-delivery-pipeline/deploy/. .
    git add -A && git commit -m "dev and prod, nothing deployed yet" && git push -u origin main
    cd ../12-delivery-pipeline

**Expect**

- `201`; in Gitea, **deploy** with `environments/dev/items.yaml` and `environments/prod/items.yaml`, both `image: none`

**Why**

Jenkins does not deploy anything itself here.  
It **writes down** what should run where, as a commit; a GitOps tool such as Argo CD watches this repo and makes the cluster match (that is the gitops-lab-notes series).  
The CI side ends at a commit, so every deployment has an author, a time, a diff, and a `git revert`.

---

## Step 2: The pipeline, and a red scan

**Do**

Read `app-changes/Jenkinsfile`.  
Then push it alone:

    cp app-changes/Jenkinsfile ../items-repo/
    cd ../items-repo && git commit -am "delivery: test, build, scan, push, deploy" && git push && cd -

**Expect**

- a `main` build: Test and Build green, then **Scan** red
- in its console, a `Report Summary`, then `Node.js (node-pkg)`, `Total: 35 (HIGH: 34, CRITICAL: 1)` (the numbers change with time), every line under `usr/local/lib/node_modules/npm/...`: `tar`, `cross-spawn`, `brace-expansion`...
- `Stage "Push" skipped due to earlier failure(s)`, and the stages after it; `Finished: FAILURE`

**Why**

The scan runs **before** the push: an image that fails it never reaches the registry, so nothing can deploy it.  
Trivy runs as a container on the agent's Docker (`aquasec/trivy`, pinned); its vulnerability database is kept in the volume `jenkins-lab-trivy-cache`, so only the first scan downloads it.

`--severity HIGH,CRITICAL --exit-code 1` is the rule: high or worse fails the build.  
`--ignore-unfixed` skips what nobody can fix yet: a rule you cannot satisfy gets switched off.

The findings are not in the app: they are in **npm**, which the `node:22-alpine` base image ships.  
The app runs with `node server.js`; npm is needed to install, not to run.

---

## Step 3: Fix the image, deliver it

**Do**

Compare `app-changes/Dockerfile` with `../app/Dockerfile`.  
Then:

    cp app-changes/Dockerfile ../items-repo/
    cd ../items-repo && git commit -am "image: no npm at runtime" && git push && cd -

When the build asks `Deploy 1.0.3 to prod?`, open **Manage Jenkins** > **Nodes** (how many builds run on `agent-1`?).  
Then click **Deploy**.

    cd ../deploy-repo && git pull && git log --oneline && cat environments/*/items.yaml && cd -

**Expect**

- Scan green: a `Report Summary` with `0` on every line, then `Pushed`, then `dev: items 1.0.3`
- while it waits for the approval: `agent-1` idle, no build running
- after **Deploy**: `Approved by admin`, `prod: items 1.0.3`, `Finished: SUCCESS`
- in the deploy repo: `prod: items 1.0.3`, `dev: items 1.0.3`, and both files at `image: localhost:5002/items-app:1.0.3`

**Why**

`agent none` at the top, and an agent per stage: `Build and deliver` runs its five stages on one agent, in one workspace, then gives it back.  
`Approve prod` has no agent, so a build waiting for a person (minutes, days) holds no executor.  
Lab 7's pipeline held the agent while it waited.

`deployTo()` is a function in the Jenkinsfile: clone the deploy repo, write one line, commit, push, with the `gitea` credential only around it.  
Prod gets `1.0.3`, the same tag dev got: nothing is built again.

---

## Step 4: A vulnerable dependency, on a branch

**Do**

    cd ../items-repo
    git switch -c feature/lodash
    docker run --rm -u "$(id -u):$(id -g)" -e npm_config_cache=/tmp/.npm -v "$PWD":/app -w /app \
      node:22-alpine npm install --save-exact --no-audit --no-fund lodash@4.17.20
    rm -rf node_modules
    git commit -am "add lodash" && git push -u origin feature/lodash
    cd -

Read the scan of `feature/lodash`.  
Upgrade to the version it names as fixed:

    cd ../items-repo
    docker run --rm -u "$(id -u):$(id -g)" -e npm_config_cache=/tmp/.npm -v "$PWD":/app -w /app \
      node:22-alpine npm install --save-exact --no-audit --no-fund lodash@4.18.1
    rm -rf node_modules
    git commit -am "lodash 4.18.1: the fixed version" && git push
    cd -

**Expect**

- the first build red: `lodash (package.json)`, `CVE-2021-23337`, `HIGH`, installed `4.17.20`, fixed `4.17.21`, and a newer one fixed in `4.18.0`
- the second green; `Stage "Push" skipped due to when conditional`, the same for the deploy stages

**Why**

The branch is scanned exactly like `main`, so the problem shows up in the pull request, before anyone merges it.  
`Fixed Version` is the way out; take the newest that fixes everything listed, not the first.

(`npm install` runs in a `node:22-alpine` container, as your user: no Node needed on your machine. `rm -rf node_modules` because only `package.json` and `package-lock.json` belong in Git.)

---

## Step 5: Merge, stop at dev, roll back

**Do**

    cd ../items-repo
    git switch main && git merge --ff-only feature/lodash && git push
    git push origin --delete feature/lodash && git branch -d feature/lodash
    cd -

When the `main` build asks about prod: **Abort**.  
Then:

    cd ../deploy-repo && git pull && git log --oneline && grep image environments/*/items.yaml

Dev is on `1.0.4`.  
Roll it back:

    git revert --no-edit HEAD && git push
    grep image environments/dev/items.yaml
    cd -

**Expect**

- `dev: items 1.0.4`, then `Rejected by admin`, `Finished: ABORTED`
- dev on `1.0.4`, prod still on `1.0.3`
- after the revert: `Revert "dev: items 1.0.4"`, dev back on `1.0.3`

**Why**

Dev and prod are allowed to differ: dev runs what `main` produced, prod what someone approved.  
A rollback is a commit, like a deployment: no rebuild, no Jenkins at all, and the history says who did it and when.

The ABORTED build is not a failure: the code was fine, the decision was "not now".  
A later build can take a newer version to prod.

---

## Step 6: The same pipeline in GitHub Actions

**Do**

Read `app-changes/github-actions-delivery.yml` next to `app-changes/Jenkinsfile`.

**Expect**

You can point at the line that does each of these, in both files:

- tests on every pull request, images from `main` only
- the build number in the tag
- the scan before the push
- the credential for the deploy repo
- the approval before prod

**Why**

The ideas carry over; the machinery differs:

| | Jenkins (this series) | GitHub Actions |
|---|---|---|
| Who runs it | You: controller, agents, plugins, backups, updates | GitHub: runners on demand (or your own) |
| Where the pipeline lives | `Jenkinsfile`, plus shared libraries | `.github/workflows/*.yml`, plus reusable workflows and actions |
| Branches and PRs | Multibranch job, webhook (Lab 8) | Built in: `on: pull_request` |
| Secrets | Credentials, scopes (Lab 7) | Repository and environment secrets |
| Approval | `input` (Labs 7, 12) | Environments with required reviewers |
| Reach | Anything your network reaches: Gitea, a registry on `localhost`, a lab | What the runner can reach: the internet, unless you host runners |

Many companies run both: Jenkins for what is old, private or special, Actions (or GitLab CI) for new repos.  
The skills of this series are the same in each: pipelines as code, agents that are thrown away, secrets kept small, images built once and scanned, deployments as commits.

---

## End of Lab 12: checkpoint

- [ ] `deploy` in Gitea: dev and prod commits written by `jenkins`, one revert
- [ ] the registry has the `main` images that passed the scan, and none that failed it

## Cleanup

This is the last lab.  
From this folder:

    ../lab-env/cleanup.sh

It removes everything the series created and ends with a check that should print nothing: see **Remove everything** in the main README.

---

## Troubleshooting

| Symptom | Check |
|---|---|
| Scan: `failed to download vulnerability DB` | No network to the DB mirrors: retry; the cache volume keeps it once downloaded |
| Scan: `unable to find the specified image` | The build did not tag `$IMAGE:$TAG`, or Trivy cannot reach the Docker socket |
| Scan red on a package under `usr/local/lib/node_modules/npm` | The Dockerfile still ships npm: Step 3 |
| `deployTo`: `nothing to commit` | That tag is already deployed to that environment (a rebuild of the same build number) |
| `deployTo`: `failed to push some refs` | Someone pushed to `deploy` meanwhile: run the build again |
| No **Deploy** button | You are not `admin` (`submitter`) |
| `Rejected by admin` without clicking | The approval timed out (30 minutes) |

## Done when you can, without looking

- [ ] order test, build, scan, push and deploy, and say why scan comes before push
- [ ] fail a build on HIGH vulnerabilities, and fix the image and a dependency
- [ ] deploy by commit to a deploy repo, and roll back with `git revert`
- [ ] wait for an approval without holding an agent
- [ ] map a Jenkinsfile onto a GitHub Actions workflow, and say what each does better

## Stretch ideas

- Add `milestone()` before `Approve prod`: a newer build that reaches it aborts the older one still waiting.  
  Why does that matter for prod?
- Let Trivy write a JSON report (`--format json`, to stdout, redirected to a file in the workspace) and archive it (Lab 6).
- Point the `gitops-lab-notes` Argo CD at `deploy` and watch dev follow every green build.
