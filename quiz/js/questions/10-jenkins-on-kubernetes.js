// Lab 10: Jenkins on Kubernetes
window.Quiz.questionData.push({
  "id": "kubernetes",
  "title": "Lab 10: Jenkins on Kubernetes",
  "short": "Kubernetes",
  "description": "The Helm chart, JCasC in values, a pod per build.",
  "questions": [
    {
      "type": "command",
      "difficulty": "Intermediate",
      "assessmentArea": "repo-recall",
      "category": "Install",
      "source": "10-jenkins-on-kubernetes/README.md",
      "prompt": "Install the chart `jenkins/jenkins` version 5.15.12 as release `jenkins` in namespace `jenkins-lab`, with `values.yaml`.",
      "placeholder": "helm install ...",
      "acceptedAnswers": [
        "helm install jenkins jenkins/jenkins --version 5.15.12 -n jenkins-lab -f values.yaml",
        "helm install jenkins jenkins/jenkins --version 5.15.12 --namespace jenkins-lab -f values.yaml",
        "helm install jenkins jenkins/jenkins --version 5.15.12 -n jenkins-lab --values values.yaml",
        "helm install jenkins jenkins/jenkins -n jenkins-lab -f values.yaml --version 5.15.12",
        "helm install jenkins jenkins/jenkins --version 5.15.12 -n jenkins-lab -f values.yaml --wait --timeout 10m"
      ],
      "canonicalAnswer": "helm install jenkins jenkins/jenkins --version 5.15.12 -n jenkins-lab -f values.yaml",
      "explanation": "Pinning `--version` makes the install repeatable; the lab also adds `--wait --timeout 10m`."
    },
    {
      "type": "mcq",
      "difficulty": "Intermediate",
      "assessmentArea": "artifact-application",
      "category": "Secrets",
      "source": "10-jenkins-on-kubernetes/values.yaml",
      "prompt": "A Secret `jenkins-lab-gitea` with key `password` is listed in `additionalExistingSecrets`. How is it referred to in JCasC?",
      "code": "controller:\n  additionalExistingSecrets:\n    - name: jenkins-lab-gitea\n      keyName: password",
      "options": [
        "`${jenkins-lab-gitea-password}`",
        "`${password}`",
        "`${secrets.jenkins-lab-gitea.password}`",
        "`$(cat /run/secrets/password)`"
      ],
      "correct": 0,
      "explanation": "The chart mounts it as a file named `<secret>-<key>`, which JCasC reads like Lab 2’s Docker secrets."
    },
    {
      "type": "mcq",
      "difficulty": "Intermediate",
      "assessmentArea": "fundamentals",
      "category": "Pod agents",
      "source": "10-jenkins-on-kubernetes/README.md",
      "prompt": "In a Kubernetes pod agent, what is the `jnlp` container?",
      "options": [
        "The Jenkins agent itself, added by Jenkins, which connects back to the controller",
        "A sidecar that reloads JCasC",
        "The container that runs the steps by default",
        "A proxy for the Kubernetes API"
      ],
      "correct": 0,
      "explanation": "Steps run in `defaultContainer` (here `node`) unless `container('jnlp') { }` says otherwise; both share the workspace."
    },
    {
      "type": "tf",
      "difficulty": "Intermediate",
      "assessmentArea": "fundamentals",
      "category": "Resources",
      "source": "10-jenkins-on-kubernetes/README.md",
      "prompt": "Requests and limits in the pod YAML let Kubernetes place the build where CPU and memory are, and kill a build that exceeds its memory limit.",
      "correct": true,
      "explanation": "A leaking build is killed at 512 MiB instead of taking the node down."
    },
    {
      "type": "mcq",
      "difficulty": "Intermediate",
      "assessmentArea": "repo-recall",
      "category": "Live reload",
      "source": "10-jenkins-on-kubernetes/README.md",
      "prompt": "After `helm upgrade` changes only the system message, what happens?",
      "options": [
        "The `config-reload` sidecar sees the new ConfigMap and Jenkins reloads JCasC; the pod is not restarted",
        "The pod restarts with the new message",
        "Nothing until the next restart",
        "Helm rolls back because JCasC changed"
      ],
      "correct": 0,
      "explanation": "Changes that need a restart (plugins, the image) restart the pod instead."
    },
    {
      "type": "tf",
      "difficulty": "Intermediate",
      "assessmentArea": "repo-recall",
      "category": "emptyDir",
      "source": "10-jenkins-on-kubernetes/README.md",
      "prompt": "After `kubectl delete pod jenkins-0`, the job `items-k8s` and its build history come back.",
      "correct": false,
      "explanation": "The job comes back from JCasC; the history lived only in the `emptyDir` home and is gone."
    },
    {
      "type": "mcq",
      "difficulty": "Advanced",
      "assessmentArea": "fundamentals",
      "category": "Persistence",
      "source": "10-jenkins-on-kubernetes/README.md",
      "prompt": "Which split does Lab 10, Step 6 recommend?",
      "options": [
        "Configuration in Git, rebuilt at every start; history on a backed-up volume or not kept; nothing done by hand",
        "Everything on one volume, backed up nightly",
        "Configuration in the UI, history in Git",
        "Everything in a ConfigMap"
      ],
      "correct": 0,
      "explanation": "With that split, losing the controller costs you history, never configuration."
    },
    {
      "type": "mcq",
      "difficulty": "Intermediate",
      "assessmentArea": "repo-recall",
      "category": "Networking",
      "source": "10-jenkins-on-kubernetes/README.md",
      "prompt": "How do the pods reach Gitea and the registry, which run in Compose?",
      "options": [
        "Through `host.docker.internal`, Docker Desktop’s name for your machine",
        "Through `gitea:3000`, the Compose service name",
        "Through a NodePort Service",
        "Through `localhost` inside the pod"
      ],
      "correct": 0,
      "explanation": "Compose service names exist only on the Compose network; the cluster is elsewhere."
    },
    {
      "type": "artifact",
      "difficulty": "Advanced",
      "assessmentArea": "artifact-application",
      "category": "Artifact authoring",
      "source": "10-jenkins-on-kubernetes/app-changes/Jenkinsfile.k8s",
      "prompt": "Write the `agent` block of a declarative pipeline that runs in a Kubernetes pod with one container `node` (image `node:22-alpine`, kept alive with `sleep infinity`, memory limit 512Mi), where steps run by default.",
      "placeholder": "agent {\n    ...\n}",
      "checks": [
        {
          "label": "A kubernetes agent",
          "pattern": "agent\\s*\\{\\s*kubernetes\\s*\\{"
        },
        {
          "label": "Steps run in the node container by default",
          "pattern": "defaultContainer\\s*\\(?\\s*['\"]node['\"]"
        },
        {
          "label": "A container named node",
          "pattern": "-\\s*name:\\s*node\\b"
        },
        {
          "label": "The node:22-alpine image",
          "pattern": "image:\\s*node:22-alpine"
        },
        {
          "label": "Kept alive with sleep",
          "pattern": "sleep"
        },
        {
          "label": "A 512Mi memory limit",
          "pattern": "limits:[\\s\\S]*memory:\\s*512Mi"
        }
      ],
      "canonicalAnswer": "agent {\n    kubernetes {\n        defaultContainer 'node'\n        yaml '''\napiVersion: v1\nkind: Pod\nspec:\n  containers:\n    - name: node\n      image: node:22-alpine\n      command: [\"sleep\"]\n      args: [\"infinity\"]\n      resources:\n        requests: { cpu: 250m, memory: 256Mi }\n        limits: { memory: 512Mi }\n'''\n    }\n}",
      "explanation": "The pod is described next to the code that needs it; Jenkins adds the `jnlp` container itself."
    },
    {
      "type": "command",
      "difficulty": "Easy",
      "assessmentArea": "repo-recall",
      "category": "Port-forward",
      "source": "10-jenkins-on-kubernetes/README.md",
      "prompt": "Make Jenkins on Kubernetes reachable at `localhost:8086` through its Service `jenkins` (port 8080) in namespace `jenkins-lab`.",
      "placeholder": "kubectl ...",
      "acceptedAnswers": [
        "kubectl -n jenkins-lab port-forward svc/jenkins 8086:8080",
        "kubectl port-forward -n jenkins-lab svc/jenkins 8086:8080",
        "kubectl port-forward svc/jenkins 8086:8080 -n jenkins-lab",
        "kubectl --namespace jenkins-lab port-forward svc/jenkins 8086:8080",
        "kubectl -n jenkins-lab port-forward service/jenkins 8086:8080"
      ],
      "canonicalAnswer": "kubectl -n jenkins-lab port-forward svc/jenkins 8086:8080",
      "explanation": "The forward stops when the pod behind it is replaced: run it again after deleting `jenkins-0`."
    }
  ]
});
