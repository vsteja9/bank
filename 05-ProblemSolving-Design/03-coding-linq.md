# Coding Questions — LINQ

LINQ coding rounds (dotnetfiddle / "static DB" rounds) almost always use an **Employee / Department** model.
The first block below defines the sample data; **every later snippet starts with the same data block**, so each one runs on its own.

Key ideas to say out loud:
- **Method syntax** (`Where/Select`) and **query syntax** (`from … where … select`) compile to the same calls.
- LINQ is **deferred**: nothing runs until you enumerate (`foreach`, `ToList`, `Count`, `First`…).
- Always **order before `Skip/Take`** and before picking "first per group", otherwise results are not deterministic.

---

## Sample data (used by every snippet)

```csharp
var departments = new List<Department> { new(1, "IT"), new(2, "HR"), new(3, "Finance"), new(4, "Legal") };
var employees = new List<Employee>
{
    new(1, "John",  "Smith", 10000m, 1, new DateTime(2019, 3, 1),  null),
    new(2, "Mark",  "Lee",    7500m, 1, new DateTime(2024, 5, 10), 1),
    new(3, "Alice", "Brown",  9000m, 2, new DateTime(2024, 1, 15), 1),
    new(4, "Bob",   "White",  4000m, 2, new DateTime(2021, 7, 1),  3),
    new(5, "Carol", "Green", 12000m, 3, new DateTime(2025, 9, 20), 1),
    new(6, "Dave",  "Black",  9000m, 1, new DateTime(2025, 11, 1), 2),
};
Console.WriteLine($"{employees.Count} employees, {departments.Count} departments");   // 6 employees, 4 departments

record Department(int Id, string Name);
record Employee(int Id, string FirstName, string LastName, decimal Salary, int DepartmentId, DateTime HireDate, int? ManagerId);
```

---

## 1. Top 3 highest-paid / N-th highest salary

**Difficulty:** Easy · **Asked:** 13 times in the question bank

*Asked as: "top 3 highest-paid employees using LINQ", "2nd highest salary LINQ", "3rd highest", "5th highest".*

```csharp
var employees = new List<Employee>
{
    new(1, "John", 10000m, 1), new(2, "Mark", 7500m, 1), new(3, "Alice", 9000m, 2),
    new(4, "Bob", 4000m, 2), new(5, "Carol", 12000m, 3), new(6, "Dave", 9000m, 1),
};

var top3 = employees.OrderByDescending(e => e.Salary).Take(3).Select(e => e.Name);
Console.WriteLine(string.Join(", ", top3));                       // Carol, John, Alice

decimal? NthHighest(int n) => employees.Select(e => e.Salary)
                                       .Distinct()                 // 9000 twice must count once
                                       .OrderByDescending(s => s)
                                       .Skip(n - 1)
                                       .Cast<decimal?>()           // so "no such salary" gives null, not 0
                                       .FirstOrDefault();
Console.WriteLine(NthHighest(2));                                  // 10000
Console.WriteLine(NthHighest(3));                                  // 9000
Console.WriteLine(NthHighest(10) is null);                         // True

// everyone who earns the 2nd highest salary
var second = NthHighest(2);
Console.WriteLine(string.Join(", ", employees.Where(e => e.Salary == second).Select(e => e.Name)));  // John

record Employee(int Id, string Name, decimal Salary, int DepartmentId);
```

---

## 2. Employee count, average, max, total per department (GroupBy + Join)

**Difficulty:** Medium · **Asked:** 18 times in the question bank

*Asked as: "Department name and its employee count", "Avg salary of HR department", "max salary from each department",
"total salary from each department", "group by department id and bring department id and total salary".*

