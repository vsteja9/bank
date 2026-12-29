# Dependency Injection in .NET

DI lifetimes appeared in more company sheets than any other single .NET topic. The snippets use
`Microsoft.Extensions.DependencyInjection` — in an online compiler add the NuGet package
`Microsoft.Extensions.DependencyInjection` (dotnetfiddle has a NuGet box), or run them in any ASP.NET Core project.

---

## 1. What and why

**Difficulty:** Easy · **Asked:** 138 times in the question bank

**Dependency Injection** = a class receives the objects it depends on (through its constructor) instead of creating them with `new`.
The **DI container** (IoC container) builds the object graph and manages lifetimes.

**Advantages (asked: "advantages of DI", "why do we need DI", "benefits while unit testing"):**
- **Loose coupling** — code depends on interfaces (DIP), implementations can be swapped (SQL → Cosmos, real → fake).
- **Testability** — inject mocks/fakes in unit tests (`new OrderService(mockRepo.Object)`).
- **Single place for configuration** and **lifetime management** (creation, sharing, disposal).
- Cleaner code: no service-locator/static calls, dependencies are explicit in the constructor.
- Supports cross-cutting concerns (decorators, logging) without touching business classes.

**Types of injection:** constructor injection (preferred — required dependencies, immutable), method injection (`[FromServices]` in an
action, `InvokeAsync` parameters in middleware), property injection (not supported by the built-in container; Autofac does).
**Loose coupling before DI** (asked: "what issues did we face before?") — classes `new`-ed their dependencies, so changing a DB class meant
changing every consumer, and unit tests needed the real DB.

**Where do we register?** `Program.cs` (`builder.Services.Add...`) — in pre-.NET 6, `Startup.ConfigureServices`. Group registrations in
extension methods (`services.AddInfrastructure(config)`) for large apps. **Which DLL?** `AddScoped/AddTransient/AddSingleton` live in
**Microsoft.Extensions.DependencyInjection.Abstractions** (`ServiceCollectionServiceExtensions`); the container implementation is
**Microsoft.Extensions.DependencyInjection**.

**`IServiceCollection` vs `IServiceProvider`:** `IServiceCollection` is the **list of registrations** you build at startup;
`BuildServiceProvider()` turns it into the `IServiceProvider` — the **container** that resolves instances (`GetService`/`GetRequiredService`).

---

## 2. The three lifetimes

**Difficulty:** Medium · **Asked:** 89 times in the question bank

| Lifetime | One instance per… | Typical use | Disposed |
|---|---|---|---|
| **Transient** (`AddTransient`) | **every resolution** (every constructor that asks) | Lightweight, stateless services; validators; mappers | At the end of the scope that resolved it |
| **Scoped** (`AddScoped`) | **scope** = one HTTP request in ASP.NET Core | `DbContext`, unit of work, per-request user context, repositories | When the request ends |
| **Singleton** (`AddSingleton`) | **application lifetime** (container) | Configuration, `IMemoryCache`, `HttpClient` factory clients' handlers, in-memory registries, thread-safe stateless services | On app shutdown |

**The Guid demo (the classic interview code):** a controller asks for `IDemoService` **twice**:

```csharp
using Microsoft.Extensions.DependencyInjection;

foreach (var lifetime in new[] { ServiceLifetime.Transient, ServiceLifetime.Scoped, ServiceLifetime.Singleton })
{
    IServiceCollection services = new ServiceCollection();
    services.Add(new ServiceDescriptor(typeof(IDemoService), typeof(DemoService), lifetime));
    services.AddTransient<FakeController>();
    using var provider = services.BuildServiceProvider();

    using (var request1 = provider.CreateScope())      // ASP.NET Core creates one scope per HTTP request
    using (var request2 = provider.CreateScope())
    {
        var c1 = request1.ServiceProvider.GetRequiredService<FakeController>();
        var c2 = request2.ServiceProvider.GetRequiredService<FakeController>();
        Console.WriteLine($"{lifetime,-9}: same within request = {c1.SameInstance}, same across requests = {c1.FirstId == c2.FirstId}");
    }
}
// Transient: same within request = False, same across requests = False
// Scoped   : same within request = True,  same across requests = False
// Singleton: same within request = True,  same across requests = True

interface IDemoService { Guid Id { get; } }
class DemoService : IDemoService { public Guid Id { get; } = Guid.NewGuid(); }
class FakeController
{
    public FakeController(IDemoService demo, IDemoService demo2) { FirstId = demo.Id; SameInstance = demo.Id == demo2.Id; }
    public Guid FirstId { get; }
    public bool SameInstance { get; }
}
```

