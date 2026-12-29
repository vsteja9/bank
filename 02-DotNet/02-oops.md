# OOP in C#

## 1. The four pillars (with code)

**Difficulty:** Easy · **Asked:** 57 times in the question bank

| Pillar | Meaning | C# mechanism |
|---|---|---|
| **Encapsulation** | Bundle data + behaviour and **hide internal state**; expose only a controlled API | `private` fields, properties with validation, methods |
| **Abstraction** | Show **what** an object does, hide **how** | `interface`, `abstract class`, public methods hiding complex logic |
| **Inheritance** | Reuse/extend a base type ("is-a") | `class Dog : Animal` |
| **Polymorphism** | One interface, many implementations; the call resolves to the right one | overloading (compile-time), `virtual`/`override` (run-time) |

**Abstraction vs encapsulation (asked a lot):** abstraction is a *design-level* idea — decide what to expose (the ATM shows "Withdraw");
encapsulation is the *implementation-level* mechanism that hides the data and enforces rules (balance is private and can't go negative).
**Inheritance vs abstraction:** inheritance reuses code from a parent; abstraction defines a contract regardless of code reuse.

```csharp
Shape[] shapes = { new Circle(1), new Rectangle(2, 3) };
foreach (var s in shapes) Console.WriteLine($"{s.Name}: {s.Area():0.00}");   // runtime polymorphism
// Circle: 3.14
// Rectangle: 6.00

var account = new BankAccount();
account.Deposit(100);
Console.WriteLine(account.Balance);          // 100
try { account.Withdraw(500); } catch (InvalidOperationException e) { Console.WriteLine(e.Message); }  // Insufficient funds

var calc = new Calculator();
Console.WriteLine(calc.Add(1, 2));           // 3      compile-time polymorphism (overloading)
Console.WriteLine(calc.Add(1.5, 2.5));       // 4
Console.WriteLine(calc.Add(1, 2, 3));        // 6

abstract class Shape                         // abstraction: no "generic shape" can exist
{
    public abstract double Area();           // must be implemented
    public virtual string Name => GetType().Name;   // may be overridden
}
class Circle : Shape                         // inheritance
{
    private readonly double _r;
    public Circle(double r) => _r = r;
    public override double Area() => Math.PI * _r * _r;
}
class Rectangle : Shape
{
    private readonly double _w, _h;
    public Rectangle(double w, double h) => (_w, _h) = (w, h);
    public override double Area() => _w * _h;
}

class BankAccount                            // encapsulation: state can only change through rules
{
    public decimal Balance { get; private set; }
    public void Deposit(decimal amount)
    {
        if (amount <= 0) throw new ArgumentOutOfRangeException(nameof(amount));
        Balance += amount;
    }
    public void Withdraw(decimal amount)
    {
        if (amount > Balance) throw new InvalidOperationException("Insufficient funds");
        Balance -= amount;
    }
}

class Calculator                             // overloading: same name, different parameter lists
{
    public int Add(int a, int b) => a + b;
    public double Add(double a, double b) => a + b;
    public int Add(int a, int b, int c) => a + b + c;
}
```

---

## 2. Abstract class vs interface (the #1 OOP question)

**Difficulty:** Easy · **Asked:** 43 times in the question bank

| | Abstract class | Interface |
|---|---|---|
| Instantiation | No | No |
| Members | Fields, constructors, implemented + abstract members, any access modifier | Contract; since C# 8 **default implementations**, static members; no instance fields; no constructors |
| Inheritance | **One** base class | **Many** interfaces |
| State | Can hold state (fields) | No instance state |
| Relationship | "is-a" with shared code (`Animal` → `Dog`) | "can-do" capability (`IDisposable`, `IComparable`) |
| Versioning | Add a non-abstract member without breaking subclasses | Adding a member breaks implementers (unless it has a default implementation) |
| Constructor | **Yes** — called by derived classes via `base(...)` | No |

**When to use which (with a scenario):** use an **abstract class** when related classes share code and state — e.g. `PaymentBase` with
common validation/logging and an abstract `ProcessCore()`; use an **interface** when unrelated classes share a capability or when you need
a seam for DI/mocking — `IPaymentGateway`, `INotificationSender`. Often both: an interface for the contract + an abstract base for shared code.

**"If interfaces can have default implementations (C# 8), what's the difference from abstract classes now?"** Interfaces still can't
have instance fields or constructors, members are public by default, a class can implement many of them, and default methods are only
callable through the interface type. Default methods exist mainly to **evolve** interfaces without breaking implementers.

**"Why can't we instantiate an abstract class?"** It's incomplete by design (abstract members have no body). **"Why does it have a
constructor then?"** To initialise its own fields when a derived object is created.

**Two interfaces with the same method name** → implement one or both **explicitly**:

```csharp
var doc = new Document();
((IPrinter)doc).Print();        // printing to paper
((IExporter)doc).Print();       // exporting as PDF
doc.Print();                    // default public one

interface IPrinter { void Print(); }
interface IExporter { void Print(); }
class Document : IPrinter, IExporter
{
    public void Print() => Console.WriteLine("default public one");
    void IPrinter.Print() => Console.WriteLine("printing to paper");    // explicit implementation
    void IExporter.Print() => Console.WriteLine("exporting as PDF");
}
```

---

## 3. Multiple inheritance

**Difficulty:** Easy · **Asked:** 12 times in the question bank

C# does **not** support multiple *class* inheritance (avoids the **diamond problem** — which parent's method wins?). A class can implement
**multiple interfaces**, and interfaces can inherit multiple interfaces. Combine behaviour via **composition**.
*"Can we implement multiple abstract classes in one class?"* No — only one base class. *"Assume C# supported it and both abstract classes
had the same method"* — that's exactly the ambiguity C# avoids; with interfaces you resolve it via explicit implementation.

---

## 4. `virtual` / `override` / `new` (method hiding) / `abstract` / `sealed`

**Difficulty:** Medium · **Asked:** 27 times in the question bank

- `virtual`: base provides an implementation that **may** be overridden.
- `abstract`: no implementation, **must** be overridden (only in abstract classes).
- `override`: replaces the base implementation — **runtime** dispatch on the actual object type.
- `new`: **hides** the base member — the method called depends on the **reference (compile-time) type**. Without `new` you get warning CS0108.
- `sealed override`: no further overriding.
- *"Override without the override keyword?"* → it becomes hiding (warning), not overriding.

```csharp
Base b = new Derived();
b.Virtual();     // Derived.Virtual   (override: object type wins)
b.Hidden();      // Base.Hidden       (new: reference type wins)
((Derived)b).Hidden();   // Derived.Hidden

class Base
{
    public virtual void Virtual() => Console.WriteLine("Base.Virtual");
    public void Hidden() => Console.WriteLine("Base.Hidden");
}
class Derived : Base
{
    public override void Virtual() => Console.WriteLine("Derived.Virtual");
    public new void Hidden() => Console.WriteLine("Derived.Hidden");
}
```
**Calling a virtual method from a constructor** (asked): allowed in C#, but the **derived override runs before the derived constructor
body** — fields it uses may not be initialised. Avoid it.

**Overloading vs overriding:**

| | Overloading | Overriding |
|---|---|---|
| Where | Same class (or derived) | Derived class |
| Signature | Same name, **different parameters** | Same signature |
| Resolved | **Compile time** (static polymorphism) | **Run time** (dynamic polymorphism) |
| Keywords | none | `virtual`/`abstract` + `override` |

Return type alone can't distinguish overloads. Types of overloading: number of parameters, types, order, `ref`/`out` (not both), operator overloading.

**"I used overriding — why not overloading?"** (generator modelA/modelB scenario): overriding lets callers treat every generator as
`Generator` and get model-specific behaviour at runtime; overloading only changes which method is picked at compile time based on arguments.

---

## 5. Inheritance details

**Difficulty:** Medium · **Asked:** 4 times in the question bank

```csharp
Animal a = new Dog();     // upcast: implicit, always safe
Dog d = (Dog)a;           // downcast: explicit, may throw InvalidCastException
Console.WriteLine(d.Speak());                       // Woof
Console.WriteLine(a is Dog);                        // True
Console.WriteLine((a as Cat) == null);              // True  'as' returns null instead of throwing

try { Cat c = (Cat)a; }
catch (InvalidCastException) { Console.WriteLine("Runtime error: Dog is not a Cat"); }
// Dog dog = new Animal();   // COMPILE error: cannot implicitly convert base to derived

class Animal { public virtual string Speak() => "..."; }
class Dog : Animal { public override string Speak() => "Woof"; }
class Cat : Animal { public override string Speak() => "Meow"; }
```
- **Which constructor runs first when creating a derived object?** The base constructor (see constructor-order demo in [01-csharp-fundamentals.md](01-csharp-fundamentals.md)).
- **Base class of everything:** `System.Object` (methods: `Equals`, `GetHashCode`, `ToString`, `GetType`, `MemberwiseClone`, `Finalize`).
- **Restrict inheritance:** `sealed` class, or private constructors only.
- **Limitations/drawbacks of inheritance:** tight coupling to the parent, fragile base class problem (a base change breaks children),
  deep hierarchies are hard to understand, single inheritance only → prefer **composition** for reuse.
- **Can a struct inherit from a class?** No. Structs can only implement interfaces.

---

## 6. Composition, aggregation, association ("has-a")

**Difficulty:** Medium · **Asked:** 6 times in the question bank

- **Association**: objects know each other (Teacher ↔ Student).
- **Aggregation**: whole–part, the part can live alone (Team has Players).
- **Composition**: whole owns the part's lifetime (Order has OrderLines; delete the order → lines go too).

```csharp
var car = new Car(new PetrolEngine());
Console.WriteLine(car.Start());          // Petrol engine started
car = new Car(new ElectricEngine());     // behaviour swapped without inheritance
Console.WriteLine(car.Start());          // Electric motor humming

interface IEngine { string Start(); }
class PetrolEngine : IEngine { public string Start() => "Petrol engine started"; }
class ElectricEngine : IEngine { public string Start() => "Electric motor humming"; }
class Car
{
    private readonly IEngine _engine;              // Car HAS-AN engine
    public Car(IEngine engine) => _engine = engine;
    public string Start() => _engine.Start();
}
```
**Runtime polymorphism via inheritance vs via interfaces/composition:** inheritance couples you to one base class and its state;
interfaces + composition let unrelated classes participate and allow swapping behaviour at runtime/in tests.

---

## 7. Properties vs fields; auto-properties; `init`; immutability

**Difficulty:** Easy · **Asked:** 3 times in the question bank

- A **field** is a variable; a **property** is a pair of methods (`get`/`set`) that can validate, compute, or be read-only.
  Properties work with data binding, serialization, interfaces; fields don't. *"Difference between variables and properties"* → same answer.
- **Make a class immutable**: `private readonly` fields / `{ get; }` or `{ get; init; }` properties, set everything in the constructor,
  no setters, return copies of collections (`IReadOnlyList<T>`/`ImmutableList<T>`), seal the class — or simply use a `record`.

```csharp
var p = new Money(10m, "EUR");
var q = p with { Amount = 20m };          // new object; p is unchanged
Console.WriteLine($"{p.Amount} {q.Amount}");   // 10 20

var order = new ImmutableOrder(1, new List<string> { "pen" });
Console.WriteLine(order.Items.Count);     // 1 - callers cannot Add (IReadOnlyList)

record Money(decimal Amount, string Currency);
sealed class ImmutableOrder
{
    public int Id { get; }
    public IReadOnlyList<string> Items { get; }
    public ImmutableOrder(int id, IEnumerable<string> items) => (Id, Items) = (id, items.ToList().AsReadOnly());
}
```

---

## 8. Object-creation / output tracing questions

**Difficulty:** Medium · **Asked:** 3 times in the question bank

*Asked as: "code example for object count in memory", "scenario-based questions on object creation", "Interface and Abstract class code example".*

```csharp
new Counter(); new Counter(); new Counter();
Console.WriteLine(Counter.Instances);   // 3

class Counter
{
    public static int Instances;         // static = shared by all objects
    public Counter() => Instances++;     // (use Interlocked.Increment if created concurrently)
}
```
More "predict the output" questions are in [14-output-questions.md](14-output-questions.md).
