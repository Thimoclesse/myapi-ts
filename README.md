# myapi-ts — Service 1

Cloud-native micro-service built with **TypeScript** and **Express.js**. Part of a two-service McDonald's ordering application.

**Authors:** Théotime Huybrechts & Mathis Lair
**Docker Hub:** `thimoclesse/myapi-ts`

---

## What it does

- Serves a **Vue.js 3** frontend (McDonald's ordering UI)
- Exposes a **menu API** (`GET /api/menu`)
- Forwards all order requests to **Service 2** (`myapi-service2`) via HTTP proxy

## API Endpoints

| Method | Endpoint | Description |
|---|---|---|
| GET | `/` | Vue.js frontend |
| GET | `/api/menu` | Full menu (filter with `?category=burger\|side\|drink\|dessert`) |
| GET | `/api/hello` | Hello message |
| GET | `/api/info` | Service metadata (version, uptime, authors) |
| GET | `/health` | Health check |
| POST | `/api/order` | Proxied → Service 2 |
| GET | `/api/orders` | Proxied → Service 2 |

## Run locally

```bash
npm install
npm run build
SERVICE2_URL=http://localhost:8081 npm start
# → http://localhost:8080
```

## Run with Docker Compose (recommended)

From the project root (`/S9/Cloud/`):

```bash
docker compose up --build
# → http://localhost:8080
```

This starts Service 1, Service 2, and PostgreSQL together.

## Docker

```bash
# Build
docker build -t thimoclesse/myapi-ts:latest .

# Push
docker push thimoclesse/myapi-ts:latest

# Pull and run
docker pull thimoclesse/myapi-ts:latest
docker run -p 8080:8080 -e SERVICE2_URL=http://localhost:8081 thimoclesse/myapi-ts:latest
```

## Kubernetes

```bash
minikube start
minikube addons enable ingress

kubectl apply -f myapi-ts-deployment.yml
kubectl apply -f myapi-ts-service.yml
kubectl apply -f ingress.yml

kubectl get pods
kubectl get services
```

The ingress routes `myapi-ts.info` to this service.
Add `<minikube ip> myapi-ts.info` to `/etc/hosts` to test locally.

## Related

- **Service 2 (orders + database):** [myapi-service2](https://github.com/thimoclesse/myapi-service2)
