# Architecture, Microservices and Distributed-System Patterns

---

## 1. "Explain your project architecture" (asked in almost every company)

**Difficulty:** Medium · **Asked:** 32 times in the question bank

Prepare a 2-minute answer with a whiteboard-style diagram. Template:

1. **Business context** in one sentence (who uses it, what problem, scale: users/requests/data size).
2. **Front end**: React SPA (hosted on Azure Static Web Apps / App Service / CDN), talks to APIs with JWT from Entra ID.
3. **Entry point**: API Gateway / Azure APIM / Front Door (auth, rate limiting, routing).
4. **Services**: N ASP.NET Core Web APIs (or a modular monolith), each with layers (API → Application → Domain → Infrastructure).
5. **Data**: Azure SQL (EF Core for writes, Dapper for heavy reads), Redis cache, Blob storage for files, Cosmos DB if any.
6. **Async integration**: Service Bus queues/topics + Azure Functions for background jobs.
7. **Cross-cutting**: Key Vault + managed identity for secrets, App Insights/OpenTelemetry for logs/traces, Polly for resilience.
8. **Delivery**: Git branching, Azure DevOps/GitHub Actions CI/CD, Docker images → AKS/App Service, IaC with Bicep/Terraform.
9. **Your part**: modules you built, a hard problem you solved, and a number (e.g. "cut p95 latency from 2 s to 300 ms").

Expect follow-ups: "why that layer and not another?", "how do the layers connect?", "when the application starts which layer executes
first?" (Program.cs → host builds DI container → middleware pipeline → controller → application service → repository).

---

## 2. Layered / N-tier, Clean, Onion, Hexagonal

**Difficulty:** Medium · **Asked:** 13 times in the question bank

**3-tier architecture:** Presentation (UI) → Business logic (API/services) → Data (DB). *"Why do we need a business layer — why not
connect the UI to the DB?"* Security (never expose DB credentials to a browser), validation and rules in one place, reuse across clients
(web, mobile), scalability (scale the API tier independently), and the DB schema can change without breaking clients.

**Clean Architecture** (Robert C. Martin) — dependencies point **inward**:

```
  Presentation (API controllers, Minimal APIs, UI)  ──┐
  Infrastructure (EF Core, Dapper, Service Bus, Email) ──┤──►  Application (use cases, DTOs, interfaces, validators)  ──►  Domain (entities, value objects, domain rules)
```
- **Domain**: pure C#, no framework references. **Application**: use cases + interfaces like `IOrderRepository`, `IEmailSender`.
- **Infrastructure** implements those interfaces. **Presentation/API** only translates HTTP ↔ use cases (this is the
  *"meaning of the presentation layer"* — input/output mapping, auth, status codes; no business logic).
- Benefits: business rules testable without DB/web, framework/database replaceable, clear boundaries.
- **Onion** and **Hexagonal (Ports & Adapters)** are the same idea: core in the middle, adapters at the edges.

**Typical solution layout:** `MyApp.Api`, `MyApp.Application`, `MyApp.Domain`, `MyApp.Infrastructure`, `MyApp.Tests`.

**"Good way to call the DAL from the business layer"** — through an interface defined in the business/application layer, injected via DI.

---

## 3. Monolith vs Microservices

**Difficulty:** Medium · **Asked:** 11 times in the question bank

| | Monolith | Microservices |
|---|---|---|
| Deployment | One unit | Each service independently deployable |
| Scaling | Scale everything together | Scale hot services only |
| Data | One database | **Database per service** |
| Team | Simple for small teams | Teams own services end-to-end |
| Complexity | Low ops complexity, in-process calls | Network calls, distributed data, observability, DevOps maturity required |
| Failure | One bug can take everything down | Isolation (if designed with resilience) |
| Performance | **In-process calls are faster** | Network latency per hop |

**"Which is faster?"** — a monolith per request (no network hops); microservices win on *scalability*, not raw latency.
**Start with a modular monolith** when the domain/team is small; split when independent scaling/deployment is a real need.

**Characteristics of a microservice:** single business capability (bounded context), owns its data, independently deployable,
communicates over the network via well-defined contracts, small team ownership, decentralised technology choices, designed for failure.

**Disadvantages / challenges:** distributed transactions, data consistency (eventual), network failures/latency, debugging across services
(needs correlation IDs + tracing), versioning contracts, more infrastructure (gateway, discovery, broker), testing complexity, operational cost.

**SOA vs microservices:** SOA shares an enterprise service bus and often shared databases with coarse services; microservices are smaller,
own their data, use lightweight protocols (HTTP/gRPC/messaging) and "smart endpoints, dumb pipes".

