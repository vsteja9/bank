# Database Design, Relationships and NoSQL (Cosmos DB, MongoDB, Redis, DynamoDB)

---

## 1. Relationships and schema design exercises

**Difficulty:** Medium · **Asked:** 10 times in the question bank

- **One-to-one**: `Users` ↔ `UserProfiles` — FK in the dependent table that is also its PK (or UNIQUE).
- **One-to-many**: `Authors` → `Books` — FK on the "many" side (`Books.AuthorId`).
- **Many-to-many**: `Students` ↔ `Courses` — a **junction (bridge) table** `Enrollments(StudentId, CourseId)` with a composite PK and two FKs;
  extra columns (EnrolledOn, Grade) live there.

*Asked as: "create tables for Author and Books", "design DB for teacher, student, courses", "how will you design the SQL schema for many-to-many",
"how to create many-to-many relationship tables".*

```sql
CREATE TABLE dbo.Authors (AuthorId INT IDENTITY PRIMARY KEY, Name NVARCHAR(100) NOT NULL);
CREATE TABLE dbo.Books (
    BookId INT IDENTITY PRIMARY KEY,
    Title NVARCHAR(200) NOT NULL,
    AuthorId INT NOT NULL CONSTRAINT FK_Books_Authors REFERENCES dbo.Authors(AuthorId),   -- one-to-many
    PublishedOn DATE NULL);
CREATE INDEX IX_Books_AuthorId ON dbo.Books(AuthorId);        -- always index foreign keys (joins + FK checks on delete)

CREATE TABLE dbo.Teachers (TeacherId INT IDENTITY PRIMARY KEY, Name NVARCHAR(100) NOT NULL);
CREATE TABLE dbo.Courses (
    CourseId INT IDENTITY PRIMARY KEY, Title NVARCHAR(100) NOT NULL,
    TeacherId INT NOT NULL REFERENCES dbo.Teachers(TeacherId));                           -- a course is taught by one teacher
CREATE TABLE dbo.Students (StudentId INT IDENTITY PRIMARY KEY, Name NVARCHAR(100) NOT NULL);
CREATE TABLE dbo.Enrollments (                                                             -- many-to-many junction
    StudentId INT NOT NULL REFERENCES dbo.Students(StudentId),
    CourseId  INT NOT NULL REFERENCES dbo.Courses(CourseId),
    EnrolledOn DATE NOT NULL DEFAULT CAST(GETDATE() AS DATE),
    Grade CHAR(2) NULL,
    CONSTRAINT PK_Enrollments PRIMARY KEY (StudentId, CourseId));

INSERT INTO dbo.Teachers (Name) VALUES (N'Dr. Rao');
INSERT INTO dbo.Courses (Title, TeacherId) VALUES (N'Databases', 1), (N'Algorithms', 1);
INSERT INTO dbo.Students (Name) VALUES (N'Asha'), (N'Ravi');
INSERT INTO dbo.Enrollments (StudentId, CourseId) VALUES (1, 1), (1, 2), (2, 1);

SELECT c.Title, COUNT(e.StudentId) AS Students, t.Name AS Teacher
FROM dbo.Courses c JOIN dbo.Teachers t ON t.TeacherId = c.TeacherId
LEFT JOIN dbo.Enrollments e ON e.CourseId = c.CourseId
GROUP BY c.Title, t.Name ORDER BY c.Title;                    -- Algorithms 1 | Databases 2
```

**Design checklist to talk through:** identify entities and relationships, keys (surrogate INT/BIGINT IDENTITY or sequential GUID), proper
data types and lengths, NOT NULL/defaults/CHECKs, FKs with indexes, normalise to 3NF then denormalise deliberately for reads, audit columns
(CreatedAt/By, ModifiedAt/By), soft delete flag if needed, rowversion for concurrency, naming conventions, expected volumes → indexes/partitioning.

**"IMEI database with annual refresh (IMEI, manufacturer, model, year)"** — load into a **staging table** with bulk insert, validate,
then switch it in (partition switch / `sp_rename` / synonym swap) for near-zero downtime; clustered key on IMEI (CHAR(15)); reference tables for
manufacturer/model; keep the previous year's table for rollback.

**"Approach for a database change" (asked "how to make a database change"):** script it (migration/DACPAC), review, make it
**backward compatible** (expand → migrate → contract: add new column, dual-write, backfill, switch reads, drop old later), test on a copy of prod,
deploy via pipeline with a backup and rollback script, monitor.

---

## 2. SQL vs NoSQL

**Difficulty:** Easy · **Asked:** 10 times in the question bank

| | Relational (SQL Server, PostgreSQL, Azure SQL) | NoSQL |
|---|---|---|
| Model | Tables, rows, fixed schema, joins | Document (Cosmos DB, MongoDB), key-value (Redis, DynamoDB), wide-column (Cassandra), graph (Neo4j, Gremlin) |
| Schema | Schema-on-write, strict | Flexible / schema-on-read |
| Transactions | Full ACID across tables | Usually per document/partition (multi-document transactions limited) |
| Scaling | Mostly vertical (+ read replicas, sharding is manual) | **Horizontal** by design (partitioning/sharding) |
| Queries | Powerful SQL, joins, aggregations | Optimised for access patterns known up front; joins limited |
| Consistency | Strong | Often tunable/eventual |
| Use | Financial data, orders, complex relationships, reporting | High-scale, low-latency, flexible/nested data, IoT, catalogs, user profiles, caching, sessions |

