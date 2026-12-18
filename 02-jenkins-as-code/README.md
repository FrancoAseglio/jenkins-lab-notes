# Lab 2: Jenkins as code

**Work from this directory:** `cd 02-jenkins-as-code`

**Goal:** rebuild Lab 1's Jenkins from files, so that losing it costs nothing.  
The plugins and their versions go into the image (`plugins.txt`), every setting and the jobs go into YAML read at start (**Configuration as Code**, JCasC, with the **Job DSL** plugin for jobs), and the admin password comes from a secret file that never enters Git.

**Starting state:** nothing named `jenkins-lab` running (Lab 1's Cleanup).  
**Ending state:** Jenkins from `jenkins-lab/controller:2` on <http://localhost:8085>, with the job `hello`.

| File | What it is |
|---|---|
| `controller/Dockerfile` | Jenkins LTS, no setup wizard, plugins installed at build time |
| `controller/plugins.txt` | The plugins, each at a pinned version |
| `casc/jenkins.yaml` | Security, the admin user, settings, and the job `hello` |
| `compose.yaml` | Builds the image, mounts `casc/`, passes the password as a Docker secret |

---

## Golden rule

**If it is not in a file, it does not exist.**  
A setting clicked in the UI is gone at the next rebuild; a setting in `casc/` comes back every time.

## Prerequisites

    docker version             # Docker Desktop running
    docker compose version     # v2

Port **8085** must be free on your Mac.

---

## Starting checks

    docker ps -a --filter name=jenkins-lab        # nothing
    ls ../lab-env/                                # compose.yaml, gitea-init.sh

All match: go straight to Step 1.

### Bootstrap (if anything above is missing)

Containers or volumes left from an earlier run:

    ../lab-env/cleanup.sh

---

## Step 1: A password that stays out of Git

**Do**

    mkdir -p ../lab-env/secrets
    openssl rand -hex 12 > ../lab-env/secrets/admin_password
    git check-ignore -v ../lab-env/secrets/admin_password

**Expect**

- `.gitignore:...:lab-env/secrets/    ../lab-env/secrets/admin_password`

**Why**

Everything about this Jenkins will be in Git, except its secrets.  
`compose.yaml` hands the file to the container as a **Docker secret**: it appears as `/run/secrets/admin_password`, and JCasC reads it where `casc/jenkins.yaml` says `"${admin_password}"`.  
The YAML can be shared and reviewed; the password never is.

---

## Step 2: Build and start

**Do**

Read the four files in the table.  
Then:

    docker compose up -d --build
    docker compose logs -f jenkins     # Ctrl-C after "Jenkins is fully up and running"

Open <http://localhost:8085>: user `admin`, password `cat ../lab-env/secrets/admin_password`.

**Expect**

- the build: `jenkins-plugin-cli` downloading the plugins, under a minute
- Jenkins up within about 10 seconds of the container starting: no wizard
- the dashboard with a banner, "jenkins-lab: configured as code, changes in the UI do not last", and one job, `hello`

**Why**

Three changes from Lab 1:

- **The plugins are part of the image.** `jenkins-plugin-cli` installs the pinned versions in `plugins.txt` (and the dependencies they need) while the image is built.  
  Every container from this image has the same plugins.
- **`runSetupWizard=false`**: there is nothing to click.
- **`CASC_JENKINS_CONFIG=/casc`**: at start, JCasC reads every YAML file there and applies it: the security realm with one user, the authorization ("logged-in users can do anything", nothing for anonymous), the system message, the executors, the URL, and the `jobs:` section, which the Job DSL plugin turns into real jobs.

---

## Step 3: What is installed

**Do**

    docker compose exec jenkins jenkins-plugin-cli --list | head -20
    docker compose exec jenkins sh -c 'ls /var/jenkins_home/plugins/*.jpi | wc -l'
    curl -s -u "admin:$(cat ../lab-env/secrets/admin_password)" localhost:8085/api/json \
      | jq '{description, numExecutors, jobs: [.jobs[].name]}'

**Expect**

- `Installed plugins:` and an alphabetical list with versions; about 75 in total (8 you chose, the rest their dependencies)
- `"numExecutors": 2`, `"jobs": ["hello"]`

**Why**

The API returns what the UI shows, as JSON: everything in these labs can be checked from a terminal.  
Fewer plugins than Lab 1's 94: only what this Jenkins needs.  
Every plugin is code running inside Jenkins with full access, and each one has to be kept up to date (Lab 11): fewer is better.

---

## Step 4: Change it by hand

**Do**

In the UI:

1. **Manage Jenkins** > **System**: change **System Message** to `changed by hand`, **# of executors** to `5`, **Save**.
2. **New Item** > `clicked`, **Pipeline**, any script, **Save**.

Check the banner and the dashboard.  
Then **Manage Jenkins** > **Configuration as Code** > **Reload existing configuration**.

**Expect**

- before the reload: your message, 5 executors, two jobs
- after it: the banner from `jenkins.yaml` again, 2 executors; both jobs still listed

**Why**

A reload (or a restart) applies the YAML again, and a setting the YAML manages is put back.  
That is the point: the files are the truth, the UI is only a view.  
`clicked` stays, because JCasC only manages what it defines; it does not delete what it does not know.  
The next step shows what really happens to it.

---

## Step 5: Throw it away, and get it back

**Do**

    docker compose down --volumes
    docker compose up -d

Log in again (same password), and run `hello` (**Build Now**).

**Expect**

- the banner, 2 executors, and only `hello`: `clicked` is gone
- `hello` `#1`: `Hello from <container ID>`, `Finished: SUCCESS`

**Why**

`JENKINS_HOME` is now disposable: an empty volume becomes the same Jenkins in seconds.  
What you lose is what was never in a file (`clicked`) and the build history.  
Every lab from here gets its own volume (`jenkins-home-03`, `-04`, ...), so each starts empty too: there is nothing to migrate between labs, because everything is in that lab's files.

---

## Step 6: Change the password

**Do**

    openssl rand -hex 12 > ../lab-env/secrets/admin_password
    docker compose up -d --force-recreate
    curl -s -o /dev/null -w '%{http_code}\n' -u "admin:$(cat ../lab-env/secrets/admin_password)" \
      localhost:8085/api/json          # repeat until 200

**Expect**

- `200` with the new password; the old one gets `401`

**Why**

Rotating a secret is "change the file, restart": no clicking, no copy of the old password anywhere.  
The same works for every credential Jenkins uses in the next labs.

---

## End of Lab 2: checkpoint

- [ ] `docker compose down --volumes && docker compose up -d` gives back the
      same Jenkins, with `hello`
- [ ] `git status` in this repository shows no password anywhere

## Cleanup

Leave it running, or `docker compose down`: Lab 3 replaces it anyway.

**Stopping here for good?** From this folder:

    ../lab-env/cleanup.sh

It removes everything the labs created so far: containers, volumes, Lab 10's Kubernetes release, every image the labs built or pulled, the build cache, `../items-repo` and the other working copies, and `../lab-env/secrets/`.  
It ends with a check that should print nothing.  
To come back, start again from a lab's **Bootstrap**.

---

## Troubleshooting

| Symptom | Check |
|---|---|
| Jenkins exits at start, `ConfiguratorException` in the log | A typo in `casc/*.yaml`: the log names the line or the unknown attribute |
| Login fails with the password from the file | The file changed after the container started: `docker compose up -d --force-recreate` |
| `secret "admin_password" ... no such file` | Step 1 was skipped, or run from another folder |
| `WARNING ... entry for admin ... duplicates one seen earlier` | Harmless: JCasC created the user while Jenkins was starting |
| The build fails at `jenkins-plugin-cli` | A version in `plugins.txt` that does not exist or needs a newer Jenkins: the error names the plugin |
| A job added to `casc/` does not appear after a restart of an old home | Start from an empty home, as each lab does (`docker compose down --volumes`) |

## Done when you can, without looking

- [ ] explain where plugins, settings, jobs and secrets each come from
- [ ] pin a plugin version, and rebuild the image
- [ ] predict what a JCasC reload keeps and what it puts back
- [ ] rebuild Jenkins from nothing and get the same result

## Stretch ideas

- **Manage Jenkins** > **Configuration as Code** > **View Configuration**: JCasC exports the whole running config as YAML.  
  Compare it with `jenkins.yaml`: how much of it are defaults?
- Add `systemMessage` with an environment variable (`"${LAB_NAME:-jenkins-lab}"`), and set `LAB_NAME` in `compose.yaml`.
