# SQL Fundamentals (SQL Server)

Query practice problems are in [05-sql-query-problems.md](05-sql-query-problems.md). Every runnable block here is self-contained
(uses its own temp tables) — paste into dbfiddle.uk (SQL Server) or SSMS.

---

## 1. Keys and constraints

**Difficulty:** Easy · **Asked:** 35 times in the question bank

| Key | Meaning |
|---|---|
| **Primary key** | Uniquely identifies a row; **NOT NULL**, **one per table**, can be composite; creates a **clustered index by default** (unless one exists). |
| **Unique key** | Values must be unique; **allows NULL** — in SQL Server only **one NULL** per unique column (it treats NULLs as equal for uniqueness; use a filtered unique index `WHERE col IS NOT NULL` to allow many). Many per table; creates a non-clustered index by default. |
| **Foreign key** | References a PK/unique key in another (or the same) table → **referential integrity**; `ON DELETE CASCADE / SET NULL / NO ACTION`. |
| **Composite key** | A key made of 2+ columns (`PRIMARY KEY (OrderId, LineNo)`). |
| **Candidate key** | Any column set that could be the PK (minimal + unique); one is chosen as PK, the others are **alternate keys**. |
| **Super key** | Any set of columns that uniquely identifies a row (candidate key + extra columns). |
| **Surrogate vs natural key** | Surrogate = system-generated (IDENTITY, GUID) with no business meaning; natural = real-world value (email, PAN). |

**Constraints:** `PRIMARY KEY`, `FOREIGN KEY`, `UNIQUE`, `NOT NULL`, `CHECK` (`CHECK (Gender IN ('M','F','O'))`), `DEFAULT`.
*"Can we create a constraint / primary key on a combination of columns?"* Yes — composite PK/UNIQUE/CHECK.
*"Can we have multiple NULLs in a unique column?"* Not with a plain UNIQUE constraint in SQL Server (only one) — use a filtered unique index.

```sql
CREATE TABLE #Users (
    UserId   INT IDENTITY(1,1) CONSTRAINT PK_Users PRIMARY KEY,
    Email    VARCHAR(100) NOT NULL CONSTRAINT UQ_Users_Email UNIQUE,
    Phone    VARCHAR(20) NULL,
    Age      INT CONSTRAINT CK_Users_Age CHECK (Age >= 18),
    Created  DATETIME2 NOT NULL CONSTRAINT DF_Users_Created DEFAULT SYSUTCDATETIME());
CREATE UNIQUE INDEX UX_Users_Phone ON #Users(Phone) WHERE Phone IS NOT NULL;   -- unique, but many NULLs allowed (filtered indexes need SET QUOTED_IDENTIFIER ON - the default in SSMS)

INSERT INTO #Users (Email, Phone, Age) VALUES ('a@x.com', NULL, 30), ('b@x.com', NULL, 40);   -- two NULL phones: OK
BEGIN TRY INSERT INTO #Users (Email, Age) VALUES ('a@x.com', 25); END TRY
BEGIN CATCH SELECT ERROR_NUMBER() AS ErrNo; END CATCH;                                        -- 2627 duplicate key (UNIQUE)
SELECT COUNT(*) AS Users FROM #Users;                                                          -- 2
DROP TABLE #Users;
```

---

## 2. Joins

**Difficulty:** Easy · **Asked:** 45 times in the question bank

| Join | Returns |
|---|---|
| `INNER JOIN` | Only matching rows from both tables |
| `LEFT [OUTER] JOIN` | All rows from the left + matches (NULLs where no match) |
| `RIGHT [OUTER] JOIN` | All rows from the right + matches |
| `FULL [OUTER] JOIN` | All rows from both, matched where possible |
| `CROSS JOIN` | Cartesian product (rows A × rows B) |
| **Self join** | A table joined to itself (employee → manager) |
| `CROSS APPLY` / `OUTER APPLY` | Like inner/left join to a table-valued function or correlated subquery (e.g. "top 3 orders per customer") |

Row-count puzzles and examples are in [05-sql-query-problems.md §13](05-sql-query-problems.md). Remember: **NULL never matches NULL** in a join.

---

## 3. WHERE vs HAVING, ORDER of execution

**Difficulty:** Easy · **Asked:** 5 times in the question bank

