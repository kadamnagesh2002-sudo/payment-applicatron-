pipeline {
    agent any

    environment {
        // Configure these in Jenkins: Manage Jenkins > Credentials
        DOCKERHUB_CREDENTIALS = credentials('dockerhub-creds')   // username + password
        KUBE_CONFIG            = credentials('kubeconfig-file')   // secret file credential
        IMAGE_NAME              = "YOUR_DOCKERHUB_USERNAME/payment-applicatron"
        IMAGE_TAG                = "${env.BUILD_NUMBER}"
    }

    stages {

        stage('Checkout') {
            steps {
                checkout scm
            }
        }

        stage('Install & Test') {
            steps {
                dir('app') {
                    sh 'npm install'
                    // Add real tests here, e.g. sh 'npm test'
                    sh 'node -e "require(\'./server.js\')" & sleep 2 && kill %1 || true'
                }
            }
        }

        stage('Build Docker Image') {
            steps {
                sh "docker build -t ${IMAGE_NAME}:${IMAGE_TAG} -t ${IMAGE_NAME}:latest ."
            }
        }

        stage('Push to Registry') {
            steps {
                sh "echo ${DOCKERHUB_CREDENTIALS_PSW} | docker login -u ${DOCKERHUB_CREDENTIALS_USR} --password-stdin"
                sh "docker push ${IMAGE_NAME}:${IMAGE_TAG}"
                sh "docker push ${IMAGE_NAME}:latest"
            }
        }

        stage('Deploy to Kubernetes') {
            steps {
                sh """
                    export KUBECONFIG=${KUBE_CONFIG}
                    kubectl set image deployment/payment-app payment-app=${IMAGE_NAME}:${IMAGE_TAG} --record
                    kubectl rollout status deployment/payment-app
                """
            }
        }
    }

    post {
        success {
            echo "Deployed ${IMAGE_NAME}:${IMAGE_TAG} successfully."
        }
        failure {
            echo "Pipeline failed. Check logs above."
        }
        always {
            sh 'docker logout || true'
        }
    }
}
