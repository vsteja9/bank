# CLR, Compilation, Memory Management and Garbage Collection

## 1. .NET runtime basics

**Difficulty:** Medium · **Asked:** 51 times in the question bank

| Term | Meaning |
|---|---|
| **CLR** (Common Language Runtime) | The execution engine: loads assemblies, **JIT-compiles** IL to machine code, manages memory (GC), type safety, exception handling, security, threading. |
| **IL / MSIL / CIL** | Intermediate Language — CPU-independent code produced by the C# compiler (Roslyn) and stored in the `.dll`. |
| **JIT** (Just-In-Time) | Compiles IL → native code **at runtime**, method by method on first call; **tiered compilation** first compiles quickly, then recompiles hot methods optimised. |
| **AOT** (Ahead-Of-Time) | Native AOT compiles to native code **at publish time** → fast startup, small memory, no JIT; limits: no dynamic code generation, reflection must be trimming-safe. ReadyToRun = partial AOT. |
| **CTS** (Common Type System) | Defines how types are declared and used across .NET languages (`int` in C# = `Integer` in VB = `System.Int32`). |
| **CLS** (Common Language Specification) | The subset of CTS rules that all .NET languages must support for interop (e.g. no unsigned types in public APIs). |
| **BCL / FCL** | Base Class Library — `System.*` types. |
| **Assembly** | Deployment unit (`.dll`/`.exe`) with IL + **manifest** (name, version, culture, references, files) + metadata. |
| **Managed code** | Runs under the CLR (GC, type safety). **Unmanaged code** runs outside it (C/C++ native DLLs, COM, OS handles) — you manage its memory. |

**Steps of program execution (asked "CLR step by step"):** C# source → **Roslyn** compiles to IL + metadata in an assembly → at runtime
the host starts the CLR → **class loader** loads types → **JIT** converts IL to native code on first call (verifies type safety) →
native code executes, CLR provides GC, exception handling, thread management.

**Why is .NET platform-independent / how is .NET Core cross-platform?** The IL is CPU/OS-neutral; each OS has its own runtime (CLR + JIT)
that turns the same IL into native code. .NET (Core) ships runtimes for Windows, Linux and macOS and its libraries abstract OS calls.

**`dotnet build` vs `dotnet publish` output (asked):** `build` compiles to IL assemblies in `bin/<Config>/<tfm>/` (framework-dependent, for
dev). `publish` produces the deployable folder: the app + dependencies, optionally **self-contained** (`-r linux-x64 --self-contained`
includes the runtime), single-file, trimmed, ReadyToRun or Native AOT. The IL `.dll` is the same for Windows/Linux/macOS; only
self-contained/AOT output is OS-specific.

**Assembly types:** private (app folder), shared/strong-named (GAC in .NET Framework), satellite (resources/localisation).
**Strong name** = name + version + culture + **public key token**, signed with a private key → unique identity, tamper detection.
**GAC** (Global Assembly Cache) — .NET Framework machine-wide store for shared strong-named assemblies; **not used in .NET Core/.NET 5+**
(NuGet packages + app-local deployment instead). **DLL Hell** — the old COM/Windows problem where installing one app overwrote a shared
DLL and broke others; solved by versioned strong names/GAC side-by-side and later by app-local deployment.
**AppDomain** — .NET Framework isolation unit inside a process; .NET Core has only one (use `AssemblyLoadContext` to load/unload plugins).
**Lazy-loaded assemblies** — assemblies are loaded only when a type from them is first used (Blazor WebAssembly also supports explicit lazy loading).

---

## 2. Stack vs heap

**Difficulty:** Easy · **Asked:** 19 times in the question bank

| | Stack | Managed heap |
|---|---|---|
| Holds | Method frames: locals, parameters, return addresses, references | Objects (`new`), arrays, strings, boxed values, captured variables |
| Allocation | Very fast (move a pointer), LIFO | Fast bump-pointer allocation, but GC must reclaim it |
| Cleanup | Automatically when the method returns | **Garbage collector** |
| Size | Small per thread (≈1 MB default on Windows) | Large, grows as needed |
| Thread | One stack per thread | Shared by all threads |

**StackOverflowException** — the stack runs out, typically infinite recursion (the classic "`do_something()` calls itself forever"
question). It **cannot be caught** in .NET; the process terminates. **Stack unwinding** — when an exception is thrown the runtime pops
frames (running `finally` blocks) until it finds a matching `catch`.

**Memory layout of a process** (asked as "stack, heap, code, data"): code/text segment (native code), data segment (statics), heap
(dynamic objects), stack (per thread). **Virtual memory**: each process sees its own address space mapped by the OS to physical RAM or
disk (page file/swap). Swap starts when physical RAM is short and the OS pages out least-used pages — the app slows down dramatically.

---

## 3. Garbage collector

**Difficulty:** Hard · **Asked:** 62 times in the question bank

**What it does:** automatically reclaims memory of objects that are **no longer reachable** from any **root** (static fields, locals
on stacks, CPU registers, GC handles, the finalization queue).

**How it works (mark → sweep → compact):**
1. **Mark**: starting from roots, walk all references and mark reachable objects.
2. **Sweep/reclaim**: everything unmarked is garbage.
3. **Compact**: move surviving objects together to remove fragmentation and update references (so allocation stays a fast pointer bump).

**Generations — why three?** The *generational hypothesis*: most objects die young. Collecting only young objects is cheap.
- **Gen 0**: new small objects; collected most often (milliseconds).
- **Gen 1**: survivors of Gen 0; a buffer between short- and long-lived.
- **Gen 2**: long-lived objects (caches, singletons, statics); full collections are expensive.
- **LOH (Large Object Heap)**: objects **≥ 85,000 bytes** (big arrays/strings); logically part of Gen 2, **not compacted by default** →
  fragmentation; avoid allocating many large temporary arrays (use `ArrayPool<T>`). **POH** (Pinned Object Heap, .NET 5+) for pinned buffers.
- **SOH** = small object heap (gen 0/1/2).

**When does GC run?** Gen 0 budget exceeded on allocation, system low on memory, `GC.Collect()` called explicitly, or app domain/process
shutdown. Modes: **workstation** (desktop apps) vs **server GC** (one heap per core, default in ASP.NET Core), **background/concurrent** GC
for Gen 2 to reduce pauses.

**Is GC still present in .NET 8?** Yes — every .NET version is garbage-collected (even Native AOT includes the GC).

**Can we force GC?** `GC.Collect()` — rarely justified (benchmarks, after unloading a huge one-off structure). It hurts performance by
promoting objects and pausing threads. **How does GC know an object is no longer referenced?** It isn't reachable from roots in the mark phase.

**Static variables** are roots — objects referenced by statics live until the process ends (a common leak source).

---

## 4. `IDisposable`, `Dispose`, `Finalize`, `using`

**Difficulty:** Medium · **Asked:** 59 times in the question bank

**Why do we need IDisposable if we have a GC?** The GC manages **memory**, not **unmanaged resources** (file handles, DB connections,
sockets, OS handles, native memory) and it runs at unpredictable times. `Dispose()` releases them **deterministically**, right when you're done.
*"Why GC does not clean unmanaged code?"* — it doesn't know what the native resource is or how to release it.

| | `Dispose()` | Finalizer (`~ClassName()` → `Finalize()`) |
|---|---|---|
| Called by | Your code (`using`) | The GC (finalizer thread), non-deterministic |
| When | Immediately | Some time after the object becomes unreachable |
| Cost | Cheap | Object survives an extra GC, goes to the finalization queue (slower) |
| Use | Always for owned disposables | Only as a **safety net** for classes that directly own unmanaged handles |

**Finalizer vs destructor:** in C# the `~ClassName()` syntax *is* the finalizer (the compiler turns it into `Finalize()` with a
`try/finally` calling `base.Finalize()`). There is no C++-style deterministic destructor.
**`Dispose` vs `finally`** (asked): `finally` is a language block that always runs; `Dispose` is a method that releases resources — `using`
calls `Dispose` inside a generated `finally`.

