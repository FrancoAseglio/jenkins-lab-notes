# Lab 3: A pipeline from Git

**Work from this directory:** `cd 03-first-pipeline`

**Goal:** move the pipeline out of Jenkins and into the app's repository.  
A local Git server (Gitea) joins the lab; the app goes into a repo there with a `Jenkinsfile`; Jenkins only knows where to find it.  
You run the pipeline, let a push start it by itself, break it on purpose, and try a change with **Replay** before you commit it.

**Starting state:** Lab 2, or nothing running.  
**Ending state:** Jenkins, Gitea and a registry in the project `jenkins-lab`; the repo `jenkins-lab/items` in Gitea, cloned at `../items-repo`; the job `items` green.

| File | What it is |
|---|---|
| `compose.yaml` | Jenkins (as in Lab 2) plus `../lab-env/compose.yaml`: Gitea on 3301, a registry on 5002 |
| `casc/jenkins.yaml` | Lab 2's settings, plus the credential `gitea` from a secret file |
| `casc/jobs.yaml` | The job `items`: its pipeline comes from `Jenkinsfile` in the Gitea repo |
| `app-changes/Jenkinsfile` | The pipeline you add to the app's repo |
| `../lab-env/gitea-init.sh` | Creates the Gitea user `jenkins-lab` and the empty repo `items` |

---

## Golden rule

**The pipeline is code, and lives with the code it builds.**  
A change to how the app is built is a commit: reviewed, versioned, and undone like any other.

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

    ls ../lab-env/secrets/admin_password        # from Lab 2, Step 1
    docker ps --filter name=jenkins-lab --format '{{.Names}}'

All match: go straight to Step 1.

### Bootstrap (if anything above is missing)

No `admin_password` (Lab 2, Step 1 makes it):

    mkdir -p ../lab-env/secrets
    openssl rand -hex 12 > ../lab-env/secrets/admin_password

Steps 1 and 2 start Gitea and make `../items-repo`.

---

## Step 1: Start Jenkins and Gitea

**Do**

    openssl rand -hex 12 > ../lab-env/secrets/gitea_password
    docker compose up -d --build --remove-orphans
    ../lab-env/gitea-init.sh

Open <http://localhost:3301> (user `jenkins-lab`, password `cat ../lab-env/secrets/gitea_password`) and <http://localhost:8085>.

**Expect**

