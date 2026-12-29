# Entity Framework Core

Runnable snippets need the NuGet package **Microsoft.EntityFrameworkCore.Sqlite** (they use an in-memory SQLite database so no server
is needed). In dotnetfiddle add the package in the NuGet box; locally: `dotnet new console` + `dotnet add package Microsoft.EntityFrameworkCore.Sqlite`.

---

## 1. ORM basics

**Difficulty:** Easy · **Asked:** 36 times in the question bank

**ORM (Object-Relational Mapper)** maps classes ↔ tables and objects ↔ rows, so you query with C# (LINQ) instead of writing SQL and
mapping `DataReader` columns by hand. Types: **full ORMs** (EF Core, NHibernate — change tracking, migrations, relationships, LINQ) and
**micro-ORMs** (Dapper, PetaPoco — you write SQL, they map results fast). *Other ORMs you know?* NHibernate, Dapper, LLBLGen, RepoDB, linq2db.

**EF advantages over ADO.NET:** less boilerplate, LINQ with compile-time checking, change tracking + unit of work (`SaveChanges`),
relationships/navigation properties, migrations, provider-independent (SQL Server, PostgreSQL, SQLite, Cosmos…), protection from SQL injection
by default. **Costs:** some overhead, risk of inefficient generated SQL if used carelessly (N+1, over-fetching), learning curve.

**EF6 vs EF Core:**

| | EF 6 (Entity Framework) | EF Core |
|---|---|---|
| Platform | .NET Framework (EF 6.4 also runs on .NET Core) | .NET (Core) — cross-platform, actively developed |
| Approaches | Code First, Database First (**EDMX** designer), Model First | Code First + reverse-engineering (`Scaffold-DbContext`); **no EDMX/Model First** |
| Performance | Slower | Much faster, batching, compiled models |
| Features | Mature, lazy loading on by default | Shadow/owned types, global query filters, batching, `ExecuteUpdate/ExecuteDelete`, JSON columns, split queries, interceptors, many-to-many without join entity, temporal tables, Cosmos provider |
| Lazy loading | On by default | **Off by default** (opt-in via proxies) |

---

## 2. DbContext vs DbSet, POCOs, configuration

**Difficulty:** Easy · **Asked:** 15 times in the question bank

- **`DbContext`** = a session with the database: connection, **change tracker**, unit of work (`SaveChanges` wraps changes in a transaction),
  model configuration (`OnModelCreating`), query entry point. Short-lived — **scoped per request**. Not thread-safe.
- **`DbSet<T>`** = a table/collection of one entity type inside the context; you query (`db.Orders.Where(...)`) and add/remove through it.
- **POCO** classes = plain classes with no EF base class. Steps to create them from an existing DB: `dotnet ef dbcontext scaffold "<conn>" Microsoft.EntityFrameworkCore.SqlServer -o Models`.
- **`virtual` navigation properties** (asked): needed only for **lazy-loading proxies** (and change-tracking proxies) — the proxy subclasses the entity and overrides them.
- **Primary key — must-have or good-to-have?** **Must-have** for tracked entities (EF identifies rows by key); keyless entities (`HasNoKey()`, views/raw SQL results) are read-only.
- **Configuration**: conventions (`Id`/`<Type>Id` is the key), **data annotations** (`[Key]`, `[Required]`, `[MaxLength]`, `[Column]`, `[ForeignKey]`),
  or **Fluent API** in `OnModelCreating` (most powerful — composite keys, indexes, relationships, precision, unique constraints, seed data).
  *"Code first — where to configure? How to define constraints?"* → Fluent API (`HasIndex(...).IsUnique()`, `HasCheckConstraint`, `IsRequired()`).
- **Where to configure EF Core:** `builder.Services.AddDbContext<AppDbContext>(o => o.UseSqlServer(builder.Configuration.GetConnectionString("Db")));`

```csharp
// no-run
public class AppDbContext : DbContext
{
    public AppDbContext(DbContextOptions<AppDbContext> options) : base(options) { }
    public DbSet<Customer> Customers => Set<Customer>();
    public DbSet<Order> Orders => Set<Order>();

    protected override void OnModelCreating(ModelBuilder b)
    {
        b.Entity<Customer>(e =>
        {
            e.Property(c => c.Email).HasMaxLength(200).IsRequired();
            e.HasIndex(c => c.Email).IsUnique();                       // unique constraint
        });
        b.Entity<Order>(e =>
        {
            e.Property(o => o.Total).HasPrecision(18, 2);
            e.HasOne(o => o.Customer).WithMany(c => c.Orders)          // one-to-many
             .HasForeignKey(o => o.CustomerId).OnDelete(DeleteBehavior.Restrict);
            e.ToTable(t => t.HasCheckConstraint("CK_Order_Total", "[Total] >= 0"));
        });
        b.Entity<OrderLine>().HasKey(l => new { l.OrderId, l.LineNo });  // composite key
    }
}
```

