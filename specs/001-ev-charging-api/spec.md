# Feature Specification: [FEATURE NAME]

**Feature Branch**: `[###-feature-name]`  
**Created**: [DATE]  
**Status**: Draft  
**Input**: User description: "$ARGUMENTS"

## User Scenarios & Testing *(mandatory)*

<!--
  IMPORTANT: User stories should be PRIORITIZED as user journeys ordered by importance.
  Each user story/journey must be INDEPENDENTLY TESTABLE - meaning if you implement just ONE of them,
  you should still have a viable MVP (Minimum Viable Product) that delivers value.
  
  Assign priorities (P1, P2, P3, etc.) to each story, where P1 is the most critical.
  Think of each story as a standalone slice of functionality that can be:
  - Developed independently
  - Tested independently
  - Deployed independently
  - Demonstrated to users independently
-->

### User Story 1 - [Brief Title] (Priority: P1)

[Describe this user journey in plain language]

**Why this priority**: [Explain the value and why it has this priority level]

**Independent Test**: [Describe how this can be tested independently - e.g., "Can be fully tested by [specific action] and delivers [specific value]"]

# Feature Specification: EV Charging & Exercise Data API

**Feature Branch**: `001-ev-charging-api`
**Created**: 2025-11-28
**Status**: Draft
**Input**: Create an AWS Backend project using serverless architecture to GET/POST electrical vehicle charging status and Exercise data for vehicles parked in the Action facility warehouse. Create Postman collection, Playwright tests, and Rally MCP placeholders.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Query vehicle charging status (Priority: P1)

Warehouse operator wants to check the current charging status and recent exercise data for a vehicle parked in the Action facility.

**Why this priority**: Real-time visibility into vehicle charge and exercise data is required for safe operations and scheduling.

**Independent Test**: Send a `GET /charging-status?vehicleId={id}` request and verify a 200 response with valid status payload.

**Acceptance Scenarios**:

1. Given a vehicle with recorded status, When the operator requests `GET /charging-status?vehicleId=V123`, Then the API returns 200 with a JSON payload containing `vehicleId`, `chargingState`, `socPercent`, `lastUpdated`, and `exerciseData`.
2. Given a non-existent `vehicleId`, When requested, Then the API returns 404 with a machine-readable error.

---

### User Story 2 - Update vehicle charging / exercise data (Priority: P1)

An automated warehouse agent or device posts periodic charging and exercise telemetry to the server.

**Why this priority**: Keeping the system updated is essential for accurate queries and downstream processes.

**Independent Test**: Send a `POST /charging-status` with a valid JSON payload and verify 200 (or 201) and persisted data returned in subsequent GET.

**Acceptance Scenarios**:

1. Given valid telemetry payload, When `POST /charging-status` is called, Then API returns 200 and subsequent `GET /charging-status?vehicleId=V123` reflects the new data.
2. Given malformed payload, When posted, Then API returns 400 with validation errors.

---

### User Story 3 - Bulk retrieval for dashboard (Priority: P2)

Operations dashboard requests charging status for multiple vehicles.

**Independent Test**: Call `GET /charging-status?fleet=true` and verify the API returns an array of vehicle summaries.

**Acceptance Scenarios**:

1. Given 10 vehicles in the warehouse, When `GET /charging-status?fleet=true` is called, Then API returns 200 with an array of up to configured page size (with pagination if needed).

### Edge Cases

- Vehicle is offline and has no recent telemetry: API returns `lastUpdated` and a `stale` indicator.
- Partial payloads: server validates required fields and rejects incomplete telemetry.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: Provide `GET /charging-status` endpoint that supports querying by `vehicleId` and `fleet=true` for bulk.
- **FR-002**: Provide `POST /charging-status` endpoint to accept charging and exercise telemetry with validation.
- **FR-003**: Persist the latest charging state and exercise summary per vehicle in a durable store (details in Assumptions).
- **FR-004**: Return machine-readable error responses with HTTP status codes for validation and not-found cases.
- **FR-005**: Support pagination for bulk queries and include `nextCursor` when applicable.

### Non-Functional & Cloud Requirements (MANDATORY)

- **NFR-001 (Performance)**: Single-vehicle `GET` should respond within 500ms p95 under normal load (assumption: small-scale warehouse). Bulk list queries must return first page within 1s.
- **NFR-002 (Observability)**: Produce structured logs for POST/GET requests, metrics for request count, success/error rates, and tracing spans for end-to-end requests. Define alarms for error rate > 5% over 5 minutes.
- **NFR-003 (Cloud & Security)**: Deploy via serverless (AWS Lambda + API Gateway). IAM roles must follow least-privilege. All sensitive data must be encrypted at rest and in transit.

