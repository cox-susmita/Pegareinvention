/**
 * Unit tests for AWS SDK v3 client factory and helper functions
 * Uses Jest mocks to simulate AWS service responses
 */

import {
  getSecretsManagerClient,
  getSSMClient,
  getRDSDataClient,
  getSecret,
  getSSMParameter,
  getConfig,
  closeClients,
} from '../../../src/lib/awsClients';

// Mock AWS SDK v3 modules
jest.mock('@aws-sdk/client-secrets-manager');
jest.mock('@aws-sdk/client-ssm');
jest.mock('@aws-sdk/client-rds-data');

import {
  SecretsManagerClient,
  GetSecretValueCommand,
} from '@aws-sdk/client-secrets-manager';
import { SSMClient, GetParameterCommand } from '@aws-sdk/client-ssm';
import { RDSDataClient } from '@aws-sdk/client-rds-data';

describe('AWS SDK v3 Client Factory', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    // Clear environment for consistent test state
    delete process.env.API_KEY;
    delete process.env.AWS_REGION;
  });

  describe('Client Factory Functions', () => {
    it('should create and return SecretsManagerClient singleton', () => {
      const client1 = getSecretsManagerClient();
      const client2 = getSecretsManagerClient();
      expect(client1).toBe(client2);
      expect(SecretsManagerClient).toHaveBeenCalledTimes(1);
    });

    it('should create and return SSMClient singleton', () => {
      const client1 = getSSMClient();
      const client2 = getSSMClient();
      expect(client1).toBe(client2);
      expect(SSMClient).toHaveBeenCalledTimes(1);
    });

    it('should create and return RDSDataClient singleton', () => {
      const client1 = getRDSDataClient();
      const client2 = getRDSDataClient();
      expect(client1).toBe(client2);
      expect(RDSDataClient).toHaveBeenCalledTimes(1);
    });

    it('should use AWS_REGION environment variable if set', () => {
      process.env.AWS_REGION = 'eu-west-1';
      // Reset module to pick up new env var
      jest.resetModules();
      require('../../../src/lib/awsClients');
      expect(SecretsManagerClient).toHaveBeenCalledWith(
        expect.objectContaining({ region: 'eu-west-1' })
      );
    });

    it('should default to us-east-1 if AWS_REGION not set', () => {
      expect(SecretsManagerClient).toHaveBeenCalledWith(
        expect.objectContaining({ region: 'us-east-1' })
      );
    });
  });

  describe('getSecret', () => {
    it('should retrieve a secret from Secrets Manager', async () => {
      const mockResponse = {
        SecretString: 'my-secret-value',
      };

      (SecretsManagerClient.prototype.send as jest.Mock).mockResolvedValueOnce(
        mockResponse
      );

      const result = await getSecret('my-secret');
      expect(result).toBe('my-secret-value');
      expect(GetSecretValueCommand).toHaveBeenCalledWith({
        SecretId: 'my-secret',
      });
    });

    it('should handle SecretBinary response type', async () => {
      const secretBinary = Buffer.from('binary-secret-data');
      const mockResponse = {
        SecretBinary: secretBinary,
      };

      (SecretsManagerClient.prototype.send as jest.Mock).mockResolvedValueOnce(
        mockResponse
      );

      const result = await getSecret('binary-secret');
      expect(result).toBe('binary-secret-data');
    });

    it('should throw error if secret value not found', async () => {
      const mockResponse = {}; // No SecretString or SecretBinary

      (SecretsManagerClient.prototype.send as jest.Mock).mockResolvedValueOnce(
        mockResponse
      );

      await expect(getSecret('missing-secret')).rejects.toThrow(
        'Secret value not found'
      );
    });

    it('should handle Secrets Manager errors', async () => {
      const mockError = new Error('AccessDenied: User is not authorized');

      (SecretsManagerClient.prototype.send as jest.Mock).mockRejectedValueOnce(
        mockError
      );

      await expect(getSecret('forbidden-secret')).rejects.toThrow(
        'AccessDenied: User is not authorized'
      );
    });

    it('should log error details when retrieval fails', async () => {
      const consoleSpy = jest.spyOn(console, 'error').mockImplementation();
      const mockError = new Error('Service unavailable');

      (SecretsManagerClient.prototype.send as jest.Mock).mockRejectedValueOnce(
        mockError
      );

      try {
        await getSecret('test-secret');
      } catch (err) {
        // Expected
      }

      expect(consoleSpy).toHaveBeenCalledWith(
        expect.stringContaining('Failed to retrieve secret'),
        mockError
      );
      consoleSpy.mockRestore();
    });
  });

  describe('getSSMParameter', () => {
    it('should retrieve a parameter from SSM Parameter Store', async () => {
      const mockResponse = {
        Parameter: {
          Name: '/pega-ev-charging/db-host',
          Value: 'db.example.com',
          Type: 'String',
        },
      };

      (SSMClient.prototype.send as jest.Mock).mockResolvedValueOnce(
        mockResponse
      );

      const result = await getSSMParameter('/pega-ev-charging/db-host');
      expect(result).toBe('db.example.com');
      expect(GetParameterCommand).toHaveBeenCalledWith({
        Name: '/pega-ev-charging/db-host',
        WithDecryption: true,
      });
    });

    it('should support WithDecryption option for SecureString', async () => {
      const mockResponse = {
        Parameter: {
          Name: '/pega-ev-charging/db-password',
          Value: 'encrypted-password-value',
          Type: 'SecureString',
        },
      };

      (SSMClient.prototype.send as jest.Mock).mockResolvedValueOnce(
        mockResponse
      );

      await getSSMParameter('/pega-ev-charging/db-password', true);
      expect(GetParameterCommand).toHaveBeenCalledWith({
        Name: '/pega-ev-charging/db-password',
        WithDecryption: true,
      });
    });

    it('should retrieve encrypted parameter without decryption if requested', async () => {
      const mockResponse = {
        Parameter: {
          Name: '/pega-ev-charging/secure-key',
          Value: 'encrypted-value-base64',
          Type: 'SecureString',
        },
      };

      (SSMClient.prototype.send as jest.Mock).mockResolvedValueOnce(
        mockResponse
      );

      await getSSMParameter('/pega-ev-charging/secure-key', false);
      expect(GetParameterCommand).toHaveBeenCalledWith({
        Name: '/pega-ev-charging/secure-key',
        WithDecryption: false,
      });
    });

    it('should throw error if parameter not found', async () => {
      const mockResponse = {}; // No Parameter

      (SSMClient.prototype.send as jest.Mock).mockResolvedValueOnce(
        mockResponse
      );

      await expect(
        getSSMParameter('/pega-ev-charging/missing')
      ).rejects.toThrow('Parameter "/pega-ev-charging/missing" not found');
    });

    it('should handle SSM errors', async () => {
      const mockError = new Error('ParameterNotFound');

      (SSMClient.prototype.send as jest.Mock).mockRejectedValueOnce(
        mockError
      );

      await expect(
        getSSMParameter('/pega-ev-charging/test')
      ).rejects.toThrow('ParameterNotFound');
    });

    it('should log error details when retrieval fails', async () => {
      const consoleSpy = jest.spyOn(console, 'error').mockImplementation();
      const mockError = new Error('Throttling: Max attempts exceeded');

      (SSMClient.prototype.send as jest.Mock).mockRejectedValueOnce(
        mockError
      );

      try {
        await getSSMParameter('/test-param');
      } catch (err) {
        // Expected
      }

      expect(consoleSpy).toHaveBeenCalledWith(
        expect.stringContaining('Failed to retrieve SSM parameter'),
        mockError
      );
      consoleSpy.mockRestore();
    });
  });

  describe('getConfig', () => {
    it('should prefer environment variable over SSM parameter', async () => {
      process.env.DB_HOST = 'localhost';

      const result = await getConfig('DB_HOST', '/pega-ev-charging/db-host');
      expect(result).toBe('localhost');
      // SSM should not be called when env var is present
      expect(SSMClient.prototype.send).not.toHaveBeenCalled();
    });

    it('should fall back to SSM parameter when env var not set', async () => {
      const mockResponse = {
        Parameter: {
          Value: 'ssm-value',
        },
      };

      (SSMClient.prototype.send as jest.Mock).mockResolvedValueOnce(
        mockResponse
      );

      const result = await getConfig('MISSING_VAR', '/pega-ev-charging/param');
      expect(result).toBe('ssm-value');
      expect(GetParameterCommand).toHaveBeenCalled();
    });

    it('should throw error if neither env var nor SSM param provided', async () => {
      await expect(getConfig('NONEXISTENT_VAR')).rejects.toThrow(
        'Configuration not found for NONEXISTENT_VAR'
      );
    });

    it('should throw error if no SSM param name provided and env var missing', async () => {
      await expect(
        getConfig('MISSING_ENV', undefined)
      ).rejects.toThrow(
        'Configuration not found for MISSING_ENV (and no SSM parameter name provided)'
      );
    });

    it('should log when config is loaded from environment', async () => {
      const consoleSpy = jest.spyOn(console, 'log').mockImplementation();
      process.env.LOG_LEVEL = 'DEBUG';

      await getConfig('LOG_LEVEL', '/pega-ev-charging/log-level');

      expect(consoleSpy).toHaveBeenCalledWith(
        'Config loaded from environment: LOG_LEVEL'
      );
      consoleSpy.mockRestore();
    });

    it('should log when config is loaded from SSM', async () => {
      const consoleSpy = jest.spyOn(console, 'log').mockImplementation();
      const mockResponse = {
        Parameter: {
          Value: 'ssm-config-value',
        },
      };

      (SSMClient.prototype.send as jest.Mock).mockResolvedValueOnce(
        mockResponse
      );

      await getConfig('ENV_VAR', '/pega-ev-charging/config');

      expect(consoleSpy).toHaveBeenCalledWith(
        'Config loading from SSM Parameter Store: /pega-ev-charging/config'
      );
      consoleSpy.mockRestore();
    });
  });

  describe('closeClients', () => {
    it('should close all client connections', async () => {
      // Get all clients to initialize them
      getSecretsManagerClient();
      getSSMClient();
      getRDSDataClient();

      // Mock destroy methods
      const mockDestroy = jest.fn().mockResolvedValue(undefined);
      (SecretsManagerClient.prototype.destroy as jest.Mock) = mockDestroy;
      (SSMClient.prototype.destroy as jest.Mock) = mockDestroy;
      (RDSDataClient.prototype.destroy as jest.Mock) = mockDestroy;

      await closeClients();

      expect(mockDestroy).toHaveBeenCalledTimes(3);
    });

    it('should handle errors during client destruction', async () => {
      const consoleSpy = jest.spyOn(console, 'error').mockImplementation();
      getSecretsManagerClient();

      const mockError = new Error('Destroy failed');
      (SecretsManagerClient.prototype.destroy as jest.Mock) = jest
        .fn()
        .mockRejectedValue(mockError);

      await closeClients();

      expect(consoleSpy).toHaveBeenCalledWith(
        'Error closing AWS clients:',
        mockError
      );
      consoleSpy.mockRestore();
    });

    it('should gracefully handle when no clients are initialized', async () => {
      const consoleSpy = jest.spyOn(console, 'error').mockImplementation();

      // Don't initialize any clients, just call closeClients
      await closeClients();

      expect(consoleSpy).not.toHaveBeenCalled();
    });
  });

  describe('Integration Scenarios', () => {
    it('should retrieve API key from environment for authentication', async () => {
      process.env.API_KEY = 'test-api-key-12345';

      const apiKey = await getConfig('API_KEY');
      expect(apiKey).toBe('test-api-key-12345');
    });

    it('should retrieve database credentials from SSM', async () => {
      const mockDbHost = { Parameter: { Value: 'db.example.com' } };
      const mockDbPort = { Parameter: { Value: '5432' } };

      (SSMClient.prototype.send as jest.Mock)
        .mockResolvedValueOnce(mockDbHost)
        .mockResolvedValueOnce(mockDbPort);

      const dbHost = await getSSMParameter('/pega-ev-charging/db-host');
      const dbPort = await getSSMParameter('/pega-ev-charging/db-port');

      expect(dbHost).toBe('db.example.com');
      expect(dbPort).toBe('5432');
    });

    it('should work with environment variables for local development', async () => {
      process.env.DB_HOST = 'localhost';
      process.env.DB_PORT = '5432';
      process.env.API_KEY = 'dev-key';

      const dbHost = await getConfig('DB_HOST', '/pega-ev-charging/db-host');
      const dbPort = await getConfig('DB_PORT', '/pega-ev-charging/db-port');
      const apiKey = await getConfig('API_KEY', '/pega-ev-charging/api-key');

      expect(dbHost).toBe('localhost');
      expect(dbPort).toBe('5432');
      expect(apiKey).toBe('dev-key');
      // No SSM calls should be made when env vars are set
      expect(SSMClient.prototype.send).not.toHaveBeenCalled();
    });
  });
});
