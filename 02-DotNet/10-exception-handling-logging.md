# Exception Handling, Logging and Observability in .NET

---

## 1. Exception handling guidelines (asked: "what guidelines do you follow?", "what code goes inside a catch block?")

**Difficulty:** Easy · **Asked:** 57 times in the question bank

1. **Catch only what you can handle** (retry, fallback, translate, add context). Otherwise let it bubble up to the global handler.
2. **Catch specific exceptions** (`SqlException`, `HttpRequestException`), most specific first; avoid empty `catch {}` (swallowing hides bugs).
3. **Rethrow with `throw;`** (keeps the stack trace), not `throw ex;`. To add context: `throw new OrderProcessingException("...", ex)` (keep the inner exception).
4. **Don't use exceptions for control flow** / expected outcomes (validation, "not found", low balance) — return results (`TryParse`, `Result<T>`, 404/400). Exceptions are expensive and meant for the unexpected.
5. **Release resources** with `using`/`finally`.
6. **Log once**, at the boundary (global handler), with context (correlation ID, user, input identifiers) — not at every layer (duplicates).
7. **Don't leak internals** to clients (no stack traces) — return ProblemDetails with a trace ID.
8. **Custom exceptions** for domain errors (`InsufficientStockException`) mapped to HTTP codes centrally.
9. In async code, `await` inside `try`; never `async void`; observe all tasks (`WhenAll`).

**What goes inside a catch block:** logging with context, cleanup/compensation, translating to a meaningful exception or result, retry for
transient errors — **not** silently ignoring.

**Handled vs unhandled errors (asked):** handled = caught and dealt with (a retry, a 404 response); unhandled = escapes to the top (global
middleware → 500; in a console app/thread → process crash; `AppDomain.UnhandledException` lets you log before termination).

**Try/catch in the calling (main) function or the called function?** Catch where you have enough context to **handle** it. Low-level code
usually lets exceptions propagate; the top layer (controller/global handler/main loop) catches to log and respond. A called function catches
only if it can recover or needs to add context.

**Exceptions in an enterprise app with many layers:** data layer throws/wraps infra exceptions → domain/application throws domain exceptions →
API layer: one **global exception handler** maps exception types to HTTP responses; nothing in between catches just to log-and-rethrow.

**Unit testing exceptions:** `Assert.Throws<ArgumentException>(() => sut.Do(null))` / `await Assert.ThrowsAsync<...>(...)` (xUnit), check
the message/ParamName; for multiple exception types use `[Theory]` with inputs mapped to expected types.

---

## 2. Global exception handling in ASP.NET Core (asked to write in many rounds)

**Difficulty:** Medium · **Asked:** 13 times in the question bank

**Option A — `IExceptionHandler` (.NET 8+, recommended):**

```csharp
// no-run
public sealed class GlobalExceptionHandler : IExceptionHandler
{
    private readonly ILogger<GlobalExceptionHandler> _logger;
    public GlobalExceptionHandler(ILogger<GlobalExceptionHandler> logger) => _logger = logger;

    public async ValueTask<bool> TryHandleAsync(HttpContext context, Exception exception, CancellationToken ct)
    {
        var (status, title) = exception switch
        {
            ValidationException => (StatusCodes.Status400BadRequest, "Validation failed"),
            NotFoundException => (StatusCodes.Status404NotFound, "Resource not found"),
            UnauthorizedAccessException => (StatusCodes.Status403Forbidden, "Forbidden"),
            _ => (StatusCodes.Status500InternalServerError, "An unexpected error occurred")
        };

        if (status >= 500) _logger.LogError(exception, "Unhandled exception for {Path}", context.Request.Path);
        else _logger.LogWarning("Handled {ExceptionType}: {Message}", exception.GetType().Name, exception.Message);

        context.Response.StatusCode = status;
        await context.Response.WriteAsJsonAsync(new ProblemDetails
        {
            Status = status,
            Title = title,
            Detail = status < 500 ? exception.Message : null,          // never leak internals for 500s
            Instance = context.Request.Path,
            Extensions = { ["traceId"] = context.TraceIdentifier }
        }, ct);
        return true;                                                  // handled
    }
}

// Program.cs
builder.Services.AddExceptionHandler<GlobalExceptionHandler>();
builder.Services.AddProblemDetails();
app.UseExceptionHandler();      // FIRST in the pipeline so it wraps everything
```

