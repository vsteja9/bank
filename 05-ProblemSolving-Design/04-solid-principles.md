# SOLID and Other Design Principles

SOLID is one of the most frequently asked topics in the whole question bank — and is usually asked as
**"given this code, which principle is violated? refactor it"**. The exercises below are the ones companies actually used.

| Letter | Principle | One-line definition | Smell that shows the violation |
|---|---|---|---|
| **S** | Single Responsibility | A class should have **one reason to change** (one actor it serves). | 5000-line class, "and" in the class name, method saves + emails + logs |
| **O** | Open/Closed | Open for **extension**, closed for **modification**: add behaviour by adding code, not editing tested code. | `switch`/`if-else` on a type string that grows with every new type |
| **L** | Liskov Substitution | A subtype must be usable **wherever its base type is expected** without breaking behaviour. | Override throws `NotSupportedException`, `if (x is Square)` checks, strengthened preconditions |
| **I** | Interface Segregation | Clients should not depend on methods they **don't use** — prefer small, focused interfaces. | Implementations with empty methods / `throw new NotImplementedException()` |
| **D** | Dependency Inversion | High-level modules depend on **abstractions**, not concrete classes; details depend on abstractions too. | `new SqlRepository()` / `new SmtpClient()` inside business classes, untestable code |

> **"If a class has 5000 lines, which principle is violated?"** → SRP (and it usually drags OCP along).
> **"Multiple switch statements on the same type?"** → OCP (each new type edits every switch); fix with polymorphism/strategy.
> **"Which SOLID principle is used in both interfaces and abstract classes?"** → mainly **DIP** (code depends on the abstraction) and
> **OCP** (new implementations extend behaviour); small interfaces are **ISP**.

---

## S — Single Responsibility

**Difficulty:** Medium · **Asked:** 5 times in the question bank

**Before** (asked as "Improve this code: `public void Register(string type) { // save user  // send SMS  // log activity }`"):

```csharp
// no-run (the "before" code)
public class UserService
{
    public void Register(User user, string type)
    {
        // 1. validation + persistence
        using var conn = new SqlConnection("...");          // also violates DIP
        // INSERT ...
        // 2. notification
        if (type == "Email") { /* SMTP code */ }            // violates OCP
        else if (type == "SMS") { /* SMS gateway code */ }
        // 3. logging
        File.AppendAllText("log.txt", "registered");
    }
}
```
Three reasons to change: the DB schema, a new notification channel, the logging target. **After** — see the full refactor in the
"OCP + DIP" section below: `IUserRepository`, `INotificationSender` (one class per channel), `IActivityLog`, and a small
`UserRegistrationService` that only orchestrates.

**How to identify SRP violations** (asked): ask "who would request a change to this class?" If the answer is more than one
role (DBA, marketing, ops) → split. Other signals: many private helpers that don't share fields, lots of `using`s from unrelated areas,
the test needs a database **and** an SMTP server.

---

## O — Open/Closed (the most common refactoring exercise)

**Difficulty:** Medium · **Asked:** 12 times in the question bank

*Asked as: "Rectangle class, AreaCalculator.TotalArea(Rectangle[]); now add Circle"* and
*"implement OCP for an Employee class with FName and LName without modifying the Employee class"*.

**Before:**
```csharp
// no-run
public class AreaCalculator
{
    public double TotalArea(object[] shapes)
    {
        double area = 0;
        foreach (var s in shapes)
        {
            if (s is Rectangle r) area += r.Width * r.Height;
            else if (s is Circle c) area += Math.PI * c.Radius * c.Radius;   // edit this class for every new shape
        }
        return area;
    }
}
```

**After** — each shape knows its own area; the calculator never changes again:

