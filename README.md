# .NET Full-Stack Interview Preparation

Solutions to the questions collected in (152 company sheets, ~5,600 unique question
entries), de-duplicated and organised by topic. Each file answers the questions *as the companies asked them* ("*Asked as: …*").

**How to use it**
- Read section by section; every heading is an interview question or a group of them.
- C# code blocks are **complete programs** (C# 10 / .NET 6+) — paste them into an online compiler (dotnetfiddle.net, Programiz, OneCompiler) and run.
  The expected output is in the comments. Blocks marked `// no-run` are fragments (ASP.NET Core, Azure SDK) meant for reading.
- SQL blocks run on **SQL Server** (dbfiddle.uk → SQL Server, or SSMS). In [04-SQL/05-sql-query-problems.md](04-SQL/05-sql-query-problems.md) run the setup script first.
- JavaScript blocks run in the browser console/Node; React (`jsx`) blocks run in CodeSandbox/StackBlitz (React template).
- **Interactive HTML version** of all sections (01 to 07): open [html/index.html](html/index.html)
  in a browser. It has a topic sidebar, search, highlighted code with copy buttons, click-to-reveal questions/outputs/solutions and saved progress.
  Every section except 06 (hand-authored) is generated from the markdown. After editing those notes, rebuild with `node html/tools/build.mjs`.

**Difficulty and frequency (every topic)**
- Under each heading: `Difficulty: Easy | Medium | Hard` and `Asked: N times in the question bank`.
- In the HTML site: **All / Easy / Medium / Hard filter buttons** in every page's sidebar (they work together with search), a difficulty
  badge and an "Asked N×" badge on every topic, and on each section's home page an **"All questions in this section"** list that can be
  filtered by difficulty and sorted by **Most asked first**. The chosen filter is remembered in your browser.
- **Difficulty** is a study label assigned with the rules in [meta/topics.json](meta/topics.json) (`difficultyRules`): Easy = definitions and
  basics, Medium = applied comparisons/trade-offs and standard coding problems, Hard = internals, design and tricky problems. The workbook has no
  difficulty data, so these are judgement calls — change any label you disagree with.
- **Asked** counts every mention across all company sheets: each workbook cell that matches the topic's keyword rules counts once, repeated
  questions and duplicate sheets included. Skipped: the "Home Page" sheet (sheet list), pasted links, and single lines of pasted code. Because
  questions are worded differently from company to company, counts are keyword-based and approximate.
- **To change labels or rules:** edit `meta/topics.json`, then run `python tools/update_meta.py --labels-only` (no workbook needed), or
  `python tools/update_meta.py` to recount from the workbook (needs `pip install openpyxl` and the workbook in the repo folder). The script
  rewrites the badge lines in the `.md` files and saves `meta/frequency-audit.txt` listing every matched row per topic, so any count can be
  checked. That audit file is git-ignored because the rows include interviewer names. Then rebuild the site with `node html/tools/build.mjs`
  (GitHub Pages does this automatically on push).

**Verification:** all runnable C# snippets were compiled and executed, all SQL was executed on SQL Server 2019, all JavaScript ran in Node, and all JSX was
parsed and the React coding tasks rendered. Where a question's own example was wrong, the answer says so (e.g. the "increment each char" example).

**Not covered** (as agreed): Angular, WPF/WinForms, C++, Linux/networking-only questions, interviewer names and company-specific notes.

---

## Most-asked topics (start here)

Approximate number of company sheets (out of 152) mentioning each topic, by keyword search. (This table counts each sheet once per broad
topic; the per-topic "Asked" numbers on each page count every mention, so they are higher and more specific.)

