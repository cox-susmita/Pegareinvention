import { APIGatewayEvent, Context, APIGatewayProxyResult } from 'aws-lambda';
import { SSMClient, GetParameterCommand } from '@aws-sdk/client-ssm';
import { SecretsManagerClient, GetSecretValueCommand } from '@aws-sdk/client-secrets-manager';
import { RDSDataClient, ExecuteStatementCommand } from '@aws-sdk/client-rds-data';
import { AppConfigDataClient, StartConfigurationSessionCommand, GetLatestConfigurationCommand } from '@aws-sdk/client-appconfigdata';
import { logger, metrics } from './observability';
import { getChargingStatusFromRDS, recordExerciseInRDS } from './rds-queries';

const ssm = new SSMClient({});
const secrets = new SecretsManagerClient({});
const rdsData = new RDSDataClient({});
const appConfigData = new AppConfigDataClient({});

function jsonResponse(statusCode: number, body: any): APIGatewayProxyResult {
  return {
    statusCode,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body)
  };
}

export const handler = async (event: any, context: Context): Promise<APIGatewayProxyResult> => {
  try {
    const method = event.requestContext?.http?.method || event.httpMethod;
    const path = event.rawPath || event.path;
    const requestId = context.awsRequestId || 'unknown';

    logger.info('Incoming request', { method, path, requestId });

    if (method === 'GET' && path.endsWith('/charging/status')) {
      return await getChargingStatus(event, requestId);
    } else if (method === 'POST' && path.endsWith('/charging/exercise')) {
      return await postExercise(event, requestId);
    }

    logger.warn('Not Found', { method, path, requestId });
    return jsonResponse(404, { message: 'Not Found' });
  } catch (err: any) {
    logger.error('Unhandled error', err, {});
    return jsonResponse(500, { message: 'Internal Server Error' });
  }
};

async function getChargingStatus(event: any, requestId: string): Promise<APIGatewayProxyResult> {
  const qs = event.queryStringParameters || {};
  const vehicleId = qs.vehicleId;
  if (!vehicleId) {
    logger.warn('Missing vehicleId', { requestId });
    return jsonResponse(400, { message: 'Missing vehicleId query parameter' });
  }

  try {
    // Fetch charging status from RDS database
    const rdsResult = await getChargingStatusFromRDS(vehicleId);

    if (!rdsResult.success) {
      logger.error('Failed to retrieve charging status from RDS', new Error(rdsResult.error), { requestId, vehicleId });
      return jsonResponse(500, { message: rdsResult.error || 'Failed to retrieve charging status' });
    }

    // Build response with RDS data
    const data = rdsResult.data || {
      vin_num: vehicleId,
      ev_charge_status: 'UNKNOWN',
      battery_level: 0,
      estimated_time_to_full_minutes: 0
    };

    const response = {
      vehicleId,
      status: data.ev_charge_status,
      batteryLevel: data.battery_level,
      estimatedTimeToFullMinutes: data.estimated_time_to_full_minutes,
      notes: (data as any).notes || '',
      lastUpdated: (data as any).updated_at || new Date().toISOString()
    };

    logger.info('Charging status retrieved successfully', { requestId, vehicleId });
    return jsonResponse(200, response);
  } catch (err: any) {
    logger.error('Error in getChargingStatus', err, { requestId, vehicleId });
    return jsonResponse(500, { message: 'Internal Server Error' });
  }
}

async function fetchAppConfig(applicationId: string, environmentId: string, configurationProfileId: string): Promise<any> {
  // Start a configuration session and fetch the latest configuration content
  const startCmd = new StartConfigurationSessionCommand({
    ApplicationIdentifier: applicationId,
    EnvironmentIdentifier: environmentId,
    ConfigurationProfileIdentifier: configurationProfileId
  });

  const startResp = await appConfigData.send(startCmd);
  const token = startResp.InitialConfigurationToken;
  if (!token) return {};

  const getCmd = new GetLatestConfigurationCommand({ ConfigurationToken: token });
  const getResp = await appConfigData.send(getCmd);

  if (getResp.Configuration) {
    // Configuration is a Uint8Array — convert if present
    try {
      const arr = Buffer.from(getResp.Configuration as Uint8Array);
      const text = arr.toString('utf8');
      return JSON.parse(text);
    } catch (e) {
      return {};
    }
  }
  return {};
}

async function postExercise(event: any, requestId: string): Promise<APIGatewayProxyResult> {
  let body: any = {};
  try {
    body = event.body ? (typeof event.body === 'string' ? JSON.parse(event.body) : event.body) : {};
  } catch (e) {
    logger.warn('Invalid JSON payload', { requestId });
    return jsonResponse(400, { message: 'Invalid JSON payload' });
  }

  const { vehicleId, exerciseType, duration } = body;
  if (!vehicleId || !exerciseType) {
    logger.warn('Missing required fields', { vehicleId, exerciseType, requestId });
    return jsonResponse(400, { message: 'Missing required fields: vehicleId and exerciseType' });
  }

  try {
    // Record the exercise request in RDS
    const rdsResult = await recordExerciseInRDS(vehicleId, exerciseType, duration);

    if (!rdsResult.success) {
      logger.error('Failed to record exercise in RDS', new Error(rdsResult.error), { requestId, vehicleId, exerciseType });
      return jsonResponse(500, { message: 'Failed to record exercise' });
    }

    // Return 202 Accepted as the request is queued for processing
    const response = {
      received: true,
      vehicleId,
      exerciseType,
      duration,
      message: 'Exercise command accepted for processing',
      timestamp: new Date().toISOString()
    };

    logger.info('Exercise command recorded successfully', { requestId, vehicleId, exerciseType });
    return jsonResponse(202, response);
  } catch (err: any) {
    logger.error('Error in postExercise', err, { requestId, vehicleId, exerciseType });
    return jsonResponse(500, { message: 'Internal Server Error' });
  }
}