**Real-life examples (asked a lot):**
- **Transient**: `IEmailTemplateRenderer`, `IPasswordHasher`, FluentValidation validators, a `GuidGenerator` — cheap, no shared state.
- **Scoped**: `AppDbContext` (one change tracker + one transaction per request), `ICurrentUser` built from the request's claims, `IUnitOfWork`, a per-request audit collector.
- **Singleton**: `IConfiguration`/options, `IMemoryCache`, a feature-flag client, `ConnectionMultiplexer` for Redis, a rate-limit counter store, `ServiceBusClient`.

**"For DbContext which lifetime and why not others?"** Scoped (the default of `AddDbContext`). Singleton → one context shared by all
requests: **not thread-safe**, unbounded change tracker → memory leak, stale data. Transient → different repositories in the same request get
different contexts → can't share one transaction/`SaveChanges`. **In a background service or for parallel work** use `IDbContextFactory<T>`.

**"In a Web API which lifetime should we use?"** Default to **scoped** for anything touching request data or `DbContext`, **singleton** for
stateless thread-safe infrastructure, **transient** for small stateless helpers.

**"How is CPU utilised with singleton vs scoped — which is beneficial?"** Singleton avoids allocating/constructing the object per request
(less GC work) but must be thread-safe (locking can add contention). Scoped costs a little allocation per request but is isolated.
Performance difference is usually negligible — choose by **correctness/state**, not speed.

**"When will the thread be disposed in a synchronous API if the scope is AddScoped?"** Threads aren't disposed — ThreadPool threads are
reused. The **scoped services** are disposed when the request's scope ends (after the response), regardless of which thread ran it.

---

## 3. Captive dependency — mixing lifetimes (asked in many forms)

**Difficulty:** Hard · **Asked:** 32 times in the question bank

**Rule: a service must not depend on a service with a SHORTER lifetime.**

| Consumer → dependency | OK? |
|---|---|
| Transient → Scoped / Singleton | ✅ |
| Scoped → Singleton / Transient | ✅ (the transient lives as long as the scoped consumer) |
| **Singleton → Scoped** | ❌ the scoped service becomes a **captive** singleton (e.g. one `DbContext` forever) |
| Singleton → Transient | ⚠️ allowed, but that transient instance effectively lives forever |

*"Service A is singleton, B is transient — can A depend on B?"* Yes, but B is created once and kept for A's lifetime.
*"Scoped injected into transient — will it work?"* Yes, no error.
*"Inject scoped into singleton — what happens? Does the framework complain?"* In **Development** ASP.NET Core enables
**scope validation** (`ValidateScopes`/`ValidateOnBuild`) and throws `InvalidOperationException: Cannot consume scoped service ... from singleton ...`.
In Production (validation off by default) it silently creates a captive dependency → bugs (stale data, threading issues).

```csharp
using Microsoft.Extensions.DependencyInjection;

try
{
    var services = new ServiceCollection();
    services.AddScoped<IScopedThing, ScopedThing>();
    services.AddSingleton<SingletonConsumer>();
    services.BuildServiceProvider(new ServiceProviderOptions { ValidateScopes = true, ValidateOnBuild = true });
}
catch (AggregateException ex)
{
    Console.WriteLine(ex.InnerExceptions[0].Message.Contains("Cannot consume scoped service"));   // True
}

// The FIX: the singleton creates a scope when it needs the scoped service
var ok = new ServiceCollection();
ok.AddScoped<IScopedThing, ScopedThing>();
ok.AddSingleton<FixedSingleton>();
using var sp = ok.BuildServiceProvider(new ServiceProviderOptions { ValidateScopes = true, ValidateOnBuild = true });
Console.WriteLine(sp.GetRequiredService<FixedSingleton>().DoWork());     // work done by a fresh scoped instance

interface IScopedThing { string Work(); }
class ScopedThing : IScopedThing { public string Work() => "work done by a fresh scoped instance"; }
class SingletonConsumer { public SingletonConsumer(IScopedThing thing) { } }   // captive dependency
class FixedSingleton
{
    private readonly IServiceScopeFactory _scopeFactory;
    public FixedSingleton(IServiceScopeFactory scopeFactory) => _scopeFactory = scopeFactory;
    public string DoWork()
    {
        using var scope = _scopeFactory.CreateScope();                 // e.g. inside a BackgroundService
        return scope.ServiceProvider.GetRequiredService<IScopedThing>().Work();
    }
}
```
**"Can we use scoped inside singleton? If yes how, if no why?"** — Not directly (captive dependency/scope validation error). Yes, indirectly:
inject `IServiceScopeFactory` and create a scope per unit of work (this is exactly how `BackgroundService` uses a `DbContext`), or use a factory
(`IDbContextFactory<T>`).

---

## 4. One interface, multiple implementations (asked in ~10 companies)

**Difficulty:** Hard · **Asked:** 12 times in the question bank

*"Two classes implement the same interface — which one is returned at runtime?", "how to force .NET to return the required class?",
"interface with four implementations — I want to execute all four", "register multiple implementations and resolve them".*

