// buildImage(image: 'localhost:5002/items-app', tag: '1.0.7'): build the
// image from the workspace's Dockerfile, push it, return 'image:tag'.
def call(Map args) {
    if (!args?.image || !args?.tag) {
        error 'buildImage: image and tag are required'
    }
    String ref = "${args.image}:${args.tag}"
    withEnv(["REF=${ref}", "TAG=${args.tag}"]) {      // to sh as variables, not as text
        sh 'docker build --build-arg APP_VERSION="$TAG" -t "$REF" .'
        sh 'docker push "$REF"'
    }
    return ref
}
