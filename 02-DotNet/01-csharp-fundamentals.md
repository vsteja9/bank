# C# Language Fundamentals

Snippets are complete programs (paste into an online compiler). Blocks marked `// no-run` are fragments for reading.

---

## 1. Value types vs reference types (asked everywhere)

**Difficulty:** Easy · **Asked:** 25 times in the question bank

| | Value type | Reference type |
|---|---|---|
| Examples | `int`, `double`, `decimal`, `bool`, `char`, `DateTime`, `enum`, **`struct`**, tuples (`ValueTuple`) | `class`, `string`, arrays, `delegate`, `interface`, `object`, `record` (class) |
| Variable holds | The data itself | A reference (address) to an object on the heap |
| Assignment copies | The whole value | Only the reference — both variables point to the same object |
| Default | `0` / `false` / all-fields-zero | `null` |
| Base | `System.ValueType` | `System.Object` |

**Where are they stored?** "Value types on the stack, reference types on the heap" is only *partly* true:
- Local value-type variables and parameters → stack (usually).
- **Value types that are fields of a class, array elements, boxed, or captured by a lambda/async method → heap** (inside that object).
- Reference-type objects → always the managed heap; the *reference* lives wherever the variable lives.
- `static` fields → on the heap with the type's data (high-frequency heap / associated with the type), alive for the app domain's lifetime.

```csharp
var p1 = new PointStruct { X = 1 };
var p2 = p1;            // copy of the value
p2.X = 99;
Console.WriteLine(p1.X); // 1

var c1 = new PointClass { X = 1 };
var c2 = c1;            // copy of the reference
c2.X = 99;
Console.WriteLine(c1.X); // 99

string s1 = "hello";
string s2 = s1;
s2 += " world";          // string is a reference type BUT immutable: += creates a new string
Console.WriteLine(s1);   // hello

struct PointStruct { public int X; }
class PointClass { public int X; }
```

**"Can a value type be stored on the heap?"** Yes — boxed, inside an object/array, or captured. **"Can we store a reference type on the
stack?"** Not with normal C#; only the reference lives on the stack (`stackalloc`/`Span<T>` and `ref struct` are value-type based).
**"Is a struct that implements an interface a value or reference type?"** Still a value type; casting it to the interface **boxes** it.
**"Why is storing reference types on the heap beneficial?"** Objects can outlive the method that created them and be shared by reference
without copying; the GC manages their lifetime.

---

## 2. Boxing and unboxing

**Difficulty:** Easy · **Asked:** 13 times in the question bank

**Boxing** = wrapping a value type into an `object` on the heap. **Unboxing** = extracting it back (explicit cast, type must match exactly).

```csharp
int number = 42;
object boxed = number;          // boxing: heap allocation + copy
int unboxed = (int)boxed;       // unboxing: type check + copy
Console.WriteLine(unboxed);     // 42

try { long wrong = (long)boxed; }                         // must unbox to the exact type
catch (InvalidCastException) { Console.WriteLine("InvalidCastException"); }

var list = new System.Collections.ArrayList();           // non-generic: stores object -> boxes every int
list.Add(10);
int value = (int)list[0]!;                                // compiles and works (asked: "do you see runtime errors?")
Console.WriteLine(value);                                 // 10
var generic = new List<int> { 10 };                       // generic: no boxing, no cast
Console.WriteLine(generic[0]);                            // 10
```
Cost: heap allocations + GC pressure + type checks. Avoid with generics (`List<T>` instead of `ArrayList`).

---

## 3. String, immutability, StringBuilder

**Difficulty:** Easy · **Asked:** 10 times in the question bank

