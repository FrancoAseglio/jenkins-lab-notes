# Lab 1: Jenkins in Docker, by hand

**Work from this directory:** `cd 01-local-jenkins`

**Goal:** run Jenkins LTS in a container and set it up the way most people meet it the first time: through the setup wizard, by clicking.  
You see where Jenkins keeps everything (`JENKINS_HOME`), run a first pipeline, and find two problems that the rest of the series fixes: the build runs on the controller, and the whole setup lives only in a volume.

**Starting state:** Docker running; nothing named `jenkins-lab`.  
**Ending state:** nothing running (Step 6 removes it); Lab 2 starts fresh.

| File | What it is |
|---|---|
| `compose.yaml` | Jenkins LTS 2.580.3 on Java 21, the UI on `localhost:8085`, `JENKINS_HOME` in a volume |

---

## Golden rule

**Jenkins is a server with state.**  
Everything it knows (settings, plugins, users, jobs, build history, secrets) is files in one folder, `JENKINS_HOME`.  
Know where that folder is before you trust it with anything.

## Prerequisites

    docker version             # Docker Desktop running
    docker compose version     # v2

Port **8085** must be free on your Mac.

---

## Starting checks

    docker version --format '{{.Server.Version}}'
    docker ps -a --filter name=jenkins-lab        # nothing
    curl -s -o /dev/null -w '%{http_code}\n' localhost:8085   # 000: port free

All match: go straight to Step 1.

### Bootstrap (if anything above is missing)

Containers or volumes left from an earlier run:

    ../lab-env/cleanup.sh

Port 8085 taken by something else: stop it, or change `8085` in `compose.yaml` (and use your port wherever this lab says 8085).

---

## Step 1: Start Jenkins

**Do**

    docker compose up -d
    docker compose logs -f jenkins        # Ctrl-C after "Jenkins is fully up and running"

**Expect**

- about 20 seconds once the image is pulled (about 750 MB, the first time)
- in the log, between two lines of stars: `Please use the following password to proceed to installation:` and a 32-character password, and `This may also be found at: /var/jenkins_home/secrets/initialAdminPassword`

**Why**

The image runs Jenkins as the user `jenkins` and keeps its state in `/var/jenkins_home`, here a named volume (`jenkins-lab_jenkins-home-01`): remove the container and the volume stays.  
The port is published on `127.0.0.1` only, so only your Mac can reach it.

`8085`, not Jenkins' usual 8080: these labs run next to other things that like 8080 (a Homebrew Jenkins, other lab series).

---

## Step 2: The setup wizard

**Do**

    docker compose exec jenkins cat /var/jenkins_home/secrets/initialAdminPassword

Open <http://localhost:8085>, paste the password.  
Then:

1. **Install suggested plugins**, and wait.
2. Create the first admin user: `admin`, password `admin-lab`, any name and email.
3. Instance configuration: keep `http://localhost:8085/`, **Save and Finish**, **Start using Jenkins**.

**Expect**

- the plugin screen ticks through about 20 plugins; with their dependencies Jenkins installs about 94, in two or three minutes
- the Jenkins dashboard: "Welcome to Jenkins!"

**Why**

The unlock password proves you can read the container's files, so whoever opens the page first does not own your Jenkins.  
The "suggested" plugins are a starting set: Pipeline, Git, credentials, the folder plugin, a theme.  
You did not choose their versions, and nothing records which ones you got.

---

## Step 3: Inside JENKINS_HOME

**Do**

    docker compose exec jenkins ls /var/jenkins_home
    docker compose exec jenkins ls /var/jenkins_home/secrets
    docker compose exec jenkins sh -c 'ls /var/jenkins_home/plugins/*.jpi | wc -l'

**Expect**

- `config.xml`, `jobs`, `plugins`, `users`, `secrets`, `secret.key`, ...
- in `secrets/`: `master.key` and others; `initialAdminPassword` is gone
- about 94 plugins

**Why**

`config.xml` is the system configuration, `users/` your admin, `jobs/` one folder per job with its `config.xml` and build history, `plugins/` the code.  
`secrets/master.key` encrypts every credential Jenkins stores: whoever has it, and the XML files, can decrypt them all.  
Backing up Jenkins means backing up this folder (Lab 11).

---

## Step 4: A first pipeline

**Do**

