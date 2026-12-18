# Lab 8: Multibranch and webhooks

**Work from this directory:** `cd 08-multibranch-webhooks`

**Goal:** build every branch and every pull request, not just `main`, and stop polling.  
`items` becomes a **multibranch** job: Jenkins scans the Gitea repo and makes one job per branch and pull request with a Jenkinsfile.  
Gitea's **webhook** tells Jenkins about each push within seconds, and Jenkins sends the result back to Gitea as a **commit status**, visible on the pull request.

**Starting state:** Lab 7: Jenkins, Gitea, the registry, `agent-1`; `../items-repo` pushed to Gitea.  
**Ending state:** the same, with this lab's Jenkins; a Gitea webhook to Jenkins; pull request #1 merged.

| File | What it is |
|---|---|
| `compose.yaml`, `agent/` | Lab 7's, with this lab's images and Jenkins home |
| `controller/plugins.txt` | Lab 7's plugins plus `gitea` |
| `casc/jenkins.yaml` | Lab 7's, plus the Gitea server (`giteaServers`) |
| `casc/jobs.yaml` | `items` as a `multibranchPipelineJob` with a Gitea source |
| `app-changes/Jenkinsfile` | No `triggers`; `when { branch 'main' }` on image, push and release |

---

## Golden rule

**Every change gets built before it is merged.**  
The pull request shows the result; `main` only gets what was green.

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
    git -C ../items-repo status --short --branch   # ## main...origin/main, clean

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

## Step 1: A multibranch job

**Do**

Read `casc/jobs.yaml` and the `giteaServers` part of `casc/jenkins.yaml`.  
Then:

    docker compose up -d --build --remove-orphans

Open **items**, then **Scan Repository Log**.

**Expect**

- **items** is a folder: inside it, one job, **main**, which builds by itself, green
- the log: `Checking branch main`, `‘Jenkinsfile’ found`, `Scheduled build for branch: main`, `0 pull requests were processed`

**Why**

A multibranch job is not configured with a branch: it **discovers** them.  
Each branch with a `Jenkinsfile` gets its own job, its own builds, its own history; a branch that is deleted takes its job along (`orphanedItemStrategy`, `numToKeep(0)`).  
The traits say what to look for: branches (except those already in a pull request) and pull requests.

`serverUrl: http://gitea:3000` is how Jenkins reaches Gitea, inside the Compose network.  
Gitea calls itself `http://localhost:3301` (its `ROOT_URL`), and writes that in its webhooks: `aliasUrl` tells the plugin both are the same server.

---

## Step 2: Push, and nothing happens

**Do**

    cp app-changes/Jenkinsfile ../items-repo/
    cd ../items-repo && git commit -am "multibranch: images from main only, no polling" && git push && cd -

Wait a minute or two: `main` builds once (`Started by an SCM change`).  
Then push again:

    cd ../items-repo && echo "Built by Jenkins, branch by branch." >> README.md \
      && git commit -am "readme: branches" && git push && cd -

Wait two minutes.

**Expect**

- the first push: one build of `main`, from the poll
- the second push: no build at all

**Why**

The first push was still seen by polling: Lab 7's Jenkinsfile, the last one `main` ran, had `pollSCM`.  
The new Jenkinsfile has no `triggers`, and after it runs, nobody looks at Gitea any more, except a scan once a day (`periodicFolderTrigger`).  
Polling one repo every minute is cheap; hundreds of branches in dozens of repos is not.  
The repo should say when something changed.

---

## Step 3: The webhook

**Do**

In Gitea (<http://localhost:3301>, user `jenkins-lab`, password in `../lab-env/secrets/gitea_password`): **items** > **Settings** > **Webhooks** > **Add Webhook** > **Gitea**:

- **Target URL**: `http://jenkins:8080/gitea-webhook/post`
- **Trigger On**: **Custom Events**: **Create**, **Delete**, **Push**, **Pull Request**
- **Add Webhook**

Or, the same with the API:

    curl -s -u jenkins-lab:$(cat ../lab-env/secrets/gitea_password) \
      -H 'Content-Type: application/json' \
      -X POST localhost:3301/api/v1/repos/jenkins-lab/items/hooks \
      -d '{"type":"gitea","active":true,"events":["push","create","delete","pull_request"],
           "config":{"url":"http://jenkins:8080/gitea-webhook/post","content_type":"json"}}'

Open the webhook, **Test Delivery**.

**Expect**

- a green tick on the delivery
- a few seconds later, a `main` build: `Push event to branch main`; it builds the commit of Step 2 nobody built

**Why**

The webhook URL is `jenkins:8080`, the Compose service, because Gitea calls it from its container.  
(Gitea refuses webhooks to private addresses unless allowed: `GITEA__webhook__ALLOWED_HOST_LIST` in `../lab-env/compose.yaml`.) The plugin matches the event to the job with the same repository, and asks for a scan of that branch only.

`manageHooks: false`: the plugin can create webhooks itself, with an API token, but it would use Jenkins' own URL (`localhost:8085`), which Gitea cannot reach from its container.  
Made by hand, it is also easier to see.

