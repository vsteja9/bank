# Async/Await, Tasks, Threads and Concurrency

One of the most-asked areas. Know the **definitions**, the **differences**, and be able to **predict output** of small async programs.

---

## 1. Definitions

**Difficulty:** Medium · **Asked:** 26 times in the question bank

| Term | Meaning |
|---|---|
| **Process** | A running program with its own memory space; contains one or more threads. |
| **Thread** | An OS-scheduled path of execution inside a process; has its own stack; shares the heap with other threads. |
| **ThreadPool** | A pool of reusable worker threads managed by the CLR — avoids the cost (~1 MB stack + OS call) of creating threads; grows with hill-climbing. |
| **Task** | A **promise of work/result** (TPL). Usually runs on ThreadPool threads, but an I/O-bound task may use **no thread** while waiting. |
| **async/await** | Language feature to write **non-blocking** code sequentially; the compiler builds a state machine. |
| **Concurrency** | Dealing with many things at once (interleaving) — e.g. a server handling 1000 requests on a few threads. |
| **Parallelism** | Doing many things **at the same instant** on multiple cores — CPU-bound work split across cores. |
| **Multithreading** | Using several threads — a means to achieve either. |
| **Asynchronous** | Not blocking the caller while waiting (I/O). Async ≠ parallel ≠ new thread. |

**Process vs thread:** processes are isolated (separate memory, crash doesn't affect others, expensive IPC); threads share memory (cheap
communication, but need synchronisation). **IPC mechanisms:** named pipes, sockets, shared memory/memory-mapped files, message queues, gRPC.

---

## 2. Thread vs Task (asked in depth)

**Difficulty:** Medium · **Asked:** 35 times in the question bank

| | `Thread` | `Task` |
|---|---|---|
| Abstraction | Low-level OS thread | High-level unit of work |
| Creation cost | Expensive (dedicated thread + stack) | Cheap (ThreadPool, or none for I/O) |
| Return value | No (use shared state) | `Task<T>` has a result |
| Exceptions | Unhandled → **crashes the process** | Captured in the task, rethrown on `await` |
| Composition | Manual `Join` | `await`, `WhenAll`, `WhenAny`, `ContinueWith` |
| Cancellation | Manual flags | `CancellationToken` built in |
| Managed by | The OS scheduler | The **TaskScheduler** (ThreadPool) — who manages tasks vs threads |
| Use | Long-running dedicated work (or `TaskCreationOptions.LongRunning`), STA threads, thread priority | Almost everything else |

**`Task` vs `ValueTask`:** `ValueTask<T>` is a struct that avoids allocating a `Task` when the result is often available **synchronously**
(cache hit). Rules: await it **once**, don't await concurrently, don't `.Result` before completion. Use only in hot paths where profiling shows allocations matter.

**Thread starvation:** all ThreadPool threads are blocked (sync-over-async `.Result`, `Thread.Sleep`, blocking I/O) so new work waits;
the pool grows slowly (~1–2 threads/sec) → requests time out. **Avoid** by going async all the way, never blocking on tasks, using
`Task.Run` only for CPU work. Diagnose with `dotnet-counters` (ThreadPool queue length) and dumps.

---

## 3. How async/await works

**Difficulty:** Hard · **Asked:** 157 times in the question bank

- `async` lets a method use `await`; it returns `Task`, `Task<T>`, `ValueTask`, `IAsyncEnumerable<T>` or `void` (events only).
- At an `await` on an incomplete task the method **returns to its caller** immediately, registering a continuation. **No thread is blocked
  while waiting for I/O** — the OS signals completion via I/O completion ports; then the rest of the method resumes (on the captured
  `SynchronizationContext` if any — UI thread — otherwise on a ThreadPool thread).
- The compiler turns the method into a **state machine** (`IAsyncStateMachine`) with one state per `await`.
- **Does async create a new thread?** No. **Does await block the thread?** No — that's the point. **Does async/await make code run in
  parallel by default?** No; sequential awaits run one after another.
- **Return types of async methods:** `Task`, `Task<T>`, `ValueTask`, `ValueTask<T>`, `void`, `IAsyncEnumerable<T>`.
- **What happens if we don't await an async method?** It still starts and runs, but the caller doesn't wait; exceptions are unobserved
  (lost), and the work may be cut off (e.g. when the request ends). The compiler warns CS4014.
- **`async void`**: exceptions can't be caught by the caller and crash the process; the caller can't await it. Only for event handlers.

### Benefits (why use async)
Scalability of servers (threads are freed while waiting → more requests per server), responsive UIs (UI thread not blocked), efficient I/O.
**When there is only one request, is async better?** Latency is about the same (tiny overhead); the benefit is **throughput under load**.