- `string` is a **reference type** that behaves like a value: **immutable**, and `==` compares **content** (operator overloaded).
- **Why immutable?** Thread safety (can be shared freely), safe as dictionary keys (hash never changes), security (a validated path/URL
  can't change underneath you), and **string interning** (identical literals share one instance).
- Every "modification" (`+`, `Replace`, `ToUpper`) creates a **new** string.
- **StringBuilder**: a mutable buffer; use it when concatenating in loops (O(n) total instead of O(n²)). For a few concatenations,
  `+` or interpolation is fine (the compiler optimises them).

```csharp
var sw = System.Diagnostics.Stopwatch.StartNew();
string s = "";
for (int i = 0; i < 20_000; i++) s += "x";            // creates 20,000 strings
Console.WriteLine($"string += : {sw.ElapsedMilliseconds} ms");

sw.Restart();
var sb = new System.Text.StringBuilder();
for (int i = 0; i < 20_000; i++) sb.Append('x');      // one growing buffer
Console.WriteLine($"StringBuilder: {sw.ElapsedMilliseconds} ms, same result: {sb.ToString() == s}");

string a = "hi", b = "hi";
Console.WriteLine(ReferenceEquals(a, b));              // True  (interned literals)
string c = new string("hi".ToCharArray());
Console.WriteLine(a == c);                             // True  (content comparison)
Console.WriteLine(ReferenceEquals(a, c));              // False (different objects)
```
**String interpolation** (asked): `$"Hello {name}, total {amount:C}"` — readable formatting; raw string literals `"""..."""` (C# 11) for JSON/SQL.

---

## 4. `const` vs `readonly` vs `static readonly`

**Difficulty:** Easy · **Asked:** 6 times in the question bank

| | `const` | `readonly` | `static readonly` |
|---|---|---|---|
| Set | At compile time, in the declaration | In declaration or **constructor** | In declaration or **static constructor** |
| Types | Primitives, `string`, enums, `null` | Any type | Any type |
| Per | Implicitly static | Instance | Type |
| Gotcha | Value is **copied into calling assemblies** — changing it requires recompiling consumers | Can differ per instance | Use for objects like `static readonly HttpClient`, `TimeSpan` |

```csharp
var o = new Order(DateTime.UtcNow);
Console.WriteLine($"{Order.MaxItems} {o.CreatedAt.Year > 2000} {Order.DefaultTimeout.TotalSeconds}");   // 10 True 30

class Order
{
    public const int MaxItems = 10;                                          // compile-time constant
    public readonly DateTime CreatedAt;                                      // fixed per instance
    public static readonly TimeSpan DefaultTimeout = TimeSpan.FromSeconds(30); // runtime value, one per type
    public Order(DateTime createdAt) => CreatedAt = createdAt;               // readonly assigned in ctor
}
```

---

## 5. `ref`, `out`, `in`, `params`, optional/named parameters, returning multiple values

**Difficulty:** Easy · **Asked:** 13 times in the question bank

| Keyword | Must be initialised before call? | Must be assigned inside? | Purpose |
|---|---|---|---|
| `ref` | **Yes** | No | Read and modify the caller's variable |
| `out` | No | **Yes** (before return) | Return extra values (`int.TryParse`) |
| `in` | Yes | Cannot modify | Pass large structs by reference, read-only (avoid copying) |

```csharp
int counter = 1;
Increment(ref counter);
Console.WriteLine(counter);                              // 2

if (int.TryParse("123", out int parsed)) Console.WriteLine(parsed + 1);   // 124
Console.WriteLine(int.TryParse("abc", out var bad) ? bad : -1);           // -1 (TryParse never throws)

var (min, max) = MinMax(new[] { 4, 9, 1 });             // return multiple values with a tuple
Console.WriteLine($"{min} {max}");                       // 1 9
Console.WriteLine(Sum(1, 2, 3, 4));                      // 10   params
Console.WriteLine(Greet("Ann"));                         // Hello Ann   optional parameter
Console.WriteLine(Greet(greeting: "Hi", name: "Bob"));   // Hi Bob      named arguments

static void Increment(ref int x) => x++;
static (int Min, int Max) MinMax(int[] a) => (a.Min(), a.Max());
static int Sum(params int[] numbers) => numbers.Sum();
static string Greet(string name, string greeting = "Hello") => $"{greeting} {name}";
```
**Ways to return multiple values** (asked): tuple, `out` parameters, a class/record/struct DTO, `KeyValuePair`, or a collection.

---

## 6. `var` vs `dynamic` vs `object`

**Difficulty:** Easy · **Asked:** 2 times in the question bank

| | `var` | `dynamic` | `object` |
|---|---|---|---|
| Type decided | **Compile time** (inferred, statically typed) | **Runtime** (DLR resolves members) | Compile time = `object` |
| IntelliSense / compile errors | Yes | No — errors become runtime `RuntimeBinderException` | Need casts |
| Must initialise | Yes | No | No |
| Use | Long type names, anonymous types, LINQ | COM interop, dynamic JSON, reflection-heavy code | Base type of everything |

```csharp
var x = 10;                 // x is int forever; x = "a" would not compile
dynamic d = 10;
d = "now a string";         // allowed
Console.WriteLine(d.Length); // 12 - resolved at runtime
try { Console.WriteLine(d.NoSuchMember); }
catch (Microsoft.CSharp.RuntimeBinder.RuntimeBinderException) { Console.WriteLine("RuntimeBinderException"); }
```

---

## 7. Nullable types, `??`, `?.`, `??=`

**Difficulty:** Easy · **Asked:** 3 times in the question bank

- `int?` = `Nullable<int>` (a struct with `HasValue`/`Value`) for value types that can be "no value" (DB NULL).
- Nullable **reference** types (`string?`, C# 8, `<Nullable>enable</Nullable>`) are compile-time annotations/warnings only.

```csharp
int? age = null;
Console.WriteLine(age.HasValue);           // False
Console.WriteLine(age ?? 18);              // 18  null-coalescing
age ??= 30;                                // assign if null
Console.WriteLine(age.GetValueOrDefault()); // 30
string? name = null;
Console.WriteLine(name?.Length ?? 0);      // 0   null-conditional

DateTime date = default;                   // DateTime is a STRUCT, never null
Console.WriteLine(date == DateTime.MinValue); // True  -> "Is DateTime a class?" No, a struct
```
**Asked:** `static DateTime date; Console.WriteLine(date == null ? ... )` — compiles with a warning (always false) because a non-nullable
struct is never null; prints `01/01/0001 00:00:00`.

---

## 8. struct vs class vs record

**Difficulty:** Medium · **Asked:** 27 times in the question bank

| | `class` | `struct` | `record` (class) / `record struct` |
|---|---|---|---|
| Kind | Reference | Value | Reference / value |
| Equality | Reference equality | Field-by-field (via reflection, slow — override it) | **Value equality** generated |
| Inheritance | Yes | No (can implement interfaces) | Records can inherit records |
| Immutability | Up to you | Up to you (`readonly struct`) | Positional records are immutable (`init`), `with` expressions |
| Null | Yes | No (unless `Nullable<T>`) | — |
| Use | Entities, services, behaviour | Small (≤16 bytes guideline), short-lived, immutable values: `Point`, `Money` | DTOs, value objects, messages |

```csharp
var r1 = new PersonRecord("Ann", 30);
var r2 = new PersonRecord("Ann", 30);
Console.WriteLine(r1 == r2);                 // True   value equality
var older = r1 with { Age = 31 };            // non-destructive copy
Console.WriteLine(older);                    // PersonRecord { Name = Ann, Age = 31 }

var c1 = new PersonClass { Name = "Ann" };
var c2 = new PersonClass { Name = "Ann" };
Console.WriteLine(c1 == c2);                 // False  reference equality

record PersonRecord(string Name, int Age);
class PersonClass { public string Name { get; set; } = ""; }
```
**Struct facts (asked):** structs can have constructors (parameterless ones allowed since C# 10), fields, methods, properties; they can
implement interfaces; **cannot inherit from a class or be inherited**; cannot have virtual/abstract members (so no "pure virtual" in a struct);
GC doesn't track a struct on the stack — it disappears when the frame ends; a struct inside an object is collected with that object.
**Tuples** (asked): `(int Id, string Name) t = (1, "A");` — `ValueTuple`, lightweight grouping/multiple returns; prefer records for public APIs.

---

## 9. Equality: `==`, `Equals`, `GetHashCode`, `ReferenceEquals`

**Difficulty:** Medium · **Asked:** 8 times in the question bank

- `==` on classes: reference equality unless overloaded (string, records overload it). On value types: must be defined (primitives have it).
- `Equals(object)`: virtual; `ValueType.Equals` compares fields; override it for value semantics.
- **Rule:** if two objects are `Equals`, they **must** return the same `GetHashCode()`. Unequal objects *may* share a hash (collision).
  So *"can two equal objects have different hash codes?"* — no, that breaks Dictionary/HashSet. *"Can two different objects have the same
  hash?"* — yes.
- `Equals` returns `bool`, `GetHashCode` returns `int` (asked).
- **How does a Dictionary check duplicate keys when the key is an object with the same values but different references?** It calls
  `GetHashCode` to find the bucket, then `Equals`. Without overrides, two different references are different keys.

```csharp
var dict = new Dictionary<Key, string>();
dict[new Key(1, "A")] = "first";
dict[new Key(1, "A")] = "second";               // same logical key -> overwrites
Console.WriteLine(dict.Count);                  // 1

var raw = new Dictionary<RawKey, string>();
raw[new RawKey { Id = 1 }] = "first";
raw[new RawKey { Id = 1 }] = "second";          // no Equals/GetHashCode override -> two keys
Console.WriteLine(raw.Count);                   // 2

class Key : IEquatable<Key>                     // custom equality ("how to implement custom equality for a class")
{
    public int Id { get; } public string Code { get; }
    public Key(int id, string code) => (Id, Code) = (id, code);
    public bool Equals(Key? other) => other is not null && Id == other.Id && Code == other.Code;
    public override bool Equals(object? obj) => Equals(obj as Key);
    public override int GetHashCode() => HashCode.Combine(Id, Code);
}
class RawKey { public int Id { get; set; } }
```
(A `record` gives you all of this automatically.)

---

## 10. Shallow copy vs deep copy

**Difficulty:** Medium · **Asked:** 4 times in the question bank

- **Shallow**: copies the top-level object; reference-type fields still point to the **same** child objects (`MemberwiseClone`, `with` on records).
- **Deep**: recursively copies child objects too (manual copy constructor, serialise/deserialise).

```csharp
var original = new Employee { Name = "Ann", Address = new Address { City = "Pune" } };
var shallow = original.ShallowCopy();
var deep = original.DeepCopy();
original.Address.City = "Delhi";
Console.WriteLine(shallow.Address.City);   // Delhi  (shared Address)
Console.WriteLine(deep.Address.City);      // Pune   (own Address)

class Address { public string City { get; set; } = ""; }
class Employee
{
    public string Name { get; set; } = "";
    public Address Address { get; set; } = new();
    public Employee ShallowCopy() => (Employee)MemberwiseClone();
    public Employee DeepCopy() => new() { Name = Name, Address = new Address { City = Address.City } };  // copy constructor style
}
```

---

## 11. Static members, static classes, static constructors

**Difficulty:** Easy · **Asked:** 22 times in the question bank

- **Static class**: cannot be instantiated or inherited (it is `abstract sealed` in IL), only static members — helpers, extension methods.
  Cannot have instance constructors; **can** have a static constructor.
- **Static constructor**: no access modifier, no parameters, runs **once**, automatically, before the first use of the type; thread-safe.
  A class may have **one static and several instance constructors** — they don't conflict.
- `this` is **not** available in static methods (no instance). Static fields live for the lifetime of the app.

```csharp
Console.WriteLine("Before first use");
var a = new Demo(5);
var b = new Demo(6);
// Output order:
// Before first use
// static ctor        <- once, just before first use
// instance ctor 5
// instance ctor 6

class Demo
{
    static Demo() => Console.WriteLine("static ctor");
    public Demo(int x) => Console.WriteLine($"instance ctor {x}");
}
```

---

## 12. Constructors: types, chaining, private constructor, order with inheritance

**Difficulty:** Medium · **Asked:** 14 times in the question bank

Types: default/parameterless, parameterised, copy constructor (manual), static, private, primary constructors (C# 12).
**Constructor chaining** = calling another constructor with `: this(...)` (same class) or `: base(...)` (parent).
**Base constructor runs first**, then the derived one; field initialisers run before the constructor body (derived initialisers before base ctor!).

```csharp
var d = new Derived();
// Base field init
// Base ctor
// Derived ctor (named)
// Derived ctor (default)

var p = Product.Create("pen");                 // private ctor: object created through a factory method
Console.WriteLine(p.Name);                     // pen

class Base
{
    private readonly string _f = Log("Base field init");
    public Base() => Console.WriteLine("Base ctor");
    protected static string Log(string s) { Console.WriteLine(s); return s; }
}
class Derived : Base
{
    public Derived() : this("x") => Console.WriteLine("Derived ctor (default)");   // chain to the other ctor
    public Derived(string name) : base() => Console.WriteLine("Derived ctor (named)");
}
class Product
{
    public string Name { get; }
    private Product(string name) => Name = name;                  // can't `new Product()` from outside
    public static Product Create(string name) => new(name);       // factory / singleton use
}
```
**Private constructor uses:** singleton, static-only classes (pre-C# 2 style), factory methods, prevent inheritance (a derived class
can't call it). *"Can we create an object of a class with a private constructor?"* Not from outside — only from inside the class
(or via reflection). **Abstract classes can have constructors** (called by derived classes via `base(...)`), but cannot be instantiated.

---

## 13. Access modifiers

**Difficulty:** Easy · **Asked:** 15 times in the question bank

| Modifier | Accessible from |
|---|---|
| `public` | Anywhere |
| `private` | Same class only (**default for class members**) |
| `protected` | Same class + derived classes |
| `internal` | Same assembly (**default for top-level classes**) |
| `protected internal` | Same assembly **OR** derived classes (in any assembly) |
| `private protected` | Same assembly **AND** derived classes |
| `file` (C# 11) | Same source file (types only) |

Default for interface members: `public`. Struct members: `private`. Enum members: `public`.
**"Can we achieve encapsulation without access modifiers?"** Not really — encapsulation relies on hiding state; you could use closures
or `readonly`/immutable objects, but access modifiers are the language mechanism.

---

## 14. `sealed`, `partial`, `abstract`, `virtual`, `override`, `new`

**Difficulty:** Easy · **Asked:** 12 times in the question bank

- **`sealed` class**: cannot be inherited (security, performance — calls can be devirtualised, design intent). `string` is sealed.
  `sealed override` stops further overriding of one method. *"Can a method be sealed?"* Only an `override` method.
- **`partial`**: one class split across files (generated code + your code, e.g. WinForms designer, EF scaffolding, source generators).
- **`static` vs `sealed`**: static = no instances; sealed = instances allowed but no subclasses.
- `virtual`/`override`/`new` are covered in [02-oops.md](02-oops.md).

---

## 15. Enums, attributes, reflection

**Difficulty:** Medium · **Asked:** 19 times in the question bank

```csharp
var status = OrderStatus.Shipped;
Console.WriteLine((int)status);                                  // 2
Console.WriteLine(Enum.Parse<OrderStatus>("Pending"));           // Pending
var perms = Permission.Read | Permission.Write;                  // [Flags] combine
Console.WriteLine(perms.HasFlag(Permission.Write));              // True

// Attribute + reflection: read metadata at runtime
var attr = typeof(OrderService).GetCustomAttributes(typeof(AuditAttribute), false).Cast<AuditAttribute>().First();
Console.WriteLine(attr.Owner);                                    // billing-team
var instance = Activator.CreateInstance(typeof(OrderService));   // create an instance via reflection
Console.WriteLine(typeof(OrderService).GetMethod("Place")!.Invoke(instance, null));   // placed

enum OrderStatus { Pending, Paid, Shipped }
[Flags] enum Permission { None = 0, Read = 1, Write = 2, Delete = 4 }

[AttributeUsage(AttributeTargets.Class)]
class AuditAttribute : Attribute { public string Owner { get; } public AuditAttribute(string owner) => Owner = owner; }

[Audit("billing-team")]
class OrderService { [Obsolete("Use PlaceAsync")] public string Place() => "placed"; }
```
- **Attributes** add metadata (`[Obsolete]`, `[Required]`, `[HttpGet]`, `[Authorize]`, `[Serializable]`). `[Obsolete]` raises a compiler
  warning (or error with `[Obsolete("msg", true)]`).
- **Reflection** inspects/creates types at runtime: DI containers, serializers, ORMs, test frameworks, plugin loading.
  **Why not use it often?** Slow (no compile-time binding), no compile-time safety, breaks with trimming/AOT, can bypass encapsulation.
  Prefer generics, source generators, or compiled expressions.

---

## 16. Exceptions — `try/catch/finally`, `throw` vs `throw ex`

**Difficulty:** Easy · **Asked:** 14 times in the question bank

```csharp
try { Level1(); }
catch (Exception ex) { Console.WriteLine(ex.StackTrace!.Contains("Level2") ? "throw; kept the original stack trace" : "lost"); }

Console.WriteLine(Finally());                      // finally runs, then returns 1

try
{
    int x = 0, y = 5;
    Console.WriteLine(y / x);
}
catch (DivideByZeroException) { Console.WriteLine("DivideByZeroException caught first"); }   // most specific first
catch (ArithmeticException) { Console.WriteLine("never reached here"); }
catch (Exception) { Console.WriteLine("general"); }

static void Level1()
{
    try { Level2(); }
    catch (InvalidOperationException) { throw; }   // `throw ex;` would reset the stack trace to THIS line
}
static void Level2() => throw new InvalidOperationException("boom");

static int Finally()
{
    try { return 1; }
    finally { Console.WriteLine("finally runs"); }  // a finally block cannot `return` a value (compile error)
}
```
- **Order of catch blocks**: specific → general; the compiler rejects a specific catch after a general one.
- `finally` always runs (except process crash, `Environment.FailFast`, `StackOverflowException`). Use it to release resources — or better, `using`.
- **Nested try/catch** is allowed. **Exception filters**: `catch (HttpRequestException ex) when (ex.StatusCode == HttpStatusCode.NotFound)`.
- **Hierarchy**: `System.Exception` → `SystemException` (`NullReferenceException`, `InvalidOperationException`, `ArgumentException` →
  `ArgumentNullException`, `IndexOutOfRangeException`, `OutOfMemoryException`…) and your custom exceptions (derive from `Exception`).
- **Checked arithmetic / overflow**: `int.MaxValue + 1` wraps silently by default; use `checked { }` or `<CheckForOverflowUnderflow>` to throw
  `OverflowException`. *"Can we convert int to byte?"* Yes with an explicit cast `(byte)300` → 44 (wraps) or `checked((byte)300)` → OverflowException; `Convert.ToByte(300)` throws.
- *"What does 'Object reference not set to an instance of an object' mean?"* — `NullReferenceException`: you accessed a member on a null reference.
- More on global handling in [10-exception-handling-logging.md](10-exception-handling-logging.md).

---

## 17. Extension methods

**Difficulty:** Easy · **Asked:** 33 times in the question bank

A static method in a **static class** with `this` on the first parameter; called like an instance method; resolved at **compile time**;
cannot access private members; an instance method with the same signature always wins. Used for LINQ, DI registration (`services.AddMyStuff()`),
fluent APIs, adding helpers to types you don't own (`string`, `sealed` classes).

```csharp
Console.WriteLine("Hello big world".WordCount());     // 3
Console.WriteLine("hello".ToCaps());                   // HELLO
Console.WriteLine(new[] { 5, 6, 7 }.SecondOrDefault()); // 6

static class StringExtensions
{
    public static int WordCount(this string s) => s.Split(' ', StringSplitOptions.RemoveEmptyEntries).Length;
    public static string ToCaps(this string s) => s.ToUpperInvariant();
    public static T? SecondOrDefault<T>(this IEnumerable<T> source) => source.Skip(1).FirstOrDefault();
}
```
**Extension method vs helper method:** same thing technically; extension methods give discoverability/fluent syntax.

---

## 18. `yield return`, iterators, `IEnumerable` vs `IEnumerator`

**Difficulty:** Medium · **Asked:** 11 times in the question bank

- `IEnumerable<T>` = "something you can iterate" (has `GetEnumerator()`). `IEnumerator<T>` = the cursor (`MoveNext()`, `Current`, `Reset()`).
- `yield return` makes the compiler generate an iterator state machine → **lazy** evaluation: code runs only as items are requested.
- `return` vs `yield return`: `return` ends the method with one value; `yield return` produces one item and *pauses* the method.

```csharp
var numbers = Numbers();                      // nothing printed yet - lazy
Console.WriteLine("Got the enumerable");
foreach (var n in numbers.Take(2)) Console.WriteLine($"consumed {n}");
// Got the enumerable
// producing 1
// consumed 1
// producing 2
// consumed 2          <- 3 is never produced

var array = Numbers().ToArray();              // materialisation runs everything now
Console.WriteLine(array.Length);              // producing 1..3, then 3

static IEnumerable<int> Numbers()
{
    for (int i = 1; i <= 3; i++)
    {
        Console.WriteLine($"producing {i}");
        yield return i;
    }
}
```
**Scenario to give:** reading a huge file line by line (`File.ReadLines` is lazy, `ReadAllLines` loads everything), paging through an API.
`IAsyncEnumerable<T>` + `await foreach` + `yield return` in an `async` method = asynchronous streaming.

---

## 19. Generics

**Difficulty:** Medium · **Asked:** 43 times in the question bank

- Type-safe, reusable code with a type parameter; **no boxing** for value types → performance; one implementation for many types.
- **Constraints** (`where`): `where T : class`, `struct`, `new()`, `notnull`, `unmanaged`, a base class, an interface, `T : U`.
- *"Why do generics improve performance?"* No boxing/unboxing and no casts; the JIT generates specialised code for each value type.

```csharp
Console.WriteLine(Max(3, 9));                   // 9
Console.WriteLine(Max("apple", "pear"));         // pear
var repo = new Repository<Customer>();
repo.Add(new Customer { Id = 1 });
Console.WriteLine(repo.GetById(1)?.Id);          // 1
int a = 1, b = 2; Swap(ref a, ref b); Console.WriteLine($"{a} {b}");   // 2 1

static T Max<T>(T x, T y) where T : IComparable<T> => x.CompareTo(y) >= 0 ? x : y;
static void Swap<T>(ref T x, ref T y) => (x, y) = (y, x);

interface IEntity { int Id { get; } }
class Customer : IEntity { public int Id { get; set; } }
class Repository<T> where T : class, IEntity, new()     // multiple constraints
{
    private readonly List<T> _items = new();
    public void Add(T item) => _items.Add(item);
    public T? GetById(int id) => _items.FirstOrDefault(i => i.Id == id);
    public T CreateEmpty() => new T();                    // allowed because of new()
}
```
**Covariance / contravariance** (asked): `out T` (covariant) lets you use a more **derived** type where a base is expected for outputs:
`IEnumerable<string>` → `IEnumerable<object>`. `in T` (contravariant) for inputs: `Action<object>` → `Action<string>`, `IComparer<Base>` → `IComparer<Derived>`.
Only on interfaces and delegates, only for reference types.

```csharp
IEnumerable<string> strings = new List<string> { "a" };
IEnumerable<object> objects = strings;            // covariance (IEnumerable<out T>)
Action<object> printAny = o => Console.WriteLine(o);
Action<string> printString = printAny;            // contravariance (Action<in T>)
printString("works");                             // works
```

---

## 20. Delegates, events, Func / Action / Predicate, lambdas, anonymous methods

**Difficulty:** Medium · **Asked:** 55 times in the question bank

- **Delegate** = a type-safe function pointer (a type describing a method signature). Used for callbacks, LINQ, events, strategy.
- **Multicast delegate**: `+=` combines several methods; invoking calls them in order (returns the last return value).
- **Built-in generic delegates**: `Func<in T..., out TResult>` (returns a value), `Action<T...>` (returns void), `Predicate<T>` (returns bool).
- **Event** = a delegate field wrapped so outsiders can only `+=`/`-=`; only the declaring class can raise it. **Event vs delegate:**
  an event prevents external code from invoking it or overwriting the subscriber list with `=`.
- **Anonymous method** (`delegate (int x) { ... }`, C# 2) → superseded by **lambdas** (`x => x * 2`).
- *"Why call a function through a delegate when we can call it directly?"* To pass behaviour as a parameter (decide at runtime),
  decouple publisher and subscriber (events), callbacks for async work.

```csharp
MathOp op = Add;                       // single-cast delegate
Console.WriteLine(op(2, 3));           // 5

Func<int, int, int> multiply = (a, b) => a * b;      // lambda
Action<string> log = msg => Console.WriteLine($"LOG {msg}");
Predicate<int> isEven = n => n % 2 == 0;
Console.WriteLine(multiply(3, 4));     // 12
log("hi");                             // LOG hi
Console.WriteLine(isEven(10));         // True

Action pipeline = () => Console.Write("A ");
pipeline += () => Console.Write("B ");  // multicast
pipeline();                             // A B
Console.WriteLine();

Func<int, int> square = delegate (int x) { return x * x; };   // anonymous method
Console.WriteLine(square(5));           // 25

var button = new Button();
button.Clicked += (s, e) => Console.WriteLine("Subscriber 1 notified");
button.Clicked += (s, e) => Console.WriteLine("Subscriber 2 notified");
button.Click();
// button.Clicked(null, EventArgs.Empty);  // compile error outside the class -> that's the point of `event`

// "Pass a func as input that takes a list of strings and returns a single string"
Console.WriteLine(Combine(new List<string> { "a", "b" }, list => string.Join("-", list)));   // a-b

static string Combine(List<string> items, Func<List<string>, string> combiner) => combiner(items);
static int Add(int a, int b) => a + b;
delegate int MathOp(int a, int b);

class Button
{
    public event EventHandler? Clicked;
    public void Click() => Clicked?.Invoke(this, EventArgs.Empty);
}
```

---

## 21. Lazy<T>, `using` / `IDisposable`, `Span<T>` (short)

**Difficulty:** Medium · **Asked:** 3 times in the question bank

- `Lazy<T>`: creates the value on first access, thread-safe by default — singletons, expensive objects.
- `using` / `IDisposable`: see [04-memory-gc-clr.md](04-memory-gc-clr.md).
- `Span<T>`/`Memory<T>`: views over contiguous memory without allocating (slicing strings/arrays) — high-performance parsing.

---

## 22. Latest C# features worth naming (asked "features of the latest C# version")

**Difficulty:** Easy · **Asked:** 6 times in the question bank

| Version (.NET) | Highlights |
|---|---|
| C# 9 (.NET 5) | records, `init` setters, top-level statements, pattern matching improvements, target-typed `new()` |
| C# 10 (.NET 6) | global usings, file-scoped namespaces, record structs, `const` interpolated strings |
| C# 11 (.NET 7) | raw string literals `"""`, `required` members, list patterns, generic math, `file` types |
| C# 12 (.NET 8 LTS) | primary constructors for classes/structs, collection expressions `[1, 2, 3]`, default lambda parameters, `alias any type` |
| C# 13 (.NET 9) | `params` collections (`params Span<T>`), new `lock` type (`System.Threading.Lock`), `\e` escape, partial properties |
| C# 14 (.NET 10 LTS, Nov 2025) | extension members (extension properties/static extensions), `field` keyword in properties, null-conditional assignment (`a?.B = x`), first-class `Span` conversions |

`.NET 8` and `.NET 10` are **LTS** (3 years support); odd versions (.NET 9) are **STS** (2 years since .NET 9). Check the current version
before the interview — interviewers like "what's new in the version you use?".
