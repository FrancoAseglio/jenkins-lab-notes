// Lab 1: Jenkins in Docker, by hand
window.Quiz.questionData.push({
  "id": "local-jenkins",
  "title": "Lab 1: Jenkins in Docker, by hand",
  "short": "Local Jenkins",
  "description": "The setup wizard, JENKINS_HOME, a first pipeline on the controller.",
  "questions": [
    {
      "type": "command",
      "difficulty": "Easy",
      "assessmentArea": "repo-recall",
      "category": "Unlock",
      "source": "01-local-jenkins/README.md",
      "prompt": "Print the setup wizard’s unlock password from the running `jenkins` service.",
      "placeholder": "docker compose ...",
      "acceptedAnswers": [
        "docker compose exec jenkins cat /var/jenkins_home/secrets/initialAdminPassword",
        "docker compose exec -T jenkins cat /var/jenkins_home/secrets/initialAdminPassword"
      ],
      "canonicalAnswer": "docker compose exec jenkins cat /var/jenkins_home/secrets/initialAdminPassword",
      "explanation": "The same password is printed in the log at first start. The file is deleted once the wizard is done."
    },
    {
      "type": "mcq",
      "difficulty": "Easy",
      "assessmentArea": "fundamentals",
      "category": "Unlock",
      "source": "01-local-jenkins/README.md",
      "prompt": "Why does the setup wizard ask for a password read from the container’s files?",
      "options": [
        "So whoever opens the page first does not own your Jenkins: only someone who can read its files can",
        "To check the licence",
        "To encrypt the plugins",
        "To prove the browser supports JavaScript"
      ],
      "correct": 0,
      "explanation": "Reading the file proves access to the machine. A Jenkins left at the wizard on a public port is anyone’s."
    },
    {
      "type": "match",
      "difficulty": "Intermediate",
      "assessmentArea": "fundamentals",
      "category": "JENKINS_HOME",
      "source": "01-local-jenkins/README.md",
      "prompt": "Match each part of `JENKINS_HOME` with what it holds:",
      "pairs": [
        {
          "left": "config.xml",
          "right": "The system configuration"
        },
        {
          "left": "jobs/",
          "right": "One folder per job, with its config and build history"
        },
        {
          "left": "plugins/",
          "right": "The plugins’ code"
        },
        {
          "left": "users/",
          "right": "The users of the built-in user database"
        },
        {
          "left": "secrets/master.key",
          "right": "The key that encrypts every stored credential"
        }
      ],
      "explanation": "Backing up Jenkins means backing up this folder (Lab 11). `master.key` makes the backup as sensitive as the secrets."
    },
    {
      "type": "tf",
      "difficulty": "Easy",
      "assessmentArea": "repo-recall",
      "category": "Built-in node",
      "source": "01-local-jenkins/README.md",
      "prompt": "In Lab 1, the console of `hello` says `Running on Jenkins`: the build runs on the controller itself.",
      "correct": true,
      "explanation": "`agent any` and only the built-in node available: the build runs in the controller’s container, as its user."
    },
    {
      "type": "mcq",
      "difficulty": "Intermediate",
      "assessmentArea": "fundamentals",
      "category": "Built-in node",
      "source": "01-local-jenkins/README.md",
      "prompt": "Lab 1, Step 5 adds `sh 'ls $JENKINS_HOME/secrets'` to `hello`. What does it show, and why does it matter?",
      "options": [
        "`master.key` and other keys: any build on the controller can read and change Jenkins’ secrets",
        "Nothing: builds cannot see JENKINS_HOME",
        "`Permission denied`: the sandbox blocks it",
        "Only the unlock password"
      ],
      "correct": 0,
      "explanation": "Whoever can edit a job on a controller with executors owns Jenkins. Lab 4 moves builds to agents."
    },
    {
      "type": "tf",
      "difficulty": "Easy",
      "assessmentArea": "fundamentals",
      "category": "Volumes",
      "source": "01-local-jenkins/README.md",
      "prompt": "`docker compose restart` keeps the jobs and plugins, because `JENKINS_HOME` is a named volume.",
      "correct": true,
      "explanation": "The container is disposable; the volume is not. `down --volumes` is what loses everything."
    },
    {
      "type": "tf",
      "difficulty": "Intermediate",
      "assessmentArea": "repo-recall",
      "category": "Volumes",
      "source": "01-local-jenkins/README.md",
      "prompt": "After `docker compose down --volumes` and `up -d`, Lab 1’s Jenkins comes back with its plugins, but without the `hello` job.",
      "correct": false,
      "explanation": "Everything was in the volume: the wizard starts again, with no plugins, no admin and no job. Lab 2 fixes this with files."
    },
    {
      "type": "mcq",
      "difficulty": "Easy",
      "assessmentArea": "repo-recall",
      "category": "Ports",
      "source": "01-local-jenkins/README.md",
      "prompt": "Why do the labs publish Jenkins on `127.0.0.1:8085`?",
      "options": [
        "Only your Mac can reach it, and 8080 is often taken by another Jenkins or lab",
        "Jenkins refuses to listen on 8080 in Docker",
        "Port 8085 is Jenkins’ HTTPS port",
        "Docker Desktop reserves 8080"
      ],
      "correct": 0,
      "explanation": "Binding to 127.0.0.1 keeps the lab off your network; 8085 avoids clashes with a Homebrew Jenkins on 8080."
    }
  ]
});
