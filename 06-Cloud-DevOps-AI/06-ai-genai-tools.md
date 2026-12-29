# AI, Generative AI, Agents and AI Coding Tools

Recent interviews (2025–2026) increasingly ask: *"Do you use AI tools? Which? What impact? How do you write prompts?
What is GenAI / Agentic AI / LLM / RAG?"* — and one company asked about **Claude Code skills**.

---

## 1. Core concepts

**Difficulty:** Easy · **Asked:** 15 times in the question bank

| Term | Meaning |
|---|---|
| **AI** | Systems performing tasks that normally need human intelligence |
| **Machine Learning (ML)** | Models learn patterns from data instead of explicit rules (classification, regression, recommendations) |
| **Deep learning** | ML with multi-layer neural networks (vision, speech, language) |
| **NLP** | Natural Language Processing — understanding/generating human language (sentiment, translation, entity extraction) |
| **Generative AI (GenAI)** | Models that **generate new content** — text, code, images, audio — from a prompt |
| **LLM** (Large Language Model) | A transformer neural network trained on huge text corpora to **predict the next token**; can follow instructions, summarise, reason, write code (GPT, Claude, Gemini, Llama) |
| **Token** | Unit of text the model processes (~¾ of an English word); context windows and pricing are measured in tokens |
| **Context window** | How much text (prompt + documents + conversation) the model can consider at once |
| **Prompt** | The input/instructions to the model; **system prompt** sets behaviour/role |
| **Embedding** | A vector representing the meaning of text; similar meanings → nearby vectors (semantic search) |
| **RAG** (Retrieval-Augmented Generation) | Retrieve relevant documents (vector/hybrid search) and put them in the prompt so the LLM answers from **your data** with citations — reduces hallucination, no retraining |
| **Fine-tuning** | Further training a model on your examples to change style/format/domain behaviour |
| **Hallucination** | Confident but wrong/made-up output — mitigate with grounding (RAG), citations, validation, lower temperature, human review |
| **Agent / Agentic AI** | An LLM that **plans and takes actions** in a loop: decides which **tools** to call (APIs, DB queries, code execution, search), observes results, iterates until the goal is done |
| **Tool / function calling** | The model outputs a structured call (`get_order_status(orderId)`) that your code executes and returns to the model |
| **MCP** (Model Context Protocol) | An open protocol for connecting AI assistants/agents to tools and data sources through standard "servers" |
| **Multi-agent** | Several specialised agents (planner, coder, reviewer) collaborating |

**GenAI vs Agentic AI (asked):** GenAI *produces content* in response to a prompt (one-shot or chat). Agentic AI *pursues a goal autonomously*:
it plans steps, calls tools, reads results, and acts (book a meeting, fix a failing test, triage a ticket), usually with guardrails and human approval for risky actions.
**Where does the LLM fit in GenAI/agentic AI?** It's the "brain": generates text in GenAI, and in agents it reasons about the next step and chooses tools.

---

## 2. Building AI features in a .NET application

**Difficulty:** Medium · **Asked:** 8 times in the question bank

- **Azure OpenAI / Azure AI Foundry**, OpenAI, Anthropic (Claude) APIs, or open models — called from .NET via official SDKs or abstractions:
  **Microsoft.Extensions.AI** (`IChatClient` abstraction), **Semantic Kernel** (plugins/functions, planners, memory, agents), Azure AI Search for RAG vectors.
- **RAG architecture:** ingest documents → chunk → create embeddings → store in a vector index (Azure AI Search, Cosmos DB vector search, PostgreSQL pgvector,
  Qdrant) → at question time embed the query → retrieve top chunks (hybrid keyword + vector, rerank) → prompt the LLM with the chunks → answer with citations.
- **Production concerns:** prompt injection (treat retrieved/user content as data, restrict tools, validate outputs), PII and data residency, content
  filtering, cost (tokens) and latency (streaming responses, caching, smaller models for simple tasks), evaluation (test sets, groundedness metrics),
  observability (log prompts/responses safely, OpenTelemetry GenAI conventions), rate limits/retries, human-in-the-loop for actions.
