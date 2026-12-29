# CI/CD, Azure DevOps, Git, Code Quality, Deployment Strategies, IaC

---

## 1. CI vs CD vs CD

**Difficulty:** Easy · **Asked:** 49 times in the question bank

- **Continuous Integration (CI):** every push/PR is automatically **built and tested** (unit tests, static analysis) and merged frequently → find integration bugs early.
- **Continuous Delivery:** every change that passes CI is **deployable**; release to production is a **manual approval** away.
- **Continuous Deployment:** every passing change goes to production **automatically**, no manual gate.

**Typical pipeline for a .NET + React app ("explain your CI/CD process"):**
1. Developer creates a feature branch → PR to `main`/`develop` → **branch policy**: build validation + required reviewers + linked work item.
2. **CI (build pipeline)**: restore → build → unit tests with coverage → **SonarQube/SonarCloud** analysis + **quality gate** → security scans (dependencies,
   secrets, containers) → `dotnet publish` / `npm run build` → Docker image build & push to ACR (tagged with version/commit SHA) → publish artifacts.
3. **CD (release/stages)**: deploy to **Dev** (automatic) → integration/smoke tests → **QA/UAT** (approval) → **Staging slot** → **Production** (approval, deployment
   window) via **slot swap**/blue-green/canary → post-deployment **health checks** and smoke tests → monitor App Insights; automatic rollback on failure.
4. **Database**: EF migration bundle / DACPAC deployed in the release with a backup and a reviewed script.
5. **Infrastructure**: Bicep/Terraform applied by the pipeline (plan → approve → apply).
6. **Secrets**: variable groups linked to Key Vault / GitHub secrets / OIDC federated credentials — never in YAML.

**Azure DevOps YAML pipeline (multi-stage):**
```yaml
# no-run
trigger: { branches: { include: [ main ] } }
pool: { vmImage: ubuntu-latest }
variables: { buildConfiguration: Release }

stages:
- stage: Build
  jobs:
  - job: Build
    steps:
    - task: UseDotNet@2
      inputs: { packageType: sdk, version: 8.0.x }
    - script: dotnet restore
    - script: dotnet build --configuration $(buildConfiguration) --no-restore
    - script: dotnet test --configuration $(buildConfiguration) --no-build --collect:"XPlat Code Coverage"
    - task: PublishCodeCoverageResults@2
      inputs: { summaryFileLocation: '$(Agent.TempDirectory)/**/coverage.cobertura.xml' }
    - script: dotnet publish src/OrdersApi -c $(buildConfiguration) -o $(Build.ArtifactStagingDirectory)
    - publish: $(Build.ArtifactStagingDirectory)
      artifact: api

- stage: DeployProd
  dependsOn: Build
  condition: and(succeeded(), eq(variables['Build.SourceBranch'], 'refs/heads/main'))
  jobs:
  - deployment: Deploy
    environment: production            # approvals and checks configured on the environment
    strategy:
      runOnce:
        deploy:
          steps:
          - task: AzureWebApp@1
            inputs:
              azureSubscription: 'prod-service-connection'
              appName: 'orders-api-prod'
              deployToSlotOrASE: true
              slotName: staging
              package: '$(Pipeline.Workspace)/api'
          - task: AzureAppServiceManage@0
            inputs: { azureSubscription: 'prod-service-connection', Action: 'Swap Slots', WebAppName: 'orders-api-prod', SourceSlot: staging }
```
- **YAML vs Classic pipelines:** YAML = pipeline as code (versioned with the app, reviewed in PRs, reusable templates, multi-stage); Classic = UI-designed
  build/release definitions (older, not versioned in Git). Prefer YAML. Classic steps: create a build definition (agent pool, tasks, triggers, artifacts) and a release definition (artifacts, stages, approvals).
- **Agents:** Microsoft-hosted (clean VM per run) vs **self-hosted** (your VM/VMSS — needed for private networks, special tools, caching). *"Configure a VM
  for Azure DevOps pipelines"* → install the agent, register it to an agent pool with a PAT/service principal, or use VM Scale Set agents.
- **GitHub Actions** equivalent: `.github/workflows/*.yml` with jobs/steps, `azure/login` with OIDC, environments with protection rules.
- **Other tools seen in the sheets:** Jenkins (Jenkinsfile pipelines), TeamCity (build server) + **Octopus Deploy** (release orchestration), GitLab CI.
- **Pipeline issues you might mention (asked "issues in CI/CD runs and how you solved them"):** flaky tests (quarantine + fix), NuGet/npm restore failures
  (caching, feed auth), expired service connection secrets (switch to workload identity federation), agent disk full, slot swap failing on warm-up
  (health-check path + `applicationInitialization`), migrations failing (idempotent scripts), environment config drift (IaC).