```csharp
var departments = new List<Department> { new(1, "IT"), new(2, "HR"), new(3, "Finance"), new(4, "Legal") };
var employees = new List<Employee>
{
    new(1, "John", 10000m, 1), new(2, "Mark", 7500m, 1), new(3, "Alice", 9000m, 2),
    new(4, "Bob", 4000m, 2), new(5, "Carol", 12000m, 3), new(6, "Dave", 9000m, 1),
};

// Count per department INCLUDING empty ones -> GroupJoin (a LEFT JOIN)
var counts = departments.GroupJoin(employees, d => d.Id, e => e.DepartmentId,
                                   (d, emps) => new { d.Name, Count = emps.Count() });
foreach (var c in counts) Console.WriteLine($"{c.Name}: {c.Count}");   // IT: 3, HR: 2, Finance: 1, Legal: 0

// Average salary of HR (query syntax)
var avgHr = (from e in employees
             join d in departments on e.DepartmentId equals d.Id
             where d.Name == "HR"
             select e.Salary).Average();
Console.WriteLine($"HR average = {avgHr}");                           // HR average = 6500

// Max, total and average per department (method syntax)
var stats = employees.GroupBy(e => e.DepartmentId)
                     .Select(g => new
                     {
                         DepartmentId = g.Key,
                         Max = g.Max(e => e.Salary),
                         Total = g.Sum(e => e.Salary),
                         Avg = Math.Round(g.Average(e => e.Salary), 2)
                     });
foreach (var s in stats) Console.WriteLine(s);
// { DepartmentId = 1, Max = 10000, Total = 26500, Avg = 8833.33 } ...

record Department(int Id, string Name);
record Employee(int Id, string Name, decimal Salary, int DepartmentId);
```
`Average()` on an empty sequence of `decimal` **throws** `InvalidOperationException`; on `decimal?` it returns `null`.
Use `.Select(e => (decimal?)e.Salary).Average()` when the group may be empty.

---

## 3. Highest earner in each department

**Difficulty:** Medium · **Asked:** 2 times in the question bank

*Asked as: "Highest salary by department for all departments", "employee with max salary per department".*

```csharp
var employees = new List<Employee>
{
    new("John", 10000m, 1), new("Mark", 7500m, 1), new("Alice", 9000m, 2),
    new("Bob", 4000m, 2), new("Carol", 12000m, 3), new("Dave", 9000m, 1),
};

var topPerDept = employees.GroupBy(e => e.DepartmentId)
                          .Select(g => g.OrderByDescending(e => e.Salary).First());   // one per dept
foreach (var e in topPerDept) Console.WriteLine($"{e.DepartmentId}: {e.Name}");   // 1: John, 2: Alice, 3: Carol

// .NET 6+: MaxBy does the same without sorting the group (O(n) per group instead of O(n log n))
foreach (var g in employees.GroupBy(e => e.DepartmentId))
    Console.WriteLine($"{g.Key}: {g.MaxBy(e => e.Salary)!.Name}");

record Employee(string Name, decimal Salary, int DepartmentId);
```
If ties must all be returned: `g.Where(e => e.Salary == g.Max(x => x.Salary))`.

---

## 4. LEFT JOIN and self join (employee → manager)

**Difficulty:** Medium · **Asked:** 14 times in the question bank

*Asked as: "write left join using LINQ", "Linq left join && null handling", "Employee and Department tables in EF Core left join",
"ID, Name, ManagerName (N/A if null), DepartmentName, Salary".*

