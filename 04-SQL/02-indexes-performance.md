# Indexes, Execution Plans and SQL Performance Tuning

"Indexes" and "how do you optimise a slow query / stored procedure" were asked by more companies than any other SQL topic.

---

## 1. What is an index and how does it make search faster?

**Difficulty:** Easy · **Asked:** 26 times in the question bank

An index is a separate, **sorted B+ tree** structure on one or more columns that lets SQL Server **seek** directly to matching rows instead
of **scanning** every row — like a book's index vs reading every page. Search goes root page → intermediate pages → leaf page in
O(log n) page reads (a table with millions of rows is typically 3–4 levels deep).

**Structure ("indexes inside: structure and traversing", "internal algorithm of a clustered index"):**
- **Root** and **intermediate (non-leaf) pages** hold key values + pointers to the next level.
- **Leaf pages** hold either the **data rows themselves** (clustered index) or the **key + a row locator** (non-clustered index).
- Leaf pages are a **doubly linked list** in key order → efficient range scans (`BETWEEN`, `ORDER BY`).
- Pages are 8 KB; rows inserted into a full page cause a **page split** (fragmentation).

---

## 2. Clustered vs non-clustered index (asked by almost everyone)

**Difficulty:** Medium · **Asked:** 20 times in the question bank

| | Clustered | Non-clustered |
|---|---|---|
| What it is | The table data itself, **physically ordered** by the key (leaf = data rows) | Separate structure; leaf = key + **row locator** (the clustered key, or a RID for heaps) |
| How many per table | **One** (data can be sorted only one way) | Up to **999** |
| Default | Created by the PRIMARY KEY (unless specified otherwise) | Created by UNIQUE constraints; manually |
| Lookup | Direct | Seek in the index, then a **key lookup** into the clustered index for columns not in the index (unless covering) |
| Best for | Range queries, ORDER BY on the key, frequently used unique, narrow, ever-increasing key (INT IDENTITY, sequential) | Selective filters/joins on other columns |

- **Why only one clustered index?** Because it *is* the table's physical row order.
- **Can a clustered index have two columns?** Yes — a **composite** clustered key (e.g. `(CustomerId, OrderDate)`); still one clustered index.
- **Which is used for sorting, which for searching?** Both help searching; the clustered index gives the table's order (great for range/sort on its
  key); a non-clustered index also returns rows in its key order, so it can satisfy `ORDER BY` on its columns too.
- **Heap** = a table without a clustered index (rows unordered, RID locators).
- **Problems with clustered indexes:** a wide or random key (GUID `NEWID()`) → page splits/fragmentation, and every non-clustered index stores
  the clustered key (wide key = bigger indexes); updating the clustered key moves rows.
- **Problems with non-clustered indexes:** extra storage, slower INSERT/UPDATE/DELETE, key lookups if not covering, too many → optimizer
  confusion and write overhead.
- **"What happens if a table has 20 indexes?"** Reads may get faster, but **every insert/update/delete must update all 20** → slower writes,
  more locks/log, more storage, longer maintenance. *"Which operations do many non-clustered indexes slow down?"* → **INSERT, UPDATE, DELETE**
  (reads benefit). *"Can we index all columns?"* Technically yes (up to the limit) but it's a bad idea for that reason.
- *"Index improves SELECT on one column but…"* — the trade-off is always faster reads vs slower writes + space.

**How SQL Server finds a record using a clustered index:** start at the root page, compare the search key with the keys in the page to
pick the child pointer, repeat through intermediate levels, arrive at the leaf **data page** containing the row — a few page reads.

---

## 3. Other index types

**Difficulty:** Medium · **Asked:** 8 times in the question bank

| Type | Notes |
|---|---|
| **Composite (multi-column)** | Key on several columns; **column order matters** — usable for seeks on a **left prefix**: index `(UserId, CreatedDate)` helps `WHERE UserId = @u` and `WHERE UserId = @u AND CreatedDate > @d`, but **not** `WHERE CreatedDate > @d` alone. Put equality columns first, then range columns. "How composite key works in a single-column filter" → only if that column is the leading one. |
| **Covering index** | Contains every column a query needs (key + `INCLUDE` columns) → no key lookup. `CREATE INDEX IX ON Orders(CustomerId) INCLUDE (OrderDate, Total)`. |
| **Unique index** | Enforces uniqueness. |
| **Filtered index** | Index on a subset: `WHERE IsActive = 1` / `WHERE Phone IS NOT NULL` — smaller, faster. |
| **Columnstore** | Column-wise storage with heavy compression and batch-mode execution — **analytics/reporting/data warehouse** aggregations over millions of rows. Clustered or non-clustered columnstore. |
| **Full-text** | Word/phrase search in text (`CONTAINS`, `FREETEXT`) — for `LIKE '%word%'` style searches. |
| **XML / spatial** | Specialised. |
| **Indexed view** | Materialised view with a unique clustered index. |

---

## 4. When NOT to use indexes