| Topic | Sheets | Where |
|---|---|---|
| Async/await, Task vs Thread, multithreading | ~90 | [02-DotNet/05](02-DotNet/05-async-multithreading.md) |
| Design patterns (Singleton, Factory, Repository…) | ~80 | [05/05](05-ProblemSolving-Design/05-design-patterns.md) |
| SOLID principles + refactoring exercises | ~78 | [05/04](05-ProblemSolving-Design/04-solid-principles.md) |
| JWT, authentication & authorization | ~67 | [02-DotNet/09](02-DotNet/09-security-authentication.md) |
| Middleware / custom middleware / filters | ~58 | [02-DotNet/06](02-DotNet/06-aspnetcore-fundamentals.md) |
| LINQ queries | ~57 | [05/03](05-ProblemSolving-Design/03-coding-linq.md), [02-DotNet/03](02-DotNet/03-collections-linq.md) |
| SQL / stored procedure optimisation | ~54 | [04-SQL/02](04-SQL/02-indexes-performance.md) |
| DI lifetimes (transient / scoped / singleton) | ~48 | [02-DotNet/07](02-DotNet/07-dependency-injection.md) |
| Garbage collection, IDisposable | ~47 | [02-DotNet/04](02-DotNet/04-memory-gc-clr.md) |
| EF Core (loading, approaches, tracking) | ~47 | [03-ORM/01](03-ORM/01-entity-framework-core.md) |
| Joins, CTE, temp tables | ~45 | [04-SQL/01](04-SQL/01-sql-fundamentals.md), [04-SQL/05](04-SQL/05-sql-query-problems.md) |
| Microservices | ~44 | [05/06](05-ProblemSolving-Design/06-architecture-microservices.md) |
| Indexes (clustered vs non-clustered) | ~43 | [04-SQL/02](04-SQL/02-indexes-performance.md) |
| CI/CD and deployment | ~43 | [06/04](06-Cloud-DevOps-AI/04-cicd-git-devops.md) |
| Abstract class vs interface | ~39 | [02-DotNet/02](02-DotNet/02-oops.md) |
| Exception handling (global) | ~38 | [02-DotNet/10](02-DotNet/10-exception-handling-logging.md) |
| Transactions, ACID, isolation levels | ~37 | [04-SQL/03](04-SQL/03-transactions-concurrency.md) |
| Value vs reference types, stack vs heap | ~34 | [02-DotNet/01](02-DotNet/01-csharp-fundamentals.md) |
| IEnumerable vs IQueryable | ~31 | [02-DotNet/03](02-DotNet/03-collections-linq.md) |
| Service Bus / queues, production troubleshooting | ~27 each | [06/01](06-Cloud-DevOps-AI/01-azure-services.md), [07/02](07-Behavioral-Scenarios/02-production-support.md) |
| REST, HTTP verbs, status codes, idempotency | very frequent | [02-DotNet/08](02-DotNet/08-rest-api-design.md) |

---

## 1. React and front end — [01-React](01-React)

| File | Covers |
|---|---|
| [01-javascript-fundamentals.md](01-React/01-javascript-fundamentals.md) | var/let/const, hoisting, `==` vs `===`, closures, `this`/arrow/bind, event loop, promises, spread, map/filter/reduce, prototype, debounce/throttle, bubbling, storage, JS output questions |
| [02-typescript-html-css.md](01-React/02-typescript-html-css.md) | TypeScript (any/unknown/never, generics), semantic HTML, box model, specificity, flex vs grid, centring, responsive, SCSS |
| [03-react-core.md](01-React/03-react-core.md) | Project flow, JSX, virtual DOM, reconciliation, Fiber, props vs state, lifecycle, component communication, forms, routing/guards, error boundaries |
| [04-react-hooks.md](01-React/04-react-hooks.md) | useState, useEffect, useRef, useMemo vs useCallback vs React.memo, Context, useReducer, custom hooks (scroll colour, fetch, debounce) |
| [05-state-management-redux.md](01-React/05-state-management-redux.md) | Why Redux, how Redux works, Redux Toolkit/createSlice, Context vs Redux, Zustand, React Query |
| [06-performance-security-testing.md](01-React/06-performance-security-testing.md) | Performance (10k records, lazy loading), calling .NET APIs with axios interceptors, CORS, XSS/token storage, testing, Webpack/Vite, micro-frontends |
| [07-react-coding-tasks.md](01-React/07-react-coding-tasks.md) | Counter, table with sort/filter, horizontal→vertical menu, product cards from an API, debounced search, component communication, todo list |

## 2. .NET Core and C# — [02-DotNet](02-DotNet)

