# Design Patterns

**What is a design pattern?** A named, reusable solution to a recurring design problem. The "Gang of Four" (GoF) book
catalogues **23** patterns in **3 groups** — that's the answer to *"how many design patterns are there?"*:

| Group | Purpose | Patterns (★ = asked in this bank) |
|---|---|---|
| **Creational** (5) | How objects are created | ★Singleton, ★Factory Method, ★Abstract Factory, ★Builder, Prototype |
| **Structural** (7) | How objects are composed | ★Adapter, ★Decorator, ★Proxy, ★Facade, Composite, Bridge, Flyweight |
| **Behavioral** (11) | How objects communicate | ★Strategy, ★Observer, ★Command, ★Mediator, Chain of Responsibility, Template Method, State, Iterator, Visitor, Memento, Interpreter |

Plus non-GoF patterns asked constantly: **Repository, Unit of Work, CQRS, Options, Circuit Breaker, Retry, Saga, Outbox, Cache-Aside**
(the last ones are in [06-architecture-microservices.md](06-architecture-microservices.md)).

**Interview tip:** for "which patterns did you use in your project?" pick 2–3 and give *problem → pattern → benefit*:
"We had 4 payment providers chosen at runtime → **Strategy** + DI → adding a provider was a new class, no edits."

**Patterns built into .NET ("out of the box", asked):**
Iterator (`IEnumerable`/`yield`), Observer (`event`, `IObservable<T>`), Builder (`WebApplication.CreateBuilder`, `StringBuilder`,
`HostBuilder`), Factory (`IHttpClientFactory`, `ILoggerFactory`, `DbProviderFactory`), Options (`IOptions<T>`), Dependency Injection,
Chain of Responsibility (ASP.NET Core **middleware pipeline**, `DelegatingHandler`), Decorator (`Stream` wrappers like `BufferedStream`,
`GZipStream`), Adapter (`StreamReader` over `Stream`), Unit of Work + Repository (`DbContext` + `DbSet<T>`), Proxy (EF Core lazy-loading proxies),
Strategy (`IComparer<T>`), Template Method (`BackgroundService.ExecuteAsync`).

**"What design pattern do delegates use?"** — delegates/events implement **Observer** (publisher/subscriber); a delegate passed as a
parameter (`Func<T,bool>` in `Where`) is effectively **Strategy**; multicast delegates resemble **Chain** of invocations.

---

## 1. Singleton

**Difficulty:** Medium · **Asked:** 49 times in the question bank

*Asked a lot: "write a thread-safe singleton", "singleton vs static class", "identify issues in this singleton",
"singleton pattern vs DI singleton lifetime", "drawbacks of singleton / anti-pattern", "when is the object created?",
"how to unit test a singleton".*

Ensures **one instance** and a global access point. Requirements: `private` constructor, `static` instance, thread-safe creation, `sealed` class.

```csharp
var tasks = Enumerable.Range(0, 20).Select(_ => Task.Run(() => LazySingleton.Instance)).ToArray();
await Task.WhenAll(tasks);
Console.WriteLine(tasks.All(t => ReferenceEquals(t.Result, tasks[0].Result)));   // True
Console.WriteLine(LazySingleton.ConstructorCalls);                                 // 1
Console.WriteLine(ReferenceEquals(DoubleChecked.Instance, DoubleChecked.Instance)); // True

// 1) Recommended: Lazy<T> is thread-safe by default (LazyThreadSafetyMode.ExecutionAndPublication)
public sealed class LazySingleton
{
    private static readonly Lazy<LazySingleton> _instance = new(() => new LazySingleton());
    public static int ConstructorCalls;
    private LazySingleton() => Interlocked.Increment(ref ConstructorCalls);
    public static LazySingleton Instance => _instance.Value;     // created on FIRST access
}

// 2) The classic one interviewers ask you to write by hand: double-checked locking
public sealed class DoubleChecked
{
    private static volatile DoubleChecked? _instance;          // volatile: no half-constructed object seen by other threads
    private static readonly object _lock = new();
    private DoubleChecked() { }
    public static DoubleChecked Instance
    {
        get
        {
            if (_instance == null)                             // 1st check: skip the lock once created (fast path)
            {
                lock (_lock)
                {
                    if (_instance == null)                     // 2nd check: another thread may have created it meanwhile
                        _instance = new DoubleChecked();
                }
            }
            return _instance;
        }
    }
}

// 3) Simplest thread-safe version: static readonly field. The CLR runs static initialisers once, thread-safely.
public sealed class EagerSingleton
{
    public static EagerSingleton Instance { get; } = new EagerSingleton();
    static EagerSingleton() { }   // explicit static ctor -> type not marked beforefieldinit, so init happens at first use
    private EagerSingleton() { }
}
```