- **Examples to mention from a project:** document data extraction (resumes/invoices → structured JSON), support-ticket summarisation and routing,
  natural-language search over internal docs (RAG), code review assistant in CI, chatbot over product catalogue with function calling to the Orders API.
- **Bot Framework** (asked by one company, older stack): Azure Bot Service + Bot Framework SDK — **dialogs** (waterfall/component dialogs for multi-turn
  conversations), turn context, state (user/conversation), channels (Teams, web chat), and **LUIS** (Language Understanding — intents and entities;
  now retired in favour of **CLU** in Azure AI Language, and increasingly LLM-based bots).

---

## 3. AI coding tools — how to talk about your usage

**Difficulty:** Easy · **Asked:** 14 times in the question bank

**Tools:** GitHub Copilot (inline completions, chat, **agent mode**, code review, coding agent assigned to issues), Claude Code (terminal/IDE agent),
Cursor, ChatGPT/Claude chat, Amazon Q Developer, Gemini Code Assist.

**What they expect to hear (asked as "impact of AI tools", "how do you rate yourself"):** concrete use cases + judgement:
- Boilerplate (DTOs, mappings, EF configurations), unit test generation and edge cases, regex/LINQ/SQL drafting, explaining legacy code, migrations
  (.NET Framework → .NET 8 suggestions), documentation/PR descriptions, debugging help from stack traces, scaffolding React components.
- **You remain accountable**: review every line, run tests, check security (no secrets in prompts, licensing), verify APIs actually exist (models
  can hallucinate methods), keep changes small. Measured impact example: "~20–30% faster on boilerplate and tests; no change in review standards."
- Team practice: shared prompt files/instructions (`.github/copilot-instructions.md`, `CLAUDE.md`), agreed rules on what can be shared with AI tools.

**Prompting well (asked: "how would you craft prompts in agent mode to write a new endpoint?"):**
1. **Context**: tech stack and versions (.NET 8, EF Core, minimal APIs/controllers), project structure, existing patterns to follow ("follow `OrdersController` and `IOrderService`").
2. **Task**: precise requirement — route, verb, request/response DTOs, validation rules, status codes, authorization policy.
3. **Constraints**: coding standards, no new packages, async + CancellationToken, logging conventions, error format (ProblemDetails).
4. **Acceptance criteria**: unit tests with xUnit/Moq for success, validation failure, not-found; build and tests must pass.
5. **Process**: ask it to **plan first**, then implement in small steps; review the diff; iterate with specific feedback.

Example: *"In `src/Orders.Api` add `GET /api/orders/{id}/invoice` returning `InvoiceDto` (see `Contracts/`). Follow the pattern in `OrdersController`.
Use `IInvoiceService` (create it in Application with an EF Core implementation in Infrastructure). Require policy `CanReadOrders`. Return 404 if the order
doesn't exist, ProblemDetails for errors. Add xUnit tests for 200/404. Don't add NuGet packages. Show me the plan before writing code."*

**What's wrong with a vague prompt?** (asked with *"Plan a workshop with my team followed by dinner"*) — missing context and constraints: team size,
date/time, location, budget, goal/agenda of the workshop, duration, dietary needs, output format expected (agenda? email? checklist?). A good prompt states
role, goal, context, constraints, and the desired output format; the model can also be asked to ask clarifying questions first.

**Claude Code skills (asked):** reusable, packaged instructions (a `SKILL.md` with optional scripts/resources) that Claude loads when a task matches —
e.g. "our deployment checklist" or "how we write migrations" — so the agent follows team-specific workflows consistently. Related: `CLAUDE.md` project
memory, slash commands, hooks (run scripts on events), MCP servers for tools.

**Perspective on AI tools (asked):** positive but disciplined — they accelerate learning and routine work; risks are over-reliance, subtle bugs,
security/licensing leaks; mitigate with reviews, tests, policies, and keeping fundamentals strong (which is why interviews still test them).
