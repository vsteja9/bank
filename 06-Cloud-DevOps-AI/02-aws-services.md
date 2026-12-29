# AWS Services (asked by several companies)

Mapping to Azure in brackets helps when you know one cloud better.

| AWS | What | Azure equivalent |
|---|---|---|
| **EC2** | Virtual machines; **Auto Scaling groups** add/remove instances by metrics/schedule | VMs + VM Scale Sets |
| **Lambda** | Serverless functions | Azure Functions |
| **ECS / Fargate / EKS** | Containers: ECS (AWS orchestrator), Fargate (serverless containers), EKS (Kubernetes) | Container Apps / AKS |
| **S3** | Object storage (buckets/objects) | Blob Storage |
| **EFS / FSx** | Managed shared file systems (NFS / Windows SMB) | Azure Files |
| **SQS** | Message queue (Standard / FIFO) | Service Bus queue / Storage queue |
| **SNS** | Pub/sub notifications (fan-out to SQS, Lambda, email, SMS) | Service Bus topics / Event Grid |
| **EventBridge** | Event bus/routing, schedules | Event Grid |
| **MSK / Kinesis** | Managed Kafka / streaming | Event Hubs |
| **API Gateway** | Managed API front door (REST/HTTP/WebSocket) | APIM |
| **DynamoDB** | Serverless NoSQL key-value | Cosmos DB |
| **RDS / Aurora** | Managed relational DBs | Azure SQL / PostgreSQL |
| **CloudWatch** | Metrics, logs, alarms, dashboards | Azure Monitor / App Insights |
| **IAM** | Users, roles, policies | Entra ID + Azure RBAC |
| **Secrets Manager / SSM Parameter Store** | Secrets and configuration | Key Vault / App Configuration |
| **CloudFormation / CDK** | Infrastructure as code | ARM/Bicep (Terraform on both) |
| **Elastic Load Balancing (ALB/NLB)** | L7 / L4 load balancers | App Gateway / Load Balancer |
| **CloudFront** | CDN | Front Door / Azure CDN |

---

## Lambda

**Difficulty:** Medium · **Asked:** 10 times in the question bank

- Event-driven functions (triggers: API Gateway, S3 events, SQS, SNS, EventBridge schedules, DynamoDB Streams, Kinesis). Pay per request + duration.
- **Limits/drawbacks** (asked "where not to use Lambda"): max **15-minute** execution, **cold starts** (worse with large packages/VPC — mitigate
  with provisioned concurrency/SnapStart), memory up to 10 GB, ephemeral `/tmp` storage, payload limits (6 MB sync invoke), stateless, concurrency limits,
  harder local debugging, cost can exceed containers at constant high load. Not for long-running jobs, steady heavy traffic, or stateful connections.
- **Lambda vs ECS:** Lambda for short event-driven tasks with spiky load and no server management; ECS/Fargate for long-running services, steady traffic,
  custom runtimes, more control.
- **.NET on Lambda:** `Amazon.Lambda.AspNetCoreServer` lets an ASP.NET Core API run behind API Gateway; Native AOT reduces cold starts.
- **API Gateway → Lambda flow:** client request → API Gateway (auth: IAM/Cognito/Lambda authorizer, throttling, validation, mapping) → invokes the Lambda
  with an event payload → Lambda returns a response object → API Gateway maps it to HTTP and returns it.
- **Querying ~1 GB of data from Lambda:** don't load it into Lambda memory — keep it in S3 and query with **Athena**/S3 Select, or in DynamoDB/RDS with
  indexes; for large processing use Step Functions + batching or ECS/Batch.

---

## S3

**Difficulty:** Easy · **Asked:** 7 times in the question bank

Buckets of objects (key + data + metadata), 11 nines durability, storage classes (Standard, Intelligent-Tiering, Standard-IA, Glacier tiers), lifecycle
rules, versioning, encryption (SSE-S3/KMS), event notifications (to Lambda/SQS/SNS/EventBridge).
- **Process a file placed in S3 with Lambda:** S3 **event notification** (`s3:ObjectCreated:*`) → Lambda (directly, or via SQS for buffering/retries) →
  Lambda reads the object with the SDK and parses it.
