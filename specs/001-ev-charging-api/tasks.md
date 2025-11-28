# Phase 2 — Tasks (implementation)

## High level tasks

1. IaC: Create CloudFormation/SAM/CDK stack for:
   - API Gateway (regional) + routes for `/charging-status` (GET/POST)
   - Lambda functions (handlers, authorizer) with Node.js runtime and VPC configuration
   - Aurora PostgreSQL cluster and associated `MyIVehicle_WorkOrder` table
   - Secrets Manager / SSM parameters for DB credentials and API keys
   - IAM roles and policies (least-privilege) for Lambdas and API Gateway
   - Optional RDS Proxy

2. Implement Lambda handlers in TypeScript:
   - `chargingStatusHandler.ts` (GET/POST)
   - `authorizer.ts` (validates `CIPtoken` header)
   - `lib/db` helpers for connection pooling and queries

3. Observability and error handling:
   *** Begin Tasks

   Phase 1: Setup

   - [X] T001 Initialize lambda TypeScript project and build scripts in `src/functions/package.json` and `src/functions/tsconfig.json`
   - [X] T002 [P] Create Lambda handler scaffolding in `src/handlers/chargingStatusHandler.ts` and `src/handlers/authorizer.ts`
   - [X] T003 Add DB helper and in-memory fallback for local dev in `src/lib/db.ts`
   - [X] T004 Create SAM template `template.yaml` with VPC parameters, API, Lambdas and placeholder IAM role
   - [X] T005 Create local express mock server for dev/test in `tests/local/server.js` and `tests/local/package.json`

   Phase 2: Foundational / Blocking Prerequisites

   - [X] T006 Configure secrets placeholder `config/rally_mcp_config.json` and `config/.env.example` (DO NOT store real secrets)
   - [X] T007 [P] Add Postman collection and environment variables: `postman/getChargingStatus.postman_collection.json`
   - [X] T008 Create OpenAPI contract `specs/001-ev-charging-api/contracts/openapi.yaml`
   - [X] T009 Implement basic CI build job (TypeScript build) in `.github/workflows/build.yml` (skeleton)
   - [X] T010 [P] Add Playwright dev manifest in `tests/playwright/package.json` and a test runner script

   Phase 3: User Stories (implement in priority order)

   -- US1: Query vehicle charging status (Priority: P1)

   - [X] T011 [US1] Implement GET logic in `src/handlers/chargingStatusHandler.ts` to support `GET /charging-status?vehicleId={id}` and `?fleet=true`
   - [X] T012 [US1] Create DB read query and index for latest vehicle summary in `src/lib/db.ts` and database migration SQL in `specs/001-ev-charging-api/data-model.md`
   - [X] T013 [US1] Add contract test for GET in `tests/playwright/tests/getChargingStatus.spec.js` and map to OpenAPI in `specs/001-ev-charging-api/contracts/openapi.yaml`
   - [X] T014 [US1] Add Postman example for GET request in `postman/getChargingStatus.postman_collection.json` (ensure `api_key`/`CIPtoken` variables are used)
   - [X] T015 [US1] Integration: Deploy SAM stack (or run locally) and verify `GET` returns expected shape; record test run in `specs/001-ev-charging-api/quickstart.md`

   -- US2: Update vehicle charging / exercise data (Priority: P1)

   - [X] T016 [US2] Implement POST logic and validation in `src/handlers/chargingStatusHandler.ts` (persist telemetry)
   - [X] T017 [US2] Create DB write path / migration SQL for `fact_vehicle_telemetry` and `dim_vehicle` in `specs/001-ev-charging-api/data-model.md`
   - [X] T018 [US2] Add unit tests for validation and business logic in `tests/unit/handlers/chargingStatusHandler.spec.ts`
   - [X] T019 [US2] Add Playwright test for POST+GET flow in `tests/playwright/tests/getChargingStatus.spec.js`
   - [X] T020 [US2] Update Postman collection with POST example payload in `postman/getChargingStatus.postman_collection.json`

   -- US3: Bulk retrieval for dashboard (Priority: P2)

   - [ ] T021 [US3] Implement fleet/bulk GET support with pagination in `src/handlers/chargingStatusHandler.ts`
   - [ ] T022 [US3] Add DB query and indexes to support efficient fleet queries in `src/lib/db.ts` and migration SQL in `specs/001-ev-charging-api/data-model.md`
   - [ ] T023 [US3] Add Playwright contract test for fleet retrieval in `tests/playwright/tests/getChargingStatus.spec.js`

      Expanded developer subtasks (detailed breakdown)

      These tasks expand the story-level tasks into small, developer-oriented steps so each item can be implemented and tested independently.

      -- US1: Query vehicle charging status (Priority: P1) — subtasks for T011/T012/T013

      - [X] T032 [P] [US1] Add schema definitions for request and response shapes in `src/lib/validation.ts`
      - [X] T033 [US1] Implement response mapping and error mapping helpers in `src/lib/response.ts`
      - [ ] T034 [US1] Add a local handler adapter to run Lambda handler as Express route in `src/lib/localAdapter.ts`
      - [X] T035 [US1] Add unit tests for GET handler logic in `tests/unit/handlers/chargingStatusHandler.get.spec.ts`
      - [ ] T036 [US1] Add an integration test that runs the handler locally and verifies response shape in `tests/integration/getChargingStatus.integration.spec.js`
      - [X] T037 [P] [US1] Create SQL migration file for read index in `sql/migrations/V1__create_vehicle_summary_index.sql`

      -- US2: Update vehicle charging / exercise data (Priority: P1) — subtasks for T016/T017/T018

      - [X] T038 [P] [US2] Add schema validation for POST payload in `src/lib/validation.ts` (extend T032)
      - [X] T039 [US2] Implement POST validation + error responses in `src/handlers/chargingStatusHandler.ts`
      - [ ] T040 [US2] Add DB write wrapper and transaction helper in `src/lib/db.ts` (function: `upsertVehicleTelemetryTx`)
      - [X] T041 [US2] Add unit tests for POST validation and DB-write logic in `tests/unit/handlers/chargingStatusHandler.post.spec.ts`
      - [ ] T042 [US2] Add integration test for POST then GET flow in `tests/integration/post_then_get.integration.spec.js` (can be run against local server or deployed stage)
      - [X] T043 [P] [US2] Create SQL migration files for `fact_vehicle_telemetry` and `dim_vehicle` in `sql/migrations/V1__create_telemetry_tables.sql`

      -- US3: Bulk retrieval for dashboard (Priority: P2) — subtasks for T021/T022/T023

      - [ ] T044 [US3] Implement pagination helpers and cursor encoding in `src/lib/pagination.ts`
      - [ ] T045 [US3] Add fleet-query endpoint unit tests in `tests/unit/handlers/chargingStatusHandler.fleet.spec.ts`
      - [ ] T046 [US3] Add integration/contract Playwright test for fleet listing with pagination in `tests/playwright/tests/getChargingStatus.fleet.spec.js`
      - [X] T047 [P] [US3] Add migration and index SQL to support efficient bulk queries in `sql/migrations/V2__add_fleet_indexes.sql`

      Cross-cutting developer subtasks (expand T002-T005, T024-T027)

      - [ ] T048 [P] Create a small logger wrapper with structured JSON output in `src/lib/logger.ts`
      - [ ] T049 [P] Add request correlation ID middleware/utility in `src/lib/correlation.ts` and wire into handlers
      - [ ] T050 [P] Add tracing initialization boilerplate (X-Ray/OTel) in `src/lib/tracing.ts`
      - [X] T054 [P] Add AWS SDK v3 (JavaScript) guidance and tasks: update Lambdas to use modular `@aws-sdk/*` clients (SecretsManagerClient, SSMClient, RDSDataClient/Client, S3Client if needed) and document DI patterns in `specs/001-ev-charging-api/quickstart.md`
      - [X] T055 [P] Add package and CI updates to include AWS SDK v3: add dependencies to `src/functions/package.json`, update build/pack scripts and `.github/workflows/build.yml` to ensure SDK modules are bundled correctly for Lambda
      - [X] T056 Update `src/handlers/chargingStatusHandler.ts` and `src/lib/db.ts` to use the AWS SDK v3 clients for secrets/config retrieval (Secrets Manager / AppConfig/SSM) with lazy client creation and explicit region/credential wiring
      - [ ] T051 [P] Add local dev `env` and sample file `config/.env.example` with DB and `API_KEY` env placeholders
      - [ ] T052 [P] Add a lightweight script to run handlers locally (build + start) in `package.json` scripts at repo root (e.g., `npm run dev:local`)

      - [ ] T053 Validate checklist format for all tasks and update `specs/001-ev-charging-api/tasks.md` if any task lines do not conform to the required format

      Phase 4: Cross-cutting & Polish

   - [ ] T024 Add structured logging and error correlation ID in `src/handlers/*` and `src/lib/*`
   - [ ] T025 Add CloudWatch alarms and dashboards (IaC) in `template.yaml` (error rate, latency)
   - [ ] T026 Finalize IAM policies with least-privilege and add to `template.yaml` (replace wildcards)
   - [ ] T027 Add AppConfig integration example and configuration in `src/lib/appconfig.ts` and `specs/001-ev-charging-api/quickstart.md`
   - [ ] T028 Add README updates and deployment instructions in `specs/001-ev-charging-api/quickstart.md`
   - [ ] T029 [P] Prepare a PR from `001-ev-charging-api` to the target branch and include testing instructions and roll-back notes

   Final Phase: Release & Handoff

   - [ ] T030 Run integration tests in CI and verify success (workflow updated in `.github/workflows/`)
   - [ ] T031 Document secret rotation and operations runbook in `docs/` and reference in `specs/001-ev-charging-api/quickstart.md`

   Dependencies (story completion order)

   - US1 (T011-T015) must be completed before US2 (T016-T020). Integration task `T015` should be completed before `T019` to validate POST flow against the deployed GET.
   - US2 (T016-T020) must be completed before US3 (T021-T023) for stable data to be available for bulk queries.
   - Foundational tasks (T006-T010) must complete before any deployment/integration tasks (T015, T019, T023, T030).

   Parallel execution examples

   - Implementations that can run in parallel (tagged `[P]`):
      - `T002` (handler scaffolding) and `T003` (db helper) — different files and can be done concurrently.
      - `T007` (Postman collection) and `T010` (Playwright manifest) — QA artifacts created in parallel with code work.
      - `T029` (prepare PR) can be prepared in parallel with final docs (`T028`) by different owners.

   Independent test criteria (per story)

   - US1: A single `GET /charging-status?vehicleId=V` returns 200 and payload containing `vehicleId`, `chargingState`, `socPercent`, `lastUpdated`, `exerciseData`. Tests: Playwright contract test `tests/playwright/tests/getChargingStatus.spec.js` and Postman GET example pass.
   - US2: A `POST /charging-status` with valid payload returns 200/201 and subsequent `GET` returns updated data. Tests: Playwright POST+GET flow and unit tests `tests/unit/handlers/chargingStatusHandler.spec.ts` validate validation logic.
   - US3: `GET /charging-status?fleet=true` returns paginated array of vehicle summaries with `nextCursor` when applicable. Tests: Playwright fleet test and query performance check.

   Suggested MVP scope

   - MVP: Implement User Story 1 (US1) fully (T011-T015). This provides immediate value (read visibility) and enables incremental addition of POST and bulk features.

   Format validation

   - All tasks above follow the required checklist format: each task line starts with `- [ ]`, has a sequential ID (T001...), includes `[P]` if parallelizable, includes `[USx]` for story tasks, and specifies a concrete file path or artifact location.

   Implementation strategy

   - Deliver iteratively: prioritize US1 (MVP) then US2, then US3. Keep tests and contract artifacts up-to-date with each increment. Use feature branches for each story if desired and enforce CI checks for build and tests before merging.

   *** End Tasks
