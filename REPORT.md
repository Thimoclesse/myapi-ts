# Cloud Native Micro-Services — Project Report

Théotime Huybrechts & Mathis Lair — March 22, 2026
Repository: https://github.com/thimoclesse/myapi-ts
Docker Hub: https://hub.docker.com/r/thimoclesse/

---

## 1. Project Overview

This project implements two cloud-native micro-services using TypeScript and Express.js,
fully containerized with Docker and orchestrated with Kubernetes (Minikube locally).

| Technology | Role |
|---|---|
| TypeScript / Node.js | Application language |
| Express.js 5 | HTTP framework |
| Vue.js 3 | Frontend framework |
| Docker / Docker Compose | Containerization & local orchestration |
| Docker Hub | Image registry |
| Kubernetes (Minikube) | Container orchestration |
| NGINX Ingress | API Gateway / routing |
| PostgreSQL | Persistent database (Service 2) |

---

## 2. Application: TypeScript REST API

We started with one local service with a nice frontend in vue.js. The goal is to simulate a McDonald's experience. The application is split into two services:

- **Service 1 (myapi-ts)** serves the Vue.js frontend and the menu API. It also forwards all order requests to Service 2.
- **Service 2 (myapi-service2)** handles order management and saves orders to a PostgreSQL database.

[SCREENSHOT — Vue.js frontend showing the menu and the cart]

After finishing coding it, we created a Docker image using a Dockerfile and published it on Thimoclesse's (Théotime Huybrechts) account.

---

## 3. Docker Containerization

As an example we can take the image from Docker Hub to have it locally on every machine that we want.

[SCREENSHOT — docker pull thimoclesse/myapi-ts:latest]

Both Dockerfiles build the TypeScript source **inside the container**, so no local compilation is needed before building the image.

**Service 1 Dockerfile (myapi-ts)**

```dockerfile
FROM node:20-alpine
WORKDIR /app
COPY package*.json tsconfig.json ./
RUN npm install
COPY src ./src
COPY public ./public
RUN npm run build
EXPOSE 8080
CMD ["node", "dist/index.js"]
```

**Service 2 Dockerfile (myapi-service2)**

```dockerfile
FROM node:20-alpine
WORKDIR /app
COPY package*.json tsconfig.json ./
RUN npm install
COPY src ./src
RUN npm run build
EXPOSE 8081
CMD ["node", "dist/index.js"]
```

### Docker Compose

A `docker-compose.yml` at the project root starts all three containers together on the same Docker network. Service 1 can reach Service 2 using its container name as a hostname.

```yaml
services:
  postgres:
    image: postgres:16-alpine
    environment:
      POSTGRES_DB: mcdo
      POSTGRES_USER: mcdo
      POSTGRES_PASSWORD: mcdo
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U mcdo"]

  myapi-service2:
    build: ./myapi-service2
    ports:
      - "8081:8081"
    environment:
      DATABASE_URL: postgres://mcdo:mcdo@postgres:5432/mcdo
    depends_on:
      postgres:
        condition: service_healthy

  myapi-ts:
    build: ./myapi-ts
    ports:
      - "8080:8080"
    environment:
      SERVICE2_URL: http://myapi-service2:8081
    depends_on:
      - myapi-service2
```

To start everything locally:

```bash
docker compose up --build
```

[SCREENSHOT — docker compose up --build with all three containers starting]

---

## 4. Kubernetes Deployment

Each service runs as a Deployment with 2 replicas to ensure availability. With 2 replicas, Kubernetes ensures that if one pod goes down, the other continues serving traffic automatically.

**Deployment Manifest (myapi-ts-deployment.yml)**

```yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: myapi-ts
spec:
  replicas: 2
  selector:
    matchLabels:
      app: myapi-ts
  template:
    metadata:
      labels:
        app: myapi-ts
    spec:
      containers:
        - name: myapi-ts
          image: thimoclesse/myapi-ts:latest
          ports:
            - containerPort: 8080
          env:
            - name: SERVICE2_URL
              value: "http://myapi-service2:8081"
```

**Deployment Manifest (myapi-service2-deployment.yml)**

```yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: myapi-service2
spec:
  replicas: 2
  selector:
    matchLabels:
      app: myapi-service2
  template:
    metadata:
      labels:
        app: myapi-service2
    spec:
      containers:
        - name: myapi-service2
          image: thimoclesse/myapi-service2:latest
          ports:
            - containerPort: 8081
          env:
            - name: SERVICE1_URL
              value: "http://myapi-ts:8080"
            - name: DATABASE_URL
              value: "postgres://mcdo:mcdo@postgres:5432/mcdo"
```

Starting Minikube and applying the deployments:

```bash
minikube start
kubectl apply -f myapi-ts-deployment.yml
kubectl apply -f myapi-service2/myapi-service2-deployment.yml
kubectl apply -f myapi-service2/postgres-deployment.yml
```

[SCREENSHOT — kubectl get pods showing all pods Running]

---

## 5. Kubernetes Service

Two service manifests were created depending on the deployment target: a NodePort for local Minikube access, and a LoadBalancer for cloud deployments.

**NodePort Service — Service 1**

```yaml
apiVersion: v1
kind: Service
metadata:
  name: myapi-ts
spec:
  type: NodePort
  selector:
    app: myapi-ts
  ports:
    - port: 8080
      targetPort: 8080
```

**NodePort Service — Service 2**

