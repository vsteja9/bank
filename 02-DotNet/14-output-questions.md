# "What Is the Output?" — Tricky C# Programs From the Interviews

These are the actual code-reading questions from the sheets, converted into runnable programs. Try to predict the output
**before** reading the answer, then paste into an online compiler to confirm. (JavaScript output questions are in
[../01-React/01-javascript-fundamentals.md](../01-React/01-javascript-fundamentals.md).)

---

## 1. Deferred execution with a side effect in `Select`

**Difficulty:** Medium · **Asked:** 3 times in the question bank

```csharp
var numbers = new List<int> { 1, 2, 3 };
var numbersCount = 0;
IEnumerable<int> transformed = numbers.Select(n =>
{
    numbersCount++;
    return n * 10;
});
Console.WriteLine($"There are {numbersCount} numbers in a list");
foreach (var n in transformed)
    Console.WriteLine(n);
```
**Output:**
```
There are 0 numbers in a list
10
20
30
```
**Why:** `Select` is **deferred**; the lambda hasn't run when the message is printed. It runs during the `foreach`. (After the loop
`numbersCount` is 3; enumerate again and it becomes 6.)

---

## 2. `override` vs `new` (method hiding)

**Difficulty:** Medium · **Asked:** 2 times in the question bank

```csharp
Animal dog = new Dog();
dog.Say();
Animal cat = new Cat();
cat.Say();
Cat realCat = new Cat();
realCat.Say();

abstract class Animal { public virtual void Say() => Console.WriteLine("..."); }
sealed class Dog : Animal { public override void Say() => Console.WriteLine("Woof!"); }
sealed class Cat : Animal { public new void Say() => Console.WriteLine("Meow!"); }
```
**Output:**
```
Woof!
...
Meow!
```
**Why:** `override` → the runtime type decides (Dog). `new` hides the base method → the **declared type** decides: through an `Animal`
reference you get `Animal.Say` ("..."); through a `Cat` reference you get "Meow!". (In one company's version the second call used
`Cat cat = new Cat()` → "Meow!".)

---

## 3. Struct passed by value vs class passed by reference

**Difficulty:** Medium · **Asked:** 3 times in the question bank

```csharp
var valueTypes = new List<ValueType>();
var referenceTypes = new List<ReferenceType>();
for (int i = 0; i < 3; i++)                  // the original used 10 iterations
{
    var valueType = new ValueType();
    valueType.Inc(valueType);
    valueTypes.Add(valueType);

    var referenceType = new ReferenceType();
    referenceType.Inc(referenceType);
    referenceTypes.Add(referenceType);
}
foreach (var item in valueTypes) Console.WriteLine(item.Index);
foreach (var item in referenceTypes) Console.WriteLine(item.Index);

public struct ValueType
{
    private int _index;
    public int Index => _index;
    public int Inc(ValueType type) => type._index++;   // increments the COPY passed in
}
public class ReferenceType
{
    private int _index;
    public int Index => _index;
    public int Inc(ReferenceType type) => type._index++; // increments the same object
}
```
**Output:** `0 0 0` then `1 1 1` (with 10 iterations: ten `0`s then ten `1`s).
**Why:** a struct argument is a **copy**, so the original `valueType` is never changed. The class argument is a copy of the **reference** —
same object, so `_index` becomes 1. (Also: `List<struct>` stores copies; `valueTypes[0]` is yet another copy.)

---

## 4. Unawaited async method

**Difficulty:** Hard · **Asked:** 1 time in the question bank

```csharp
SaySomething();                 // not awaited (compiler warning CS4014)
Console.WriteLine(result);
Console.WriteLine(result == null ? "(null - printed an empty line above)" : "");

static async Task<string> SaySomething()
{
    await Task.Delay(5);
    result = "Hello World";
    return "Something";
}

partial class Program { static string? result; }
```
**Output:** an empty line (result is still `null`). **Why:** `SaySomething` runs synchronously until `await Task.Delay(5)`, then returns
an incomplete task; `Main` continues and prints `result` before the continuation sets it. Fix: `await SaySomething();` → prints `Hello World`.
(Mentioning that the program may exit before the continuation runs at all is a bonus point.)

---

## 5. `ArrayList` of different types — compile error

**Difficulty:** Easy · **Asked:** 2 times in the question bank

