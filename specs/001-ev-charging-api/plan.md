# Implementation Plan: [FEATURE]

**Branch**: `[###-feature-name]` | **Date**: [DATE] | **Spec**: [link]
**Input**: Feature specification from `/specs/[###-feature-name]/spec.md`

**Note**: This template is filled in by the `/speckit.plan` command. See `.specify/templates/commands/plan.md` for the execution workflow.

## Summary

Implement a serverless AWS backend providing `GET` and `POST` endpoints for EV charging status and exercise telemetry. The implementation uses Node.js (TypeScript) Lambdas deployed to AWS Lambda running in a VPC, fronted by API Gateway (regional). A Lambda Authorizer will validate `CIPtoken` header values. Configuration will be managed by AWS AppConfig and secrets via Secrets Manager or SSM. Persistent telemetry and the star-schema fact tables will be stored in Aurora PostgreSQL.

## Technical Context

<!--
  ACTION REQUIRED: Replace the content in this section with the technical details
  for the project. The structure here is presented in advisory capacity to guide
  the iteration process.
-->

**Language/Version**: Node.js LTS (recommend Node 20.x or latest LTS at implementation), TypeScript 5.x
**Primary Dependencies**: `@aws-sdk/client-ssm`, `@aws-sdk/client-appconfig`, `@aws-sdk/client-secrets-manager`, `pg` (node-postgres), optional `@aws-sdk/client-rds-data` if using Data API, Playwright for tests
**Storage**: Aurora PostgreSQL (star schema), Secrets Manager / SSM for secrets/config
**Testing**: `@playwright/test` for API tests, unit tests with `jest` or `vitest` for Lambda business logic
**Target Platform**: AWS Lambda (regional) running Node.js on Amazon Linux 2
**Project Type**: Backend API (serverless functions) with tests and developer tooling
**Performance Goals**: p95 single-vehicle GET under 500ms for normal load; p95 bulk GET < 1s for first page
**Constraints**: Lambdas in VPC must account for ENI provisioning; use RDS Proxy or Data API to manage DB connections
**Scale/Scope**: Initially small warehouse scale (tens to low hundreds of vehicles); design for graceful scale up using RDS Proxy

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*
Constitution Check (automated and manual items to validate against
`.specify/memory/constitution.md`):

- Code Quality: Ensure TypeScript linting (`eslint`), formatting (`prettier`), and build step in CI. Public API documented via OpenAPI (`specs/.../contracts/openapi.yaml`).
- Testing: Playwright contract tests present; add unit tests for Lambda handlers and CI job to run lint → unit tests → integration tests.
- UX: API response shapes documented in OpenAPI; error messages include error codes and actionable guidance per constitution.
- Performance: p95 latency targets defined above; include perf tests in CI for critical endpoints later.
- Cloud: Provide IaC (CloudFormation / SAM / CDK) paths during implementation; document IAM role least-privilege for Lambda, API Gateway, RDS access, and secrets access; encrypt secrets and DB at rest.

All deviations must be documented; the design follows AWS Well-Architected practices and will include IAM notes and backup recommendations in the implementation tasks.

## Project Structure

### Documentation (this feature)

```text
specs/[###-feature]/
├── plan.md              # This file (/speckit.plan command output)
├── research.md          # Phase 0 output (/speckit.plan command)
├── data-model.md        # Phase 1 output (/speckit.plan command)
├── quickstart.md        # Phase 1 output (/speckit.plan command)
├── contracts/           # Phase 1 output (/speckit.plan command)
└── tasks.md             # Phase 2 output (/speckit.tasks command - NOT created by /speckit.plan)
```

### Source Code (repository root)
<!--
  ACTION REQUIRED: Replace the placeholder tree below with the concrete layout
  for this feature. Delete unused options and expand the chosen structure with
  real paths (e.g., apps/admin, packages/something). The delivered plan must
  not include Option labels.
-->

```text
# [REMOVE IF UNUSED] Option 1: Single project (DEFAULT)
src/
├── models/
├── services/
├── cli/
└── lib/

tests/
├── contract/
├── integration/
└── unit/

# [REMOVE IF UNUSED] Option 2: Web application (when "frontend" + "backend" detected)
backend/
├── src/
│   ├── models/
│   ├── services/
│   └── api/
└── tests/

frontend/
├── src/
│   ├── components/
│   ├── pages/
│   └── services/
└── tests/

# [REMOVE IF UNUSED] Option 3: Mobile + API (when "iOS/Android" detected)
api/
└── [same as backend above]

ios/ or android/
└── [platform-specific structure: feature modules, UI flows, platform tests]
```

**Structure Decision**: Use single backend project under `src/` containing TypeScript Lambdas and related modules. Tests live under `tests/` with `playwright` and unit test subfolders.

Concrete layout (partial):

``text
src/
  handlers/
    chargingStatusHandler.ts  # handles GET/POST /charging-status
    authorizer.ts             # Lambda authorizer validating CIPtoken
  lib/
    db/
      index.ts                # DB pool and helpers using pg and RDS Proxy
    config/
      appconfig.ts            # AppConfig client helpers
  types/
    index.ts
  infra/
    template.yml              # SAM / CloudFormation or CDK entrypoint (not committed here)

tests/
  playwright/
    getChargingStatus.spec.ts
  unit/
    handlers/
```


## Complexity Tracking

> **Fill ONLY if Constitution Check has violations that must be justified**

| Violation | Why Needed | Simpler Alternative Rejected Because |
|-----------|------------|-------------------------------------|
| [e.g., 4th project] | [current need] | [why 3 projects insufficient] |
| [e.g., Repository pattern] | [specific problem] | [why direct DB access insufficient] |
