# Transactions, ACID, Isolation Levels, Locking and Deadlocks

---

## 1. Transaction and ACID

**Difficulty:** Easy · **Asked:** 45 times in the question bank

A **transaction** is a unit of work that either **completes entirely or not at all** (e.g. debit one account and credit another).

| Property | Meaning | Example |
|---|---|---|
| **Atomicity** | All statements succeed or all are rolled back | Debit without credit can't happen |
| **Consistency** | Moves the DB from one valid state to another (constraints, FKs, rules hold) | Balance can't go negative if a CHECK forbids it |
| **Isolation** | Concurrent transactions don't see each other's partial work (degree set by the isolation level) | Another user doesn't see the debit before the credit |
| **Durability** | Once committed, it survives crashes (write-ahead **transaction log**) | Power failure after COMMIT keeps the transfer |

*"How and where do you use ACID in programming?"* — wrap multi-statement changes that must succeed together (order + order lines + stock
update) in one transaction: `SaveChanges`, `BeginTransaction`, `TransactionScope`, or `BEGIN TRAN` in SQL.
*"How do you understand a SQL Server transaction from a .NET perspective?"* — a `SqlTransaction`/`DbTransaction` bound to an open connection;
every command must be enlisted in it; commit/rollback explicitly; `using` disposes (and rolls back if not committed).

**Syntax:**
```sql
CREATE TABLE #Acc (Id INT PRIMARY KEY, Balance DECIMAL(10,2) CHECK (Balance >= 0));
INSERT INTO #Acc VALUES (1, 100), (2, 50);

BEGIN TRY
    BEGIN TRANSACTION;
        UPDATE #Acc SET Balance = Balance - 500 WHERE Id = 1;   -- violates the CHECK -> error
        UPDATE #Acc SET Balance = Balance + 500 WHERE Id = 2;
    COMMIT TRANSACTION;
END TRY
BEGIN CATCH
    IF @@TRANCOUNT > 0 ROLLBACK TRANSACTION;
    SELECT ERROR_NUMBER() AS ErrNo, ERROR_LINE() AS ErrLine, ERROR_MESSAGE() AS Msg;   -- 547 CHECK constraint conflict
END CATCH;
SELECT Id, Balance FROM #Acc ORDER BY Id;   -- 1 100 | 2 50 : nothing changed
DROP TABLE #Acc;
```
`SET XACT_ABORT ON` makes SQL Server roll back the whole transaction on most runtime errors automatically — recommended in procedures.

**Nested procedures (asked: "SP1 has a transaction and calls SP2; if SP2 fails how do we know where and roll back?"):** SQL Server has no real
nested transactions — `@@TRANCOUNT` just increments; a `ROLLBACK` anywhere rolls back **everything** to the outermost `BEGIN TRAN`.
Pattern: SP2 uses TRY/CATCH and **re-throws** (`THROW;`) — SP1's CATCH rolls back and logs `ERROR_PROCEDURE()`, `ERROR_LINE()`, `ERROR_MESSAGE()`
which identify that SP2 failed. Use `SAVE TRANSACTION name` + `ROLLBACK TRANSACTION name` for partial rollback inside one transaction.

```sql
CREATE PROCEDURE dbo.Sp2 AS
BEGIN
    SET NOCOUNT ON;
    BEGIN TRY
        SELECT 1 / 0;                               -- fails
    END TRY
    BEGIN CATCH
        THROW;                                      -- re-throw with original details
    END CATCH
END
```
```sql
CREATE PROCEDURE dbo.Sp1 AS
BEGIN
    SET NOCOUNT ON; SET XACT_ABORT ON;
    BEGIN TRY
        BEGIN TRAN;
            EXEC dbo.Sp2;
        COMMIT;
    END TRY
    BEGIN CATCH
        IF @@TRANCOUNT > 0 ROLLBACK;
        SELECT ERROR_PROCEDURE() AS FailedIn, ERROR_NUMBER() AS ErrNo, ERROR_MESSAGE() AS Msg;   -- Sp2 | 8134 | Divide by zero...
    END CATCH
END
```
```sql
EXEC dbo.Sp1;
DROP PROCEDURE dbo.Sp1; DROP PROCEDURE dbo.Sp2;
```

---

## 2. Concurrency problems

**Difficulty:** Medium · **Asked:** 1 time in the question bank

| Problem | What happens |
|---|---|
| **Dirty read** | Reading another transaction's **uncommitted** change, which may later roll back |
| **Non-repeatable read** | Reading the same row twice in one transaction gives different values (someone updated it in between) |
| **Phantom read** | Re-running a range query returns new/missing rows (someone inserted/deleted in the range) |
| **Lost update** | Two transactions read, then both write — the second overwrites the first |

**Why do isolation levels exist?** To let you choose the trade-off between **consistency** (fewer anomalies) and **concurrency/performance** (fewer locks/blocking).

---

## 3. Isolation levels (SQL Server)

**Difficulty:** Hard · **Asked:** 11 times in the question bank

| Level | Dirty read | Non-repeatable | Phantom | How |
|---|---|---|---|---|
| **READ UNCOMMITTED** (= `NOLOCK`) | ✅ possible | ✅ | ✅ | No shared locks |
| **READ COMMITTED** (**default**) | ❌ | ✅ | ✅ | Shared locks released after each read |
| **REPEATABLE READ** | ❌ | ❌ | ✅ | Shared locks held until the end of the transaction |
| **SERIALIZABLE** | ❌ | ❌ | ❌ | Range locks — as if transactions ran one after another; most blocking |
| **SNAPSHOT** | ❌ | ❌ | ❌ | **Row versioning** in tempdb — readers see the data as of the transaction start; no read locks; update conflicts error out |
| **READ COMMITTED SNAPSHOT (RCSI)** | ❌ | ✅ | ✅ | DB option: READ COMMITTED using versioning → **readers don't block writers and writers don't block readers** (default in Azure SQL Database) |

