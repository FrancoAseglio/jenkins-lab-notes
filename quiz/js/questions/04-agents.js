// Lab 4: Agents
window.Quiz.questionData.push({
  "id": "agents",
  "title": "Lab 4: Agents",
  "short": "Agents",
  "description": "An SSH agent in JCasC, 0 executors on the controller, labels.",
  "questions": [
    {
      "type": "mcq",
      "difficulty": "Intermediate",
      "assessmentArea": "fundamentals",
      "category": "SSH keys",
      "source": "04-agents/README.md",
      "prompt": "In Lab 4, which part of the key pair goes where?",
      "options": [
        "The private key to the controller (credential `agent-key`), the public key to the agent",
        "The private key to the agent, the public key to the controller",
        "Both keys to both containers",
        "The private key into the agent image"
      ],
      "correct": 0,
      "explanation": "The controller logs in to the agent over SSH, like Ansible to a server: it holds the private key."
    },
    {
      "type": "tf",
      "difficulty": "Intermediate",
      "assessmentArea": "repo-recall",
      "category": "Credential scope",
      "source": "04-agents/README.md",
      "prompt": "`agent-key` has scope `SYSTEM`: Jenkins can use it to connect agents, but pipelines cannot.",
      "correct": true,
      "explanation": "Lab 7, Step 5 proves it: `withCredentials` on `agent-key` fails with \"Could not find credentials entry\"."
    },
    {
      "type": "mcq",
      "difficulty": "Intermediate",
      "assessmentArea": "fundamentals",
      "category": "Labels",
      "source": "04-agents/README.md",
      "prompt": "A Jenkinsfile asks for `agent { label 'gpu' }` and no agent has that label. What happens?",
      "options": [
        "The build waits in the queue for ever: \"There are no nodes with the label ‘gpu’\"",
        "The build fails at once",
        "The build runs on the controller instead",
        "Jenkins creates an agent with that label"
      ],
      "correct": 0,
      "explanation": "It neither fails nor falls back. A typo in a label looks like \"Jenkins is slow\": check the queue."
    },
    {
      "type": "tf",
      "difficulty": "Easy",
      "assessmentArea": "fundamentals",
      "category": "Labels",
      "source": "04-agents/README.md",
      "prompt": "Labels should describe capabilities (\"node22\", \"docker\"), not machine names.",
      "correct": true,
      "explanation": "Add a second agent with the same label and builds spread over both, without changing any Jenkinsfile."
    },
    {
      "type": "mcq",
      "difficulty": "Intermediate",
      "assessmentArea": "repo-recall",
      "category": "Isolation",
      "source": "04-agents/README.md",
      "prompt": "On `agent-1`, `ls /var/jenkins_home/secrets` prints what?",
      "options": [
        "`No such file or directory`: the build runs in another container, away from Jenkins’ keys",
        "`master.key` and the other keys",
        "`Permission denied`",
        "The agent’s SSH key"
      ],
      "correct": 0,
      "explanation": "The controller’s home is not on the agent. (Lab 5 shows how a Docker socket gives that isolation away again.)"
    },
    {
      "type": "mcq",
      "difficulty": "Intermediate",
      "assessmentArea": "fundamentals",
      "category": "Offline agents",
      "source": "04-agents/README.md",
      "prompt": "The agent container is stopped while a build is started. What happens?",
      "options": [
        "The build waits in the queue (\"‘agent-1’ is offline\") and runs when the agent is back",
        "The build fails with a connection error",
        "The build runs on the built-in node",
        "Jenkins deletes the node"
      ],
      "correct": 0,
      "explanation": "Builds queue rather than fail; Jenkins reconnects SSH agents by itself."
    },
    {
      "type": "tf",
      "difficulty": "Advanced",
      "assessmentArea": "fundamentals",
      "category": "Host keys",
      "source": "04-agents/README.md",
      "prompt": "`nonVerifyingKeyVerificationStrategy` is fine for real servers, because the SSH key already authenticates the controller.",
      "correct": false,
      "explanation": "It skips checking the agent’s identity. Acceptable for a lab container that changes host key at every rebuild; real servers use a known_hosts strategy."
    },
    {
      "type": "artifact",
      "difficulty": "Advanced",
      "assessmentArea": "artifact-application",
      "category": "Artifact authoring",
      "source": "04-agents/casc/jenkins.yaml",
      "prompt": "Write the JCasC `jenkins:` section for a controller with 0 executors and one permanent SSH agent `agent-1` (labels `linux node22`, 2 executors, work folder `/home/jenkins/agent`) reached at host `agent`, port 22, with the credential `agent-key`.",
      "placeholder": "jenkins:\n  ...",
      "checks": [
        {
          "label": "No executors on the controller",
          "pattern": "numExecutors:\\s*0\\b"
        },
        {
          "label": "A permanent node named agent-1",
          "pattern": "permanent:[\\s\\S]*name:\\s*[\"']?agent-1"
        },
        {
          "label": "The labels",
          "pattern": "labelString:\\s*[\"']?linux node22"
        },
        {
          "label": "The agent’s work folder",
          "pattern": "remoteFS:\\s*[\"']?/home/jenkins/agent"
        },
        {
          "label": "An SSH launcher to host agent",
          "pattern": "ssh:[\\s\\S]*host:\\s*[\"']?agent\\b"
        },
        {
          "label": "Logs in with agent-key",
          "pattern": "credentialsId:\\s*[\"']?agent-key"
        }
      ],
      "canonicalAnswer": "jenkins:\n  numExecutors: 0\n  nodes:\n    - permanent:\n        name: agent-1\n        labelString: \"linux node22\"\n        remoteFS: /home/jenkins/agent\n        numExecutors: 2\n        retentionStrategy: always\n        launcher:\n          ssh:\n            host: agent\n            port: 22\n            credentialsId: agent-key\n            sshHostKeyVerificationStrategy: nonVerifyingKeyVerificationStrategy",
      "explanation": "Agents are configuration like everything else: where, how to log in, where to work, how many builds, and the labels."
    },
    {
      "type": "command",
      "difficulty": "Intermediate",
      "assessmentArea": "repo-recall",
      "category": "SSH keys",
      "source": "04-agents/README.md",
      "prompt": "Make an ed25519 key pair without a passphrase, comment `jenkins-lab-agent`, at `../lab-env/secrets/agent_key`.",
      "placeholder": "ssh-keygen ...",
      "acceptedAnswers": [
        "ssh-keygen -t ed25519 -N '' -C jenkins-lab-agent -f ../lab-env/secrets/agent_key",
        "ssh-keygen -t ed25519 -N \"\" -C jenkins-lab-agent -f ../lab-env/secrets/agent_key",
        "ssh-keygen -t ed25519 -f ../lab-env/secrets/agent_key -N '' -C jenkins-lab-agent"
      ],
      "canonicalAnswer": "ssh-keygen -t ed25519 -N '' -C jenkins-lab-agent -f ../lab-env/secrets/agent_key",
      "explanation": "The private key goes to the controller as a credential, the public key to the agent: both as Docker secrets."
    }
  ]
});