**Minimal APIs vs controllers in microservices:** minimal APIs are less ceremony and slightly faster to start — great for small services;
controllers give conventions, filters, model-binding features familiar to large teams. You can mix both in one app.

---

## 4. How microservices communicate

**Difficulty:** Hard · **Asked:** 17 times in the question bank

| Style | Tech | Use when |
|---|---|---|
| **Synchronous request/response** | REST (HttpClient via `IHttpClientFactory`), gRPC | Caller needs the answer now (query a price) |
| **Asynchronous messaging** | Azure Service Bus, RabbitMQ, Kafka, Event Grid | Fire-and-forget, decoupling, load levelling, long-running work |
| **Point-to-point (queue)** | one producer → one consumer receives each message | Commands: "process this order" |
| **Publish/subscribe (topic)** | one producer → every subscriber gets a copy | Events: "OrderPlaced" consumed by billing, email, analytics |
| **Competing consumers** | many consumers on one queue, each message to only one | Scale out workers |

*"One publisher and multiple components listen to the same message copy"* → **topic + subscriptions**.
*"One publisher, multiple consumers but only one of them consumes"* → **queue with competing consumers**.

**How to identify sync vs message-based?** If the user/caller must wait for the result and the operation is quick → sync. If it can
complete later, involves several services, spikes in load, or must survive the other side being down → messaging.

**Service-to-service authentication** (asked: "how can one access token work with two microservice APIs?"): either **forward the user's
token** (both APIs validate the same issuer/audience, or use the **OAuth on-behalf-of** flow to get a token for the downstream API), or use
**client credentials / managed identity** for service identity. Inside a cluster add mTLS (service mesh).

**Calling a third-party API from a microservice:** typed `HttpClient` via `IHttpClientFactory`, timeouts, retry with backoff only for
transient errors (5xx/408/429), circuit breaker, store secrets in Key Vault, log correlation ID, map their errors to yours, and consider
an anti-corruption layer (adapter) so their model doesn't leak into yours.

---

## 5. API Gateway, BFF, Service Discovery, Reverse proxy, Sidecar

**Difficulty:** Hard · **Asked:** 21 times in the question bank

- **API Gateway** (Azure APIM, Ocelot, YARP, Kong, AWS API Gateway): single entry point → routing, authentication, rate limiting,
  caching, request aggregation, SSL termination, versioning. *"Expose only one service out of 10"* → only route that one through the
  gateway; keep others on a private network (VNet/internal cluster IPs).
  *"If one dependent API (e.g. payment) fails behind the gateway"* → timeout + circuit breaker, fallback/degraded response, queue the work, return 503 with Retry-After.
- **Aggregator pattern**: gateway/BFF calls several services in parallel and merges the results (`Task.WhenAll`).
- **BFF (Backend for Frontend)**: a dedicated backend per client type (web, mobile) shaping data for that UI and keeping tokens server-side.
- **Service discovery**: services find each other's addresses dynamically — Kubernetes DNS/Services, Consul, Azure Container Apps, .NET Aspire service discovery.
- **Reverse proxy**: sits in front of servers, forwards requests (Nginx, YARP, IIS ARR, Application Gateway).
- **Sidecar**: a helper container deployed alongside each service (logging agent, Envoy proxy, Dapr) — adds capabilities without changing service code.
- **"Multiple endpoints in the application — how to ensure a request goes to a particular API?"** → gateway routing rules / ingress path routing.

---

## 6. Resilience: Retry, Circuit Breaker, Timeout, Bulkhead, Fallback

**Difficulty:** Hard · **Asked:** 22 times in the question bank

*Asked as: "if a service is failing how do you implement circuit breaking and retry?", "what is resilience?", "Polly library",
"transient vs non-transient errors", "which design pattern to track a microservice not working".*

- **Resilience** = the system keeps working (perhaps degraded) when parts fail, and recovers automatically.
- **Transient errors**: temporary — timeouts, 503, 429, network blips, SQL deadlock victim → **retry**.
  **Non-transient**: 400, 401, 404, validation errors → retrying won't help.
- **Retry with exponential backoff + jitter**; only for idempotent operations (or with idempotency keys).
- **Circuit breaker**: after N failures **open** the circuit and fail fast for a period; then **half-open** allows a trial call; success
  closes it. Protects the failing service and your threads.
- **Timeout**, **Bulkhead** (isolate resources per dependency), **Fallback** (cached/default response).
- In .NET: **Polly** (v8 "resilience pipelines") and `Microsoft.Extensions.Http.Resilience`:

```csharp
// no-run (needs the Microsoft.Extensions.Http.Resilience package in an ASP.NET Core app)
builder.Services.AddHttpClient<ICrmClient, CrmClient>(c => c.BaseAddress = new Uri("https://crm.example.com"))
       .AddStandardResilienceHandler();   // rate limiter + total timeout + retry + circuit breaker + attempt timeout
```

A hand-written circuit breaker (asked as "write a circuit breaker implementation"):

```csharp
var breaker = new CircuitBreaker(failureThreshold: 2, openFor: TimeSpan.FromMilliseconds(200));
for (int i = 1; i <= 3; i++)
{
    try { await breaker.ExecuteAsync(() => Task.FromException<int>(new HttpRequestException("down"))); }
    catch (Exception ex) { Console.WriteLine($"Call {i}: {ex.GetType().Name} -> state {breaker.State}"); }
}
// Call 1: HttpRequestException -> state Closed
// Call 2: HttpRequestException -> state Open
// Call 3: InvalidOperationException -> state Open   (fails fast, the service is not called)
await Task.Delay(250);
Console.WriteLine(await breaker.ExecuteAsync(() => Task.FromResult(42)) + " " + breaker.State);   // 42 Closed

class CircuitBreaker
{
    private readonly int _threshold; private readonly TimeSpan _openFor;
    private int _failures; private DateTime _openedAt; private readonly object _lock = new();
    public string State { get; private set; } = "Closed";
    public CircuitBreaker(int failureThreshold, TimeSpan openFor) => (_threshold, _openFor) = (failureThreshold, openFor);

    public async Task<T> ExecuteAsync<T>(Func<Task<T>> action)
    {
        lock (_lock)
        {
            if (State == "Open")
            {
                if (DateTime.UtcNow - _openedAt < _openFor) throw new InvalidOperationException("Circuit open");
                State = "HalfOpen";                                   // let one trial call through
            }
        }
        try
        {
            T result = await action();
            lock (_lock) { _failures = 0; State = "Closed"; }
            return result;
        }
        catch
        {
            lock (_lock)
            {
                _failures++;
                if (State == "HalfOpen" || _failures >= _threshold) { State = "Open"; _openedAt = DateTime.UtcNow; }
            }
            throw;
        }
    }
}
```

**"3 microservices, the 2nd throws an error — how do you know which one?"** → distributed tracing: a **correlation/trace ID**
(W3C `traceparent`) propagated through every call and message, OpenTelemetry → Application Insights / Jaeger, structured logs with
the trace ID, the error response includes the trace ID, health checks + dashboards/alerts per service.

---

## 7. Data and transactions across services

**Difficulty:** Hard · **Asked:** 48 times in the question bank

### Saga pattern
A business transaction spanning services is split into **local transactions**; each publishes an event/message to trigger the next.
If a step fails, **compensating transactions** undo previous steps (refund payment, release stock).
- **Choreography**: services react to each other's events (no central coordinator) — simple, but flow is implicit.
- **Orchestration**: a central orchestrator (Durable Functions, MassTransit state machine, a workflow service) tells each service what to do — explicit flow, easier to monitor.

*"2 monolithic apps: one does CRUD, the other business logic; it fails — revert all changes"* / *"in microservices if one dependent
service's transaction fails, how do you handle it?"* → saga with compensation (or, if both share one DB, a single DB transaction).
Avoid 2PC/distributed transactions (MSDTC) across services — they lock resources and couple availability.

### Transactional Outbox pattern
Problem: you save an order **and** must publish `OrderPlaced`; if the DB commit succeeds but publishing fails (or vice versa) the system
is inconsistent. Solution: in the **same DB transaction** insert the order **and** a row into an `Outbox` table; a background worker
reads the outbox and publishes to the broker, marking rows as sent. Gives **at-least-once** delivery → consumers must be **idempotent**
(Inbox table / processed-message IDs). Libraries: MassTransit, NServiceBus, CAP.

### Idempotency and duplicates
*"How to make sure of duplicate & idempotent?", "Service Bus — how to check duplicate messages?"*
- Client sends an **Idempotency-Key** header; server stores key → result; repeats return the stored result.
- Consumers record processed `MessageId`s (unique index) and skip repeats.
- Azure Service Bus **duplicate detection** (enabled on the queue/topic, uses `MessageId` within a time window).
- Use natural unique constraints in the DB (`UNIQUE(OrderNumber)`).

### Consistency
- **Strong consistency**: every read sees the latest write (single SQL DB, transactions) — use for money, stock decrements.
- **Eventual consistency**: replicas/services converge after a delay — use for read models, search indexes, notifications.
- **CAP theorem**: during a network **P**artition you choose **C**onsistency or **A**vailability.

