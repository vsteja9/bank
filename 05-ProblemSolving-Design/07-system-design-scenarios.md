# System Design and Scenario Questions

**Framework to answer any design question (say these steps out loud):**
1. **Clarify requirements** — functional (what it does) and non-functional (users, requests/sec, data size, latency, availability, security).
2. **Estimate** — rough numbers drive the design (e.g. 100M URLs × 500 bytes ≈ 50 GB).
3. **API design** — main endpoints and payloads.
4. **Data model** — entities, SQL vs NoSQL, indexes, partition keys.
5. **High-level components** — client → gateway → services → DB/cache/queue/storage; draw it.
6. **Deep dive** on the hard part (scaling, consistency, failure handling).
7. **Trade-offs, monitoring, security** — and what you'd do with more time.

The client in several rounds "kept looking for gaps until fully satisfied" — so cover **failure scenarios**: what if the DB is down,
the message is processed twice, the file is half-uploaded, the third-party API times out?

---

## 1. URL shortener (TinyURL)

**Difficulty:** Hard · **Asked:** 2 times in the question bank

- **Requirements**: create short URL for a long URL, redirect quickly, optional expiry/custom alias, analytics. Read-heavy (≈100 reads : 1 write).
- **API**: `POST /urls {longUrl, expiresAt?}` → `201 {shortUrl}`; `GET /{code}` → `301/302 Location: longUrl` (302 if you need click analytics on every hit, 301 lets browsers cache).
- **Key generation**: base62 (`[0-9a-zA-Z]`) of a unique ID → 7 chars = 62⁷ ≈ 3.5 trillion codes. Unique IDs from a DB sequence,
  a range allocator (each server leases a block of 10,000 IDs), or Snowflake IDs. Avoid "hash + check collision" at scale.
- **Storage**: key-value lookup by code → Cosmos DB/DynamoDB/Redis or a SQL table with a clustered PK on `Code`.
- **Scale reads**: Redis cache in front (cache-aside), CDN/edge for hot links; stateless redirect service behind a load balancer.
- **Analytics**: publish click events to a queue/Event Hub → aggregate asynchronously (never slow the redirect).

```csharp
Console.WriteLine(Base62.Encode(125));          // 21
Console.WriteLine(Base62.Encode(3_521_614_606_207)); // ZZZZZZZ  (largest 7-char code = 62^7 - 1)
Console.WriteLine(Base62.Decode("ZZZZZZZ"));    // 3521614606207

static class Base62
{
    const string Chars = "0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ";
    public static string Encode(long id)
    {
        if (id == 0) return "0";
        var sb = new System.Text.StringBuilder();
        while (id > 0) { sb.Insert(0, Chars[(int)(id % 62)]); id /= 62; }
        return sb.ToString();
    }
    public static long Decode(string code) => code.Aggregate(0L, (acc, c) => acc * 62 + Chars.IndexOf(c));
}
```

---

## 2. Bike rental system

**Difficulty:** Hard · **Asked:** 1 time in the question bank

- **Entities**: User, Station (location, capacity), Bike (status: Available/Rented/Maintenance, StationId), Rental (UserId, BikeId,
  StartStation, EndStation, StartTime, EndTime, Amount), Payment, PricingPlan.
- **Flows**: find bikes near me (geo query — SQL `geography` + spatial index, or Cosmos/Redis GEO), reserve/unlock (must be atomic —
  `UPDATE Bikes SET Status='Rented' WHERE Id=@id AND Status='Available'` and check rows affected = optimistic concurrency), end ride → compute price (Strategy for pricing plans) → payment.
- **Real-time**: bike IoT telemetry → IoT Hub/Event Hub → stream processing; SignalR to push availability to apps.
- **NFRs**: no double booking (concurrency control), payment idempotency, offline locks, peak-hour scaling.

---

## 3. Upload and process very large files (1 GB, 2 GB, 5 GB, 10 GB)

**Difficulty:** Hard · **Asked:** 7 times in the question bank

*Asked as: "upload a 2GB/5GB file in .NET Core", "send a 10 GB file from one location to another", "process a 1 GB file using Azure services",
"handle large files for users consuming", "how to stream a large file in a REST API".*

- **Don't buffer in memory or pass through your API**: issue a short-lived **SAS URL** and let the client upload **directly to Blob Storage**
  in blocks (Azure SDK uploads in parallel chunks, resumable). Your API only stores metadata.
- If it must go through the API: **stream** (`Request.BodyReader` / `MultipartReader`), disable buffering, raise limits
  (`[RequestSizeLimit]`, `KestrelServerOptions.Limits.MaxRequestBodySize`, `FormOptions.MultipartBodyLengthLimit`; IIS `maxAllowedContentLength`),
  write chunks straight to storage.
