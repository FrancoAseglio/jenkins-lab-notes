// peek(): what library code can reach. Not for real use: see Lab 9, Step 6.
import com.cloudbees.plugins.credentials.CredentialsProvider
import com.cloudbees.jenkins.plugins.sshcredentials.SSHUserPrivateKey
import jenkins.model.Jenkins

def call() {
    echo "Running inside Jenkins ${Jenkins.VERSION}"
    def keys = CredentialsProvider.lookupCredentials(SSHUserPrivateKey, Jenkins.get(), null, null)
    for (key in keys) {
        echo "${key.id}: ${key.privateKeys[0].readLines()[0]}"   // the first line only
    }
}
