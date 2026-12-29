# ASP.NET Core Fundamentals — Hosting, Pipeline, Middleware, Filters, Routing, Configuration

ASP.NET Core snippets need a web project (`dotnet new web` / `dotnet new webapi`) — online console compilers can't run them,
so they are marked `// no-run`.

---

## 1. .NET Framework vs .NET Core vs .NET 5+ vs .NET Standard

**Difficulty:** Easy · **Asked:** 63 times in the question bank

| | .NET Framework (4.x) | .NET Core 1–3.1 → **.NET 5, 6, 7, 8, 9, 10** | .NET Standard |
|---|---|---|---|
| Platforms | **Windows only** | Windows, Linux, macOS, containers | A **specification** (API contract), not a runtime |
| Open source | Reference source only | Fully open source | — |
| Hosting | IIS only (System.Web) | Kestrel, IIS (in/out of process), Nginx, Docker, Windows service | — |
| Performance | Older | Much faster (Kestrel, Span, JIT improvements) | — |
| Deployment | Machine-wide install | Side-by-side versions, self-contained, single-file, Native AOT | — |
| DI, config, logging | Third-party / web.config | **Built in** | — |
| Status | Maintenance (4.8.1 last) | Active, yearly releases (even = LTS) | Last version 2.1; replaced by targeting `net8.0` etc. |
| App models | WebForms, WCF server, WF, ASP.NET MVC 5 | ASP.NET Core MVC/Web API/Minimal APIs, Razor Pages, Blazor, gRPC, SignalR, Worker services, MAUI | — |

- **.NET Standard** lets one library run on both .NET Framework and .NET Core (*"how to enable code sharing across .NET platforms"* →
  target `netstandard2.0`, or **multi-target** `<TargetFrameworks>net48;net8.0</TargetFrameworks>`). *"How can we use the same code in .NET 4.8 and .NET 8?"* — exactly that.
- **Why was .NET Core introduced?** Cross-platform, cloud/container-ready, high performance, modular (NuGet), side-by-side versioning, open source.
- **Why is .NET Framework still in production?** Huge existing apps (WebForms, WCF, Windows-only dependencies), it's still supported with
  Windows, and migration costs money/risk.
- **Advantages of .NET Core** (asked many times): cross-platform, performance, built-in DI/config/logging, unified MVC + Web API,
  minimal APIs, cloud-native features (health checks, OpenTelemetry), container friendly, CLI tooling.

---

## 2. Program.cs, hosting model, Kestrel, IIS

**Difficulty:** Medium · **Asked:** 16 times in the question bank

**.NET 6+ minimal hosting** (`Program.cs` replaces `Startup.cs`):

```csharp
// no-run
var builder = WebApplication.CreateBuilder(args);     // 1. host: config (appsettings, env vars, user secrets), logging, DI container

builder.Services.AddControllers();                     // 2. register services (old Startup.ConfigureServices)
builder.Services.AddScoped<IOrderService, OrderService>();
builder.Services.AddAuthentication().AddJwtBearer();

var app = builder.Build();                             // 3. build the app (container is now read-only)

app.UseExceptionHandler("/error");                     // 4. middleware pipeline (old Startup.Configure) - ORDER MATTERS
app.UseHttpsRedirection();
app.UseAuthentication();
app.UseAuthorization();
app.MapControllers();                                  // 5. endpoints

app.Run();                                             // 6. start Kestrel and listen
```
**Startup.cs (pre-.NET 6) — "the two main methods":** `ConfigureServices(IServiceCollection)` registers dependencies;
`Configure(IApplicationBuilder, IWebHostEnvironment)` builds the middleware pipeline.

- **Kestrel**: the cross-platform, high-performance web server built into ASP.NET Core. Can face the internet directly or sit behind a
  **reverse proxy** (IIS, Nginx, Apache, Azure Front Door/App Gateway) for TLS offloading, load balancing, port sharing.
- **IIS hosting models:** **in-process** (default; app runs inside the IIS worker process `w3wp.exe` via ANCM — fastest) vs
  **out-of-process** (IIS forwards requests to a separate Kestrel process). Asked as *"InProcess and out of process"*.
