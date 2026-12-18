// Jenkins and CI fundamentals
window.Quiz.questionData.push({
  "id": "fundamentals",
  "title": "Jenkins and CI fundamentals",
  "short": "Fundamentals",
  "description": "The parts of Jenkins, and the ideas behind pipelines as code.",
  "questions": [
    {
      "type": "match",
      "difficulty": "Easy",
      "assessmentArea": "fundamentals",
      "category": "Vocabulary",
      "source": "README.md",
      "prompt": "Match each Jenkins term with what it is:",
      "pairs": [
        {
          "left": "controller",
          "right": "The Jenkins server: UI, configuration, scheduling, credentials"
        },
        {
          "left": "agent",
          "right": "A machine, container or pod that runs builds for the controller"
        },
        {
          "left": "executor",
          "right": "One slot for one build at a time on a node"
        },
        {
          "left": "label",
          "right": "A name for a capability that a pipeline can ask an agent for"
        },
        {
          "left": "JENKINS_HOME",
          "right": "The folder that holds all of Jenkins’ state"
        },
        {
          "left": "Jenkinsfile",
          "right": "The pipeline’s definition, kept in the app’s repo"
        }
      ],
      "explanation": "These six words cover most of what a Jenkins log or a colleague will throw at you."
    },
    {
      "type": "tf",
      "difficulty": "Easy",
      "assessmentArea": "fundamentals",
      "category": "Pipelines as code",
      "source": "README.md",
      "prompt": "A Jenkinsfile in the app’s repo is reviewed, versioned and rolled back like the code it builds.",
      "correct": true,
      "explanation": "That is the whole point of pipelines as code: a pipeline typed into a web form has no history and no review."
    },
    {
      "type": "mcq",
      "difficulty": "Easy",
      "assessmentArea": "fundamentals",
      "category": "Controller",
      "source": "04-agents/README.md",
      "prompt": "Why does a well-run Jenkins give its controller 0 executors?",
      "options": [
        "Builds run as the Jenkins process, so any Jenkinsfile could read its keys and credentials",
        "The controller has no shell to run `sh` steps",
        "Executors on the controller are a paid feature",
        "It makes builds start faster"
      ],
      "correct": 0,
      "explanation": "A build on the controller can read `secrets/master.key` and every credential. Builds belong on agents."
    },
    {
      "type": "mcq",
      "difficulty": "Intermediate",
      "assessmentArea": "fundamentals",
      "category": "Pipeline styles",
      "source": "03-first-pipeline/README.md",
      "prompt": "Which of these is a declarative pipeline?",
      "options": [
        "pipeline { agent any; stages { stage('Build') { steps { sh 'make' } } } }",
        "node { stage('Build') { sh 'make' } }",
        "A freestyle job with an \"Execute shell\" build step",
        "A Groovy script in the Script Console"
      ],
      "correct": 0,
      "explanation": "Declarative pipelines start with `pipeline {` and have a fixed structure. `node { }` is scripted pipeline: plain Groovy."
    },
    {
      "type": "match",
      "difficulty": "Intermediate",
      "assessmentArea": "fundamentals",
      "category": "post",
      "source": "03-first-pipeline/README.md",
      "prompt": "Match each `post` condition with when it runs:",
      "pairs": [
        {
          "left": "always",
          "right": "After every build, whatever the result"
        },
        {
          "left": "success",
          "right": "Only when the build is green"
        },
        {
          "left": "failure",
          "right": "Only when the build failed"
        },
        {
          "left": "unstable",
          "right": "When tests failed but the steps did not (a yellow build)"
        },
        {
          "left": "aborted",
          "right": "When the build was stopped by a person or a timeout"
        }
      ],
      "explanation": "`post { always { cleanWs() } }` is the classic: an empty workspace whatever happened."
    },
    {
      "type": "tf",
      "difficulty": "Intermediate",
      "assessmentArea": "fundamentals",
      "category": "Versions",
      "source": "05-docker-builds/README.md",
      "prompt": "An image tag built from `BUILD_NUMBER` can safely be rebuilt later from the same commit with the same tag.",
      "correct": false,
      "explanation": "Build once, tag once, never retag. A rebuild can give a different image (new base image, new dependencies) under an old name."
    },
    {
      "type": "tf",
      "difficulty": "Intermediate",
      "assessmentArea": "fundamentals",
      "category": "Secrets",
      "source": "07-params-credentials/README.md",
      "prompt": "Because Jenkins masks secrets in the log, it is safe to let untrusted Jenkinsfiles use credentials.",
      "correct": false,
      "explanation": "Masking only hides the exact text. `echo $PASS | rev` or base64 prints it anyway: whoever controls the Jenkinsfile can read the credentials it can use."
    },
    {
      "type": "mcq",
      "difficulty": "Intermediate",
      "assessmentArea": "fundamentals",
      "category": "Agents",
      "source": "10-jenkins-on-kubernetes/README.md",
      "prompt": "What is the main benefit of an agent that is created for one build and thrown away?",
      "options": [
        "No leftovers from earlier builds and no hand-installed tools: every build starts the same",
        "Builds no longer need a controller",
        "Credentials are no longer needed",
        "Tests run faster because of caching"
      ],
      "correct": 0,
      "explanation": "Fresh agents (pods, containers) make builds reproducible: \"works on agent 3\" goes away."
    },
    {
      "type": "mcq",
      "difficulty": "Advanced",
      "assessmentArea": "fundamentals",
      "category": "Delivery",
      "source": "12-delivery-pipeline/README.md",
      "prompt": "In a delivery pipeline, why does the image scan come before the push?",
      "options": [
        "An image that fails the scan never reaches the registry, so nothing can deploy it",
        "Scanners can only read local images",
        "Pushing first would change the image digest",
        "The registry refuses unscanned images"
      ],
      "correct": 0,
      "explanation": "Gate before you publish. Once an image is in the registry, someone (or something) can deploy it."
    }
  ]
});
