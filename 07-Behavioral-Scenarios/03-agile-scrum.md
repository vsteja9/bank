# Agile, Scrum, Kanban, Estimation

---

## 1. Agile

**Difficulty:** Easy · **Asked:** 19 times in the question bank

**Agile** = iterative, incremental delivery with frequent feedback, collaboration and adaptability (Agile Manifesto: individuals and interactions over
processes and tools; working software over comprehensive documentation; customer collaboration over contract negotiation; responding to change over
following a plan). 12 principles include early and continuous delivery, welcoming changing requirements, sustainable pace, technical excellence, self-organising teams.

**Agile vs Waterfall:** Waterfall = sequential phases (requirements → design → build → test → deploy), change is expensive, value arrives at the end;
Agile = short iterations delivering working increments, change is expected, continuous feedback.
**Negatives of Agile** (asked): can lack long-term predictability/documentation, scope creep if the PO isn't disciplined, needs engaged stakeholders and
mature teams, meeting overhead, estimation misuse ("velocity as a performance metric").

---

## 2. Scrum

**Difficulty:** Easy · **Asked:** 23 times in the question bank

**Roles:** **Product Owner** (owns and orders the product backlog, maximises value, accepts work), **Scrum Master** (servant leader — coaches the process,
removes impediments, facilitates events), **Developers** (cross-functional team that builds the increment; includes QA). (The Scrum Guide 2020 says "accountabilities".)

**Events (ceremonies):**
| Event | Purpose | Typical length (2-week sprint) |
|---|---|---|
| **Sprint** | Time-box (1–4 weeks, commonly 2) producing a usable increment | 2 weeks |
| **Sprint Planning** | Choose the sprint goal and backlog items, plan the work | up to 4 h |
| **Daily Scrum** | 15-minute sync: progress toward the goal, plan for the day, impediments | 15 min |
| **Sprint Review** | Demo the increment to stakeholders, gather feedback, adapt the backlog | up to 2 h |
| **Sprint Retrospective** | Inspect the process and team; agree improvements | up to 1.5 h |
| **Backlog refinement** (ongoing activity) | Clarify, split and estimate upcoming items | ~10% of capacity |

**Artifacts:** **Product backlog** (all desired work for the product, ordered by the PO, with the Product Goal), **Sprint backlog** (items selected for this
sprint + the plan, owned by the developers, with the Sprint Goal), **Increment** (done, usable work, with the Definition of Done).
*Product backlog vs sprint backlog* → that difference.

**When does QA start in Scrum?** From the beginning — QA participates in refinement (acceptance criteria, test scenarios), tests stories as soon as they're
ready during the sprint (not at the end), automates regression; testing is part of the Definition of Done.

---

## 3. Definition of Done vs Definition of Ready vs Acceptance Criteria

**Difficulty:** Medium · **Asked:** 5 times in the question bank

- **Definition of Ready (DoR)**: when a backlog item is ready to be pulled into a sprint — clear description, acceptance criteria, estimated, dependencies
  known, designs available, small enough.
- **Definition of Done (DoD)**: team-wide quality checklist for **every** item — code reviewed and merged, unit/integration tests written and passing,
  coverage/quality gate met, acceptance criteria verified by QA/PO, documentation updated, deployed to the test environment, no critical bugs.
- **Acceptance criteria**: conditions specific to **one** story (Given/When/Then) that must be met for the PO to accept it.
- **"Definition of done vs definition of completed"** — "completed" is informal (developer finished coding); "Done" means it meets the full DoD and is potentially shippable.
- **Story meets all AC, PO is fine, but QA disagrees** — check whether QA's concern is a missed AC, a DoD item, or a new requirement: if it's a defect
  against AC/DoD, fix it; if it's new scope, create a new story with the PO; discuss openly in the team rather than overriding QA.
- **ACs are not clear in a story assigned to you** → raise it immediately with the PO/BA, propose concrete AC, don't start building on assumptions (or document assumptions and get sign-off), move it back to refinement if needed.

---

## 4. Estimation, story points, velocity

**Difficulty:** Medium · **Asked:** 12 times in the question bank

- **Story points** = relative measure of **effort + complexity + uncertainty** compared to a reference story, not hours. Fibonacci-like scale
  (1, 2, 3, 5, 8, 13, 20…) — gaps grow because uncertainty grows with size. *"What does 1 story point mean?"* — the smallest well-understood piece of
  work in your team's reference set (the meaning is team-relative).
- **Planning poker**: everyone estimates privately, reveal together, discuss outliers, re-vote — avoids anchoring.
- **Velocity** = story points completed per sprint (average of the last few) — used for **forecasting** capacity, not for comparing teams.
- **Estimate something you know little about** → a **spike** (time-boxed research story) to reduce uncertainty, then estimate; or estimate a range and refine.
- **How do you estimate your work?** Break down into tasks (API, DB, UI, tests, review, deployment), compare with similar past work, add buffer for unknowns/integration, re-estimate when learning changes.
- **Spill-over**: unfinished items go back to the product backlog; the PO re-prioritises them for the next sprint (they're re-estimated for remaining work only
  if your team does that); the **velocity counts only completed points**; discuss the cause in the retrospective. It doesn't "replace" the new sprint's plan — it competes for capacity.

---

## 5. Kanban vs Scrum

**Difficulty:** Easy · **Asked:** 2 times in the question bank

| | Scrum | Kanban |
|---|---|---|
| Cadence | Fixed-length sprints | Continuous flow |
| Roles | PO, SM, Developers | No prescribed roles |
| Change during iteration | Sprint backlog stable (scope negotiable with the PO) | Anytime (pull system) |
| Key metrics | Velocity, burndown | **Lead time, cycle time, throughput**, WIP |
| Limits | Sprint capacity | **WIP limits** per column |
| Best for | Product development with planned increments | Support/ops, continuous incoming work |

**Pair programming** = two developers at one workstation (driver/navigator) — better quality, knowledge sharing. **Backlog** = ordered list of work.
**Velocity** = completed points per sprint.

---

## 6. Sprint scenarios

**Difficulty:** Medium · **Asked:** 5 times in the question bank

**PO (or another PO) asks to add a new story mid-sprint** → understand urgency/value; if it's urgent, the PO can negotiate scope with the team: swap out
work of similar size that hasn't started (sprint goal must remain achievable); if not urgent, add it to the product backlog for the next planning; an
emergency that invalidates the sprint goal → PO may cancel the sprint (rare). Make the trade-off visible rather than silently overcommitting.

**Tight sprint and too much work — distribute the workload** → re-check priorities with the PO, focus on the sprint goal, split stories, swarm on the highest-priority
items, remove blockers quickly, pair on complex parts, de-scope low-value items transparently.

**User story allocation/tracking to meet deadlines** → sprint board (Jira/Azure Boards), daily stand-up, burndown chart, WIP limits, early risk flagging.

**Technical vs business functionality — how to prioritise?** Business value first, but make technical debt/infra work visible with its business impact
(risk, speed, cost); reserve a capacity percentage for tech debt each sprint; negotiate with the PO using data.

**What activities do you do in Jira/Azure Boards?** Create/refine stories and tasks, estimate, log work, update status, link commits/PRs, raise bugs, track
sprints with boards/burndowns, dashboards/filters.
