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
   - Structured logging
   - Input validation returning 400
   - Internal errors return 500 with error code and correlation id
   - CloudWatch metrics and alarms for error rate and latency

4. Tests and QA:
   - Unit tests for handlers
   - Playwright tests (contract tests) updated to test deployed stage
   - Postman environment and collection verification

5. CI/CD pipeline changes:
   - Build step (TypeScript compile)
   - Deploy step (SAM/CDK/CloudFormation)
   - Test step (unit + integration)

6. Documentation and handoff
   - Update README and quickstart
   - Document IAM roles and secret rotation plan

## Task Owner Suggestions
- Infra: cloud/infrastructure engineer (IaC)
- Backend: Node.js developer
- QA: test engineer for Playwright & Postman