---

## 2. Code quality: SonarQube, static analysis, quality gates

**Difficulty:** Easy · **Asked:** 16 times in the question bank

- **SonarQube / SonarCloud** — static code analysis: **bugs**, **vulnerabilities**, **security hotspots**, **code smells** (maintainability), duplications,
  coverage (imported from test reports), cognitive complexity. Ratings A–E; **Quality Gate** = pass/fail conditions (e.g. new code: coverage ≥ 80%,
  no new bugs/vulnerabilities, duplication < 3%). *"Metrics in SonarQube"* → those.
- **Integrate into CI:** SonarQube prepare task → build → test with coverage → analyse → publish quality gate result; make the gate a **required
  status check** on PRs so failing code can't merge (*"quality gates to prevent build failures/bad merges"*).
- *"Does SonarQube suggest compile-time coding guidelines?"* — it analyses source code statically (not at compile time per se); for **compile-time** rules use
  Roslyn analyzers / `.editorconfig` (`TreatWarningsAsErrors`), **SonarLint** gives feedback in the IDE while coding.
- **Typical Sonar suggestions:** unused variables/parameters, empty catch, `async void`, disposables not disposed, high cognitive complexity, duplicated
  blocks, hard-coded credentials, SQL injection risks, missing `ConfigureAwait`, `Task.Result` usage, magic numbers.
- **Static code analysis** = examining code without running it (Sonar, Roslyn analyzers, StyleCop, CodeQL). **Dynamic analysis** = while running (profilers, DAST).
- **Code review checklist** — see [../05-ProblemSolving-Design/04-solid-principles.md](../05-ProblemSolving-Design/04-solid-principles.md).

---

## 3. Git and branching strategies

**Difficulty:** Easy · **Asked:** 15 times in the question bank

**Branching strategies (asked often):**
- **GitFlow**: `main` (production), `develop` (integration), `feature/*`, `release/*` (stabilisation), `hotfix/*` (from main, merged back to main and develop).
  Good for scheduled releases and multiple supported versions; heavier.
- **GitHub Flow**: short-lived `feature/*` branches off `main` → PR → merge → deploy. Simple, for continuous delivery.
- **Trunk-based development**: everyone integrates to `main` at least daily with very short-lived branches + **feature flags**; requires strong CI. Best for CI/CD maturity.
- **Release branching**: cut `release/1.4` for stabilisation and hotfixes while `main` moves on.
- **Versions deployed to Azure**: tag releases (`v1.4.0`, semantic versioning), build number in the pipeline, image tags = version/commit SHA, release notes from PRs.

**Commands/concepts asked:**
| Concept | Meaning |
|---|---|
| `git merge` | Combines branches with a **merge commit** (preserves history as it happened) |
| `git rebase` | Re-applies your commits on top of another branch → **linear history**; rewrites commit hashes — don't rebase shared/pushed branches |
| `git cherry-pick <sha>` | Apply one specific commit to the current branch **without merging** the whole branch (hotfix to a release branch) |
| `git revert <sha>` | New commit that undoes a commit (safe for shared history) — "rollback" in Git |
| `git reset` | Move the branch pointer (soft/mixed/hard) — rewrites local history |
| `git stash` | Temporarily shelve uncommitted changes |
| Squash merge | Combine a PR's commits into one on merge |
| `fetch` vs `pull` | fetch downloads; pull = fetch + merge (or rebase) |
| Merge conflict | Same lines changed on both sides — resolve manually, test, commit |

**How often merge release ↔ development?** Merge `main`/`develop` into long-lived branches frequently (daily) to keep conflicts small; merge hotfixes back immediately.
**Where was the source code stored?** Azure Repos / GitHub / GitLab / Bitbucket — with branch protection, required reviews, CODEOWNERS.

---

## 4. Deployment strategies and zero-downtime

**Difficulty:** Medium · **Asked:** 36 times in the question bank

