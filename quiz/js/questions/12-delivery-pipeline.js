// Lab 12: A delivery pipeline
window.Quiz.questionData.push({
  "id": "delivery-pipeline",
  "title": "Lab 12: A delivery pipeline",
  "short": "Delivery",
  "description": "Test, build, scan, push, deploy by commit, approvals, GitHub Actions.",
  "questions": [
    {
      "type": "mcq",
      "difficulty": "Intermediate",
      "assessmentArea": "repo-recall",
      "category": "Scan",
      "source": "12-delivery-pipeline/README.md",
      "prompt": "Lab 12’s first scan fails with 35 findings. Where are they?",
      "options": [
        "In the npm bundled with the `node:22-alpine` base image, under `usr/local/lib/node_modules/npm`",
        "In the app’s own dependencies",
        "In Alpine’s OS packages",
        "In the Jenkins agent image"
      ],
      "correct": 0,
      "explanation": "The app runs with `node server.js`; npm is needed to install, not to run. Removing it from the final image fixes the scan."
    },
    {
      "type": "mcq",
      "difficulty": "Intermediate",
      "assessmentArea": "artifact-application",
      "category": "Scan",
      "source": "12-delivery-pipeline/app-changes/Jenkinsfile",
      "prompt": "What makes this scan fail the build?",
      "code": "docker run --rm \\\n  -v /var/run/docker.sock:/var/run/docker.sock \\\n  -v jenkins-lab-trivy-cache:/root/.cache \\\n  aquasec/trivy:0.77.0 image --quiet \\\n  --severity HIGH,CRITICAL --ignore-unfixed --exit-code 1 \\\n  \"$IMAGE:$TAG\"",
      "options": [
        "`--exit-code 1` when a HIGH or CRITICAL finding with a fix exists",
        "`--quiet` on any finding",
        "`--ignore-unfixed` on unfixed findings",
        "The cache volume on the first run"
      ],
      "correct": 0,
      "explanation": "`--ignore-unfixed` skips what nobody can fix yet: a rule you cannot satisfy gets switched off."
    },
    {
      "type": "tf",
      "difficulty": "Intermediate",
      "assessmentArea": "fundamentals",
      "category": "Fixed version",
      "source": "12-delivery-pipeline/README.md",
      "prompt": "When Trivy lists two vulnerabilities in a package, the right upgrade is the newest version that fixes all of them, not the first fixed version listed.",
      "correct": true,
      "explanation": "lodash 4.17.20 had fixes in 4.17.21 and 4.18.0; the lab moved to 4.18.1."
    },
    {
      "type": "mcq",
      "difficulty": "Advanced",
      "assessmentArea": "fundamentals",
      "category": "Approvals",
      "source": "12-delivery-pipeline/README.md",
      "prompt": "Why does Lab 12 use `agent none` at the top and no agent on the `Approve prod` stage?",
      "options": [
        "A build waiting for a person holds no executor",
        "The `input` step cannot run on an agent",
        "To run the approval on the controller’s executors",
        "To skip the approval on branches"
      ],
      "correct": 0,
      "explanation": "Lab 7’s pipeline held its agent while it waited; waiting can take days."
    },
    {
      "type": "mcq",
      "difficulty": "Intermediate",
      "assessmentArea": "fundamentals",
      "category": "Deploy by commit",
      "source": "12-delivery-pipeline/README.md",
      "prompt": "What does the `Deploy to dev` stage actually change?",
      "options": [
        "One line in `environments/dev/items.yaml` in the deploy repo, as a commit",
        "The running containers, with `docker run`",
        "A Kubernetes Deployment, with `kubectl apply`",
        "The registry tag `dev`"
      ],
      "correct": 0,
      "explanation": "A GitOps tool reads the deploy repo and makes the cluster match. Every deployment has an author, a time and a diff."
    },
    {
      "type": "command",
      "difficulty": "Easy",
      "assessmentArea": "fundamentals",
      "category": "Rollback",
      "source": "12-delivery-pipeline/README.md",
      "prompt": "In `../deploy-repo`, roll back the last deployment and publish it.",
      "placeholder": "git ...",
      "acceptedAnswers": [
        "git revert --no-edit HEAD && git push",
        "git revert HEAD --no-edit && git push",
        "git revert --no-edit HEAD; git push"
      ],
      "canonicalAnswer": "git revert --no-edit HEAD && git push",
      "explanation": "A rollback is a commit, like a deployment: no rebuild, no Jenkins involved."
    },
    {
      "type": "tf",
      "difficulty": "Intermediate",
      "assessmentArea": "fundamentals",
      "category": "Promotion",
      "source": "12-delivery-pipeline/README.md",
      "prompt": "Prod gets a new image built from the same commit after the approval.",
      "correct": false,
      "explanation": "Build once, promote the same image: prod gets the tag dev ran (`1.0.3`), not a rebuild."
    },
    {
      "type": "match",
      "difficulty": "Intermediate",
      "assessmentArea": "fundamentals",
      "category": "GitHub Actions",
      "source": "12-delivery-pipeline/app-changes/github-actions-delivery.yml",
      "prompt": "Match each Jenkins idea with its GitHub Actions counterpart:",
      "pairs": [
        {
          "left": "Jenkinsfile",
          "right": "`.github/workflows/*.yml`"
        },
        {
          "left": "when { branch 'main' }",
          "right": "`if: github.ref == 'refs/heads/main'`"
        },
        {
          "left": "input with submitter",
          "right": "An environment with required reviewers"
        },
        {
          "left": "withCredentials",
          "right": "`secrets.*` in `env`"
        },
        {
          "left": "disableConcurrentBuilds()",
          "right": "`concurrency:`"
        },
        {
          "left": "BUILD_NUMBER",
          "right": "`github.run_number`"
        }
      ],
      "explanation": "The ideas carry over; who runs the machinery differs."
    },
    {
      "type": "artifact",
      "difficulty": "Advanced",
      "assessmentArea": "artifact-application",
      "category": "Artifact authoring",
      "source": "12-delivery-pipeline/app-changes/Jenkinsfile",
      "prompt": "Write a declarative pipeline skeleton: `agent none`; a stage `Build and deliver` on an agent labelled `docker` with nested stages `Test`, `Build`, `Scan`, `Push`; then `Approve prod` (an `input` only `admin` can answer, no agent) and `Deploy to prod` (agent `docker`), both only on `main`.",
      "placeholder": "pipeline {\n    ...\n}",
      "checks": [
        {
          "label": "agent none at the top",
          "pattern": "pipeline\\s*\\{\\s*agent\\s+none"
        },
        {
          "label": "A parent stage with its own docker agent",
          "pattern": "stage\\(\\s*'Build and deliver'\\s*\\)\\s*\\{\\s*agent\\s*\\{\\s*label\\s+'docker'"
        },
        {
          "label": "Nested stages",
          "pattern": "stages\\s*\\{[\\s\\S]*stage\\(\\s*'Test'[\\s\\S]*stage\\(\\s*'Build'[\\s\\S]*stage\\(\\s*'Scan'[\\s\\S]*stage\\(\\s*'Push'"
        },
        {
          "label": "An approval stage",
          "pattern": "stage\\(\\s*'Approve prod'\\s*\\)"
        },
        {
          "label": "input with submitter admin",
          "pattern": "input[\\s\\S]*submitter:\\s*'admin'"
        },
        {
          "label": "Only on main",
          "pattern": "when\\s*\\{\\s*branch\\s+'main'"
        },
        {
          "label": "A prod deploy stage on docker",
          "pattern": "stage\\(\\s*'Deploy to prod'\\s*\\)[\\s\\S]*agent\\s*\\{\\s*label\\s+'docker'"
        }
      ],
      "canonicalAnswer": "pipeline {\n    agent none\n    stages {\n        stage('Build and deliver') {\n            agent { label 'docker' }\n            stages {\n                stage('Test') { steps { nodeTest() } }\n                stage('Build') { steps { sh 'docker build -t $IMAGE:$TAG .' } }\n                stage('Scan') { steps { sh 'trivy image --exit-code 1 $IMAGE:$TAG' } }\n                stage('Push') {\n                    when { branch 'main' }\n                    steps { sh 'docker push $IMAGE:$TAG' }\n                }\n            }\n        }\n        stage('Approve prod') {\n            when { branch 'main' }\n            steps {\n                input message: \"Deploy ${env.TAG} to prod?\", ok: 'Deploy', submitter: 'admin'\n            }\n        }\n        stage('Deploy to prod') {\n            when { branch 'main' }\n            agent { label 'docker' }\n            steps { deployTo('prod') }\n        }\n    }\n}",
      "explanation": "One agent for the work, none for the wait, one again for the deploy."
    },
    {
      "type": "tf",
      "difficulty": "Easy",
      "assessmentArea": "fundamentals",
      "category": "Approvals",
      "source": "12-delivery-pipeline/README.md",
      "prompt": "An ABORTED prod approval means the code was broken.",
      "correct": false,
      "explanation": "The decision was \"not now\": dev runs what main produced, prod what someone approved."
    }
  ]
});
