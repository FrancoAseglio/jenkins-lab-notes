# Lab 7: Parameters and credentials

**Work from this directory:** `cd 07-params-credentials`

**Goal:** let a person steer a build, and let a build use a secret without showing it.  
The pipeline gets **parameters** (release or not, a note), an **approval** step, and a **Release** stage that pushes a Git tag to Gitea with the `gitea` credential.  
Then you look at where secret masking stops, and why a parameter is untrusted input.

**Starting state:** Lab 6: Jenkins, Gitea, the registry, `agent-1`; `../items-repo` pushed to Gitea.  
**Ending state:** the same, with this lab's Jenkins; the tag `v1.0.2` in Gitea.

| File | What it is |
|---|---|
| `compose.yaml`, `controller/`, `agent/`, `casc/` | Lab 6's, with this lab's images and Jenkins home |
| `app-changes/Jenkinsfile` | `parameters`; Test, image; `Approve` (`input`) and `Release` (`withCredentials`) when `RELEASE` is set |

---

## Golden rule

**A secret never enters a string.**  
Bind it to a variable with `withCredentials`, use it inside single-quoted `sh`, and let it go.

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

## Step 1: Parameters come from the Jenkinsfile

**Do**

Read `app-changes/Jenkinsfile`.  
Then:

    docker compose up -d --build --remove-orphans
    cp app-changes/Jenkinsfile ../items-repo/
    cd ../items-repo && git commit -am "parameters, approval, release tag" && git push && cd -

When `agent-1` is online: **items** > **Build Now**.  
When it is done, reload the job page.

**Expect**

- `Stage "Approve" skipped due to when conditional`, the same for `Release`; `Finished: SUCCESS`
- **Build Now** has become **Build with Parameters**: `RELEASE` (a checkbox), `NOTES` (a text field)

**Why**

