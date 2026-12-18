// Lab 11: Security and maintenance
window.Quiz.questionData.push({
  "id": "security-maintenance",
  "title": "Lab 11: Security and maintenance",
  "short": "Security",
  "description": "A permission matrix, script approval, backup and restore, updates.",
  "questions": [
    {
      "type": "match",
      "difficulty": "Intermediate",
      "assessmentArea": "repo-recall",
      "category": "Matrix",
      "source": "11-security-maintenance/casc/jenkins.yaml",
      "prompt": "Match each Lab 11 user with what the matrix lets them do:",
      "pairs": [
        {
          "left": "admin",
          "right": "Everything: Overall/Administer"
        },
        {
          "left": "dev",
          "right": "Read, build, cancel and replay"
        },
        {
          "left": "viewer",
          "right": "Read jobs and builds only"
        },
        {
          "left": "anonymous",
          "right": "Nothing: 403"
        }
      ],
      "explanation": "`globalMatrix` grants nothing unless a line says so."
    },
    {
      "type": "mcq",
      "difficulty": "Advanced",
      "assessmentArea": "fundamentals",
      "category": "Replay",
      "source": "11-security-maintenance/README.md",
      "prompt": "Why is `Run/Replay` a sensitive permission?",
      "options": [
        "Replay runs any pipeline code, without a commit or review, with the job’s credentials",
        "It lets the user restart Jenkins",
        "It deletes the build history",
        "It bypasses the sandbox"
      ],
      "correct": 0,
      "explanation": "Give it to the people you would let push to `main`."
    },
    {
      "type": "tf",
      "difficulty": "Advanced",
      "assessmentArea": "fundamentals",
      "category": "Script approval",
      "source": "11-security-maintenance/README.md",
      "prompt": "Approving one rejected signature in In-process Script Approval usually makes the script work.",
      "correct": false,
      "explanation": "The script then asks for the next call (`getNumExecutors` after `Jenkins.get`), and each approval applies to every pipeline for ever."
    },
    {
      "type": "mcq",
      "difficulty": "Advanced",
      "assessmentArea": "fundamentals",
      "category": "Script approval",
      "source": "11-security-maintenance/README.md",
      "prompt": "A pipeline needs a call the sandbox rejects. What is usually the right fix?",
      "options": [
        "Move the code into a reviewed, trusted library step, or use a plugin step that does it",
        "Approve the signature in the UI",
        "Turn the sandbox off for the job",
        "Run the build on the controller"
      ],
      "correct": 0,
      "explanation": "If an approval is unavoidable, put it in JCasC (`security.scriptApproval.approvedSignatures`), where it is reviewed."
    },
    {
      "type": "mcq",
      "difficulty": "Intermediate",
      "assessmentArea": "repo-recall",
      "category": "Backup",
      "source": "11-security-maintenance/README.md",
      "prompt": "Which folders does Lab 11’s backup leave out, and why is that safe?",
      "options": [
        "`workspace`, `caches`, `war`, `plugins`, `.cache`: rebuilt by builds or brought back by the image",
        "`jobs` and `users`: they are in JCasC",
        "`secrets`: it is too sensitive to back up",
        "Nothing: a backup must be the whole folder"
      ],
      "correct": 0,
      "explanation": "The backup goes from 143 MB to under 1 MB and keeps what matters: jobs, history, users, credentials and `secrets/`."
    },
    {
      "type": "tf",
      "difficulty": "Intermediate",
      "assessmentArea": "fundamentals",
      "category": "Backup",
      "source": "11-security-maintenance/README.md",
      "prompt": "A `JENKINS_HOME` backup that includes `secrets/` must be stored as carefully as the credentials themselves.",
      "correct": true,
      "explanation": "With `master.key` and the encrypted XML, every credential can be decrypted."
    },
    {
      "type": "mcq",
      "difficulty": "Intermediate",
      "assessmentArea": "repo-recall",
      "category": "Restore",
      "source": "11-security-maintenance/README.md",
      "prompt": "Why does the restore run `chown -R 1000:1000` on the volume?",
      "options": [
        "Jenkins runs as UID 1000 in the container; files owned by root would stop it from starting",
        "To make the files read-only",
        "To match the agent’s user",
        "Docker volumes require it"
      ],
      "correct": 0,
      "explanation": "The tar ran as root in a helper container."
    },
    {
      "type": "command",
      "difficulty": "Intermediate",
      "assessmentArea": "repo-recall",
      "category": "Updates",
      "source": "11-security-maintenance/README.md",
      "prompt": "List the available updates for the pinned plugins, from inside the running `jenkins` service.",
      "placeholder": "docker compose exec jenkins ...",
      "acceptedAnswers": [
        "docker compose exec jenkins jenkins-plugin-cli --available-updates --output txt --plugin-file /usr/share/jenkins/ref/plugins.txt",
        "docker compose exec jenkins jenkins-plugin-cli --available-updates --plugin-file /usr/share/jenkins/ref/plugins.txt",
        "docker compose exec jenkins jenkins-plugin-cli --plugin-file /usr/share/jenkins/ref/plugins.txt --available-updates"
      ],
      "canonicalAnswer": "docker compose exec jenkins jenkins-plugin-cli --available-updates --output txt --plugin-file /usr/share/jenkins/ref/plugins.txt",
      "explanation": "An update is then a change to `plugins.txt`, a rebuild and a test, with the backup as the way back."
    },
    {
      "type": "artifact",
      "difficulty": "Advanced",
      "assessmentArea": "artifact-application",
      "category": "Artifact authoring",
      "source": "11-security-maintenance/casc/jenkins.yaml",
      "prompt": "Write a JCasC `authorizationStrategy` with `globalMatrix`: `admin` gets `Overall/Administer`; `viewer` gets `Overall/Read` and `Job/Read`.",
      "placeholder": "authorizationStrategy:\n  ...",
      "checks": [
        {
          "label": "Uses globalMatrix",
          "pattern": "globalMatrix:"
        },
        {
          "label": "Has an entries list",
          "pattern": "entries:"
        },
        {
          "label": "A user admin",
          "pattern": "-\\s*user:\\s*\\n\\s*name:\\s*[\"']?admin"
        },
        {
          "label": "admin is an administrator",
          "pattern": "Overall/Administer"
        },
        {
          "label": "A user viewer",
          "pattern": "name:\\s*[\"']?viewer"
        },
        {
          "label": "viewer can read jobs",
          "pattern": "Job/Read"
        }
      ],
      "canonicalAnswer": "authorizationStrategy:\n  globalMatrix:\n    entries:\n      - user:\n          name: admin\n          permissions:\n            - Overall/Administer\n      - user:\n          name: viewer\n          permissions:\n            - Overall/Read\n            - Job/Read",
      "explanation": "In a company the entries name groups from LDAP or SSO; `projectMatrix` adds permissions per folder."
    }
  ]
});
