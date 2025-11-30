import { APIGatewayTokenAuthorizerEvent, APIGatewayAuthorizerResult } from 'aws-lambda';
import * as jwt from 'jsonwebtoken';
import { SecretsManagerClient, GetSecretValueCommand } from '@aws-sdk/client-secrets-manager';

const secretsManager = new SecretsManagerClient({ region: process.env.AWS_REGION });
let cachedSecret: string | null = null;
let cacheExpiresAt = 0;

/**
 * Lambda authorizer that validates CIPtoken via:
 * 1. JWT signature validation (if token is JWT format)
 * 2. Secrets Manager secret key comparison (fallback)
 */
export const authorizer = async (event: APIGatewayTokenAuthorizerEvent): Promise<APIGatewayAuthorizerResult> => {
  try {
    const tokenHeader = event.headers?.CIPtoken || event.headers?.Authorization || '';
    const token = tokenHeader.replace(/^Bearer\s+/i, '').trim();

    if (!token) {
      console.warn('Authorization token missing', { path: event.methodArn });
      return generateDeny('anonymous', event.methodArn);
    }

    // Attempt JWT validation first
    const jwtSecret = await getJWTSecret();
    const isValid = await validateToken(token, jwtSecret);

    if (!isValid) {
      console.warn('Token validation failed', { path: event.methodArn });
      return generateDeny('anonymous', event.methodArn);
    }

    console.info('Token validated successfully', { principalId: 'verified-user', path: event.methodArn });
    return generateAllow('verified-user', event.methodArn);
  } catch (err) {
    console.error('Authorizer error', err);
    return generateDeny('anonymous', event.methodArn);
  }
};

/**
 * Validate token as JWT or fallback to secret key comparison
 */
async function validateToken(token: string, secret: string): Promise<boolean> {
  try {
    // Attempt JWT verification
    if (token.includes('.')) {
      try {
        jwt.verify(token, secret, {
          algorithms: ['HS256', 'HS512'],
          issuer: process.env.JWT_ISSUER || 'pega-auth',
          audience: process.env.JWT_AUDIENCE || 'pega-ev-api'
        });
        return true;
      } catch (jwtErr) {
        console.debug('JWT verification failed, attempting fallback', { error: (jwtErr as Error).message });
      }
    }

    // Fallback: direct secret comparison (e.g., API key validation)
    return token === secret || token === process.env.FALLBACK_API_KEY;
  } catch (err) {
    console.error('Token validation error', err);
    return false;
  }
}

/**
 * Fetch JWT secret from Secrets Manager with 1-hour caching
 */
async function getJWTSecret(): Promise<string> {
  // Return cached secret if valid
  if (cachedSecret && Date.now() < cacheExpiresAt) {
    return cachedSecret;
  }

  try {
    const secretArn = process.env.JWT_SECRET_ARN || 'pega/ev-charging/jwt-secret';
    const cmd = new GetSecretValueCommand({ SecretId: secretArn });
    const response = await secretsManager.send(cmd);

    const secret = response.SecretString || '';
    cachedSecret = secret;
    cacheExpiresAt = Date.now() + 60 * 60 * 1000; // Cache for 1 hour

    return secret;
  } catch (err) {
    console.warn('Failed to fetch JWT secret from Secrets Manager', err);
    // Fallback to environment variable
    return process.env.JWT_SECRET || '';
  }
}

function generatePolicy(principalId: string, effect: string, resource: string): APIGatewayAuthorizerResult {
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

function generateAllow(principalId: string, resource: string) {
  return generatePolicy(principalId, 'Allow', resource);
}

function generateDeny(principalId: string, resource: string) {
  return generatePolicy(principalId, 'Deny', resource);
}