```csharp
IShape[] shapes = { new Rectangle(5, 4), new Circle(1), new Square(3) };
Console.WriteLine(Math.Round(AreaCalculator.TotalArea(shapes), 2));   // 32.14

interface IShape { double Area(); }

record Rectangle(double Width, double Height) : IShape { public double Area() => Width * Height; }
record Circle(double Radius) : IShape { public double Area() => Math.PI * Radius * Radius; }
record Square(double Side) : IShape { public double Area() => Side * Side; }   // new shape = new class, no edits

static class AreaCalculator
{
    public static double TotalArea(IEnumerable<IShape> shapes) => shapes.Sum(s => s.Area());
}
```

**"Do not modify the Employee class"** — extend it instead (subclass, decorator, or extension method):

```csharp
var e = new Employee { FName = "Ada", LName = "Lovelace" };
Console.WriteLine(e.FullName());                                      // Ada Lovelace   (extension method)
Console.WriteLine(new EmployeeWithEmail { FName = "Ada", LName = "L", Email = "ada@x.com" }.Email); // subclass

class Employee { public string FName { get; set; } = ""; public string LName { get; set; } = ""; }
class EmployeeWithEmail : Employee { public string Email { get; set; } = ""; }       // extension by inheritance
static class EmployeeExtensions { public static string FullName(this Employee e) => $"{e.FName} {e.LName}"; }
```

**"What complications if we modify an existing class instead?"** — regression risk in already-tested code, every consumer must be
re-tested and redeployed, merge conflicts, and the class grows into a god class.

---

## O + D together — the notification / payment / file processor exercises

**Difficulty:** Hard · **Asked:** 8 times in the question bank

### "Register(type): save user, send Email or SMS, log" — refactored

```csharp
var outbox = new List<string>();
var service = new UserRegistrationService(
    new InMemoryUserRepository(),
    new INotificationSender[] { new EmailSender(outbox), new SmsSender(outbox) },
    new ConsoleLog());

service.Register(new User("Ann", "ann@example.com", "+100"), "SMS");
Console.WriteLine(outbox[0]);                                          // SMS to +100: Welcome!

record User(string Name, string Email, string Phone);

interface IUserRepository { void Save(User user); }
interface INotificationSender { string Channel { get; } void Send(User user, string message); }
interface IActivityLog { void Write(string entry); }

class InMemoryUserRepository : IUserRepository { public void Save(User user) { /* EF/Dapper in real life */ } }
class ConsoleLog : IActivityLog { public void Write(string entry) => Console.WriteLine($"LOG: {entry}"); }

class EmailSender : INotificationSender
{
    private readonly List<string> _outbox;
    public EmailSender(List<string> outbox) => _outbox = outbox;
    public string Channel => "Email";
    public void Send(User u, string m) => _outbox.Add($"EMAIL to {u.Email}: {m}");
}

class SmsSender : INotificationSender
{
    private readonly List<string> _outbox;
    public SmsSender(List<string> outbox) => _outbox = outbox;
    public string Channel => "SMS";
    public void Send(User u, string m) => _outbox.Add($"SMS to {u.Phone}: {m}");
}

// High-level policy: depends only on abstractions (DIP); a new channel = a new class (OCP); one job (SRP)
class UserRegistrationService
{
    private readonly IUserRepository _repository;
    private readonly Dictionary<string, INotificationSender> _senders;
    private readonly IActivityLog _log;

    public UserRegistrationService(IUserRepository repository, IEnumerable<INotificationSender> senders, IActivityLog log)
    {
        _repository = repository;
        _senders = senders.ToDictionary(s => s.Channel, StringComparer.OrdinalIgnoreCase);
        _log = log;
    }

    public void Register(User user, string channel)
    {
        if (!_senders.TryGetValue(channel, out var sender))
            throw new NotSupportedException($"Channel '{channel}' is not supported.");
        _repository.Save(user);
        sender.Send(user, "Welcome!");
        _log.Write($"Registered {user.Name} via {channel}");
    }
}
```
In ASP.NET Core register all senders: `services.AddScoped<INotificationSender, EmailSender>(); services.AddScoped<INotificationSender, SmsSender>();`
then inject `IEnumerable<INotificationSender>` — the container gives you **all** registrations.