**Option B — custom exception middleware (works in every version; asked as "write a custom exception handling middleware"):**

```csharp
// no-run
public sealed class ExceptionMiddleware
{
    private readonly RequestDelegate _next;
    private readonly ILogger<ExceptionMiddleware> _logger;
    public ExceptionMiddleware(RequestDelegate next, ILogger<ExceptionMiddleware> logger) => (_next, _logger) = (next, logger);

    public async Task InvokeAsync(HttpContext context)
    {
        try
        {
            await _next(context);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Unhandled exception. TraceId {TraceId}", context.TraceIdentifier);
            if (context.Response.HasStarted) throw;                    // can't change headers any more
            context.Response.StatusCode = StatusCodes.Status500InternalServerError;
            context.Response.ContentType = "application/problem+json";
            await context.Response.WriteAsJsonAsync(new { title = "Server error", status = 500, traceId = context.TraceIdentifier });
        }
    }
}
// app.UseMiddleware<ExceptionMiddleware>();   // register first
```

**Option C — exception filter** (`IExceptionFilter`, MVC only — see [06-aspnetcore-fundamentals.md](06-aspnetcore-fundamentals.md)).
**Middleware vs filter for exceptions:** middleware catches everything (including other middleware, routing, minimal APIs); filters only see
exceptions from MVC actions/filters but have action context.

**"How does the middleware redirect to the global handler automatically?"** `UseExceptionHandler` wraps the rest of the pipeline in a
`try/catch`; on an exception it resets the response and **re-executes** the request through the handler path (`/error`) or calls the
registered `IExceptionHandler`s, so you write the error response in one place.

**"Our application has no exception handling — how do you introduce it?"** 1) Add global handling (IExceptionHandler + ProblemDetails) first —
immediate safety net + consistent responses; 2) add structured logging/App Insights to see what's failing; 3) define custom exception types and
mappings; 4) fix hotspots with local handling (retries for transient faults, validation for bad input); 5) add tests.

**Errors at different levels (asked: "controller, action method, globally"):** `try/catch` inside an action (local), `[TypeFilter(typeof(MyExceptionFilter))]`
on a controller, global filter in `AddControllers(o => o.Filters.Add(...))`, global middleware/`IExceptionHandler` for everything.

**Customised error responses** (asked): ProblemDetails with `type`, `title`, `status`, `detail`, `instance`, plus extensions (`traceId`,
`errors` for validation); customise via `AddProblemDetails(o => o.CustomizeProblemDetails = ctx => ...)`.

---

## 3. Exceptions in Azure Functions and background jobs

**Difficulty:** Medium · **Asked:** 4 times in the question bank

- In isolated-worker Functions use function **middleware** (`IFunctionsWorkerMiddleware`) for global handling + `ILogger`.
- For queue/Service Bus triggers, an unhandled exception makes the message **retry**; after `maxDeliveryCount` it goes to the **dead-letter queue**. Catch only to add context or to decide not to retry (non-transient → dead-letter explicitly).
- Partial success in a batch (5 messages, 3 succeed, 2 fail): process messages individually and complete/abandon each one, or return failed
  item IDs (e.g. Event Hub checkpointing / SQS partial batch response) so only failures are retried; make processing idempotent.
- `BackgroundService.ExecuteAsync`: an unhandled exception **stops the host** by default since .NET 6 (`BackgroundServiceExceptionBehavior.StopHost`) — wrap the loop body in try/catch + log.

---

## 4. Logging

**Difficulty:** Easy · **Asked:** 28 times in the question bank