### When NOT to use async / drawbacks (asked)
- **CPU-bound** work gets no benefit from `async` alone — it still uses a thread. In ASP.NET Core don't wrap CPU work in `Task.Run` just to
  look async (it only moves work to another pool thread). Use parallelism (`Parallel.For`) or a background queue for heavy CPU work.
- Small overhead (state machine allocation), harder debugging/stack traces, "async all the way" spreads through call chains, risk of
  deadlocks when mixed with blocking calls.

### I/O-bound vs CPU-bound
- **I/O-bound**: waiting on DB, HTTP, disk, queues → `async/await`, no extra thread.
- **CPU-bound**: calculations, image processing, compression → `Parallel.For/ForEach`, PLINQ, `Task.Run` (in UI apps), more cores.

---

## 4. Parallel calls, WhenAll, WaitAll, WhenAny

**Difficulty:** Medium · **Asked:** 35 times in the question bank

```csharp
var sw = System.Diagnostics.Stopwatch.StartNew();
string a = await GetAsync("A", 500);
string b = await GetAsync("B", 500);                   // sequential: ~1000 ms
Console.WriteLine($"sequential {a}{b} ~{sw.ElapsedMilliseconds / 100 * 100} ms");

sw.Restart();
Task<string> ta = GetAsync("A", 500);                  // both started immediately
Task<string> tb = GetAsync("B", 500);
string[] both = await Task.WhenAll(ta, tb);            // parallel: ~500 ms
Console.WriteLine($"parallel {string.Concat(both)} ~{sw.ElapsedMilliseconds / 100 * 100} ms");

Task<string> first = await Task.WhenAny(GetAsync("slow", 800), GetAsync("fast", 100));
Console.WriteLine($"WhenAny winner: {await first}");  // fast

static async Task<string> GetAsync(string name, int ms)
{
    await Task.Delay(ms);                              // simulates an HTTP/DB call
    return name;
}
```

| | `Task.WhenAll` | `Task.WaitAll` | `Parallel.ForEach` / `Parallel.ForEachAsync` |
|---|---|---|---|
| Blocks the thread? | **No** (awaitable) | **Yes** (blocks until done) | `ForEach` blocks the caller; `ForEachAsync` (.NET 6) is awaitable |
| Exceptions | `await` rethrows the **first**; all in `task.Exception.InnerExceptions` | Throws `AggregateException` with all | `AggregateException` |
| Best for | Many I/O calls concurrently | Legacy sync code, console apps | **CPU-bound** loops over data (uses multiple cores); `ForEachAsync` with `MaxDegreeOfParallelism` to throttle I/O |

*"In a list of tasks one failed — how will you handle it?"* Await `WhenAll` in try/catch, then inspect every task (`t.IsFaulted`,
`t.Exception`) or the aggregated `whenAllTask.Exception.InnerExceptions`; decide whether partial results are acceptable.

```csharp
var tasks = new[] { Ok(1), Fail("one"), Fail("two") };
Task all = Task.WhenAll(tasks);
try { await all; }
catch (Exception ex)
{
    Console.WriteLine($"await rethrew only: {ex.Message}");                                       // one
    Console.WriteLine($"all errors: {string.Join(",", all.Exception!.InnerExceptions.Select(e => e.Message))}");   // one,two
    Console.WriteLine($"successful results: {string.Join(",", tasks.Where(t => t.IsCompletedSuccessfully).Select(t => t.Result))}"); // 1
}

static async Task<int> Ok(int v) { await Task.Delay(10); return v; }
static async Task<int> Fail(string m) { await Task.Delay(10); throw new InvalidOperationException(m); }
```

**"How will you aggregate the results of two or more threads?"** `Task.WhenAll` returns all results as an array; with raw threads use
`Join` + shared thread-safe collection.

**"Call multiple APIs in a single call / combine data from 3–4 services"** → start all calls, `await Task.WhenAll`, then merge (aggregator / BFF).

---

## 5. ConfigureAwait(false), deadlocks, `.Result`

**Difficulty:** Hard · **Asked:** 18 times in the question bank

- `await task` by default captures the current `SynchronizationContext` (UI thread in WinForms/WPF, the request context in **classic
  ASP.NET**) and resumes on it.
- `ConfigureAwait(false)` says "resume on any thread" → avoids the cost of marshalling back and avoids a classic **deadlock**. Use it in
  **library code**. ASP.NET **Core** has **no** SynchronizationContext, so it matters less there (still recommended in libraries).

