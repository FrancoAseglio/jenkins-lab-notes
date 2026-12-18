# Lab 6: Tests and artifacts

**Work from this directory:** `cd 06-tests-artifacts`

**Goal:** make a build tell you more than green or red.  
Lint and tests run **in parallel**; the test results become a **report** Jenkins can show and compare; the app is packed into a versioned `.tgz` **artifact**, kept with the build and handed to another stage with **stash**.  
`timeout` and `retry` keep a stuck or flaky step from deciding the build alone.

**Starting state:** Lab 5: Jenkins, Gitea, the registry, `agent-1` with Docker; `../items-repo` pushed to Gitea.  
**Ending state:** the same, with this lab's Jenkins; `items` builds show **Tests** and **Build Artifacts**.

| File | What it is |
|---|---|
| `compose.yaml` | Lab 5's, with this lab's images and Jenkins home |
| `controller/plugins.txt` | Lab 5's plugins plus `junit` (already a dependency; pinned because it is now used by name) |
| `agent/`, `casc/` | Lab 5's |
| `app-changes/Jenkinsfile` | Install; Lint and Test in parallel; `junit`; Package, `archiveArtifacts`, `stash`; Verify package; image |

---

## Golden rule

**Publish the results, even (above all) when the build fails.**  
A red build that does not say which test broke sends everyone to read the log.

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
    git -C ../items-repo log --oneline -1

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

## Step 1: Start, and push the pipeline

**Do**

Read `app-changes/Jenkinsfile`.  
Then:

    docker compose up -d --build --remove-orphans
    cp app-changes/Jenkinsfile ../items-repo/
    cd ../items-repo && git commit -am "parallel checks, test report, artifact" && git push && cd -

When `agent-1` is online: **items** > **Build Now**.

**Expect**

- `Finished: SUCCESS`, in about 30 seconds
- in the console: `Recording test results`, `Archiving artifacts`, `Stashed 1 file(s)`, and `jenkins-lab-app-1.0.1.tgz`

**Why**

This lab's Jenkins home is new, so build numbers start again at 1, and so do the image tags: `1.0.1` in the registry is overwritten.  
A real Jenkins keeps its home (Lab 11 backs it up), and that is one reason why: build numbers are part of your versions.

---

## Step 2: Parallel stages

**Do**

Open the build > **Pipeline Overview**.

**Expect**

- `Install`, then `Checks` with two branches side by side, `Lint` and `Test`, then `Package`, `Verify package`, `Build image`, `Push`

**Why**

`parallel { }` runs its stages at the same time: lint and tests do not need each other, so the build waits for the slower of the two, not for both.  
Both use the same workspace (`reuseNode true`), which is fine while they only read it; two branches writing the same files would trip on each other.

When one branch fails, the other finishes, and the build is red.  
`failFast true` (inside `parallel`) stops the others at the first failure instead.

---

## Step 3: A test report

**Do**

Open the build > **Tests**.  
Then break a test:

    cd ../items-repo
    sed -i.bak 's/assert.equal(res.status, 503);/assert.equal(res.status, 200);/' test/health.test.js && rm test/health.test.js.bak
    git commit -am "healthz should be 200" && git push && cd -

Wait for the poll (up to a minute).  
Open the new build > **Tests**, and its **Pipeline Overview**.  
Then put the test back:

    cd ../items-repo && git revert --no-edit HEAD && git push && cd -

**Expect**

- first: `4 passed`
- the broken build: `FAILURE`; **Tests**: `1 failed`, `/healthz is 503 while the database is down`, with the assertion's message
- `Stage "Package" skipped due to earlier failure(s)`, the same for the stages after it: no artifact, no image
- after the revert: a green build, `4 passed`

**Why**

