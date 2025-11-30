**IAM guidance and example policies**

- Lambda execution role (serverless.yml includes examples):
  - Read access to SSM parameters: `ssm:GetParameter`, `ssm:GetParameters`, `ssm:GetParametersByPath`
  - Read access to Secrets Manager: `secretsmanager:GetSecretValue`
  - AppConfig Data API access: `appconfigdata:GetLatestConfiguration`, `appconfigdata:StartConfigurationSession` (or `appconfig:*` as needed)
  - RDS Data API access (if using Data API): `rds-data:ExecuteStatement`, `rds-data:BatchExecuteStatement`, `rds-data:BeginTransaction`, `rds-data:CommitTransaction`, `rds-data:RollbackTransaction`
  - EC2 ENI permissions for Lambdas in VPC: `ec2:CreateNetworkInterface`, `ec2:DescribeNetworkInterfaces`, `ec2:DeleteNetworkInterface`

- API consumers (Postman, Web apps):
  - If the API is public (HTTP API or regional API Gateway) and uses the Lambda authorizer token (`CIPtoken`), no AWS IAM permissions are required for Postman or standard web clients — they must present a valid `CIPtoken` header.
  - If you choose to secure APIs using IAM auth, clients will need AWS SigV4 credentials (not typical for browser/Postman flows) or a signed request proxy.

- Sample minimal IAM policy for read-only Secrets access (attach to Lambda role):

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Effect": "Allow",
      "Action": [
        "secretsmanager:GetSecretValue"
      ],
      "Resource": "arn:aws:secretsmanager:${aws:region}:${aws:accountId}:secret:pega/ev/*"
    }
  ]
}
```

Notes:
- API Gateway invoking Lambda is managed by AWS; you do not need to add explicit IAM allow statements for API Gateway to call your Lambda when configured via Serverless Framework or CloudFormation.
- For browser-based clients, prefer token-based authorizers (JWT/OAuth) rather than IAM credentials.
- Review principle of least privilege when producing production IAM policies.
