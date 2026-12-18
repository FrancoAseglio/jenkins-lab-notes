// Lab 3: A first pipeline from Git
window.Quiz.questionData.push({
  "id": "first-pipeline",
  "title": "Lab 3: A first pipeline from Git",
  "short": "First pipeline",
  "description": "A Jenkinsfile from SCM, stages and post, polling, a red build, Replay.",
  "questions": [
    {
      "type": "mcq",
      "difficulty": "Easy",
      "assessmentArea": "repo-recall",
      "category": "Networking",
      "source": "03-first-pipeline/README.md",
      "prompt": "Inside the Compose network, which URL does Jenkins use to clone the app?",
      "options": [
        "http://gitea:3000/jenkins-lab/items.git",
        "http://localhost:3301/jenkins-lab/items.git",
        "http://jenkins:8080/items.git",
        "git@github.com:jenkins-lab/items.git"
      ],
      "correct": 0,
      "explanation": "Containers reach each other by service name and container port. `localhost:3301` is how your Mac reaches Gitea."
    },
    {
      "type": "tf",
      "difficulty": "Intermediate",
      "assessmentArea": "fundamentals",
      "category": "Credentials",
      "source": "03-first-pipeline/README.md",
      "prompt": "The job definition refers to the Gitea password by a credential ID (`gitea`), never by the password itself.",
      "correct": true,
      "explanation": "Jobs and Jenkinsfiles name credential IDs; the secret is stored once, encrypted, and set from a Docker secret by JCasC."
    },
    {
      "type": "mcq",
      "difficulty": "Intermediate",
      "assessmentArea": "fundamentals",
      "category": "Polling",
      "source": "03-first-pipeline/README.md",
      "prompt": "Why did Lab 3’s first build have to be started by hand, although the Jenkinsfile has `pollSCM`?",
      "options": [
        "Triggers in a Jenkinsfile are registered only after a build has read it",
        "Polling starts only after 10 minutes",
        "Gitea blocks polling for new repos",
        "The first build of a job is always manual"
      ],
      "correct": 0,
      "explanation": "Jenkins learns about triggers (and parameters) by running the Jenkinsfile. The same applies after JCasC re-creates the job at a restart."
    },
    {
      "type": "match",
      "difficulty": "Intermediate",
      "assessmentArea": "artifact-application",
      "category": "Jenkinsfile",
      "source": "03-first-pipeline/app-changes/Jenkinsfile",
      "prompt": "Match each part of Lab 3’s Jenkinsfile with what it does:",
      "pairs": [
        {
          "left": "timestamps()",
          "right": "A time on every log line"
        },
        {
          "left": "buildDiscarder(logRotator(numToKeepStr: '10'))",
          "right": "Keep only the last 10 builds"
        },
        {
          "left": "pollSCM('* * * * *')",
          "right": "Check Git every minute and build on a new commit"
        },
        {
          "left": "cleanWs()",
          "right": "Empty the workspace after the build"
        },
        {
          "left": "git archive --format=tar.gz -o items-src.tgz HEAD",
          "right": "Pack exactly what is committed"
        }
      ],
      "explanation": "`git archive` replaced `tar` because tar read a folder it was writing into: \"file changed as we read it\"."
    },
    {
      "type": "mcq",
      "difficulty": "Intermediate",
      "assessmentArea": "fundamentals",
      "category": "Red builds",
      "source": "03-first-pipeline/README.md",
      "prompt": "A step exits non-zero in the `Check` stage. What happens next?",
      "options": [
        "The stage fails, later stages are skipped, and `post { failure }` and `post { always }` run",
        "Jenkins retries the step three times",
        "The remaining stages run, and the build is marked unstable",
        "The build waits for someone to approve it"
      ],
      "correct": 0,
      "explanation": "Read a red build from the first error up; later errors are usually its consequences."
    },
    {
      "type": "tf",
      "difficulty": "Easy",
      "assessmentArea": "fundamentals",
      "category": "Replay",
      "source": "03-first-pipeline/README.md",
      "prompt": "Replay saves the edited Jenkinsfile to Git so the next build uses it.",
      "correct": false,
      "explanation": "Replay runs an edited copy once. Git is unchanged; copy what works into a commit."
    },
    {
      "type": "command",
      "difficulty": "Easy",
      "assessmentArea": "fundamentals",
      "category": "Git",
      "source": "03-first-pipeline/README.md",
      "prompt": "In `../items-repo`, undo the last commit with a new commit, without opening an editor.",
      "placeholder": "git ...",
      "acceptedAnswers": [
        "git revert --no-edit HEAD",
        "git revert HEAD --no-edit"
      ],
      "canonicalAnswer": "git revert --no-edit HEAD",
      "explanation": "A fix is a commit like any other: the history keeps both, and the next build is green."
    },
    {
      "type": "mcq",
      "difficulty": "Easy",
      "assessmentArea": "fundamentals",
      "category": "Job types",
      "source": "03-first-pipeline/README.md",
      "prompt": "Which kind of job has no Jenkinsfile, only shell steps typed into web forms?",
      "options": [
        "Freestyle",
        "Declarative pipeline",
        "Scripted pipeline",
        "Multibranch pipeline"
      ],
      "correct": 0,
      "explanation": "Freestyle jobs still run in many companies; new pipelines are written declaratively, in a Jenkinsfile."
    },
    {
      "type": "command",
      "difficulty": "Easy",
      "assessmentArea": "repo-recall",
      "category": "Start",
      "source": "03-first-pipeline/README.md",
      "prompt": "From a lab’s directory, build its images and start its services, removing containers that are no longer in its Compose file.",
      "placeholder": "docker compose ...",
      "acceptedAnswers": [
        "docker compose up -d --build --remove-orphans",
        "docker compose up --detach --build --remove-orphans",
        "docker compose up -d --remove-orphans --build"
      ],
      "canonicalAnswer": "docker compose up -d --build --remove-orphans",
      "explanation": "`--build` rebuilds the lab’s controller and agent images; `--remove-orphans` drops services an earlier lab had."
    }
  ]
});
