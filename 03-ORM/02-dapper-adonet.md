# Dapper and ADO.NET

Runnable snippets use SQLite in memory — NuGet packages **Dapper** and **Microsoft.Data.Sqlite**. With SQL Server swap
`SqliteConnection` for `Microsoft.Data.SqlClient.SqlConnection`; the ADO.NET/Dapper code is identical.

---

## 1. ADO.NET building blocks

**Difficulty:** Easy · **Asked:** 25 times in the question bank

| Class | Purpose |
|---|---|
| `SqlConnection` | Opens a connection (from the **connection pool**) |
| `SqlCommand` | A SQL statement or stored procedure + parameters |
| `SqlParameter` | Typed parameter — prevents SQL injection, enables plan reuse |
| `SqlDataReader` | **Connected**, forward-only, read-only, fastest streaming of rows |
| `SqlDataAdapter` + `DataSet`/`DataTable` | **Disconnected**: fills in-memory tables, connection opened/closed for you; can push changes back (`Update`) |
| `SqlTransaction` | Groups commands into one transaction |
| `SqlBulkCopy` | Very fast bulk insert of many rows |

**Connected vs disconnected architecture:** `DataReader` needs an **open connection** while you read (connected); `DataAdapter`/`DataSet`
loads everything into memory and closes the connection (disconnected). ADO.NET supports **both**.
**DataReader vs DataSet — which is faster / requires an active connection?** `DataReader` is faster and lighter (streams one row at a
time) but requires the connection to stay open; `DataSet` uses more memory but works offline, can hold multiple tables and relations,
and is serialisable. Prefer `DataReader` (or Dapper/EF) for web apps.

**ExecuteNonQuery vs ExecuteScalar vs ExecuteReader:**
- `ExecuteNonQuery()` → INSERT/UPDATE/DELETE/DDL; returns **number of rows affected**.
- `ExecuteScalar()` → returns the **first column of the first row** (`COUNT(*)`, `SCOPE_IDENTITY()`).
- `ExecuteReader()` → returns a `DataReader` for result sets.

**Is it good practice to keep SQL connections open?** No. Open **late**, close **early** (`using`). Connection pooling makes open/close cheap —
"closing" returns the physical connection to the pool. Keeping connections open exhausts the pool (default **Max Pool Size = 100**),
holds locks/resources and breaks under load. **Configure pooling** in the connection string: `Max Pool Size=200; Min Pool Size=10;
Pooling=true;` — pools are per unique connection string, so keep strings identical.

**Calling a stored procedure with ADO.NET (asked "write code"):**

```csharp
// no-run (SQL Server) - NuGet: Microsoft.Data.SqlClient
await using var conn = new SqlConnection(connectionString);
await using var cmd = new SqlCommand("dbo.GetOrdersByCustomer", conn) { CommandType = CommandType.StoredProcedure };
cmd.Parameters.Add("@CustomerId", SqlDbType.Int).Value = customerId;
var total = cmd.Parameters.Add("@Total", SqlDbType.Decimal); total.Precision = 18; total.Scale = 2;
total.Direction = ParameterDirection.Output;                       // OUTPUT parameter

await conn.OpenAsync(ct);
await using (var reader = await cmd.ExecuteReaderAsync(ct))
{
    while (await reader.ReadAsync(ct))
        orders.Add(new Order(reader.GetInt32(0), reader.GetDecimal(1)));
}                                                                   // reader must be closed before reading output params
decimal sum = (decimal)total.Value;
```

**Passing a whole table to a stored procedure (asked):** a **table-valued parameter** — create a user-defined table type in SQL
(`CREATE TYPE dbo.OrderIdList AS TABLE (Id INT PRIMARY KEY)`), then pass a `DataTable` with `SqlDbType.Structured` and `TypeName = "dbo.OrderIdList"`.
SQL side is in [../04-SQL/01-sql-fundamentals.md](../04-SQL/01-sql-fundamentals.md).

**Advantage of SPs over inline queries in ADO.NET (asked):** security (grant EXECUTE only, no table access), reuse, fewer round trips for
multi-statement logic, DBA-tunable without redeploying the app. (Parameterised inline SQL gets plan caching too.)

---

## 2. The "refactor this ADO.NET code" question

**Difficulty:** Medium · **Asked:** 2 times in the question bank

