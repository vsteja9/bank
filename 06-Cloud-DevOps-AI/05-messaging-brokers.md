# Message Queues and Brokers — Concepts, RabbitMQ, Kafka, Azure Service Bus

(Azure Service Bus specifics — peek-lock, DLQ, sessions, duplicate detection — are in [01-azure-services.md §4](01-azure-services.md).
AWS SQS/SNS are in [02-aws-services.md](02-aws-services.md).)

---

## 1. What is message queuing and why use a broker?

**Difficulty:** Medium · **Asked:** 45 times in the question bank

A **message queue** stores messages sent by a **producer** until a **consumer** processes them — asynchronous, decoupled communication.

**Why use a broker between services instead of direct HTTP calls?**
- **Decoupling** in time and space: the producer doesn't need the consumer to be up or even know who it is.
- **Load levelling**: absorb traffic spikes; consumers process at their own pace (Queue-Based Load Leveling pattern).
- **Reliability**: messages are persisted; retries and dead-lettering when processing fails.
- **Scalability**: add consumers (competing consumers) to increase throughput.
- **Fan-out / pub-sub**: one event, many independent subscribers.
- **Long-running work** off the request path (return 202 immediately).

**Core components of a message broker:** producer/publisher, **broker** (server), **queue** (point-to-point) and **topic/exchange** (pub-sub routing),
**subscription/binding**, consumer/subscriber, **acknowledgement** (ack/complete), **dead-letter queue**, message (body + headers/properties + id + correlation id + TTL).

**Principles to mention:** at-least-once delivery → **idempotent consumers**; ordering only where needed (sessions/partitions); poison-message handling;
small messages (store large payloads in Blob and send a reference — *claim-check pattern*); correlation IDs for tracing; schema/versioning of message contracts.

**Delivery guarantees:** at-most-once (may lose), **at-least-once** (may duplicate — the common default), exactly-once (expensive; approximated with
idempotency/deduplication or transactional outbox + inbox).

**Handling failures in message delivery:** retries with backoff (broker redelivery), DLQ after max attempts, alerts on DLQ depth, a tool to inspect and
resubmit, idempotent handlers, outbox on the sender side so messages aren't lost if the broker was unreachable during the DB commit.

**Point-to-point vs pub-sub (asked as two scenarios):**
- *One publisher, multiple components each listening to the same message copy* → **pub/sub** (topic + subscriptions / fan-out exchange / Kafka consumer groups).
- *One publisher, multiple consumers but only one consumes each message* → **queue with competing consumers**.

---

## 2. RabbitMQ

**Difficulty:** Medium · **Asked:** 8 times in the question bank

- Open-source broker implementing **AMQP 0-9-1**. Producers publish to an **exchange**; exchanges route to **queues** via **bindings**; consumers read queues.
- **Exchange types:** **direct** (routing key exact match), **topic** (pattern match `order.*.created`), **fanout** (broadcast to all bound queues),
  **headers** (match on headers).
- Acknowledgements (manual ack/nack/requeue), prefetch (QoS), durable queues + persistent messages, **dead-letter exchanges**, TTL, priority queues,
  quorum queues for HA, streams (log-like).
- **.NET**: `RabbitMQ.Client`, or abstractions **MassTransit** / NServiceBus / EasyNetQ (retries, outbox, sagas built in).
- Microservice communication with RabbitMQ: each service publishes domain events to a topic exchange; interested services bind their own queues;
  challenges faced — duplicate deliveries (idempotency), ordering, poison messages, schema changes between versions, monitoring queue depth, connection/channel management.

---

## 3. Apache Kafka

**Difficulty:** Hard · **Asked:** 3 times in the question bank

- Distributed **commit log / event streaming platform**. **Topics** split into **partitions** (ordered, append-only); messages have **offsets**;
  data is **retained** (by time/size) so consumers can **replay**.
- **Consumer groups**: each partition is read by one consumer in a group → parallelism = number of partitions; different groups each get all messages.
- Ordering guaranteed **within a partition** (use a key like OrderId to keep related events together).
- Very high throughput, horizontal scaling, durability via replication. Ecosystem: Kafka Connect, Kafka Streams, Schema Registry.
- Managed: Confluent Cloud, AWS MSK, **Azure Event Hubs** (Kafka-compatible endpoint).
- **.NET**: `Confluent.Kafka`.

---

## 4. Comparison

**Difficulty:** Medium · **Asked:** 5 times in the question bank

| | Azure Service Bus | RabbitMQ | Kafka |
|---|---|---|---|
| Type | Managed enterprise broker | Broker (self-hosted or managed) | Distributed log / streaming |
| Model | Queues + topics/subscriptions | Exchanges → queues | Topics → partitions, consumer groups |
| Message after consumption | Deleted on complete | Deleted on ack | **Retained** (replay possible) |
| Ordering | Sessions (FIFO per session) | Per queue (single consumer) | Per partition |
| Throughput | High | High | **Very high** (millions/sec) |
| Features | DLQ, duplicate detection, scheduled msgs, transactions, filters | Flexible routing, DLX, priorities, plugins | Retention, replay, stream processing, compaction |
| Best for | Business commands/events in Azure, reliable workflows | Flexible routing, on-prem/cloud-agnostic microservices | Event streaming, analytics, event sourcing, logs/telemetry |

**Topic vs queue (asked):** queue = each message to one consumer; topic = each subscriber gets a copy.
**Can we have FIFO in topics?** Service Bus: yes, with **sessions** on subscriptions; Kafka: per partition; SNS FIFO topics → SQS FIFO queues.
**Alternatives to Service Bus:** Storage Queues (simple/cheap), Event Grid (event routing), Event Hubs (streaming), RabbitMQ, Kafka, AWS SQS/SNS, ActiveMQ.
**Microservices "choreography" via events** — see [../05-ProblemSolving-Design/06-architecture-microservices.md](../05-ProblemSolving-Design/06-architecture-microservices.md).