**The Dispose pattern** (asked: "how to implement IDisposable correctly", "why destructor in the pattern and why GC.SuppressFinalize"):

```csharp
using (var res = new NativeResourceHolder())
{
    res.Use();
}                                                // Dispose called here, even if Use() throws
Console.WriteLine("after using");

// Same thing without the `using` keyword (asked: "write the logic of using without using")
var r2 = new NativeResourceHolder();
try { r2.Use(); }
finally { r2.Dispose(); }

// C# 8 using declaration: disposed at the end of the enclosing scope
using var r3 = new NativeResourceHolder();
r3.Use();

class NativeResourceHolder : IDisposable
{
    private IntPtr _handle = System.Runtime.InteropServices.Marshal.AllocHGlobal(100); // unmanaged memory
    private readonly MemoryStream _managed = new();                                  // managed disposable
    private bool _disposed;

    public void Use()
    {
        if (_disposed) throw new ObjectDisposedException(nameof(NativeResourceHolder));
        Console.WriteLine("using resource");
    }

    public void Dispose()
    {
        Dispose(disposing: true);
        GC.SuppressFinalize(this);   // cleanup done -> skip the finalizer (object won't wait in the finalization queue)
    }

    protected virtual void Dispose(bool disposing)
    {
        if (_disposed) return;               // safe to call Dispose many times
        if (disposing)
        {
            _managed.Dispose();              // managed objects: only when called from Dispose (they may already be finalized otherwise)
        }
        System.Runtime.InteropServices.Marshal.FreeHGlobal(_handle);   // unmanaged: always
        _handle = IntPtr.Zero;
        _disposed = true;
        Console.WriteLine($"disposed (disposing={disposing})");
    }

    ~NativeResourceHolder() => Dispose(disposing: false);   // safety net if someone forgot Dispose
}
```
- `using` compiles to `try { ... } finally { obj?.Dispose(); }` — so **yes, it disposes even when an exception occurs**; it does **not**
  catch the exception (no `catch` is generated). *"Does using implement try/catch/finally internally?"* → try/finally only.