- **Chunked/resumable upload**: client splits into e.g. 8 MB chunks with index + checksum; server commits the block list at the end; retry only failed chunks.
- **Processing**: Blob-created event (Event Grid) → queue → Azure Function / container job processes the file **as a stream, line by line**
  (never `ReadAllText`), in batches (e.g. 1,000 rows → `SqlBulkCopy`). For huge jobs use Durable Functions fan-out/fan-in or Azure Batch / Data Factory.
- **Response codes**: `201 Created` (+ Location) when stored, `202 Accepted` when processing continues asynchronously, `413 Payload Too Large`,
  `415 Unsupported Media Type`, `500` only for unexpected errors.
- **Transfer between locations**: AzCopy / Data Factory copy activity / server-side copy (`StartCopyFromUri`) — not through your app.
- Validate type/size, virus-scan, check integrity (MD5/SHA-256), and keep the file private (SAS with expiry, managed identity).

---

## 4. Import lead-contacts from a CSV every morning (marketing admin → loan officers)

**Difficulty:** Hard · **Asked:** 7 times in the question bank

*Requirements from one company: admin imports a CSV that arrives every morning; contacts are assigned by employee id to loan officers;
each loan officer sees only their own contacts and can take notes/change status.*

- **Ingestion**: file lands in Blob (SFTP-enabled storage or upload UI) → Event Grid/timer → **Function** parses with a streaming CSV
  reader (CsvHelper), validates each row (FluentValidation), collects bad rows into an error report, bulk-inserts good rows into a staging
  table, then a set-based `MERGE` into `LeadContacts` (upsert by email/phone to avoid duplicates). Idempotent: record the file hash so re-runs don't double-import.
- **Assignment**: rule table (employeeId → loanOfficerId); assignment done in SQL set-based update, or round-robin if unassigned.
- **Authorisation**: JWT with role claims; **row-level filtering** — every query filters `WHERE LoanOfficerId = @currentUserId`
  (EF Core global query filter or SQL Server Row-Level Security); admins see all.
- **Notes/status**: `LeadNotes` table (LeadId, Note, CreatedBy, CreatedAt), status enum with history for audit.
- **Notify** officers (email/Teams) after import; dashboard of import results.

---

## 5. Show millions of records on a grid / page is slow

**Difficulty:** Hard · **Asked:** 2 times in the question bank

*Asked as: "millions of rows in DB and you want to show them on a grid", "load 10000 records into UI", "millions of records displayed and
page performance is slow — steps as a full-stack developer", "how would you handle millions of records coming from the DB?"*

- **Never send everything**: server-side **pagination** (OFFSET/FETCH or keyset), filtering, sorting in SQL with proper **indexes**.
- **Return only needed columns** (projection/DTO), `AsNoTracking`, compression (gzip/Brotli), caching of reference data.
- **UI**: virtualised grid/infinite scroll (react-window, AG Grid server-side row model), debounce filters, show skeletons.
- **Exports** of millions of rows: generate asynchronously in a background job, stream to a file in Blob, email/notify a download link (SAS).
- **Streaming** from API: `IAsyncEnumerable<T>` to avoid holding everything in memory.
- Measure first: browser dev tools (network/payload size), App Insights dependency timings, SQL execution plan.

---

## 6. Rate limiting / "handle only 1500 of 10,000 requests" / sudden traffic spikes

**Difficulty:** Hard · **Asked:** 5 times in the question bank

- **Rate limiter** at the gateway (APIM `rate-limit-by-key`) and in ASP.NET Core (`builder.Services.AddRateLimiter` — fixed window,
  sliding window, token bucket, concurrency limiters), returning **429 Too Many Requests** + `Retry-After`.
- **Queue-based load levelling**: accept requests into a queue (202 Accepted) and process at the rate the backend can handle; scale
  consumers with the queue length (KEDA / Functions scale controller).
- **Throttling** protects both security (brute force, DoS) and performance (fair use).
- **Seasonal peaks**: autoscale rules (CPU/queue length/schedule-based scale-out before the sale), cache aggressively, pre-warm instances.

---

## 7. Long-running work and progress updates

**Difficulty:** Hard · **Asked:** 9 times in the question bank

*Asked as: "process takes 30 minutes — your approach?", "long-running external APIs, update the user with progress",
"user starts a long process and moves to another page", "notify users when report download is complete".*

- Return **202 Accepted** with a `Location: /jobs/{id}` status URL immediately; do the work in a background worker
  (`BackgroundService` + `Channel`, Hangfire, Azure Function / Durable Function, container job) via a queue.
- Client polls the status endpoint, or receives push updates via **SignalR**/WebSockets, or an email/push notification with a link.
- Persist job state (Pending/Running/Completed/Failed + percent) so it survives restarts; make the job idempotent and resumable;
  support cancellation (`CancellationToken`).
- Durable Functions **async HTTP API pattern** gives you the status endpoint for free.

---

## 8. Records whose type maps to a file type → write to file, then mark processed

**Difficulty:** Hard · **Asked:** 1 time in the question bank