- **"How does .NET Core support web servers other than IIS?"** — the app *is* a console app that hosts Kestrel; any reverse proxy can forward to it.
- **Ways to host an API:** IIS, Azure App Service, containers (AKS, Container Apps, ECS), Linux VM with Nginx + systemd, Windows Service,
  Azure Functions (for serverless endpoints).

---

## 3. Request lifecycle / pipeline (asked: "explain the request pipeline from a Postman hit to the response")

**Difficulty:** Medium · **Asked:** 13 times in the question bank

1. Client (Postman/browser) resolves DNS → TCP connection → **TLS handshake** → sends an HTTP request.
2. Load balancer / reverse proxy / API gateway forwards to an instance.
3. **Kestrel** parses the raw bytes into an `HttpContext` (Request, Response, User, Items, RequestServices).
4. A **DI scope** is created for the request.
5. The **middleware pipeline** runs in order: exception handler → HSTS/HTTPS redirection → static files → routing → CORS → authentication →
   authorization → rate limiting → custom middleware → endpoint.
6. **Routing** matches the URL to an endpoint (controller action or minimal API handler).
7. For MVC: **filters** run (authorization → resource → model binding → action filters → action → result filters), model binding and
   validation populate parameters.
8. The action calls services → DB/other APIs.
9. The result (`IActionResult`) is **serialised** (content negotiation, JSON by default) into the response.
10. Response flows **back through the middleware in reverse order**; Kestrel writes bytes; the DI scope is disposed.

**MVC request lifecycle (classic, asked):** routing → controller factory creates the controller → action invoker → authorization filters →
model binding → action filters → action executes → result filters → view engine renders the view (or a result is serialised) → response.

---

## 4. Middleware

**Difficulty:** Medium · **Asked:** 135 times in the question bank

**Middleware** = a component in the request pipeline that can inspect/modify the request, call the **next** middleware, and inspect/modify
the response on the way back (Chain of Responsibility). Each is a `RequestDelegate` (`Task Invoke(HttpContext)`).

**Built-in middleware:** `UseExceptionHandler`, `UseDeveloperExceptionPage`, `UseHsts`, `UseHttpsRedirection`, `UseStaticFiles`, `UseRouting`,
`UseCors`, `UseAuthentication`, `UseAuthorization`, `UseRateLimiter`, `UseResponseCaching`, `UseResponseCompression`, `UseSession`,
`UseOutputCache`, `UseHealthChecks`/`MapHealthChecks`, `UseSwagger`.

**Order matters** (asked): exception handling first (so it catches everything), `UseRouting` before `UseCors`/`UseAuthentication`/`UseAuthorization`,
authentication **before** authorization, endpoints last.

### `Use` vs `Run` vs `Map` (vs `MapWhen`, `UseWhen`)

```csharp
// no-run
app.Use(async (context, next) =>                     // Use: does something, then calls the next middleware
{
    Console.WriteLine("Use - before");
    await next(context);
    Console.WriteLine("Use - after");                // runs on the way back
});

app.Map("/health-simple", branch =>                   // Map: branches the pipeline by PATH prefix
    branch.Run(async ctx => await ctx.Response.WriteAsync("OK")));

app.MapWhen(ctx => ctx.Request.Query.ContainsKey("debug"),   // MapWhen: branch by any condition
    branch => branch.Run(ctx => ctx.Response.WriteAsync("debug branch")));

app.Run(async context =>                              // Run: TERMINAL middleware, no `next` - the pipeline ends here
    await context.Response.WriteAsync("Hello from Run"));
```
- **Terminating (short-circuit) middleware**: doesn't call `next` — e.g. `app.Run`, static files when a file is found, a rate limiter returning 429,
  an IP-blocking middleware returning 403. *"How to terminate middleware?"* → don't call `next()` and write the response.
- **Real-time scenario of `app.Run`**: a fallback "404 / service is up" responder at the end of a pipeline, or a tiny health endpoint.

### Custom middleware (asked to write in almost every interview)

