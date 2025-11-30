# Deployment & Operations Guide

## Pre-Deployment Checklist

- [ ] AWS account and credentials configured locally
- [ ] Node.js 18+ and npm installed
- [ ] Serverless Framework installed globally: `npm install -g serverless`
- [ ] Aurora PostgreSQL cluster created (or use AWS Database Migration Service)
- [ ] Database secret created in Secrets Manager with credentials
- [ ] VPC subnets and security groups identified for Lambda placement
- [ ] Constitution checklist reviewed and compliant (`.specify/memory/constitution.md`)

## Step 1: Prepare Environment Variables

Before deploying, ensure SSM parameters exist for:
- `/pega/ev/rds/clusterArn` → Aurora cluster ARN
- `/pega/ev/rds/secretArn` → Secrets Manager secret ARN
- `/pega/ev/rds/dbName` → Database name (default: `pega_ev`)
- `/pega/ev/appconfig/appId` → AppConfig Application ID (optional, can be empty)
- `/pega/ev/appconfig/envId` → AppConfig Environment ID (optional)
- `/pega/ev/appconfig/profileId` → AppConfig Profile ID (optional)
- `/pega/ev/vpc/subnetIds` → Comma-separated subnet IDs for Lambda VPC placement
- `/pega/ev/vpc/securityGroupIds` → Comma-separated security group IDs

### Creating SSM Parameters (AWS CLI)

```powershell
# Example: Create RDS cluster ARN parameter
aws ssm put-parameter `
  --name /pega/ev/rds/clusterArn `
  --value "arn:aws:rds:us-east-1:123456789:cluster:pega-ev-cluster" `
  --type String `
  --region us-east-1

# Example: Create RDS secret ARN parameter
aws ssm put-parameter `
  --name /pega/ev/rds/secretArn `
  --value "arn:aws:secretsmanager:us-east-1:123456789:secret:pega/ev/rds/credentials" `
  --type String `
  --region us-east-1
```

## Step 2: Deploy Database Schema

1. Connect to Aurora PostgreSQL:
```powershell
psql -h <aurora-endpoint> -U <username> -d <database-name>
```

2. Execute the schema script:
```sql
-- Copy-paste contents of sql/create_star_schema.sql
```

Or use psql directly:
```powershell
psql -h <aurora-endpoint> -U <username> -d <database-name> -f sql/create_star_schema.sql
```

## Step 3: Build and Deploy Lambda

```powershell
# Install dependencies
npm install

# Build TypeScript
npm run build

# Navigate to serverless directory
cd serverless

# Deploy
serverless deploy --stage dev --region us-east-1
```

Serverless will create:
- HTTP API Gateway (regional)
- Lambda functions with authorizer
- CloudFormation stack (includes AppConfig, Secrets, RDS placeholders from `resources/`)
- CloudWatch log groups

### Deployment Output

Save the HTTP API endpoint URL from the output:
```
HTTP API endpoint URL: https://<api-id>.execute-api.us-east-1.amazonaws.com
```

## Step 4: Test Deployment

### Option A: Postman

1. Import `postman/getChargingStatus.postman_collection.json`
2. Set variables:
   - `baseUrl`: `https://<api-id>.execute-api.us-east-1.amazonaws.com`
   - `CIPtoken`: A test token (e.g., `test-token`)
   - `vehicleId`: `V12345`
3. Run requests

### Option B: Playwright

```powershell
cd tests/playwright
npm install
npx playwright install

$env:BASE_URL = 'https://<api-id>.execute-api.us-east-1.amazonaws.com'
$env:CIPTOKEN = 'test-token'
npm test
```

## Step 5: Harden Authorizer

The default authorizer in `src/authorizer.ts` accepts any non-empty token. For production:

1. Implement JWT verification:
```typescript
import { jwtVerify } from '@panva/oauth4webapi'; // or similar library
```

2. Or call an introspection endpoint:
```typescript
const introspectResp = await fetch('https://auth-service/introspect', {
  method: 'POST',
  body: new URLSearchParams({ token }),
});
```

3. Deploy updated authorizer:
```powershell
npm run build
cd serverless
serverless deploy function -f cipAuthorizer --stage dev
```

## Step 6: Configure Monitoring & Alerts

### CloudWatch Dashboard

1. Navigate to CloudWatch → Dashboards
2. Create dashboard and add widgets:
   - Lambda invocation count
   - Lambda error rate
   - Lambda duration (p99)
   - API Gateway request count / latency
3. Set alarm thresholds:
   - Error rate > 5% → trigger SNS notification
   - p99 latency > 1000ms → trigger SNS notification

### CloudWatch Alarms (Example)

```powershell
aws cloudwatch put-metric-alarm `
  --alarm-name "pega-ev-lambda-errors" `
  --alarm-description "Alert on Lambda error rate" `
  --metric-name Errors `
  --namespace AWS/Lambda `
  --statistic Sum `
  --period 300 `
  --threshold 10 `
  --comparison-operator GreaterThanThreshold `
  --alarm-actions "arn:aws:sns:us-east-1:123456789:alerts"
```

## Step 7: Set Up CI/CD

1. GitHub Actions workflow already configured (`.github/workflows/ci.yml`)
2. Add deployment step to workflow (optional, requires GitHub secrets):
```yaml
- name: Deploy with Serverless
  if: github.ref == 'refs/heads/main'
  env:
    AWS_ACCESS_KEY_ID: ${{ secrets.AWS_ACCESS_KEY_ID }}
    AWS_SECRET_ACCESS_KEY: ${{ secrets.AWS_SECRET_ACCESS_KEY }}
  run: |
    npm run build
    cd serverless
    npm install -g serverless
    serverless deploy --stage prod
```

## Troubleshooting

### Lambda not executing API requests
- Check Lambda VPC configuration (subnets, security groups)
- Verify RDS Security Group allows inbound traffic from Lambda security group
- Check RDS Data API is enabled on Aurora cluster

### Authorizer returning 401
- Ensure `CIPtoken` header is provided in requests
- Verify authorizer function is deployed and linked to API Gateway

### Database queries failing
- Verify Secrets Manager secret contains correct DB credentials
- Check RDS cluster is in `available` state
- Ensure schema was created: `\dt` in psql

### Costs higher than expected
- Review CloudWatch Logs retention (default: indefinite)
- Check for Data API calls per second (billed separately)
- Monitor Lambda memory/duration (scale down if over-provisioned)

## Rollback

To revert to a previous version:

```powershell
cd serverless

# List deployment history
serverless info

# Redeploy previous stack (CloudFormation)
aws cloudformation describe-stack-resources --stack-name pega-ev-charging-dev

# Or rebuild and redeploy
npm run build
serverless deploy --stage dev
```

## Next Steps

1. **Security hardening**: Enable VPC Flow Logs, API Gateway logging, WAF rules
2. **Disaster recovery**: Test RDS backups, failover, restore procedures
3. **Load testing**: Use artillery or k6 to validate performance targets
4. **Cost optimization**: Use AWS Compute Optimizer recommendations
5. **Compliance**: Run AWS Config rules, AWS Security Hub scans