`SET TRANSACTION ISOLATION LEVEL SERIALIZABLE;` applies to the **current session/connection** (until changed) — not the whole application.
From .NET: `connection.BeginTransaction(IsolationLevel.Snapshot)` or `TransactionScope` options apply to that transaction only.
**`WITH (NOLOCK)`** — fast but can return dirty, duplicated or missing rows; avoid for anything that must be correct; prefer RCSI.

---

## 4. Locks, blocking, deadlocks

**Difficulty:** Hard · **Asked:** 8 times in the question bank

- **Lock types/modes:** Shared (S, reads), Exclusive (X, writes), Update (U, read-then-write to prevent conversion deadlocks), Intent (IS/IX at
  higher levels), Schema locks. **Granularity:** row → page → table (lock **escalation** when a statement takes thousands of row locks).
- **Blocking**: a transaction waits for a lock held by another — normal but bad when long. Find it with `sys.dm_exec_requests` (`blocking_session_id`), `sp_who2`, `sp_WhoIsActive`.
- **Deadlock**: two (or more) transactions each hold a lock the other needs → circular wait. SQL Server's **deadlock monitor** detects it
  and kills one as the **victim** (error **1205**), rolling it back; the app should **retry**.

**Classic deadlock:** T1 updates Accounts row 1 then row 2; T2 updates row 2 then row 1.

**How to find deadlocks:** `system_health` Extended Events session (deadlock graph XML), trace flag 1222 (older), Azure SQL "Deadlocks" in
Query Performance Insight / Intelligent Insights, SQL Profiler deadlock graph event.
**How to prevent/minimise:** access objects in the **same order** in all code paths, keep transactions **short** (no user interaction or
HTTP calls inside), proper **indexes** (fewer rows scanned/locked), use **RCSI/SNAPSHOT** so reads don't take shared locks, lower isolation
where safe, `UPDLOCK` hint to take the update lock up front in read-then-update patterns, batch large updates, and **retry on 1205** in the application.

**Two users withdraw from the same account at the same instant (asked):** make it atomic and conditional:
```sql
CREATE TABLE #Account (Id INT PRIMARY KEY, Balance DECIMAL(10,2));
INSERT INTO #Account VALUES (1, 100);
DECLARE @amount DECIMAL(10,2) = 80;
UPDATE #Account SET Balance = Balance - @amount WHERE Id = 1 AND Balance >= @amount;   -- check + change in ONE statement
SELECT @@ROWCOUNT AS FirstWithdrawal;    -- 1 : succeeded
UPDATE #Account SET Balance = Balance - @amount WHERE Id = 1 AND Balance >= @amount;   -- a concurrent second attempt
SELECT @@ROWCOUNT AS SecondWithdrawal;   -- 0 : insufficient funds, no negative balance
DROP TABLE #Account;
```
The row's exclusive lock serialises the two updates; the `WHERE Balance >= @amount` condition is re-evaluated by the second one. Alternatives:
optimistic concurrency with a `rowversion` column (`WHERE Id = @id AND RowVersion = @originalVersion`) → 0 rows = conflict → retry/409.

---

## 5. Optimistic vs pessimistic concurrency

**Difficulty:** Medium · **Asked:** 0 times in the question bank

- **Pessimistic**: lock the data while working on it (`SELECT ... WITH (UPDLOCK, HOLDLOCK)`, SERIALIZABLE) — safe, but reduces concurrency.
- **Optimistic**: don't lock; detect conflicts at write time with a version (`rowversion`/timestamp, ETag) — better for web apps where conflicts are rare.
  EF Core: `[Timestamp]` → `DbUpdateConcurrencyException`. Web API: `ETag` + `If-Match` → `412 Precondition Failed`.

---

## 6. Distributed transactions

**Difficulty:** Hard · **Asked:** 5 times in the question bank

- **Within one SQL Server**: normal transactions across databases on the same instance.
- **Across servers/resources** (two databases, DB + MSMQ): **MSDTC** with **two-phase commit** (prepare → commit). `TransactionScope` escalates to a
  distributed transaction when a second durable resource joins. Slow, locks held longer, MSDTC configuration headaches; Azure SQL supports
  **elastic transactions** only between Azure SQL databases.
- **Across microservices**: avoid distributed transactions entirely → **Saga** (compensating actions) + **Transactional Outbox** + idempotent
  consumers, accepting eventual consistency. See [../05-ProblemSolving-Design/06-architecture-microservices.md](../05-ProblemSolving-Design/06-architecture-microservices.md).

**`TransactionScope` in Web API** (asked): `using var scope = new TransactionScope(TransactionScopeAsyncFlowOption.Enabled);` wraps all ADO.NET/EF
work in an ambient transaction, `scope.Complete()` commits; must enable async flow when awaiting inside; beware escalation to distributed transactions.

---

## 7. Detecting changes and reacting in .NET (asked: "if changes happen in the DB, how does .NET know and log them?")

**Difficulty:** Hard · **Asked:** 2 times in the question bank

- **SqlDependency / query notifications** (Service Broker) — push notification when a query's result changes (cache invalidation).
- **Change Tracking** (which rows changed, lightweight) or **Change Data Capture** (full before/after history from the log) → poll from a background service.
- **Triggers** writing to an audit/outbox table → a worker publishes events.
- **Temporal tables** for history.
- **CDC + Debezium** to stream changes into Kafka/Event Hubs; **Cosmos DB change feed** for NoSQL.