```csharp
var departments = new List<Department> { new(1, "IT"), new(2, "HR") };
var employees = new List<Employee>
{
    new(1, "John", 1, null), new(2, "Mark", 1, 1), new(3, "Alice", 2, 1), new(4, "Zed", 99, 3),  // dept 99 doesn't exist
};

// LEFT JOIN: join ... into + DefaultIfEmpty()
var withDept = from e in employees
               join d in departments on e.DepartmentId equals d.Id into dg
               from d in dg.DefaultIfEmpty()               // d is null when there is no match
               select new { e.Name, Department = d?.Name ?? "N/A" };
foreach (var x in withDept) Console.WriteLine($"{x.Name} - {x.Department}");   // ... Zed - N/A

// SELF JOIN: employee with manager name, "N/A" for the top manager
var withManager = from e in employees
                  join m in employees on e.ManagerId equals (int?)m.Id into mg
                  from m in mg.DefaultIfEmpty()
                  select new { e.Name, Manager = m?.Name ?? "N/A" };
foreach (var x in withManager) Console.WriteLine($"{x.Name} reports to {x.Manager}");   // John reports to N/A ...

// Method syntax LEFT JOIN (same thing)
var methodSyntax = employees.GroupJoin(departments, e => e.DepartmentId, d => d.Id, (e, ds) => new { e, ds })
                            .SelectMany(x => x.ds.DefaultIfEmpty(), (x, d) => $"{x.e.Name}:{d?.Name ?? "N/A"}");
Console.WriteLine(string.Join(", ", methodSyntax));   // John:IT, Mark:IT, Alice:HR, Zed:N/A

record Department(int Id, string Name);
record Employee(int Id, string Name, int DepartmentId, int? ManagerId);
```
.NET 10 adds a built-in `LeftJoin` operator; on older versions use the pattern above (what interviewers expect).

---

## 5. Ordering tricks

**Difficulty:** Easy · **Asked:** 5 times in the question bank

*Asked as: "Employee with name John always at the top then order by Name", "first order by Age, followed by salary",
"sort list and print comma separated".*

```csharp
var people = new List<Person> { new("Mark", 30, 5000), new("John", 40, 9000), new("Alice", 30, 7000), new("Bob", 25, 7000) };

var johnFirst = people.OrderBy(p => p.Name == "John" ? 0 : 1).ThenBy(p => p.Name).Select(p => p.Name);
Console.WriteLine(string.Join(",", johnFirst));                      // John,Alice,Bob,Mark

var byAgeThenSalary = people.OrderBy(p => p.Age).ThenByDescending(p => p.Salary).Select(p => p.Name);
Console.WriteLine(string.Join(",", byAgeThenSalary));                // Bob,Alice,Mark,John

record Person(string Name, int Age, decimal Salary);
```
Calling `OrderBy` twice **replaces** the first sort — use `ThenBy` for the secondary key (a common bug they look for).

---

## 6. Date filters

**Difficulty:** Easy · **Asked:** 3 times in the question bank

*Asked as: "first name having hiredDate in 2024", "employees who joined in the last 1 year", "last 3 months".*

```csharp
var employees = new List<Employee>
{
    new("John", new DateTime(2019, 3, 1)), new("Mark", new DateTime(2024, 5, 10)),
    new("Alice", new DateTime(2024, 1, 15)), new("Carol", new DateTime(2025, 9, 20)), new("Dave", new DateTime(2025, 11, 1)),
};
var today = new DateTime(2025, 12, 1);   // in real code DateTime.Today, or inject TimeProvider for testability

Console.WriteLine(string.Join(",", employees.Where(e => e.HireDate.Year == 2024).Select(e => e.Name)));          // Mark,Alice
Console.WriteLine(string.Join(",", employees.Where(e => e.HireDate > today.AddYears(-1)).Select(e => e.Name)));  // Carol,Dave
Console.WriteLine(string.Join(",", employees.Where(e => e.HireDate > today.AddMonths(-3)).Select(e => e.Name))); // Carol,Dave

record Employee(string Name, DateTime HireDate);
```
For EF Core prefer a range (`HireDate >= start && HireDate < end`) over `.Year == 2024` so SQL can use an index.

---

## 7. Optional filters + paging (the "filter endpoint" question)

**Difficulty:** Medium · **Asked:** 6 times in the question bank

*Asked as: "Write an endpoint that filters employees based on firstName, lastName, Salary and departmentName. All criteria optional.",
"Write a LINQ query to implement paging", "create GET /orders with filtering, sorting, paging".*

