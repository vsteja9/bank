# Team Lead / Leadership Questions

Several sheets were for **Development Team Lead / Engineering Team Lead / Lead Software Engineer** positions. Answer with concrete examples (STAR).

---

## 1. People situations

**Difficulty:** Hard · **Asked:** 17 times in the question bank

**A team member hasn't been performing for a few weeks / always says "in progress" but delivers 10% at the end**
1. Talk **privately and early** — understand the reason (personal issue, unclear requirements, skill gap, blockers, motivation).
2. Make work visible: smaller tasks with clear done criteria, daily check-ins on specific outcomes rather than "in progress".
3. Support: pair them with a senior, training, remove blockers, adjust assignments to strengths.
4. Set clear expectations and a timeline; document agreements.
5. If no improvement, escalate to the manager/HR with documented facts. Throughout, protect the sprint (redistribute critical work).

**Two team members are in conflict**
Listen to each separately, then together; focus on facts and shared goals, not personalities; for technical disagreements use data (spike, benchmark,
pros/cons, an ADR) and agree on a decision owner; follow up; escalate only if it affects delivery/behaviour standards.

**You disagree with your lead/architect on a solution**
Prepare evidence (risks, alternatives, prototype numbers), present it respectfully, listen to their constraints; if the decision stays, **disagree and
commit**, document the risk; revisit if the risk materialises.

**Conflict of opinion in your team — did it work?** Example: two approaches to caching; we ran a 1-day spike, measured both, chose the simpler one;
outcome: faster decision next time because we agreed on "decide by data".

**Mentoring / training juniors**
Onboarding plan and buddy, pair programming, small well-defined tasks growing in scope, constructive code reviews that explain the *why*, best-practice
sessions (SOLID, testing, async), encourage questions, regular 1:1 feedback.

**Senior asks you to implement something that violates coding principles**
Explain the trade-off and propose an alternative; if business urgency wins, implement it cleanly isolated, record it as tech debt with a follow-up item.

---

## 2. Delivery, quality and process

**Difficulty:** Hard · **Asked:** 24 times in the question bank

**Ensure user stories are delivered on time (as tech lead)**
Good refinement (DoR), realistic capacity-based planning, breaking stories small, visible board and daily risk checks, early escalation of blockers/dependencies,
WIP limits, swarming on priorities, protecting the team from mid-sprint churn, CI/CD to remove release friction.

**Ensure the team writes good-quality code and follows processes**
Coding guidelines + `.editorconfig` + analyzers, **mandatory PR reviews** with a checklist, branch policies, SonarQube quality gate, test coverage
expectations, pairing/mob sessions on complex code, architecture decision records, tech-debt time each sprint, knowledge-sharing sessions, retrospectives
to improve the process.

**Code review approach (asked many times)**
What I check: correctness vs requirements/AC, readability and naming, SOLID/design and layering, error handling and logging, security (validation,
injection, secrets, authorization), performance (N+1, sync over async, unnecessary allocations, large payloads), tests (meaningful, edge cases),
consistency with existing patterns, no dead/commented code, migrations safe, configuration not hard-coded. Tone: ask questions, explain why, distinguish
blocking issues from suggestions, review promptly; small PRs. Tools: Azure DevOps/GitHub PRs, Sonar comments, checklists.
*"First principle you'd strictly check in a code review?"* — **single responsibility / readability**: if a change mixes concerns it's hard to review, test and maintain.

**Dev merging code without coverage** → branch policy requiring a passing pipeline with a coverage quality gate; reviewer rejects; coach on writing tests.

**Handling new client requirements mid-project** → clarify scope and value, estimate impact, involve the PO for prioritisation, change request if fixed-scope, update the plan transparently.

**How do you manage and improve team performance?** Clear goals and priorities, remove impediments, measure flow (cycle time, defect escape rate) not
individuals' hours, retros with action items, automation of repetitive work, growth plans for each person, recognition.

**Team size/teams led** — be specific: "led 6 developers + 2 QA; coordinated with 2 other teams on shared APIs".

---

## 3. Stakeholders and communication

**Difficulty:** Medium · **Asked:** 2 times in the question bank

- **Non-technical stakeholders**: speak in outcomes/risks/dates; use demos; confirm in writing.
- **Status reporting**: what's done, what's next, risks/blockers with mitigation, decisions needed.
- **Bad news** (delay, incident): early, honest, with options and a recovery plan.

---

## 4. Tech-lead technical responsibilities to mention

**Difficulty:** Hard · **Asked:** 21 times in the question bank

Architecture and design reviews, HLD/LLD documents, choosing patterns and libraries, NFRs (performance, security, scalability), estimation, CI/CD and
environments, production support rota and incident leadership, onboarding docs, cross-team API contracts, and keeping hands-on in critical code.