**Common bugs in a "find the issues" singleton:** public constructor; not sealed (a subclass can expose another constructor);
no lock (`if (_instance == null) _instance = new …` races and creates two); lock on `this` or on a public object; missing second
null-check; mutable shared state without synchronisation.

**Singleton vs static class:**

| | Singleton | Static class |
|---|---|---|
| Instance | One object | No instance |
| Interfaces / inheritance | Can implement interfaces, be passed as a parameter, be mocked | Cannot implement interfaces or be passed around |
| Initialisation | Lazy, controllable (can take config) | Type initialiser, less control |
| State | Instance state; can be disposed | Global static state |
| Use | Shared service with an abstraction (cache, config provider) | Pure stateless helpers (`Math`, extension methods) |

**Singleton pattern vs `AddSingleton` in DI:** prefer DI. `services.AddSingleton<ICache, MemoryCacheService>()` gives one instance
**per container** while the class stays a normal, testable class with a public constructor; the container handles thread-safe creation and disposal.
Use the hand-written pattern only where DI is unavailable.

**Drawbacks / why it's called an anti-pattern:** hidden global dependency, hard to unit test (can't swap it), shared mutable state
causes concurrency bugs, tight coupling, lifetime tied to the process. **Testing a singleton/static:** hide it behind an interface and
inject it, or wrap static calls in an adapter (`IClock` around `DateTime.Now`).

**Ensuring only one object is created:** private constructor + static instance; for verification, count constructor calls (as above)
or compare with `ReferenceEquals`. Reflection can still call a private constructor — guard by throwing if `_instance` is already set.

---

## 2. Factory Method / Simple Factory / Abstract Factory

**Difficulty:** Medium · **Asked:** 25 times in the question bank

*Asked as: "what is Factory pattern, how to implement", "difference between Factory and Abstract Factory, scenario",
"write Abstract Factory for generating Car", "difference between abstract factory and adapter".*

- **Simple factory** (not GoF): one method with a `switch` returning an interface — centralises `new`.
- **Factory Method**: a base class defines `CreateX()`; **subclasses decide** which concrete class to create.
- **Abstract Factory**: an interface for creating **families of related objects** (e.g. a Sedan family = engine + tyres that must match).

```csharp
// Simple factory
INotifier n = NotifierFactory.Create("sms");
Console.WriteLine(n.Notify("hi"));                                  // SMS: hi

// Abstract factory: each factory creates a matching family of parts
foreach (ICarFactory factory in new ICarFactory[] { new SuvFactory(), new SedanFactory() })
{
    var engine = factory.CreateEngine();
    var tyres = factory.CreateTyres();
    Console.WriteLine($"{engine.Describe()} + {tyres.Describe()}");  // V8 engine + Off-road tyres / 4-cyl engine + Low-profile tyres
}

interface INotifier { string Notify(string msg); }
class EmailNotifier : INotifier { public string Notify(string m) => $"Email: {m}"; }
class SmsNotifier : INotifier { public string Notify(string m) => $"SMS: {m}"; }
static class NotifierFactory
{
    public static INotifier Create(string type) => type.ToLowerInvariant() switch
    {
        "email" => new EmailNotifier(),
        "sms" => new SmsNotifier(),
        _ => throw new ArgumentException($"Unknown notifier {type}")
    };
}

interface IEngine { string Describe(); }
interface ITyres { string Describe(); }
interface ICarFactory { IEngine CreateEngine(); ITyres CreateTyres(); }

class V8Engine : IEngine { public string Describe() => "V8 engine"; }
class FourCylinderEngine : IEngine { public string Describe() => "4-cyl engine"; }
class OffRoadTyres : ITyres { public string Describe() => "Off-road tyres"; }
class LowProfileTyres : ITyres { public string Describe() => "Low-profile tyres"; }

class SuvFactory : ICarFactory
{
    public IEngine CreateEngine() => new V8Engine();
    public ITyres CreateTyres() => new OffRoadTyres();
}
class SedanFactory : ICarFactory
{
    public IEngine CreateEngine() => new FourCylinderEngine();
    public ITyres CreateTyres() => new LowProfileTyres();
}
```
| | Factory (Method) | Abstract Factory |
|---|---|---|
| Creates | **One** product | A **family** of related products |
| Mechanism | One method, often overridden by subclasses | An interface with several create methods; one concrete factory per family |
| Example | `NotifierFactory.Create("sms")` | `ICarFactory` → engine + tyres that belong together; UI themes (Dark/Light buttons + textboxes) |