```csharp
var data = new List<Employee>
{
    new(1, "John", "Smith", 10000m, "IT"), new(2, "Mark", "Lee", 7500m, "IT"),
    new(3, "Alice", "Brown", 9000m, "HR"), new(4, "Bob", "White", 4000m, "HR"),
}.AsQueryable();   // IQueryable: with EF Core the whole chain becomes ONE SQL statement

var page = Search(data, new EmployeeFilter(DepartmentName: "IT"), pageNumber: 1, pageSize: 10);
Console.WriteLine($"{page.Total} found: {string.Join(",", page.Items.Select(e => e.FirstName))}");  // 2 found: John,Mark

PagedResult<Employee> Search(IQueryable<Employee> q, EmployeeFilter f, int pageNumber, int pageSize)
{
    if (!string.IsNullOrWhiteSpace(f.FirstName)) q = q.Where(e => e.FirstName.StartsWith(f.FirstName));
    if (!string.IsNullOrWhiteSpace(f.LastName)) q = q.Where(e => e.LastName.StartsWith(f.LastName));
    if (f.MinSalary is not null) q = q.Where(e => e.Salary >= f.MinSalary);
    if (!string.IsNullOrWhiteSpace(f.DepartmentName)) q = q.Where(e => e.DepartmentName == f.DepartmentName);

    int total = q.Count();
    var items = q.OrderBy(e => e.Id)                      // stable order BEFORE Skip/Take
                 .Skip((pageNumber - 1) * pageSize)
                 .Take(pageSize)
                 .ToList();
    return new PagedResult<Employee>(items, total, pageNumber, pageSize);
}

record EmployeeFilter(string? FirstName = null, string? LastName = null, decimal? MinSalary = null, string? DepartmentName = null);
record PagedResult<T>(List<T> Items, int Total, int PageNumber, int PageSize);
record Employee(int Id, string FirstName, string LastName, decimal Salary, string DepartmentName);
```
In ASP.NET Core: `app.MapGet("/employees", ([AsParameters] EmployeeFilter f, int page = 1, int size = 20) => ...)` or a controller
action with `[FromQuery] EmployeeFilter f`. Cap `pageSize` (e.g. max 100). For very deep pages use **keyset pagination**
(`WHERE Id > @lastId ORDER BY Id`) instead of `Skip`, because `OFFSET` gets slower as it grows.

---

## 8. Students: 2nd highest percentage, topper per class, average ≥ 75, group without GroupBy

**Difficulty:** Medium · **Asked:** 9 times in the question bank

*Asked as: "students having second highest percentage", "highest percentage in each class", "topper in each section",
"names and avg marks of students whose avg ≥ 75", "GetGroupedStudentsByMarks without using GroupBy",
"students whose course is English".*

```csharp
var students = new List<Student>
{
    new("A", "10A", "English", 91), new("B", "10A", "Maths", 78),
    new("C", "10B", "English", 91), new("D", "10B", "English", 55), new("E", "10B", "Maths", 30),
};

var secondPct = students.Select(s => s.Percentage).Distinct().OrderByDescending(p => p).Skip(1).First();
Console.WriteLine(string.Join(",", students.Where(s => s.Percentage == secondPct).Select(s => s.Name)));   // B

foreach (var g in students.GroupBy(s => s.Class))
{
    double max = g.Max(s => s.Percentage);
    Console.WriteLine($"{g.Key}: {string.Join(",", g.Where(s => s.Percentage == max).Select(s => s.Name))}"); // 10A: A / 10B: C
}

Console.WriteLine(string.Join(",", students.Where(s => s.Course == "English").Select(s => s.Name)));      // A,C,D

// marks per subject -> average per student, keep >= 75
var marks = new[] { ("A", 80.0), ("A", 70.0), ("B", 60.0), ("B", 95.0), ("C", 74.0) };
var good = marks.GroupBy(m => m.Item1)
                .Select(g => new { Name = g.Key, Avg = g.Average(m => m.Item2) })
                .Where(x => x.Avg >= 75);
Console.WriteLine(string.Join(", ", good.Select(x => $"{x.Name}={x.Avg}")));   // A=75, B=77.5

// group WITHOUT GroupBy -> a Dictionary<string, List<string>>
var bands = new Dictionary<string, List<string>>();
foreach (var s in students)
{
    string band = s.Percentage switch { >= 75 => "Distinction", >= 60 => "First", >= 35 => "Pass", _ => "Fail" };
    if (!bands.TryGetValue(band, out var list)) bands[band] = list = new List<string>();
    list.Add(s.Name);
}
foreach (var kv in bands) Console.WriteLine($"{kv.Key}: {string.Join(",", kv.Value)}");
// Distinction: A,B,C   Pass: D   Fail: E

record Student(string Name, string Class, string Course, double Percentage);
```

