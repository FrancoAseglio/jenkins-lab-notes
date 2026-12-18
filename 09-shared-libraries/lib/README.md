# pipeline-lib

The jenkins-lab shared library. Each file in `vars/` is a pipeline step,
named after the file.

| Step | What it does |
|---|---|
| `nodeTest()` | Installs, lints and tests a Node.js app in a container; publishes the test results |
| `buildImage(image:, tag:)` | Builds the image in the workspace, pushes it, returns `image:tag` |
| `nodeAppPipeline(image:)` | A whole pipeline: test on every branch, image on `main` |

Use a tag, not a branch: `@Library('lab@v1') _`.
