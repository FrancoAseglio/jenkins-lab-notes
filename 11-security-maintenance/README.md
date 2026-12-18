# Lab 11: Security and maintenance

**Work from this directory:** `cd 11-security-maintenance`

**Goal:** run Jenkins like something other people depend on.  
Users get only the **permissions** they need; the sandbox and **script approval** keep pipeline code in its place; `JENKINS_HOME` is **backed up** and **restored**; plugins and Jenkins itself are **updated** on purpose.

**Starting state:** Lab 9 (or 10): the Compose platform, Gitea with the webhook, `pipeline-lib` tagged `v2`; `../items-repo` with the three-line Jenkinsfile.  
**Ending state:** the same, with this lab's Jenkins; the users `dev` and `viewer`; a backup in `../backups/`.

| File | What it is |
|---|---|
| `compose.yaml` | Lab 9's, plus the secret `users_password` |
| `controller/plugins.txt` | Lab 9's plugins plus `matrix-auth` |
| `casc/jenkins.yaml` | Lab 9's, with the users `dev` and `viewer` and a permission matrix |
| `agent/`, `casc/jobs.yaml` | Lab 9's |

---

## Golden rule

**Back up before you change Jenkins, and restore once before you need to.**  
A backup never restored is a hope.

## Prerequisites

    docker version             # Docker Desktop running
    docker compose version     # v2
    git --version
    openssl version

Ports **8085** (Jenkins), **3301** (Gitea) and **5002** (registry) must be free on your Mac.

**Logins**

Jenkins: <http://localhost:8085>, user `admin`, password `cat ../lab-env/secrets/admin_password`.  
Gitea: <http://localhost:3301>, user `jenkins-lab`, password `cat ../lab-env/secrets/gitea_password`.  
Jenkins users `dev` and `viewer`: password `cat ../lab-env/secrets/users_password` (Step 1 creates them).

---

## Starting checks

    docker compose ps --format '{{.Name}}'     # jenkins, agent, gitea, registry
    git -C ../lib-repo tag                     # v1, v2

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

## Step 1: Users and a permission matrix

**Do**

Read `authorizationStrategy` in `casc/jenkins.yaml`.  
Then:

    openssl rand -hex 12 > ../lab-env/secrets/users_password
    docker compose up -d --build --remove-orphans

When Jenkins is up, try each user:

    P=$(cat ../lab-env/secrets/users_password)
    for u in viewer dev; do
      for page in job/items/job/main/api/json job/items/configure manage/ manage/credentials/; do
        curl -s -u $u:$P -o /dev/null -w "$u  %{http_code}  $page\n" localhost:8085/$page
      done
    done
    curl -s -o /dev/null -w "anonymous  %{http_code}\n" localhost:8085/job/items/

**Expect**

- `viewer` and `dev`: `200` on the job, `403` on `configure`, `manage/` and `manage/credentials/`
- `anonymous  403`

Then log in as `dev` (password `cat ../lab-env/secrets/users_password`) in a private browser window: no **Manage Jenkins**; **items** > **main** has **Build Now**, and a build has **Replay**.  
As `viewer`: neither.

**Why**

Until now every logged-in user could do anything (`loggedInUsersCanDoAnything`).  
`globalMatrix` (the `matrix-auth` plugin) grants nothing unless a line says so:

- `admin`: `Overall/Administer`, which implies everything
- `dev`: read, build, cancel, and `Run/Replay`
- `viewer`: read only

`Run/Replay` is a big one: Replay runs any pipeline code, without a commit or a review, with the job's credentials.  
Give it to the people you would let push to `main`.  
In a company, users come from LDAP or SSO and the matrix names **groups**, not people; `projectMatrix` adds permissions per folder or job.

---

## Step 2: The sandbox and script approval

**Do**

As `admin`: **items** > **main** > the last build > **Replay**.  
Replace the whole script with:

    echo "Executors on the controller: ${jenkins.model.Jenkins.get().numExecutors}"

**Run**.  
Then open **Manage Jenkins** > **In-process Script Approval**, and **Approve** the signature.  
**Replay** the same script again.

Then, on the same page: **Deny** the new pending signature, and **Clear Approvals**.

**Expect**

- the first run: `Scripts not permitted to use staticMethod jenkins.model.Jenkins get`, `FAILURE`; the signature waits on the approval page
- after approving it: `Scripts not permitted to use method hudson.model.Node getNumExecutors`, a new one
- after **Clear Approvals**: nothing approved, nothing pending

**Why**

Jenkinsfiles run in the Groovy **sandbox** (Lab 9, Step 6): calls not on a safe list are rejected, and an administrator may approve them one signature at a time.  
Each approval is for every pipeline, for ever.  
And one is rarely enough: you approve `Jenkins.get`, and the code asks for the next call, then the next.  
Approving `Jenkins.get` alone hands every Jenkinsfile the way to Jenkins' internals.

The answer is almost always no: put the code in a step from a reviewed, trusted library (Lab 9), or find a plugin step that does it.  
If an approval is needed, put it in JCasC (`security.scriptApproval.approvedSignatures`), where it is reviewed like any change, and not clicked.

---

## Step 3: Back up JENKINS_HOME

**Do**

    mkdir -p ../backups
    docker compose stop jenkins
    docker run --rm -v jenkins-lab_jenkins-home-11:/home/jenkins:ro -v "$PWD/../backups":/backup \
      node:22-alpine tar czf /backup/jenkins-home-11.tgz -C /home/jenkins \
      --exclude=./workspace --exclude=./caches --exclude=./war --exclude=./plugins --exclude=./.cache .
    docker compose start jenkins
    du -h ../backups/jenkins-home-11.tgz
    tar tzf ../backups/jenkins-home-11.tgz | grep -E '^\./(jobs|secrets|users)/$|config.xml$' | head