---

## 3. Approaches: Code First vs Database First (vs Model First)

**Difficulty:** Medium · **Asked:** 25 times in the question bank

| | Code First | Database First | Model First (EF6 only) |
|---|---|---|---|
| Source of truth | C# classes | Existing database | Visual designer (EDMX) |
| Schema changes | **Migrations** generated from model changes | Change the DB, then **re-scaffold** | Generate DB from the model |
| Choose when | New projects, devs own the schema, version-controlled schema | Existing/legacy DB, DBA-owned schema, shared DB | Legacy EF6 only |

**Migrations flow (asked: "EF migration process", "how to manage schema changes", "add a new column"):**
1. Change the model (add `public string? Phone { get; set; }`).
2. `dotnet ef migrations add AddCustomerPhone` (PMC: `Add-Migration`) → generates `Up()`/`Down()` C# + updates the model snapshot.
3. Review the migration code (data loss warnings!).
4. Apply: `dotnet ef database update` (dev) — for prod generate an **idempotent SQL script** `dotnet ef migrations script --idempotent` or a
   **migration bundle** `dotnet ef migrations bundle` and run it in the CD pipeline (with DBA review), instead of `Database.Migrate()` at app startup in multi-instance apps.
- **Rollback**: `dotnet ef database update <PreviousMigration>` runs the `Down()` methods; `dotnet ef migrations remove` deletes the last
  *unapplied* migration. In production prefer **roll-forward** (a new corrective migration) and always back up before.
- **Tool to deploy a code-first DB:** EF migrations (bundles/scripts) in Azure DevOps/GitHub Actions; for Database First teams: SSDT/DACPAC, Flyway, DbUp.
- **Adding a NOT NULL column to an existing table with data** (asked): add it with a **default value** (`HasDefaultValue`) or in steps —
  add as nullable → backfill data → alter to NOT NULL. Otherwise the migration fails on existing rows.
- **"Can't modify the Employee table but need another column"** — create an extension table with a 1:1 relationship (`EmployeeDetails(EmployeeId PK/FK, NewColumn)`),
  or use a shadow/owned entity mapped to another table (table splitting/entity splitting in EF Core 7+).

---

## 4. Loading related data: Eager, Lazy, Explicit (asked in almost every company)

**Difficulty:** Medium · **Asked:** 41 times in the question bank

| | Eager loading | Lazy loading | Explicit loading |
|---|---|---|---|
| How | `.Include(c => c.Orders).ThenInclude(o => o.Lines)` | Navigation accessed → EF queries automatically (proxies or `ILazyLoader`) | `db.Entry(c).Collection(x => x.Orders).Load()` |
| Queries | One query (JOIN) or split queries | One extra query **per navigation access** → **N+1** risk | You decide when |
| Default in EF Core | — | **Off** (needs `UseLazyLoadingProxies()` + `virtual` navigations + `Microsoft.EntityFrameworkCore.Proxies`) | — |
| Use when | You know you need the related data | Rarely in web apps (dangerous); desktop/small graphs | Conditional loading |

- **"Is EF Core lazy by default?"** No — related data is **not loaded** unless you Include it, load it explicitly, or enable lazy loading.
  (EF6 had lazy loading on by default.) *"EF default: lazy or eager?"* EF6 → lazy; EF Core → neither (no automatic loading).
- **"Eager vs lazy in OOP"** (asked): eager = create/compute upfront; lazy = defer until first use (`Lazy<T>`).
- **Nested objects 100 levels deep** — don't Include 100 levels; load what the screen needs (projection with `Select`), load level by level
  explicitly, use a recursive CTE via raw SQL for hierarchies, or rethink the model.
- **Pre-loading modules vs lazy loading** (Angular question) — different topic: loading JS modules upfront vs on demand.

### The N+1 problem
Fetching N parents with one query, then **one more query per parent** for children — 1 + N round trips.

```csharp
// no-run
var customers = db.Customers.ToList();                    // 1 query
foreach (var c in customers)
    Console.WriteLine(c.Orders.Count);                     // + N queries with lazy loading (or 0 orders without it!)

// Fixes:
var withOrders = db.Customers.Include(c => c.Orders).ToList();                                  // 1 query (JOIN)
var summary = db.Customers.Select(c => new { c.Name, OrderCount = c.Orders.Count() }).ToList(); // 1 query, only needed columns
```