**The classic deadlock** (asked: "what causes a deadlock in this async method and how to avoid it?"):
```csharp
// no-run (WinForms/WPF or classic ASP.NET)
public string GetData() => GetDataAsync().Result;       // 1. UI thread blocks waiting for the task
async Task<string> GetDataAsync()
{
    await Task.Delay(1000);                              // 2. continuation wants to resume on the UI thread...
    return "data";                                       // 3. ...which is blocked by .Result -> DEADLOCK
}
```
Fixes: **async all the way** (`await GetDataAsync()`), or `ConfigureAwait(false)` inside the library method. `.Result`, `.Wait()` and
`.GetAwaiter().GetResult()` all block; `GetAwaiter().GetResult()` only differs by throwing the original exception instead of
`AggregateException`.

**Calling an async method from a non-async method** (asked): best — make the caller async. If impossible (e.g. `Main` in old C#,
constructors): `Task.Run(() => DoAsync()).GetAwaiter().GetResult()` in contexts without a SynchronizationContext, or redesign (factory
method `CreateAsync`, `IHostedService`). Since C# 7.1 `Main` can be `async Task Main`.

**Converting synchronous code to async** (asked): change the return type to `Task`/`Task<T>`, add `async`, call `*Async` versions of I/O
APIs with `await`, pass `CancellationToken`, propagate up the call chain (controllers return `Task<IActionResult>`), remove `.Result`/`.Wait()`.