```csharp
// no-run
public sealed class RequestTimingMiddleware
{
    private readonly RequestDelegate _next;
    private readonly ILogger<RequestTimingMiddleware> _logger;

    public RequestTimingMiddleware(RequestDelegate next, ILogger<RequestTimingMiddleware> logger)
    {
        _next = next;           // middleware classes are created ONCE (singleton-like):
        _logger = logger;       // inject only singletons in the constructor...
    }

    public async Task InvokeAsync(HttpContext context /*, IScopedService scoped */)   // ...and scoped services as InvokeAsync parameters
    {
        var sw = System.Diagnostics.Stopwatch.StartNew();
        context.Response.OnStarting(() =>                       // add a header before the response starts streaming
        {
            context.Response.Headers["X-Elapsed-Ms"] = sw.ElapsedMilliseconds.ToString();
            return Task.CompletedTask;
        });
        try
        {
            await _next(context);
        }
        finally
        {
            _logger.LogInformation("{Method} {Path} -> {Status} in {Elapsed} ms",
                context.Request.Method, context.Request.Path, context.Response.StatusCode, sw.ElapsedMilliseconds);
        }
    }
}

public static class RequestTimingMiddlewareExtensions
{
    public static IApplicationBuilder UseRequestTiming(this IApplicationBuilder app) => app.UseMiddleware<RequestTimingMiddleware>();
}

// Program.cs
app.UseRequestTiming();
```
**Steps/care points for custom middleware:** constructor takes `RequestDelegate next`; method `Invoke`/`InvokeAsync(HttpContext)`;
inject scoped services as method parameters (not constructor — captive dependency); always `await next(context)` unless short-circuiting;
don't write to the response after `next` if it already started (`context.Response.HasStarted`); handle exceptions; register with `UseMiddleware<T>`
in the right position. Alternative: implement `IMiddleware` (factory-activated, can be registered as scoped).

**"Apply custom middleware to a specific controller only?"** Middleware is global by nature; options: `app.UseWhen(ctx => ctx.Request.Path.StartsWithSegments("/api/orders"), b => b.UseMiddleware<X>())`,
or use an **action filter** / endpoint filter instead, or `[MiddlewareFilter]`.

**What happens if one middleware throws?** The exception propagates back up through the earlier middleware; the exception-handling
middleware (registered first) catches it and produces a 500/ProblemDetails. If nothing catches it, Kestrel returns 500 and logs it.

**Middleware execution order question** (given `UseMiddleware<Logging>(); UseMiddleware<Authentication>(); UseMiddleware<Response>()`):
request: Logging → Authentication → Response; response: Response → Authentication → Logging (reverse, like nested function calls).

---

## 5. Filters (MVC / Web API)

**Difficulty:** Medium · **Asked:** 43 times in the question bank

Filters run **inside** the MVC action invocation pipeline (after routing selected a controller action) and have access to MVC context
(action arguments, `ModelState`, the `IActionResult`).

**Types and execution order:**
1. **Authorization filters** (`[Authorize]`, `IAuthorizationFilter`) — first; can short-circuit with 401/403.
2. **Resource filters** (`IResourceFilter`) — before model binding; caching, short-circuit.
3. **Model binding + validation** happen here.
4. **Action filters** (`IActionFilter`/`ActionFilterAttribute`) — before/after the action; validation, logging, modifying arguments.
5. **Exception filters** (`IExceptionFilter`) — handle exceptions thrown by actions/filters (not by middleware).
6. **Result filters** (`IResultFilter`) — before/after the result executes (add headers, wrap responses).
(+ **Endpoint filters** for minimal APIs, .NET 7.)

**Can we change the order?** Yes: scope order (global → controller → action for "before" methods, reversed for "after"), and the `Order`
property (`IOrderedFilter`) — lower runs first.