**Cartesian explosion** with several collection Includes → `AsSplitQuery()` (one SQL per collection) or projections.

---

## 5. Tracking vs no-tracking

**Difficulty:** Medium · **Asked:** 11 times in the question bank

- By default queries are **tracked**: EF keeps a snapshot of each entity in the change tracker to detect changes on `SaveChanges`.
- **`AsNoTracking()`** for **read-only** queries: faster, less memory, no identity resolution. *"Taking only employee id — should I use AsTracking?"*
  No — for read-only data use `AsNoTracking`, and for one column use a **projection** (`Select(e => e.Id)`) which isn't tracked anyway.
- Disable globally: `optionsBuilder.UseQueryTrackingBehavior(QueryTrackingBehavior.NoTracking)` (*"how to disable AsTracking"*), opt back in with `AsTracking()`.
- `AsNoTrackingWithIdentityResolution()` — no tracking but duplicate rows map to the same instance.
- **Entity states** (asked): `Added`, `Unchanged`, `Modified`, `Deleted`, `Detached` — `db.Entry(entity).State`. `SaveChanges` generates INSERT/UPDATE/DELETE by state.

---

## 6. CRUD, Find vs Where, updates

**Difficulty:** Easy · **Asked:** 4 times in the question bank

- **`Find(id)`** looks in the **change tracker first** (no DB round trip if already loaded), then queries by **primary key**; returns null if not found.
  **`Where(...).FirstOrDefault()`** always hits the DB and works on any predicate. *"`dbcontext.table.Find` vs `Where`?"* — that.
- **Update one table** (asked): load → modify → `SaveChanges` (only changed columns are updated); or attach a DTO: `db.Update(entity)` (marks all
  columns modified); or bulk: **`ExecuteUpdate`** (EF Core 7+) — one SQL `UPDATE` without loading entities.
- **Delete**: `Remove(entity)` + `SaveChanges`, or `ExecuteDelete()` for set-based deletes.
- **Avoid multiple `SaveChanges()`** (asked): make all changes, call `SaveChanges` **once** per unit of work — it's one transaction with batched statements;
  calling it in a loop = many round trips and partial commits.
- **Does `SaveChanges` work globally?** It saves all tracked changes **in that DbContext instance** only (not other contexts), in one transaction.
- **Concurrency** — optimistic: `[Timestamp] public byte[] RowVersion { get; set; }` → `DbUpdateConcurrencyException` when someone else changed the row; resolve by reload/merge/409.

---

## 7. Transactions in EF Core

**Difficulty:** Medium · **Asked:** 6 times in the question bank

- `SaveChanges()` is **already transactional** (all or nothing).
- **Explicit transaction** across multiple `SaveChanges` calls or with raw SQL:

```csharp
// no-run
await using var tx = await db.Database.BeginTransactionAsync();
try
{
    db.Orders.Add(order);
    await db.SaveChangesAsync();                                   // gets the generated Order.Id
    await db.Database.ExecuteSqlInterpolatedAsync($"EXEC dbo.ReserveStock {order.Id}");
    db.AuditLogs.Add(new AuditLog($"Order {order.Id} created"));
    await db.SaveChangesAsync();
    await tx.CommitAsync();
}
catch
{
    await tx.RollbackAsync();                                       // also rolled back automatically on dispose without commit
    throw;
}
```
- With **retrying execution strategies** (`EnableRetryOnFailure`) wrap the transaction in `db.Database.CreateExecutionStrategy().ExecuteAsync(...)`.
- **`TransactionScope`** for ambient transactions spanning multiple contexts/connections (can escalate to distributed transactions — avoid).
- **Transactions in Web API** (asked: "an exception in the middle of an API — how to roll back everything?"): use one `SaveChanges` per request
  (unit of work) or an explicit transaction as above; for cross-service operations use **saga/outbox** (no DB transaction across services).
- **Isolation level**: `BeginTransactionAsync(IsolationLevel.Serializable)` — applies to **that transaction/connection only**, not the whole
  application (asked: "will it apply to only that function or the whole app?").

---

## 8. Stored procedures and raw SQL in EF Core

**Difficulty:** Medium · **Asked:** 5 times in the question bank

