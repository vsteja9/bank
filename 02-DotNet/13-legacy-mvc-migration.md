# ASP.NET MVC, Web Forms (legacy) and Migrating to Modern .NET

Several companies still asked classic ASP.NET MVC / Web Forms questions, and many asked about migrating legacy apps to .NET 8/10.

---

## 1. ASP.NET MVC essentials

**Difficulty:** Medium · **Asked:** 52 times in the question bank

**MVC pattern:** **Model** (data + business rules), **View** (UI rendering), **Controller** (handles the request, works with the model,
chooses the view). Separation of concerns, testable controllers, full control over HTML, SEO-friendly URLs.
**Why MVC was faster/better than Web Forms (asked):** no ViewState (smaller pages), no server-control/page lifecycle overhead, clean HTML,
routing instead of physical `.aspx` files, unit-testable.

**MVC request life cycle:** routing (`RouteTable` → `MvcRouteHandler`) → `MvcHandler` → controller factory creates the controller → action
invoker selects the action → **authorization filters** → **model binding** → **action filters** (OnActionExecuting) → action executes →
action filters (OnActionExecuted) → **result filters** → `ActionResult.ExecuteResult` (view engine renders Razor) → response.
**Application life cycle (Global.asax):** `Application_Start` (register routes, bundles, filters, DI) → per-request events (`BeginRequest`,
`AuthenticateRequest`, ..., `EndRequest`) → `Application_End`.

**Passing data from controller to view:**

| | Type | Lifetime | Notes |
|---|---|---|---|
| **ViewData** | `ViewDataDictionary` (string keys) | Current request | Needs casting |
| **ViewBag** | `dynamic` wrapper over ViewData | Current request | No IntelliSense, no compile-time checks |
| **TempData** | Dictionary backed by session/cookie | Until **read** (survives one redirect) | `Keep()`/`Peek()` to retain; Post-Redirect-Get messages; passing data A → B → C controllers |
| **Session** | Server-side per user | Until timeout/abandon | Use sparingly; needs distributed store in a farm |
| **Strongly typed model** | `@model OrderViewModel` | Current request | **Preferred** — compile-time safety |

**Partial views:** reusable view fragments (`@await Html.PartialAsync("_OrderRow", item)`); **View Components** in ASP.NET Core for partials
with their own logic. **Layouts** (`_Layout.cshtml`, like master pages). **HTML helpers / Tag helpers**.
**Filters in MVC:** Authorization, Action, Result, Exception (+ Resource in Core); `[Authorize]`, `[AllowAnonymous]`, `[HandleError]`,
`[OutputCache]`, `[ValidateAntiForgeryToken]`. **Attributes:** `[HttpGet]`, `[HttpPost]`, `[Route]`, `[ActionName]`, `[NonAction]`, `[Bind]`.
**Routing types:** conventional (`routes.MapRoute`) and attribute (`[Route]`, enabled with `routes.MapMvcAttributeRoutes()`).
**Model validation:** data annotations + `ModelState.IsValid`, client-side unobtrusive validation (jQuery Validate).
**Globalization/Localization:** resource files (`.resx`) per culture, `IStringLocalizer` in Core, `RequestLocalizationMiddleware` to pick culture from query/cookie/header.
**State management in MVC:** client — cookies, query string, hidden fields; server — Session, TempData, Cache, Application state.
**Anti-forgery tokens:** `@Html.AntiForgeryToken()` + `[ValidateAntiForgeryToken]` protects against **CSRF** (XSS is prevented by output encoding).
**Implementing a new feature in an existing MVC project:** model/view model → controller action(s) → views/partials → validation →
DI registration → tests → routing/menu → feature flag if needed.

---

## 2. ASP.NET Web Forms (legacy questions)

**Difficulty:** Medium · **Asked:** 19 times in the question bank

- **Page life cycle:** PreInit → Init → InitComplete → LoadViewState → LoadPostData → PreLoad → **Load** → control events (Click) → LoadComplete →
  PreRender → SaveStateComplete → Render → **Unload**. (Mnemonic: *SILVER* — Start, Init, Load, Validate, Event, Render.)
  *"When is Page_Unload called?"* After the page is rendered and sent — for cleanup; the response can't be modified there.
- **`runat="server"`** makes an HTML element a server control accessible from code-behind.
- **`IsPostBack`**: true when the page is posted back to itself — use it to avoid re-binding data on every postback (performance).
- **ViewState**: hidden field storing control state between postbacks — convenient but bloats pages (disable where not needed).
- **State management:** ViewState, hidden fields, cookies, query string, Session, Application, Cache, Profile.
- **GridView vs Repeater:** GridView = rich (paging, sorting, editing, heavier HTML); Repeater = lightweight template-only, full control of markup. ListView sits in between (templates + paging) — *"alternative to DataGrid"*.
- **User control vs Web user control:** `.ascx` reusable UI fragment; access parent page controls via `Page.FindControl` or expose properties/events (better).
- **Master page within master page:** nested master pages (`MasterPageFile` on the child master).
- **Calling a parent page method from a child/user control:** raise an event the page handles, or cast `Page` to the page type / an interface.
- **Calling JavaScript from a control and handling it on the server:** `OnClientClick` → JS; `__doPostBack`, `ClientScript.RegisterStartupScript`, or AJAX (`PageMethods`, UpdatePanel).
- **Improving Web Forms performance:** disable ViewState where not needed, `IsPostBack` checks, output/data caching, minimise round trips (AJAX/UpdatePanel carefully), paging in SQL, bundling/minification, compression.
- **Error handling:** `Page_Error`, `Application_Error` in Global.asax, `customErrors` in web.config.