### "ProcessFile(formatType) for jpg/png/gif — support all types of files (doc, pdf...)" → Strategy pattern

```csharp
var service = new FileProcessingService(new IFileProcessor[] { new ImageProcessor(), new PdfProcessor() });
Console.WriteLine(service.Process("photo.PNG"));   // image:photo.PNG
Console.WriteLine(service.Process("cv.pdf"));      // pdf:cv.pdf

interface IFileProcessor { bool CanProcess(string extension); string Process(string path); }

class ImageProcessor : IFileProcessor
{
    private static readonly HashSet<string> Ext = new(StringComparer.OrdinalIgnoreCase) { ".jpg", ".jpeg", ".png", ".gif" };
    public bool CanProcess(string extension) => Ext.Contains(extension);
    public string Process(string path) => $"image:{Path.GetFileName(path)}";
}

class PdfProcessor : IFileProcessor
{
    public bool CanProcess(string extension) => extension.Equals(".pdf", StringComparison.OrdinalIgnoreCase);
    public string Process(string path) => $"pdf:{Path.GetFileName(path)}";
}

class FileProcessingService
{
    private readonly IEnumerable<IFileProcessor> _processors;
    public FileProcessingService(IEnumerable<IFileProcessor> processors) => _processors = processors;

    public string Process(string path)
    {
        var ext = Path.GetExtension(path);
        var processor = _processors.FirstOrDefault(p => p.CanProcess(ext))
                        ?? throw new NotSupportedException($"No processor for {ext}");
        return processor.Process(path);
    }
}
```

### "Process a transaction via UPI / Interbanking / CreditCard with SOLID and clean code — which principles and why?"

```csharp
var processor = new PaymentProcessor(new IPaymentMethod[] { new UpiPayment(), new NetBankingPayment(), new CreditCardPayment() });
Console.WriteLine(processor.Process(new PaymentRequest("UPI", 250m)).Message);   // UPI paid 250.00
Console.WriteLine(processor.Process(new PaymentRequest("Cash", 10m)).Message);   // Unsupported payment method 'Cash'.

record PaymentRequest(string Method, decimal Amount);
record PaymentResult(bool Success, string Message);

interface IPaymentMethod { string Name { get; } PaymentResult Pay(PaymentRequest request); }
interface IRefundable { PaymentResult Refund(string transactionId, decimal amount); }   // ISP: only some methods refund

class UpiPayment : IPaymentMethod
{
    public string Name => "UPI";
    public PaymentResult Pay(PaymentRequest r) => new(true, $"UPI paid {r.Amount:0.00}");
}
class NetBankingPayment : IPaymentMethod
{
    public string Name => "NetBanking";
    public PaymentResult Pay(PaymentRequest r) => new(true, $"NetBanking paid {r.Amount:0.00}");
}
class CreditCardPayment : IPaymentMethod, IRefundable
{
    public string Name => "CreditCard";
    public PaymentResult Pay(PaymentRequest r) => new(true, $"Card paid {r.Amount:0.00}");
    public PaymentResult Refund(string id, decimal amount) => new(true, $"Card refunded {amount:0.00}");
}

class PaymentProcessor
{
    private readonly Dictionary<string, IPaymentMethod> _methods;
    public PaymentProcessor(IEnumerable<IPaymentMethod> methods) =>
        _methods = methods.ToDictionary(m => m.Name, StringComparer.OrdinalIgnoreCase);

    public PaymentResult Process(PaymentRequest request)
    {
        if (request.Amount <= 0) return new(false, "Amount must be positive.");
        return _methods.TryGetValue(request.Method, out var method)
            ? method.Pay(request)
            : new(false, $"Unsupported payment method '{request.Method}'.");
    }
}
```
Say: **SRP** (each class one payment type), **OCP** (new method = new class), **LSP** (every `IPaymentMethod` can be used by the
processor), **ISP** (`IRefundable` separate so UPI isn't forced to fake a refund), **DIP** (processor depends on the interface,
implementations injected).

