# Docker and Kubernetes

---

## 1. Docker basics

**Difficulty:** Easy · **Asked:** 20 times in the question bank

- **Container** = an isolated process with its own filesystem/network namespace sharing the host OS **kernel** — lightweight, starts in seconds.
  **VM** = full guest OS on a hypervisor — heavier, stronger isolation.
- **Image** = read-only template built from a **Dockerfile** in **layers**; **container** = a running instance of an image. **Registry** = image store
  (Docker Hub, **Azure Container Registry**, ECR).
- **Purpose of a Dockerfile:** a reproducible recipe — same image runs identically on a laptop, CI and production ("works on my machine" solved).

**Multi-stage Dockerfile for an ASP.NET Core API:**
```dockerfile
# no-run
# ---- build stage: full SDK image ----
FROM mcr.microsoft.com/dotnet/sdk:8.0 AS build
WORKDIR /src
COPY ["OrdersApi/OrdersApi.csproj", "OrdersApi/"]
RUN dotnet restore "OrdersApi/OrdersApi.csproj"          # cached layer: only re-runs when the csproj changes
COPY . .
RUN dotnet publish "OrdersApi/OrdersApi.csproj" -c Release -o /app/publish /p:UseAppHost=false

# ---- runtime stage: small ASP.NET runtime image ----
FROM mcr.microsoft.com/dotnet/aspnet:8.0 AS final
WORKDIR /app
COPY --from=build /app/publish .
ENV ASPNETCORE_HTTP_PORTS=8080
EXPOSE 8080
USER $APP_UID                                              # run as non-root (built into .NET 8 images)
ENTRYPOINT ["dotnet", "OrdersApi.dll"]
```
- **Layers** (asked "what are the layers in a Dockerfile?"): each instruction (`FROM`, `COPY`, `RUN`) creates a cached, read-only layer; the container adds a
  thin writable layer on top. Order instructions from least to most frequently changing (restore before copying source) to maximise cache hits.
  **Multi-stage** builds keep the SDK out of the final image → smaller, more secure.
- **Update the version in a Dockerfile:** change the base image tag (e.g. `sdk:8.0` → `sdk:9.0`/`10.0` and `aspnet` to match), update `TargetFramework`,
  rebuild, test, and tag the new image with a version (`orders-api:1.4.0`, git SHA) — never rely on `latest` in production. App version via build args/labels.
- Commands: `docker build -t orders-api:1.0 .`, `docker run -p 8080:8080 -e ASPNETCORE_ENVIRONMENT=Development orders-api:1.0`, `docker ps`, `docker logs`,
  `docker exec -it <id> sh`, `docker push`. **docker compose** runs multi-container apps locally (API + SQL + Redis).
- **Why not write logs to a file inside a container?** Containers are ephemeral and replaceable — files are lost on restart, fill the container's
  writable layer, and can't be aggregated across replicas. Write to **stdout/stderr**; the platform ships logs (Azure Monitor, Fluent Bit → ELK).
- **Container deployment** (asked): build image in CI → push to a registry → deploy to App Service for Containers / Container Apps / AKS / ECS, configured
  with environment variables and secrets from Key Vault.

---

## 2. Kubernetes (K8s) concepts

**Difficulty:** Medium · **Asked:** 17 times in the question bank

| Object | Purpose |
|---|---|
| **Pod** | Smallest deployable unit: one or more containers sharing network/storage |
| **Deployment** | Desired state for stateless pods: replicas, rolling updates, rollback |
| **ReplicaSet** | Keeps N pods running (managed by a Deployment) |
| **Service** | Stable virtual IP/DNS name load-balancing to pods (ClusterIP internal, NodePort, LoadBalancer external) — basis of **service discovery** |
| **Ingress** / Gateway API | HTTP routing from outside (host/path rules, TLS) via an ingress controller (NGINX, App Gateway for Containers) |
| **ConfigMap / Secret** | Configuration and secrets injected as env vars or files (use Key Vault CSI driver for real secrets) |
| **StatefulSet** | Stateful workloads with stable identity/storage |
| **DaemonSet** | One pod per node (log agents) |
| **Job / CronJob** | Run-to-completion / scheduled tasks |
| **HPA** | Horizontal Pod Autoscaler — scale replicas on CPU/memory/custom metrics; **KEDA** for event-driven scaling (queue length) |
| **Namespace** | Logical isolation within a cluster |
| **Node** | VM running pods; **control plane** (API server, scheduler, etcd, controllers) manages the cluster |