| Strategy | How | Pros / cons |
|---|---|---|
| **Rolling** | Replace instances gradually (K8s default) | No extra infra; mixed versions during rollout |
| **Blue-green** | Two identical environments; deploy to idle (green), test, switch traffic (DNS/LB/**slot swap**) | Instant rollback (switch back); double resources |
| **Canary** | Send a small % of traffic to the new version, increase gradually while watching metrics | Limits blast radius; needs traffic splitting + monitoring |
| **Feature flags** | Deploy code dark, enable per user/percentage at runtime (Azure App Configuration, LaunchDarkly) | Decouples deploy from release; flag debt |
| **Recreate** | Stop old, start new | Simple; downtime |
| **A/B testing** | Route user segments to variants to measure behaviour | Product experimentation |

**Zero-downtime on Azure:** App Service **deployment slots** (deploy to staging, warm up, **swap**; swap back to roll back), Container Apps revisions with
traffic splitting, AKS rolling updates with readiness probes + `maxUnavailable: 0`, Front Door for multi-region; **backward-compatible DB migrations**
(expand/contract) so old and new versions work during the switch; drain connections; health checks.
**Rollback in microservices:** redeploy the previous image tag/Helm release (`helm rollback`, `kubectl rollout undo`), swap slots back, feature-flag off;
DB changes must be backward compatible (roll forward for schema), sagas compensate business transactions.
**Deploying multiple microservices:** independent pipelines per service, versioned contracts, Helm/GitOps, deploy order respecting dependencies (or make them tolerant), canary per service.

**Steps for the first production deployment of a .NET Core app (asked):** environments and IaC ready, configuration per environment (Key Vault, app settings),
`ASPNETCORE_ENVIRONMENT=Production`, HTTPS/custom domain/certificates, DB migrated + backup, logging/App Insights and alerts, health checks, scaling rules,
security review (CORS, auth, secrets), smoke tests, rollback plan, communication to stakeholders.

**Hotfix for a high-priority production issue:** branch `hotfix/*` from the production tag/main → minimal fix + test → PR fast-track review → pipeline to
staging → verify → production (slot swap) → monitor → merge the hotfix back into develop/main → RCA and follow-up tasks.

**Health checks after deployment:** automated smoke tests hitting `/health` and key endpoints, App Service Health Check feature, synthetic availability tests,
watch error rates/latency dashboards for the first minutes, automated rollback if thresholds are breached.

**Big release with infrastructure changes — making sure it succeeds:** IaC with `what-if`/`terraform plan` reviewed, deploy to a prod-like staging first,
feature flags, release checklist and runbook, backups, canary/blue-green, monitoring and on-call during the window, rollback plan rehearsed.

---

## 5. Infrastructure as Code (IaC)

**Difficulty:** Medium · **Asked:** 2 times in the question bank

- **ARM templates** (JSON, Azure-native, verbose) → **Bicep** (Azure's DSL that compiles to ARM, much more readable, day-zero support for new Azure features).
- **Terraform** (HashiCorp HCL, **multi-cloud**, **state file** tracks real resources, `plan`/`apply`, large provider ecosystem). Pulumi = IaC in C#/TS.
- Benefits: repeatable environments, version control and reviews, no config drift, disaster recovery (recreate), parallel environments.

```bicep
// no-run  (Bicep)
param location string = resourceGroup().location
param appName string
resource plan 'Microsoft.Web/serverfarms@2023-01-01' = {
  name: '${appName}-plan'
  location: location
  sku: { name: 'P1v3' }
  kind: 'linux'
  properties: { reserved: true }
}
resource app 'Microsoft.Web/sites@2023-01-01' = {
  name: appName
  location: location
  identity: { type: 'SystemAssigned' }                       // managed identity for Key Vault/SQL access
  properties: {
    serverFarmId: plan.id
    httpsOnly: true
    siteConfig: { linuxFxVersion: 'DOTNETCORE|8.0', healthCheckPath: '/health' }
  }
}
```

---

## 6. Release management and SDLC (asked)

**Difficulty:** Easy · **Asked:** 6 times in the question bank

- **SDLC** activities beyond coding: requirements/refinement, design (HLD/LLD), estimation, coding, code review, testing (unit/integration/QA/UAT),
  documentation, deployment, monitoring, maintenance/support.
- **Release management**: plan release scope/versions, release branches/tags, change approvals (CAB), release notes, deployment windows,
  go/no-go checklist, rollback plan, post-release verification and communication.
- **Automated build process**: every commit triggers a pipeline that builds, tests, analyses and packages the app without manual steps.
- **Environments**: Dev → QA → UAT → Staging → Production; promote the **same artifact** through all of them (build once, deploy many) with environment-specific configuration.
- **What does `dotnet publish` output?** The compiled app + dependencies ready to deploy (see 02-DotNet/04).
- **Shell/batch scripting** (asked): deployment scripts (PowerShell/Bash in pipelines), log cleanup, health checks, DB backup scripts — `set -x` in Bash
  prints each command before it's executed (asked: "shell command to display each command before execution").