```yaml
apiVersion: v1
kind: Service
metadata:
  name: myapi-service2
spec:
  type: NodePort
  selector:
    app: myapi-service2
  ports:
    - port: 8081
      targetPort: 8081
```

Testing the service via Minikube tunnel:

[SCREENSHOT — minikube service myapi-ts and kubectl get services]

This route was created to test quickly. We can see that it's showing perfectly fine.

API response in the browser:

[SCREENSHOT — browser showing the Vue.js frontend]

---

## 6. Ingress Gateway (NGINX)

An NGINX Ingress was configured to act as an API gateway, routing external HTTP traffic to the correct service through a single hostname. Order-related routes go to Service 2, and everything else goes to Service 1.

**Ingress Manifest (ingress.yml)**

```yaml
apiVersion: networking.k8s.io/v1
kind: Ingress
metadata:
  name: myapi-ingress
  annotations:
    nginx.ingress.kubernetes.io/rewrite-target: /$2
spec:
  ingressClassName: nginx
  rules:
    - host: myapi-ts.info
      http:
        paths:
          - path: /api/order(/|$)(.*)
            pathType: ImplementationSpecific
            backend:
              service:
                name: myapi-service2
                port:
                  number: 8081
          - path: /api/orders(/|$)(.*)
            pathType: ImplementationSpecific
            backend:
              service:
                name: myapi-service2
                port:
                  number: 8081
          - path: /()(.*)
            pathType: ImplementationSpecific
            backend:
              service:
                name: myapi-ts
                port:
                  number: 8080
```

Enabling ingress and adding DNS entry:

[SCREENSHOT — minikube addons enable ingress + kubectl apply -f ingress.yml + /etc/hosts entry]

Testing via hostname:

[SCREENSHOT — curl http://myapi-ts.info returning the expected response]

---

## 7. Second Micro-Service (myapi-service2)

A second micro-service was implemented to demonstrate inter-service communication within the Kubernetes cluster. It runs on port 8081 and exposes a `/ping-service1` endpoint that calls the first service internally and aggregates both responses. It also handles all order management and connects to the PostgreSQL database.

The second service is **myapi-service2**.

Building the image:

[SCREENSHOT — docker build -t thimoclesse/myapi-service2:latest .]

Pushing to Docker Hub:

[SCREENSHOT — docker push thimoclesse/myapi-service2:latest]

Deploying to Kubernetes:

[SCREENSHOT — kubectl apply + kubectl get pods showing both services Running]

**Inter-service communication**

The `/ping-service1` endpoint on Service 2 calls Service 1 internally and returns a combined JSON response, confirming that both services communicate correctly inside the cluster.

[SCREENSHOT — curl /ping-service1 returning {"service2":"ok","service1":{"status":"ok"}}]

---

## 8. PostgreSQL Database

Service 2 uses a **PostgreSQL** database to persist orders. The database runs as a Kubernetes Deployment and is only accessible by Service 2 inside the cluster.

When Service 2 starts, it automatically creates the orders table if it does not already exist.

**Database schema**

```sql
CREATE TABLE IF NOT EXISTS orders (
  id                SERIAL PRIMARY KEY,
  order_number      INTEGER UNIQUE NOT NULL,
  items             JSONB         NOT NULL,
  total             DECIMAL(10,2) NOT NULL,
  status            VARCHAR(20)   DEFAULT 'preparing',
  created_at        TIMESTAMP     DEFAULT NOW(),
  estimated_minutes INTEGER       NOT NULL
);
```

**Kubernetes Manifests (myapi-service2/)**

```yaml
# postgres-deployment.yml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: postgres
spec:
  replicas: 1
  template:
    spec:
      containers:
        - name: postgres
          image: postgres:16-alpine
          env:
            - name: POSTGRES_DB
              value: mcdo
            - name: POSTGRES_USER
              value: mcdo
            - name: POSTGRES_PASSWORD
              value: mcdo
```

```yaml
# postgres-service.yml
apiVersion: v1
kind: Service
metadata:
  name: postgres
spec:
  selector:
    app: postgres
  ports:
    - port: 5432
      targetPort: 5432
```

Applying and testing:

```bash
kubectl apply -f myapi-service2/postgres-deployment.yml
kubectl apply -f myapi-service2/postgres-service.yml
# Place an order through the frontend, then check it was saved
curl http://myapi-ts.info/api/orders
```

[SCREENSHOT — POST /api/order returning a saved order, then GET /api/orders showing it persisted]

---

## 9. Conclusion

### What Was Achieved

| Milestone | Status |
|---|---|
| TypeScript / Express REST API | Done |
| Vue.js frontend (bonus) | Done |
| Dockerfile — build inside Docker | Done |
| Docker Hub — 2 images published | Done |
| Docker Compose — local multi-service setup | Done |
| Kubernetes Deployment — 2 replicas each | Done |
| Kubernetes Service | Done |
| NGINX Ingress gateway | Done |
| Second micro-service + inter-service communication | Done |
| PostgreSQL database (Service 2) | Done |

### What Was Not Done

- **Cloud deployment** — the cluster runs locally with Minikube only; no deployment to GCP, AWS, or Azure was performed.
- **Terraform** — infrastructure-as-code provisioning was not implemented.

### Key Takeaways

This project gave us hands-on experience with the full containerization and orchestration workflow: writing Dockerized applications, publishing images to a registry, deploying to Kubernetes with multiple replicas, routing through an NGINX Ingress gateway, implementing inter-service communication, persisting data with PostgreSQL, and serving a Vue.js frontend from a micro-service.
