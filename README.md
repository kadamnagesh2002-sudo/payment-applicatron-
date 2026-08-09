# Payment Applicatron — Beginner Full-Stack DevOps Demo

A minimal login + payment app, containerized and deployed through a full
Kubernetes / Terraform / Jenkins CI-CD pipeline. Every piece is intentionally
simple so you can see how they connect.

**Stack:** Node.js/Express · Stripe (test mode) · Docker · Kubernetes (EKS) ·
Terraform · Jenkins

**Security note:** this is a teaching example. Before using anything like it
for real payments, use a proper database, HTTPS everywhere, rate limiting,
CSRF protection, and PCI-DSS-compliant payment handling (Stripe Checkout, as
used here, keeps raw card numbers off your server, which is a good start).

---

## 1. Run it locally first

```bash
cd app
npm install
cp .env.example .env
# edit .env: add a Stripe TEST secret key from https://dashboard.stripe.com/test/apikeys
npm start
```

Visit `http://localhost:3000/login`
Login: `demo@example.com` / `password123`
Click "Pay $20.00" → Stripe test checkout (use test card `4242 4242 4242 4242`,
any future expiry, any CVC).

---

## 2. Containerize with Docker

```bash
docker build -t payment-applicatron .
docker run -p 3000:3000 -e STRIPE_SECRET_KEY=sk_test_xxx -e SESSION_SECRET=dev-secret payment-applicatron
```

Or with Docker Compose:
```bash
STRIPE_SECRET_KEY=sk_test_xxx docker compose up --build
```

---

## 3. Push the image to a registry

CI/CD needs somewhere to push built images. Create a free Docker Hub account,
then:
```bash
docker login
docker tag payment-applicatron YOUR_DOCKERHUB_USERNAME/payment-applicatron:latest
docker push YOUR_DOCKERHUB_USERNAME/payment-applicatron:latest
```

---

## 4. Provision a Kubernetes cluster with Terraform

The `terraform/` folder provisions an AWS EKS cluster + ECR repo. Requires an
AWS account and the AWS CLI configured (`aws configure`).

```bash
cd terraform
terraform init
terraform plan
terraform apply
```

This takes ~15 minutes (EKS is slow to provision). When done:
```bash
aws eks update-kubeconfig --region us-east-1 --name payment-applicatron
kubectl get nodes   # confirms you're connected
```

> Don't have AWS? You can test everything else locally with **Minikube** or
> **kind** instead of Terraform/EKS — same `kubectl apply` commands work.

---

## 5. Deploy to Kubernetes

```bash
cd k8s
kubectl apply -f secret.yaml
kubectl apply -f deployment.yaml
kubectl apply -f service.yaml
kubectl apply -f ingress.yaml   # only if you have an ingress controller + domain
```

Update `deployment.yaml`'s `image:` field to your pushed image first.

Check it's running:
```bash
kubectl get pods
kubectl port-forward svc/payment-app-service 8080:80
```
Visit `http://localhost:8080/login`.

---

## 6. Wire up Jenkins CI/CD

The `Jenkinsfile` automates steps 2–5 on every git push:
checkout → install/test → docker build → docker push → `kubectl set image` to
roll out the new version.

**Jenkins setup:**
1. Install Jenkins (or run it in Docker: `docker run -p 8080:8080 jenkins/jenkins:lts`)
2. Install plugins: Docker Pipeline, Kubernetes CLI
3. Add credentials (Manage Jenkins → Credentials):
   - `dockerhub-creds` — Username/password for Docker Hub
   - `kubeconfig-file` — Secret file, upload your `~/.kube/config`
4. Create a new Pipeline job → point it at this repo → it auto-detects the `Jenkinsfile`
5. Push a commit → pipeline builds, pushes, and deploys automatically

---

## Project layout

```
payment-applicatron/
├── app/                  # Express app (login + Stripe payment)
│   ├── server.js
│   ├── views/login.html
│   ├── views/dashboard.html
│   └── package.json
├── Dockerfile
├── docker-compose.yml
├── k8s/                  # Kubernetes manifests
│   ├── secret.yaml
│   ├── deployment.yaml
│   ├── service.yaml
│   └── ingress.yaml
├── terraform/            # AWS EKS cluster provisioning
│   ├── main.tf
│   ├── variables.tf
│   └── outputs.tf
└── Jenkinsfile           # CI/CD pipeline definition
```

## The flow, end to end

1. You push code to git.
2. Jenkins picks it up, runs `npm install`, builds a Docker image.
3. Jenkins pushes that image to Docker Hub / ECR.
4. Jenkins runs `kubectl set image` to tell the Kubernetes cluster (provisioned
   by Terraform) to roll out the new image.
5. Kubernetes gradually replaces old pods with new ones (rolling update),
   checking `/healthz` before sending it traffic.
6. Users hit the Ingress → Service → Pod → your login page → Stripe checkout.
