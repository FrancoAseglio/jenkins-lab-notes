# Lab 9: Shared libraries

**Work from this directory:** `cd 09-shared-libraries`

**Goal:** stop copying pipeline code from repo to repo.  
The steps the pipeline repeats (test a Node app, build and push an image) move into a **shared library**: a Git repo of Groovy files that Jenkinsfiles load with `@Library`.  
The library is versioned with Git tags, like the app; in the end the app's whole Jenkinsfile is three lines.

**Starting state:** Lab 8: Jenkins, Gitea with the webhook, the registry, `agent-1`; `../items-repo` on `main`.  
**Ending state:** the same, with this lab's Jenkins; the Gitea repo `pipeline-lib` (tags `v1`, `v2`), its working copy `../lib-repo`; the app's Jenkinsfile calls `nodeAppPipeline`.

| File | What it is |
|---|---|
| `compose.yaml`, `controller/`, `agent/`, `casc/jobs.yaml` | Lab 8's, with this lab's images and Jenkins home |
| `casc/jenkins.yaml` | Lab 8's, plus the library `lab` (`globalLibraries`) |
| `lib/` | The library: `vars/nodeTest.groovy`, `vars/buildImage.groovy`, `vars/nodeAppPipeline.groovy` |
| `lib-changes/vars/` | Changes to the library, for Steps 4 and 6 |
| `app-changes/Jenkinsfile` | Lab 8's pipeline, its steps from the library |
| `app-changes/Jenkinsfile.short` | The whole pipeline from the library |

---

## Golden rule

**Pin the library to a tag.**  
A library is code every pipeline runs: a change to its `main` must not reach every build at once.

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

    docker compose ps --format '{{.Name}}'         # jenkins, agent, gitea, registry
    git -C ../items-repo status --short --branch   # ## main...origin/main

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

No webhook on `items` (in Gitea, **items** > **Settings** > **Webhooks** is empty):

    curl -s -u jenkins-lab:$(cat ../lab-env/secrets/gitea_password) \
      -H 'Content-Type: application/json' -o /dev/null -w '%{http_code}\n' \
      -X POST localhost:3301/api/v1/repos/jenkins-lab/items/hooks \
      -d '{"type":"gitea","active":true,"events":["push","create","delete","pull_request"],
           "config":{"url":"http://jenkins:8080/gitea-webhook/post","content_type":"json"}}'

It prints `201`.

---

## Step 1: The library's repo

**Do**

Read the three files in `lib/vars/`.  
Then:

    G=$(cat ../lab-env/secrets/gitea_password)
    curl -s -u jenkins-lab:$G -H 'Content-Type: application/json' \
      -X POST localhost:3301/api/v1/user/repos -d '{"name":"pipeline-lib","private":true}' -o /dev/null -w '%{http_code}\n'
    git clone http://jenkins-lab:$G@localhost:3301/jenkins-lab/pipeline-lib.git ../lib-repo
    cd ../lib-repo
    git checkout -b main
    cp -R ../09-shared-libraries/lib/. .
    git add -A && git commit -m "nodeTest, buildImage, nodeAppPipeline" && git push -u origin main
    git tag v1 && git push origin v1
    cd ../09-shared-libraries

**Expect**

- `201`, then `warning: You appear to have cloned an empty repository.`
- in Gitea, **pipeline-lib** with `vars/` and the tag `v1`

**Why**

Each file in `vars/` becomes a **step** named after it: `vars/nodeTest.groovy` is `nodeTest()`, called like `sh` or `junit`.  
Its `call` method is what runs.  
A library can also have `src/` (Groovy classes) and `resources/` (files read with `libraryResource`); `vars/` is enough for most teams.

---

## Step 2: Jenkins knows the library

**Do**

Read `globalLibraries` in `casc/jenkins.yaml`.  
Then:

    docker compose up -d --build --remove-orphans