`parameters { }` is part of the Jenkinsfile, so Jenkins learns about it only when it runs the Jenkinsfile: the first build runs with the defaults, and adds the form to the job.  
(In a job made by clicking, the form is in the job's config; here the config comes from the code.)

Builds started by the poll take the defaults too: `RELEASE` is `false`, so a push never releases by itself.

---

## Step 2: Release, with approval

**Do**

**Build with Parameters**: tick `RELEASE`, `NOTES`: `first release`, **Build**.  
Open the build's console and wait.  
Click **Tag it**.  
Then:

    curl -s -u jenkins-lab:$(cat ../lab-env/secrets/gitea_password) \
      localhost:3301/api/v1/repos/jenkins-lab/items/tags | grep -o '"name":"[^"]*"'

**Expect**

- the build stops at `Tag 1.0.2 as v1.0.2?` with `Tag it` or `Abort`; the **Pipeline Overview** shows it waiting at `Approve`
- after the click: `Approved by admin`, `git push origin v1.0.2`, `* [new tag] v1.0.2 -> v1.0.2`, `Released v1.0.2: first release`
- `"name":"v1.0.2"`; in Gitea (<http://localhost:3301>), **items** > **Tags**

**Why**

`input` pauses the build until someone answers.  
`submitter: 'admin'` says who may: anyone else sees the question but no button.  
The `timeout` around it aborts a question nobody answers, instead of keeping the build (and its executor: the agent is held while it waits) for ever.

The tag is pushed with `withCredentials([gitUsernamePassword(...)])`: for those commands only, Git asks Jenkins for the password (`GIT_ASKPASS`).  
The password is not in the URL, not in `.git/config`, and not in the workspace after the block.

---

## Step 3: Say no

**Do**

**Build with Parameters**, tick `RELEASE`, **Build**.  
At the question, click **Abort**.

**Expect**

- `Rejected by admin`, `Stage "Release" skipped due to earlier failure(s)`, `Finished: ABORTED`
- no new tag: the image `1.0.3` is in the registry, untagged in Git

**Why**

An approval is part of the build's record: who approved or rejected, and when, stays in the log.  
The build ends ABORTED, not FAILED: nothing was wrong with the code.

---

## Step 4: Where masking stops

**Do**

Open build 1 > **Replay**.  
Just after `stages {`, add:

    stage('Secrets') {
        steps {
            withCredentials([usernamePassword(credentialsId: 'gitea',
                             usernameVariable: 'GITEA_USER', passwordVariable: 'GITEA_PASS')]) {
                sh 'echo "user $GITEA_USER, password $GITEA_PASS"'
                sh 'echo "$GITEA_PASS" | rev'
                sh "echo ${GITEA_PASS} > /dev/null"
            }
        }
    }

**Run**, and read the console.

**Expect**

- `user jenkins-lab, password ****`
- after `rev`: 24 characters, in clear: your password, backwards
- `Warning: A secret was passed to "sh" using Groovy String interpolation, which is insecure.`

**Why**

Jenkins masks a secret by searching the log for its exact text.  
Anything that changes the text (reversed, base64, one character per line) gets through.  
Masking is a safety net for accidents, not a wall: whoever can change the Jenkinsfile can read every credential the job may use.  
That is why, in Lab 8, builds from untrusted branches get no secrets.

The warning is about the third line.  
With double quotes, Groovy puts the password into the command text before `sh` runs it: it can then show up in process lists and error messages.  
With single quotes, the shell reads it from an environment variable.

---

## Step 5: A credential pipelines cannot use

**Do**

**Replay** build 1 again.  
Just after `stages {`, add:

    stage('Scope') {
        steps {
            withCredentials([sshUserPrivateKey(credentialsId: 'agent-key', keyFileVariable: 'KEY')]) {
                sh 'head -1 "$KEY"'
            }
        }
    }

**Run**.  
Then open **Manage Jenkins** > **Credentials**.

**Expect**

- `ERROR: Could not find credentials entry with ID 'agent-key'`, `Finished: FAILURE`
- both credentials listed; `agent-key` is in scope **System**, `gitea` in **Global**

**Why**

`scope: SYSTEM` (in `casc/jenkins.yaml`) keeps the agents' SSH key for Jenkins' own use: connecting agents.  
Pipelines see **Global** credentials only.  
Give each credential the smallest scope that works.

Each credential also has a **type**, which decides how `withCredentials` hands it over:

| Type | Typical use | In `withCredentials` |
|---|---|---|
| Username with password | Git server, registry login | `usernamePassword(credentialsId: 'gitea', usernameVariable: 'U', passwordVariable: 'P')`, or `gitUsernamePassword` for Git commands |
| Secret text | API token | `string(credentialsId: 'api-token', variable: 'TOKEN')` |
| Secret file | kubeconfig, `.npmrc`, a cloud key file | `file(credentialsId: 'kubeconfig', variable: 'KUBECONFIG')`: a temporary file, deleted after the block |
| SSH username with private key | agents, Git over SSH | `sshUserPrivateKey(credentialsId: 'agent-key', keyFileVariable: 'KEY')` |
| Certificate | client certificates (PKCS#12) | `certificate(credentialsId: 'client-cert', keystoreVariable: 'KS', passwordVariable: 'KSPASS')` |

In every case the value lives only inside the block, in an environment variable or a temporary file, and is masked in the log.  
Where the credential itself comes from is a separate choice: typed in **Manage Jenkins** > **Credentials**, set by JCasC from a secret file (this series), or fetched from a secret manager such as Vault through its plugin.

---

## Step 6: A parameter is input

**Do**

**Build with Parameters**: `NOTES`: `hi; id` (leave `RELEASE` off), **Build**.  
When it is done, **Replay** it.  
Just after `stages {`, add:

    stage('Notes') {
        steps {
            sh "echo ${params.NOTES}"
            sh 'echo "$NOTES"'
        }
    }

**Run**.

**Expect**

- the first: `+ echo hi`, `hi`, then `uid=1000(jenkins) ...`: `id` ran
- the second: `hi; id`, as text

**Why**

Whoever starts a build types into your shell script if you let Groovy paste a parameter into it.  
Parameters are also environment variables: read them with single quotes (`"$NOTES"`), like secrets, and the shell treats them as data.

---

## End of Lab 7: checkpoint

- [ ] the tag `v1.0.2` in Gitea
- [ ] build 3 ABORTED with `Rejected by admin`

## Cleanup

Keep everything for Lab 8.

**Stopping here for good?** From this folder:

    ../lab-env/cleanup.sh

It removes everything the labs created so far: containers, volumes, Lab 10's Kubernetes release, every image the labs built or pulled, the build cache, `../items-repo` and the other working copies, and `../lab-env/secrets/`.  
It ends with a check that should print nothing.  
To come back, start again from a lab's **Bootstrap**.

---

## Troubleshooting

| Symptom | Check |
|---|---|
| No **Build with Parameters** | The Jenkinsfile with `parameters` has not run yet: one build first |
| No **Tag it** button | You are not logged in as `admin` (`submitter`) |
| `git push`: `Authentication failed` | The credential `gitea` does not match Gitea's password (Lab 3, `gitea-init.sh`) |
| `git push`: `tag 'v1.0.N' already exists` | That build number was released before: Jenkins home was reset (Lab 6, Step 1) |
| `No such DSL method 'gitUsernamePassword'` | The `git` plugin is missing or old: `controller/plugins.txt` |
| `Could not find credentials entry` | The ID is wrong, or the credential is SYSTEM-scoped |

## Done when you can, without looking

- [ ] add parameters, and explain why the first build has none
- [ ] pause for an approval that only some people can give, with a timeout
- [ ] use a credential in `sh` safely, and name two ways masking fails
- [ ] say what credential scope SYSTEM is for
- [ ] pass a parameter to `sh` without letting it run as code

## Stretch ideas

- Replace `booleanParam` with `choice(name: 'BUMP', choices: ['patch', 'minor'])` and build the tag from it.  
  Where would you keep the last version?
- Add a `string` (secret text) credential in `casc/jenkins.yaml`, from a new Docker secret, and print its length (`${#TOKEN}`) in a stage.
