// Lab 6: Tests and artifacts
window.Quiz.questionData.push({
  "id": "tests-artifacts",
  "title": "Lab 6: Tests and artifacts",
  "short": "Tests and artifacts",
  "description": "Parallel stages, JUnit reports, artifacts, stash, timeout and retry.",
  "questions": [
    {
      "type": "mcq",
      "difficulty": "Intermediate",
      "assessmentArea": "artifact-application",
      "category": "Test reports",
      "source": "06-tests-artifacts/app-changes/Jenkinsfile",
      "prompt": "Why is `junit` in `post { always }` of the Test stage, not in its `steps`?",
      "code": "stage('Test') {\n    steps { sh 'npm test' }\n    post {\n        always { junit 'test-results.xml' }\n    }\n}",
      "options": [
        "So the report is recorded even when the tests fail, which is when it is needed",
        "Because `junit` cannot run inside `steps`",
        "To run it after the workspace is cleaned",
        "So it runs only once per build"
      ],
      "correct": 0,
      "explanation": "In `steps`, a failing `npm test` would stop the stage before `junit` ran."
    },
    {
      "type": "match",
      "difficulty": "Intermediate",
      "assessmentArea": "fundamentals",
      "category": "Artifacts and stash",
      "source": "06-tests-artifacts/README.md",
      "prompt": "Match each step with what it does:",
      "pairs": [
        {
          "left": "archiveArtifacts",
          "right": "Copies files to the controller, kept with the build"
        },
        {
          "left": "stash",
          "right": "Keeps files for this build only, to hand to another stage"
        },
        {
          "left": "unstash",
          "right": "Brings stashed files into the current workspace"
        },
        {
          "left": "fingerprint: true",
          "right": "Lets Jenkins track where the same file shows up again"
        },
        {
          "left": "cleanWs()",
          "right": "Deletes the workspace"
        }
      ],
      "explanation": "Artifacts outlive the build (and fill the controller’s disk); stashes do not."
    },
    {
      "type": "tf",
      "difficulty": "Intermediate",
      "assessmentArea": "fundamentals",
      "category": "Parallel",
      "source": "06-tests-artifacts/README.md",
      "prompt": "Without `failFast true`, when one branch of `parallel` fails, the other branches still finish.",
      "correct": true,
      "explanation": "The build is red either way; `failFast true` stops the others at the first failure."
    },
    {
      "type": "mcq",
      "difficulty": "Advanced",
      "assessmentArea": "repo-recall",
      "category": "skipDefaultCheckout",
      "source": "06-tests-artifacts/README.md",
      "prompt": "A stage has its own `agent` and `skipDefaultCheckout()`. What is in its workspace before `unstash`?",
      "options": [
        "Nothing: another workspace (`items@2`), and no checkout in it",
        "The app’s files, checked out again",
        "The files of the previous stage",
        "The stash, unpacked automatically"
      ],
      "correct": 0,
      "explanation": "A stage with its own agent checks out again by default; `skipDefaultCheckout()` keeps it empty."
    },
    {
      "type": "tf",
      "difficulty": "Advanced",
      "assessmentArea": "fundamentals",
      "category": "retry",
      "source": "06-tests-artifacts/README.md",
      "prompt": "`retry(3)` around `npm test` is a good way to deal with a flaky test.",
      "correct": false,
      "explanation": "A test that passes on the third try is a bug you decided not to see. Use `retry` for things outside your code: a network pull, a push."
    },
    {
      "type": "mcq",
      "difficulty": "Intermediate",
      "assessmentArea": "repo-recall",
      "category": "timeout",
      "source": "06-tests-artifacts/README.md",
      "prompt": "A `timeout(time: 10, unit: 'SECONDS')` block runs `sleep 60`. How does the build end?",
      "options": [
        "`ABORTED`, with \"Timeout has been exceeded\"",
        "`FAILURE`, with \"script returned exit code 143\"",
        "`UNSTABLE`",
        "`SUCCESS`, after the step is skipped"
      ],
      "correct": 0,
      "explanation": "Jenkins stopped it; nothing reported an error. A pipeline-wide `timeout` in `options` keeps a hung build from holding an executor for ever."
    },
    {
      "type": "mcq",
      "difficulty": "Intermediate",
      "assessmentArea": "repo-recall",
      "category": "Retention",
      "source": "06-tests-artifacts/README.md",
      "prompt": "With `artifactNumToKeepStr: '3'`, which builds keep their artifacts?",
      "options": [
        "The last 3 builds, failed and aborted ones included",
        "The last 3 green builds",
        "Every build, for 3 days",
        "The first 3 builds"
      ],
      "correct": 0,
      "explanation": "In the lab, after a red and an aborted build, only one of the last three still had a `.tgz`."
    },
    {
      "type": "artifact",
      "difficulty": "Advanced",
      "assessmentArea": "artifact-application",
      "category": "Artifact authoring",
      "source": "06-tests-artifacts/app-changes/Jenkinsfile",
      "prompt": "Write a declarative `stage('Checks')` that runs `Lint` (`npm run lint`) and `Test` (`npm test`) in parallel; Test records `test-results.xml` with `junit` whatever the result.",
      "placeholder": "stage('Checks') {\n    ...\n}",
      "checks": [
        {
          "label": "A stage named Checks",
          "pattern": "stage\\(\\s*'Checks'\\s*\\)"
        },
        {
          "label": "Uses parallel",
          "pattern": "\\bparallel\\s*\\{"
        },
        {
          "label": "A Lint stage running npm run lint",
          "pattern": "stage\\(\\s*'Lint'\\s*\\)[\\s\\S]*npm run lint"
        },
        {
          "label": "A Test stage running npm test",
          "pattern": "stage\\(\\s*'Test'\\s*\\)[\\s\\S]*npm test"
        },
        {
          "label": "junit in post always",
          "pattern": "post\\s*\\{[\\s\\S]*always\\s*\\{[\\s\\S]*junit\\s*\\(?\\s*['\"]test-results\\.xml"
        }
      ],
      "canonicalAnswer": "stage('Checks') {\n    parallel {\n        stage('Lint') {\n            steps { sh 'npm run lint' }\n        }\n        stage('Test') {\n            steps { sh 'npm test' }\n            post {\n                always { junit 'test-results.xml' }\n            }\n        }\n    }\n}",
      "explanation": "Independent checks side by side: the build waits for the slower one, not for both."
    },
    {
      "type": "tf",
      "difficulty": "Easy",
      "assessmentArea": "repo-recall",
      "category": "Test reports",
      "source": "06-tests-artifacts/README.md",
      "prompt": "Jenkins keeps the test results of each build, draws a Test Result Trend on the job page, and shows how long a test has been failing (Age).",
      "correct": true,
      "explanation": "That history is what a log file alone cannot give you."
    }
  ]
});