```csharp
// no-run - asked: "what will be the error at the Console.WriteLine line?"
Drink drink = new Drink();
Dish dish = new Dish();
ArrayList al = new ArrayList() { drink, dish };
foreach (var item in al)
{
    Console.WriteLine(item.Name);   // CS1061: 'object' does not contain a definition for 'Name'
}
public class Drink { public string Name; public int Count; }
public class Dish { public string Name; public int Count; }
```
**Answer:** a **compile-time** error — `ArrayList` items are `object`, and `var item` is `object`, which has no `Name`.
**Refactor** (the "GenericRefactoring" version of the question): give both a common base class or interface and use a generic list:

```csharp
var items = new List<BaseItem> { new Dish { Name = "Pasta" }, new Drink { Name = "Tea" } };
foreach (var item in items) Console.WriteLine(item.Name);    // Pasta, Tea

public abstract class BaseItem { public string Name { get; set; } = ""; }
public class Dish : BaseItem { public int Weight { get; set; } }
public class Drink : BaseItem { public int Volume { get; set; } }
```
That version of the question also had a bug: `Dish` and `Drink` **re-declared** `public string Name;` which **hides** `BaseClass.Name` (warning
CS0108), so `item.Name` through a `BaseClass` reference would print the base field (null) — and `List<BaseClass> = new ...` was missing the variable name.

---

## 6. Reflection with `internal` properties

**Difficulty:** Medium · **Asked:** 1 time in the question bank

```csharp
using System.Reflection;

var items = new List<Item> { new() { Name = "First Name", Description = "First Description" } };
foreach (var item in items)
    foreach (var property in item.GetType().GetProperties(BindingFlags.Public))   // BindingFlags.Public alone
    {
        var original = property.GetValue(item);
        property.SetValue(item, $"{original} updated");
    }
foreach (var item in items) Console.WriteLine($"{item.Name} {item.Description}");

public class Item
{
    internal string Name { get; set; } = "";
    internal string Description { get; set; } = "";
}
```
**Output:** `First Name First Description` (unchanged).
**Why two reasons:** `GetProperties(BindingFlags.Public)` without `BindingFlags.Instance` returns **nothing**, and even with it the properties are
`internal` (non-public). To update them you'd need `BindingFlags.Instance | BindingFlags.NonPublic`.

---

## 7. Exception order

**Difficulty:** Easy · **Asked:** 4 times in the question bank

