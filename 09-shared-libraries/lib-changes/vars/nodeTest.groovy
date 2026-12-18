// nodeTest(): install, lint and test a Node.js app in a container, and
// publish the test results, even when the tests fail.
//   nodeTest()                         // node:22-alpine
//   nodeTest(image: 'node:24-alpine')
def call(Map args = [:]) {
    String image = args.image ?: 'node:22-alpine'
    echo "nodeTest: ${image}"
    docker.image(image).inside {
        sh 'node --version'
        withEnv(["npm_config_cache=${env.WORKSPACE}/.npm"]) {
            try {
                sh 'npm ci --no-audit --no-fund'
                sh 'npm run lint'
                sh 'npm test'
            } finally {
                junit allowEmptyResults: true, testResults: 'test-results.xml'
            }
        }
    }
}
