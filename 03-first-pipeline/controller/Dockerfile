# The controller image: Jenkins LTS plus a fixed list of plugins.
FROM jenkins/jenkins:2.580.3-lts-jdk21

# No setup wizard: Configuration as Code sets everything up.
ENV JAVA_OPTS="-Djenkins.install.runSetupWizard=false"

# Plugins are part of the image, installed at build time, at pinned versions.
COPY plugins.txt /usr/share/jenkins/ref/plugins.txt
RUN jenkins-plugin-cli --plugin-file /usr/share/jenkins/ref/plugins.txt