- **Share private files with a user:** **pre-signed URL** — a time-limited URL signed with your credentials granting GET (or PUT) for one object;
  generate it server-side and send it to the user (equivalent to an Azure SAS).
- **Fastest way to write SQS messages to S3 as a backup:** batch them (SQS `ReceiveMessage` up to 10 per call, aggregate many messages into one object
  per batch) or use **Kinesis Data Firehose** which buffers and writes to S3 automatically; avoid one S3 PUT per message.

---

## SQS and SNS

**Difficulty:** Medium · **Asked:** 10 times in the question bank

- **SQS**: pull-based queue. **Standard** = nearly unlimited throughput, at-least-once, best-effort ordering. **FIFO** = exactly-once processing and
  strict ordering per **message group**, lower throughput. **Visibility timeout** (like Service Bus lock) hides a received message while processing; delete
  after success. **Long polling** reduces empty receives. **DLQ** via a redrive policy after `maxReceiveCount` failures.
- **Why SQS / benefits over traditional ways:** decouples producers and consumers, absorbs spikes (load levelling), retries/DLQ built in, fully managed
  and scales automatically, no broker to run (vs self-hosted RabbitMQ).
- **SNS**: push-based pub/sub — one message to many subscribers (SQS queues, Lambda, HTTP, email, SMS). **SNS vs SQS:** SNS pushes to many
  subscribers immediately (fan-out, no persistence for later pull); SQS stores messages until a consumer pulls them (one consumer per message).
  **SNS → multiple SQS queues** = classic **fan-out** pattern.
- **Downstream system down for maintenance — stop processing without losing messages:** messages wait in SQS (retention up to 14 days); disable the Lambda
  event source mapping or scale consumers to zero, then re-enable; or let failures go to the DLQ and redrive later. Don't let retries burn into the DLQ during planned downtime.
- **SQS vs MSK (Kafka):** SQS = simple managed queue, messages deleted after processing, no replay. Kafka (MSK) = distributed **log**: ordered partitions,
  retention and **replay**, multiple consumer groups reading the same stream, very high throughput — for event streaming/analytics.
- **Process DLQ messages automatically:** a Lambda/consumer on the DLQ that classifies errors, fixes or redrives (SQS **DLQ redrive** to the source queue), alerts on non-retryable ones.

---

## IAM, CloudWatch, CDK, Parameter Store

**Difficulty:** Medium · **Asked:** 10 times in the question bank

- **IAM role vs policy:** a **policy** is a JSON document of permissions (`Allow s3:GetObject on arn:...`); a **role** is an identity that services/users
  **assume** to get temporary credentials, with policies attached. Users/groups get policies too; prefer roles (no long-lived keys).
- **CloudWatch:** metrics (built-in + custom), **Logs** (log groups/streams, Logs Insights queries), **alarms** (notify SNS, trigger auto scaling), dashboards,
  synthetic canaries, X-Ray/ServiceLens for tracing. Logs arrive from Lambda automatically, from ECS via the awslogs driver/FireLens, from EC2 via the CloudWatch agent.
- **CDK vs CloudFormation:** CloudFormation = declarative JSON/YAML templates (the engine); **CDK** = define infrastructure in real languages (C#,
  TypeScript, Python) with loops/abstractions, which **synthesises** CloudFormation templates.
- **SSM Parameter Store:** hierarchical key/value config and secrets (`/myapp/prod/DbConnection`, SecureString encrypted with KMS), versioned, IAM-controlled;
  .NET reads it via `Amazon.Extensions.Configuration.SystemsManager` (`builder.Configuration.AddSystemsManager("/myapp/prod")`). Secrets Manager adds rotation.
- **EC2 + Auto Scaling + Lambda + SNS** scenario: web tier on EC2 in an Auto Scaling group behind an ALB scales on CPU; CloudWatch alarm → SNS notifies the team; Lambda handles background events.