```csharp
// no-run
public sealed class ValidateModelAttribute : ActionFilterAttribute
{
    public override void OnActionExecuting(ActionExecutingContext context)
    {
        if (!context.ModelState.IsValid)
            context.Result = new BadRequestObjectResult(context.ModelState);   // short-circuit before the action
    }
}

public sealed class GlobalExceptionFilter : IExceptionFilter
{
    private readonly ILogger<GlobalExceptionFilter> _logger;
    public GlobalExceptionFilter(ILogger<GlobalExceptionFilter> logger) => _logger = logger;
    public void OnException(ExceptionContext context)
    {
        _logger.LogError(context.Exception, "Unhandled exception in {Action}", context.ActionDescriptor.DisplayName);
        context.Result = new ObjectResult(new { error = "Something went wrong" }) { StatusCode = 500 };
        context.ExceptionHandled = true;
    }
}

// register globally
builder.Services.AddControllers(o => o.Filters.Add<GlobalExceptionFilter>());
// or per controller/action: [ValidateModel], [ServiceFilter(typeof(MyFilter))] (filter resolved from DI), [TypeFilter(typeof(MyFilter))]
```

### Middleware vs Filters (asked constantly)

| | Middleware | Filter |
|---|---|---|
| Scope | **Every** request (static files, minimal APIs, MVC) | Only MVC/Razor Pages actions (endpoint filters for minimal APIs) |
| Position | ASP.NET Core pipeline, before routing picks an action | Inside the MVC action invocation |
| Context | `HttpContext` only | `ActionExecutingContext` — action arguments, `ModelState`, controller, result |
| Granularity | Global (or path branches) | Global, per controller, per action via attributes |
| Use for | Cross-cutting HTTP concerns: exception handling, logging, CORS, auth, compression, correlation IDs, rate limiting | MVC-specific concerns: model validation, action-level auth, caching a specific action, transforming action results |

**"Measure request/response time — middleware or filter?"** Middleware if you want the **total** time for every request (including
other middleware and serialization); an action filter if you only want the **action's** execution time for specific endpoints.
**"Can we use filters instead of middleware?"** Only for MVC endpoints, and they won't see requests that never reach MVC (404s, static files).