**Abstract factory vs Adapter:** a factory *creates* objects; an adapter *converts* an existing object's interface into the one the
client expects. Different problems (creational vs structural).

---

## 3. Builder

**Difficulty:** Easy · **Asked:** 3 times in the question bank

Builds a complex object step by step; useful when a constructor would need many optional parameters.

```csharp
var report = new ReportBuilder().WithTitle("Sales").WithRows(120).IncludeChart().Build();
Console.WriteLine(report);   // Report { Title = Sales, Rows = 120, HasChart = True }

record Report(string Title, int Rows, bool HasChart);
class ReportBuilder
{
    private string _title = "Untitled"; private int _rows; private bool _chart;
    public ReportBuilder WithTitle(string t) { _title = t; return this; }   // fluent: return this
    public ReportBuilder WithRows(int r) { _rows = r; return this; }
    public ReportBuilder IncludeChart() { _chart = true; return this; }
    public Report Build() => new(_title, _rows, _chart);
}
```
.NET examples: `WebApplication.CreateBuilder()`, `StringBuilder`, `UriBuilder`, `ModelBuilder` in EF Core.

---

## 4. Strategy

**Difficulty:** Medium · **Asked:** 7 times in the question bank

Encapsulates interchangeable algorithms behind an interface and picks one at runtime — the standard cure for `if/else` on a type.
See the payment/file-processor examples in [04-solid-principles.md](04-solid-principles.md).

```csharp
var checkout = new Checkout(new FestiveDiscount());
Console.WriteLine(checkout.Total(1000m));            // 900.0  (decimal keeps the scale of 0.9m)
checkout = new Checkout(new NoDiscount());
Console.WriteLine(checkout.Total(1000m));            // 1000

interface IDiscountStrategy { decimal Apply(decimal amount); }
class NoDiscount : IDiscountStrategy { public decimal Apply(decimal a) => a; }
class FestiveDiscount : IDiscountStrategy { public decimal Apply(decimal a) => a * 0.9m; }
class Checkout
{
    private readonly IDiscountStrategy _strategy;
    public Checkout(IDiscountStrategy strategy) => _strategy = strategy;
    public decimal Total(decimal amount) => _strategy.Apply(amount);
}
```
*"Flipkart discount model for 10,000 requests"* → Strategy for discount rules + caching of rule config + rate limiting/queue for load.

---

## 5. Observer (publish/subscribe in-process)

**Difficulty:** Medium · **Asked:** 4 times in the question bank

*Asked as: "what is observer pattern, use cases", "delegate, subscriber and publisher".*

```csharp
var stock = new StockTicker();
stock.PriceChanged += (sender, price) => Console.WriteLine($"Mobile app got {price}");
stock.PriceChanged += (sender, price) => Console.WriteLine($"Email alert got {price}");
stock.Update(101.5m);   // both subscribers are notified

class StockTicker
{
    public event EventHandler<decimal>? PriceChanged;                  // the subject publishes
    public void Update(decimal price) => PriceChanged?.Invoke(this, price);
}
```
Use cases: UI events, domain events, notifications, cache invalidation. Across services the same idea becomes a message broker
(Service Bus topics, Kafka). **Memory leak warning:** a subscriber that never does `-=` is kept alive by the publisher.

---

## 6. Decorator (vs extension methods)

**Difficulty:** Medium · **Asked:** 3 times in the question bank