Open **Manage Jenkins** > **System**, and find **Global Trusted Pipeline Libraries**.

**Expect**

- a library `lab`, default version `v1`, **Allow default version to be overridden** ticked, its Git remote `http://gitea:3000/jenkins-lab/pipeline-lib.git`
- **items** > **main** builds once by itself (the scan at creation), with Lab 8's Jenkinsfile

**Why**

The library is defined once, for every job: by name (`lab`), where it lives, and which version `@Library('lab')` gets when it names none (`defaultVersion`).  
`allowVersionOverride` lets a Jenkinsfile ask for another one: `@Library('lab@v2')`.

`implicit: false`: an implicit library is loaded into every pipeline without asking.  
Convenient, and a surprise for anyone reading a Jenkinsfile that calls steps from nowhere.

---

## Step 3: Steps from the library

**Do**

Compare `app-changes/Jenkinsfile` with `../08-multibranch-webhooks/app-changes/Jenkinsfile`.  
Then:

    cp app-changes/Jenkinsfile ../items-repo/
    cd ../items-repo && git commit -am "steps from the shared library" && git push && cd -

**Expect**

- a `main` build within seconds (the webhook), green
- at the top of the console: `Loading library lab@v1`, `Attempting to resolve v1 from remote references...`
- then the same as before: `ℹ pass 4`, `Recording test results`, `docker push localhost:5002/items-app:1.0.2`

**Why**

`@Library('lab') _` loads the library before the pipeline runs (the `_` is there because an annotation needs something to sit on).  
The Jenkinsfile now says **what** happens (test, image), and the library says **how**: `nodeTest()` is the install, lint, test and `junit` of Lab 6, written once.

The library checks out from Git at every build: the commit it used is in the build's **Changes**, next to the app's.

---

## Step 4: Change the library, safely

**Do**

Read `lib-changes/vars/nodeTest.groovy`: it prints the image and Node's version.  
Put it on the library's `main`, **without** a tag:

    cd ../lib-repo
    cp ../09-shared-libraries/lib-changes/vars/nodeTest.groovy vars/
    git commit -am "nodeTest: say which image, print node's version" && git push
    cd -

Now try it from a branch of the app:

    cd ../items-repo
    git switch -c try/lib-main
    sed -i.bak "s/@Library('lab') _/@Library('lab@main') _/" Jenkinsfile && rm Jenkinsfile.bak
    git commit -am "try the library's main" && git push -u origin try/lib-main
    cd -

Then **items** > **main** > **Build Now**.

**Expect**

- the library's push starts no build
- `try/lib-main`: `Loading library lab@main`, `nodeTest: node:22-alpine`, `+ node --version`, `v22.24.0`
- `main`: `Loading library lab@v1`, and no `nodeTest:` line

**Why**

`main` stays on `v1` until someone changes its Jenkinsfile: a library change reaches nobody by accident.  
Trying a change is a branch of an app asking for `@Library('lab@main')`.  
When it works, the library gets a new tag, and each app moves to it when it chooses.

---

## Step 5: The whole pipeline in the library

**Do**

Read `lib/vars/nodeAppPipeline.groovy` and `app-changes/Jenkinsfile.short`.  
Tag the library, and replace the app's Jenkinsfile:

    cd ../lib-repo && git tag v2 && git push origin v2 && cd -
    cd ../items-repo
    git switch main && git push origin --delete try/lib-main && git branch -D try/lib-main
    cp ../09-shared-libraries/app-changes/Jenkinsfile.short Jenkinsfile
    git commit -am "the whole pipeline from the library" && git push
    cd -

**Expect**

- `Loading library lab@v2`, `nodeTest: node:22-alpine`, `docker push localhost:5002/items-app:1.0.4`, `Done: localhost:5002/items-app:1.0.4`
- **items** still lists `try/lib-main` until **Scan Repository Now**

**Why**