**Debugging async code:** Visual Studio **Tasks**/**Parallel Stacks** windows, async call stacks, break on exceptions, structured logging
with correlation IDs; `dotnet-dump` + `dumpasync` for hangs.

**Error handling in async code:** use `try/catch` around `await` — exceptions are rethrown there. Unawaited tasks' exceptions go to
`TaskScheduler.UnobservedTaskException`. With `ContinueWith`, check `t.IsFaulted`.

---

## 6. Predict-the-output async questions

**Difficulty:** Hard · **Asked:** 6 times in the question bank

```csharp
Console.WriteLine("1");
var t = PrintAsync();
Console.WriteLine("3");
await t;
Console.WriteLine("5");
// 1, 2, 3, 4, 5 : the async method runs synchronously until its first incomplete await, then returns to the caller

static async Task PrintAsync()
{
    Console.WriteLine("2");
    await Task.Delay(100);      // returns to caller here
    Console.WriteLine("4");
}
```

```csharp
// "Gave 3 implementations of async/await and asked the output"
await Scenario("not awaited", awaited: false);   // caller continues immediately: "caller done" before "work done"
await Task.Delay(200);
await Scenario("awaited", awaited: true);        // "work done" before "caller done"

static async Task Scenario(string name, bool awaited)
{
    Console.WriteLine($"[{name}] start");
    Task work = Work(name);
    if (awaited) await work;
    Console.WriteLine($"[{name}] caller done");
}
static async Task Work(string name)
{
    await Task.Delay(100);
    Console.WriteLine($"[{name}] work done");
}
// [not awaited] start / [not awaited] caller done / [not awaited] work done
// [awaited] start / [awaited] work done / [awaited] caller done
```

```csharp
// Asked: "var result1 = await MethodA(); var result2 = await MethodB(); Task.WhenAll(result1, result2);" - what's wrong?
// 1) result1/result2 are strings (already awaited) - WhenAll(string, string) doesn't even compile.
// 2) The awaits are sequential: 2 s + 2 s = 4 s. Fix:
var sw = System.Diagnostics.Stopwatch.StartNew();
var taskA = MethodA();
var taskB = MethodB();
await Task.WhenAll(taskA, taskB);
Console.WriteLine($"{taskA.Result}{taskB.Result} in ~{sw.ElapsedMilliseconds / 1000} s");   // AB in ~2 s

static async Task<string> MethodA() { await Task.Delay(2000); return "A"; }
static async Task<string> MethodB() { await Task.Delay(2000); return "B"; }
```

---

## 7. Cancellation

**Difficulty:** Medium · **Asked:** 6 times in the question bank

```csharp
using var cts = new CancellationTokenSource(TimeSpan.FromMilliseconds(300));   // auto-cancel after 300 ms
try
{
    await LongOperationAsync(cts.Token);
}
catch (OperationCanceledException)
{
    Console.WriteLine("Cancelled cleanly");       // Cancelled cleanly
}

static async Task LongOperationAsync(CancellationToken ct)
{
    for (int i = 0; i < 10; i++)
    {
        ct.ThrowIfCancellationRequested();        // cooperative: the code must check
        await Task.Delay(100, ct);                // pass the token down to every async API
    }
}
```
- Cancellation is **cooperative**: the token signals, your code checks/passes it on.
- In ASP.NET Core, accept a `CancellationToken` parameter in actions — it fires when the **client disconnects** (`HttpContext.RequestAborted`);
  pass it to EF Core/HttpClient so abandoned requests stop using DB resources.
- *"How to cancel an API call from the front end (fetch)?"* — `AbortController`: `fetch(url, { signal: controller.signal })` then `controller.abort()`.

---

## 8. TPL (Task Parallel Library), PLINQ

**Difficulty:** Medium · **Asked:** 26 times in the question bank

TPL = `System.Threading.Tasks`: `Task`, `Task.Run`, `Task.Factory.StartNew`, `Parallel.For/ForEach/Invoke`, `ContinueWith`, PLINQ
(`AsParallel()`), schedulers, `TaskCompletionSource`. *"If Task is there, why do we need TPL?"* — `Task` **is part of** the TPL; TPL also
gives data parallelism (`Parallel`), partitioning, PLINQ and continuation APIs.

```csharp
int[] data = Enumerable.Range(1, 1_000_000).ToArray();
long sum = 0;
Parallel.ForEach(data, () => 0L,                          // per-thread local subtotal (avoids contention)
    (n, _, local) => local + n,
    local => Interlocked.Add(ref sum, local));            // combine once per thread
Console.WriteLine(sum);                                   // 500000500000
Console.WriteLine(data.AsParallel().Where(n => n % 2 == 0).LongCount());   // 500000  (PLINQ)
```
**"Parallel programming improves performance initially but stops scaling after a point — why?"** Amdahl's law (the serial part limits
speed-up), more threads than cores → context switching, contention on shared locks/memory, memory bandwidth, false sharing, and the
overhead of partitioning tiny work items.

**Sequential execution of threads / tasks** (asked): `thread2` calls `thread1.Join()`; tasks: `await task1; await task2;` or
`task1.ContinueWith(_ => Task2())`.

```csharp
var t1 = new Thread(() => Console.WriteLine("thread 1"));
var t2 = new Thread(() => { t1.Join(); Console.WriteLine("thread 2 (after 1)"); });
t2.Start(); t1.Start(); t2.Join();

await Task.Run(() => Console.WriteLine("task 1"))
          .ContinueWith(_ => Console.WriteLine("task 2 (after 1)"));
```

---

## 9. Synchronisation: race conditions, lock, Monitor, Mutex, Semaphore, Interlocked

**Difficulty:** Hard · **Asked:** 65 times in the question bank

**Race condition**: the result depends on the timing of threads accessing shared data (e.g. two threads doing `count++` — read, add,
write — and losing an update). **Fix**: make the critical section atomic.

```csharp
int unsafeCounter = 0, lockedCounter = 0, interlockedCounter = 0;
object gate = new();
Parallel.For(0, 100_000, _ =>
{
    unsafeCounter++;                                   // race: updates get lost
    lock (gate) { lockedCounter++; }                   // Monitor.Enter/Exit under the hood
    Interlocked.Increment(ref interlockedCounter);     // atomic CPU instruction, fastest for simple counters
});
Console.WriteLine($"unsafe={unsafeCounter} (usually < 100000), lock={lockedCounter}, interlocked={interlockedCounter}");
```

| Primitive | Scope | Use |
|---|---|---|
| `lock` / `Monitor` | One process, one owner | Protect a critical section. `lock(x)` = `Monitor.Enter(x)` + `try/finally Monitor.Exit(x)`. Re-entrant (same thread can enter again — **recursive lock**). Can't `await` inside `lock`. .NET 9 adds `System.Threading.Lock`. |
| `Interlocked` | Single variable | Atomic `Increment`, `Add`, `Exchange`, `CompareExchange` — lock-free. |
| `Mutex` | **Cross-process** (named mutex), one owner, kernel object | Single-instance apps, cross-process file access. Slower. Must be released by the owning thread. |
| `Semaphore` | Cross-process (named), **N** concurrent | Limit access to N. Kernel object. |
| `SemaphoreSlim` | In-process, N concurrent, **supports `WaitAsync`** | Throttle async calls (e.g. max 5 concurrent API calls); the async-friendly "lock". |
| `ReaderWriterLockSlim` | In-process | Many readers or one writer. |
| `volatile` | Field | Prevents compiler/CPU caching/reordering of reads/writes of a field; does **not** make `++` atomic. |
| `ManualResetEvent`/`AutoResetEvent`/`CountdownEvent`/`Barrier` | Signalling | Thread coordination. |

**Mutex vs Semaphore:** mutex = 1 owner and ownership (only the owner releases); semaphore = count N, no ownership.
**Semaphore vs SemaphoreSlim:** SemaphoreSlim is lightweight, in-process only, supports async waiting; Semaphore is an OS object usable across processes.
**Critical section vs mutex** (C++/OS question): a critical section is a lightweight in-process lock; a mutex is a kernel object that can be shared across processes.
**Synchronization primitives** (asked: "which are they?") — the table above.

```csharp
using var throttle = new SemaphoreSlim(3);                  // max 3 concurrent "API calls"
int running = 0, maxSeen = 0;
await Task.WhenAll(Enumerable.Range(0, 10).Select(async i =>
{
    await throttle.WaitAsync();
    try
    {
        int now = Interlocked.Increment(ref running);
        lock (throttle) maxSeen = Math.Max(maxSeen, now);
        await Task.Delay(50);
        Interlocked.Decrement(ref running);
    }
    finally { throttle.Release(); }
}));
Console.WriteLine($"max concurrent = {maxSeen}");           // max concurrent = 3
```

### Deadlock, livelock, starvation
- **Deadlock**: two threads each hold a lock the other needs and wait forever (T1 locks A then B; T2 locks B then A).
- **Livelock**: threads keep reacting to each other and changing state but make no progress (two people stepping aside in a corridor forever).
- **Starvation**: a thread never gets the resource because others keep taking it (or ThreadPool starvation, above).

**Avoiding deadlocks:** always acquire locks in the **same global order**, keep locks short, never call unknown code while holding a lock,
use `Monitor.TryEnter`/`SemaphoreSlim.WaitAsync` with a **timeout**, avoid nested locks, don't block on async code, prefer immutable data
and concurrent collections. **Identify in production:** memory dump (`dotnet-dump analyze` → `clrstack -all`, `syncblk`), Visual Studio
Parallel Stacks; in SQL — deadlock graphs (see SQL section).

*"If T1 holds a lock and after some time T2 needs access"* — T1 must release (exit the `lock` block); use `Monitor.Wait/Pulse` or
`SemaphoreSlim` to signal, or design with a timeout.
*"Two threads read the same file — behaviour?"* Concurrent **reads** are fine if both open with `FileShare.Read`; if one opens with
exclusive access, the other gets an `IOException` (file in use). Writes need coordination.

---

## 10. Producer–consumer (asked with race conditions, deadlocks, livelocks)

**Difficulty:** Hard · **Asked:** 7 times in the question bank

Use `System.Threading.Channels` (or `BlockingCollection<T>`) — no busy waiting, built-in back-pressure, safe completion.

```csharp
using System.Threading.Channels;

var channel = Channel.CreateBounded<int>(capacity: 5);      // producer waits when 5 items are buffered

var producer = Task.Run(async () =>
{
    for (int i = 1; i <= 10; i++)
    {
        await channel.Writer.WriteAsync(i);
        Console.WriteLine($"Sent {i}");
    }
    channel.Writer.Complete();                               // no more items
});

var consumer = Task.Run(async () =>
{
    await foreach (var item in channel.Reader.ReadAllAsync())  // waits without spinning; ends after Complete()
        Console.WriteLine($"Received {item}");
});

await Task.WhenAll(producer, consumer);
Console.WriteLine("Done");
```
The C++ version of this question (a `static queue` with `while (dataQueue.empty());` busy-waiting and no mutex) has: a data race on the
shared queue (needs a mutex), **busy waiting** burning CPU (needs a condition variable), `isRunning` not atomic, and no graceful shutdown
(join threads after setting the flag). The `Channel` above solves all of them in .NET.

---

## 11. Handling concurrency in Web APIs

**Difficulty:** Hard · **Asked:** 4 times in the question bank

*Asked as: "how to handle multiple concurrent requests", "best practices for handling concurrent requests in .NET Core APIs".*
- Async I/O everywhere so threads aren't blocked; keep services stateless; avoid static mutable state.
- Scoped `DbContext` per request (it is **not** thread-safe — never share it across parallel tasks).
- **Optimistic concurrency** for data: `rowversion`/ETag; return 409/412 on conflicts.
- Thread-safe singletons (`ConcurrentDictionary`, `IMemoryCache`).
- Rate limiting (`AddRateLimiter`), queue long work to background services, scale out horizontally.
- Idempotency keys for retried POSTs.
- Background work: `BackgroundService`/`IHostedService` (a **Worker Service** is the template for long-running background processes —
  Windows service, Linux daemon, container job).
