# Tasks: Get Charging Status & Exercise

**Input**: Design documents from `/specs/getChargingStatus.md`
**Prerequisites**: plan.md (required), spec.md (required for user stories), research.md, data-model.md, contracts/

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Project initialization and basic structure

- [ ] T001 Create `serverless/` project structure and configuration files (`serverless/serverless.yml`, `serverless/resources/`) in repository root
- [ ] T002 [P] Initialize Node.js + TypeScript project files (`package.json`, `tsconfig.json`) at repository root
- [ ] T003 [P] Add build scripts and bundler configuration (`package.json` scripts, `esbuild` config) in repository root
- [ ] T004 [P] Configure linting and formatting (`.eslintrc.json`, `.prettierrc`) in repository root
- [ ] T005 Create CI skeleton for build/test (GitHub Actions) at `.github/workflows/ci.yml`
- [ ] T006 [P] Add `README.md` updates with quickstart and test steps in repository root

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Core infrastructure that MUST be complete before ANY user story can be implemented

- [ ] T007 Create IAM role and policy definitions in `serverless/serverless.yml` and `serverless/resources/secrets.yml` (least-privilege placeholders)
- [ ] T008 Configure VPC placeholders and environment variables in `serverless/serverless.yml` (`custom.vpc.subnetIds`, `custom.vpc.securityGroupIds`)
- [ ] T009 [P] Provision AppConfig placeholders using `serverless/resources/appconfig.yml`
- [ ] T010 [P] Provision Secrets Manager / SSM placeholders using `serverless/resources/secrets.yml`
- [ ] T011 [P] Add RDS/Aurora placeholders `serverless/resources/rds_placeholder.yml` and document required production changes
- [ ] T012 Configure RDS Data API environment variables in `serverless/serverless.yml` (`RDS_CLUSTER_ARN`, `RDS_SECRET_ARN`, `RDS_DB_NAME`)
- [ ] T013 [P] Implement Lambda authorizer scaffold `src/authorizer.ts` and wire to API in `serverless/serverless.yml`
- [ ] T014 Implement standard error handling and input validation patterns in `src/handler.ts` (HTTP 400 for bad input, 500 for server errors)
- [ ] T015 [P] Add observability defaults: structured logging, metrics and tracing placeholders in `src/` and `serverless/` (e.g., use `console` structured JSON, Prometheus/CloudWatch metrics comments)

**Checkpoint**: Foundation ready — user story implementation can now begin in parallel

---

## Phase 3: User Story 1 - EV Charging API (Priority: P1) 🎯 MVP

**Goal**: Expose API endpoints to (a) retrieve a vehicle's charging status and (b) accept exercise/diagnostic commands for parked vehicles. Must be independently testable via Postman and Playwright.

**Independent Test**: Deploy the service (or run a local mock) and use Postman to call `GET /charging/status?vehicleId=V12345` expecting `200` and the expected JSON shape; call `POST /charging/exercise` with required payload expecting `202` or `400` for invalid payloads.

### Tests for User Story 1 (OPTIONAL but included)

- [ ] T016 [P] [US1] Create contract test for `GET /charging/status` in `tests/contract/test_getChargingStatus.spec.js`
- [ ] T017 [P] [US1] Create integration Playwright test `tests/playwright/tests/getChargingStatus.spec.js`

### Implementation for User Story 1

- [ ] T018 [P] [US1] Implement `GET /charging/status` handler in `src/handler.ts` (validate `vehicleId` query param; return 400/500 as appropriate)
- [ ] T019 [US1] Implement `POST /charging/exercise` handler in `src/handler.ts` (validate JSON body: `vehicleId`, `exerciseType`; return 400/202/500 as appropriate)
- [ ] T020 [P] [US1] Wire RDS Data API query for `MyIVehicle_WorkOrder` in `src/handler.ts` and add env var placeholders (`RDS_CLUSTER_ARN`, `RDS_SECRET_ARN`, `RDS_DB_NAME`)
- [ ] T021 [US1] Implement AppConfig fetch helper in `src/handler.ts` and map to feature flags in responses
- [ ] T022 [US1] Add SQL schema script `sql/create_star_schema.sql` defining `MyIVehicle_WorkOrder` fact table and dimension tables
- [ ] T023 [P] [US1] Create Postman collection and documentation `postman/getChargingStatus.postman_collection.json` (inputs, headers, payload examples)
- [ ] T024 [P] [US1] Implement Playwright tests `tests/playwright/tests/getChargingStatus.spec.js` and make them runnable in CI
- [ ] T025 [US1] Add unit tests for handler logic in `tests/unit/test_handler.spec.ts`
- [ ] T026 [US1] Add CI integration test job to run Playwright integration tests and contract tests in `.github/workflows/ci.yml`
- [ ] T027 [US1] Deploy and validate APIs using Serverless (`serverless deploy`) and document deploy steps in `README.md`
- [ ] T028 [US1] Validate authorizer (`CIPtoken`) flows via Postman and Playwright; update tests to include CIPtoken header

