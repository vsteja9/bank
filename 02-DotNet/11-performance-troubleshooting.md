# Performance and Production Troubleshooting

Scenario questions about slow APIs and production-only bugs appear in almost every company sheet.
(Behavioural/process side of production support is in [../07-Behavioral-Scenarios/02-production-support.md](../07-Behavioral-Scenarios/02-production-support.md).)

---

## 1. "The API / page is slow — how do you find and fix it?" (RCA with no prior knowledge of the app)

**Difficulty:** Hard · **Asked:** 34 times in the question bank

**Step 1 — Measure and localise (don't guess):**
- Reproduce and quantify: which endpoint/page, since when, for all users or some, p50/p95 latency, payload size.
- Browser **DevTools → Network/Performance**: is the time in the server (TTFB), download size, or front-end rendering/JS?
- **Application Insights** (or APM like Datadog): end-to-end transaction view → which **dependency** (SQL, HTTP, Redis) takes the time; failure rates; Live Metrics.
- Correlate with deployments, traffic spikes, data growth, infrastructure metrics (CPU, memory, DTU/vCore, thread pool, GC).

**Step 2 — Database (most common culprit):** capture the actual SQL (EF logging/`ToQueryString`, Query Store, Extended Events/Profiler),
look at the **execution plan** (scans, missing indexes, key lookups, bad estimates, parameter sniffing), N+1 queries, blocking/deadlocks,
returning too many rows/columns. Details in [../04-SQL/02-indexes-performance.md](../04-SQL/02-indexes-performance.md).

**Step 3 — Application code:** sync-over-async/thread-pool starvation, chatty calls in loops (call once and batch), missing caching, large
object allocations/GC pauses, serialising huge objects, lock contention, logging too much, exceptions used for control flow.
Tools: **dotnet-counters** (CPU, GC, thread pool queue, exceptions/sec), **dotnet-trace**/PerfView (CPU hotspots), **dotnet-dump** (hangs/memory),
Visual Studio Profiler, dotTrace/dotMemory, MiniProfiler, BenchmarkDotNet for micro-optimisations.

**Step 4 — Fix, verify, prevent:** fix the biggest bottleneck first, measure again, load test, add alerts/dashboards and a regression test.

**Example answer for "page response from 40 s to 20 s":** found via App Insights that 32 s was one SQL query → added a covering index and
removed an N+1 loop (40 queries → 1) → 6 s; added Redis cache for reference data and paging (return 50 rows not 10,000) → < 1 s;
scaled App Service plan only after code fixes.

---

## 2. API performance optimisation checklist ("best practices for API, DB side and server side")

**Difficulty:** Hard · **Asked:** 8 times in the question bank

**API / server side**
- Async I/O everywhere, `CancellationToken`, no `.Result`/`.Wait()`.
- **Pagination/filtering**, return DTO projections (only needed fields), avoid over-fetching.
- **Caching**: `IMemoryCache`/Redis/HybridCache, HTTP caching (ETag, Cache-Control), output caching, CDN for static assets.
- **Response compression** (Brotli/gzip: `AddResponseCompression`).
- `IHttpClientFactory` (connection reuse), parallel independent calls (`Task.WhenAll`), timeouts + circuit breakers.
- Offload long work to queues/background services (return 202).
- `System.Text.Json` source generators, avoid reflection-heavy code in hot paths, pool objects/buffers (`ArrayPool`).
- Minimal APIs / Native AOT for very hot microservices; keep the newest .NET runtime (each version brings free performance gains).
- Use HTTP/2 or HTTP/3, keep-alive.
- **Scale**: horizontal scale-out (stateless), autoscale rules, load balancer; scale up only when needed.

**DB side**
- Proper indexes (covering, composite in the right order), avoid `SELECT *`, sargable predicates (no functions on indexed columns).
- Set-based operations instead of cursors/row-by-row; batch inserts (`SqlBulkCopy`, EF `ExecuteUpdate/ExecuteDelete`, `AddRange`).
- `AsNoTracking`, compiled queries, `AsSplitQuery` for big includes, connection pooling (default on, keep connection strings identical).
- Read replicas for reporting, partitioning/archiving old data, caching.
- Keep transactions short; right isolation level (RCSI to reduce blocking).

**Front end** (see 01-React): bundle size, lazy loading, memoisation, virtualised lists, debounced search.

**"Which latest .NET features improve API performance?"** Native AOT, `HybridCache`, output caching, rate limiting, `FrozenDictionary`,
`SearchValues`, System.Text.Json source generation, PGO (dynamic profile-guided optimisation, on by default since .NET 8).

**"Check request and response time of an API"** — middleware with a `Stopwatch` (see the RequestTimingMiddleware in 06), `UseSerilogRequestLogging`,
App Insights request telemetry (duration automatically), `Server-Timing` header.

---

## 3. Handling large data

**Difficulty:** Hard · **Asked:** 10 times in the question bank

- **10M / millions of records** — never load all: stream (`IAsyncEnumerable`, `SqlDataReader`), page, process in batches (`Chunk(1000)`), use
  set-based SQL, bulk copy for inserts, archive cold data, async export jobs (see system design §5 in 05-ProblemSolving-Design).
- **50K records to process in one go** — batch them (e.g. 1,000 per batch) in a background job, bulk operations, parallelism with a limit
  (`Parallel.ForEachAsync` with `MaxDegreeOfParallelism`), idempotent + resumable (checkpoint processed IDs), progress reporting.
- **Insert into a table with millions of rows is slow** — too many/wide indexes (each insert updates every index), triggers, a random GUID
  clustered key (page splits → use sequential IDs / `NEWSEQUENTIALID()`), blocking, log growth; fix with bulk inserts, fewer indexes,
  partitioning, batching, check waits.
- **Continuous data coming to a POST endpoint** — accept quickly and enqueue (Service Bus/Event Hubs/Channel), process asynchronously in
  batches, rate-limit, scale consumers, return 202.

---

## 4. Production-only issues ("works in Dev/UAT but not in Prod")

**Difficulty:** Hard · **Asked:** 25 times in the question bank

Differences to check, in this order:
1. **Configuration/secrets**: connection strings, feature flags, app settings, Key Vault access, environment variable (`ASPNETCORE_ENVIRONMENT`).
2. **Data**: volume (queries that are fine with 1k rows die with 10M), data quality/edge cases, missing reference data.
3. **Infrastructure**: scale (multiple instances → in-memory state/cache/session issues, sticky sessions), network rules/firewalls/private
   endpoints, DNS, TLS certificates, time zones/culture, resource limits.
4. **Dependencies**: third-party API keys/quotas/endpoints differ, versions of packages/runtime.
5. **Concurrency & load**: race conditions and deadlocks appear only under real traffic.
6. **Permissions**: managed identity roles, SQL user permissions, file system access.

**How to investigate without access to debug prod:** logs + traces (App Insights search by user/operation ID), compare configuration,
enable more detailed logging temporarily (dynamic log levels), **memory dump/profiler on the instance** (App Service diagnostic tools),
reproduce with a copy of prod data (masked) in a staging slot, feature-flag a fix.

**"Only one client faces an issue (e.g. wrong GST amount) while all others are fine"** — it's data or configuration specific to that client:
compare their master data/tax configuration, region/culture/rounding settings, tenant-specific feature flags, browser/cache (ask for a HAR),
find their requests by user ID in logs and replay them in a test environment.

**"Yesterday the report worked, today it times out"** — what changed: deployment, data volume (month-end), statistics out of date/parameter
sniffing (a cached plan compiled for a small customer reused for a huge one), blocking by another job, index fragmentation, infrastructure
throttling (DTU limits). Check Query Store "regressed queries".

**"Day 1 fast, days 2–3 slow, then fast again (after restart?)"** — memory leak / cache growing until restart, thread-pool starvation,
connection pool exhaustion, scheduled jobs/backups competing for resources, log files filling the disk, statistics/plan changes.

**"A scheduled task runs fine the first hour, fails the second"** — previous run still holding a lock/file/connection (not disposed),
overlapping runs (add a distributed lock / "skip if running"), expired token cached from the first run, state left over in static fields.

**"Search API with 3–4 letters of first/last name is slow"** — `LIKE '%abc%'` can't use a normal index (leading wildcard) → use prefix
search `LIKE 'abc%'` with an index, full-text search, or a search engine (Azure AI Search/Elasticsearch), debounce on the UI, limit results, cache.

**"One user reads a table while another uploads Excel data into it — the reader is blocked"** — the upload's long transaction holds locks:
upload into a staging table and switch/merge in small batches, use **READ COMMITTED SNAPSHOT** (readers don't block on writers), shorter transactions.

**"API immediately stopped working — immediate and long-term solution"** — Immediate: check health/status, recent deployment → **rollback**
or swap slots back, restart/scale out, fail over to the secondary region, communicate status. Long-term: RCA (logs, dumps), fix + tests,
alerts that would have caught it earlier, health checks/auto-heal, post-mortem.

**"If the database is down, how do you handle production?"** Fail over (Azure SQL auto-failover group/geo-replica), serve cached/read-only
data where possible, queue writes, circuit breaker to fail fast with a friendly message, status page/communication, then RCA.

---

## 5. Memory / CPU diagnosis summary

**Difficulty:** Hard · **Asked:** 12 times in the question bank

| Symptom | Tool / approach |
|---|---|
| High CPU | `dotnet-trace collect` → open in PerfView/VS; App Service "CPU profiling"; look for hot loops, regex, serialization, sync spin |
| Memory growth / OOM | `dotnet-counters monitor` (GC heap, Gen2 size), `dotnet-dump collect` ×2 and compare, dotMemory/VS heap diff, `!gcroot` |
| Hang / slow requests | `dotnet-dump` → `clrstack -all`, `dumpasync`; thread pool queue length in counters; blocking `.Result` calls |
| Many exceptions | `dotnet-counters` exception rate, App Insights exceptions blade |
| Slow SQL | Query Store, execution plans, `sys.dm_exec_query_stats`, Extended Events, Database Watcher |
| RAM vs CPU starvation (vertical scaling question) | Watch memory % + GC/paging vs CPU % + thread pool; scale the resource that's saturated |