- *"If a destructor reclaims unmanaged memory, why do we need the disposable pattern?"* — finalizers run late and unpredictably (maybe
  never on crash), cost an extra GC cycle, and run on one finalizer thread; Dispose is deterministic and cheap.
- Modern code rarely writes finalizers: wrap native handles in **`SafeHandle`** which already has a finalizer.
- `IAsyncDisposable` / `await using` for async cleanup (e.g. `DbContext`, streams that flush asynchronously).
- **`using var connection = new DbConnection();` inside `try` and again in `finally`** (one company's code question) — the variable in
  `try` is out of scope in `finally`; `using` already disposes it, so a manual `finally { connection.Dispose(); }` is redundant.

**Examples of unmanaged resources:** file handles (`FileStream`), DB connections, sockets, GDI+ bitmaps, window handles, COM objects,
`Marshal.AllocHGlobal` memory. "An e-commerce cart addition" is **managed code** (plain C# objects) — the DB connection it uses wraps an unmanaged resource.

---

## 5. Memory leaks in .NET (yes, they happen)

**Difficulty:** Hard · **Asked:** 27 times in the question bank

A "leak" in managed code = objects still **reachable** that you no longer need, so the GC can't free them.

Common causes:
1. **Event handlers not unsubscribed** — the publisher keeps the subscriber alive (`publisher.Event += subscriber.Handler` without `-=`).
2. **Static collections/caches** that grow forever (`static List<T>` / unbounded `MemoryCache` without expiry/size limit).
3. **Not disposing** `IDisposable` (streams, `HttpResponseMessage`, `Timer`, `CancellationTokenSource` with registrations).
4. **Captured variables in lambdas** kept alive by long-lived delegates/timers.
5. **Singletons holding scoped objects** (captive dependency — e.g. a singleton holding a `DbContext`).
6. `new HttpClient()` per request → socket exhaustion (not memory, but resource leak) → use `IHttpClientFactory`.
7. Unmanaged memory/COM objects not released; large object heap fragmentation.

**How to find a memory leak (asked: "app is slow, find memory leakage — which tools?", "OutOfMemoryException — next steps?"):**
1. Confirm: memory grows steadily (Task Manager, **dotnet-counters** `System.Runtime` GC heap size/Gen 2 count, App Insights/Azure metrics).
2. Capture **memory dumps** at two points: `dotnet-dump collect -p <pid>` / Visual Studio / Azure App Service "Collect memory dump".
3. Compare: **Visual Studio Diagnostic Tools** (heap snapshots diff), **dotMemory**, **PerfView**, **WinDbg + SOS** (`!dumpheap -stat`, `!gcroot <addr>`)
   to find which types grow and **what roots hold them**.
4. Fix the root (unsubscribe, dispose, bound the cache), add a regression test/monitor.

`OutOfMemoryException` also happens without a leak: a single huge allocation (loading a 5 GB file into a string), 32-bit process limits
(~2–4 GB address space — one reason to move 32-bit code to 64-bit), LOH fragmentation.

**Memory leak in event subscriptions — alternatives:** unsubscribe in `Dispose`, weak event pattern (`WeakReference`), `IObservable`
subscriptions returning `IDisposable`, use `using` scopes.

---

## 6. Performance-related memory tips (for "optimise code cleanup without the GC")

**Difficulty:** Hard · **Asked:** 1 time in the question bank

- Avoid unnecessary allocations in hot paths: `StringBuilder`, `Span<T>`/`stackalloc`, `ArrayPool<T>.Shared`, object pooling (`ObjectPool<T>`).
- Use `struct`/`readonly struct` for tiny immutable values; avoid boxing (generics).
- Dispose promptly; prefer `using`/`await using`.
- Stream large data instead of loading it (`File.ReadLines`, `IAsyncEnumerable`).
- Measure with **BenchmarkDotNet** (`[MemoryDiagnoser]` shows allocations) before optimising.