- Registering twice: `GetService<IMessageSender>()` returns the **last registered**; `IEnumerable<IMessageSender>` returns **all** in registration order.
- Choose one: **keyed services** (.NET 8 `AddKeyedScoped` + `[FromKeyedServices("sms")]`), a **factory/strategy** (dictionary by name), or
  register concrete types and inject the concrete class.
- `TryAdd*` registers only if nothing is registered yet; `TryAddEnumerable` avoids duplicate implementations.

```csharp
using Microsoft.Extensions.DependencyInjection;

var services = new ServiceCollection();
services.AddScoped<IMessageSender, EmailSender>();
services.AddScoped<IMessageSender, SmsSender>();
services.AddKeyedScoped<IMessageSender, EmailSender>("email");   // .NET 8 keyed services
services.AddKeyedScoped<IMessageSender, SmsSender>("sms");
services.AddScoped<NotificationService>();
using var sp = services.BuildServiceProvider();
using var scope = sp.CreateScope();

Console.WriteLine(scope.ServiceProvider.GetRequiredService<IMessageSender>().Send("hi"));          // SMS: hi  (last wins)
foreach (var s in scope.ServiceProvider.GetServices<IMessageSender>()) Console.WriteLine(s.Send("all"));   // Email: all / SMS: all
Console.WriteLine(scope.ServiceProvider.GetRequiredKeyedService<IMessageSender>("email").Send("keyed"));  // Email: keyed
Console.WriteLine(scope.ServiceProvider.GetRequiredService<NotificationService>().Notify("sms", "factory")); // SMS: factory

interface IMessageSender { string Channel { get; } string Send(string msg); }
class EmailSender : IMessageSender { public string Channel => "email"; public string Send(string m) => $"Email: {m}"; }
class SmsSender : IMessageSender { public string Channel => "sms"; public string Send(string m) => $"SMS: {m}"; }

class NotificationService      // strategy/factory selection without keyed services
{
    private readonly Dictionary<string, IMessageSender> _byChannel;
    public NotificationService(IEnumerable<IMessageSender> senders) => _byChannel = senders.ToDictionary(s => s.Channel);
    public string Notify(string channel, string msg) => _byChannel[channel].Send(msg);
}
```
In a controller: `public OrdersController([FromKeyedServices("sms")] IMessageSender sender)`.

**Generic services** (asked: "inject a generic service into a controller"): `services.AddScoped(typeof(IRepository<>), typeof(Repository<>));`
then inject `IRepository<Customer>` — open generics are closed automatically.

**"You have 100 interfaces to register"** — use assembly scanning (Scrutor: `services.Scan(s => s.FromAssemblyOf<X>().AddClasses().AsImplementedInterfaces().WithScopedLifetime())`),
or convention-based reflection, or group registrations into extension methods per module.

---

## 5. DI outside ASP.NET Core

**Difficulty:** Medium · **Asked:** 10 times in the question bank

- **Console app** (asked "can we use DI in a console application?") — yes: `Host.CreateApplicationBuilder(args)` (generic host) or a plain
  `ServiceCollection().BuildServiceProvider()` as in the snippets above.
- **Azure Functions (isolated worker)**: register in `Program.cs` with `builder.Services...` — functions are instantiated per invocation and
  get constructor injection, even though the platform is "stateless".
- **.NET Framework 4.x** (asked: "how was DI implemented in 4.5/4.7/4.8, which tools, where are objects initialised?"): no built-in container
  in MVC 5/Web API 2 — use **Unity**, **Autofac**, **Ninject**, **Simple Injector**, **Castle Windsor**; plug in via `DependencyResolver.SetResolver`
  (MVC) or `GlobalConfiguration.Configuration.DependencyResolver` (Web API) in `Global.asax`/`App_Start`; lifetimes were configured in that container
  (e.g. Unity `HierarchicalLifetimeManager` ≈ per-request scope). You can also use `Microsoft.Extensions.DependencyInjection` in .NET Framework apps.
- **Alternate approach to DI** (asked): **Service Locator** (`ServiceLocator.GetInstance<T>()` — considered an anti-pattern: hidden dependencies),
  factories, manual "poor man's DI" (composition root creating objects by hand), static singletons.

---

## 6. Using DI in TDD / unit tests

**Difficulty:** Medium · **Asked:** 2 times in the question bank

Because dependencies come through the constructor, a test just passes fakes:

```csharp
// no-run (xUnit + Moq)
var repo = new Mock<IOrderRepository>();
repo.Setup(r => r.GetAsync(42)).ReturnsAsync(new Order(42, 100m));
var service = new OrderService(repo.Object, NullLogger<OrderService>.Instance);

var total = await service.GetTotalWithTaxAsync(42);

Assert.Equal(118m, total);
repo.Verify(r => r.GetAsync(42), Times.Once);
```
See [12-unit-testing.md](12-unit-testing.md).