- `WHERE` filters **rows** before grouping (can't use aggregates); `HAVING` filters **groups** after `GROUP BY` (uses aggregates).
- **Logical processing order:** `FROM/JOIN` → `WHERE` → `GROUP BY` → `HAVING` → `SELECT` → `DISTINCT` → `ORDER BY` → `TOP/OFFSET`.
  That's why a column alias from `SELECT` can be used in `ORDER BY` but not in `WHERE`.

---

## 4. DELETE vs TRUNCATE vs DROP

**Difficulty:** Easy · **Asked:** 5 times in the question bank

| | `DELETE` | `TRUNCATE` | `DROP` |
|---|---|---|---|
| Type | DML | DDL | DDL |
| Removes | Rows (all or filtered with `WHERE`) | **All** rows | The **table** itself (structure + data + indexes + permissions) |
| WHERE | Yes | No | — |
| Logging | Each row logged | Only page deallocations logged (minimal) → much faster | — |
| Triggers | Fires `DELETE` triggers | Doesn't fire | — |
| IDENTITY | Keeps the current value | **Resets** to the seed | — |
| Rollback | Yes (inside a transaction) | **Yes** inside an explicit transaction in SQL Server | Yes inside a transaction |
| FK-referenced table | Allowed | **Not allowed** | Not allowed while referenced |
| Locks | Row/page locks | Table/schema lock | Schema lock |

```sql
CREATE TABLE #T (Id INT IDENTITY, V CHAR(1));
INSERT INTO #T (V) VALUES ('a'),('b'),('c');
DELETE FROM #T;                    -- identity continues
INSERT INTO #T (V) VALUES ('d');
SELECT Id AS AfterDelete FROM #T;  -- 4
TRUNCATE TABLE #T;                 -- identity resets
INSERT INTO #T (V) VALUES ('e');
SELECT Id AS AfterTruncate FROM #T;-- 1
BEGIN TRAN; TRUNCATE TABLE #T; ROLLBACK;
SELECT COUNT(*) AS RowsAfterRolledBackTruncate FROM #T;   -- 1  (TRUNCATE can be rolled back)
DROP TABLE #T;
```

---

## 5. Data types and NULL handling

**Difficulty:** Easy · **Asked:** 5 times in the question bank

- `CHAR(n)` fixed length, padded (codes like `'M'`, country codes). `VARCHAR(n)` variable length, non-Unicode (1 byte/char for ASCII).
  `NVARCHAR(n)` variable length **Unicode** (2 bytes/char in UCS-2/UTF-16) — names, any multilingual text. `VARCHAR(MAX)`/`NVARCHAR(MAX)` up to 2 GB.
  Mismatching `VARCHAR` column vs `NVARCHAR` parameter can cause implicit conversions and index scans.
- `DATETIME2` (precise) over `DATETIME`; `DATE`, `TIME`, `DATETIMEOFFSET` (with time zone). `DECIMAL(p,s)` for money (not `FLOAT`).
- **`ISNULL(a, b)`** — SQL Server-specific, 2 arguments, result type = type of the first argument (can truncate!).
  **`COALESCE(a, b, c, ...)`** — ANSI standard, many arguments, returns the first non-NULL, result type by precedence.
- **`COUNT(*)` vs `COUNT(1)` vs `COUNT(column)`**: `COUNT(*)` and `COUNT(1)` both count **all rows** and perform the same (the optimiser
  treats them identically); `COUNT(column)` counts only **non-NULL** values of that column; `COUNT(DISTINCT col)` counts distinct non-NULL values.
- NULL comparisons: use `IS NULL` / `IS NOT NULL`, never `= NULL`.

```sql
CREATE TABLE #N (Id INT, Bonus INT NULL, ShortCode VARCHAR(2));
INSERT INTO #N VALUES (1, 100, 'ab'), (2, NULL, NULL), (3, NULL, 'cd');
SELECT COUNT(*) AS AllRows, COUNT(1) AS AlsoAll, COUNT(Bonus) AS NonNullBonus FROM #N;   -- 3 | 3 | 1
SELECT Id, ISNULL(ShortCode, 'none') AS IsNullResult,        -- 'no'  (truncated to VARCHAR(2)!)
           COALESCE(ShortCode, 'none') AS CoalesceResult      -- 'none'
FROM #N WHERE Id = 2;
DROP TABLE #N;
```

---

## 6. UNION vs UNION ALL, INTERSECT, EXCEPT, IN vs EXISTS

**Difficulty:** Easy · **Asked:** 6 times in the question bank

- `UNION` combines result sets and **removes duplicates** (needs a sort/hash — slower). `UNION ALL` keeps duplicates (faster). Columns must match in number and compatible types.
- `INTERSECT` — rows in both; `EXCEPT` — rows in the first but not the second.
- **`IN` vs `EXISTS`**: `IN (subquery)` compares a value with a list; `EXISTS` checks whether the correlated subquery returns any row and
  stops at the first match. Modern optimisers often produce the same plan; **`NOT IN` with a NULL in the subquery returns nothing** — use `NOT EXISTS`.

```sql
SELECT 1 AS x UNION SELECT 1 UNION SELECT 2;            -- 1, 2
SELECT 1 AS x UNION ALL SELECT 1 UNION ALL SELECT 2;    -- 1, 1, 2
SELECT x FROM (VALUES (1),(2),(3)) a(x) WHERE x NOT IN (SELECT y FROM (VALUES (1),(NULL)) b(y));   -- no rows!
SELECT x FROM (VALUES (1),(2),(3)) a(x) WHERE NOT EXISTS (SELECT 1 FROM (VALUES (1),(NULL)) b(y) WHERE b.y = a.x);   -- 2, 3
```

---

## 7. Normalization

**Difficulty:** Easy · **Asked:** 12 times in the question bank

Goal: remove redundancy and update anomalies (insert/update/delete anomalies) by splitting data into related tables.

| Form | Rule | Example fix |
|---|---|---|
| **1NF** | Atomic values, no repeating groups, each row unique (has a key) | `Phones = '123, 456'` → separate `CustomerPhones` rows |
| **2NF** | 1NF + no **partial dependency** (non-key columns depend on the **whole** composite key) | In `OrderLines(OrderId, ProductId, ProductName)`, `ProductName` depends only on `ProductId` → move to `Products` |
| **3NF** | 2NF + no **transitive dependency** (non-key → non-key) | `Employees(DeptId, DeptName)` → `DeptName` depends on `DeptId` → move to `Departments` |
| **BCNF** | Every determinant is a candidate key (stricter 3NF) | |

**Denormalization** — intentionally adding redundancy (pre-computed totals, flattened reporting tables, read models) to speed up reads at
the cost of extra writes/consistency work. Common in reporting/data warehouses (star schema) and NoSQL.
*"Why do we need normalization in DB design?"* — data integrity, no duplicates to keep in sync, smaller storage, easier updates. OLTP systems
are usually designed to 3NF.

---

## 8. Views

**Difficulty:** Easy · **Asked:** 35 times in the question bank

A **view** is a stored `SELECT` (virtual table). Uses: simplify complex joins, **security** (expose only some columns/rows — grant SELECT on the
view, not the tables), abstraction/backward compatibility when tables change, reusable reporting logic.
- Updatable if it references one base table without aggregates/DISTINCT (or with `INSTEAD OF` triggers).
- `WITH SCHEMABINDING` prevents changing underlying tables in a way that breaks the view; `WITH CHECK OPTION` ensures inserts/updates through the view still satisfy its WHERE.
- **Can a view have an index?** Yes — an **indexed view** (materialized view in SQL Server): `WITH SCHEMABINDING` + a **unique clustered index**;
  results are stored and maintained on every write (fast reads, slower writes). Other DBs call it a **materialized view**.
- **Table vs view:** a table stores data; a (non-indexed) view stores only the query. **Stored procedure vs view:** a view is a reusable
  SELECT usable in other queries (no parameters, no DML logic); a procedure can take parameters, contain logic, DML, transactions, and return multiple result sets but can't be used in a `FROM`.

---

## 9. Stored procedures vs functions

**Difficulty:** Medium · **Asked:** 22 times in the question bank

| | Stored procedure | Function (UDF) |
|---|---|---|
| Returns | 0..n result sets, output parameters, return code (int) | **Must** return a value: scalar or table |
| Use in SELECT/WHERE/JOIN | **No** (only `EXEC`) | **Yes** |
| DML (INSERT/UPDATE/DELETE) on tables | Yes | **No** (only on table variables inside) |
| Transactions, TRY/CATCH | Yes | No transactions; no TRY/CATCH |
| Call the other | SP can call functions | Function can't call SPs |
| Dynamic SQL, temp tables | Yes | No |
| Types | — | Scalar, inline table-valued (fast, like a parameterised view), multi-statement table-valued |

**Pros of stored procedures:** security (EXECUTE permission only, prevents ad-hoc access), fewer network round trips for multi-step logic,
**plan caching and reuse**, central place for data logic that DBAs can tune, parameterisation prevents injection.
**Cons:** business logic split between app and DB, harder to unit test/version/debug, vendor lock-in, scaling the DB is harder than scaling app servers.
*"Why is an SP faster?"* (interviewer wanted "precompiled") — accurate answer: SPs are **not precompiled** at creation; they're compiled on first
execution and the **plan is cached and reused**; parameterised ad-hoc queries also get cached plans. SPs also reduce network traffic.
*"Why choose SPs over C# services?"* — heavy set-based data processing close to the data; otherwise keep business rules in the application layer.
*"Where should complicated business logic live — backend or DB?"* — in the backend (testable, scalable, versioned); the DB does set-based data
operations and integrity constraints.

**Scalar UDF performance:** scalar functions in a `SELECT` used to run **row by row** (SQL Server 2019 adds scalar UDF inlining); prefer inline TVFs.

```sql
CREATE FUNCTION dbo.fn_FullName (@First VARCHAR(50), @Last VARCHAR(50)) RETURNS VARCHAR(101)
AS BEGIN RETURN CONCAT(@First, ' ', @Last); END;
```
```sql
SELECT dbo.fn_FullName('Ada', 'Lovelace') AS FullName;   -- Ada Lovelace  (usable inside SELECT)
DROP FUNCTION dbo.fn_FullName;
```

---

## 10. Triggers and magic tables

**Difficulty:** Medium · **Asked:** 33 times in the question bank

A **trigger** is code that runs automatically on an event.
- **DML triggers**: `AFTER` (FOR) `INSERT/UPDATE/DELETE` — after the statement, inside the same transaction; `INSTEAD OF` — replaces the statement (often on views).
- **DDL triggers**: on `CREATE/ALTER/DROP` (auditing schema changes). **Logon triggers**.
- **Magic tables** = the virtual **`inserted`** and **`deleted`** tables available inside DML triggers: INSERT → `inserted`; DELETE → `deleted`;
  UPDATE → `deleted` = old values, `inserted` = new values. (They're also used by the `OUTPUT` clause.)
- **Use cases**: audit trails, enforcing complex rules, maintaining derived data. **Cons**: hidden logic, performance cost (run per statement
  for every row affected — write them set-based!), harder debugging, recursion/nesting issues.
- **Alternatives to triggers** (asked): application-level logic/domain events, `OUTPUT` clause, CHECK/FK constraints, **temporal tables**
  (automatic history), Change Data Capture / Change Tracking, EF Core `SaveChanges` interceptors for auditing.

```sql
CREATE TABLE dbo.Accounts (Id INT PRIMARY KEY, Balance DECIMAL(10,2));
CREATE TABLE dbo.AccountAudit (AccountId INT, OldBalance DECIMAL(10,2), NewBalance DECIMAL(10,2), ChangedAt DATETIME2 DEFAULT SYSUTCDATETIME());
```
```sql
CREATE TRIGGER dbo.trg_Accounts_Audit ON dbo.Accounts
AFTER UPDATE
AS
BEGIN
    SET NOCOUNT ON;
    INSERT INTO dbo.AccountAudit (AccountId, OldBalance, NewBalance)
    SELECT d.Id, d.Balance, i.Balance                          -- deleted = before, inserted = after
    FROM inserted i JOIN deleted d ON d.Id = i.Id              -- set-based: works for multi-row updates
    WHERE i.Balance <> d.Balance;
END;
```
```sql
INSERT INTO dbo.Accounts VALUES (1, 100), (2, 50);
UPDATE dbo.Accounts SET Balance = Balance + 10;               -- one statement, two rows -> two audit rows
SELECT AccountId, OldBalance, NewBalance FROM dbo.AccountAudit ORDER BY AccountId;   -- 1 100->110 | 2 50->60
DROP TABLE dbo.AccountAudit; DROP TABLE dbo.Accounts;
```
**Audit tables** (asked): store who/when/what changed (old and new values) — via triggers, temporal tables (`SYSTEM_VERSIONING = ON`), CDC, or app-level auditing.

---

## 11. CTE vs temp table vs table variable vs subquery

**Difficulty:** Medium · **Asked:** 30 times in the question bank

| | CTE | Temp table `#T` | Table variable `@T` | Derived table / subquery |
|---|---|---|---|---|
| Scope | **Single statement** right after it | Session / procedure (global `##T`: all sessions until the creator disconnects) | Batch/procedure | Single statement |
| Stored | Not materialised (inlined into the query) | In **tempdb**, real table | In **tempdb** too (not "memory only" — a myth) | Inline |
| Statistics / indexes | — | **Yes**: statistics, any indexes | Limited (PK/unique, inline indexes), poor cardinality estimates (better in 2019 with deferred compilation) | — |
| Transactions | — | Participate in rollback | **Not affected by ROLLBACK** | — |
| Recursion | **Yes** (recursive CTE) | — | — | — |
| Best for | Readability, recursion, de-duplication with ROW_NUMBER | Large intermediate results reused many times, needs indexes | Small sets (< ~100 rows), TVPs | Simple one-off filters |

- *"CTE vs subquery performance?"* — usually **the same plan** (a non-recursive CTE is just a named subquery); CTEs win on readability and can
  be referenced multiple times in the same statement (but are re-evaluated each time). For heavy reuse, materialise into a temp table.
- *"Can we define nested CTEs?"* — you can define **multiple CTEs** in one `WITH`, separated by commas, and later ones can reference earlier ones;
  you can't put a `WITH` *inside* another CTE definition.
- *"Which do you prefer: JOINs, CTE or temp tables?"* — joins/CTEs for most queries; temp tables to break a complex query into steps with indexes/statistics when the optimiser struggles.
- **Local `#temp` vs global `##temp`**: local is visible to the creating session only and dropped when it ends; global is visible to all sessions
  and dropped when the creating session ends and no one uses it. Use global rarely (cross-session staging).

```sql
DECLARE @tv TABLE (Id INT);
CREATE TABLE #tt (Id INT);
BEGIN TRAN;
    INSERT INTO @tv VALUES (1);
    INSERT INTO #tt VALUES (1);
ROLLBACK;
SELECT (SELECT COUNT(*) FROM @tv) AS TableVariableRows,   -- 1 : table variables ignore ROLLBACK
       (SELECT COUNT(*) FROM #tt) AS TempTableRows;       -- 0
DROP TABLE #tt;
```
```sql
-- Multiple CTEs chained in one WITH
WITH Sales AS (SELECT * FROM (VALUES ('A',100),('B',300),('A',50)) v(Rep, Amount)),
     Totals AS (SELECT Rep, SUM(Amount) AS Total FROM Sales GROUP BY Rep)
SELECT Rep, Total FROM Totals WHERE Total > 120 ORDER BY Rep;   -- A 150 | B 300
```

---

## 12. Cursors

**Difficulty:** Easy · **Asked:** 6 times in the question bank

A cursor processes a result set **row by row** (`DECLARE CURSOR` → `OPEN` → `FETCH NEXT` loop → `CLOSE` → `DEALLOCATE`).
**Disadvantages:** slow (RBAR — row by agonising row), locks held longer, more tempdb/memory, verbose. **Alternatives:** set-based
`UPDATE ... FROM`/`MERGE`, window functions, `WHILE` loops over a key (still row-wise), or do it in the app. Use cursors only for genuinely
procedural tasks (e.g. calling an SP per row for admin scripts).

```sql
DECLARE @name SYSNAME, @n INT = 0;
DECLARE c CURSOR LOCAL FAST_FORWARD FOR SELECT TOP 3 name FROM sys.objects ORDER BY name;
OPEN c;
FETCH NEXT FROM c INTO @name;
WHILE @@FETCH_STATUS = 0
BEGIN
    SET @n += 1;
    FETCH NEXT FROM c INTO @name;
END
CLOSE c; DEALLOCATE c;
SELECT @n AS RowsProcessed;    -- 3
```

---

## 13. MERGE (upsert)

**Difficulty:** Medium · **Asked:** 8 times in the question bank

`MERGE` performs INSERT/UPDATE/DELETE in one statement by comparing a source to a target. *"MERGE vs INSERT?"* — MERGE synchronises (upsert);
INSERT only adds. Be careful: MERGE has had concurrency edge cases — use `HOLDLOCK` or separate `UPDATE` + `INSERT ... WHERE NOT EXISTS` under a transaction.

```sql
CREATE TABLE #Target (Id INT PRIMARY KEY, Price DECIMAL(10,2));
INSERT INTO #Target VALUES (1, 10), (2, 20), (3, 30);
MERGE #Target WITH (HOLDLOCK) AS t
USING (VALUES (2, 25.0), (4, 40.0)) AS s (Id, Price)
   ON t.Id = s.Id
WHEN MATCHED THEN UPDATE SET Price = s.Price
WHEN NOT MATCHED BY TARGET THEN INSERT (Id, Price) VALUES (s.Id, s.Price)
WHEN NOT MATCHED BY SOURCE AND t.Id = 3 THEN DELETE
OUTPUT $action AS Action, inserted.Id AS NewId, deleted.Id AS OldId;   -- UPDATE 2 | INSERT 4 | DELETE 3 (row order may vary)
SELECT Id, Price FROM #Target ORDER BY Id;                               -- 1 10 | 2 25 | 4 40
DROP TABLE #Target;
```

---

## 14. Subqueries and correlated subqueries

**Difficulty:** Medium · **Asked:** 2 times in the question bank

- **Subquery**: a query inside another (`WHERE DeptId IN (SELECT ...)`), evaluated once.
- **Correlated subquery**: references columns of the outer query, conceptually evaluated **per outer row** (`WHERE Salary > (SELECT AVG(Salary) FROM Employees e2 WHERE e2.DeptId = e1.DeptId)`).
  Often rewritten as a join/window function for performance.

---

## 15. Other objects and features they ask about

**Difficulty:** Medium · **Asked:** 21 times in the question bank

- **Computed columns**: `Total AS (Quantity * UnitPrice)`; `PERSISTED` stores the value and allows indexing.
- **IDENTITY vs SEQUENCE**: identity is per table; a `SEQUENCE` is a standalone object usable across tables (`NEXT VALUE FOR`), cacheable — good for
  "generate policy IDs sequentially without concurrency problems".
- **`SCOPE_IDENTITY()`** (last identity in the current scope — use this) vs `@@IDENTITY` (any scope, e.g. a trigger's insert) vs `IDENT_CURRENT('table')` (any session).
- **SQL Server Agent jobs** (asked "jobs in SQL Server"): scheduled tasks (backups, index maintenance, ETL). Azure SQL Database has no Agent → Elastic Jobs, Azure Automation, Functions/Logic Apps, Data Factory.
- **Linked servers**: query another server (`SELECT * FROM [Server].[Db].[dbo].[Table]` / `OPENQUERY`) via OLE DB/ODBC; distributed queries are slow and need MSDTC for transactions.
- **Exporting DB data to a file**: `bcp`, SSIS/Data Factory, `sqlcmd -o`, SSMS export wizard, app code streaming to CSV.
- **Partitioning a table**: split a large table into partitions by a key (e.g. `OrderDate` per month) via a partition function + scheme → partition elimination, fast archiving with `SWITCH`.
- **Isolated table / temporal tables**: `SYSTEM_VERSIONING` keeps full row history automatically.
- **Date queries**: `GETDATE()`, `SYSUTCDATETIME()`, `DATEADD`, `DATEDIFF`, `EOMONTH`, `FORMAT` (slow), `CAST(x AS DATE)`.
- **String functions**: `CONCAT`, `STRING_AGG` (2017+), `STRING_SPLIT`, `TRIM`, `SUBSTRING`, `CHARINDEX`, `REPLACE`.
- **"Collapse" in SQL** (asked) — not a T-SQL keyword; usually means grouping rows (`GROUP BY` + `STRING_AGG`) or the SSMS outline. Clarify what they mean.
- **SSRS** (one company): report types (tabular, matrix, chart, drill-down, **drill-through**, sub-reports, parameterised, linked); drill-through parameters are
  passed via *Action → Go to report* with parameter mappings; cascading parameters = parameter B's dataset filtered by parameter A; large exports
  → use paging, avoid Excel for millions of rows (Excel's limit is 1,048,576 rows) — export CSV or split, and push heavy aggregation into SQL.