**Given (one company's code):**
```csharp
// no-run
public List<User> GetUsers()
{
    var users = new List<User>();
    var conn = new SqlConnection("Server=.;Database=Test;Trusted_Connection=True;");
    string sql = "SELECT * FROM Users WHERE IsActive = '" + true + "'";
    var cmd = new SqlCommand(sql, conn);
    conn.Open();
    var reader = cmd.ExecuteReader();
    while (reader.Read())
    {
        var u = new User();
        u.Id = reader["Id"];
        u.Name = reader["Name"];
        u.IsActive = reader["IsActive"];
        users.Add(u);
    }
    return ok(users);
}
```
**Problems:** hard-coded connection string (should come from configuration/Key Vault), string-concatenated SQL (injection risk + no plan reuse),
`SELECT *`, nothing disposed (connection/command/reader leak → pool exhaustion), synchronous I/O, `reader["Id"]` returns `object` (needs typed
getters/casts — doesn't compile as written), `return ok(users)` is not valid in a repository method, no error handling, no cancellation.

**Refactored (asked: "add async programming and using statements"):**
```csharp
// no-run
public sealed class UserRepository : IUserRepository
{
    private readonly string _connectionString;
    public UserRepository(IConfiguration config) => _connectionString = config.GetConnectionString("Default")!;

    public async Task<List<User>> GetActiveUsersAsync(CancellationToken ct = default)
    {
        const string sql = "SELECT Id, Name, IsActive FROM dbo.Users WHERE IsActive = @isActive";
        var users = new List<User>();
        await using var conn = new SqlConnection(_connectionString);
        await using var cmd = new SqlCommand(sql, conn);
        cmd.Parameters.Add("@isActive", SqlDbType.Bit).Value = true;
        await conn.OpenAsync(ct);
        await using var reader = await cmd.ExecuteReaderAsync(ct);
        while (await reader.ReadAsync(ct))
            users.Add(new User(reader.GetInt32(0), reader.GetString(1), reader.GetBoolean(2)));
        return users;
    }
}
// Controller: return Ok(await _repo.GetActiveUsersAsync(ct));
```

---

## 3. Dapper

**Difficulty:** Medium · **Asked:** 9 times in the question bank

**Dapper** = a micro-ORM by Stack Overflow: extension methods on `IDbConnection` (`Query<T>`, `QueryFirstOrDefault`, `Execute`, `QueryMultiple`,
`ExecuteScalar`) that map rows to objects very fast. You write the SQL.

**Advantages:** near raw ADO.NET speed, full SQL control (CTEs, window functions, hints), simple, tiny, works with any ADO.NET provider,
parameterised by default (anonymous objects become parameters), multi-mapping, multiple result sets, works great with stored procedures.
**Drawbacks:** no change tracking, no migrations, no LINQ, SQL strings aren't compile-checked, manual relationship mapping.

### Dapper vs EF Core — which and when (asked many times)

| | EF Core | Dapper |
|---|---|---|
| Type | Full ORM | Micro-ORM |
| SQL | Generated from LINQ | Hand-written |
| Change tracking / Unit of Work | Yes | No |
| Migrations | Yes | No (use DbUp/Flyway/SSDT) |
| Performance | Good (tuned) | Excellent (minimal overhead) |
| Productivity for CRUD | High | Lower (write every query) |
| Complex reporting queries | Possible, may need raw SQL | Natural |
| Use | Write side / domain logic / CRUD apps | Read-heavy, performance-critical queries, reports, legacy DB with SPs |

**Common answer:** *"Use both — EF Core for commands (writes with validation, change tracking, transactions) and Dapper for queries (fast
read models, dashboards). That fits CQRS and clean architecture: the Infrastructure layer hides which one is used behind repository/query interfaces."*

### Runnable Dapper demo

```csharp
// NuGet: Dapper, Microsoft.Data.Sqlite
using Dapper;
using Microsoft.Data.Sqlite;

using var conn = new SqliteConnection("Data Source=:memory:");
conn.Open();
conn.Execute(@"
    CREATE TABLE Departments (Id INTEGER PRIMARY KEY, Name TEXT NOT NULL);
    CREATE TABLE Employees (Id INTEGER PRIMARY KEY, Name TEXT NOT NULL, Salary REAL, DepartmentId INTEGER REFERENCES Departments(Id));
    INSERT INTO Departments VALUES (1,'IT'),(2,'HR');");

// Execute with a list -> runs once per item (use a transaction for speed/atomicity)
using (var tx = conn.BeginTransaction())
{
    int rows = conn.Execute("INSERT INTO Employees (Name, Salary, DepartmentId) VALUES (@Name, @Salary, @DepartmentId)",
        new[] { new { Name = "John", Salary = 10000.0, DepartmentId = 1 },
                new { Name = "Mark", Salary = 7500.0, DepartmentId = 1 },
                new { Name = "Alice", Salary = 9000.0, DepartmentId = 2 } }, tx);
    tx.Commit();
    Console.WriteLine($"inserted {rows}");                                              // inserted 3
}

// Query<T> with parameters (safe from SQL injection)
var rich = conn.Query<Employee>("SELECT Id, Name, Salary, DepartmentId FROM Employees WHERE Salary > @min ORDER BY Salary DESC",
                                new { min = 8000 }).ToList();
Console.WriteLine(string.Join(", ", rich.Select(e => e.Name)));                       // John, Alice

// Scalar
Console.WriteLine(conn.ExecuteScalar<int>("SELECT COUNT(*) FROM Employees"));          // 3

// Multi-mapping: JOIN -> Employee with its Department object
var withDept = conn.Query<Employee, Department, Employee>(
    "SELECT e.Id, e.Name, e.Salary, e.DepartmentId, d.Id, d.Name FROM Employees e JOIN Departments d ON d.Id = e.DepartmentId ORDER BY e.Id",
    (e, d) => { e.Department = d; return e; },
    splitOn: "Id");                                                                     // second "Id" column starts the Department
foreach (var e in withDept) Console.WriteLine($"{e.Name} - {e.Department!.Name}");

// Multiple result sets in one round trip
using (var multi = conn.QueryMultiple("SELECT COUNT(*) FROM Employees; SELECT Name FROM Departments ORDER BY Name;"))
{
    int count = multi.ReadSingle<int>();
    var names = multi.Read<string>().ToList();
    Console.WriteLine($"{count} employees, departments: {string.Join(",", names)}");    // 3 employees, departments: HR,IT
}

// Aggregation query mapped to a DTO
var stats = conn.Query<DeptStat>(
    "SELECT d.Name AS Department, COUNT(e.Id) AS Headcount, IFNULL(AVG(e.Salary),0) AS AvgSalary " +
    "FROM Departments d LEFT JOIN Employees e ON e.DepartmentId = d.Id GROUP BY d.Name ORDER BY d.Name");
foreach (var s in stats) Console.WriteLine($"{s.Department}: {s.Headcount} people, avg {s.AvgSalary}");

class Department { public long Id { get; set; } public string Name { get; set; } = ""; }
class Employee
{
    public long Id { get; set; } public string Name { get; set; } = ""; public double Salary { get; set; }
    public long DepartmentId { get; set; } public Department? Department { get; set; }
}
class DeptStat { public string Department { get; set; } = ""; public long Headcount { get; set; } public double AvgSalary { get; set; } }
```
(SQLite returns 64-bit integers, hence `long` here; with SQL Server use `int`.)

**Stored procedure with Dapper:**
```csharp
// no-run
var orders = await conn.QueryAsync<Order>("dbo.GetOrdersByCustomer", new { CustomerId = id }, commandType: CommandType.StoredProcedure);
var p = new DynamicParameters();
p.Add("@CustomerId", id);
p.Add("@Total", dbType: DbType.Decimal, direction: ParameterDirection.Output);
await conn.ExecuteAsync("dbo.GetCustomerTotal", p, commandType: CommandType.StoredProcedure);
decimal total = p.Get<decimal>("@Total");
```

---

## 4. Connecting to SQL Server from code — "how many ways?"

**Difficulty:** Easy · **Asked:** 5 times in the question bank

ADO.NET (`SqlConnection`/`SqlCommand`), **EF Core** (LINQ, `FromSql`, `ExecuteSql`), **Dapper**, other ORMs (NHibernate, linq2db), `SqlBulkCopy`,
and from Azure: identity-based auth (`Authentication=Active Directory Default` with managed identity in the connection string — no password).
From C/C++: ODBC/OLE DB drivers.

**Retry on SQL exceptions (asked):** EF Core `EnableRetryOnFailure()` (built-in transient error list), `SqlRetryLogicOption` in Microsoft.Data.SqlClient,
or a Polly retry policy for transient error numbers (e.g. 1205 deadlock victim, 40613/40501 Azure SQL unavailable/throttled, timeouts).

**Bind a DataTable result to class properties (asked):** loop rows and map (`row.Field<int>("Id")`), or use Dapper/AutoMapper.
**AutoMapper** (asked "how it works", "will mapping work when names differ?"): convention-based object-to-object mapping by matching
property names (and flattening `Customer.Name` → `CustomerName`); when names differ configure `ForMember(d => d.FullName, o => o.MapFrom(s => s.Name))`.
Profiles hold configuration; `AssertConfigurationIsValid()` catches unmapped members. (AutoMapper moved to a commercial licence for newer versions in 2025;
many teams use Mapster or manual mapping/extension methods.)

---

## 5. NHibernate (asked by one company)

**Difficulty:** Medium · **Asked:** 3 times in the question bank

Older full ORM (Java Hibernate port): mappings via XML/Fluent NHibernate/mapping-by-code; `ISession` (≈ DbContext) from an `ISessionFactory`;
CRUD with `session.Save/Get/Update/Delete` inside `session.BeginTransaction()`; queries via LINQ (`session.Query<T>()`), HQL, Criteria/QueryOver.
Load a child entity while selecting → eager fetch `Query<Order>().Fetch(o => o.Customer)` / `FetchMany`; select particular fields → projection
`Query<Order>().Select(o => new { o.Id, o.Total })`. Lazy loading is **on** by default in NHibernate (proxies).