**Expect**

- under 1 MB
- `./jobs/`, `./secrets/`, `./users/`, `./config.xml` among the entries

**Why**

`JENKINS_HOME` is the state: jobs and their builds, users, credentials (encrypted), and `secrets/`, with the keys that decrypt them.  
Left out: workspaces and caches (rebuilt by the next build), the unpacked `war`, and `plugins` (they come from the image, Lab 2).

Jenkins is stopped while `tar` reads, so nothing changes under it.  
Most of the home is files written once; a stop of a few seconds is the simplest way to get a backup you can trust.

The backup holds `secrets/master.key` and every credential: whoever has the file has your secrets.  
Store it like the secrets themselves (it is in `.gitignore` here).

---

## Step 4: Restore it

**Do**

Note the builds of **items** > **main**.  
Then throw the home away and restore it:

    docker compose rm -sf jenkins
    docker volume rm jenkins-lab_jenkins-home-11
    docker volume create jenkins-lab_jenkins-home-11
    docker run --rm -v jenkins-lab_jenkins-home-11:/home/jenkins -v "$PWD/../backups":/backup:ro \
      node:22-alpine sh -c 'tar xzf /backup/jenkins-home-11.tgz -C /home/jenkins && chown -R 1000:1000 /home/jenkins'
    docker compose up -d jenkins

Open **items** > **main**; run **items** > **Scan Repository Now**.

**Expect**

- a warning: `volume "jenkins-lab_jenkins-home-11" already exists but was not created by Docker Compose`: harmless here; it also means `docker compose down --volumes` leaves this volume alone (see **Remove everything** in the main README)
- the same builds as before, with their logs
- the scan reaches Gitea: `‘Jenkinsfile’ found`

**Why**

The scan works because the `gitea` credential, stored encrypted in the home, still decrypts: `secrets/` came back with it.  
Restore a home without `secrets/` and every stored credential is lost.  
(Here JCasC would write the credentials again from the Docker secrets: one more reason to keep configuration as code.)

`chown 1000:1000`: Jenkins runs as UID 1000 in the container; files owned by root would stop it from starting.

---

## Step 5: Updates

**Do**

    docker compose exec jenkins jenkins-plugin-cli --available-updates --output txt \
      --plugin-file /usr/share/jenkins/ref/plugins.txt

Open **Manage Jenkins**: read the messages at the top, if any.  
Then **Manage Jenkins** > **Plugins** > **Updates**.

**Expect**

- the list of pins; a pin with a newer version shows the new one
- warnings about known security issues, if a pinned plugin or Jenkins has one

**Why**

Plugins are pinned in `controller/plugins.txt`, so an update is a change like any other:

1. back up (Step 3)
2. change the version in `plugins.txt` (or the `FROM` tag in `controller/Dockerfile`, for Jenkins itself: LTS only, one release at a time)
3. `docker compose up -d --build`, run the pipelines, read the logs
4. wrong? put the old version back, rebuild, restore the backup if the home was changed

**Update** in the UI also works, until the next image rebuild puts the pinned version back.  
Security advisories are the reason not to wait: Jenkins shows them on **Manage Jenkins**, and `jenkins.io/security/advisories` lists them all.

---

## End of Lab 11: checkpoint

- [ ] `viewer` gets `403` on **Build**; `dev` does not
- [ ] **In-process Script Approval**: nothing approved, nothing pending
- [ ] `../backups/jenkins-home-11.tgz` restored once, with the builds back

## Cleanup

Keep everything for Lab 12.  
Keep `../backups/` out of Git (it is in `.gitignore`) and delete it when you no longer need it.

**Stopping here for good?** From this folder:

    ../lab-env/cleanup.sh

It removes everything the labs created so far: containers, volumes, Lab 10's Kubernetes release, every image the labs built or pulled, the build cache, `../items-repo` and the other working copies, and `../lab-env/secrets/`.  
It ends with a check that should print nothing.  
To come back, start again from a lab's **Bootstrap**.

---

## Troubleshooting

| Symptom | Check |
|---|---|
| Jenkins does not start: `secret "users_password"` | Step 1's `openssl` line was skipped |
| `admin` gets `403` | `Overall/Administer` is missing from the matrix: fix `jenkins.yaml`, recreate |
| JCasC: `Unknown permission` | Permission names are `Group/Name`, e.g. `Job/Build`, `Run/Replay` |
| After the restore, Jenkins exits at start | Ownership: the `chown 1000:1000` in Step 4 |
| After the restore, credentials do not work | `secrets/` is missing from the backup |
| `--available-updates` hangs | No network to `updates.jenkins.io` |

## Done when you can, without looking

- [ ] grant read, build and admin with a permission matrix in JCasC
- [ ] say why `Run/Replay` is a sensitive permission
- [ ] say what script approval is, and why "approve" is usually the wrong answer
- [ ] back up `JENKINS_HOME` with what matters, and restore it
- [ ] update a plugin through `plugins.txt`, with a way back

## Stretch ideas

- Add a user `ops` with `Overall/Read`, `Agent/Connect` and `Agent/Disconnect`: what can `ops` see on **Nodes**?
- Script the backup in a Jenkins job of its own.  
  Which agent runs it, and what does that agent then hold?
