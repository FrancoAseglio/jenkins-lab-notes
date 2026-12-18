// Lab 2: Jenkins as code
window.Quiz.questionData.push({
  "id": "jenkins-as-code",
  "title": "Lab 2: Jenkins as code",
  "short": "Jenkins as code",
  "description": "Plugins pinned in an image, JCasC, Job DSL, secrets as files.",
  "questions": [
    {
      "type": "match",
      "difficulty": "Intermediate",
      "assessmentArea": "fundamentals",
      "category": "Where things live",
      "source": "02-jenkins-as-code/README.md",
      "prompt": "Match each part of Lab 2’s Jenkins with where it is defined:",
      "pairs": [
        {
          "left": "Plugins and their versions",
          "right": "`controller/plugins.txt`, installed in the image"
        },
        {
          "left": "Settings, users, security",
          "right": "`casc/jenkins.yaml`, read by JCasC at start"
        },
        {
          "left": "The job `hello`",
          "right": "The `jobs:` section, turned into a job by Job DSL"
        },
        {
          "left": "The admin password",
          "right": "A Docker secret, `/run/secrets/admin_password`"
        },
        {
          "left": "No setup wizard",
          "right": "`-Djenkins.install.runSetupWizard=false`"
        }
      ],
      "explanation": "Every part of the server is a file in Git, except the secrets, which are files outside it."
    },
    {
      "type": "mcq",
      "difficulty": "Intermediate",
      "assessmentArea": "artifact-application",
      "category": "JCasC",
      "source": "02-jenkins-as-code/casc/jenkins.yaml",
      "prompt": "Where does JCasC get the value of `${admin_password}` in this snippet?",
      "code": "jenkins:\n  securityRealm:\n    local:\n      users:\n        - id: admin\n          password: \"${admin_password}\"",
      "options": [
        "From the file `/run/secrets/admin_password`, a Docker secret",
        "From an environment variable set in the Dockerfile",
        "From the Jenkins credentials store",
        "It is literally the string `${admin_password}`"
      ],
      "correct": 0,
      "explanation": "JCasC resolves `${name}` from `/run/secrets/<name>` (and from environment variables). The YAML can be shared; the password stays in `lab-env/secrets/`."
    },
    {
      "type": "tf",
      "difficulty": "Intermediate",
      "assessmentArea": "fundamentals",
      "category": "JCasC",
      "source": "02-jenkins-as-code/README.md",
      "prompt": "After **Reload existing configuration**, a job created by clicking in the UI disappears.",
      "correct": false,
      "explanation": "JCasC puts back what it manages (the message, the executors) but does not delete what it does not know. The clicked job goes only with the home (Step 5)."
    },
    {
      "type": "tf",
      "difficulty": "Easy",
      "assessmentArea": "repo-recall",
      "category": "JCasC",
      "source": "02-jenkins-as-code/README.md",
      "prompt": "A system message changed in the UI comes back to the YAML’s value at the next JCasC reload or restart.",
      "correct": true,
      "explanation": "That is why the banner says \"changes in the UI do not last\": the files are the truth."
    },
    {
      "type": "command",
      "difficulty": "Easy",
      "assessmentArea": "repo-recall",
      "category": "Secrets",
      "source": "02-jenkins-as-code/README.md",
      "prompt": "Make a random 24-character admin password in `../lab-env/secrets/admin_password`.",
      "placeholder": "openssl ...",
      "acceptedAnswers": [
        "openssl rand -hex 12 > ../lab-env/secrets/admin_password"
      ],
      "canonicalAnswer": "openssl rand -hex 12 > ../lab-env/secrets/admin_password",
      "explanation": "12 random bytes, hex-encoded: 24 characters. The folder is gitignored."
    },
    {
      "type": "mcq",
      "difficulty": "Intermediate",
      "assessmentArea": "fundamentals",
      "category": "Plugins",
      "source": "02-jenkins-as-code/README.md",
      "prompt": "Why install plugins in the image with `jenkins-plugin-cli` instead of the UI?",
      "options": [
        "Every container from the image has the same pinned plugins, and an update is a reviewed change to `plugins.txt`",
        "Plugins installed in the UI cannot be updated",
        "The UI installs only the latest LTS plugins",
        "It is the only way to install plugins without internet"
      ],
      "correct": 0,
      "explanation": "The wizard’s \"suggested plugins\" left no record of which versions you got. A pinned list does."
    },
    {
      "type": "artifact",
      "difficulty": "Advanced",
      "assessmentArea": "artifact-application",
      "category": "Artifact authoring",
      "source": "02-jenkins-as-code/controller/Dockerfile",
      "prompt": "Write a controller Dockerfile: Jenkins 2.580.3 LTS on Java 21, no setup wizard, and the plugins listed in `plugins.txt` installed at build time.",
      "placeholder": "# Dockerfile",
      "checks": [
        {
          "label": "Starts from the pinned Jenkins LTS image",
          "pattern": "^FROM\\s+jenkins/jenkins:2\\.580\\.3-lts-jdk21\\s*$"
        },
        {
          "label": "Turns the setup wizard off",
          "pattern": "runSetupWizard=false"
        },
        {
          "label": "Copies plugins.txt into the image",
          "pattern": "^COPY\\s+plugins\\.txt\\s+\\S+"
        },
        {
          "label": "Installs the plugins with jenkins-plugin-cli",
          "pattern": "^RUN\\s+jenkins-plugin-cli\\s+.*(--plugin-file|-f)\\s+\\S*plugins\\.txt"
        }
      ],
      "canonicalAnswer": "FROM jenkins/jenkins:2.580.3-lts-jdk21\nENV JAVA_OPTS=\"-Djenkins.install.runSetupWizard=false\"\nCOPY plugins.txt /usr/share/jenkins/ref/plugins.txt\nRUN jenkins-plugin-cli --plugin-file /usr/share/jenkins/ref/plugins.txt",
      "explanation": "Plugins in the image, settings in JCasC: the container needs nothing at start except its YAML and secrets."
    },
    {
      "type": "mcq",
      "difficulty": "Intermediate",
      "assessmentArea": "repo-recall",
      "category": "Disposable home",
      "source": "02-jenkins-as-code/README.md",
      "prompt": "Why does every lab from Lab 3 on get its own Jenkins home volume (`jenkins-home-03`, ...)?",
      "options": [
        "Each lab’s Jenkins is rebuilt from that lab’s files, so it starts empty and has nothing to migrate",
        "Jenkins cannot reuse a volume after an upgrade",
        "Docker limits a volume to one container image",
        "To keep build numbers growing across labs"
      ],
      "correct": 0,
      "explanation": "With everything in files, a home is disposable. (The price: build numbers start at 1 again, which Lab 6 points out.)"
    }
  ]
});