**Deployment YAML — what is included:**
```yaml
# no-run
apiVersion: apps/v1
kind: Deployment
metadata: { name: orders-api, labels: { app: orders-api } }
spec:
  replicas: 3
  selector: { matchLabels: { app: orders-api } }
  strategy: { type: RollingUpdate, rollingUpdate: { maxUnavailable: 0, maxSurge: 1 } }   # zero-downtime rollout
  template:
    metadata: { labels: { app: orders-api } }
    spec:
      containers:
        - name: api
          image: myregistry.azurecr.io/orders-api:1.4.0
          ports: [{ containerPort: 8080 }]
          env:
            - { name: ASPNETCORE_ENVIRONMENT, value: Production }
            - name: ConnectionStrings__Db
              valueFrom: { secretKeyRef: { name: orders-secrets, key: db } }
          resources:
            requests: { cpu: 250m, memory: 256Mi }
            limits:   { cpu: "1",  memory: 512Mi }
          readinessProbe: { httpGet: { path: /health/ready, port: 8080 }, initialDelaySeconds: 5, periodSeconds: 10 }
          livenessProbe:  { httpGet: { path: /health/live,  port: 8080 }, initialDelaySeconds: 15, periodSeconds: 20 }
---
apiVersion: v1
kind: Service
metadata: { name: orders-api }
spec: { selector: { app: orders-api }, ports: [{ port: 80, targetPort: 8080 }] }
```

**Health probes (asked several times):**
- **Liveness** — "is the process healthy?" If it fails repeatedly, Kubernetes **restarts** the container (deadlock, hung process). Keep it simple (no dependency checks, or a crash loop follows a DB outage).
- **Readiness** — "can it receive traffic now?" If it fails, the pod is **removed from the Service endpoints** (no restart) — e.g. warming caches, DB unreachable.
- **Startup** — for slow-starting apps; disables liveness/readiness until it succeeds.
- In ASP.NET Core: `builder.Services.AddHealthChecks().AddSqlServer(cs, tags: new[] { "ready" });` then
  `app.MapHealthChecks("/health/live", new() { Predicate = _ => false }); app.MapHealthChecks("/health/ready", new() { Predicate = c => c.Tags.Contains("ready") });`.

**Deploying a .NET Core API to Kubernetes — steps:** containerise (Dockerfile) → push to ACR → AKS cluster with ACR pull access → manifests or a **Helm**
chart (Deployment, Service, Ingress, ConfigMap/Secrets, HPA) → `kubectl apply`/Helm/GitOps (Argo CD/Flux) from the pipeline → verify rollout
(`kubectl rollout status`), probes, logs → rollback with `kubectl rollout undo` or Helm rollback.

**Monitoring in AKS:** Container Insights (Azure Monitor), Managed Prometheus + Grafana, App Insights/OpenTelemetry from the app, `kubectl logs/describe/top`, alerts.

**Helm** = package manager for Kubernetes (charts = templated manifests + values per environment).
**Service mesh** (Istio/Linkerd) = sidecar proxies for mTLS, retries, traffic splitting, observability.

---

## 3. Scaling

**Difficulty:** Medium · **Asked:** 13 times in the question bank

- **Horizontal scaling (scale out)** = add more instances/pods; needs **stateless** apps; near-unlimited, resilient. **Vertical (scale up)** = bigger
  machine (more CPU/RAM); simple but limited and often needs a restart.
- **Managing state with horizontal scaling:** externalise state — session/cache in Redis, files in Blob/S3, data in the DB, JWT for identity; avoid in-memory sessions or use sticky sessions only as a last resort.
- **Azure Functions scaling:** horizontal, event-driven (scale controller adds instances per trigger load up to the plan's maximum — e.g. 200 on Windows Consumption, lower on Linux
  Consumption; Flex Consumption scales per function; Premium keeps pre-warmed instances). Cap it with `functionAppScaleLimit` to protect downstream systems.
- **RAM vs CPU starvation (vertical scaling question):** look at metrics — high CPU % with low memory → CPU-bound; high memory / GC / paging, OOM restarts → memory-bound;
  use `dotnet-counters`, App Service metrics, Kubernetes `kubectl top`, then scale the constrained resource or fix the code.