---

## Step 4: A branch and a pull request

**Do**

    cd ../items-repo
    git switch -c feature/about
    echo "A small Express app, built by Jenkins." >> README.md
    git commit -am "readme: about" && git push -u origin feature/about
    cd -

Look at **items**.  
Then in Gitea: **items** > **Pull Requests** > **New Pull Request**, `feature/about` into `main`, title `About the app`, **Create Pull Request**.  
Look at **items** again, and at the pull request's **Commits** tab in Gitea.

**Expect**

- after the push, within seconds: a job `feature/about`, green; `Branch feature/about, change none`; `Stage "Build image" skipped due to when conditional`, the same for the stages after it
- after the pull request: a job **PR-1**, green, `Branch PR-1, change 1`
- in Gitea, the commit has a green tick: `items/pipeline/pr-main`, `This commit looks good`, linked to the build

**Why**

`when { branch 'main' }` keeps branches and pull requests to the tests: only `main` makes images.  
That also keeps image tags unique, since every branch job has its own build numbers: a `1.0.1` from `feature/about` would collide with `main`'s.

The branch job `feature/about` stays until the next full scan (**Scan Repository Now**), then goes: once a branch is in a pull request, the pull request is what gets built (`strategyId(1)`).

`env.CHANGE_ID` is set only on pull requests: use it, or `when { changeRequest() }`, for steps that only make sense there.

---

## Step 5: Red, then green, then merged

**Do**

On the branch, break a test and push; then revert it:

    cd ../items-repo
    sed -i.bak 's/assert.equal(res.status, 503);/assert.equal(res.status, 200);/' test/health.test.js && rm test/health.test.js.bak
    git commit -am "healthz 200" && git push
    cd -

Look at the pull request in Gitea.  
Then:

    cd ../items-repo && git revert --no-edit HEAD && git push && cd -

When it is green: **Merge** in Gitea, and **Delete Branch**.  
Then **items** > **Scan Repository Now**.

**Expect**

- `PR-1` build 2 red; in Gitea a red cross, `There was a failure building this commit`
- after the revert: green again
- after the merge: a `main` build, `Push event to branch main`, which pushes a new image
- after the scan: `Will remove PR-1`; only `main` is left

**Why**

The commit status turns a pull request into a gate: reviewers see red or green next to the change.  
In Gitea, **branch protection** on `main` (**Settings** > **Branches**, **Enable Status Check**, pattern `items/pipeline/pr-main`) makes it a hard one: no merge until it is green.

About whose code you are building: a pull request from a **fork** comes from someone who may not be trusted, and its Jenkinsfile runs on your agents, with the credentials of Lab 7.  
The `giteaForkDiscovery` trait decides whose Jenkinsfile to trust (`TrustContributors`, `TrustNobody`): the others are built with the target branch's Jenkinsfile.  
Fork pull requests are not discovered here at all.

---

## End of Lab 8: checkpoint

- [ ] **items** holds one job, `main`, with a build `Push event to branch main`
- [ ] Gitea: the webhook's last delivery is green; pull request #1 merged with a green status

## Cleanup

Keep everything for Lab 9.  
In `../items-repo`, go back to `main`:

    cd ../items-repo && git switch main && git pull && git branch -d feature/about && cd -

**Stopping here for good?** From this folder:

    ../lab-env/cleanup.sh

It removes everything the labs created so far: containers, volumes, Lab 10's Kubernetes release, every image the labs built or pulled, the build cache, `../items-repo` and the other working copies, and `../lab-env/secrets/`.  
It ends with a check that should print nothing.  
To come back, start again from a lab's **Bootstrap**.

---

## Troubleshooting

| Symptom | Check |
|---|---|
| **items** is empty after the start | The scan runs at creation; run **Scan Repository Now**, read **Scan Repository Log** |
| Scan log: `Could not find repository` | The `gitea` credential (Lab 3) or `serverUrl` |
| Webhook delivery: red, `connection refused` | The URL must be `http://jenkins:8080/...`, not `localhost` |
| Webhook delivery: `webhook can only call allowed HTTP servers` | `ALLOWED_HOST_LIST` in `../lab-env/compose.yaml`; recreate Gitea |
| Delivery green, but no build | `aliasUrl` does not match Gitea's `ROOT_URL` (`http://localhost:3301`) |
| No status in Gitea | The credential cannot write statuses: it must belong to a user with write access |
| A job named `feature%2Fabout` in the API | That is `feature/about`, URL-encoded: normal |

## Done when you can, without looking

- [ ] say what a multibranch job discovers, and what happens to deleted branches
- [ ] set up a webhook from Gitea to Jenkins, and test it
- [ ] limit stages to `main` with `when`, and say why images come from `main` only
- [ ] explain the danger of fork pull requests, and what "trust" changes

## Stretch ideas

- Turn on branch protection for `main` with the status check, then try to merge a red pull request.
- Add `giteaWebhookRegistration` and `manageHooks: true` with a Gitea API token as a credential: what URL does the hook get?  
  Fix it with **Manage Jenkins** > **System** > **Jenkins URL**... and think about what that breaks.