**Checkpoint**: At this point, User Story 1 should be fully functional and testable independently

---

## Phase 4: Polish & Cross-Cutting Concerns

**Purpose**: Improvements that affect multiple user stories

- [ ] T029 [P] Documentation updates: expand `specs/getChargingStatus.md`, `README.md`, and add `docs/iam_policies.md` improvements
- [ ] T030 Security hardening: tighten IAM policies (`serverless/serverless.yml`), enforce Secrets Manager rotations and SSM param ACLs
- [ ] T031 [P] Add monitoring & alerts: CloudWatch Alarms for 5xx rate, high latency, errors (definitions in `serverless/resources/` or ops runbook)
- [ ] T032 [P] Add cost scanning and security scanning steps in CI (`.github/workflows/ci.yml`)
- [ ] T033 [P] Add Rally MCP configuration placeholder and integration tasks (`scripts/install_rally_mcp.ps1`, `config/rally_mcp_config.json`) and document how SSD tasks sync with Rally
- [ ] T034 [P] Final constitution ratification: update `.specify/memory/constitution.md` with `RATIFICATION_DATE` and bump version if approved

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: No dependencies — start immediately
- **Foundational (Phase 2)**: Depends on Setup completion — BLOCKS all user stories
- **User Stories (Phase 3+)**: Depend on Foundational completion (IAM, secrets, AppConfig, RDS placeholders)
- **Polish (Final Phase)**: Depends on completion of desired user stories

### User Story Dependencies

- **User Story 1 (P1)**: Can start after Foundational (Phase 2) — No dependencies on other stories

### Within Each User Story

- Tests (if included) SHOULD be written and fail before implementation (T016/T017 are parallelizable)
- Models (SQL script) before services that depend on them (T022 before T020 where applicable)
- Services before endpoints where applicable

---

## Parallel Execution Examples

- Phase 1 tasks marked `[P]` can run in parallel (node init, build scripts, lint config)
- Foundational tasks `T009`, `T010`, `T011` (AppConfig, Secrets, RDS placeholders) are independent and can run in parallel
- In Phase 3, testing tasks `T016`, `T017`, and model creation `T022` can be executed in parallel by different contributors

### Example parallel plan for US1
- Developer A: Implement `src/handler.ts` endpoints (T018, T019)
- Developer B: Implement RDS Data API integration and SQL script (T020, T022)
- Developer C: Create tests and Postman collection (T016, T017, T023, T024)

---

## Implementation Strategy

### MVP First (User Story 1 Only)

1. Complete Phase 1: Setup (T001–T006)
2. Complete Phase 2: Foundational (T007–T015)
3. Complete Phase 3: User Story 1 (T016–T028)
4. STOP and VALIDATE: Run Postman + Playwright tests against deployed service
5. Deploy/demo if ready

### Incremental Delivery

- Deliver the minimal GET endpoint + tests first (T018 + T016 + T023) as the MVP slice, then add POST + DB integration

---

## Tasks Summary

- **Generated file**: `specs/getChargingStatus/tasks.md`
- **Total tasks**: 34
- **Tasks per story**:
  - US1: 13 implementation/test/deploy tasks (T016–T028)
  - Setup/Foundation/Polish: 21 tasks
- **Parallel opportunities identified**: Many `[P]` tasks in Setup, Foundational and Testing phases — see `Parallel Execution Examples` above
- **Independent test criteria for US1**: Successful `GET /charging/status?vehicleId=<id>` returns 200 with expected JSON; `POST /charging/exercise` validates payload and returns 202 on success; Playwright tests pass in CI
- **Suggested MVP scope**: User Story 1 minimal GET endpoint + Postman contract test + Playwright smoke test (T018, T016, T023)

## Format validation

- All tasks in this `tasks.md` follow the required checklist format: `- [ ] TXXX [P?] [US?] Description with file path`.


---

**Implementation notes**

- The tasks are intentionally granular and include exact file targets to allow an LLM or engineer to implement each item independently.
- If you want tests included as mandatory, I can mark the test tasks as required and expand test cases.


*** End of tasks.md