Adds behaviour to an object **at runtime** by wrapping it in another object implementing the same interface.

```csharp
IDataService service = new CachingDataService(new LoggingDataService(new DataService()));
Console.WriteLine(service.Get(1));   // LOG get 1 -> Item 1
Console.WriteLine(service.Get(1));   // (from cache) Item 1

interface IDataService { string Get(int id); }
class DataService : IDataService { public string Get(int id) => $"Item {id}"; }
class LoggingDataService : IDataService
{
    private readonly IDataService _inner;
    public LoggingDataService(IDataService inner) => _inner = inner;
    public string Get(int id) { Console.Write($"LOG get {id} -> "); return _inner.Get(id); }
}
class CachingDataService : IDataService
{
    private readonly IDataService _inner; private readonly Dictionary<int, string> _cache = new();
    public CachingDataService(IDataService inner) => _inner = inner;
    public string Get(int id)
    {
        if (_cache.TryGetValue(id, out var v)) { Console.Write("(from cache) "); return v; }
        return _cache[id] = _inner.Get(id);
    }
}
```
**Decorator vs extension method (asked):** an extension method is compile-time syntactic sugar — a static method that cannot hold state
or change behaviour of existing calls. A decorator is a runtime object that intercepts calls through the interface, can be stacked,
and can be swapped via DI (Scrutor's `services.Decorate<...>()`).

---

## 7. Adapter, Facade, Proxy

**Difficulty:** Medium · **Asked:** 6 times in the question bank

| Pattern | Problem | Example |
|---|---|---|
| **Adapter** | Make an incompatible interface fit the one the client expects | Wrap a legacy XML/SOAP payment API behind `IPaymentGateway`; `StreamReader` adapts `Stream` to text |
| **Facade** | Simplify a complex subsystem with one entry point | `OrderFacade.PlaceOrder()` calls inventory, payment, shipping |
| **Proxy** | Control access to an object (lazy load, security, remote, caching) | EF Core lazy-loading proxies, WCF client proxies, **Azure APIM acts as a proxy** in front of backend APIs |

```csharp
IWeatherProvider provider = new LegacyWeatherAdapter(new LegacyWeatherService());
Console.WriteLine(provider.GetCelsius("Pune"));   // 30

interface IWeatherProvider { double GetCelsius(string city); }
class LegacyWeatherService { public string GetFahrenheitXml(string city) => "<temp>86</temp>"; }  // old API we can't change
class LegacyWeatherAdapter : IWeatherProvider
{
    private readonly LegacyWeatherService _legacy;
    public LegacyWeatherAdapter(LegacyWeatherService legacy) => _legacy = legacy;
    public double GetCelsius(string city)
    {
        var xml = System.Xml.Linq.XElement.Parse(_legacy.GetFahrenheitXml(city));
        return Math.Round(((double)xml - 32) * 5 / 9, 1);   // translate format + units
    }
}
```

---

## 8. Command and Mediator (MediatR)

**Difficulty:** Hard · **Asked:** 27 times in the question bank

*Asked as: "MediatR pattern and advantages", "command pattern vs event pattern".*

- **Command**: wrap a request as an object (`CreateOrderCommand`) so it can be queued, logged, retried or undone.
- **Mediator**: objects don't call each other directly; they send messages to a mediator which routes them to handlers.
- **MediatR** (popular library) implements both: controllers `Send(new CreateOrderCommand(...))`; one handler per request; **pipeline
  behaviours** add cross-cutting concerns (validation, logging, transactions) once. Advantages: thin controllers, one class per use
  case (SRP), natural fit for **CQRS**, easy testing. Cost: indirection — harder to "Go to definition". (Note: MediatR moved to a
  commercial licence for newer versions in 2025 — teams sometimes write a tiny mediator themselves.)
- **Command vs Event**: a command is an *intention* sent to **one** handler, may be rejected, named in imperative (`PlaceOrder`).
  An event is a *fact* that already happened, published to **zero or many** subscribers, named in past tense (`OrderPlaced`).

```csharp
var mediator = new SimpleMediator();
mediator.Register<CreateOrder, int>(cmd => cmd.Quantity * 10);           // handler
Console.WriteLine(mediator.Send<CreateOrder, int>(new CreateOrder("pen", 3)));   // 30

record CreateOrder(string Product, int Quantity);
class SimpleMediator
{
    private readonly Dictionary<Type, Delegate> _handlers = new();
    public void Register<TRequest, TResponse>(Func<TRequest, TResponse> handler) => _handlers[typeof(TRequest)] = handler;
    public TResponse Send<TRequest, TResponse>(TRequest request) => ((Func<TRequest, TResponse>)_handlers[typeof(TRequest)])(request);
}
```

---

## 9. Repository and Unit of Work

**Difficulty:** Medium · **Asked:** 19 times in the question bank

*Asked as: "repository pattern and when it is useful", "advantages", "what entities qualify to be a repository",
"how Repository and Unit of Work work together", "if 80% of operations are selects and 20% writes, how will you manage the code base?"*

- **Repository**: a collection-like abstraction over data access for **one aggregate root** (`IOrderRepository`, not one per table —
  `OrderItem` is saved through `Order`). Hides EF/Dapper/SQL from business code and makes it mockable.
- **Unit of Work**: tracks changes across repositories and commits them in **one transaction** (`SaveChanges`).
- **EF Core already is both**: `DbSet<T>` ≈ repository, `DbContext` ≈ unit of work. Adding a generic repository on top of EF is debated —
  justify it by testability, hiding query details, or supporting multiple data sources; avoid leaking `IQueryable` out of it.

```csharp
var uow = new InMemoryUnitOfWork();
uow.Orders.Add(new Order(1, 250m));
uow.Customers.Add(new Customer(7, "Ann"));
Console.WriteLine(uow.Commit());   // Committed 2 changes in one transaction

record Order(int Id, decimal Total);
record Customer(int Id, string Name);

interface IRepository<T> { void Add(T entity); IEnumerable<T> GetAll(); }
interface IUnitOfWork { IRepository<Order> Orders { get; } IRepository<Customer> Customers { get; } string Commit(); }

class InMemoryRepository<T> : IRepository<T>
{
    private readonly List<T> _pending;
    public InMemoryRepository(List<T> pending) => _pending = pending;
    public void Add(T entity) => _pending.Add(entity);
    public IEnumerable<T> GetAll() => _pending;
}

class InMemoryUnitOfWork : IUnitOfWork
{
    private readonly List<Order> _orders = new(); private readonly List<Customer> _customers = new();
    public IRepository<Order> Orders => new InMemoryRepository<Order>(_orders);
    public IRepository<Customer> Customers => new InMemoryRepository<Customer>(_customers);
    public string Commit() => $"Committed {_orders.Count + _customers.Count} changes in one transaction";  // EF: SaveChanges()
}
```
**80% reads / 20% writes:** split read and write paths (CQRS-lite): reads via lightweight query services (Dapper or EF `AsNoTracking`
projections, maybe a read replica + cache); writes via repositories/UoW with validation and transactions.

---

## 10. Options pattern

**Difficulty:** Easy · **Asked:** 1 time in the question bank

`IOptions<T>` binds a configuration section to a strongly-typed class:
`builder.Services.Configure<SmtpSettings>(builder.Configuration.GetSection("Smtp"));`
- `IOptions<T>` — singleton, read once at startup.
- `IOptionsSnapshot<T>` — scoped, re-reads per request (picks up reloaded config).
- `IOptionsMonitor<T>` — singleton with `CurrentValue` + `OnChange` callback, usable from singletons.

---

## 11. Caching patterns (asked: "what are the different caching design patterns?")

**Difficulty:** Medium · **Asked:** 1 time in the question bank

| Pattern | How it works |
|---|---|
| **Cache-aside (lazy loading)** | App checks cache → on miss reads DB and puts it in cache. Most common (`IMemoryCache.GetOrCreateAsync`, Redis). |
| **Read-through** | Cache library itself loads from the DB on a miss. |
| **Write-through** | Write goes to cache and DB synchronously — cache always fresh, slower writes. |
| **Write-behind (write-back)** | Write to cache, DB updated asynchronously — fast, risk of loss. |
| **Refresh-ahead** | Refresh hot keys before they expire. |

Invalidation strategies: TTL (absolute/sliding expiration), explicit eviction on update, versioned keys, pub/sub invalidation across nodes.