**Difficulty:** Medium · **Asked:** 8 times in the question bank

Small tables (a scan is cheap), columns with **low selectivity** (Gender, IsActive — unless filtered), tables with very heavy writes and few
reads (logging/staging), columns rarely used in WHERE/JOIN/ORDER BY, very wide columns. *"Criteria to choose indexes?"* — columns in
WHERE/JOIN/ORDER BY/GROUP BY of frequent, important queries; high selectivity; narrow keys; check the query workload (Query Store, missing index DMVs).

**Check which indexes exist:** `EXEC sp_helpindex 'dbo.Orders';` or `SELECT * FROM sys.indexes WHERE object_id = OBJECT_ID('dbo.Orders');`.
**Index health (asked "how do you make sure an index is in good health?"):** fragmentation via `sys.dm_db_index_physical_stats`
(REORGANIZE at ~5–30 %, REBUILD above ~30 % — guidance, not law), **statistics** up to date (`UPDATE STATISTICS`, auto-update), unused indexes
(`sys.dm_db_index_usage_stats` — many writes, no seeks → drop), missing indexes (`sys.dm_db_missing_index_details`), duplicate/overlapping indexes.
Schedule maintenance (Ola Hallengren scripts, Agent/Elastic Jobs).

```sql
-- Demo: seek vs scan, covering index (look at the actual execution plan in SSMS: Ctrl+M)
CREATE TABLE #Orders (OrderId INT IDENTITY PRIMARY KEY, CustomerId INT, OrderDate DATE, Total DECIMAL(10,2), Notes CHAR(200));
INSERT INTO #Orders (CustomerId, OrderDate, Total, Notes)
SELECT TOP (50000) ABS(CHECKSUM(NEWID())) % 1000, DATEADD(DAY, -(ABS(CHECKSUM(NEWID())) % 365), '2025-12-31'), 100, 'x'
FROM sys.all_objects a CROSS JOIN sys.all_objects b;

SET STATISTICS IO ON;
SELECT OrderDate, Total FROM #Orders WHERE CustomerId = 42;                    -- Clustered Index SCAN: reads every page
CREATE INDEX IX_Orders_Customer ON #Orders(CustomerId) INCLUDE (OrderDate, Total);
SELECT OrderDate, Total FROM #Orders WHERE CustomerId = 42;                    -- Index SEEK on the covering index: a handful of reads
SET STATISTICS IO OFF;
DROP TABLE #Orders;
```

---

## 5. Index Seek vs Index Scan, and other execution-plan operators

**Difficulty:** Hard · **Asked:** 15 times in the question bank

- **Seek**: navigates the B-tree to the matching range — efficient for selective predicates.
- **Scan**: reads the whole index/table — fine for small tables or when most rows are needed; bad for selective queries.
- **Key Lookup (Bookmark lookup)**: after a non-clustered seek, fetch missing columns from the clustered index — expensive in a loop → make the index covering.
- **Table Scan**: scan of a heap.
- **Join operators**: **Nested Loops** (small outer input + indexed inner), **Hash Match** (large unsorted inputs; needs memory), **Merge Join** (both inputs sorted on the join key).
- **Sort**, **Spool**, **Parallelism** (exchange operators — "parallel query mechanism": SQL Server splits a big query across CPU cores when cost > *cost threshold for parallelism*, limited by MAXDOP).