### Key Entities *(include if feature involves data)*

- **VehicleStatus**: vehicleId (string), chargingState (enum: Charging/Idle/Complete/Error), socPercent (number 0-100), lastUpdated (ISO8601), stale (bool), exerciseData (object summary)
- **ExerciseData**: distanceMeters (number), durationSeconds (number), lastExerciseAt (ISO8601)

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: 95% of single-vehicle `GET /charging-status` requests return within 500ms under normal test load.
- **SC-002**: 99% of valid `POST /charging-status` requests are accepted and reflected in subsequent `GET` within 5 seconds.
- **SC-003**: Error responses for malformed requests are returned with proper HTTP codes and include machine-readable messages; validation tests pass 100% in CI.
- **SC-004**: Postman collection documents inputs, headers, and payload examples for all endpoints and is usable by QA for manual testing.

## API Specification (summary)

- Base: `https://{api-host}/`

- GET `/charging-status?vehicleId={id}`
  - Query params: `vehicleId` (string) OR `fleet=true` (boolean), optional `pageSize`, `cursor`
  - Response 200: `{ vehicleId, chargingState, socPercent, lastUpdated, exerciseData }`
  - Response 404: `{ errorCode, message }`

- POST `/charging-status`
  - Payload (JSON): `{ vehicleId: string, chargingState: 'Charging'|'Idle'|'Complete'|'Error', socPercent: number, exerciseData?: { distanceMeters?: number, durationSeconds?: number, lastExerciseAt?: string }, timestamp?: string }`
  - Response 200: `{ vehicleId, status: 'ok', lastUpdated }`
  - Response 400: validation errors

## Testing & Tooling

- Create a Postman collection `postman/getChargingStatus.postman_collection.json` with documented examples for the GET and POST endpoints (headers, query params, bodies, sample responses).
- Add Playwright MCP-based API tests under `tests/playwright` covering:
  - `GET` existing vehicle -> expect 200 and valid schema
  - `GET` non-existent vehicle -> expect 404
  - `POST` valid telemetry -> expect 200 and subsequent `GET` reflects data
  - `POST` invalid payload -> expect 400

## Assumptions

- Authentication: API will be protected; default assumption is IAM/API key for service-to-service calls and temporary developer tokens for QA. [NEEDS CLARIFICATION: preferred auth method (API Key, OAuth2, IAM, etc.)]
- Data retention: Retain telemetry summaries for 90 days by default (industry default). If longer retention is required, this must be specified.
- Exercise data shape: Keep a lightweight summary (distance, duration, last timestamp) rather than full high-frequency telemetry.

## Implementation Notes (non-normative)

- The implementation should follow a serverless architecture pattern suitable for quick autoscaling and low operational overhead. The design must support low-latency per-vehicle lookups and efficient writes for incoming telemetry.
- Keep the data model compact (summary telemetry) to reduce storage and query costs; include a small search/index for `vehicleId` and `lastUpdated` for fast retrieval.
- Postman: include examples for headers (e.g., `x-api-key`) and sample payloads; these are for QA and integration verification only.
- Playwright MCP: use the provided install script as a convenience; tests should be runnable in CI against a deployed test stage or local emulator.

## Deliverables

- `specs/001-ev-charging-api/spec.md` (this file)
- Postman collection `postman/getChargingStatus.postman_collection.json`
- Playwright tests under `tests/playwright` and `tests/playwright/package.json` (scripts to run tests)
- Rally MCP placeholders and `config/rally_mcp_config.json` (template) to store API keys and server URL.

## Authentication decision

- Chosen option: **A — API Key**

**Rationale**: The user selected API Key authentication. This choice keeps integration and QA simple (Postman and Playwright tests can provide the key via environment variables). It is suitable for service-to-service or internal QA usage while minimizing initial integration effort.

**Security notes (to finalize before production)**:

- Store API keys in a secure secret store (e.g., secrets manager or equivalent). Do not commit keys to source control.
- Define key rotation policies and an owner responsible for rotating and revoking keys.
- Limit key scope and IP/network restrictions where possible.

The spec and examples (Postman collection, Playwright tests) have been updated to use `x-api-key` / `api_key` variables for examples and CI.

## Notes

- If you want me to proceed, I will: (1) create the Postman collection file and commit it, (2) add Playwright test scaffolding and example tests, (3) add Rally placeholders under `config/`, and (4) create the spec checklist and run validation.
