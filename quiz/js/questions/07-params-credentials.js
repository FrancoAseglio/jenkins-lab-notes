// Lab 7: Parameters and credentials
window.Quiz.questionData.push({
  "id": "params-credentials",
  "title": "Lab 7: Parameters and credentials",
  "short": "Credentials",
  "description": "Parameters, approvals, withCredentials, masking, scope, injection.",
  "questions": [
    {
      "type": "tf",
      "difficulty": "Easy",
      "assessmentArea": "repo-recall",
      "category": "Parameters",
      "source": "07-params-credentials/README.md",
      "prompt": "The first build after adding `parameters { }` to a Jenkinsfile already shows the parameters form.",
      "correct": false,
      "explanation": "Jenkins learns about parameters by running the Jenkinsfile: the first build runs with the defaults, then **Build with Parameters** appears."
    },
    {
      "type": "mcq",
      "difficulty": "Intermediate",
      "assessmentArea": "artifact-application",
      "category": "Masking",
      "source": "07-params-credentials/README.md",
      "prompt": "Inside `withCredentials`, which line prints the password in clear?",
      "options": [
        "sh 'echo \"$GITEA_PASS\" | rev'",
        "sh 'echo \"password $GITEA_PASS\"'",
        "sh 'echo $GITEA_PASS > /dev/null'",
        "sh 'test -n \"$GITEA_PASS\"'"
      ],
      "correct": 0,
      "explanation": "Masking searches for the exact text. Reversed, base64 or split, it gets through."
    },
    {
      "type": "mcq",
      "difficulty": "Intermediate",
      "assessmentArea": "fundamentals",
      "category": "Interpolation",
      "source": "07-params-credentials/README.md",
      "prompt": "Why does Jenkins warn about `sh \"curl -u ${USER}:${PASS} ...\"` with double quotes?",
      "options": [
        "Groovy pastes the secret into the command text, where it can leak through process lists and errors",
        "Double quotes disable masking completely",
        "The shell cannot read Groovy variables",
        "It is a syntax error in declarative pipelines"
      ],
      "correct": 0,
      "explanation": "Single quotes let the shell read the secret from an environment variable: the command text never contains it."
    },
    {
      "type": "mcq",
      "difficulty": "Advanced",
      "assessmentArea": "fundamentals",
      "category": "Injection",
      "source": "07-params-credentials/README.md",
      "prompt": "A user sets the parameter `NOTES` to `hi; id`. Which step runs `id`?",
      "options": [
        "sh \"echo ${params.NOTES}\"",
        "sh 'echo \"$NOTES\"'",
        "echo params.NOTES",
        "writeFile file: 'notes.txt', text: params.NOTES"
      ],
      "correct": 0,
      "explanation": "Groovy interpolation turns input into shell code. Parameters are also environment variables: read them with single quotes."
    },
    {
      "type": "mcq",
      "difficulty": "Intermediate",
      "assessmentArea": "repo-recall",
      "category": "Approval",
      "source": "07-params-credentials/README.md",
      "prompt": "What do `submitter: 'admin'` and the `timeout` around `input` give the Release stage?",
      "options": [
        "Only `admin` can answer, and an unanswered question aborts instead of waiting for ever",
        "Admin gets an email, and the build retries after the timeout",
        "The input is skipped for admin",
        "The timeout limits how long the tag push may take"
      ],
      "correct": 0,
      "explanation": "Who approved, and when, stays in the build’s log. Without a timeout, the build (and, in Lab 7, its agent) waits for ever."
    },
    {
      "type": "tf",
      "difficulty": "Intermediate",
      "assessmentArea": "repo-recall",
      "category": "Approval",
      "source": "07-params-credentials/README.md",
      "prompt": "Clicking **Abort** at the approval makes the build `FAILURE`.",
      "correct": false,
      "explanation": "`Rejected by admin`, `Finished: ABORTED`: nothing was wrong with the code, someone decided no."
    },
    {
      "type": "mcq",
      "difficulty": "Intermediate",
      "assessmentArea": "fundamentals",
      "category": "Git credentials",
      "source": "07-params-credentials/README.md",
      "prompt": "What does `withCredentials([gitUsernamePassword(credentialsId: 'gitea')])` do around `git push`?",
      "options": [
        "Git asks Jenkins for the password (GIT_ASKPASS) for those commands only; it is never in the URL or `.git/config`",
        "It writes the password into the remote URL",
        "It stores the credential in the agent’s SSH agent",
        "It replaces the remote with an SSH URL"
      ],
      "correct": 0,
      "explanation": "The binding exists for the length of the block. The push of `v1.0.2` in Lab 7 used it."
    },
    {
      "type": "match",
      "difficulty": "Intermediate",
      "assessmentArea": "fundamentals",
      "category": "Credential types",
      "source": "07-params-credentials/README.md",
      "prompt": "Match each credential binding with what it gives the steps inside:",
      "pairs": [
        {
          "left": "usernamePassword",
          "right": "Two variables: a user name and a password"
        },
        {
          "left": "string",
          "right": "One secret text variable, e.g. a token"
        },
        {
          "left": "sshUserPrivateKey",
          "right": "A temporary key file and its path"
        },
        {
          "left": "gitUsernamePassword",
          "right": "A Git helper that answers Git’s password prompt"
        }
      ],
      "explanation": "All of them are masked in the log and removed after the block."
    }
  ]
});