**Hierarchical/nested data — MongoDB vs SQL, which is faster to retrieve?** If the hierarchy is read **as a whole** (an order with its lines, a
product with attributes) a document DB returns it in **one read** without joins → faster. If you need to query across many documents/relations,
aggregate, or update shared data, SQL wins. Choose by **access pattern**.
**Elasticsearch vs MongoDB:** Elasticsearch = search engine (full-text, relevance scoring, log analytics); MongoDB = general-purpose document
database (system of record). Often used together.
**How to decide which DB for a microservice?** By its data shape and access patterns: relational for transactional consistency, document for
aggregates read/written together, key-value for cache/session, search engine for text search, time-series for metrics (polyglot persistence).

---

## 3. Azure Cosmos DB

**Difficulty:** Medium · **Asked:** 15 times in the question bank

- Globally distributed, multi-model NoSQL service (APIs: **NoSQL (core/SQL)**, MongoDB, Cassandra, Gremlin, Table, PostgreSQL), single-digit-ms
  latency SLAs, automatic indexing, multi-region writes, 5 **consistency levels**: Strong, Bounded Staleness, **Session** (default), Consistent Prefix, Eventual.
- **Structure:** Account → Database → **Container** (collection) → **Items** (JSON documents). Throughput in **RU/s** (Request Units) —
  provisioned (manual/autoscale) or serverless.
- **Partition key** (asked a lot): a property (e.g. `/customerId`, `/tenantId`) whose value decides the **logical partition**; logical partitions
  are spread across physical partitions. A good key has **high cardinality**, spreads **storage and requests evenly** (no hot partition),
  and appears in most queries' filters so they are **single-partition** queries (cross-partition queries cost more RUs). Logical partition limit: 20 GB.
  The partition key **can't be changed** after container creation (you'd migrate the data).
- **`id` vs partition key:** `id` is unique **within a logical partition**; the pair **(partition key, id)** uniquely identifies an item and enables
  the cheapest operation — a **point read** (`ReadItemAsync(id, new PartitionKey(pk))`, ~1 RU for 1 KB).
- **CRUD with the .NET SDK** (`Microsoft.Azure.Cosmos`):

```csharp
// no-run (NuGet: Microsoft.Azure.Cosmos)
var client = new CosmosClient(endpoint, new DefaultAzureCredential());        // managed identity, no keys
Container orders = client.GetContainer("shop", "orders");                     // partition key path: /customerId

await orders.CreateItemAsync(order, new PartitionKey(order.CustomerId));                       // Create
var read = await orders.ReadItemAsync<Order>(order.Id, new PartitionKey(order.CustomerId));     // Read (point read)
order.Status = "Shipped";
await orders.ReplaceItemAsync(order, order.Id, new PartitionKey(order.CustomerId));             // Update (or UpsertItemAsync / PatchItemAsync)
await orders.DeleteItemAsync<Order>(order.Id, new PartitionKey(order.CustomerId));              // Delete

var query = new QueryDefinition("SELECT * FROM c WHERE c.customerId = @c AND c.total > @t")
    .WithParameter("@c", customerId).WithParameter("@t", 100);
using var it = orders.GetItemQueryIterator<Order>(query, requestOptions: new QueryRequestOptions { PartitionKey = new PartitionKey(customerId) });
while (it.HasMoreResults) foreach (var o in await it.ReadNextAsync()) Console.WriteLine(o.Id);
```
- Other concepts: **change feed** (stream of changes → Azure Functions trigger, materialised views), TTL per item, stored procedures/triggers in
  JavaScript (single partition transactions), **transactional batch** (same partition key), optimistic concurrency with `_etag`, indexing policy.
- **Cosmos DB vs Azure SQL:** Cosmos for global distribution, massive scale, flexible JSON, predictable low latency by key; Azure SQL for relational
  integrity, complex queries/joins, reporting, multi-table ACID transactions. *"Why did you use Cosmos DB?"* — e.g. product catalogue/user profiles
  with varied attributes, high read volume by key, multi-region users.

---

## 4. MongoDB

**Difficulty:** Medium · **Asked:** 8 times in the question bank

Document database storing **BSON** documents in **collections**; flexible schema, secondary indexes, replica sets (HA), **sharding** (horizontal scale
by shard key). **Aggregation pipeline** (asked): a sequence of stages that transform documents — `$match` (filter), `$group` (aggregate), `$project`
(shape), `$sort`, `$lookup` (left join), `$unwind` (flatten arrays), `$limit` — like a SQL `SELECT … WHERE … GROUP BY … ORDER BY` written as a pipeline.