---

## L — Liskov Substitution

**Difficulty:** Medium · **Asked:** 15 times in the question bank

*Asked a lot: "LSP with example", "LSP violation example — how to fix", "how have you applied LSP in your project".*

**Classic violation — Square inheriting a mutable Rectangle:**

```csharp
Rectangle r = new Square();
r.Width = 5;
r.Height = 4;
Console.WriteLine(r.Area());   // 16, but any code written for Rectangle expects 20 -> Square is NOT substitutable

class Rectangle
{
    public virtual int Width { get; set; }
    public virtual int Height { get; set; }
    public int Area() => Width * Height;
}

class Square : Rectangle
{
    public override int Width { set { base.Width = value; base.Height = value; } get => base.Width; }
    public override int Height { set { base.Width = value; base.Height = value; } get => base.Height; }
}
```
**Fix:** don't model Square as a subtype of a *mutable* Rectangle — make both implement `IShape` (as in the OCP example) or make them immutable.

**Other LSP violations to mention:** an override that throws `NotImplementedException` (e.g. `Penguin : Bird` with `Fly()`), an
override that requires stricter input (precondition strengthened), returns `null` where the base never did, or a derived
`ReadOnlyCollection` whose `Add` throws. **Project example to give:** "all our `INotificationSender`/`IPaymentMethod`/`IRepository<T>`
implementations honour the same contract, so the service code never checks the concrete type."

---

## I — Interface Segregation

**Difficulty:** Medium · **Asked:** 4 times in the question bank

*Asked as: "Interface Segregation with an example", "can a single interface have all methods instead of multiple interfaces?".*

```csharp
IPrinter basic = new BasicPrinter();
basic.Print("doc");                                   // Printing doc
IMultiFunctionDevice mfd = new OfficeMachine();
mfd.Scan("doc"); mfd.Fax("doc");                      // Scanning doc / Faxing doc

// Fat interface (bad): BasicPrinter would be forced to implement Scan/Fax and throw.
// Segregated:
interface IPrinter { void Print(string doc); }
interface IScanner { void Scan(string doc); }
interface IFax { void Fax(string doc); }
interface IMultiFunctionDevice : IPrinter, IScanner, IFax { }

class BasicPrinter : IPrinter { public void Print(string d) => Console.WriteLine($"Printing {d}"); }
class OfficeMachine : IMultiFunctionDevice
{
    public void Print(string d) => Console.WriteLine($"Printing {d}");
    public void Scan(string d) => Console.WriteLine($"Scanning {d}");
    public void Fax(string d) => Console.WriteLine($"Faxing {d}");
}
```
A single big interface *can* compile, but every implementer and every client is coupled to methods it doesn't use; changes ripple
to all of them. Real example: separate `IReadRepository<T>` and `IWriteRepository<T>` (fits CQRS — read services never get `Delete`).

---

## D — Dependency Inversion vs Dependency Injection vs IoC (asked many times)

**Difficulty:** Medium · **Asked:** 17 times in the question bank

| Term | What it is |
|---|---|
| **Dependency Inversion Principle** | A *design principle* (the D in SOLID): high-level code and low-level code both depend on an **abstraction**; the abstraction is owned by the high-level side. |
| **Inversion of Control** | A broader *idea*: the framework/container controls object creation and flow ("don't call us, we'll call you"). Events, template methods and DI containers are all IoC. |
| **Dependency Injection** | A *technique* to achieve DIP/IoC: dependencies are **passed in** (constructor, method, or property injection) instead of created inside with `new`. |
| **IoC / DI container** | The tool that builds the object graph and manages lifetimes (`Microsoft.Extensions.DependencyInjection`, Autofac, Unity…). |