```csharp
// no-run
var orders = await db.Orders
    .FromSqlInterpolated($"EXEC dbo.GetOrdersByCustomer {customerId}")   // parameterised -> safe from SQL injection
    .AsNoTracking()
    .ToListAsync();

int affected = await db.Database.ExecuteSqlInterpolatedAsync($"EXEC dbo.ArchiveOrders {cutoffDate}");

var totals = await db.Database                                            // EF Core 8: unmapped types
    .SqlQuery<CustomerTotal>($"SELECT CustomerId, SUM(Total) AS Total FROM Orders GROUP BY CustomerId")
    .ToListAsync();
```
- `FromSqlRaw` with string concatenation is **vulnerable**; use `FromSqlInterpolated`/`FromSql` (interpolation becomes parameters) or `SqlParameter`s.
- **EF vs stored procedure — which is faster?** For simple CRUD, comparable (both use cached plans; SPs aren't "precompiled" in modern SQL Server —
  plans are cached for parameterised ad-hoc queries too). SPs win for complex set-based logic close to the data, reducing round trips; EF wins on
  developer productivity, type safety, testability, provider independence. **When is an SP more reasonable than LINQ?** Complex reporting,
  bulk/set-based operations, DBA-owned logic/security (grant EXECUTE only), heavy queries that need hints.
- *"Execute an SP and SaveChanges in a single line?"* — not really; `SaveChanges` persists tracked entities; an SP runs via `ExecuteSql…`.
  Combine them in one transaction as shown above.

---

## 9. Performance tips (asked: "steps in EF to increase performance", "load 1000 records — recommended way", "millions of rows on a grid")

**Difficulty:** Hard · **Asked:** 8 times in the question bank