*(Client round, "keep finding loopholes" style.)* Design:
- A **scheduler/worker** pulls unprocessed records in **batches** (`TOP (500) ... WITH (UPDLOCK, READPAST)` or a status column
  `Pending → InProgress` claimed atomically) so multiple workers don't take the same rows.
- **Strategy per file type** (`IFileWriter` for CSV/JSON/XML/PDF) chosen by a factory — new types don't change the worker (OCP).
- Write to a **temp file then rename/commit** (atomic), then update status to `Processed` in the same unit of work as recording the
  output file path; if the write succeeds but the DB update fails, the retry must be **idempotent** (deterministic file name, overwrite or check existence).
- Failures: retry with backoff, after N attempts mark `Failed` + reason (poison/dead-letter), alert. Logging with record id.
- Scale: partition by type or id range; queue-based fan-out for high volume. Observability: counts per status on a dashboard.

---

## 9. Extract data from many uploaded documents (e.g. resumes)

**Difficulty:** Hard · **Asked:** 6 times in the question bank

Upload to Blob → event → queue → worker calls **Azure AI Document Intelligence** (prebuilt/custom models) or an **LLM with structured
output** (JSON schema: name, address, experience, skills) → validate → store in SQL/Cosmos + search index (Azure AI Search) → notify.
Parallelise per document, retry transient failures, keep the original file, human review for low-confidence fields, mask PII in logs.

---

## 10. E-commerce: product, inventory, payment services; caching/session across many servers

**Difficulty:** Hard · **Asked:** 5 times in the question bank

- Services: Catalog (read-heavy, cache + search index), Inventory (strong consistency for stock reservation), Orders, Payment
  (idempotent, provider adapters), Notification. Saga for checkout: reserve stock → charge payment → confirm order; compensate on failure.
- **State across nodes** (asked: "multiple servers — how to handle caching/session?"): keep servers **stateless**; store session/cart in a
  **distributed cache** (Redis via `IDistributedCache`) or the DB; JWT for identity; **sticky sessions** (session affinity / ARR affinity)
  only as a last resort — it hurts load balancing and failover. Alternatives to Redis: SQL Server distributed cache, NCache, Memcached, cookies (small, signed data).
- Cache-aside for catalog with TTL + invalidation events on price change; CDN for images.
- *"What performance issue do we fetch if we use cache, session or Redis?"* — stale data, cache stampede (many misses at once → lock or
  `GetOrCreate` with a semaphore / `HybridCache` in .NET 9), large session objects increase latency, network hop to Redis, memory
  pressure/eviction, serialisation cost, Redis as a single point of failure if not clustered.

---

## 11. Database design exercises

**Difficulty:** Medium · **Asked:** 3 times in the question bank

*Asked as: "Author and Books tables", "design DB for teacher, student, courses", "schema for many-to-many", "Student/Department/Subject report".*
Full SQL with keys is in [04-SQL/04-database-design-nosql.md](../04-SQL/04-database-design-nosql.md). Short version:
- One-to-many: `Books.AuthorId → Authors.Id` (FK on the "many" side).
- Many-to-many: a **junction table** `Enrollments(StudentId, CourseId, PRIMARY KEY(StudentId, CourseId))` with FKs to both sides.
- One-to-one: FK that is also unique/PK on the dependent table.

---

## 12. Misc scenario one-liners

**Difficulty:** Medium · **Asked:** 12 times in the question bank

| Scenario | Answer |
|---|---|
| Change domain from `xxx.com` to `y.x.com` | DNS: add a CNAME/A record for the subdomain, bind the custom domain + TLS certificate on App Service/Front Door, 301-redirect the old host. |
| Two systems: legacy expects XML, new expects JSON, one API | Content negotiation: client sends `Accept: application/xml` or `application/json`; add `AddXmlSerializerFormatters()`. |
| API depends on another team's API that is down/not ready | Agree on the contract (OpenAPI), mock it (WireMock.Net, Postman mock server, a fake `IClient` implementation), feature flag, circuit breaker + fallback in prod. |
| A user deleted from the backend while still logged in | Short-lived access tokens + refresh tokens that are revoked; check a "user active/security stamp" on refresh; for immediate effect keep a token deny-list or validate against the user store on sensitive operations. |
| Secrets in code | Never; use Key Vault + managed identity, user-secrets locally, pipeline secret variables. |
| Account balance low — exception or validation? | Validation/result object — it's an expected business outcome, not exceptional. Exceptions are for unexpected failures. |
| Simultaneous withdrawals from the same account | Single atomic `UPDATE ... SET Balance = Balance - @amt WHERE Id=@id AND Balance >= @amt` and check rows affected; or optimistic concurrency (rowversion); or `SERIALIZABLE`/`UPDLOCK` in a transaction. |
| Update API while a delete API runs on the same record | Optimistic concurrency with a `rowversion`/ETag: `If-Match` header → 412 Precondition Failed if changed; PUT on a deleted record → 404 (or 409). |