In the UI: **New Item**, name `hello`, type **Pipeline**, **OK**.  
Under **Pipeline**, keep **Pipeline script** and paste:

    pipeline {
        agent any
        stages {
            stage('Hello') {
                steps {
                    sh 'echo "Hello from $(hostname), as $(whoami)"'
                    sh 'pwd'
                }
            }
        }
    }

**Save**, then **Build Now**.  
Open the build (`#1`), **Console Output**.

**Expect**

- `Running on Jenkins in /var/jenkins_home/workspace/hello`
- `Hello from <a container ID>, as jenkins`
- `/var/jenkins_home/workspace/hello`, then `Finished: SUCCESS`

**Why**

`pipeline { ... }` is a **declarative pipeline**: stages of steps, in a fixed structure.  
`agent any` means "on any executor", and the only one is the **built-in node**: Jenkins itself ("Running on Jenkins").  
The container ID is the controller's.

The pipeline is stored in the job's `config.xml`, typed into a web form: nobody reviews it, and it has no history.

---

## Step 5: What a build on the controller can see

**Do**

**hello** > **Configure**, add one more line under `sh 'pwd'`:

    sh 'ls $JENKINS_HOME/secrets'

**Save**, **Build Now**, read the console of `#2`.

**Expect**

- `master.key`, `org.jenkinsci.main.modules.instance_identity.InstanceIdentity.KEY`, ...

**Why**

A build on the controller runs as the same user, in the same container, as Jenkins: any `sh` step in any job can read its keys, its credentials and its config, and change them.  
Whoever can edit a Jenkinsfile then owns Jenkins.  
That is why real setups give the controller **0 executors** and build on separate **agents** (Lab 4).

---

## Step 6: Restart, then lose everything

**Do**

    docker compose restart
    curl -s -o /dev/null -w '%{http_code}\n' localhost:8085/login    # repeat until 200

Log in again: `hello` and its two builds are still there.  
Now remove the volume, and start again:

    docker compose down --volumes
    docker compose up -d
    docker compose exec jenkins ls /var/jenkins_home/secrets

**Expect**

- after the restart: everything as before
- after `down --volumes`: `Volume jenkins-lab_jenkins-home-01 Removed`; then a new `initialAdminPassword`, and the browser shows the wizard again: no plugins, no admin, no `hello`

**Why**

The container is disposable; the volume is not.  
Everything you clicked in Steps 2 and 4 existed only in that volume: lose it (a broken disk, a wrong command, a new machine) and the only way back is to click it all again, from memory.  
Lab 2 turns all of it into files you can commit.

---

## End of Lab 1: checkpoint

- [ ] You found the unlock password in two places (the log and the file)
- [ ] `hello` ran, and its console said `Running on Jenkins`
- [ ] You can say what is in `secrets/master.key`, and who can read it

## Cleanup

    docker compose down --volumes

**Stopping here for good?** From this folder:

    ../lab-env/cleanup.sh

It removes everything the labs created so far: containers, volumes, Lab 10's Kubernetes release, every image the labs built or pulled, the build cache, `../items-repo` and the other working copies, and `../lab-env/secrets/`.  
It ends with a check that should print nothing.  
To come back, start again from a lab's **Bootstrap**.

---

## Troubleshooting

| Symptom | Check |
|---|---|
| `curl` returns `000` for a minute | Jenkins is still starting: `docker compose logs jenkins` |
| `Bind for 127.0.0.1:8085 failed: port is already allocated` | Something else uses 8085: `lsof -nP -iTCP:8085 -sTCP:LISTEN` |
| The wizard shows "This Jenkins instance appears to be offline" | No internet from the container: plugins download from `updates.jenkins.io` |
| Plugin installs fail, some red | Retry from the wizard; a flaky download, not a broken Jenkins |
| `docker compose exec ... initialAdminPassword`: `No such file` | The wizard is already done; that file is deleted when it finishes |

## Done when you can, without looking

- [ ] start Jenkins in Docker and find its unlock password
- [ ] say what `JENKINS_HOME` holds, folder by folder
- [ ] explain what "Running on Jenkins" means, and why it is a risk
- [ ] say what is lost with the volume, and why that is a problem

## Stretch ideas

- **Manage Jenkins** > **Plugins** > **Installed plugins**: find the version of `workflow-aggregator`.  
  Where would you write it down?
- **Manage Jenkins** > **Script Console**: run `println Jenkins.VERSION`.  
  Then think about who should be allowed to open that page.