---

## 3. Migrating .NET Framework → .NET 8/10 (asked as "step by step", "challenges", "tools", "prerequisites")

**Difficulty:** Hard · **Asked:** 20 times in the question bank

**Assessment first**
1. Inventory projects, dependencies and NuGet packages; check which have .NET (Core) versions.
2. Run **.NET Upgrade Assistant** (VS extension/CLI) and/or **GitHub Copilot app modernization** — analysis report: incompatible APIs, packages, effort.
   The **API Portability / Platform Compatibility analyzers** flag unsupported APIs.
3. Identify blockers: **Web Forms** (not supported → rewrite in Razor Pages/Blazor/React), **WCF server** (→ CoreWCF, gRPC or REST),
   **WF (Workflow Foundation)**, .NET Remoting, AppDomains, `System.Web` (`HttpContext.Current`), Windows-only APIs (registry, GDI+ `System.Drawing` on Linux, COM),
   EF6 (→ EF Core or keep EF6 which runs on .NET Core).

**Approach**
4. Move class libraries first: convert to **SDK-style projects**, multi-target `net48;net8.0` or `netstandard2.0` so both old and new apps can use them during transition.
5. Web layer: either **in-place upgrade** (small apps) or **side-by-side incremental migration** with the **Strangler Fig** pattern — a new ASP.NET Core
   app with **YARP** proxying un-migrated routes to the old app (Microsoft's *System.Web adapters* help share session/auth between them).
6. Replace infrastructure: `web.config` → `appsettings.json` + options; `Global.asax` → `Program.cs` middleware; HTTP modules/handlers → **middleware**;
   OWIN/Katana → ASP.NET Core pipeline; Unity/Autofac → built-in DI (or keep Autofac); `System.Web.Http` controllers → `ControllerBase`;
   bundling → modern front-end build; `ConfigurationManager` → `IConfiguration`; logging → `ILogger`.
7. Data: EF6 → EF Core (check lazy loading, `EDMX` not supported → code-first/reverse-engineer with scaffolding), or Dapper.
8. Auth: Forms/Windows/OWIN cookies → ASP.NET Core Identity/JWT/OIDC.
9. Tests: keep/add characterisation tests before migrating, run them on both.
10. Deploy: containers/App Service on Linux, CI/CD updates; performance test; cut over gradually.

**Challenges faced (good to mention):** unsupported packages with no replacement, `HttpContext.Current`/static state everywhere, behaviour
differences (JSON serializer `System.Text.Json` vs Newtonsoft defaults — casing, reference loops), configuration transforms, Windows-specific
code, 32-bit native DLLs (*migrating 32-bit to 64-bit*: rebuild native dependencies as x64, check P/Invoke signatures and pointer sizes `IntPtr`,
registry redirection, test memory-heavy code), long-running branch merge pain (avoid with incremental strategy), retraining the team.

**Legacy client must keep old behaviour while new clients get new behaviour (asked):** API versioning (v1 stays, v2 adds changes), adapter/
anti-corruption layer, feature flags, content negotiation (XML for legacy, JSON for new).
**Handling deprecated features (asked):** mark with `[Obsolete]`, communicate a deprecation timeline (`Deprecation`/`Sunset` headers for APIs),
provide replacements, monitor usage, remove after the window.
**Approach to understand a large existing codebase (asked):** run it locally, read the README/architecture docs, follow one request end to end
in the debugger, look at the DB schema and main entities, read tests, check logs/telemetry for the hottest paths, talk to the team, draw a diagram;
start with a small bug fix.

**Is a release required if records per page changes from 100 to 20?** Not if the page size is **configuration** (appsettings/feature flag/DB
setting) — make such values configurable; if it's hard-coded, yes — a code change and deployment.

---

## 4. .NET versions — what changed (asked: ".NET 6 vs 8", ".NET 6 vs 7", "major changes in .NET 6", "latest features")

**Difficulty:** Easy · **Asked:** 15 times in the question bank

| Version | Type | Notable features |
|---|---|---|
| .NET 5 (2020) | STS | Unification of .NET Core + Framework branding, C# 9 records, single-file apps |
| **.NET 6** (2021) | **LTS** | **Minimal APIs**, minimal hosting model (no Startup.cs), hot reload, C# 10, `DateOnly`/`TimeOnly`, `PriorityQueue`, `Parallel.ForEachAsync`, MAUI |
| .NET 7 (2022) | STS | Rate limiting middleware, output caching, C# 11, Native AOT for console apps, gRPC JSON transcoding, endpoint filters |
| **.NET 8** (2023) | **LTS** | **Native AOT for ASP.NET Core APIs**, **keyed DI services**, `IExceptionHandler`, `TimeProvider`, **.NET Aspire**, `FrozenDictionary`, Blazor unified (SSR + interactive), C# 12 primary constructors, identity API endpoints, Dynamic PGO on by default |
| .NET 9 (2024) | STS | `HybridCache`, built-in OpenAPI generation (`AddOpenApi`), `System.Threading.Lock`, LINQ `CountBy`/`AggregateBy`/`Index`, C# 13 |
| **.NET 10** (Nov 2025) | **LTS** | C# 14 (extension members, `field` keyword), LINQ `LeftJoin`/`RightJoin`, EF Core 10 improvements, `dotnet run app.cs` (file-based apps), more AOT/perf work |

**".NET 8 feature that blew your mind?"** — good picks: **.NET Aspire** (orchestration + dashboard for distributed apps), **Native AOT** for APIs, keyed services, `TimeProvider`.
Release cadence: a new major version every **November**; **even = LTS (3 years)**, **odd = STS** (24 months from .NET 9 onward).