| File | Covers |
|---|---|
| [01-csharp-fundamentals.md](02-DotNet/01-csharp-fundamentals.md) | Value/reference types, boxing, string/StringBuilder, const/readonly, ref/out/in, var/dynamic, nullable, struct/class/record, equality, deep/shallow copy, static, constructors, access modifiers, reflection, exceptions, extension methods, yield, generics, delegates/events, C# versions |
| [02-oops.md](02-DotNet/02-oops.md) | Four pillars, abstract class vs interface, multiple inheritance, virtual/override/new, overloading vs overriding, composition, immutability |
| [03-collections-linq.md](02-DotNet/03-collections-linq.md) | Collections and internals, Dictionary/HashSet, IEnumerable/ICollection/IList/IQueryable, deferred execution, First/Single, Select/SelectMany, concurrent collections |
| [04-memory-gc-clr.md](02-DotNet/04-memory-gc-clr.md) | CLR/JIT/AOT/CTS/CLS, assemblies/GAC, stack vs heap, GC generations/LOH, Dispose/Finalize pattern, memory leaks and tools |
| [05-async-multithreading.md](02-DotNet/05-async-multithreading.md) | Thread vs Task, async/await internals, WhenAll/WaitAll/Parallel, ConfigureAwait & deadlocks, cancellation, TPL/PLINQ, lock/Mutex/Semaphore/Interlocked, producer–consumer |
| [06-aspnetcore-fundamentals.md](02-DotNet/06-aspnetcore-fundamentals.md) | Framework vs Core vs Standard, Program.cs/Kestrel/IIS, request pipeline, middleware (Use/Run/Map, custom), filters, middleware vs filter, routing, model binding, validation, configuration, minimal APIs, background services, HttpClientFactory |
| [07-dependency-injection.md](02-DotNet/07-dependency-injection.md) | DI/IoC, lifetimes with the Guid demo, captive dependencies, multiple implementations/keyed services, DI in .NET Framework/console/Functions |
| [08-rest-api-design.md](02-DotNet/08-rest-api-design.md) | REST constraints, verbs, PUT vs PATCH, status codes, idempotency, API design, **Task API with NFRs (full solution)**, versioning, content negotiation, caching, rate limiting, Swagger, WCF/gRPC/GraphQL |
| [09-security-authentication.md](02-DotNet/09-security-authentication.md) | AuthN vs AuthZ, JWT structure/flow/refresh, OAuth2/OIDC/PKCE, roles/policies, CORS, OWASP/SQL injection/XSS/CSRF, securing APIs, crypto, secrets |
| [10-exception-handling-logging.md](02-DotNet/10-exception-handling-logging.md) | Guidelines, global handling (IExceptionHandler, middleware), Serilog, observability, OpenTelemetry, health checks |
| [11-performance-troubleshooting.md](02-DotNet/11-performance-troubleshooting.md) | Slow API RCA, optimisation checklist, large data, prod-only issues, scenario answers, diagnostic tools |
| [12-unit-testing.md](02-DotNet/12-unit-testing.md) | Unit vs integration, AAA, FIRST, xUnit vs NUnit, mocks vs stubs, Moq examples, TDD/BDD, code coverage |
| [13-legacy-mvc-migration.md](02-DotNet/13-legacy-mvc-migration.md) | ASP.NET MVC (ViewData/ViewBag/TempData, lifecycle), Web Forms, migrating .NET Framework → .NET 8/10, version features |
| [14-output-questions.md](02-DotNet/14-output-questions.md) | The real "what is the output?" programs from the interviews |

## 3. ORMs — [03-ORM](03-ORM)

| File | Covers |
|---|---|
| [01-entity-framework-core.md](03-ORM/01-entity-framework-core.md) | EF6 vs EF Core, DbContext/DbSet, code-first vs DB-first, migrations, eager/lazy/explicit loading, N+1, AsNoTracking, transactions, stored procedures, performance, runnable SQLite demo |
| [02-dapper-adonet.md](03-ORM/02-dapper-adonet.md) | ADO.NET classes, DataReader vs DataSet, ExecuteNonQuery/Scalar, connection pooling, refactoring bad ADO.NET code, Dapper vs EF, runnable Dapper demo, AutoMapper, NHibernate |

## 4. SQL and databases — [04-SQL](04-SQL)

| File | Covers |
|---|---|
| [01-sql-fundamentals.md](04-SQL/01-sql-fundamentals.md) | Keys/constraints, joins, WHERE vs HAVING, DELETE/TRUNCATE/DROP, data types, ISNULL/COALESCE, UNION, normalization, views, SP vs function, triggers/magic tables, CTE vs temp table vs table variable, cursors, MERGE |
| [02-indexes-performance.md](04-SQL/02-indexes-performance.md) | Index internals, clustered vs non-clustered, composite/covering/filtered/columnstore, seek vs scan, execution plans, step-by-step query & SP tuning, replication, sharding |
| [03-transactions-concurrency.md](04-SQL/03-transactions-concurrency.md) | ACID, TRY/CATCH, nested SPs, isolation levels, dirty reads, locks, deadlocks, concurrent withdrawals, optimistic concurrency, distributed transactions |
| [04-database-design-nosql.md](04-SQL/04-database-design-nosql.md) | Schema design (one-to-many, many-to-many), SQL vs NoSQL, Cosmos DB partition keys, MongoDB aggregation, Redis, DynamoDB LSI/GSI, migrations |
| [05-sql-query-problems.md](04-SQL/05-sql-query-problems.md) | Nth highest salary, per-department rankings, duplicates, self joins, running totals, anti-joins, HAVING, recursive CTEs, join row-count puzzles, PIVOT, TVPs |