**Before / after (asked as: "which principle violates here?" for `UserService` that does `new BirthDetailsService()` in its constructor):**

```csharp
// BEFORE (no-run): untestable - you cannot mock BirthDetailsService; Age uses DateTime.Now directly
// public UserService() { _birthDetailsService = new BirthDetailsService(); _educationDetailsService = new EducationDetailsService(); }

var service = new UserService(new FakeBirthDetails(), new FakeEducation(), new FixedClock(new DateTime(2026, 1, 1)));
var data = await service.GetUserDataAsync(1);
Console.WriteLine($"{data.Age} {data.Education}");   // 36 MSc

record BirthDetails(DateTime Birthday);
record UserData(int Age, string Education);
interface IBirthDetailsService { Task<BirthDetails> GetAsync(int userId); }
interface IEducationDetailsService { Task<string> GetAsync(int userId); }
interface IClock { DateTime Now { get; } }      // or .NET 8 TimeProvider - makes "DateTime.Now" mockable

class UserService
{
    private readonly IBirthDetailsService _birth;
    private readonly IEducationDetailsService _education;
    private readonly IClock _clock;
    public UserService(IBirthDetailsService birth, IEducationDetailsService education, IClock clock)
        => (_birth, _education, _clock) = (birth, education, clock);

    public async Task<UserData> GetUserDataAsync(int userId)
    {
        var birthTask = _birth.GetAsync(userId);          // independent calls -> run in parallel
        var educationTask = _education.GetAsync(userId);
        await Task.WhenAll(birthTask, educationTask);
        var birth = await birthTask;
        int age = _clock.Now.Year - birth.Birthday.Year;
        if (birth.Birthday.Date > _clock.Now.AddYears(-age)) age--;   // birthday not reached yet this year
        return new UserData(age, await educationTask);
    }
}

class FakeBirthDetails : IBirthDetailsService { public Task<BirthDetails> GetAsync(int id) => Task.FromResult(new BirthDetails(new DateTime(1990, 1, 1))); }
class FakeEducation : IEducationDetailsService { public Task<string> GetAsync(int id) => Task.FromResult("MSc"); }
class FixedClock : IClock { public FixedClock(DateTime now) => Now = now; public DateTime Now { get; } }
```
Benefits of DIP to say: loose coupling, **unit testing with mocks**, swap implementations (SQL → Cosmos) without touching business
code, parallel team work against interfaces.

---

## KISS, DRY, YAGNI and friends

**Difficulty:** Easy · **Asked:** 11 times in the question bank

| Principle | Meaning | Example |
|---|---|---|
| **KISS** – Keep It Simple | Simplest solution that works; avoid cleverness. | A `switch` expression instead of a 4-level inheritance tree for 3 cases that never change. |
| **DRY** – Don't Repeat Yourself | Every piece of *knowledge* has one source of truth. | Validation rules in one `FluentValidation` validator, not copied into 3 controllers. |
| **YAGNI** – You Aren't Gonna Need It | Don't build features/abstractions "for the future". | No plugin framework until a second plugin actually exists. |
| **Separation of Concerns** | Each layer/module handles one concern. | UI ↔ API ↔ Business ↔ Data layers. |
| **Composition over inheritance** | Prefer "has-a" to "is-a" for reuse. | `OrderService` *has* an `IDiscountPolicy` instead of `DiscountedOrderService : OrderService`. |
| **Law of Demeter** | Talk only to your direct friends. | Avoid `order.Customer.Address.City.Name` chains. |
| **Principle of least privilege** | Give code/users/identities only the permissions they need. | Managed identity with *Key Vault Secrets User* role only. |

**Coupling vs cohesion (asked):** *Coupling* = how much one module depends on another's internals — want it **low**.
*Cohesion* = how closely the responsibilities inside one module belong together — want it **high**. SRP raises cohesion; DIP/interfaces lower coupling.
**Tightly coupled application** = classes create and know concrete details of each other (`new`, static calls, shared DB tables
across services), so one change ripples everywhere and nothing can be tested in isolation.