`nodeAppPipeline` holds a whole declarative `pipeline { }`.  
Twenty Node apps with the same Jenkinsfile of three lines get the same stages, the same timeouts, the same rules about `main`, and a fix in one place.  
The price: the pipeline is no longer readable from the app's repo, and every app has to fit the template.  
Keep the parameters few and the template dull.

---

## Step 6: Library code is trusted

**Do**

**items** > **main** > the last build > **Replay**.  
Replace the whole script with:

    echo "Running inside Jenkins ${jenkins.model.Jenkins.VERSION}, ${jenkins.model.Jenkins.get().numExecutors} executors"

**Run**.  
Then read `lib-changes/vars/peek.groovy`, and put it on the library's `main`:

    cd ../lib-repo
    cp ../09-shared-libraries/lib-changes/vars/peek.groovy vars/
    git add vars/peek.groovy && git commit -m "peek" && git push
    cd -

**Replay** again, with this script:

    @Library('lab@main') _
    peek()

Then take `peek` out of the library:

    cd ../lib-repo && git rm vars/peek.groovy && git commit -m "remove peek" && git push && cd -

**Expect**

- the first: `Scripts not permitted to use staticMethod jenkins.model.Jenkins get`, `FAILURE`
- the second: `Running inside Jenkins 2.580.3`, `agent-key: -----BEGIN OPENSSH PRIVATE KEY-----`, `SUCCESS`

**Why**

A Jenkinsfile runs in the **sandbox**: Groovy limited to safe calls, so that whoever writes a Jenkinsfile cannot reach into Jenkins itself.  
A **global** library is **trusted**: its code runs outside the sandbox, with all of Jenkins at hand.  
`peek()` read `agent-key`, the SYSTEM credential that Lab 7, Step 5 could not touch.

So whoever can push to the library's repo is an administrator of Jenkins.  
Protect it like one: few writers, reviews, protected tags.  
(The rejected call is also waiting in **Manage Jenkins** > **In-process Script Approval**: leave it, Lab 11 is about that page.)

---

## End of Lab 9: checkpoint

- [ ] the app's Jenkinsfile is three lines, and `main` builds green with `lab@v2`
- [ ] `pipeline-lib` has the tags `v1` and `v2`, and no `peek.groovy` on `main`

## Cleanup

Keep everything for Lab 10.

**Stopping here for good?** From this folder:

    ../lab-env/cleanup.sh

It removes everything the labs created so far: containers, volumes, Lab 10's Kubernetes release, every image the labs built or pulled, the build cache, `../items-repo` and the other working copies, and `../lab-env/secrets/`.  
It ends with a check that should print nothing.  
To come back, start again from a lab's **Bootstrap**.

---

## Troubleshooting

| Symptom | Check |
|---|---|
| `No such library resource` or `Library lab not found` | `globalLibraries` in `casc/jenkins.yaml`; is Jenkins running this lab's config? |
| `Could not resolve v1` | The tag was not pushed: `git push origin v1` |
| `No such DSL method 'nodeTest'` | `@Library('lab') _` is missing, or the file is not in `vars/` |
| `Version override not permitted` | `allowVersionOverride: false` |
| A library change does nothing | The app is pinned to a tag: that is the point (Step 4) |
| `peek()` fails with `unable to resolve class` | The library was loaded from a tag without `peek.groovy`: use `lab@main` |

## Done when you can, without looking

- [ ] write a step in `vars/` and call it from a Jenkinsfile
- [ ] define a library in JCasC, with a default version
- [ ] pin a library to a tag, and try a change from a branch
- [ ] say what "trusted" means for a global library, and who must not push to it

## Stretch ideas

- Add a `vars/nodeTest.txt`: its text is the step's help, shown on the job's **Pipeline Syntax** > **Global Variables Reference** page.
- Give `nodeAppPipeline` a `nodeImage` parameter and pass it to `nodeTest`.  
  Tag `v3`.  
  Which apps change?
