import { APIGatewayAuthorizerResult, APIGatewayTokenAuthorizerEvent } from 'aws-lambda';

// Simple Lambda authorizer that checks a CIPtoken header (token passed as the "authorization"/token)
export const handler = async (event: APIGatewayTokenAuthorizerEvent): Promise<APIGatewayAuthorizerResult> => {
  const token = (event.authorizationToken || '').replace(/^Bearer\s+/i, '') || event.authorizationToken;
  const expected = process.env['CIP_TOKEN'] || process.env['API_KEY'] || '';

  const principalId = 'anonymous';

  if (!token || !expected || token !== expected) {
    // Deny
    return generatePolicy(principalId, 'Deny', event.methodArn);
  }

  // Allow
  return generatePolicy(principalId, 'Allow', event.methodArn);
};

function generatePolicy(principalId: string, effect: 'Allow' | 'Deny', resource: string): APIGatewayAuthorizerResult {
  return {
    principalId,
    policyDocument: {
      Version: '2012-10-17',
      Statement: [
        {
          Action: 'execute-api:Invoke',
          Effect: effect,
          Resource: resource
        }
      ]
    }
  };
}
