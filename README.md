# Pegareinvention - EV Charging Serverless Backend (Implementation Complete)

This workspace contains a fully scaffolded Node.js + TypeScript Serverless backend for managing Electric Vehicle charging status and exercise data for vehicles parked in the Action facility warehouse.

## Project Structure

```
├── src/
│   ├── handler.ts              # Lambda handlers for API endpoints
│   ├── authorizer.ts           # Lambda authorizer for CIPtoken validation
│   └── observability.ts        # Structured logging, metrics, tracing utilities
├── serverless/
│   ├── serverless.yml          # Serverless Framework config (Node.js 18, regional API Gateway)
│   └── resources/
│       ├── appconfig.yml       # AppConfig resources
│       ├── secrets.yml         # Secrets Manager / SSM placeholders
│       └── rds_placeholder.yml # Aurora PostgreSQL placeholder
├── tests/
│   ├── unit/
│   │   └── test_handler.spec.ts # Unit tests using Jest
│   ├── contract/
│   │   └── test_getChargingStatus.spec.js # Contract tests using Playwright
│   └── playwright/
│       ├── package.json
│       ├── tests/
│       │   └── getChargingStatus.spec.js  # Integration tests
│       └── playwright.config.ts
├── sql/
│   └── create_star_schema.sql  # Aurora PostgreSQL star schema & fact table
├── postman/
│   └── getChargingStatus.postman_collection.json # Postman collection with examples
├── specs/001-getChargingStatus/
│   ├── plan.md                 # Implementation plan
│   ├── tasks.md                # Task breakdown (34 tasks across 4 phases)
├── docs/
│   └── iam_policies.md         # IAM guidance and sample policies
├── config/
│   └── rally_mcp_config.json   # Rally MCP configuration placeholder
├── scripts/
│   ├── install_playwright_mcp.ps1
│   └── install_rally_mcp.ps1
├── .github/
│   └── workflows/
│       └── ci.yml              # GitHub Actions CI pipeline
├── package.json                # Node.js dependencies and scripts
├── tsconfig.json               # TypeScript configuration
├── jest.config.js              # Jest test configuration
├── .eslintrc.json              # ESLint configuration
├── .prettierrc                 # Prettier configuration
└── .gitignore, .dockerignore, .eslintignore, .prettierignore
```

## Quick Start

### 1. Install Dependencies

```powershell
npm install
```

### 2. Build TypeScript

```powershell
npm run build
```

### 3. Run Linting

```powershell
npm run lint
npm run format
```

### 4. Run Unit Tests

```powershell
npm test
```

### 5. Deploy with Serverless Framework

```powershell
cd serverless

# Install Serverless globally if not already done
npm install -g serverless

# Configure AWS credentials
# Set AWS_ACCESS_KEY_ID, AWS_SECRET_ACCESS_KEY, or use AWS CLI profile

# Deploy
serverless deploy --stage dev --region us-east-1
```

After deployment, note the API endpoint URL from the output (e.g., `https://<api-id>.execute-api.us-east-1.amazonaws.com`).

### 6. Run Playwright Tests

```powershell
cd tests/playwright
npm install
npx playwright install

# Run tests against deployed endpoint
$env:BASE_URL = 'https://<api-id>.execute-api.us-east-1.amazonaws.com'
$env:CIPTOKEN = '<your-token>'
npm test
```

### 7. Use Postman

1. Import `postman/getChargingStatus.postman_collection.json` into Postman.
2. Set collection variables:
   - `baseUrl`: `https://<api-id>.execute-api.us-east-1.amazonaws.com`
   - `CIPtoken`: Your authorizer token
   - `vehicleId`: `V12345` (or your test vehicle ID)
3. Execute GET/POST requests.

## API Endpoints

### GET /charging/status
- **Query**: `vehicleId=<string>`
- **Header**: `CIPtoken: <token>`
- **Response**: 200 (success), 400 (bad input), 500 (server error)
- **Body**:
```json
{
  "vehicleId": "V12345",
  "status": "charging|idle|error|complete",
  "plugged": true,
  "batteryLevel": 82,
  "estimatedTimeToFullMinutes": 45,
  "lastUpdated": "2025-11-27T12:00:00Z",
  "config": {},
  "db": null
}
```

