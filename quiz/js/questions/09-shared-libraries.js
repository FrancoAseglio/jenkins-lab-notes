// Lab 9: Shared libraries
window.Quiz.questionData.push({
  "id": "shared-libraries",
  "title": "Lab 9: Shared libraries",
  "short": "Shared libraries",
  "description": "Steps in vars/, a library pinned to a tag, trusted code.",
  "questions": [
    {
      "type": "mcq",
      "difficulty": "Easy",
      "assessmentArea": "fundamentals",
      "category": "vars",
      "source": "09-shared-libraries/README.md",
      "prompt": "A library has `vars/nodeTest.groovy` with a `call` method. How does a Jenkinsfile use it?",
      "options": [
        "As a step: `nodeTest()`",
        "As `lab.nodeTest.call()`",
        "With `load 'vars/nodeTest.groovy'`",
        "As `@NodeTest` on the pipeline"
      ],
      "correct": 0,
      "explanation": "Each file in `vars/` becomes a step named after the file."
    },
    {
      "type": "tf",
      "difficulty": "Intermediate",
      "assessmentArea": "repo-recall",
      "category": "Versions",
      "source": "09-shared-libraries/README.md",
      "prompt": "With `defaultVersion: v1`, a push to the library’s `main` changes what `@Library('lab') _` loads.",
      "correct": false,
      "explanation": "It loads the tag `v1`. A change reaches an app only when its Jenkinsfile asks for it (`lab@main` to try, `lab@v2` to adopt)."
    },
    {
      "type": "mcq",
      "difficulty": "Intermediate",
      "assessmentArea": "fundamentals",
      "category": "Versions",
      "source": "09-shared-libraries/README.md",
      "prompt": "Why pin a library to a tag?",
      "options": [
        "A library is code every pipeline runs: a change to its main must not reach every build at once",
        "Branches cannot be loaded as libraries",
        "Tags load faster than branches",
        "Jenkins caches only tags"
      ],
      "correct": 0,
      "explanation": "Try from a branch with `@Library('lab@main')`, tag when it works, let each app move when it chooses."
    },
    {
      "type": "tf",
      "difficulty": "Advanced",
      "assessmentArea": "fundamentals",
      "category": "Trust",
      "source": "09-shared-libraries/README.md",
      "prompt": "Code in a global (trusted) library runs outside the Groovy sandbox.",
      "correct": true,
      "explanation": "Lab 9’s `peek()` read the SYSTEM credential `agent-key`. Whoever can push to the library is an administrator."
    },
    {
      "type": "mcq",
      "difficulty": "Advanced",
      "assessmentArea": "repo-recall",
      "category": "Sandbox",
      "source": "09-shared-libraries/README.md",
      "prompt": "A Jenkinsfile calls `jenkins.model.Jenkins.get()`. What happens?",
      "options": [
        "`Scripts not permitted to use staticMethod jenkins.model.Jenkins get`, and the build fails",
        "It returns the Jenkins instance",
        "It returns null in the sandbox",
        "Jenkins asks the user to approve, and waits"
      ],
      "correct": 0,
      "explanation": "The signature also waits on In-process Script Approval (Lab 11)."
    },
    {
      "type": "match",
      "difficulty": "Intermediate",
      "assessmentArea": "artifact-application",
      "category": "JCasC",
      "source": "09-shared-libraries/casc/jenkins.yaml",
      "prompt": "Match each `globalLibraries` setting with what it does:",
      "pairs": [
        {
          "left": "name: lab",
          "right": "What `@Library('lab')` refers to"
        },
        {
          "left": "defaultVersion: v1",
          "right": "The version loaded when the Jenkinsfile names none"
        },
        {
          "left": "allowVersionOverride: true",
          "right": "Allows `@Library('lab@main')`"
        },
        {
          "left": "implicit: false",
          "right": "Loaded only where a Jenkinsfile asks for it"
        },
        {
          "left": "retriever: modernSCM",
          "right": "Where the library is fetched from: a Git repo"
        }
      ],
      "explanation": "Defined once in JCasC, for every job."
    },
    {
      "type": "command",
      "difficulty": "Intermediate",
      "assessmentArea": "repo-recall",
      "category": "Tags",
      "source": "09-shared-libraries/README.md",
      "prompt": "In `../lib-repo`, tag the current commit `v2` and push the tag.",
      "placeholder": "git ...",
      "acceptedAnswers": [
        "git tag v2 && git push origin v2",
        "git tag v2; git push origin v2",
        "git tag v2 && git push origin refs/tags/v2"
      ],
      "canonicalAnswer": "git tag v2 && git push origin v2",
      "explanation": "A library version is a Git tag; apps opt in with `@Library('lab@v2') _`."
    },
    {
      "type": "artifact",
      "difficulty": "Advanced",
      "assessmentArea": "artifact-application",
      "category": "Artifact authoring",
      "source": "09-shared-libraries/lib/vars/buildImage.groovy",
      "prompt": "Write `vars/buildImage.groovy`: a step called as `buildImage(image: 'reg/app', tag: '1.0.7')` that fails if either argument is missing, builds the image with `--build-arg APP_VERSION`, pushes it and returns `image:tag`. Pass values to `sh` as environment variables, not as interpolated text.",
      "placeholder": "// vars/buildImage.groovy",
      "checks": [
        {
          "label": "A call method taking a Map",
          "pattern": "def\\s+call\\s*\\(\\s*Map\\s+\\w+"
        },
        {
          "label": "Fails when an argument is missing",
          "pattern": "\\berror\\s*\\(?\\s*['\"]"
        },
        {
          "label": "Passes values with withEnv",
          "pattern": "\\bwithEnv\\s*\\("
        },
        {
          "label": "Builds with the APP_VERSION build arg",
          "pattern": "docker build[^\\n]*--build-arg\\s+APP_VERSION"
        },
        {
          "label": "Pushes the image",
          "pattern": "docker push"
        },
        {
          "label": "Returns the reference",
          "pattern": "\\breturn\\s+\\w+"
        }
      ],
      "canonicalAnswer": "def call(Map args) {\n    if (!args?.image || !args?.tag) {\n        error 'buildImage: image and tag are required'\n    }\n    String ref = \"${args.image}:${args.tag}\"\n    withEnv([\"REF=${ref}\", \"TAG=${args.tag}\"]) {\n        sh 'docker build --build-arg APP_VERSION=\"$TAG\" -t \"$REF\" .'\n        sh 'docker push \"$REF\"'\n    }\n    return ref\n}",
      "explanation": "Library code is trusted: keep it as careful with shell input as the Jenkinsfiles that call it."
    }
  ]
});