```csharp
try
{
    var x = 0;
    var y = 5;
    Console.Write(y / x);
}
catch (DivideByZeroException)
{
    Console.WriteLine("Something Bad Happened 1");
}
catch (Exception)
{
    Console.WriteLine("Something Bad Happened 2");
}
```
**Output:** `Something Bad Happened 1`. **Why:** integer division by zero throws `DivideByZeroException`; the first matching catch wins.
(Putting `catch (Exception)` first is a **compile error** CS0160. With `double` variables there'd be no exception — the result is `∞`.)

---

## 8. Static constructor, static field, default access

**Difficulty:** Easy · **Asked:** 3 times in the question bank

```csharp
MyFirstClass m = new MyFirstClass();
m.NameFunction();

class MyFirstClass                     // no modifier on a top-level class = internal
{
    public void NameFunction()
    {
        MySecondClass.strFirstName = "Harry";
        Console.WriteLine("Name: " + MySecondClass.strFirstName);
    }
}
public static class MySecondClass
{
    public static string strFirstName = "Roy";
}
```
**Output:** `Name: Harry`. The original question wrote `MySecondClass sc = new MySecondClass(); sc.strFirstName = ...` — that is a
**compile error**: you cannot instantiate a static class or access a static member through an instance. Default access: top-level class =
`internal`, members = `private`.

---

## 9. Ternary with `string` and `DateTime` statics

**Difficulty:** Easy · **Asked:** 1 time in the question bank

```csharp
Console.WriteLine(Location == null ? "Location is null" : Location);
Console.WriteLine(date == DateTime.MinValue ? "date is default (01/01/0001)" : date.ToString());

partial class Program
{
    static string? Location;
    static DateTime date;
}
```
**Output:** `Location is null` / `date is default (01/01/0001)`. **Why:** static fields get default values: `null` for reference types,
`DateTime.MinValue` for the `DateTime` struct. The interview version `date == null ? date is null : date` doesn't compile — `date is null`
isn't valid for a non-nullable struct in that position, and the two ternary branches must have compatible types. **"Is DateTime a class?"** No — a `struct`.

---

## 10. Infinite recursion

**Difficulty:** Easy · **Asked:** 1 time in the question bank

```csharp
// no-run
void DoSomething() { DoSomething(); }
DoSomething();
```
**Output:** the process crashes with **`Stack overflow`** (`StackOverflowException`) — each call pushes a stack frame and there's no base case.
It **cannot be caught** with try/catch in .NET. (The C version is the same: segmentation fault/stack overflow.)

---

## 11. `yield` and materialisation

**Difficulty:** Medium · **Asked:** 1 time in the question bank

```csharp
var lazy = GetNumbers();                // nothing printed
Console.WriteLine("before");
var array = GetNumbers().ToArray();     // runs everything now
Console.WriteLine($"array length {array.Length}");
Console.WriteLine($"first lazy = {lazy.First()}");   // runs only until the first yield

static IEnumerable<int> GetNumbers()
{
    Console.WriteLine("start");
    yield return 1;
    Console.WriteLine("middle");
    yield return 2;
    Console.WriteLine("end");
}
```
**Output:**
```
before
start
middle
end
array length 2
start
first lazy = 1
```

---

## 12. Closures in loops

**Difficulty:** Hard · **Asked:** 0 times in the question bank

```csharp
var actions = new List<Action>();
for (int i = 0; i < 3; i++) actions.Add(() => Console.Write(i + " "));
actions.ForEach(a => a());              // 3 3 3   - all lambdas capture the SAME variable i (value 3 after the loop)
Console.WriteLine();

var fixedActions = new List<Action>();
for (int i = 0; i < 3; i++) { int copy = i; fixedActions.Add(() => Console.Write(copy + " ")); }
fixedActions.ForEach(a => a());         // 0 1 2
Console.WriteLine();

var foreachActions = new List<Action>();
foreach (var n in new[] { 0, 1, 2 }) foreachActions.Add(() => Console.Write(n + " "));
foreachActions.ForEach(a => a());       // 0 1 2   - since C# 5 each foreach iteration has its own variable
```

---

## 13. String immutability and `==` vs `Equals` vs `ReferenceEquals`

**Difficulty:** Easy · **Asked:** 0 times in the question bank

```csharp
string a = "hello";
string b = a;
a += " world";
Console.WriteLine(b);                                   // hello
object o1 = new string("x".ToCharArray());
object o2 = new string("x".ToCharArray());
Console.WriteLine(o1 == o2);                            // False  (object == is reference equality)
Console.WriteLine(o1.Equals(o2));                       // True   (string.Equals overrides -> content)
Console.WriteLine((string)o1 == (string)o2);            // True   (string == operator compares content)
```

---

## 14. Constructor + static constructor + inheritance order

**Difficulty:** Medium · **Asked:** 2 times in the question bank

```csharp
new Child();

class Parent
{
    static Parent() => Console.WriteLine("1. Parent static ctor");
    public Parent() => Console.WriteLine("3. Parent instance ctor");
}
class Child : Parent
{
    static Child() => Console.WriteLine("0. Child static ctor");
    public Child() => Console.WriteLine("4. Child instance ctor");
}
```
**Output:** `0. Child static ctor`, `1. Parent static ctor`, `3. Parent instance ctor`, `4. Child instance ctor`.
**Why:** creating a `Child` triggers its static constructor first; the base type's static constructor runs when the base type is first
touched (by `Parent()` being called); instance constructors run base → derived.

---

## 15. `async` exceptions and `Task.WhenAll`

**Difficulty:** Hard · **Asked:** 1 time in the question bank

```csharp
try
{
    await Task.WhenAll(Fail("A"), Fail("B"));
}
catch (Exception ex)
{
    Console.WriteLine(ex.Message);    // A  - await surfaces only the first exception
}

try { Task.WaitAll(Fail("A"), Fail("B")); }
catch (AggregateException ex) { Console.WriteLine(ex.InnerExceptions.Count); }   // 2

static async Task Fail(string m) { await Task.Yield(); throw new InvalidOperationException(m); }
```

---

## 16. Boxing and value copy surprise

**Difficulty:** Medium · **Asked:** 1 time in the question bank

```csharp
var p = new Point { X = 1 };
object boxed = p;               // copy into a box
p.X = 2;
Console.WriteLine(((Point)boxed).X);    // 1

var list = new List<Point> { new Point { X = 1 } };
// list[0].X = 5;              // compile error CS1612: cannot modify the return value because it is not a variable (it's a copy)
var tmp = list[0]; tmp.X = 5; list[0] = tmp;
Console.WriteLine(list[0].X);           // 5

struct Point { public int X; }
```