### Database per service and shared databases
*"Problems with multiple services using the same database"* — hidden coupling via schema, one team's migration breaks another,
no independent scaling/deployment, contention. Prefer DB-per-service; share data via APIs/events. **Choosing a DB per service**:
relational (orders, payments — transactions), document (catalog, flexible schema), key-value (session/cache), search (Elasticsearch), time-series.

### CQRS
Command Query Responsibility Segregation: **separate models for writes (commands) and reads (queries)**. Yes — *"will it have different
models for query and command?"* — commands use rich domain models + validation; queries use flat DTOs/projections, maybe a separate
read store updated by events. Benefits: optimise reads and writes independently, simpler queries, scale reads. Cost: complexity and
eventual consistency if stores are separate. *"5 services select data, 5 insert data"* → that is CQRS at service level: read services
use read replicas/caches; write services own the transactional DB and publish events.

### Event sourcing and event-driven architecture
- **Event-driven architecture**: components communicate by producing/consuming events (OrderPlaced) via a broker → loose coupling, scalability.
- **Event sourcing**: store **every state change as an immutable event**; current state = replay of events (plus snapshots).
  Full audit trail and time travel; harder querying (needs projections/CQRS) and schema evolution.

---

## 8. Domain-Driven Design (DDD)

**Difficulty:** Hard · **Asked:** 8 times in the question bank

- **Ubiquitous language**: code uses the same terms as the business experts.
- **Bounded context**: a boundary in which a model is consistent ("Customer" in Billing ≠ "Customer" in Support) — a natural microservice boundary.
- **Entity** (identity, e.g. Order #42), **Value object** (no identity, immutable, compared by value — Money, Address; C# `record`).
- **Aggregate / aggregate root**: a cluster of objects changed together and saved in one transaction, accessed only via the root (Order → OrderLines).
  Repositories exist **per aggregate root**.
- **Domain events** (`OrderPlaced`), **domain services** (logic that doesn't fit one entity), **anti-corruption layer** (translate external models).

---

## 9. Migrating a monolith / legacy app to microservices or .NET 8+

**Difficulty:** Hard · **Asked:** 3 times in the question bank

*Asked as: "method to transition a monolith into microservices", "legacy and modern systems — bridge the gap", "few APIs migrated, few not — how to
manage automatically?", "prerequisites before migrating to .NET Core".*

- **Strangler Fig pattern**: put a gateway/reverse proxy (YARP, APIM) in front of the monolith; move one capability at a time to a new service and
  re-route its URLs; the old code shrinks until it can be removed. This is how "some APIs migrated, some not" is handled transparently.
- Identify bounded contexts first, extract the least-coupled one, give it its own data (sync via events during transition), use an
  **anti-corruption layer** between old and new models.
- Run old and new side by side; feature flags; compare outputs (shadow traffic) before switching.
- For .NET Framework → .NET 8/10 specifics see [02-DotNet/13-legacy-mvc-migration.md](../02-DotNet/13-legacy-mvc-migration.md).

---

## 10. Non-functional requirements (NFRs)

**Difficulty:** Medium · **Asked:** 17 times in the question bank

*Asked as: "What is NFR?", "what are the non-functional requirements?"* — **how well** the system works, not *what* it does:
performance (p95 < 200 ms), scalability, availability (99.9%), reliability, security, maintainability, observability, usability,
compliance (GDPR), cost, disaster recovery (RPO/RTO). One company's final round gave a Task REST API spec with NFRs:
*performance <200 ms, thread safety, validation, error handling, observability (`ILogger`, `/health`), maintainability (layers)* — see
[02-DotNet/08-rest-api-design.md](../02-DotNet/08-rest-api-design.md) for the full solution.

**High availability (asked: "how to achieve 99.998% availability?")**: redundancy everywhere (multiple instances across availability zones,
multi-region active-active or active-passive with Front Door/Traffic Manager), no single point of failure, health probes + auto-healing,
stateless services, DB geo-replication with automatic failover groups, zero-downtime deployments, chaos testing, and SLAs of dependencies
multiplied together (two 99.95% services in series ≈ 99.9%). 99.99% ≈ 52 minutes downtime/year; 99.998% ≈ 10.5 minutes/year.

**Stateless (asked):** the server keeps no client session in memory between requests; every request carries what is needed (JWT, IDs).
Benefits: any instance can serve any request → horizontal scaling, easy failover, no sticky sessions.

**Principle of least privilege / fan-out (asked):** least privilege = minimum permissions needed. **Fan-out** = one message/request is
delivered to many consumers in parallel (topic with many subscriptions; SNS → many SQS queues).
