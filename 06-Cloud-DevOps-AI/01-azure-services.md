# Azure Services for .NET Developers

The most-asked cloud topics in the bank: **Azure Functions, Service Bus, APIM, Key Vault/Managed Identity, App Service, Storage, Logic Apps,
Application Insights**. C# snippets need an Azure subscription/SDK, so they're marked `// no-run`.

---

## 1. Compute: App Service vs Functions vs AKS vs Container Apps vs VM

**Difficulty:** Easy · **Asked:** 25 times in the question bank

| Service | What | Use when |
|---|---|---|
| **App Service** (Web Apps) | Managed PaaS hosting for web apps/APIs (Windows/Linux, code or container); deployment slots, autoscale, custom domains/TLS, VNet integration | Typical ASP.NET Core APIs and web apps |
| **Azure Functions** | Serverless, event-driven functions; pay per execution (Consumption/Flex) or Premium/Dedicated | Event processing (queues, blobs, timers), small APIs, glue code, spiky workloads |
| **Azure Container Apps** | Serverless containers on Kubernetes (KEDA scaling, Dapr) without managing the cluster | Microservices in containers without K8s ops |
| **AKS** | Managed Kubernetes | Many containerised microservices, full K8s control, portability |
| **Virtual Machines** | IaaS | Full OS control, legacy software, lift-and-shift |
| **WebJobs** | Background jobs inside an App Service | Simple background tasks next to a web app |
| **Azure Batch** | Large-scale parallel/HPC jobs on pools of VMs | Rendering, simulations, massive batch processing |

- **App Service vs VM:** App Service = PaaS (no OS patching, built-in scaling/slots/TLS); VM = IaaS (you manage OS, patches, scaling).
- **AKS vs App Service:** AKS for many services needing orchestration, sidecars, custom networking and portability (with K8s expertise); App
  Service for simpler hosting with less ops.