---

## 9. Orders: top customers, most recent order, average order value

**Difficulty:** Hard · **Asked:** 1 time in the question bank

*Asked as (SNP): "Given Order/OrderItem classes: top 3 customers by total spending; for each top customer their most recent
order ID and total; average order value for orders in the last 30 days." Also "return total amount of the items in an order",
"group products by category and calculate average price".*

```csharp
var now = new DateTime(2026, 1, 31);
var orders = new List<Order>
{
    new(1, 10, now.AddDays(-40), new() { new(1, 2, 50m) }),   // 100
    new(2, 10, now.AddDays(-5),  new() { new(2, 1, 30m) }),   // 30
    new(3, 20, now.AddDays(-2),  new() { new(1, 5, 50m) }),   // 250
    new(4, 30, now.AddDays(-1),  new() { new(3, 1, 20m) }),   // 20
    new(5, 40, now.AddDays(-60), new() { new(3, 1, 5m) }),    // 5
};

var topCustomers = orders.GroupBy(o => o.CustomerId)
                         .Select(g => new { CustomerId = g.Key, TotalSpent = g.Sum(o => o.Total) })
                         .OrderByDescending(x => x.TotalSpent)
                         .Take(3)
                         .ToList();
topCustomers.ForEach(c => Console.WriteLine(c));   // 20/250, 10/130, 30/20

foreach (var c in topCustomers)
{
    var latest = orders.Where(o => o.CustomerId == c.CustomerId).OrderByDescending(o => o.OrderDate).First();
    Console.WriteLine($"Customer {c.CustomerId}: latest order {latest.OrderId}, total {latest.Total}");
}

var avgLast30 = orders.Where(o => o.OrderDate >= now.AddDays(-30)).Average(o => o.Total);
Console.WriteLine($"Average order value (30 days) = {avgLast30}");   // (30 + 250 + 20) / 3 = 100

var products = new[] { new Product("Pen", "Office", 10m), new Product("Desk", "Furniture", 200m), new Product("Clip", "Office", 2m) };
foreach (var g in products.GroupBy(p => p.Category))
    Console.WriteLine($"{g.Key}: {g.Average(p => p.Price)}");       // Office: 6, Furniture: 200

record OrderItem(int ProductId, int Quantity, decimal UnitPrice);
record Order(int OrderId, int CustomerId, DateTime OrderDate, List<OrderItem> Items)
{
    public decimal Total => Items.Sum(i => i.Quantity * i.UnitPrice);
}
record Product(string Name, string Category, decimal Price);
```

---

## 10. The "LinqWarmup" question — persons with exactly 3 apples and 2 relatives

**Difficulty:** Medium · **Asked:** 5 times in the question bank

