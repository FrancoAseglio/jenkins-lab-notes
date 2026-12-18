// Lab 8: Multibranch and webhooks
window.Quiz.questionData.push({
  "id": "multibranch-webhooks",
  "title": "Lab 8: Multibranch and webhooks",
  "short": "Multibranch",
  "description": "A job per branch and pull request, a Gitea webhook, commit statuses.",
  "questions": [
    {
      "type": "mcq",
      "difficulty": "Easy",
      "assessmentArea": "fundamentals",
      "category": "Multibranch",
      "source": "08-multibranch-webhooks/README.md",
      "prompt": "What does a multibranch job create?",
      "options": [
        "One job per branch and pull request that has a Jenkinsfile",
        "One job that builds every branch in turn",
        "One job per commit",
        "One agent per branch"
      ],
      "correct": 0,
      "explanation": "Each branch gets its own builds and history; a deleted branch takes its job with it (`orphanedItemStrategy`)."
    },
    {
      "type": "mcq",
      "difficulty": "Intermediate",
      "assessmentArea": "repo-recall",
      "category": "Webhook",
      "source": "08-multibranch-webhooks/README.md",
      "prompt": "Which target URL does the Gitea webhook use?",
      "options": [
        "http://jenkins:8080/gitea-webhook/post",
        "http://localhost:8085/gitea-webhook/post",
        "http://gitea:3000/hooks/jenkins",
        "http://localhost:3301/jenkins"
      ],
      "correct": 0,
      "explanation": "Gitea calls Jenkins from its container, so it uses the Compose service name and container port."
    },
    {
      "type": "mcq",
      "difficulty": "Advanced",
      "assessmentArea": "repo-recall",
      "category": "aliasUrl",
      "source": "08-multibranch-webhooks/casc/jenkins.yaml",
      "prompt": "What is `aliasUrl: http://localhost:3301` for in `giteaServers`?",
      "options": [
        "Gitea names itself by its ROOT_URL in webhooks; the alias tells the plugin it is the same server as `http://gitea:3000`",
        "It is the URL Jenkins clones from",
        "It is the URL of Jenkins for Gitea",
        "It enables HTTPS"
      ],
      "correct": 0,
      "explanation": "Without it, deliveries are green but no build starts: the event does not match the job’s server."
    },
    {
      "type": "tf",
      "difficulty": "Intermediate",
      "assessmentArea": "repo-recall",
      "category": "Polling",
      "source": "08-multibranch-webhooks/README.md",
      "prompt": "After the Lab 8 Jenkinsfile (no `triggers`) has run once, a push without a webhook starts no build at all.",
      "correct": true,
      "explanation": "Only a daily scan (`periodicFolderTrigger`) would find it. The repo should say when something changed."
    },
    {
      "type": "mcq",
      "difficulty": "Intermediate",
      "assessmentArea": "artifact-application",
      "category": "when",
      "source": "08-multibranch-webhooks/app-changes/Jenkinsfile",
      "prompt": "On the job `PR-1`, what does this stage do?",
      "code": "stage('Push') {\n    when { branch 'main' }\n    steps { sh 'docker push $IMAGE:$TAG' }\n}",
      "options": [
        "It is skipped: \"skipped due to when conditional\"",
        "It builds and pushes an image tagged for the PR",
        "It fails, because PRs cannot push",
        "It waits for approval"
      ],
      "correct": 0,
      "explanation": "Only `main` makes images. That also keeps tags unique: each branch job has its own build numbers."
    },
    {
      "type": "match",
      "difficulty": "Intermediate",
      "assessmentArea": "fundamentals",
      "category": "Environment",
      "source": "08-multibranch-webhooks/README.md",
      "prompt": "Match each variable with its value on a pull request build:",
      "pairs": [
        {
          "left": "BRANCH_NAME",
          "right": "`PR-1`"
        },
        {
          "left": "CHANGE_ID",
          "right": "`1`, the pull request’s number"
        },
        {
          "left": "BUILD_NUMBER",
          "right": "The build number of the `PR-1` job"
        },
        {
          "left": "JOB_NAME",
          "right": "`items/PR-1`"
        }
      ],
      "explanation": "`CHANGE_ID` is set only on change requests; `when { changeRequest() }` uses it."
    },
    {
      "type": "tf",
      "difficulty": "Advanced",
      "assessmentArea": "fundamentals",
      "category": "Forks",
      "source": "08-multibranch-webhooks/README.md",
      "prompt": "A pull request from an untrusted fork should be built with its own Jenkinsfile and the job’s credentials.",
      "correct": false,
      "explanation": "Its Jenkinsfile would run on your agents with your credentials. Trust strategies build untrusted forks with the target branch’s Jenkinsfile."
    },
    {
      "type": "mcq",
      "difficulty": "Intermediate",
      "assessmentArea": "fundamentals",
      "category": "Status checks",
      "source": "08-multibranch-webhooks/README.md",
      "prompt": "What makes a red pull request impossible to merge in Gitea?",
      "options": [
        "Branch protection on `main` with the status check `items/pipeline/pr-main` required",
        "The commit status alone",
        "`disableConcurrentBuilds()`",
        "Deleting the branch job in Jenkins"
      ],
      "correct": 0,
      "explanation": "The status turns the PR into a gate that reviewers see; protection makes it a hard one."
    },
    {
      "type": "tf",
      "difficulty": "Intermediate",
      "assessmentArea": "repo-recall",
      "category": "Scans",
      "source": "08-multibranch-webhooks/README.md",
      "prompt": "Once a branch is in a pull request, its branch job disappears at the next full scan, because the pull request is what gets built.",
      "correct": true,
      "explanation": "`giteaBranchDiscovery` with `strategyId(1)`: branches that are also filed as PRs are excluded. Events alone do not remove jobs; **Scan Repository Now** does."
    }
  ]
});