### POST /charging/exercise
- **Header**: `CIPtoken: <token>`, `Content-Type: application/json`
- **Body**:
```json
{
  "vehicleId": "V12345",
  "exerciseType": "diagnostic|battery-cycling|move-to-chip",
  "params": { "optional": "values" }
}
```
- **Response**: 202 (accepted), 400 (bad input), 500 (server error)

## Database Setup

1. Create an Aurora PostgreSQL cluster (or use existing).
2. Execute `sql/create_star_schema.sql` against your cluster:
   ```sql
   psql -h <aurora-endpoint> -U <username> -d <database> -f sql/create_star_schema.sql
   ```
3. Configure Lambda environment variables:
   - `RDS_CLUSTER_ARN`: ARN of Aurora cluster
   - `RDS_SECRET_ARN`: ARN of Secrets Manager secret containing DB credentials
   - `RDS_DB_NAME`: Database name

## Configuration

- **AppConfig**: Set environment variables:
  - `APPCONFIG_APPLICATION_ID`
  - `APPCONFIG_ENVIRONMENT_ID`
  - `APPCONFIG_PROFILE_ID`
  
  Or configure via SSM Parameter Store.

- **Authorization**: Lambda Authorizer validates `CIPtoken` header. Update `src/authorizer.ts` to implement real token validation (JWT, introspection, etc.).

- **Observability**: Structured logging is configured. Wire up CloudWatch metrics and X-Ray tracing by implementing placeholders in `src/observability.ts`.

## Deployment Architecture

- **API Gateway**: Regional HTTP API with Lambda Authorizer
- **Lambda**: Node.js 18 runtime, TypeScript handlers compiled to JavaScript
- **VPC**: Lambda runs in VPC (placeholders in `serverless.yml` — configure subnets/security groups)
- **Database**: Aurora PostgreSQL via RDS Data API
- **Secrets**: Secrets Manager for DB credentials
- **Configuration**: AppConfig for feature flags and settings
- **Monitoring**: CloudWatch Logs (structured JSON), CloudWatch Insights queries ready

## Constitution Compliance

This project follows the Pegareinvention Constitution (v1.0.0):
- ✅ Code Quality: ESLint + Prettier configured
- ✅ Testing: Jest (unit), Playwright (contract/integration)
- ✅ Error Handling: HTTP 400/500 responses with message context
- ✅ Observability: Structured logging, metrics/tracing placeholders
- ✅ AWS Best Practices: IAM least-privilege, IaC (CloudFormation resources), RDS encryption, secrets management

See `.specify/memory/constitution.md` for full governance.

## Next Steps

1. **Wire real data**: Implement RDS Data API queries in `src/handler.ts` to fetch actual charging data.
2. **Harden authorizer**: Replace token validation placeholder with real logic (JWT verification, OAuth token introspection).
3. **Configure alerts**: Add CloudWatch Alarms for high error rates, latency, cost thresholds.
4. **Add monitoring dashboard**: Create CloudWatch Dashboard for operational visibility.
5. **Rally MCP integration**: Update `config/rally_mcp_config.json` and link task updates to Rally.
6. **CI/CD hardening**: Enable security scanning (npm audit, Snyk) and cost estimation in `.github/workflows/ci.yml`.

## Testing in CI

GitHub Actions CI pipeline runs:
1. `npm install`
2. `npm run lint`
3. `npm run build`
4. `npm test` (Jest unit tests)
5. Playwright tests (contract + integration)

Ensure all tests pass locally before pushing.

## Troubleshooting

- **TypeScript build errors**: Run `npm install` to fetch `@types/node`.
- **Serverless deploy fails**: Verify AWS credentials and IAM permissions.
- **Playwright tests timeout**: Check `BASE_URL` is correct and service is running.
- **RDS connection errors**: Verify RDS Data API is enabled, credentials in Secrets Manager, and VPC subnets have proper routing.

---

For more details, see:
- **API Spec**: `specs/001-getChargingStatus/plan.md` and `specs/getChargingStatus.md` (legacy)
- **Tasks**: `specs/001-getChargingStatus/tasks.md`
- **IAM Policies**: `docs/iam_policies.md`
- **Constitution**: `.specify/memory/constitution.md`

