# Production Support and Troubleshooting Scenarios

Technical diagnosis details are in [../02-DotNet/11-performance-troubleshooting.md](../02-DotNet/11-performance-troubleshooting.md).
This file covers the **process** answers interviewers expect.

---

## 1. "How do you handle a production issue?" — the answer framework

**Difficulty:** Medium · **Asked:** 34 times in the question bank

1. **Acknowledge and assess impact**: who/how many users, which feature, severity (P1 = outage/data loss/many users; P2 = major feature degraded;
   P3/P4 = minor/cosmetic), SLA timelines. Create/own the incident ticket.
2. **Communicate early**: inform the lead/manager/support and stakeholders with impact and next update time; status page if customer-facing.
3. **Stabilise first (mitigate)**: rollback the last deployment / swap slots back, feature-flag off, restart/scale out, fail over, apply a data fix — **restore
   service before finding the perfect root cause**.
4. **Investigate (RCA)**: logs and traces (App Insights by operation ID/user), metrics around the start time, recent changes (deployments, config, data,
   infrastructure, third-party status), reproduce in a lower environment with prod-like data, dumps/profiling if needed.
5. **Fix properly**: code/config fix with tests → hotfix branch → expedited review → deploy through the pipeline (never edit prod by hand) → verify.
6. **Close the loop**: confirm with users, update the ticket, **post-mortem/RCA document** (timeline, root cause, why monitoring didn't catch it, action
   items: tests, alerts, runbooks), blameless.

**ETA for P1/P2:** depends on the SLA — typically P1 acknowledged within 15–30 minutes with continuous work and frequent updates until mitigated;
P2 within hours; give an honest ETA for the *next update*, not a guess for the fix.

**"If you don't find the root cause of a P1 (no data or infra issue visible)?"** Keep the mitigation in place, add more targeted logging/telemetry and
deploy it, widen the hypothesis list (time-based jobs, specific tenants/data, third parties, certificates, DNS, quotas), involve other teams (DBA, network,
vendor), set up alerts to catch the next occurrence with more data, keep stakeholders informed, document what was ruled out.

---

## 2. Scenarios from the sheets

**Difficulty:** Hard · **Asked:** 13 times in the question bank

**Issue only in production, not in Dev/UAT** → compare configuration, data volume/quality, scale (multiple instances), network/permissions, dependency
versions, concurrency (see the full checklist in the .NET troubleshooting file).

**Issue for only one user/one client** → data or permission specific to them: reproduce with their account/data (masked) in a test environment, check
their roles/tenant settings, browser/cache (HAR file), logs filtered by their user ID.

**Page/API slow (e.g. Sunday morning the test page doesn't load)** → check health/availability first, recent deployments, dependency health, scheduled
jobs/backups/index maintenance running at that time, resource limits, certificate/DNS expiry; then the performance method (measure → localise → fix).

**"Files loaded but data missing"** → check the ingestion logs per file/row, validation rejects, partial failures (were errors swallowed?), mapping
changes, duplicates filtered by mistake, timing (job ran before the file was complete); fix data with a reviewed script; prevent with validation reports,
row-count reconciliation, alerts and idempotent re-runs.

**Third-party/another team's API is down and your task depends on it** → mock it against the agreed contract and continue; raise the dependency in stand-up/
to the lead; in production use timeouts, retries, circuit breaker, queue/fallback and a friendly message; agree on an SLA/escalation path with that team.

**Deployment day — the responsible engineer (SPOC 1) doesn't show up and is unreachable; SPOC 2 lacks access to one resource** →
- *Immediately*: inform the lead/PM, decide go/no-go based on risk (don't deploy half the change); request emergency access through the proper process
  (privileged access management/break-glass with approval) — never borrow credentials; if access can't be granted safely, **postpone** with communication to stakeholders.
- *Prevent*: deployment runbooks, at least two people with access, automated pipelines so deployment doesn't depend on one person, rota with backups, pre-deployment checklist the day before.
- *Highlight in the team meeting?* Yes — blamelessly, as a process gap with action items.

**Bug found after release — fix and re-release or tell the customer?** Assess impact: if users are affected, communicate transparently (what, impact,
workaround, ETA); critical → hotfix immediately; minor → schedule in the next release. Never hide it.

**Performance drawback found just before a release** → quantify the impact; discuss with PO/lead: release with a known issue + mitigation/feature flag and a
follow-up fix, or delay; decision depends on severity vs business value; document the risk.

**Database is down** → failover/read-only mode, circuit breakers, cached data, queue writes, communicate, RCA. **App/API stopped completely** → rollback/restart/
scale/fail over first, then RCA.

**Long-running issue that returns every few days** → look for memory leaks, connection-pool exhaustion, scheduled jobs, data growth; add monitoring and alerts.

---

## 3. Observability and SLAs (asked: "how do you manage observability/production issues/SLA in your project?")

**Difficulty:** Medium · **Asked:** 7 times in the question bank

- **Observability**: structured logs, metrics, distributed traces (App Insights/OpenTelemetry), dashboards per service, alerts on error rate/latency/
  queue depth/DLQ, synthetic availability tests, health checks.
- **SLA** (agreement with the customer, e.g. 99.9% uptime, P1 response in 30 min), **SLO** (internal target, e.g. p95 < 300 ms), **SLI** (the measured indicator).
- **SRE role** (asked): Site Reliability Engineering applies software engineering to operations — defines SLOs and **error budgets**, automates toil, owns
  monitoring/alerting, incident response and post-mortems, capacity planning, reliability improvements, release safety (canaries, rollbacks).
- **Retention rate** (asked in a support context) — percentage of users/customers who keep using the product over a period; in log context, how long logs are kept.

---

## 4. Testing priority when QA has no bandwidth (asked)

**Difficulty:** Medium · **Asked:** 1 time in the question bank

Prioritise by **risk**: business-critical flows and money/security paths first, then stories with the most code changed or complex integrations, then
low-risk UI tweaks. Developers help with testing (pair testing, automated tests, peer testing of each other's stories), agree with the PO what can move to the
next sprint, and don't mark stories done without the DoD (tests passed).
