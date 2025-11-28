import { APIGatewayProxyEvent, APIGatewayProxyResult } from 'aws-lambda';
import { getVehicleStatus, upsertVehicleTelemetry } from '../lib/db';
import {
  validateGetRequest,
  validatePostRequest,
  ValidationError,
} from '../lib/validation';
import {
  buildNotFoundError,
  buildGetResponse,
  buildFleetResponse,
  buildPostResponse,
  buildValidationError,
  buildInternalError,
  lambdaResponse,
  handleError,
} from '../lib/response';

/**
 * Charging Status API Handler
 * Handles GET and POST requests for vehicle charging status and telemetry
 */
export const handler = async (event: APIGatewayProxyEvent): Promise<APIGatewayProxyResult> => {
  try {
    console.log(`${event.httpMethod} ${event.path} - Query: ${JSON.stringify(event.queryStringParameters)}`);

    // Handle GET /charging-status
    if (event.httpMethod === 'GET') {
      return await handleGet(event);
    }

    // Handle POST /charging-status
    if (event.httpMethod === 'POST') {
      return await handlePost(event);
    }

    // Method not allowed
    const error = buildInternalError('Method not allowed. Only GET and POST are supported.');
    return lambdaResponse(error.statusCode, error.body);
  } catch (err) {
    console.error('Unhandled error in handler:', err);
    const error = buildInternalError('An unexpected error occurred');
    return lambdaResponse(error.statusCode, error.body);
  }
};

/**
 * Handle GET /charging-status request
 */
async function handleGet(event: APIGatewayProxyEvent): Promise<APIGatewayProxyResult> {
  try {
    // Validate and parse query parameters
    const query = event.queryStringParameters || {};
    const request = validateGetRequest(query);

    // Single vehicle query
    if (request.vehicleId) {
      const vehicleStatus = await getVehicleStatus(request.vehicleId);
      if (!vehicleStatus) {
        const error = buildNotFoundError(`Vehicle ${request.vehicleId} not found`);
        return lambdaResponse(error.statusCode, error.body);
      }
      const response = buildGetResponse(vehicleStatus);
      return lambdaResponse(response.statusCode, response.body);
    }

    // Fleet query with pagination
    if (request.fleet) {
      // TODO: Implement fleet query with pagination (T021-T022)
      // For now, return empty fleet response
      const response = buildFleetResponse([], request.pageSize || 50);
      return lambdaResponse(response.statusCode, response.body);
    }

    // Fallback (should not reach here due to validation)
    const error = buildInternalError('Invalid query parameters');
    return lambdaResponse(error.statusCode, error.body);
  } catch (err) {
    if (err instanceof ValidationError) {
      const error = buildValidationError(err.message, err.errors);
      return lambdaResponse(error.statusCode, error.body);
    }
    const error = handleError(err);
    return lambdaResponse(error.statusCode, error.body);
  }
}

/**
 * Handle POST /charging-status request
 */
async function handlePost(event: APIGatewayProxyEvent): Promise<APIGatewayProxyResult> {
  try {
    // Parse and validate request body
    if (!event.body) {
      const error = buildValidationError('Request body is required', ['body cannot be empty']);
      return lambdaResponse(error.statusCode, error.body);
    }

    let body: unknown;
    try {
      body = JSON.parse(event.body);
    } catch (parseErr) {
      const error = buildValidationError(
        'Invalid JSON in request body',
        [`JSON parse error: ${(parseErr as Error).message}`]
      );
      return lambdaResponse(error.statusCode, error.body);
    }

    const request = validatePostRequest(body);

    // Persist telemetry
    const result = await upsertVehicleTelemetry({
      vehicleId: request.vehicleId,
      chargingState: request.chargingState,
      socPercent: request.socPercent,
      exerciseData: request.exerciseData,
      timestamp: request.timestamp,
    });

    const response = buildPostResponse(result.vehicleId, result.lastUpdated);
    return lambdaResponse(response.statusCode, response.body);
  } catch (err) {
    if (err instanceof ValidationError) {
      const error = buildValidationError(err.message, err.errors);
      return lambdaResponse(error.statusCode, error.body);
    }
    const error = handleError(err);
    return lambdaResponse(error.statusCode, error.body);
  }
}
