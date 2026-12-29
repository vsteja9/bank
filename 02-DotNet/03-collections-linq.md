# Collections and LINQ Concepts

LINQ *coding* problems are in [../05-ProblemSolving-Design/03-coding-linq.md](../05-ProblemSolving-Design/03-coding-linq.md).
This file covers the theory questions.

---

## 1. Collection types and when to use them

**Difficulty:** Medium · **Asked:** 64 times in the question bank

| Collection | Ordered | Duplicates | Lookup | Notes / when |
|---|---|---|---|---|
| `T[]` array | Yes | Yes | Index O(1) | Fixed size, fastest, contiguous memory |
| `List<T>` | Yes | Yes | Index O(1), `Contains` O(n) | Default choice; dynamic array that doubles capacity |
| `LinkedList<T>` | Yes | Yes | O(n) | O(1) insert/remove at a known node; rarely needed |
| `Dictionary<K,V>` | No guarantee | Unique keys | O(1) avg by key | Key→value lookups |
| `SortedDictionary<K,V>` | By key | Unique keys | O(log n) | Red-black tree; sorted iteration |
| `HashSet<T>` | No | **No** | O(1) avg | Uniqueness, set operations |
| `SortedSet<T>` | Sorted | No | O(log n) | |
| `Queue<T>` / `Stack<T>` | FIFO / LIFO | Yes | Ends O(1) | Processing order, undo, DFS/BFS |
| `PriorityQueue<T,P>` | By priority | Yes | Dequeue min O(log n) | Scheduling, top-K, Dijkstra (.NET 6+) |
| `ConcurrentDictionary`, `ConcurrentQueue`, `ConcurrentBag`, `BlockingCollection`, `Channel<T>` | — | — | — | Thread-safe collections |
| `ImmutableList<T>`, `ImmutableDictionary`, `FrozenDictionary` (.NET 8) | — | — | — | Thread-safe by immutability; Frozen = read-optimised after creation |
| `ArrayList`, `Hashtable` | — | — | — | **Legacy non-generic** (store `object`, boxing, casts) — don't use |

**"How will you decide which collection to store a large dataset?"** Access pattern decides: lookups by key → Dictionary; uniqueness →
HashSet; ordered iteration/index → List; FIFO processing → Queue/Channel; huge data → don't load it all — stream/page it.

**Non-generic vs generic collections:** `ArrayList`/`Hashtable` (System.Collections) store `object` → boxing, casts, runtime errors.
`List<T>`/`Dictionary<K,V>` (System.Collections.Generic) are type-safe and faster. Use non-generic only for legacy interop.

**Dictionary vs Hashtable:** Dictionary is generic (type-safe, no boxing), throws `KeyNotFoundException` for missing keys with the
indexer; Hashtable is non-generic, returns `null` for a missing key, and is thread-safe for multiple readers + one writer. Prefer Dictionary
(or ConcurrentDictionary for concurrency). *"Which collection is fastest?"* — for key lookup Dictionary/HashSet (O(1)); for index access array/List.

**How `List<T>` grows** (asked: "how does List work internally"): backed by an array; when `Count == Capacity` it allocates a new array of
**double** the size and copies — so `Add` is amortised O(1). Set `Capacity` up front if you know the size.

**How `Dictionary` works internally:** an array of buckets + an array of entries. `key.GetHashCode()` → bucket index (mod size); collisions
are chained inside the entries array; `Equals` confirms the key. When it fills up it resizes to a larger prime and **rehashes** everything.
Lookups O(1) average, O(n) worst (all keys collide — bad `GetHashCode`). It is **not** implemented with a linked list of nodes like Java's,
but chaining via `next` indices in the entries array.

**HashSet internals**: same hashing as Dictionary but stores only keys.

**ConcurrentDictionary vs Dictionary — why not use ConcurrentDictionary everywhere?** It costs more memory and is slower in single-threaded
code (fine-grained locks, `Count` locks all buckets), and its `GetOrAdd(key, factory)` may run the factory more than once under contention.
Use it only when multiple threads write.

---

## 2. `IEnumerable` vs `ICollection` vs `IList` vs `IQueryable` (asked in nearly every round)

**Difficulty:** Medium · **Asked:** 36 times in the question bank