**"Are there SOLID principles or practices you think are unnecessary?"** — a balanced answer scores best: *"All are useful
guidelines, but applied dogmatically they over-engineer small code — an interface for every class with one implementation
and no test seam is YAGNI. I apply them where change is likely."*

**"Your senior asks you to implement something that violates coding principles — what do you do?"** — raise it with the trade-off
(cost now vs maintenance later) and a concrete alternative; if the decision stands (deadline, hotfix), comply, document it as tech
debt and create a backlog item.

**Design pattern vs design principle (asked):** a *principle* is a guideline (SOLID, DRY) that says *what* good design looks like;
a *pattern* is a reusable, named *solution* to a recurring problem (Strategy, Factory) that usually applies those principles.
An **architectural pattern/style** works at system level (microservices, layered, event-driven, CQRS).

---

## Clean code checklist (asked as "clean code practices", "code review checklist", "what tools do you use for coding guidelines")

**Difficulty:** Medium · **Asked:** 57 times in the question bank

- Meaningful names (`customerCount`, not `cc`), small methods doing one thing, no magic numbers (named constants), early returns over deep nesting.
- No swallowed exceptions; specific exceptions; guard clauses for inputs.
- `async` all the way, no `.Result`; dispose `IDisposable` with `using`.
- Tests for new logic; no commented-out code; consistent formatting (`.editorconfig`, `dotnet format`).
- Tools: Roslyn analyzers / StyleCop, SonarQube / SonarLint, ReSharper, `.editorconfig`, PR templates and branch policies.
- **Code smells** (asked): long method, large class, duplicate code, long parameter list, feature envy, primitive obsession, shotgun surgery, switch on type.
- **Cyclomatic complexity** (asked): number of independent paths through a method (≈ 1 + number of `if/case/&&/||/loops`).
  Keep it low (Sonar's default limit for *cognitive* complexity is 15; teams often target ≤ 10) by extracting methods, guard clauses,
  polymorphism instead of `switch`, and lookup tables.

### Code review — what to look for (asked as "review this code")

Typical code they hand out (OrderService from one company):

```csharp
// no-run - spot the issues
public class OrderService
{
    public static IServiceLocator ServiceLocator { get; set; }            // 1. Service locator: hidden dependency (DIP)
    public async void CreateOrder(Guid userId, string userEmail, Guid accountId, int price, int amount, string modelIP)  // 2. async void, 3. long parameter list
    {
        try
        {
            if (accountId == Guid.Parse(_accountGuid))                     // 4. magic config compared inline
            {
                if (price == 0 || price < 0) throw new Exception("Invalid price exception");   // 5. generic Exception, use ArgumentOutOfRange / validation result
                if (amount == 0 || amount > 10) throw new Exception("Invalid amount exception"); // 6. magic number 10, amount < 0 not checked
                var o = new Order();                                       // 7. meaningless names (o, ro, i2)
                o.Price = price * amount + 2.15;                           // 8. magic number, money as double -> use decimal
                var i2 = "@gmail.com";
                var ro = ServiceLocator.GetInstance<IRepositoryOrder>();
                if (userEmail.Contains(i2))                                // 9. business rule hidden in a string check
                    await ro.SavingExecute(o, modelIP, userEmail, userId, accountId);
                else throw new Exception("This account does not support order creation.");
                System.IO.StreamWriter file = new System.IO.StreamWriter(modelIP);   // 10. not disposed, sync I/O inside async
            }
        }
        catch (Exception ex) { throw; }                                    // 11. pointless catch
    }
}
```
Fixes to propose: constructor injection, `async Task`, a request DTO + validator, `decimal` for money, named constants/config
via `IOptions<T>`, specific exceptions or a result type, `await using` for streams, split validation/pricing/persistence (SRP), add tests.
