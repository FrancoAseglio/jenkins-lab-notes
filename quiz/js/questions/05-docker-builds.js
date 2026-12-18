// Lab 5: Docker builds
window.Quiz.questionData.push({
  "id": "docker-builds",
  "title": "Lab 5: Docker builds",
  "short": "Docker builds",
  "description": "Tests in a container, images tagged by build number, the Docker socket.",
  "questions": [
    {
      "type": "mcq",
      "difficulty": "Intermediate",
      "assessmentArea": "artifact-application",
      "category": "Docker agent",
      "source": "05-docker-builds/app-changes/Jenkinsfile",
      "prompt": "What does `reuseNode true` do here?",
      "code": "stage('Test') {\n    agent {\n        docker {\n            image 'node:22-alpine'\n            reuseNode true\n        }\n    }\n    steps { sh 'npm ci' }\n}",
      "options": [
        "Runs the container on the same agent and workspace as the rest of the pipeline",
        "Reuses the same container for every build",
        "Keeps the container running after the stage",
        "Pulls the image only once a day"
      ],
      "correct": 0,
      "explanation": "Without it the stage may get another node and another workspace. The workspace is mounted with `--volumes-from`."
    },
    {
      "type": "tf",
      "difficulty": "Intermediate",
      "assessmentArea": "fundamentals",
      "category": "Docker agent",
      "source": "05-docker-builds/README.md",
      "prompt": "With `agent { docker { image 'node:22-alpine' } }`, the agent itself needs Docker but not Node.js.",
      "correct": true,
      "explanation": "The tools come with the image, chosen in the Jenkinsfile next to the code that needs them."
    },
    {
      "type": "mcq",
      "difficulty": "Advanced",
      "assessmentArea": "repo-recall",
      "category": "npm cache",
      "source": "05-docker-builds/README.md",
      "prompt": "Why does the Test stage set `npm_config_cache` to a folder in the workspace?",
      "options": [
        "The container runs as the agent’s user, which has no writable home in the image",
        "To share the cache between all agents",
        "npm refuses to run without a cache setting",
        "To make the image smaller"
      ],
      "correct": 0,
      "explanation": "Without it: `EACCES ... /.npm`. (And the cache must then be kept out of the image: `.dockerignore`.)"
    },
    {
      "type": "tf",
      "difficulty": "Intermediate",
      "assessmentArea": "fundamentals",
      "category": "Tags",
      "source": "05-docker-builds/README.md",
      "prompt": "With `TAG = \"1.0.${BUILD_NUMBER}\"`, a failed build 1 means the first image is `1.0.2` and there is never a `1.0.1`.",
      "correct": true,
      "explanation": "Versions must be unique, not consecutive: a failed build uses up its number too."
    },
    {
      "type": "mcq",
      "difficulty": "Advanced",
      "assessmentArea": "fundamentals",
      "category": "Docker socket",
      "source": "05-docker-builds/README.md",
      "prompt": "Why is mounting `/var/run/docker.sock` into an agent \"root on the host\"?",
      "options": [
        "Whoever talks to the daemon can start any container, mount any folder and exec into any container",
        "The socket file is owned by root",
        "Docker builds always run as root",
        "The socket exposes the host’s SSH keys"
      ],
      "correct": 0,
      "explanation": "Lab 5, Step 5 runs `docker exec jenkins-lab-jenkins-1 ls /var/jenkins_home/secrets` from a build and lists `master.key`."
    },
    {
      "type": "mcq",
      "difficulty": "Advanced",
      "assessmentArea": "repo-recall",
      "category": "Socket permissions",
      "source": "05-docker-builds/README.md",
      "prompt": "Why does Lab 5 add `jenkins` to the socket’s group in the agent’s entrypoint instead of using Compose `group_add`?",
      "options": [
        "`group_add` applies to the container’s first process; builds arrive in new SSH sessions that read `/etc/group`",
        "`group_add` is not supported on Docker Desktop",
        "The socket’s group changes at every start",
        "Compose cannot add groups to images built from Dockerfiles"
      ],
      "correct": 0,
      "explanation": "Symptom without it: `permission denied while trying to connect to the docker API` in the build."
    },
    {
      "type": "match",
      "difficulty": "Intermediate",
      "assessmentArea": "fundamentals",
      "category": "Alternatives",
      "source": "05-docker-builds/README.md",
      "prompt": "Match each way to build images with what it avoids or needs:",
      "pairs": [
        {
          "left": "A mounted Docker socket",
          "right": "Simple, but gives builds root on the host"
        },
        {
          "left": "Rootless Docker / remote BuildKit",
          "right": "A daemon that is not root, or not on the agent at all"
        },
        {
          "left": "Kaniko, Buildah",
          "right": "Daemonless builders, run inside a throwaway pod"
        },
        {
          "left": "Builds only for trusted branches",
          "right": "Limits who can reach the socket at all"
        }
      ],
      "explanation": "From simplest to strongest; Lab 10’s pod agents have no socket on purpose."
    },
    {
      "type": "command",
      "difficulty": "Intermediate",
      "assessmentArea": "repo-recall",
      "category": "Verify",
      "source": "05-docker-builds/README.md",
      "prompt": "Without starting the app (it needs MongoDB), print the `APP_VERSION` baked into `localhost:5002/items-app:1.0.1`.",
      "placeholder": "docker run ...",
      "acceptedAnswers": [
        "docker run --rm --entrypoint printenv localhost:5002/items-app:1.0.1 APP_VERSION"
      ],
      "canonicalAnswer": "docker run --rm --entrypoint printenv localhost:5002/items-app:1.0.1 APP_VERSION",
      "explanation": "Overriding the entrypoint reads the image’s environment without running `node server.js`."
    },
    {
      "type": "tf",
      "difficulty": "Easy",
      "assessmentArea": "fundamentals",
      "category": "Tags",
      "source": "05-docker-builds/README.md",
      "prompt": "The pipeline also pushes a `latest` tag, so that rollbacks are easy.",
      "correct": false,
      "explanation": "`latest` says nothing about what is inside. Rolling back is choosing an older version tag."
    }
  ]
});