`npm test` writes `test-results.xml` (JUnit format, the app's `test` script); `junit 'test-results.xml'` reads it.  
It sits in `post { always }` of the `Test` stage so the report is recorded when the tests fail, which is when you need it.  
Jenkins keeps the results per build: the job page draws a **Test Result Trend**, and a test that fails in two builds in a row shows for how long it has been failing (**Age**).

A failing test fails the build: nothing after `Test` runs, so nothing broken gets packed or pushed.

---

## Step 4: Artifacts and stash

**Do**

Open the last green build.  
Download the file under **Build Artifacts**.  
Then read the console of the `Verify package` stage.

    tar tzf ~/Downloads/jenkins-lab-app-1.0.*.tgz | head

**Expect**

- `jenkins-lab-app-1.0.<build>.tgz`, about 6 KB; inside, `package/...` without `node_modules`, `.npm` or `test-results.xml`
- `Running on agent-1 in /home/jenkins/agent/workspace/items@2`
- `ls -A` prints nothing; after `unstash`, `tar` lists the package

**Why**

`npm version $TAG --no-git-tag-version` stamps the build's version into `package.json`; `npm pack` makes the `.tgz` (leaving out what `.gitignore` lists).  
Then:

- `archiveArtifacts` copies it to the **controller**, with the build: downloadable later, and `fingerprint: true` lets Jenkins track where the same file shows up again (the file's **See Fingerprints** page)
- `stash` keeps it only for **this build**, to hand to another stage: `Verify package` has no `reuseNode`, so it gets another workspace (`items@2`), and `skipDefaultCheckout()` keeps it empty; `unstash` brings the file in.  
  Different stages can be on different agents: stash is how files travel between them

Artifacts live on the controller's disk: keep them small, and not many.  
`artifactNumToKeepStr: '3'` keeps them for the last 3 builds only (failed and aborted ones count).  
Big outputs belong in a registry or an artifact store; the image, here, goes to the registry.

---

## Step 5: timeout and retry

**Do**

Open the last green build > **Replay**.  
Before `stage('Checks')`, add:

    stage('Flaky') {
        steps {
            retry(3) {
                sh 'n=$(cat .tries 2>/dev/null || echo 0); echo $((n+1)) > .tries; echo "try $((n+1))"; [ "$n" -ge 2 ]'
            }
        }
    }
    stage('Slow') {
        steps {
            timeout(time: 10, unit: 'SECONDS') {
                sh 'sleep 60'
            }
        }
    }

**Run**, and read the console.

**Expect**

- `try 1`, `Retrying`, `try 2`, `Retrying`, `try 3`: the stage passes
- `Timeout set to expire in 10 sec`, then `Sending interrupt signal to process`, `Timeout has been exceeded`
- the stages after it skipped; `Finished: ABORTED`

**Why**

`retry(n)` runs its block again when it fails, up to `n` times in all.  
Use it for things that fail for reasons outside your code: a network pull, a registry push.  
Never around tests: a test that passes on the third try is a bug you decided not to see.

`timeout` stops its block after the time given, and the build ends **ABORTED**, not FAILED: Jenkins stopped it, nothing reported an error.  
The pipeline also has a `timeout` for the whole build in `options` (15 minutes): without one, a hung step holds an executor for ever.

---

## End of Lab 6: checkpoint

- [ ] the last green build has **Tests** (`4 passed`) and one artifact
- [ ] the job page shows a **Test Result Trend** with one red point

## Cleanup

Keep everything for Lab 7.

**Stopping here for good?** From this folder:

    ../lab-env/cleanup.sh

It removes everything the labs created so far: containers, volumes, Lab 10's Kubernetes release, every image the labs built or pulled, the build cache, `../items-repo` and the other working copies, and `../lab-env/secrets/`.  
It ends with a check that should print nothing.  
To come back, start again from a lab's **Bootstrap**.

---

## Troubleshooting

| Symptom | Check |
|---|---|
| `No test report files were found` | `npm test` did not run, or the app's `test` script lacks the JUnit reporter (`app/package.json`) |
| `ERROR: No artifacts found that match the file pattern` | `npm pack` failed, or its name changed: `name` in `package.json` |
| The `.tgz` is several MB | `.npm/` is packed: `.gitignore` in the app lacks it |
| `No such saved stash ‘package’` | The stage that stashes was skipped, or the stash name differs |
| `Verify package` lists the app's files | `skipDefaultCheckout()` is missing: a stage with its own agent checks out again |
| Replay: `Retrying` only once | Each try runs in the same workspace: `.tries` from an earlier run was not cleaned (`cleanWs`) |

## Done when you can, without looking

- [ ] run independent stages in parallel, and say what `failFast` changes
- [ ] publish test results so they show even when the build fails
- [ ] say when to `archiveArtifacts` and when to `stash`
- [ ] say where `retry` belongs and where it never does, and what `timeout` ends in

## Stretch ideas

- Add `failFast true` to `parallel`, and a syntax error in `server.js` (a missing `)`): `Lint` fails at once.  
  Does `Test` finish?
- Archive `test-results.xml` too, and compare it with the **Tests** page: same data, which one would you rather read?
