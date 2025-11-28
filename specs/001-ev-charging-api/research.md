# Phase 0 — Research

## Decisions

- Decision: Runtime and language
  - Chosen: Node.js (LTS) with TypeScript
  - Rationale: User requested Node.js and TypeScript. TypeScript improves maintainability and matches the repo's existing TypeScript usage. Use the most stable LTS Node release available at implementation time (e.g., Node 20.x+).
  - Alternatives considered: Python 3.11 with boto3. Rejected because user explicitly requested Node.js.

- Decision: AWS SDK / AWS service access library
  - Chosen: AWS SDK for JavaScript (v3) for Node.js Lambdas
  - Rationale: `boto3` is the canonical AWS SDK for Python. Because the runtime is Node.js, using `boto3` inside a Node Lambda would be awkward and unsupported. The AWS SDK v3 provides modular clients for SSM, AppConfig, RDS Data API, and other services.
  - Alternatives considered: Use Python Lambda with boto3 (would satisfy boto3 requirement) or call an internal Python microservice. Both introduce extra operational complexity. If the team truly requires `boto3`, we should switch to Python runtime — otherwise AWS SDK v3 is the appropriate choice.

- Decision: RDS connectivity
  - Chosen: Aurora PostgreSQL in a VPC. Use a connection approach appropriate for the workload:
    - For low-frequency writes and reads: native `pg` client from Node.js using RDS within the same VPC (Lambda in VPC, use RDS credentials from Secrets Manager or SSM Parameter). Manage connection pooling with a proxy (RDS Proxy) to avoid exhausting connections.
    - Alternative: RDS Data API (only for Aurora Serverless v2) — may simplify VPC requirements but has limitations and slightly higher latency.

- Decision: Auth & authorizer
  - Chosen: API Key style token validated by a Lambda Authorizer using the header `CIPtoken` (per request). Tests and Postman will pass `CIPtoken` header as configured environment variable.

- Decision: Secrets & configuration
  - Use AWS AppConfig for feature toggles and application configuration; use SSM Parameter Store or Secrets Manager for secrets (DB credentials). AppConfig will be referenced by Lambdas via SDK.

## Research tasks produced (short)

- Confirm Node LTS version and TypeScript compiler target (ES2022 or later) for Lambda runtime.
- Choose AWS SDK v3 client modules to include: `@aws-sdk/client-ssm`, `@aws-sdk/client-appconfig`, `@aws-sdk/client-secrets-manager`, `@aws-sdk/client-rds`, plus `pg` and optional RDS Proxy connector.
- Investigate VPC sizing and subnets for Lambda ENI warm-up, and RDS Proxy configuration to limit DB connections.

## Outcome

All clarifications resolved by choosing Node.js + TypeScript and AWS SDK v3; the rest of the plan and artifacts assume this stack. If you still require `boto3`, tell me now and I will pivot to Python Lambdas (requires rework of several files).
