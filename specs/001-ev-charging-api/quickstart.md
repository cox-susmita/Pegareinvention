# Quickstart — EV Charging API (developer)

This quickstart shows basic steps to run tests and interact with the API for development.

Prereqs

- Node.js LTS (recommended 20.x+)
- npm
- AWS CLI configured with credentials that can deploy the stack

Local tests (Playwright)

1. Setup env vars (example for PowerShell):

```powershell
$env:BASE_URL = 'https://dev-api.example.com'
$env:API_KEY = 'changeme'
```

2. Install and run Playwright tests:

```powershell
cd .\tests\playwright
npm install
npx playwright install
npm test
```

Using Postman

- Import `postman/getChargingStatus.postman_collection.json` into Postman.
- Create an environment with `baseUrl` and `CIPtoken` (use `API_KEY` value or proper token).

Deploy notes

- Lambdas are Node.js + TypeScript; compile to JS before packaging (tsc or use build pipeline).
- Lambdas will be placed in private subnets of a VPC. Ensure `subnetIds` and `securityGroupIds` are configured.
- Store DB credentials in Secrets Manager and grant Lambdas least-privilege access.
