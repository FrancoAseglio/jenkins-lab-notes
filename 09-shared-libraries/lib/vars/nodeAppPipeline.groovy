// nodeAppPipeline(image: 'localhost:5002/items-app'): the whole pipeline of
// a Node.js app. Every branch and pull request is tested; main also gets an
// image, tagged 1.0.<build number>.
def call(Map config) {
    pipeline {
        agent { label 'docker' }

        options {
            timestamps()
            timeout(time: 15, unit: 'MINUTES')
            buildDiscarder(logRotator(numToKeepStr: '10'))
            disableConcurrentBuilds()
        }

        stages {
            stage('Test') {
                steps { nodeTest() }
            }
            stage('Image') {
                when { branch 'main' }
                steps {
                    script {
                        env.IMAGE_REF = buildImage(image: config.image, tag: "1.0.${env.BUILD_NUMBER}")
                    }
                }
            }
        }

        post {
            success { echo "Done: ${env.IMAGE_REF ?: 'tested only'}" }
            always { cleanWs() }
        }
    }
}