```javascript
// no-run
db.orders.aggregate([
  { $match: { status: "Completed" } },
  { $group: { _id: "$customerId", total: { $sum: "$amount" }, orders: { $sum: 1 } } },
  { $sort: { total: -1 } },
  { $limit: 3 }
])
```
**"Difference between MongoDB and SSMS"** — SSMS is SQL Server's management **tool**, not a database; compare MongoDB with SQL Server
(document vs relational, as in §2). MongoDB's GUI equivalent is MongoDB Compass.

---

## 5. Redis

**Difficulty:** Medium · **Asked:** 5 times in the question bank

In-memory key-value data store: strings, hashes, lists, sets, sorted sets, streams, pub/sub; optional persistence (RDB/AOF); TTL per key.
Uses: **distributed cache** (`IDistributedCache` / `StackExchange.Redis`), session store, rate-limit counters, leaderboards (sorted sets),
distributed locks (Redlock — carefully), pub/sub notifications, queues. **Azure Cache for Redis** (and its successor offering **Azure Managed Redis**).

**Issues with Redis caching (asked):** stale data/invalidation, cache stampede on expiry (lock or early refresh), big values slow the network,
eviction under memory pressure (`maxmemory-policy`), it's a network hop (still ~1 ms), single-threaded command processing (avoid `KEYS *`),
availability (use a clustered/zone-redundant tier), serialisation cost, security (TLS, access keys → Entra ID auth).

---

## 6. AWS DynamoDB (asked by two companies)

**Difficulty:** Medium · **Asked:** 4 times in the question bank

- Fully managed **serverless** key-value/document DB: no servers to manage, automatic scaling, pay per request (on-demand) or provisioned capacity —
  that is what *"serverless"* means here.
- Primary key: **partition key** alone, or **partition key + sort key** (composite).
- **LSI (Local Secondary Index):** same partition key, **different sort key**; must be defined **at table creation**; shares the partition's
  throughput; 10 GB limit per partition-key value (item collection); supports strongly consistent reads.
- **GSI (Global Secondary Index):** **different partition key (and optional sort key)**; can be added **any time**; its own throughput;
  eventually consistent reads only. **Why GSI more often than LSI?** Flexibility to query by a completely different attribute, can be created later,
  no 10 GB item-collection limit.
- **Why DynamoDB instead of SQL/MongoDB?** Predictable single-digit-ms latency at any scale, zero operations, native AWS integration (Lambda,
  Streams), pay-per-request — good for key-based access patterns (sessions, carts, IoT, user profiles); not for ad-hoc relational queries.

---

## 7. Other database questions

**Difficulty:** Medium · **Asked:** 17 times in the question bank

- **Types of Azure databases and when to use them:** Azure SQL Database (managed SQL Server, PaaS), Azure SQL Managed Instance (near 100% SQL Server
  compatibility for lift-and-shift — Agent, cross-DB queries), SQL Server on a VM (full control), Azure Database for PostgreSQL/MySQL, Cosmos DB
  (NoSQL, global), Azure Cache for Redis, Table Storage (cheap key-value), Azure Synapse/Fabric (analytics), Azure Data Explorer (logs/time series).
- **Azure SQL vs Data Lake for storing data:** SQL for structured transactional data queried by apps; Data Lake (ADLS Gen2) for large volumes of
  raw/semi-structured files for analytics/ML (cheap storage, schema-on-read).
- **IndexedDB** (asked in a front-end context): the browser's built-in transactional object store for large client-side data (offline apps) —
  not related to SQL indexes.
- **Migrating on-prem SQL to Azure — verify everything moved (tables, SPs, views) and backups:** use **Azure Database Migration Service** /
  Azure Data Studio migration extension / DMA assessment; verify with schema compare (SSDT/`sqlpackage`), object counts from `sys.objects` by type on
  both sides, row counts per table, checksums (`CHECKSUM_AGG`) on key tables, run application smoke tests; take full backups (and log backups) before,
  keep the source read-only during cutover, and test restore.
- **Oracle → SQL Server migration issues:** data type differences (NUMBER, DATE with time, VARCHAR2), sequences vs IDENTITY, PL/SQL → T-SQL rewrite
  (packages, cursors, exceptions), empty string = NULL in Oracle, case sensitivity/collation, `ROWNUM` → `TOP`/`ROW_NUMBER`, outer join `(+)` syntax;
  tool: **SSMA (SQL Server Migration Assistant) for Oracle**.
- **PostgreSQL basics:** open-source relational DB; `SERIAL`/`IDENTITY`, rich types (JSONB, arrays), `LIMIT/OFFSET`, `ILIKE`, MVCC concurrency, extensions
  (PostGIS); in .NET use **Npgsql** (+ EF Core provider).
- **Do's and don'ts with SQL Server for the team:** do — parameterise queries, index FKs, use proper types, keep transactions short, review execution
  plans, use migrations/source control for schema, least-privilege logins, backups tested; don't — `SELECT *`, `NOLOCK` everywhere, cursors for set
  operations, functions on indexed columns in WHERE, business logic in triggers, storing files/large blobs in tables, `sa` logins in apps.