- **Functions vs App Service API ("when is a Function better?"):** Functions for **event-driven**, short, independent units with bursty load and
  pay-per-use; App Service for a full API with many endpoints, steady traffic, long requests, middleware pipeline. *"Why App Service if we have APIM?"* —
  APIM is a **gateway** (doesn't run your code); App Service **hosts** the API behind it.
- **App Service plan tiers:** Free/Shared (dev), Basic, Standard (slots, autoscale), Premium v3 (more power, VNet), Isolated (App Service Environment).
- **App Service configuration:** *Application settings* (become environment variables, override appsettings.json; Key Vault references),
  *Connection strings*, *General settings* (stack, always-on, ARR affinity, HTTPS only). Deploy via CI/CD (zip deploy/container), use **deployment
  slots** (staging → swap) for zero-downtime releases.

---

## 2. Azure Functions (asked in many forms)

**Difficulty:** Medium · **Asked:** 60 times in the question bank

**Triggers** (what starts the function — exactly one): **HTTP**, **Timer** (CRON), **Queue Storage**, **Service Bus** (queue/topic), **Blob**,
**Event Grid**, **Event Hubs**, **Cosmos DB** (change feed), SQL (change tracking), Kafka, RabbitMQ.
**Bindings** = declarative input/output connections (e.g. output binding writes to a queue/blob/Cosmos without SDK code).

```csharp
// no-run  (isolated worker model, .NET 8)
public class OrderFunctions
{
    private readonly ILogger<OrderFunctions> _logger;
    private readonly IOrderService _orders;                                    // DI works in Functions (Program.cs registration)
    public OrderFunctions(ILogger<OrderFunctions> logger, IOrderService orders) => (_logger, _orders) = (logger, orders);

    [Function("ProcessOrder")]
    [ServiceBusOutput("order-confirmations", Connection = "ServiceBus")]       // output binding: return value goes to a queue
    public async Task<string> Run(
        [ServiceBusTrigger("orders", Connection = "ServiceBus")] OrderMessage message)   // trigger
    {
        _logger.LogInformation("Processing order {OrderId}", message.OrderId);
        await _orders.ProcessAsync(message);
        return JsonSerializer.Serialize(new { message.OrderId, Status = "Processed" });
    }

    [Function("NightlyCleanup")]
    public Task Cleanup([TimerTrigger("0 0 2 * * *")] TimerInfo timer) => _orders.ArchiveOldAsync();   // 02:00 every day

    [Function("GetOrder")]
    public async Task<IActionResult> Get([HttpTrigger(AuthorizationLevel.Function, "get", Route = "orders/{id}")] HttpRequest req, int id)
        => await _orders.GetAsync(id) is { } o ? new OkObjectResult(o) : new NotFoundResult();
}
```

- **In-process vs isolated worker:** in-process ran inside the Functions host (same .NET version as the host, tight coupling) — **support ended on
  10 Nov 2026**; the **isolated worker** runs your code in a separate process → any .NET version, full DI/middleware control, standard `Program.cs`.
  New work should use isolated.
- **Hosting plans and timeouts:** **Consumption** — scales to zero, cold starts, default timeout **5 min, max 10 min**; **Flex Consumption** (newer serverless plan,
  VNet support, faster scaling); **Premium** — pre-warmed instances (no cold start), VNet, default 30 min, can be unbounded; **Dedicated** (App Service plan).
  An **HTTP-triggered** function must respond within ~**230 seconds** (load balancer idle timeout) regardless of plan → use async patterns for longer work.
- **Scaling:** event-driven scale controller adds instances based on queue length/events; *"max concurrent calls"* configured in `host.json`
  (e.g. Service Bus `maxConcurrentCalls`, queue `batchSize`), `functionAppScaleLimit` to cap instances.
- **Durable Functions** = stateful workflows in code (orchestrator + activity functions; state checkpointed in storage). Patterns: **function chaining**,
  **fan-out/fan-in**, **async HTTP API** (returns a status URL — that's *how a function notifies completion*), **monitor**, **human interaction**
  (wait for external event), **aggregator** (durable entities). Orchestrations can run for days; activities follow normal timeouts.
  *"Normal vs durable function?"* — normal = stateless single execution; durable = orchestrated, stateful, long-running, with retries and checkpoints.
- **Security:** function keys/`AuthorizationLevel`, **Entra ID authentication** (Easy Auth), APIM in front, **managed identity** for outbound connections
  (no connection strings), private endpoints/VNet integration, IP restrictions, Key Vault references.
  *"Function inside a VNet vs outside calling an API"* — inside (VNet integration) it can reach private resources (private endpoints, on-prem via VPN)
  and outbound traffic can go through a NAT gateway with a static IP; outside it only reaches public endpoints.
- **Error handling/failover:** retries (`[ExponentialBackoffRetry]` for supported triggers; Service Bus redelivery up to `maxDeliveryCount` then DLQ),
  idempotent processing, poison-message handling, global middleware for logging, multi-region deployment with Front Door for HTTP failover.
- **Logging:** `ILogger` → Application Insights; correlate Service Bus → Function logs by **operation ID/trace context** propagated in message properties
  (diagnostic ID), which App Insights stitches into one end-to-end transaction.
- **Uploading a blob every 2 seconds** → a timer trigger can't go below 1-second CRON granularity reliably; better: the producer writes directly, or
  a long-running worker/WebJob; a timer of `*/2 * * * * *` works for simple cases.
- **"A blob created at 1 AM must notify stakeholders and store data"** → Blob trigger / Event Grid `BlobCreated` → Function → send email (Logic App /
  Communication Services / SendGrid) and write to the target storage.

---

## 3. Logic Apps vs Functions

**Difficulty:** Medium · **Asked:** 18 times in the question bank

- **Logic Apps** = low-code **workflow orchestration** with a visual designer and **400+ connectors** (Office 365, Salesforce, SAP, SFTP, SQL), triggers
  and actions; **Consumption** (multi-tenant, pay per action) vs **Standard** (single-tenant, VNet, stateful/stateless workflows).
- **Choose Logic Apps** for integration workflows connecting SaaS systems, approvals, schedules, with little custom code; **Functions** for custom
  logic, heavy processing, performance, unit-testable code. They're often combined (Logic App calls a Function).
- **Custom API in Logic Apps:** call any REST API with the HTTP action, or create a **custom connector** from an OpenAPI definition.
- **Update a Key Vault secret from a Logic App:** use the Key Vault connector (Set secret action) with the Logic App's managed identity having the
  *Key Vault Secrets Officer* role.
- **Testing Logic Apps:** run history (inputs/outputs per action), mock responses/static results, Standard workflows support unit testing in VS Code.

---

## 4. Messaging: Service Bus, Storage Queues, Event Grid, Event Hubs

**Difficulty:** Medium · **Asked:** 47 times in the question bank

| | Service Bus | Storage Queue | Event Grid | Event Hubs |
|---|---|---|---|---|
| Model | Enterprise **message broker**: queues + **topics/subscriptions** | Simple queue | **Event routing** (pub/sub of discrete events, push) | **Event streaming** (millions of events/sec, partitions, replay) |
| Message size | 256 KB (Standard) / up to 100 MB (Premium) | 64 KB | 1 MB events | 1 MB (Standard) |
| Features | FIFO via **sessions**, **dead-letter queue**, **duplicate detection**, transactions, scheduled messages, peek-lock, filters | Basic, cheap, huge volume, 7-day default TTL | Filters, retries, push to webhooks/Functions | Partitions, consumer groups, retention, Capture to storage, Kafka-compatible |
| Use | Commands/orders between services, reliable workflows | Simple background work | React to resource events (BlobCreated) | Telemetry, logs, IoT, analytics |

**Service Bus details (asked a lot):**
- **Queue vs Topic:** queue = point-to-point; **each message consumed by one receiver** (competing consumers). Topic = publish/subscribe;
  **each subscription gets its own copy**; subscriptions can have **filters** (SQL/correlation filters on message properties) and actions.
  *"Can a queue have multiple subscribers?"* — multiple **receivers** compete for messages; for every subscriber to get a copy use a **topic**.
  *"Why topics instead of queues?"* — when several independent consumers (billing, email, analytics) need the same event.
- **Receive modes:** **Peek-Lock** (default) — the message is locked (invisible to others) for the lock duration while you process it, then you
  **Complete** (delete), **Abandon** (release for retry), **Dead-letter**, or **Defer**; if the lock expires it reappears → at-least-once delivery.
  **Receive-and-Delete** — removed immediately on receive (fast, but lost if processing fails). *"Is the message deleted immediately?"* Not with
  peek-lock — only after `Complete`. *"If immediately deleted and processing fails, we lose it"* → that's why peek-lock + DLQ exists.
- **Message lifecycle:** sent → active → locked (peek-lock) → completed / abandoned (delivery count +1) → after **MaxDeliveryCount** (default 10) or TTL
  expiry → **dead-letter queue** (`<queue>/$deadletterqueue`).
- **DLQ:** holds messages that can't be processed (poison, expired, filter errors). Process them by a separate receiver: inspect `DeadLetterReason`,
  fix and **resubmit** to the main queue, or alert. Storage queues have **no built-in DLQ** (Functions move poison messages to `<queue>-poison`).
- **10 messages and 10 workers without concurrency issues:** peek-lock guarantees each message is locked to one receiver at a time; for ordering use
  **sessions** (all messages with the same `SessionId` handled by one receiver, in order — **FIFO**). Topics also support sessions on subscriptions.
- **Duplicate detection:** enable on the entity with a time window; duplicates by `MessageId` are dropped. Still make consumers **idempotent**.
- **Retain messages after delivery?** Service Bus deletes on completion; to keep history: also publish to a topic subscription used for archiving,
  use Event Hubs (retention + replay), or store messages in a DB.
- **Receiver can't keep up with the sender** → scale out consumers (competing consumers / KEDA), increase `PrefetchCount` and concurrency, batch
  processing, Premium tier, partitioning — this is the **Queue-Based Load Leveling** pattern (the queue absorbs spikes; the backend processes at its own pace).
- **Configurations for thousands of requests:** Premium tier (messaging units), partitioned entities, batching/prefetch, async send/receive, AMQP, connection reuse (`ServiceBusClient` singleton).
- **Multiple consumers on queues/topics, sync CRM API:** Function consumes the queue and calls the CRM API with retries + circuit breaker; failures
  dead-letter; the user is notified asynchronously (email/SignalR) or polls a status endpoint.

```csharp
// no-run  (Azure.Messaging.ServiceBus)
await using var client = new ServiceBusClient("<namespace>.servicebus.windows.net", new DefaultAzureCredential());
ServiceBusSender sender = client.CreateSender("orders");
await sender.SendMessageAsync(new ServiceBusMessage(BinaryData.FromObjectAsJson(order))
{
    MessageId = order.Id.ToString(),          // enables duplicate detection
    SessionId = order.CustomerId.ToString(),  // FIFO per customer (session-enabled queue)
    ApplicationProperties = { ["type"] = "OrderPlaced" }
});

ServiceBusProcessor processor = client.CreateProcessor("orders", new ServiceBusProcessorOptions
{
    AutoCompleteMessages = false, MaxConcurrentCalls = 8
});
processor.ProcessMessageAsync += async args =>
{
    try
    {
        await HandleAsync(args.Message.Body.ToObjectFromJson<Order>());
        await args.CompleteMessageAsync(args.Message);                         // delete from queue
    }
    catch (ValidationException ex)
    {
        await args.DeadLetterMessageAsync(args.Message, "Invalid", ex.Message);   // non-transient -> DLQ immediately
    }                                                                           // other exceptions -> lock expires -> retried
};
processor.ProcessErrorAsync += args => { Console.WriteLine(args.Exception); return Task.CompletedTask; };
await processor.StartProcessingAsync();
```

---

## 5. Storage accounts

**Difficulty:** Easy · **Asked:** 23 times in the question bank

One storage account provides: **Blob** (objects/files), **Queue**, **Table** (NoSQL key-value), **File shares** (SMB/NFS), and **Data Lake Storage Gen2**
(blob with hierarchical namespace).
- **Blob types:** **Block blobs** (most files — up to ~190 TB, uploaded in blocks), **Append blobs** (logging — append-only), **Page blobs** (random read/write, VM disks).
- **Access tiers:** **Hot** (frequent access), **Cool** (≥30 days), **Cold** (≥90 days), **Archive** (≥180 days, offline, hours to rehydrate). Set the tier
  per blob when uploading (`AccessTier = AccessTier.Cool`) or with **lifecycle management** rules (move to cool after 30 days, delete after 365) —
  *"Can we programmatically store a file in a hot or cold tier?"* Yes.
- **Blob vs File storage:** Blob = object storage via HTTP/SDK (unstructured data, web content, backups, data lakes); Files = managed **SMB/NFS file
  shares** mountable by VMs/on-prem servers (lift-and-shift apps expecting a file system).
- **Redundancy:** LRS, ZRS, GRS, GZRS (+ read-access RA-).
- **Security:** Entra ID RBAC + managed identity (preferred), **SAS tokens**, account keys (avoid), private endpoints, firewall, encryption at rest.

**SAS (Shared Access Signature):** a signed URL/token granting **limited access** (specific resource, permissions like read/write, start/expiry time,
IP range, HTTPS only) without sharing account keys. Types: **user delegation SAS** (signed with Entra ID credentials — recommended), service SAS,
account SAS. Use: let a browser upload/download a private blob directly, give a partner temporary access. *"Share private files but still let a user
download them"* → short-lived read SAS URL (AWS equivalent: **pre-signed URL**). Risk: anyone with the URL has access until expiry — keep it short; revoke via stored access policies or by rotating keys/user delegation keys.

```csharp
// no-run  (Azure.Storage.Blobs) - user delegation SAS for 15-minute read access
var service = new BlobServiceClient(new Uri("https://myacct.blob.core.windows.net"), new DefaultAzureCredential());
UserDelegationKey key = await service.GetUserDelegationKeyAsync(DateTimeOffset.UtcNow, DateTimeOffset.UtcNow.AddMinutes(15));
var sas = new BlobSasBuilder
{
    BlobContainerName = "reports", BlobName = "q3.pdf", Resource = "b",
    ExpiresOn = DateTimeOffset.UtcNow.AddMinutes(15)
};
sas.SetPermissions(BlobSasPermissions.Read);
var uri = new BlobUriBuilder(service.GetBlobContainerClient("reports").GetBlobClient("q3.pdf").Uri)
          { Sas = sas.ToSasQueryParameters(key, service.AccountName) }.ToUri();
```

**SFTP vs Data Lake (asked):** they're not alternatives — SFTP is a **transfer protocol** (partners push files); Data Lake is **storage**. Azure Blob/ADLS
supports **SFTP natively**, so partners can SFTP straight into the lake.
**Secure a Function ↔ Data Lake connection:** managed identity + RBAC (*Storage Blob Data Contributor* on the container), private endpoints; SAS only for external parties.

---

## 6. Key Vault, Managed Identity, configuration

**Difficulty:** Medium · **Asked:** 23 times in the question bank

- **Key Vault** stores **secrets** (connection strings, API keys), **keys** (encryption keys, HSM-backed), **certificates**; access audited; soft delete + purge protection.
- **Managed Identity** = an Entra ID identity for an Azure resource (App Service, Function, VM, AKS workload identity) — the app gets tokens
  **without any stored credential**. Types: **system-assigned** (tied to one resource's lifecycle) and **user-assigned** (standalone, shareable across resources).
- **Access Key Vault from ASP.NET Core:**
```csharp
// no-run  (Azure.Extensions.AspNetCore.Configuration.Secrets + Azure.Identity)
builder.Configuration.AddAzureKeyVault(new Uri("https://my-vault.vault.azure.net/"), new DefaultAzureCredential());
// secret "ConnectionStrings--Db" becomes configuration key "ConnectionStrings:Db"
var cs = builder.Configuration.GetConnectionString("Db");
```
  `DefaultAzureCredential` tries environment variables → managed identity → Visual Studio/Azure CLI login, so the same code works locally and in Azure.
  *"Access Key Vault without using it directly"* → App Service **Key Vault references** in app settings (`@Microsoft.KeyVault(SecretUri=...)`) — the
  app just reads configuration.
- **Restrict access to Key Vault:** Azure RBAC with least privilege (*Key Vault Secrets User* for the app's identity only), private endpoint + disabled public
  network access, firewall, separate vaults per environment, monitoring/alerts on access.
- **Separate environments and their access:** separate subscriptions or resource groups per environment, separate Key Vaults, RBAC per team, Azure Policy, pipeline environments with approvals.
- **Subscription vs resource group:** a **subscription** is a billing and access boundary (quotas, policies) under a tenant; a **resource group** is a
  logical container for resources sharing a lifecycle inside a subscription (deploy/delete/RBAC together). Management groups sit above subscriptions.
  **Subscription types** (asked): Free trial, Pay-As-You-Go, Enterprise Agreement, Microsoft Customer Agreement, CSP, Visual Studio/MSDN dev-test.
- **Azure Resource Manager (ARM)** — the deployment/management layer every request goes through (portal, CLI, IaC).

---

## 7. API Management (APIM)

**Difficulty:** Medium · **Asked:** 18 times in the question bank

A managed **API gateway + developer portal + management plane** in front of your backends (App Service, Functions, AKS, on-prem).
- **APIs** (imported from OpenAPI, backed by a service), **Operations**, **Products** (bundles of APIs with terms/quotas, published to developers),
  **Subscriptions** (a key per consumer for a product/API — `Ocp-Apim-Subscription-Key` header), **Policies** (XML pipeline: inbound → backend → outbound → on-error).
- **Common policies:** `validate-jwt` / `validate-azure-ad-token` (authentication for many APIs without code changes), `rate-limit-by-key`, `quota-by-key`,
  `ip-filter`, `cors`, `set-header`, `rewrite-uri`, `cache-lookup/cache-store`, `retry`, `set-backend-service`, `mock-response`, `return-response`,
  mask/remove headers, transform XML↔JSON. *"Multiple APIs need authentication without rewriting code"* → apply `validate-jwt` at the **product or all-APIs** scope.
- **Benefits:** single entry point, security, throttling, caching, versioning/revisions, analytics, developer onboarding, hide backend URLs, transform legacy APIs.
- **Security options:** subscription keys, OAuth2/JWT validation, client certificates (mTLS), IP filtering, managed identity to backends, VNet/private deployment, WAF in front (Front Door/App Gateway).
- **Service unavailable at APIM** → `retry` policy with backoff to the backend, circuit breaker on backends, `on-error` section returning a friendly 503 with `Retry-After`, multiple backends/load-balanced pool, health monitoring.
- **Configure a new endpoint:** add the operation (or re-import OpenAPI), attach to a product, apply policies, test in the portal, publish a new revision/version.

---

## 8. Identity: Entra ID (Azure AD)

**Difficulty:** Medium · **Asked:** 7 times in the question bank

App registrations (client ID, redirect URIs, **exposed scopes/app roles**), enterprise apps (service principals), users/groups, Conditional Access, MFA.
ASP.NET Core: `Microsoft.Identity.Web` (`AddMicrosoftIdentityWebApi`) validates tokens; React: **MSAL React** for sign-in (auth code + PKCE).
**How AD and SAS work with other services:** Entra ID issues tokens (users, managed identities) → RBAC on the target resource authorises; a **user
delegation SAS** is itself signed with an Entra-issued key, combining both.

---

## 9. Networking

**Difficulty:** Hard · **Asked:** 13 times in the question bank

- **VNet** = your private network in Azure (subnets, NSGs, route tables). **Design for front end, back end, DB:** separate subnets (web/app/data) with
  NSG rules allowing only web→app→data; DB reachable only via **private endpoint**; public entry only through App Gateway/Front Door (WAF); bastion for admin.
- **Private endpoint** = a private IP in your VNet for a PaaS service (SQL, Storage, Key Vault) → traffic stays on Microsoft's backbone, public access can be disabled.
  **Service endpoint** = older option that keeps the public IP but restricts by VNet.
- **Function in VNet A calling a function in VNet B:** **VNet peering** (or a hub-spoke with a firewall/VPN), VNet integration on the caller, private
  endpoint on the target, private DNS zones linked to both VNets, NSG rules allowing the traffic.
- **Load balancing options:** **Azure Load Balancer** (L4 TCP/UDP), **Application Gateway** (L7 regional, WAF, path routing, SSL offload), **Front Door**
  (global L7, CDN, WAF, multi-region failover), **Traffic Manager** (DNS-based global routing). **Sticky sessions** = session affinity (ARR affinity cookie
  in App Service) — keeps a user on one instance; avoid by being stateless.
- **Network security principles:** defence in depth, least privilege, zero trust (verify explicitly), segmentation, encryption in transit (TLS) and at rest, DDoS protection, WAF.

---

## 10. Monitoring: Application Insights, Azure Monitor, Log Analytics

**Difficulty:** Medium · **Asked:** 28 times in the question bank

- **Azure Monitor** = the platform (metrics + logs + alerts). **Log Analytics workspace** = where logs are stored and queried with **KQL**.
  **Application Insights** = APM for apps: requests, dependencies (SQL/HTTP calls with timings), exceptions, traces, custom events/metrics, live metrics,
  application map, availability tests, smart detection, end-to-end distributed tracing.
- **Configure in .NET:** `builder.Services.AddApplicationInsightsTelemetry()` (classic SDK) or **Azure Monitor OpenTelemetry**
  `builder.Services.AddOpenTelemetry().UseAzureMonitor()` with the connection string in configuration; `ILogger` logs flow into `traces`.
- **Query example (KQL):** `requests | where success == false | summarize count() by name, resultCode | order by count_ desc`.
- **Alerts:** metric alerts (CPU > 80%, failed requests), log alerts (KQL), action groups (email, Teams, PagerDuty, auto-scale, runbooks).
- **Dashboards/Workbooks**, Grafana integration. **Alternatives** if the client doesn't want App Insights: OpenTelemetry → Grafana/Prometheus/Loki/Tempo,
  ELK, Datadog, New Relic, Dynatrace, Seq.
- **Monitoring on-prem + cloud:** Azure Arc + Azure Monitor Agent for on-prem servers, OpenTelemetry/App Insights SDK in apps regardless of hosting, one Log Analytics workspace.
- **AKS monitoring:** Container Insights, Managed Prometheus + Managed Grafana, liveness/readiness probes.
- **Web app not responding** — check App Service *Diagnose and solve problems*, Health check, Log stream, App Insights failures/performance, recent
  deployments (swap back), CPU/memory metrics, restart/scale out, Kudu console, memory dump/profiler.

---

## 11. Data services

**Difficulty:** Medium · **Asked:** 10 times in the question bank

- **Azure Data Factory (ADF)** — managed **ETL/ELT** and data integration: **pipelines** (workflows) of **activities** (Copy, Data Flow, Lookup, ForEach,
  stored procedure, Azure Function), **datasets** (data shape/location), **linked services** (connection info + authentication — type, server/account name,
  credentials via managed identity or Key Vault), **integration runtimes** (Azure, self-hosted for on-prem, SSIS), **triggers** (schedule, tumbling window, storage event).
- **Azure SQL, Cosmos DB, Redis** — see [../04-SQL/04-database-design-nosql.md](../04-SQL/04-database-design-nosql.md).
- **ETL pipeline for IoT data** — IoT Hub/Event Hubs → Stream Analytics/Functions → ADLS/Cosmos/Data Explorer → Power BI.

---

## 12. Migrating on-prem .NET apps to Azure (asked by several companies)

**Difficulty:** Hard · **Asked:** 12 times in the question bank

1. **Assess**: inventory apps/DBs/dependencies, **Azure Migrate** (discovery, readiness, cost), App Service Migration Assistant, Data Migration Assistant.
2. **Choose a strategy per app (the "R"s):** **Rehost** (lift-and-shift to VMs), **Replatform** (App Service, Azure SQL Managed Instance — minimal code
   changes), **Refactor** (containers/AKS, Functions, modernise to .NET 8), **Rebuild**, **Replace** (SaaS), **Retire/Retain**. *"Lift and shift?"* = rehost.
3. **Landing zone**: subscriptions, networking (hub-spoke, VPN/ExpressRoute to on-prem), identity (Entra ID), policies, monitoring, Key Vault.
4. **Migrate data**: Azure Database Migration Service, backup/restore to SQL MI, verify (object counts, row counts, checksums), plan cutover with minimal downtime.
5. **Modernise config**: secrets to Key Vault, managed identities, App Insights, CI/CD + IaC.
6. **Test, cut over** (DNS switch), monitor, optimise cost.
**Cloud patterns for migration:** Strangler Fig, Anti-corruption layer, Gateway routing, Cache-aside, Queue-based load leveling, Retry/Circuit breaker, Valet key (SAS), Sidecar.
**Disaster recovery:** define **RPO/RTO**, geo-redundant storage, SQL failover groups, multi-region deployment behind Front Door, IaC to recreate environments, backups tested, runbooks.

---

## 13. End-to-end design examples

**Difficulty:** Hard · **Asked:** 19 times in the question bank

**"Develop a project from scratch, starting from cloud and microservices":** React SPA on Static Web Apps → Front Door + WAF → APIM → microservices
on Container Apps/AKS (ASP.NET Core, one DB each: Azure SQL / Cosmos) → Service Bus for async events → Functions for background jobs → Redis cache →
Key Vault + managed identities → App Insights/OpenTelemetry → Entra ID for auth → GitHub Actions/Azure DevOps with Bicep/Terraform, blue-green via slots/revisions.

**Synchronous vs asynchronous integration of customer data to a third-party CRM** (asked as a scenario):
- *Synchronous*: client → APIM → App Service/Function API validates and maps the data → calls the CRM API (HttpClient + Polly retry/circuit breaker,
  secrets from Key Vault) → returns the CRM's response to the client.
- *Asynchronous*: client → API returns **202** after putting the payload on a **Service Bus queue** → Function consumes, transforms, calls the CRM with retries;
  failures → DLQ + alert; result stored and the user notified (email/SignalR/webhook) or polls a status endpoint.
- *Before calling the CRM*: auth details (OAuth client credentials/API key), contract (OpenAPI), validation, mapping, idempotency key, rate limits.
- *CRM fails briefly*: retry with exponential backoff for transient errors (5xx/429/timeouts), circuit breaker, queue to buffer.
- *Status codes*: 400 invalid request, 202 accepted for async, 201 created, 502/503 when the CRM is down.
- *Third-party API returns 401 because the key changed*: alert, rotate the secret in Key Vault (app reads it dynamically or restarts), circuit breaker to stop
  hammering, users see a friendly "temporarily unavailable" message, monitoring for auth failures.