## 5. Problem solving, SOLID, design — [05-ProblemSolving-Design](05-ProblemSolving-Design)

| File | Covers |
|---|---|
| [01-coding-strings.md](05-ProblemSolving-Design/01-coding-strings.md) | 22 string problems: reverse, palindrome, anagram, compression, duplicates, longest prefix, permutations, decode `2(ab)`, add huge numbers, balanced brackets… |
| [02-coding-arrays-numbers.md](05-ProblemSolving-Design/02-coding-arrays-numbers.md) | Binary-array swaps (both versions), 0/1/2 sort, second largest, missing number, rotate, two sum, sub-array sums, dock planner, Fibonacci, primes, linked lists, trees |
| [03-coding-linq.md](05-ProblemSolving-Design/03-coding-linq.md) | Employee/Department LINQ round: top N, Nth salary, group by, left/self joins, paging & filters, students, orders, apples & relatives |
| [04-solid-principles.md](05-ProblemSolving-Design/04-solid-principles.md) | Each principle with the companies' refactoring exercises, DIP vs DI vs IoC, KISS/DRY/YAGNI, coupling/cohesion, clean code, code review |
| [05-design-patterns.md](05-ProblemSolving-Design/05-design-patterns.md) | Thread-safe singleton (vs static, vs DI), factory vs abstract factory, builder, strategy, observer, decorator, adapter/facade/proxy, mediator/CQRS, repository/UoW, options, caching patterns |
| [06-architecture-microservices.md](05-ProblemSolving-Design/06-architecture-microservices.md) | Explaining your architecture, clean architecture, monolith vs microservices, communication, gateway/BFF, resilience (circuit breaker code), saga, outbox, CQRS, DDD, migration, NFRs |
| [07-system-design-scenarios.md](05-ProblemSolving-Design/07-system-design-scenarios.md) | URL shortener, bike rental, large file upload, CSV import, millions of rows, rate limiting, long-running jobs, e-commerce state, scenario one-liners |

## 6. Cloud, DevOps, AI — [06-Cloud-DevOps-AI](06-Cloud-DevOps-AI)

| File | Covers |
|---|---|
| [01-azure-services.md](06-Cloud-DevOps-AI/01-azure-services.md) | App Service vs Functions vs AKS, Functions (triggers, durable, isolated, timeouts, security), Logic Apps, Service Bus (peek-lock, DLQ, sessions), Storage & SAS, Key Vault & managed identity, APIM, networking, App Insights, ADF, migration |
| [02-aws-services.md](06-Cloud-DevOps-AI/02-aws-services.md) | Lambda, S3 & pre-signed URLs, SQS vs SNS, IAM, CloudWatch, CDK vs CloudFormation, Parameter Store |
| [03-docker-kubernetes.md](06-Cloud-DevOps-AI/03-docker-kubernetes.md) | Dockerfile for .NET, layers, K8s objects, deployment YAML, liveness/readiness probes, scaling |
| [04-cicd-git-devops.md](06-Cloud-DevOps-AI/04-cicd-git-devops.md) | CI vs CD, Azure DevOps YAML pipeline, SonarQube & quality gates, branching strategies, rebase/cherry-pick, blue-green/canary, zero downtime, IaC (Bicep/Terraform) |
| [05-messaging-brokers.md](06-Cloud-DevOps-AI/05-messaging-brokers.md) | Why message brokers, delivery guarantees, RabbitMQ, Kafka, comparison with Service Bus |
| [06-ai-genai-tools.md](06-Cloud-DevOps-AI/06-ai-genai-tools.md) | GenAI vs agentic AI, LLMs, RAG, tool calling, AI in .NET apps, Copilot/Claude Code usage, writing prompts for agent mode |

## 7. Behavioural and scenarios — [07-Behavioral-Scenarios](07-Behavioral-Scenarios)

| File | Covers |
|---|---|
| [01-introduction-and-project.md](07-Behavioral-Scenarios/01-introduction-and-project.md) | Self-introduction, explaining your project, STAR stories, strengths/weaknesses, first week on a project |
| [02-production-support.md](07-Behavioral-Scenarios/02-production-support.md) | Production incident process, P1 handling, deployment-day scenario, SLA/SLO/SRE, testing priorities |
| [03-agile-scrum.md](07-Behavioral-Scenarios/03-agile-scrum.md) | Scrum roles/events/artifacts, DoD vs DoR, story points, velocity, spikes, Kanban, mid-sprint changes |
| [04-leadership-team.md](07-Behavioral-Scenarios/04-leadership-team.md) | Under-performers, conflicts, mentoring, code review approach, quality and delivery as a lead |