```csharp
var alice = new Person("Alice"); var bob = new Person("Bob"); var carol = new Person("Carol"); var dave = new Person("Dave");
alice.Apples.AddRange(new[] { new Apple(), new Apple(), new Apple() });
bob.Apples.AddRange(new[] { new Apple(), new Apple() });
carol.Apples.AddRange(new[] { new Apple(), new Apple(), new Apple() });
dave.Apples.AddRange(new[] { new Apple(), new Apple(), new Apple(), new Apple() });
alice.Relatives.AddRange(new[] { bob, carol });
bob.Relatives.Add(alice);
carol.Relatives.AddRange(new[] { alice, dave });
dave.Relatives.AddRange(new[] { alice, bob, carol });
var people = new List<Person> { alice, bob, carol, dave };

Console.WriteLine("Persons with exactly 3 apples and exactly 2 relatives:");
foreach (var p in people.Where(p => p.Apples.Count == 3 && p.Relatives.Count == 2))
    Console.WriteLine(p.Name);                                         // Alice, Carol

// Select vs SelectMany: Select gives a list of lists, SelectMany flattens
var nested = people.Select(p => p.Relatives);                         // IEnumerable<List<Person>>
var flat = people.SelectMany(p => p.Relatives).Select(r => r.Name).Distinct();
Console.WriteLine(string.Join(",", flat));                            // Bob,Carol,Alice,Dave

class Person
{
    public Person(string name) => Name = name;
    public string Name { get; }
    public List<Apple> Apples { get; } = new();
    public List<Person> Relatives { get; } = new();
}
class Apple { public string Color { get; set; } = "Red"; }
```
Note: one candidate's answer used `Relatives.Count > 2` — wrong; "exactly 2" is `== 2`. Read the question carefully.

---

## 11. Small LINQ questions

**Difficulty:** Easy · **Asked:** 13 times in the question bank

```csharp
var numbers = Enumerable.Range(0, 100).ToList();
Console.WriteLine(numbers.Where(n => n % 2 == 0).Count());                       // 50 even numbers
Console.WriteLine(numbers.ElementAt(4));                                          // 4  -> "get the 5th element"
Console.WriteLine(numbers.Skip(2).First());                                       // 2  -> "third item"
Console.WriteLine(string.Join(",", numbers.Take(3)));                             // 0,1,2 -> "first 3 numbers"

var colors = new List<string> { "red", "green", "blue", "black", "white", "pink" };
Console.WriteLine(string.Join(",", colors.Take(5)));                              // top 5 elements

var rnd = new Random();
var fifty = Enumerable.Range(0, 50).Select(_ => rnd.Next(100, 10001)).ToList();  // 50 randoms in [100, 10000]
Console.WriteLine(fifty.Count);                                                   // 50

var ids = new[] { new { Id = 7, Name = "Pen" }, new { Id = 9, Name = "Ink" } }.Select(p => p.Id).ToArray(); // "only product Id array"
Console.WriteLine(string.Join(",", ids));                                         // 7,9

var adults = new[] { ("Ann", 17), ("Ben", 30) }.Where(c => c.Item2 > 18);         // customers older than 18
Console.WriteLine(string.Join(",", adults.Select(a => a.Item1)));                 // Ben

// SkipWhile vs Skip
var data = new[] { 1, 2, 5, 1, 7 };
Console.WriteLine(string.Join(",", data.Skip(2)));                                // 5,1,7  (skip by count)
Console.WriteLine(string.Join(",", data.SkipWhile(x => x < 3)));                  // 5,1,7  (skip WHILE true, then take everything)
Console.WriteLine(string.Join(",", data.Where(x => x >= 3)));                     // 5,7    (filters every element)

// File extension counts: "file1.txt", "file2.jpg" ...
var files = new[] { "file1.txt", "file2.jpg", "notes.TXT" };
foreach (var g in files.GroupBy(f => Path.GetExtension(f).TrimStart('.').ToLower()))
    Console.WriteLine($"\"{g.Key}\" - \"{g.Count()} occurrences\"");              // "txt" - "2 occurrences"

// Unique words with LINQ
Console.WriteLine(string.Join(" ", "is var are is var".Split(' ').Distinct()));   // is var are

// Opposite of if (arr.Any(x => x > 0))
int[] arr = { -1, -2 };
Console.WriteLine(!arr.Any(x => x > 0) == arr.All(x => x <= 0));                 // True: !Any(p) == All(!p)

// Aggregate
Console.WriteLine(new[] { 1, 2, 3, 4 }.Aggregate((acc, x) => acc * x));          // 24
```
