# REST API Design — Verbs, Status Codes, Idempotency, Versioning, Caching, Rate Limiting

---

## 1. REST and its constraints

**Difficulty:** Easy · **Asked:** 66 times in the question bank

**REST** (Representational State Transfer, Roy Fielding 2000) is an **architectural style** for networked APIs where **resources** are
identified by URLs and manipulated through a uniform set of HTTP methods using representations (JSON/XML).

**The 6 REST constraints (asked as "REST principles"):**
1. **Client–server** — UI and data storage separated, evolve independently.
2. **Stateless** — every request contains everything needed; the server keeps no client session. *"If REST is stateless, how do two APIs
   communicate/keep context?"* — via tokens (JWT), IDs in URLs, and shared state in a DB/cache — not server memory.
3. **Cacheable** — responses declare whether they can be cached (`Cache-Control`, `ETag`).
4. **Uniform interface** — resource URIs, standard methods, self-descriptive messages, HATEOAS (links to related actions).
5. **Layered system** — client can't tell whether it talks to the server or a proxy/gateway/cache.
6. **Code on demand** (optional) — server can send executable code (JavaScript).

**REST vs RESTful:** REST is the style; a RESTful API is one that follows it. **Web API vs REST API** — "Web API" is any HTTP API (ASP.NET
Web API is Microsoft's framework); it is RESTful only if it follows the constraints.

**Richardson Maturity Model:** Level 0 — one endpoint, POX/RPC over HTTP (SOAP-style); Level 1 — resources (`/orders/42`);
Level 2 — HTTP verbs + status codes properly (most "REST" APIs); Level 3 — HATEOAS (hypermedia links).

**Resource naming:** nouns, plural, hierarchical: `GET /api/customers/7/orders?status=open&page=2&pageSize=20&sort=-createdAt`.
Not `/getOrders` or `/createOrder`. Use kebab-case or lowercase, version in the URL or header.

---

## 2. HTTP verbs

**Difficulty:** Easy · **Asked:** 33 times in the question bank

| Verb | Purpose | Body | Safe | **Idempotent** | Typical success code |
|---|---|---|---|---|---|
| `GET` | Read | No | ✅ | ✅ | 200 OK |
| `POST` | Create / non-idempotent action | Yes | ❌ | ❌ | 201 Created (+ `Location`) / 200 / 202 |
| `PUT` | **Replace** the whole resource (or create at a known URI) | Yes | ❌ | ✅ | 200 / 204 (201 if created) |
| `PATCH` | **Partial** update | Yes (JSON Patch / merge patch) | ❌ | ❌ by spec (can be made idempotent) | 200 / 204 |
| `DELETE` | Remove | Usually no | ❌ | ✅ | 204 No Content (or 200/202) |
| `HEAD` | Headers only (exists? size?) | No | ✅ | ✅ | 200 |
| `OPTIONS` | Allowed methods, **CORS preflight** | No | ✅ | ✅ | 204 |

**Safe** = doesn't change server state. **Idempotent** = calling it N times has the same effect on the server as calling it once
(the *response* may differ — e.g. a second DELETE returns 404, but the resource is still gone).

**PUT vs PATCH vs POST (asked in nearly every round):**
- `PUT /users/7` with the **full** user → replaces it; missing fields are reset. Repeating it gives the same state → idempotent.
- `PATCH /users/7` with `{ "email": "new@x.com" }` → changes only that field.
- `POST /users` → creates a new user each time → two calls = two users → not idempotent.
- *"Can POST be used for retrieval / update?"* — technically yes; justified for **complex searches** whose criteria are too large or sensitive
  for a URL (`POST /orders/search`), or when GET bodies aren't supported. Don't use GET to change data — GETs are cached, prefetched, logged in URLs, retried by proxies.
- *"Why not GET for saving and POST for retrieving?"* — breaks semantics, caching and safety; GET parameters appear in logs/browser history.
- *"What happens if we PUT a record that has been deleted?"* — either **404 Not Found** (most common for update-only APIs) or create it
  (**201**) if your API allows client-defined IDs (PUT as upsert). Document the behaviour; with concurrency control return **409/412**.
- *"How to differentiate PATCH from POST?"* — PATCH targets an **existing** resource URI with partial changes; POST targets a collection or action.

**Idempotency in practice (asked: "how to manage idempotency on the server side?"):**
- PUT/DELETE are naturally idempotent if implemented as "set state to X".
- For POST (payments, orders) accept an **`Idempotency-Key`** header: store key + response; a retry with the same key returns the stored
  response instead of creating a duplicate. Add a unique DB constraint as a safety net.

---

## 3. HTTP status codes

**Difficulty:** Easy · **Asked:** 21 times in the question bank

| Range | Meaning | Common codes |
|---|---|---|
| **1xx** | Informational | 100 Continue, 101 Switching Protocols (WebSockets) |
| **2xx** | Success | **200 OK**, **201 Created**, **202 Accepted** (async processing), **204 No Content** |
| **3xx** | Redirection | **301** Moved Permanently, **302** Found (temporary), **304 Not Modified** (cache/ETag), 307/308 (redirect keeping the method) |
| **4xx** | **Client** error | **400 Bad Request** (validation), **401 Unauthorized** (not authenticated), **403 Forbidden** (authenticated but not allowed), **404 Not Found**, 405 Method Not Allowed, 406 Not Acceptable, **409 Conflict** (duplicate/concurrency), 412 Precondition Failed (ETag), **413 Payload Too Large**, **415 Unsupported Media Type** (wrong `Content-Type`), 422 Unprocessable Entity (semantic validation), **429 Too Many Requests** (rate limited) |
| **5xx** | **Server** error | **500 Internal Server Error**, 501 Not Implemented, **502 Bad Gateway**, **503 Service Unavailable** (+ `Retry-After`), **504 Gateway Timeout** |

- **401 vs 403**: 401 = "who are you?" (missing/invalid/expired token → re-authenticate); 403 = "I know you, but you can't do this" (role/permission).
- *"HTTP code for invalid input?"* → **400** (or 422). *"Error code 529?"* — not a standard HTTP status; some providers use it for
  "site overloaded" — answer that it's non-standard and you'd map it to 503-style retry handling.
- *"How to handle 429?"* — client: respect `Retry-After`, exponential backoff, reduce concurrency; server: rate limiter returns 429.
- **How to show messages to users based on codes:** return **ProblemDetails** (RFC 7807/9457) `{ type, title, status, detail, traceId, errors }`;
  the UI maps 400 → field errors, 401 → redirect to login, 403 → "no access", 404 → not-found page, 5xx → generic message + trace ID.

---

## 4. Designing an API from scratch (asked: "explain endpoint creation from scratch", "considerations for a new public API")

**Difficulty:** Medium · **Asked:** 6 times in the question bank

1. **Understand the resource and consumers** — operations, data, volumes, SLAs, who calls it (public/partner/internal).
2. **Contract first**: URIs, verbs, request/response DTOs, status codes, errors (ProblemDetails) → **OpenAPI** spec, review with consumers.
3. **Security**: HTTPS only, authentication (OAuth2/JWT, API keys for partners), authorisation (roles/policies/scopes), input validation,
   rate limiting, CORS for browsers, no sensitive data in URLs, least-privilege DB access.
4. **Validation & errors**: DTO validation (400), domain errors (409/422), global exception handler (500 with trace ID, no stack traces).
5. **Pagination, filtering, sorting** for collections; projections/partial responses (`?fields=id,name`) — *"return partial result based on client requirement"*.
6. **Versioning strategy** from day one.
7. **Performance**: async I/O, caching, compression, efficient queries, `CancellationToken`.
8. **Observability**: structured logging, correlation IDs, metrics, tracing, health checks.
9. **Documentation**: Swagger UI, examples, changelog. **Testing**: unit, integration (`WebApplicationFactory`), contract and load tests.
10. **Deployment**: CI/CD, backward-compatible changes, feature flags.

**CRUD with 3 endpoints instead of 5?** (asked: "convert 5 APIs to 3") — `GET /products/{id?}` (one or all), `POST /products` (create),
`PUT /products/{id}` (update) — or collapse create+update into a PUT upsert; delete can be a soft-delete via PATCH status. Mention it's
possible but separate, well-named endpoints are usually clearer.

**Login endpoint "accepts username and password and returns the user object" — what would you check?** POST only (never GET — credentials
in the URL/logs), HTTPS, don't return the password hash/sensitive fields (DTO), return a token rather than the full user, rate-limit/lockout
against brute force, generic error message ("invalid credentials" — don't reveal which part was wrong), audit logging.

---

## 5. Worked example: Task API with NFRs (one company's final round)

**Difficulty:** Hard · **Asked:** 6 times in the question bank

**Spec:** CRUD for tasks `{id: guid, title: string (required, max 100), description, status: Pending|InProgress|Completed, createdAt}`;
endpoints `POST /api/tasks`, `GET /api/tasks`, `GET /api/tasks/{id}`, `PATCH /api/tasks/{id}/status`, `DELETE /api/tasks/{id}`;
**NFRs:** in-memory storage (`Dictionary`/`ConcurrentDictionary`), safe for concurrent requests, < 200 ms, 400 for validation, 404 not found,
500 for unhandled errors, `ILogger`, `/health`, clean separation (Controller/endpoint → Service → Repository).

Create with `dotnet new web -n TaskApi` and replace `Program.cs` with:

```csharp
// no-run (ASP.NET Core - dotnet new web)
using System.Collections.Concurrent;
using System.ComponentModel.DataAnnotations;
using System.Text.Json.Serialization;

var builder = WebApplication.CreateBuilder(args);
builder.Services.AddSingleton<ITaskRepository, InMemoryTaskRepository>();   // singleton: the store must outlive requests
builder.Services.AddScoped<ITaskService, TaskService>();
builder.Services.AddProblemDetails();                                         // RFC 7807 bodies for errors
builder.Services.AddHealthChecks();
builder.Services.ConfigureHttpJsonOptions(o =>
    o.SerializerOptions.Converters.Add(new JsonStringEnumConverter()));      // "status": "Pending" instead of 0

var app = builder.Build();
app.UseExceptionHandler();                                                    // unhandled -> 500 ProblemDetails (no stack trace leaked)
app.MapHealthChecks("/health");

var tasks = app.MapGroup("/api/tasks");

tasks.MapPost("/", (CreateTaskRequest req, ITaskService svc) =>
{
    var errors = Validate(req);
    if (errors.Count > 0) return Results.ValidationProblem(errors);          // 400
    var created = svc.Create(req);
    return Results.Created($"/api/tasks/{created.Id}", created);              // 201 + Location
});

tasks.MapGet("/", (ITaskService svc) => Results.Ok(svc.GetAll()));
tasks.MapGet("/{id:guid}", (Guid id, ITaskService svc) =>
    svc.Get(id) is { } t ? Results.Ok(t) : Results.NotFound());               // 404

tasks.MapPatch("/{id:guid}/status", (Guid id, UpdateStatusRequest req, ITaskService svc) =>
{
    // accept the status as text and parse it ourselves, so a bad value is a 400 (not a deserialization 500)
    if (!Enum.TryParse<TaskItemStatus>(req.Status, ignoreCase: true, out var status) || !Enum.IsDefined(status))
        return Results.ValidationProblem(new Dictionary<string, string[]> { ["status"] = new[] { "Use Pending, InProgress or Completed." } });
    return svc.UpdateStatus(id, status) is { } t ? Results.Ok(t) : Results.NotFound();
});

tasks.MapDelete("/{id:guid}", (Guid id, ITaskService svc) => svc.Delete(id) ? Results.NoContent() : Results.NotFound());

app.Run();

static Dictionary<string, string[]> Validate(object model)
{
    var results = new List<ValidationResult>();
    Validator.TryValidateObject(model, new ValidationContext(model), results, validateAllProperties: true);
    return results.GroupBy(r => r.MemberNames.FirstOrDefault() ?? "")
                  .ToDictionary(g => g.Key, g => g.Select(r => r.ErrorMessage ?? "Invalid").ToArray());
}

public enum TaskItemStatus { Pending, InProgress, Completed }
public sealed record TaskItem(Guid Id, string Title, string? Description, TaskItemStatus Status, DateTime CreatedAt);
public sealed class CreateTaskRequest
{
    [Required, StringLength(100)] public string Title { get; set; } = "";
    [StringLength(1000)] public string? Description { get; set; }
}
public sealed record UpdateStatusRequest(string Status);

public interface ITaskRepository
{
    void Add(TaskItem item);
    TaskItem? Get(Guid id);
    IReadOnlyList<TaskItem> GetAll();
    TaskItem? Update(Guid id, Func<TaskItem, TaskItem> change);
    bool Delete(Guid id);
}

public sealed class InMemoryTaskRepository : ITaskRepository
{
    private readonly ConcurrentDictionary<Guid, TaskItem> _items = new();       // thread-safe for concurrent requests
    public void Add(TaskItem item) => _items[item.Id] = item;
    public TaskItem? Get(Guid id) => _items.TryGetValue(id, out var t) ? t : null;
    public IReadOnlyList<TaskItem> GetAll() => _items.Values.OrderBy(t => t.CreatedAt).ToList();
    public bool Delete(Guid id) => _items.TryRemove(id, out _);
    public TaskItem? Update(Guid id, Func<TaskItem, TaskItem> change)
    {
        while (_items.TryGetValue(id, out var current))
        {
            if (_items.TryUpdate(id, change(current), current)) return _items[id];   // compare-and-swap: no lost updates
        }
        return null;
    }
}

public interface ITaskService
{
    TaskItem Create(CreateTaskRequest request);
    TaskItem? Get(Guid id);
    IReadOnlyList<TaskItem> GetAll();
    TaskItem? UpdateStatus(Guid id, TaskItemStatus status);
    bool Delete(Guid id);
}

public sealed class TaskService : ITaskService
{
    private readonly ITaskRepository _repo;
    private readonly ILogger<TaskService> _logger;
    public TaskService(ITaskRepository repo, ILogger<TaskService> logger) => (_repo, _logger) = (repo, logger);

    public TaskItem Create(CreateTaskRequest r)
    {
        var item = new TaskItem(Guid.NewGuid(), r.Title.Trim(), r.Description, TaskItemStatus.Pending, DateTime.UtcNow);
        _repo.Add(item);
        _logger.LogInformation("Task {TaskId} created", item.Id);                  // structured logging
        return item;
    }
    public TaskItem? Get(Guid id) => _repo.Get(id);
    public IReadOnlyList<TaskItem> GetAll() => _repo.GetAll();
    public TaskItem? UpdateStatus(Guid id, TaskItemStatus status) => _repo.Update(id, t => t with { Status = status });
    public bool Delete(Guid id)
    {
        bool deleted = _repo.Delete(id);
        if (deleted) _logger.LogInformation("Task {TaskId} deleted", id);
        return deleted;
    }
}
```
**How it meets the NFRs (say this):** O(1) dictionary operations keep responses well under 200 ms; `ConcurrentDictionary` + `TryUpdate`
give thread safety; DataAnnotations → 400 ValidationProblem; `UseExceptionHandler` + `AddProblemDetails` → 500 without leaking internals;
`ILogger` structured logs; `/health` endpoint; separated endpoint/service/repository layers registered via DI (swap the repository for EF Core later).

---

## 6. API versioning

**Difficulty:** Medium · **Asked:** 15 times in the question bank

*Asked as: "how to achieve versioning", "how to update the Web API version", "manage changes in an API consumed by multiple clients",
"legacy client needs the old behaviour while new clients get the new one", "versioning disadvantages and how to decide whether to version".*

Strategies: **URL segment** `/api/v2/orders` (most visible, cache-friendly), **query string** `?api-version=2.0`, **header** `X-Api-Version: 2`,
**media type** `Accept: application/vnd.company.v2+json`. Library: **Asp.Versioning.Http / Asp.Versioning.Mvc**:

```csharp
// no-run
builder.Services.AddApiVersioning(o =>
{
    o.DefaultApiVersion = new ApiVersion(1, 0);
    o.AssumeDefaultVersionWhenUnspecified = true;     // old clients without a version keep working
    o.ReportApiVersions = true;                       // api-supported-versions response header
    o.ApiVersionReader = ApiVersionReader.Combine(new UrlSegmentApiVersionReader(), new HeaderApiVersionReader("X-Api-Version"));
});

[ApiController, ApiVersion("1.0"), ApiVersion("2.0"), Route("api/v{version:apiVersion}/orders")]
public class OrdersController : ControllerBase
{
    [HttpGet, MapToApiVersion("1.0")] public IActionResult GetV1() => Ok("v1 shape");
    [HttpGet, MapToApiVersion("2.0")] public IActionResult GetV2() => Ok("v2 shape");
}
```
**When to version:** only for **breaking changes** (removing/renaming fields, changing types/semantics, new required inputs). Additive changes
(new optional fields, new endpoints) don't need a new version — consumers must ignore unknown fields (tolerant reader).
**Disadvantages:** multiple code paths to maintain/test, documentation per version, clients lag behind. Mitigate with deprecation headers
(`Sunset`, `Deprecation`), timelines, and usage telemetry before removing a version.

---

## 7. Content negotiation, JSON vs XML

**Difficulty:** Medium · **Asked:** 11 times in the question bank

**Content negotiation** = the server chooses the response format based on the request's **`Accept`** header (and parses input based on
`Content-Type`). JSON is the default in ASP.NET Core; add XML with `builder.Services.AddControllers().AddXmlSerializerFormatters()`;
`ReturnHttpNotAcceptable = true` → 406 when the format isn't supported. **MediaTypeFormatter** = the ASP.NET Web API 2 name for input/output formatters.
*"Read two types — JSON and XML — from a single endpoint"* / *"legacy expects XML, new expects JSON"*: content negotiation does it.
*"Can we convert XML to JSON?"* — yes: deserialize XML to objects then serialize as JSON, or `JsonConvert.SerializeXmlNode` (Newtonsoft).
*"Which to choose?"* — JSON: lighter, native to JavaScript, the web default; XML: schemas/namespaces, legacy/SOAP/enterprise integrations.
**JSON response has null properties — remove them:** `builder.Services.AddControllers().AddJsonOptions(o =>
o.JsonSerializerOptions.DefaultIgnoreCondition = JsonIgnoreCondition.WhenWritingNull);`.
**Serialization libraries:** `System.Text.Json` (built in, fast), Newtonsoft.Json (Json.NET, more features). Serialization = object → JSON/XML/bytes; deserialization = back.

---

## 8. Caching APIs

**Difficulty:** Medium · **Asked:** 13 times in the question bank

| Type | Where | How | Note |
|---|---|---|---|
| **In-memory** | Each server's RAM | `IMemoryCache` (`GetOrCreateAsync`, absolute/sliding expiration, `SizeLimit`) | Fastest; not shared across instances; lost on restart |
| **Distributed** | Redis / SQL Server / NCache | `IDistributedCache`, `StackExchange.Redis` | Shared by all instances, survives restarts; network + serialization cost |
| **HybridCache** (.NET 9) | L1 memory + L2 distributed | `HybridCache.GetOrCreateAsync` | Stampede protection, tags |
| **HTTP response caching** | Browser / proxies / CDN | `Cache-Control: public, max-age=60`, `ETag` + `If-None-Match` → 304, `[ResponseCache]` | Client-side; no server memory |
| **Output caching** (.NET 7) | Server | `AddOutputCache` + `.CacheOutput()` | Server stores whole responses; supports tag-based eviction |

- *"What data would you cache?"* Read-heavy, rarely changing, expensive to compute: reference data, product catalogue, config, permissions, computed reports.
  Not: highly volatile or user-sensitive data without per-user keys.
- **TTL/expiration**: absolute (expire at a fixed time) vs sliding (extend on access) — combine both so hot entries can't live forever. Invalidate on writes.
- **Web API caching disadvantages:** stale data, invalidation complexity, memory usage, cache stampede, per-user data leaking via shared caches (always vary by auth/user).
- **In-proc vs out-of-proc** (asked): in-proc = in the app's memory (fast, per instance); out-of-proc = separate process/server (Redis, SQL state server).

```csharp
// no-run
public async Task<Product?> GetProductAsync(int id, CancellationToken ct) =>
    await _cache.GetOrCreateAsync($"product:{id}", async entry =>
    {
        entry.AbsoluteExpirationRelativeToNow = TimeSpan.FromMinutes(10);
        entry.SlidingExpiration = TimeSpan.FromMinutes(2);
        return await _db.Products.AsNoTracking().FirstOrDefaultAsync(p => p.Id == id, ct);
    });
```

---

## 9. Rate limiting / throttling

**Difficulty:** Medium · **Asked:** 8 times in the question bank

**What:** limit how many requests a client can make in a window. **Why:** security (brute force, scraping, DoS), fair use, protect
downstream resources/cost. **Throttling** from a performance perspective = deliberately slowing/queueing requests so the system stays healthy.

ASP.NET Core (.NET 7+) built-in middleware:
```csharp
// no-run
builder.Services.AddRateLimiter(o =>
{
    o.RejectionStatusCode = StatusCodes.Status429TooManyRequests;
    o.AddPolicy("per-user", ctx => RateLimitPartition.GetFixedWindowLimiter(
        partitionKey: ctx.User.Identity?.Name ?? ctx.Connection.RemoteIpAddress?.ToString() ?? "anon",
        factory: _ => new FixedWindowRateLimiterOptions { PermitLimit = 100, Window = TimeSpan.FromMinutes(1) }));
});
app.UseRateLimiter();
app.MapGet("/api/orders", () => "...").RequireRateLimiting("per-user");
```
Algorithms: **fixed window**, **sliding window**, **token bucket** (allows bursts), **concurrency limiter**. Other tools: Azure APIM
(`rate-limit-by-key`, `quota-by-key`), Azure Front Door/WAF, AWS API Gateway throttling, AspNetCoreRateLimit (older library), Nginx `limit_req`.
In a multi-instance deployment keep counters in a shared store (Redis) or enforce at the gateway.
*"Rate limiting in APIM while scaling the backend — do we lose requests?"* Rejected requests get 429 (the client should retry with backoff); scaling
the backend raises the limit you can afford; to avoid loss, put spikes into a **queue** instead of rejecting.

---

## 10. Securing and documenting APIs (summary; details in 09)

**Difficulty:** Medium · **Asked:** 17 times in the question bank

HTTPS + HSTS, OAuth2/JWT, policies/roles, validate input, parameterised queries, rate limiting, CORS whitelist, API keys for partners
(`x-api-key` header checked by middleware or APIM subscription keys), secrets in Key Vault, security headers, logging without PII,
dependency scanning, OWASP API Top 10.

**Swagger / OpenAPI:** OpenAPI is the **specification** (JSON/YAML describing endpoints, models, auth); Swagger UI is the interactive docs
tool. .NET 9+ has built-in `AddOpenApi()`/`MapOpenApi()` (Microsoft.AspNetCore.OpenApi); Swashbuckle/NSwag are popular libraries.
Advantages: interactive testing, client **code generation** (NSwag, Kiota, OpenAPI Generator), contract-first development.
- **Hide an endpoint from Swagger:** `[ApiExplorerSettings(IgnoreApi = true)]` or `.ExcludeFromDescription()`.
- **Disable Swagger in production:** only call `app.UseSwagger()` inside `if (app.Environment.IsDevelopment())`.
- **Group/categorise APIs:** `[Tags("Orders")]`, `.WithTags("Orders")`, `GroupName` per version.
- **Sharing APIs with clients:** publish the OpenAPI document, a developer portal (APIM), Postman collections, SDKs.
**Testing tools:** Postman (collections, environments, tests, Newman in CI), Swagger UI, Fiddler (inspect/modify traffic), curl, `.http` files
in Visual Studio/VS Code, k6/JMeter for load. *"How to find if the API can take the load of N users?"* — load test (k6, JMeter, Azure Load
Testing) with realistic scenarios, watch p95 latency/error rate/CPU/DB DTU, find the breaking point.

---

## 11. REST vs SOAP vs WCF vs gRPC vs GraphQL

**Difficulty:** Medium · **Asked:** 20 times in the question bank

| | REST | SOAP / WCF | gRPC | GraphQL |
|---|---|---|---|---|
| Format | JSON (any) | XML envelope | Protobuf binary | JSON |
| Transport | HTTP | HTTP, TCP, named pipes, MSMQ (WCF) | HTTP/2 | HTTP |
| Contract | OpenAPI (optional) | WSDL (strict) | `.proto` (strict) | Schema (strict) |
| Strengths | Simple, cacheable, ubiquitous, browser-friendly | WS-* standards (WS-Security, transactions, reliable messaging) | Fast, small payloads, streaming, codegen | Client asks exactly the fields it needs; one endpoint |
| Weak | Over/under-fetching, no strict contract | Heavy, complex config | Limited browser support, not human-readable | Caching harder, query complexity |
| Use | Public/web APIs | Legacy enterprise/banking integrations | Internal microservice calls | Front ends aggregating many sources |

**WCF essentials (asked):** **ABC** = **A**ddress (where), **B**inding (how: `BasicHttpBinding` (SOAP 1.1, interoperable), `WSHttpBinding`
(WS-* security/transactions), `NetTcpBinding` (fast, .NET-to-.NET), `NetNamedPipeBinding` (same machine), `NetMsmqBinding` (queued),
`WebHttpBinding` (REST)), **C**ontract (what: `[ServiceContract]`, `[OperationContract]`, `[DataContract]`, `[FaultContract]`).
Consume it by adding a **service reference** (generates a proxy from WSDL) and configuring the endpoint/binding.
**When WCF over REST?** Existing SOAP consumers, need for WS-Security/transactions/reliable messaging, non-HTTP transports (TCP, MSMQ)
inside an enterprise. **Why Web API over WCF?** Simpler, lightweight JSON, HTTP-native (caching, verbs), works for browsers/mobile, cross-platform
.NET Core (WCF server isn't in .NET Core; CoreWCF is a community port). *"Which configuration is difficult in WCF compared to REST?"* — bindings,
security modes and behaviours in `web.config` (`system.serviceModel`) versus a few lines in Program.cs.

**SignalR** — real-time push (see 06). **"How to call multiple APIs in a single call"** — aggregator endpoint/BFF or GraphQL.