1. `AsNoTracking()` for reads; **projection** with `Select` to fetch only needed columns.
2. Avoid N+1: `Include`, projections; `AsSplitQuery()` for multiple collections.
3. **Paging** with `Skip/Take` after `OrderBy` (keyset for deep pages); never `ToList()` a whole table then filter.
4. Filter in SQL — keep queries `IQueryable` until the end; watch for **client evaluation**.
5. Bulk ops: `ExecuteUpdate/ExecuteDelete`, `AddRange` + one `SaveChanges` (batching), `SqlBulkCopy`/EFCore.BulkExtensions for huge inserts.
6. **Compiled queries** (`EF.CompileAsyncQuery`) for hot paths; **DbContext pooling** (`AddDbContextPool`).
7. Indexes on filtered/joined columns; check the generated SQL (`ToQueryString()`, `LogTo(Console.WriteLine)`, SQL Profiler/Extended Events).
8. Async methods (`ToListAsync`), `CancellationToken`.
9. For read-heavy complex queries consider Dapper/raw SQL.
**"Ensure EF Core executes the same SQL / see the actual SQL"** → `query.ToQueryString()`, `optionsBuilder.LogTo(Console.WriteLine, LogLevel.Information)`,
`EnableSensitiveDataLogging()` (dev only) to see parameter values, interceptors (`DbCommandInterceptor`) or SQL Server Profiler/Extended Events.
**Microsoft-recommended way to load 1000 records** → async, no-tracking, projection, paging (don't load all if the UI shows 50).

---

## 10. Runnable demo — relationships, Include, N+1, no-tracking, left join, transaction, ToQueryString

```csharp
// NuGet: Microsoft.EntityFrameworkCore.Sqlite
using Microsoft.Data.Sqlite;
using Microsoft.EntityFrameworkCore;

using var connection = new SqliteConnection("DataSource=:memory:");
connection.Open();                                                    // keep the in-memory DB alive
var options = new DbContextOptionsBuilder<ShopContext>().UseSqlite(connection).Options;

using (var db = new ShopContext(options))
{
    db.Database.EnsureCreated();
    var it = new Department { Name = "IT" };
    var hr = new Department { Name = "HR" };
    db.Departments.AddRange(it, hr, new Department { Name = "Legal" });
    db.Employees.AddRange(
        new Employee { Name = "John", Salary = 10000, Department = it },
        new Employee { Name = "Mark", Salary = 7500, Department = it },
        new Employee { Name = "Alice", Salary = 9000, Department = hr });
    db.SaveChanges();                                                 // one transaction, batched INSERTs
}

using (var db = new ShopContext(options))
{
    // Eager loading
    var depts = db.Departments.Include(d => d.Employees).AsNoTracking().OrderBy(d => d.Name).ToList();
    foreach (var d in depts) Console.WriteLine($"{d.Name}: {d.Employees.Count} employees");   // HR: 1, IT: 2, Legal: 0

    // Without Include, navigation collections stay EMPTY (EF Core does not lazy-load by default)
    var noInclude = db.Departments.AsNoTracking().First(d => d.Name == "IT");
    Console.WriteLine($"IT without Include: {noInclude.Employees.Count}");                   // 0

    // Projection: only needed columns, aggregated in SQL
    var stats = db.Departments.Select(d => new { d.Name, Total = d.Employees.Sum(e => (double?)e.Salary) ?? 0 })
                              .OrderBy(x => x.Name).ToList();
    stats.ForEach(s => Console.WriteLine($"{s.Name} total salary {s.Total}"));

    // LEFT JOIN (GroupJoin + DefaultIfEmpty) - departments without employees still appear
    var left = from d in db.Departments
               join e in db.Employees on d.Id equals e.DepartmentId into g
               from e in g.DefaultIfEmpty()
               orderby d.Name
               select new { Dept = d.Name, Emp = e == null ? "(none)" : e.Name };
    Console.WriteLine(string.Join(", ", left.Select(x => x.Dept + ":" + x.Emp)));

    // See the SQL EF generates
    Console.WriteLine(db.Employees.Where(e => e.Salary > 8000).Select(e => e.Name).ToQueryString());
}

using (var db = new ShopContext(options))
{
    // Change tracking: only the modified column is updated
    var mark = db.Employees.Single(e => e.Name == "Mark");
    mark.Salary = 8000;
    Console.WriteLine(db.Entry(mark).State);                                                   // Modified
    db.SaveChanges();

    // Explicit transaction with rollback
    using var tx = db.Database.BeginTransaction();
    db.Employees.Add(new Employee { Name = "Temp", Salary = 1, DepartmentId = 1 });
    db.SaveChanges();
    tx.Rollback();
    Console.WriteLine(db.Employees.AsNoTracking().Any(e => e.Name == "Temp"));                 // False

    // Bulk update without loading entities (EF Core 7+)
    int updated = db.Employees.Where(e => e.Salary < 9000).ExecuteUpdate(s => s.SetProperty(e => e.Salary, e => e.Salary + 500));
    Console.WriteLine($"ExecuteUpdate changed {updated} row(s)");                               // 1
}

class ShopContext : DbContext
{
    public ShopContext(DbContextOptions<ShopContext> o) : base(o) { }
    public DbSet<Department> Departments => Set<Department>();
    public DbSet<Employee> Employees => Set<Employee>();
    protected override void OnModelCreating(ModelBuilder b) =>
        b.Entity<Employee>().HasOne(e => e.Department).WithMany(d => d.Employees).HasForeignKey(e => e.DepartmentId);
}
class Department { public int Id { get; set; } public string Name { get; set; } = ""; public List<Employee> Employees { get; set; } = new(); }
class Employee
{
    public int Id { get; set; } public string Name { get; set; } = ""; public double Salary { get; set; }
    public int DepartmentId { get; set; } public Department? Department { get; set; }
}
```
(SQLite has no `decimal` type, so the demo uses `double`; with SQL Server use `decimal` + `HasPrecision(18,2)`.)

---

## 11. Relationships

**Difficulty:** Medium · **Asked:** 6 times in the question bank

- **One-to-many**: `Customer.Orders` / `Order.CustomerId` + `Order.Customer`.
- **One-to-one**: `HasOne(u => u.Profile).WithOne(p => p.User).HasForeignKey<Profile>(p => p.UserId)`.
- **Many-to-many**: EF Core 5+ needs **no join entity class** — `public List<Course> Courses` on Student and `public List<Student> Students` on
  Course creates the join table automatically; add an explicit join entity when it has payload (EnrolledOn, Grade).
- **Parent/child table with FK in code first** (asked) — the one-to-many mapping above; `OnDelete(DeleteBehavior.Cascade | Restrict | SetNull)`.
- **Navigation property** = a property pointing to related entities (reference or collection) used for Include/joins.
- **Global query filters**: `b.Entity<Order>().HasQueryFilter(o => !o.IsDeleted && o.TenantId == _tenantId)` — soft delete, multi-tenancy, row-level security.

---

## 12. Error handling with DbContext ("product API — handle the case when DbContext returns null")

**Difficulty:** Medium · **Asked:** 2 times in the question bank

```csharp
// no-run
[HttpGet("{id:int}")]
public async Task<ActionResult<ProductDto>> Get(int id, CancellationToken ct)
{
    var product = await _db.Products.AsNoTracking()
        .Where(p => p.Id == id)
        .Select(p => new ProductDto(p.Id, p.Name, p.Price))
        .FirstOrDefaultAsync(ct);
    return product is null ? NotFound() : Ok(product);               // null is an expected outcome -> 404, not an exception
}
```
Transient DB failures (timeouts, failover) → `EnableRetryOnFailure()` (execution strategy, a resilience "schematic approach"); `DbUpdateException`
(constraint violations) → 409/400; `DbUpdateConcurrencyException` → 409/412; everything else → global handler 500.