- three containers: `jenkins-lab-jenkins-1`, `jenkins-lab-gitea-1`, `jenkins-lab-registry-1`
- `user jenkins-lab created`, `repo jenkins-lab/items created`
- in Gitea, an empty private repo `items`; in Jenkins, one job, `items` (Lab 2's `hello` is gone: this lab has its own, empty, home)

**Why**

Gitea plays the company's Git server (GitHub, GitLab, Bitbucket); the registry is for Lab 5.  
All three share the Compose network, so Jenkins reaches Gitea as `http://gitea:3000`, while your Mac uses `localhost:3301`.

Jenkins gets the Gitea password the same way as its own: a Docker secret, read by JCasC into a **credential** with the ID `gitea`.  
Jobs refer to the ID, never to the password.

---

## Step 2: The app, with its Jenkinsfile

**Do**

Read `app-changes/Jenkinsfile`.  
Then make the app's repo:

    G=$(cat ../lab-env/secrets/gitea_password)
    git clone http://jenkins-lab:$G@localhost:3301/jenkins-lab/items.git ../items-repo
    cd ../items-repo
    git checkout -b main
    cp -R ../app/. .
    cp ../03-first-pipeline/app-changes/Jenkinsfile .
    git add -A && git commit -m "the items app, with a Jenkinsfile" && git push -u origin main
    cd ../03-first-pipeline

**Expect**

- `warning: You appear to have cloned an empty repository.`
- the push succeeds; Gitea shows the app's files and `Jenkinsfile`

**Why**

`../items-repo` plays the app team's repository.  
It is its own Git repository, so this lab repo's `.gitignore` leaves it out.  
The password in the remote URL is stored in its `.git/config`: fine for a lab password on a server only your Mac reaches, never anywhere else.

---

## Step 3: The first build

**Do**

In Jenkins: **items** > **Build Now**.  
Open `#1` > **Console Output**, then **Pipeline Overview**: the build drawn as its stages.

**Expect**

- `Obtained Jenkinsfile from git http://gitea:3000/jenkins-lab/items.git`
- `Running on Jenkins in /var/jenkins_home/workspace/items`
- a timestamp on every line, the stages `Info`, `Check`, `Package`: `commit <hash> by <you>: the items app, with a Jenkinsfile`, `Build 1 of items`, `items-src.tgz` of about 21K
- `All stages passed.`, `[WS-CLEANUP] Deleting project workspace...`, `Finished: SUCCESS`

**Why**

The job (`casc/jobs.yaml`) says only: the repo, the branch, the credential, and `scriptPath('Jenkinsfile')`.  
Jenkins reads the Jenkinsfile from Git first (`lightweight`: just that file), then runs it.  
The pipeline's parts:

- `options`: `timestamps()`, and keep only the last 10 builds
- `triggers`: `pollSCM`, used in Step 4
- `stages`: each stage a box in Pipeline Overview, each `sh` a shell step
- `post`: runs after the stages, by result: `success`, `failure`, `always` (here `cleanWs()`: an empty workspace for the next build)

This is a **declarative** pipeline.  
You will also meet **scripted** pipelines (`node { stage('x') { sh '...' } }`, plain Groovy) and **freestyle** jobs (shell steps in web forms, no Jenkinsfile): both still run in many companies, and new pipelines are written declaratively.

Still `Running on Jenkins`: the build runs on the controller, the risk from Lab 1, Step 5.  
Lab 4 fixes it.

---

## Step 4: A push starts a build

**Do**

    cd ../items-repo
    echo "# items" > README.md
    git add README.md && git commit -m "a readme" && git push
    cd ../03-first-pipeline

Watch the job page for a minute.

**Expect**

- within about a minute, `#2` starts by itself; its page says `Started by an SCM change`, and **Changes** lists `a readme`

**Why**

`pollSCM('* * * * *')` asks Jenkins to check the repo every minute, and to build when there is a new commit.  
The trigger is in the Jenkinsfile, so it is registered only after the first build has read it (that is why Step 3 started by hand).  
Polling is simple and wasteful: every job asks every minute, and a change waits up to a minute.  
Lab 8 replaces it with a webhook: Gitea tells Jenkins.

---

## Step 5: A red build

**Do**

    cd ../items-repo
    git rm package-lock.json && git commit -m "oops: lock file removed" && git push
    cd ../03-first-pipeline

Wait for `#3`, open its console and its **Pipeline Overview**.  
Then put it back:

    cd ../items-repo && git revert --no-edit HEAD && git push && cd -

**Expect**

- `#3` red: `+ test -f package-lock.json`, then `A stage failed: read the log above the first red stage.`, `ERROR: script returned exit code 1`, `Finished: FAILURE`
- in **Pipeline Overview**, `Check` red and `Package` skipped
- `#4` green again

**Why**

A step that exits non-zero fails its stage, the stages after it are skipped, and the `post { failure }` block runs.  
Read a red build from the **first** error up: later errors are usually its consequences.  
The fix is a commit like any other: a revert, here.

---

## Step 6: Try a change without committing it

**Do**

Open `#4` > **Replay**.  
In the script, under the `echo "Build ..."` line, add:

    echo 'replayed, not committed'

**Run**, then read the console of `#5`.  
Back in `../items-repo`: `git log --oneline -1`.

**Expect**

- `#5`: `Replayed #4`, and `replayed, not committed` in the `Info` stage
- `git log`: still `Revert "oops: lock file removed"`; nothing changed in Git

**Why**

Replay runs a build with an edited copy of its Jenkinsfile: the fastest way to try a fix in the real environment.  
The edit is not saved anywhere, and the next build uses Git's version again: copy what works into a commit.

---

## End of Lab 3: checkpoint

- [ ] `items` is green, and its last build came from a push, not a click
- [ ] You can open the Jenkinsfile in Gitea, at the commit a build used

## Cleanup

Keep everything for Lab 4.

**Stopping here for good?** From this folder:

    ../lab-env/cleanup.sh

It removes everything the labs created so far: containers, volumes, Lab 10's Kubernetes release, every image the labs built or pulled, the build cache, `../items-repo` and the other working copies, and `../lab-env/secrets/`.  
It ends with a check that should print nothing.  
To come back, start again from a lab's **Bootstrap**.

---

## Troubleshooting

| Symptom | Check |
|---|---|
| `bind source path does not exist: .../secrets/gitea_password`, yet `ls ../lab-env/secrets` shows it | Docker Desktop's view of the folder is out of date. Make it read the folder, then start again: `docker run --rm -v "$PWD/../lab-env/secrets:/s:ro" --entrypoint ls registry:3.1.4 /s`, then `docker compose up -d`. Still failing: restart Docker Desktop |
| `items` not in the job list | The job comes from `casc/jobs.yaml`; a JCasC error is in `docker compose logs jenkins` |
| `Couldn't find any revision to build` | Nothing pushed to `main` yet: Step 2 |
| `remote: authentication failed` in the build | The credential `gitea` does not match Gitea: was `gitea_password` changed after `gitea-init.sh`? |
| Pushing to Gitea asks for a password | The clone URL had no password: `git remote -v` |
| No build after a push | The first build has not run yet (Step 3), or less than a minute passed |
| No build after a push, right after a Jenkins restart | At startup JCasC re-creates the job from `jobs.yaml`, without the Jenkinsfile's `triggers`: **Build Now** once and polling is back (Lab 8 replaces polling with webhooks) |
| `tar: .: file changed as we read it` | An archive written into the folder it reads: the pipeline uses `git archive` for that reason |

## Done when you can, without looking

- [ ] explain what the job knows and what the Jenkinsfile knows
- [ ] write a declarative pipeline with stages, `options` and `post`
- [ ] read a red build, starting from the right line
- [ ] use Replay, and say what it does not change
- [ ] explain why polling is replaced by webhooks

## Stretch ideas

- Add a `stage('Slow')` with `sh 'sleep 120'` and an `options { timeout(time: 30, unit: 'SECONDS') }` on that stage.  
  What is the build's result?
- Write the same pipeline as a scripted one (`node { ... }`) with Replay.  
  What did you have to do by hand that `post` did for you?