**Logging mechanism to describe in an interview:** `ILogger<T>` everywhere (constructor-injected) → structured messages with properties →
providers/sinks: **Application Insights** (or OpenTelemetry exporter) in Azure, Serilog to Seq/Elasticsearch/Kibana, Datadog, Splunk.
Correlation ID per request (`Activity.Current.TraceId`), log levels configured per environment, alerts on error rates.

```csharp
// no-run
_logger.LogInformation("Order {OrderId} placed by {CustomerId} for {Amount}", order.Id, customerId, total);   // structured
_logger.LogError(ex, "Payment failed for order {OrderId}", order.Id);                                       // exception overload
using (_logger.BeginScope(new Dictionary<string, object> { ["CorrelationId"] = correlationId }))           // scope adds properties to every log inside
{
    ...
}
```

**Serilog integration (asked):**
```csharp
// no-run - NuGet: Serilog.AspNetCore
builder.Host.UseSerilog((ctx, cfg) => cfg
    .ReadFrom.Configuration(ctx.Configuration)       // levels/sinks from appsettings
    .Enrich.FromLogContext()
    .WriteTo.Console()
    .WriteTo.File("logs/app-.log", rollingInterval: RollingInterval.Day));
app.UseSerilogRequestLogging();                      // one concise log line per request
```

**"Write logs to a text file"** — Serilog/NLog file sink with rolling, or `File.AppendAllText` for a toy example (not thread-safe at scale).
**Why is it bad to write logs to a file inside a container?** Containers are ephemeral — files vanish on restart/rescale; the disk fills up;
you can't aggregate across replicas. Log to **stdout/stderr** and let the platform collect (Azure Monitor, Container Insights, Fluent Bit → ELK).

**Log levels and what to log:** Information for business events, Warning for recoverable issues, Error for failures, Debug/Trace in dev only.
Never log passwords, tokens, card numbers, PII (mask/redact).

**Where do logs go / how do CloudWatch or Azure Monitor pick them up?** The app writes to stdout or uses an SDK/agent: App Insights SDK/
OpenTelemetry exporter sends telemetry over HTTPS; on App Service/Functions the platform captures stdout; in AKS the Azure Monitor agent
(Container Insights) collects container stdout; on AWS the CloudWatch agent/awslogs driver (ECS) or Lambda runtime ships logs to CloudWatch Logs.

---

## 5. Observability: logs, metrics, traces

**Difficulty:** Medium · **Asked:** 21 times in the question bank

- **Logs** — discrete events with context. **Metrics** — numeric time series (request rate, latency p95, CPU, queue length) for dashboards
  and alerts. **Traces** — the path of one request across services (spans), linked by a **trace ID**.
- **OpenTelemetry** — vendor-neutral standard + SDKs for all three; .NET has built-in `ActivitySource`/`Meter`. Export to App Insights
  (Azure Monitor exporter), Jaeger, Zipkin, Grafana Tempo, Datadog. It propagates W3C `traceparent` headers across HTTP and messaging
  automatically, so logs from all microservices can be correlated by trace ID (*"how does OpenTelemetry handle logging and tracing in microservices?"*).
- **.NET Aspire** dashboard shows logs/traces/metrics locally (.NET 8+).
- **Health checks**: `AddHealthChecks().AddSqlServer(...).AddRedis(...)` + `MapHealthChecks("/health")`; separate **liveness** (process up) and
  **readiness** (dependencies OK) endpoints for Kubernetes probes and load balancers.

**Tools mentioned in the bank:** Application Insights / Azure Monitor / Log Analytics (KQL queries), Grafana (dashboards over Prometheus/
Azure Monitor/Loki), **ELK** (Elasticsearch + Logstash + **Kibana** — Kibana is the UI for searching logs and building visualisations; metrics
like error counts, response times, top endpoints), Datadog (APM, logs, infra metrics in one SaaS), Seq, Splunk, Dynatrace, New Relic.
*"Design consideration for Grafana over Application Insights?"* — Grafana when you need multi-source/multi-cloud dashboards, open-source
stack (Prometheus/Loki), or existing org standard; App Insights for zero-setup deep .NET/Azure integration (dependency tracking, live metrics, smart detection).
