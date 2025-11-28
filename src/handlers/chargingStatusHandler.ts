import { APIGatewayProxyEvent, APIGatewayProxyResult } from 'aws-lambda';
import { getVehicleStatus, upsertVehicleTelemetry } from '../lib/db';

function json(body: unknown) {
  return {
    statusCode: 200,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body)
  } as APIGatewayProxyResult;
}

function errorResponse(code: number, errorCode: string, message: string): APIGatewayProxyResult {
  return {
    statusCode: code,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ errorCode, message })
  };
}

export const handler = async (event: APIGatewayProxyEvent): Promise<APIGatewayProxyResult> => {
  try {
    if (event.httpMethod === 'GET') {
      const qs = event.queryStringParameters || {};
      const vehicleId = qs['vehicleId'];
      const fleet = qs['fleet'] === 'true' || qs['fleet'] === '1';

      if (!fleet && !vehicleId) {
        return errorResponse(400, 'invalid_request', 'vehicleId query parameter is required when fleet is not requested');
      }

      if (fleet) {
        const list = await getVehicleStatus();
        return json({ items: list });
      }

      const vs = await getVehicleStatus(vehicleId!);
      if (!vs) {
        return errorResponse(404, 'not_found', 'vehicle not found');
      }
      return json(vs);
    }

    if (event.httpMethod === 'POST') {
      if (!event.body) {
        return errorResponse(400, 'invalid_request', 'Request body required');
      }
      let payload;
      try {
        payload = JSON.parse(event.body);
      } catch (err) {
        return errorResponse(400, 'invalid_json', 'Malformed JSON');
      }

      const required = ['vehicleId', 'chargingState', 'socPercent'];
      for (const f of required) {
        if (payload[f] === undefined || payload[f] === null) {
          return errorResponse(400, 'validation_error', `${f} is required`);
        }
      }

      const result = await upsertVehicleTelemetry(payload);
      return json({ vehicleId: payload.vehicleId, status: 'ok', lastUpdated: result.lastUpdated });
    }

    return errorResponse(405, 'method_not_allowed', 'Only GET and POST are supported');
  } catch (err) {
    console.error('Internal error in handler', err);
    return errorResponse(500, 'internal_server_error', 'An unexpected error occurred');
  }
};