**Authorization filter / Authorize attribute** (asked): `[Authorize]` → user must be authenticated; `[Authorize(Roles = "Admin,SuperAdmin")]`
→ any of those roles; `[Authorize(Policy = "CanRead")]` → policy; `[AllowAnonymous]` overrides (e.g. the login endpoint — *"how do you exclude the
login request when you use an auth middleware?"* → `[AllowAnonymous]` / `.AllowAnonymous()` on that endpoint).

---

## 6. Routing

**Difficulty:** Easy · **Asked:** 37 times in the question bank

- **Conventional routing** (MVC with views): templates in Program.cs — `app.MapControllerRoute("default", "{controller=Home}/{action=Index}/{id?}")`.
- **Attribute routing** (Web APIs): `[Route("api/[controller]")]` on the controller, `[HttpGet("{id:int}")]` on actions. Route
  **constraints**: `{id:int}`, `{name:alpha}`, `{date:datetime}`, `{id:guid}`, `{slug:regex(...)}`; optional `{id?}`; defaults `{page=1}`.
- **Endpoint routing** (.NET Core 3+): `UseRouting` selects the endpoint early so CORS/auth middleware know which endpoint (and its metadata) will run.
- **Multiple paths to one action** (asked: `api/payment/add` and `api/payment/add1`): put two route attributes on the same action.
- *"Why do we declare `[HttpPost("name")]`?"* — the string is the route template appended to the controller route (`api/orders/name`).

```csharp
// no-run
[ApiController]
[Route("api/[controller]")]            // api/payment
public class PaymentController : ControllerBase
{
    [HttpPost("add")]
    [HttpPost("add1")]                 // both URLs hit this action
    public IActionResult Add(PaymentDto dto) => Ok();

    [HttpGet("{id:int}")]              // api/payment/5  (constraint: int only)
    public IActionResult Get(int id) => Ok(id);
}
```
**Controller vs ControllerBase** (asked): `ControllerBase` has everything for APIs (`Ok`, `BadRequest`, `NotFound`, `CreatedAtAction`, `ModelState`,
`User`); `Controller` derives from it and **adds view support** (`View()`, `PartialView()`, `ViewBag`, `TempData`). Use `ControllerBase` for Web APIs.
**`[ApiController]`** adds: automatic 400 on invalid `ModelState` (ProblemDetails), binding source inference (`[FromBody]` for complex types),
attribute routing required.

**MVC controller vs Web API controller (asked "MVC vs Web API"):** in ASP.NET Core they're unified — the same `Controller` pipeline. MVC actions
typically return views (HTML); API actions return data (JSON/XML) with HTTP semantics. In old ASP.NET they were separate frameworks
(`System.Web.Mvc.Controller` vs `System.Web.Http.ApiController`).

---

## 7. Model binding, sources, validation

**Difficulty:** Medium · **Asked:** 24 times in the question bank

**Model binding** maps HTTP request data to action parameters. Sources and attributes:

| Attribute | Source | Example |
|---|---|---|
| `[FromRoute]` | URL path segment | `api/orders/{id}` |
| `[FromQuery]` | Query string | `?page=2&size=20` |
| `[FromBody]` | Request body (JSON/XML via input formatters); **only one per action** | `POST` payload |
| `[FromForm]` | Form fields / multipart (file uploads `IFormFile`) | HTML forms |
| `[FromHeader]` | HTTP header | `X-Correlation-Id` |
| `[FromServices]` | DI container | inject a service into one action |
| `[AsParameters]` | Minimal APIs: bind a class's properties from several sources | |

(`FromUri` was ASP.NET Web API 2's equivalent of `FromQuery`.) **Path vs query parameters:** path identifies the **resource**
(`/orders/42`); query string **filters/sorts/pages** a collection (`/orders?status=open&page=2`).
*"Force reading a value from the body instead of the URL"* → `[FromBody]`.
*"Restrict the user from passing the `Id` property from UI/Postman"* → use a separate **input DTO without `Id`** (best), or `[BindNever]`
on the property, or `[JsonIgnore]`, then set `Id` server-side — prevents **over-posting/mass assignment**.

**Validation:**
- **Data annotations**: `[Required]`, `[StringLength(100)]`, `[Range(1, 10)]`, `[EmailAddress]`, `[RegularExpression]`, `[Compare]`.
- **Custom attribute**: derive from `ValidationAttribute` and override `IsValid`; or implement `IValidatableObject` for cross-field rules.
- **FluentValidation** library for complex, testable rules.
- With `[ApiController]`, invalid models return **400 ProblemDetails** automatically; otherwise check `ModelState.IsValid`.
- *"Where does data validation happen?"* — at the boundary (DTO validation in the API) **and** domain invariants in the domain/service layer;
  the DB enforces constraints as the last line of defence. Client-side validation is for UX only, never trusted.

```csharp
// no-run
public class CreateTaskRequest
{
    [Required, StringLength(100)]
    public string Title { get; set; } = "";

    [NotInPast]                                       // custom data annotation
    public DateTime? DueDate { get; set; }
}

public sealed class NotInPastAttribute : ValidationAttribute
{
    protected override ValidationResult? IsValid(object? value, ValidationContext context) =>
        value is DateTime d && d < DateTime.UtcNow
            ? new ValidationResult($"{context.MemberName} cannot be in the past.")
            : ValidationResult.Success;
}
```
**Two buttons — one triggers required validation, the other doesn't** (old WebForms/MVC question): use **validation groups**
(WebForms `ValidationGroup`) or `formnovalidate` on the second submit button / separate actions with separate view models.

---

## 8. Configuration (appsettings, environments, Key Vault, options)

**Difficulty:** Medium · **Asked:** 17 times in the question bank

- Sources, **later wins**: `appsettings.json` → `appsettings.{Environment}.json` → **user secrets** (Development) → **environment variables** →
  **command-line args** (+ Azure App Configuration / **Key Vault** when added). *"What happens when the same key is in appsettings.json and Key Vault?"* —
  the provider **added last** overrides (Key Vault is usually added after JSON, so it wins).
- Read: `builder.Configuration["Smtp:Host"]`, `GetValue<int>("Smtp:Port")`, `GetSection("Smtp").Get<SmtpOptions>()`, or the **options pattern**:
  `builder.Services.Configure<SmtpOptions>(builder.Configuration.GetSection("Smtp"))` → inject `IOptions<SmtpOptions>`.
- **`IOptions<T>`** (singleton, read once) vs **`IOptionsSnapshot<T>`** (scoped, recomputed per request — picks up file changes) vs
  **`IOptionsMonitor<T>`** (singleton, `CurrentValue` + `OnChange` — for singletons needing live reload).
- **Environment** is set by `ASPNETCORE_ENVIRONMENT` (Development/Staging/Production) → `app.Environment.IsDevelopment()`.
  *"How to mention dev or prod on the server?"* → that environment variable (App Service *Application settings*, Docker `-e`, launchSettings.json locally).
- **Environment variables** can override any key: `Smtp__Host` (double underscore = `:`). Yes — *"can we put it in environment variables?"*
- **Secrets**: never in appsettings committed to Git. Locally `dotnet user-secrets`; in Azure **Key Vault** with **managed identity**
  (`builder.Configuration.AddAzureKeyVault(new Uri(vaultUri), new DefaultAzureCredential())`), or App Service Key Vault references.
- **Moving `web.config` settings to `appsettings.json`** (migration): `appSettings` → JSON keys/sections; `connectionStrings` →
  `"ConnectionStrings": {}` read by `GetConnectionString`; `system.web` settings → middleware/options in Program.cs; IIS-specific bits stay in a generated `web.config` for IIS hosting.
- *"How to dynamically read configuration files — what pattern?"* — `reloadOnChange: true` (default for appsettings) + `IOptionsMonitor<T>`/`IOptionsSnapshot<T>` (Options/Observer pattern).

---

## 9. Logging

**Difficulty:** Easy · **Asked:** 51 times in the question bank

- Built-in `ILogger<T>` abstraction (`Microsoft.Extensions.Logging`), providers: Console, Debug, EventSource, Application Insights,
  **Serilog**/**NLog** (sinks to files, Seq, Elasticsearch, Splunk, Datadog).
- **Log levels**: Trace < Debug < Information < Warning < Error < Critical. Configure per category in `appsettings.json` → `Logging:LogLevel`.
- **Structured logging**: `logger.LogInformation("Order {OrderId} placed by {UserId}", id, user)` — named properties are queryable; don't use string interpolation.
- *"How is the logger instance passed?"* — constructor injection of `ILogger<MyClass>` (registered automatically by the host).
- More in [10-exception-handling-logging.md](10-exception-handling-logging.md).

---

## 10. Minimal APIs vs controllers

**Difficulty:** Medium · **Asked:** 4 times in the question bank

```csharp
// no-run
app.MapGet("/api/tasks/{id:guid}", async (Guid id, ITaskService svc) =>
        await svc.GetAsync(id) is { } task ? Results.Ok(task) : Results.NotFound())
   .WithName("GetTask")
   .RequireAuthorization();
```
| | Minimal APIs (.NET 6+) | Controllers |
|---|---|---|
| Ceremony | Lambdas/handlers, very little code | Classes, attributes, conventions |
| Performance | Slightly faster, Native AOT friendly | Slightly more overhead |
| Features | Endpoint filters, route groups (`MapGroup`), `TypedResults`, OpenAPI | Full MVC filters, model binding customisation, conventions, views |
| Best for | Microservices, small/focused APIs | Large APIs, teams used to MVC, complex filter needs |
| Mix? | **Yes**, both can live in the same app | |

*"Why can't we use minimal APIs for bigger projects?"* — you **can** (organise with route groups and extension methods per feature); the
concern is organisation discipline, not capability.

---

## 11. Background services, Worker service, IHostedService

**Difficulty:** Medium · **Asked:** 3 times in the question bank

- `IHostedService` (`StartAsync`/`StopAsync`) / `BackgroundService` (override `ExecuteAsync`) run long-running work inside the host.
- **Worker Service** template = a host without the web stack for queue consumers, schedulers, daemons; can run as a Windows Service
  (`UseWindowsService`) or Linux systemd service, or in a container. *"How can a Windows Service/background job be hosted in Azure?"* —
  WebJobs (App Service), Azure Functions (timer/queue triggers), Container Apps jobs, AKS CronJobs, or a VM.
- Background services are **singletons** — create a scope (`IServiceScopeFactory.CreateScope()`) to use scoped services like `DbContext`.
- **"Copy a large file using a background service"** → enqueue the job (Channel), the `BackgroundService` consumes it and streams the copy
  with `CopyToAsync` + cancellation token, reporting progress.

---

## 12. HttpClient and IHttpClientFactory

**Difficulty:** Medium · **Asked:** 12 times in the question bank

**Problems with `new HttpClient()` per request:** each instance holds its own connection pool; disposing it leaves sockets in
`TIME_WAIT` → **socket exhaustion** under load. A single static `HttpClient` fixes that but **doesn't respect DNS changes** (connections live forever).

**`IHttpClientFactory`** (`builder.Services.AddHttpClient(...)`) pools and recycles `HttpMessageHandler`s (default lifetime 2 minutes)
→ no socket exhaustion **and** DNS changes are honoured; central configuration (base address, headers, timeouts), **named** and **typed** clients,
**DelegatingHandler** pipeline (auth token, logging, correlation ID), Polly resilience integration.

```csharp
// no-run
builder.Services.AddTransient<AuthHeaderHandler>();
builder.Services.AddHttpClient<IProductsClient, ProductsClient>(c =>
{
    c.BaseAddress = new Uri("https://fakestoreapi.com/");
    c.Timeout = TimeSpan.FromSeconds(10);
})
.AddHttpMessageHandler<AuthHeaderHandler>()            // outgoing middleware
.AddStandardResilienceHandler();                       // retry + circuit breaker + timeouts (Microsoft.Extensions.Http.Resilience)

public sealed class ProductsClient : IProductsClient
{
    private readonly HttpClient _http;
    public ProductsClient(HttpClient http) => _http = http;       // typed client: HttpClient injected

    public async Task<IReadOnlyList<Product>> GetByCategoryAsync(string category, CancellationToken ct) =>
        await _http.GetFromJsonAsync<List<Product>>($"products/category/{Uri.EscapeDataString(category)}", ct) ?? new();
}

// DelegatingHandler: adds the bearer token to every outgoing request
public sealed class AuthHeaderHandler : DelegatingHandler
{
    private readonly ITokenProvider _tokens;
    public AuthHeaderHandler(ITokenProvider tokens) => _tokens = tokens;
    protected override async Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken ct)
    {
        request.Headers.Authorization = new("Bearer", await _tokens.GetTokenAsync(ct));
        return await base.SendAsync(request, ct);
    }
}
```
**HttpClient vs Service Bus** (asked "which should we use?"): HttpClient for synchronous request/response where the caller needs an answer
now; Service Bus for asynchronous, reliable, decoupled delivery that survives the receiver being down.

---

## 13. Session, state management, caching (summary)

**Difficulty:** Easy · **Asked:** 31 times in the question bank

- **HTTP is stateless**; state options: client-side (cookies, local/session storage, hidden fields, query string, JWT claims) and
  server-side (Session with `AddSession` + distributed cache, `TempData`, cache, database).
- Session default idle timeout in ASP.NET Core: **20 minutes** (`IdleTimeout`); in classic ASP.NET also 20 minutes.
- **State in a REST API**: keep the API stateless; pass identity in the token and state in the DB/cache.
- **Caching types**: in-memory (`IMemoryCache` — per server), distributed (`IDistributedCache` — Redis/SQL — shared by all servers),
  **HybridCache** (.NET 9: L1 memory + L2 distributed, stampede protection), response caching (HTTP `Cache-Control` headers, browser/proxy),
  **output caching** (.NET 7, server-side cached responses), CDN. Details in [08-rest-api-design.md](08-rest-api-design.md).

---

## 14. SignalR, gRPC, WCF (overview — details in 08)

**Difficulty:** Medium · **Asked:** 20 times in the question bank

- **SignalR**: real-time server → client push (chat, dashboards, notifications) over WebSockets with fallback to Server-Sent Events/long polling; hubs, groups, Azure SignalR Service for scale.
- **gRPC**: HTTP/2 + Protocol Buffers, strongly typed contracts (`.proto`), fast binary, streaming — great for internal service-to-service calls; limited browser support (gRPC-Web).
- **WCF**: .NET Framework SOAP services (server not in .NET Core; **CoreWCF** is the community port; WCF *client* libraries exist for .NET Core).
