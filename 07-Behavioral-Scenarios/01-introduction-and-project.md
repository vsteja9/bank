# Self-Introduction, Project Explanation, Strengths/Weaknesses

> One candidate's note in the sheet: *"These questions originated from my last project, so prepare your resume project carefully —
> the interview will revolve around that."* Most client rounds start here and every answer leads to follow-ups.

---

## 1. "Tell me about yourself" (60–90 seconds)

**Difficulty:** Easy · **Asked:** 13 times in the question bank

Structure: **present → past → highlights → why this role**.

> *"I'm a full-stack .NET developer with **N years** of experience building web applications with **ASP.NET Core Web APIs, C#, EF Core/Dapper,
> SQL Server and React**, deployed on **Azure** with **CI/CD in Azure DevOps**. Currently at **[company]** I work on **[domain: e.g. a loan origination
> platform]** where I own the **[module]** — I designed REST APIs, optimised SQL queries (reduced a key report from 40 s to 3 s), and built React
> screens. Before that I worked on **[legacy → modern migration / microservices]**. I enjoy solving performance and design problems and mentoring
> juniors. I'm looking for a role where I can work on **[their product/stack]**."*

Tips: tailor the stack to the job description, include **one measurable achievement**, keep it under 2 minutes, don't recite your CV line by line.

---

## 2. "Explain your last project" — template

**Difficulty:** Medium · **Asked:** 66 times in the question bank

1. **Domain and purpose**: who uses it, what problem it solves, scale (users, transactions/day, data size).
2. **Architecture**: front end (React SPA) → gateway/APIM → services (monolith/modular/microservices) → databases → messaging → hosting (App Service/AKS).
   Draw it. Mention **why** (e.g. "Service Bus because order processing must survive the CRM being down").
3. **Tech stack**: .NET version, EF Core/Dapper, SQL Server/Cosmos, Redis, Service Bus, Functions, React + Redux/React Query, Azure DevOps, Docker.
4. **Patterns/principles**: clean architecture, repository/UoW, CQRS, DI, SOLID examples, caching, retry/circuit breaker.
5. **Your role and responsibilities**: features you built end-to-end, reviews, deployments, production support, mentoring.
6. **Process**: Agile/Scrum, sprint length, team size, tools (Jira/Azure Boards), Definition of Done.
7. **Challenges and how you solved them** (have 2 ready — STAR format below).
8. **Results**: performance numbers, defects reduced, delivery dates met.

**Questions that follow:** how layers connect, why this DB/messaging choice, how you deploy, how you secure APIs, how secrets are stored, how you monitor
(App Insights), how you test, what you would change if you rebuilt it, team size and your contribution, domain questions.

**Roles & responsibilities example:** *"Requirement analysis with the BA, technical design of APIs and DB tables, implementation in .NET 8 and React, unit
tests, code reviews for 4 developers, CI/CD pipeline maintenance, production support rotation, performance tuning, and onboarding new joiners."*

---

## 3. STAR method for "challenge" questions

**Difficulty:** Medium · **Asked:** 23 times in the question bank

**S**ituation → **T**ask → **A**ction (what *you* did — use "I") → **R**esult (numbers, learning).

**Technical challenge example:**
> **S:** After a release, the order-search API became slow (8–10 s) for large customers. **T:** I owned the fix before the month-end peak.
> **A:** Using App Insights I found one SQL query took 90% of the time; the execution plan showed a scan + key lookups and parameter sniffing. I added a
> covering index, rewrote a non-sargable date filter, switched the EF query to a projection with `AsNoTracking`, and added Redis caching for reference data.
> **R:** p95 dropped to 400 ms; I added an alert on query duration and documented the pattern for the team.

**Non-technical challenge example:** a disagreement on an approach, unclear requirements, a tight deadline with a key person on leave — show communication,
prioritisation, ownership, and the positive outcome.

**Toughest problem you faced:** pick one with real depth (a memory leak, a production deadlock, a data migration) and explain the investigation steps.

---

## 4. Strengths, weaknesses, rating yourself

**Difficulty:** Easy · **Asked:** 4 times in the question bank

- **Strengths**: choose 2–3 with evidence ("strong at debugging production performance issues — e.g. …", "I write maintainable code and good tests",
  "I communicate clearly with business stakeholders").
- **Weakness**: a real but non-critical one + what you're doing about it ("I used to take on too much myself; now I break work down and delegate/ask for
  help earlier", "I had limited Kubernetes exposure, so I completed AKS labs and deployed our dev environment").
- **Rate yourself (out of 10)** per technology: be honest and consistent with your CV (7–8 for your core stack); overclaiming invites deep questions.

---

## 5. Other common HR/managerial questions

**Difficulty:** Easy · **Asked:** 9 times in the question bank

- **Why are you leaving / why this company?** Growth, technology, domain — stay positive about the previous employer.
- **What will you do in your first week on a project?** Get access and set up the environment; read architecture docs/README; run the app locally; walk
  through one request end to end; meet the team and stakeholders; understand the backlog, DoD and release process; pick up a small bug to learn the codebase.
- **How do you understand a large existing application?** Run it, read docs and tests, follow a request in the debugger, look at the DB schema and main
  entities, check logs/telemetry for the busiest paths, draw a diagram, ask the team, start with small changes.
- **Only a 2-sentence requirement from the client?** Ask clarifying questions (users, goals, constraints, acceptance criteria, NFRs), propose assumptions in
  writing, build a quick prototype/mock for feedback, break it into stories, confirm before heavy build.
- **Communicating with non-technical stakeholders:** plain language, focus on impact/options/risks and dates, visuals/demos, avoid jargon, confirm understanding in writing.
- **Have you written high-level design documents?** Yes — context, requirements/NFRs, architecture diagram, components, data model, integration contracts,
  security, deployment, risks and alternatives; reviewed with architects.
- **How do you contribute beyond code?** Design discussions, reviews, documentation, mentoring, improving CI/CD, estimating, talking to the business, production support.
- **Integrations (Salesforce or similar)?** Describe auth (OAuth), API limits, retries/queues, mapping, idempotency, monitoring.
- **Notice period / CTC expectations** — answer factually; research the market range.
- **Experience with technical writing/design?** Mention ADRs (architecture decision records), API docs (OpenAPI), wiki pages, runbooks.
