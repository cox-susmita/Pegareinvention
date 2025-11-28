/**
 * AWS SDK v3 Client Factory
 * Provides lazy-loaded, singleton instances of AWS SDK v3 clients
 * for accessing Secrets Manager, SSM Parameter Store, RDS Data API, and S3
 */

import { SecretsManagerClient, GetSecretValueCommand } from '@aws-sdk/client-secrets-manager';
import { SSMClient, GetParameterCommand } from '@aws-sdk/client-ssm';
import { S3Client } from '@aws-sdk/client-s3';
import { RDSDataClient } from '@aws-sdk/client-rds-data';

/**
 * Configuration for AWS clients
 */
interface AWSClientConfig {
  region?: string;
}

/**
 * Lazy-loaded AWS clients (singleton pattern)
 */
let secretsManagerClient: SecretsManagerClient | null = null;
let ssmClient: SSMClient | null = null;
let s3Client: S3Client | null = null;
let rdsDataClient: RDSDataClient | null = null;

const config: AWSClientConfig = {
  region: process.env.AWS_REGION || 'us-east-1',
};

/**
 * Get or create SecretsManagerClient
 */
export function getSecretsManagerClient(): SecretsManagerClient {
  if (!secretsManagerClient) {
    secretsManagerClient = new SecretsManagerClient({ region: config.region });
  }
  return secretsManagerClient;
}

/**
 * Get or create SSMClient
 */
export function getSSMClient(): SSMClient {
  if (!ssmClient) {
    ssmClient = new SSMClient({ region: config.region });
  }
  return ssmClient;
}

/**
 * Get or create S3Client
 */
export function getS3Client(): S3Client {
  if (!s3Client) {
    s3Client = new S3Client({ region: config.region });
  }
  return s3Client;
}

/**
 * Get or create RDSDataClient
 */
export function getRDSDataClient(): RDSDataClient {
  if (!rdsDataClient) {
    rdsDataClient = new RDSDataClient({ region: config.region });
  }
  return rdsDataClient;
}

/**
 * Retrieve a secret from AWS Secrets Manager
 * @param secretName - Name or ARN of the secret
 * @returns Secret value as string
 */
export async function getSecret(secretName: string): Promise<string> {
  try {
    const client = getSecretsManagerClient();
    const command = new GetSecretValueCommand({ SecretId: secretName });
    const response = await client.send(command);
    
    if (response.SecretString) {
      return response.SecretString;
    }
    if (response.SecretBinary) {
      return Buffer.from(response.SecretBinary).toString('utf-8');
    }
    throw new Error('Secret value not found');
  } catch (err) {
    console.error(`Failed to retrieve secret "${secretName}":`, err);
    throw err;
  }
}

/**
 * Retrieve a parameter from AWS SSM Parameter Store
 * @param parameterName - Name of the parameter (with or without leading /)
 * @param withDecryption - Whether to decrypt SecureString parameters (default: true)
 * @returns Parameter value as string
 */
export async function getSSMParameter(
  parameterName: string,
  withDecryption: boolean = true
): Promise<string> {
  try {
    const client = getSSMClient();
    const command = new GetParameterCommand({
      Name: parameterName,
      WithDecryption: withDecryption,
    });
    const response = await client.send(command);
    
    if (response.Parameter?.Value) {
      return response.Parameter.Value;
    }
    throw new Error(`Parameter "${parameterName}" not found`);
  } catch (err) {
    console.error(`Failed to retrieve SSM parameter "${parameterName}":`, err);
    throw err;
  }
}

/**
 * Get configuration from environment or AWS services
 * Attempts to load from environment variable first, then SSM Parameter Store
 * @param envVarName - Environment variable name
 * @param ssmParamName - SSM Parameter name (optional, used as fallback)
 * @returns Configuration value
 */
export async function getConfig(
  envVarName: string,
  ssmParamName?: string
): Promise<string> {
  // Check environment variable first (preferred for local dev and Lambda env vars)
  const envValue = process.env[envVarName];
  if (envValue) {
    console.log(`Config loaded from environment: ${envVarName}`);
    return envValue;
  }

  // Fall back to SSM Parameter Store
  if (ssmParamName) {
    console.log(`Config loading from SSM Parameter Store: ${ssmParamName}`);
    return getSSMParameter(ssmParamName);
  }

  throw new Error(
    `Configuration not found for ${envVarName} (and no SSM parameter name provided)`
  );
}

/**
 * Close all client connections (useful for testing or graceful shutdown)
 */
export async function closeClients(): Promise<void> {
  try {
    if (secretsManagerClient) {
      await secretsManagerClient.destroy();
      secretsManagerClient = null;
    }
    if (ssmClient) {
      await ssmClient.destroy();
      ssmClient = null;
    }
    if (s3Client) {
      await s3Client.destroy();
      s3Client = null;
    }
    if (rdsDataClient) {
      await rdsDataClient.destroy();
      rdsDataClient = null;
    }
  } catch (err) {
    console.error('Error closing AWS clients:', err);
  }
}