```
IEnumerable<T>            -> iterate forward only (foreach), LINQ to Objects, deferred
   └ ICollection<T>       -> + Count, Add, Remove, Contains, Clear
        └ IList<T>        -> + index access [i], Insert, RemoveAt, IndexOf
IQueryable<T> : IEnumerable<T> -> + Expression tree + Provider (EF Core translates to SQL)
```
*"Can we access items by index in List, ICollection, IEnumerable?"* — `List`/`IList`: yes; `ICollection`/`IEnumerable`: no indexer
(`ElementAt(i)` works but walks the sequence). *"Issue in passing IEnumerable to a function?"* — it may be enumerated **multiple times**,
re-running the query (DB round trips) each time; materialise once with `ToList()` if you need it several times. *"List vs IList"* — accept
the interface in signatures (`IReadOnlyList<T>` when callers shouldn't modify), return concrete or read-only types.

### IEnumerable vs IQueryable

| | `IEnumerable<T>` | `IQueryable<T>` |
|---|---|---|
| Namespace | `System.Collections.Generic` | `System.Linq` |
| Where the query runs | **In memory** (LINQ to Objects) | **At the data source** — the provider translates the expression tree to SQL |
| Lambdas are | Compiled delegates `Func<T,bool>` | Expression trees `Expression<Func<T,bool>>` |
| Filtering a DB table | Loads rows then filters in C# | `WHERE` in SQL, only matching rows return |
| Use | In-memory collections, after data is loaded | Building queries against EF Core / remote sources |

```csharp
// no-run (EF Core)
IQueryable<Order> q = db.Orders.Where(o => o.Total > 100);        // nothing executed yet
var top = q.OrderByDescending(o => o.Total).Take(10).ToList();     // ONE SQL: SELECT TOP(10) ... WHERE Total > 100 ORDER BY ...

IEnumerable<Order> e = db.Orders;                                  // treated as IEnumerable
var bad = e.Where(o => o.Total > 100).ToList();                     // SELECT * FROM Orders, then filters in memory!
```
**Convert IQueryable → IEnumerable:** `AsEnumerable()` (rest of the query runs in memory). IEnumerable → IQueryable: `AsQueryable()`.
**IAsyncEnumerable<T>**: async streaming of items (`await foreach`); EF Core `AsAsyncEnumerable()`, streaming API responses. Real example:
stream 1M rows to a CSV export without loading them all.

---

## 3. Deferred vs immediate execution

**Difficulty:** Medium · **Asked:** 10 times in the question bank

- **Deferred**: `Where`, `Select`, `OrderBy`, `Skip`, `Take`, `GroupBy`… build a query; it runs when enumerated, and **re-runs every time**.
- **Immediate**: `ToList`, `ToArray`, `ToDictionary`, `Count`, `Sum`, `First`, `Single`, `Any`, `Max`… execute now.

```csharp
var numbers = new List<int> { 1, 2, 3 };
var query = numbers.Where(n => n > 1);        // deferred
numbers.Add(4);
Console.WriteLine(string.Join(",", query));   // 2,3,4  <- sees the item added AFTER the query was defined

var snapshot = numbers.Where(n => n > 1).ToList();   // immediate
numbers.Add(5);
Console.WriteLine(string.Join(",", snapshot)); // 2,3,4

// Classic trick question: side effects inside Select run only when enumerated
int count = 0;
var transformed = numbers.Select(n => { count++; return n * 2; });
Console.WriteLine(count);                     // 0  - "why is there no increment happening in Select?"
_ = transformed.ToList();
Console.WriteLine(count);                     // 5
_ = transformed.ToList();
Console.WriteLine(count);                     // 10 - enumerated twice, executed twice
```

---

## 4. `First` vs `FirstOrDefault` vs `Single` vs `SingleOrDefault`

**Difficulty:** Easy · **Asked:** 16 times in the question bank

| Method | 0 matches | 1 match | 2+ matches |
|---|---|---|---|
| `First()` | throws `InvalidOperationException` | returns it | returns the first |
| `FirstOrDefault()` | `default` (`null`/0) | returns it | returns the first |
| `Single()` | throws | returns it | **throws** |
| `SingleOrDefault()` | `default` | returns it | **throws** |

*"Why use Single if both return one row?"* — `Single` **asserts uniqueness** (e.g. lookup by a unique email); a duplicate is a data bug you
want to see. Cost: in SQL, `First` → `TOP(1)`, `Single` → `TOP(2)` (it must check for a second row). `Find(id)` in EF Core checks the
change tracker first (no DB hit if already tracked) — see [../03-ORM/01-entity-framework-core.md](../03-ORM/01-entity-framework-core.md).
*"What is the type if the condition is not matched in `FirstOrDefault(e => e.Id == 100)`?"* — the result is `null` (for a class);
the declared type stays `Employee` (`Employee?`). .NET 6+ allows a custom default: `FirstOrDefault(predicate, defaultValue)`.

```csharp
var list = new List<int> { 5, 7, 7 };
Console.WriteLine(list.First(x => x == 7));                  // 7
Console.WriteLine(list.FirstOrDefault(x => x == 9));         // 0
try { list.Single(x => x == 7); } catch (InvalidOperationException e) { Console.WriteLine(e.Message); }  // Sequence contains more than one matching element
try { list.First(x => x == 9); } catch (InvalidOperationException e) { Console.WriteLine(e.Message); }   // Sequence contains no matching element
```

---

## 5. Other LINQ operators they ask about

**Difficulty:** Medium · **Asked:** 21 times in the question bank

- **`Count` property vs `Count()` method**: `List<T>.Count`/array `Length` are O(1) properties. `Count()` is a LINQ extension — O(1) when the
  source implements `ICollection<T>`, otherwise it enumerates everything (and for a DB query issues `SELECT COUNT(*)`). Use `Any()` to check existence, not `Count() > 0`.
- **`Select` vs `SelectMany`**: `Select` maps 1→1 (a list of lists stays nested); `SelectMany` flattens 1→many.
- **Projection functions**: `Select`, `SelectMany` (shape the output, anonymous types/DTOs).
- **Aggregation**: `Count`, `Sum`, `Min`, `Max`, `Average`, `Aggregate`, `MinBy`/`MaxBy` (.NET 6).
- **Set**: `Distinct`, `DistinctBy`, `Union`, `Intersect`, `Except`.
- **Partitioning**: `Skip`, `Take`, `SkipWhile`, `TakeWhile`, `Chunk` (.NET 6).
- **Null handling in LINQ** (asked as "coalesce method in LINQ"): `x.Name ?? "N/A"`, `DefaultIfEmpty()` for outer joins, `OfType<T>()` to drop nulls/other types, `Where(x => x != null)`.
- **Delete/select from a collection with multiple IDs**: `var ids = new HashSet<int>{1,5,9}; list.RemoveAll(x => ids.Contains(x.Id)); var picked = list.Where(x => ids.Contains(x.Id));` (HashSet → O(1) per check; in EF Core `ids.Contains(e.Id)` becomes `WHERE Id IN (...)`).
- **Query syntax vs method syntax / lambda expression vs query expression**: same result; query syntax compiles to method calls. For
  `IQueryable` the lambdas become **expression trees** (data describing the code) so providers can translate them; for `IEnumerable` they're compiled delegates.
- **How LINQ works with different data sources**: the `IQueryable` provider pattern — LINQ to Objects, LINQ to SQL/EF, LINQ to XML, Cosmos, MongoDB providers translate the same operators.
- **Optimising LINQ queries**: filter early, project only needed columns, avoid multiple enumeration, use `Any()` not `Count()>0`, HashSet for
  lookups in loops instead of `List.Contains`, `AsNoTracking` for EF read queries, avoid client-side evaluation, check the generated SQL (`ToQueryString()`).
- **LINQ query with multiple joins is slow — root cause?** Log/inspect the SQL (`ToQueryString`, EF logging, SQL Profiler/Query Store), look
  at the execution plan for scans/missing indexes, check for cartesian explosion (use `AsSplitQuery`), N+1, client evaluation, and over-fetching.

---

## 6. Thread-safe collections and other multithreading collection questions

**Difficulty:** Medium · **Asked:** 5 times in the question bank

- `ConcurrentDictionary`, `ConcurrentQueue`, `ConcurrentStack`, `ConcurrentBag` — lock-free/fine-grained locking.
- `BlockingCollection<T>` — producer/consumer with blocking `Take`; modern alternative: `System.Threading.Channels`.
- `ImmutableList<T>` etc. — every "modification" returns a new collection; safe to share across threads.
- Plain `List<T>`/`Dictionary` are **not** thread-safe for concurrent writes — corrupt state or exceptions.

```csharp
using System.Collections.Concurrent;

var counts = new ConcurrentDictionary<string, int>();
Parallel.ForEach(new[] { "a", "b", "a", "a", "b" }, word => counts.AddOrUpdate(word, 1, (_, c) => c + 1));
Console.WriteLine($"a={counts["a"]} b={counts["b"]}");   // a=3 b=2
```