**Estimated vs actual execution plan:** *estimated* is produced without running the query (optimizer's guesses); *actual* runs it and adds
real row counts, executions, memory grants, warnings. Big differences between estimated and actual rows = stale statistics / parameter sniffing / bad cardinality estimates.

**How the optimiser creates a plan:** parse → bind (resolve objects) → **optimise** (cost-based: uses statistics/cardinality estimates to
compare join orders, index choices, join algorithms) → plan is **cached** in the plan cache and reused for the same query shape/parameters.

**Red flags in an execution plan (asked):** table/index scans on large tables for selective queries, key lookups with high executions, big
estimated vs actual row differences, **implicit conversions** (warning icon — e.g. NVARCHAR parameter vs VARCHAR column), sorts and hash
joins spilling to tempdb (warnings), missing index suggestions, parallelism on small queries, nested loops over huge inputs, expensive
user-defined function calls, `CONVERT_IMPLICIT` in predicates.

---

## 6. How to optimise a slow query — step by step (the most common "scenario" question)

**Difficulty:** Hard · **Asked:** 65 times in the question bank

1. **Find it**: Query Store (top resource consumers, regressed queries), `sys.dm_exec_query_stats` + `sys.dm_exec_sql_text` (top CPU/duration),
   Extended Events / SQL Profiler, App Insights dependency calls, Azure SQL Query Performance Insight. *"How do you know poor-performing queries?"* → these.
2. **Measure**: `SET STATISTICS IO, TIME ON` (logical reads matter most), actual execution plan.
3. **Read the plan** for the red flags above.
4. **Fix the query**:
   - Select only needed columns (no `SELECT *`).
   - **Sargable** predicates — don't wrap indexed columns in functions: `WHERE YEAR(OrderDate) = 2024` → `WHERE OrderDate >= '2024-01-01' AND OrderDate < '2025-01-01'`;
     avoid leading-wildcard `LIKE '%abc'`, implicit conversions, `OR` across different columns (use `UNION ALL`), `ISNULL(col, ...) = ...`.
   - Replace cursors/loops with set-based logic; correlated subqueries → joins/window functions.
   - `EXISTS` instead of `COUNT(*) > 0`; `UNION ALL` instead of `UNION` when duplicates are impossible.
   - Filter early; avoid unnecessary `DISTINCT`/`ORDER BY`.
   - Paginate (`OFFSET/FETCH` or keyset).
5. **Fix indexing**: add/adjust covering or composite indexes (right column order), remove unused ones.
6. **Statistics**: update stale stats; consider filtered stats.
7. **Parameter sniffing**: plan compiled for an atypical parameter → `OPTION (RECOMPILE)`, `OPTIMIZE FOR`, local variables, plan forcing in Query Store.
8. **Concurrency**: check blocking/deadlocks (`sys.dm_exec_requests`, `sp_WhoIsActive`), shorten transactions, RCSI.
9. **Architecture**: caching, read replicas, partitioning/archiving, pre-aggregated tables, columnstore for analytics.
10. **Verify** with the same measurements and monitor.

**Quick hacks/high-level recommendations:** covering indexes for top queries, sargability, fetch less data, set-based ops, update statistics,
keep transactions short, avoid scalar UDFs in big SELECTs, use temp tables to break huge queries.
*"Two tables: one with 100 rows, one with millions — which first?"* — the optimizer decides join order by cost (you don't control it with
the FROM order); in principle you drive from the small/most selective input and seek into the big table via an index on the join key.
*"Improve a simple query with WHERE conditions"* → index on the filter columns (equality first, then range) + covering INCLUDEs.
*"Improve a query with multiple joins"* → indexes on join keys (FKs!), filter early, check join types/estimates, avoid joining to large tables
just to get one column, consider breaking it into temp tables.

---

## 7. Optimising stored procedures (asked very often)

**Difficulty:** Hard · **Asked:** 24 times in the question bank

- Same query techniques as above for each statement inside.
- **Find the slow statement in a 500-line SP**: actual execution plan (each statement's cost), `SET STATISTICS IO/TIME ON`, Query Store per
  statement, `sys.dm_exec_query_stats` filtered by `plan_handle` of the procedure, Extended Events `sp_statement_completed` with duration,
  or temporary timing logs (`SYSDATETIME()` differences) around sections.
- `SET NOCOUNT ON` (removes "rows affected" messages — less network chatter).
- Avoid cursors/RBAR; set-based operations; table-valued parameters for batches.
- Parameter sniffing fixes (`OPTION (RECOMPILE)` on volatile statements, `OPTIMIZE FOR UNKNOWN`).
- Temp tables over table variables for large intermediate results (statistics).
- Avoid dynamic SQL without `sp_executesql` parameters (plan cache bloat + injection).
- Keep transactions short; proper TRY/CATCH; schema-qualify objects (`dbo.`).
- Avoid `sp_` prefix for user procedures (SQL Server looks in master first).
- *"SP suddenly taking a long time"* → parameter sniffing / plan change (Query Store "Regressed queries" → force the previous plan), stale
  statistics after a big data load, blocking, missing index after a deployment, data growth, tempdb/IO pressure.
- **Finding bugs in SPs**: debugger in SSMS/Azure Data Studio (older versions), `PRINT`/`SELECT` debug output, TRY/CATCH with `ERROR_LINE()`,
  tSQLt unit tests, reviewing with sample data.

---

## 8. Database-side performance overview ("how do you manage performance issues at DB end?", "factors for a high-performance DB")

**Difficulty:** Hard · **Asked:** 6 times in the question bank

Good schema (normalised for OLTP, right data types, narrow keys), indexing strategy, query design, statistics/maintenance, appropriate
isolation (RCSI), connection pooling, caching in the app, partitioning, read replicas / scale-out, archiving, monitoring (Query Store,
alerts), right service tier (DTU/vCore, IOPS), tempdb configuration, and capacity testing.

**Replication** (asked as a production issue): copying data from a publisher to subscribers — snapshot, transactional (near real-time),
merge (bidirectional). Issues: latency, conflicts, schema-change handling. In Azure: **active geo-replication / failover groups** for HA/DR,
**read scale-out replicas** for reporting.

**Sharding** (asked "use sharding for large databases in system design"): horizontally split data across multiple databases by a **shard key**
(CustomerId, TenantId, region) so each shard holds a subset. Benefits: scale writes/storage beyond one server. Costs: cross-shard queries and
transactions are hard, rebalancing, choosing a key that avoids hot shards. Tools: Azure SQL Elastic Database tools, Cosmos DB/MongoDB do it automatically via partition/shard keys.
