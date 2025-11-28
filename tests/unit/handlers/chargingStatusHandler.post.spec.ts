/**
 * Unit tests for POST /charging-status handler
 */

import { APIGatewayProxyEvent, APIGatewayProxyResult } from 'aws-lambda';
import { handler } from '../../../src/handlers/chargingStatusHandler';
import * as db from '../../../src/lib/db';
import { ChargingState } from '../../../src/lib/validation';

jest.mock('../../../src/lib/db');

describe('chargingStatusHandler - POST', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  /**
   * Test: POST with valid payload returns 200 and calls DB
   */
  it('should return 200 and persist valid telemetry', async () => {
    const mockResult = {
      vehicleId: 'V123',
      lastUpdated: '2025-11-28T10:00:00Z',
    };

    (db.upsertVehicleTelemetry as jest.Mock).mockResolvedValue(mockResult);

    const payload = {
      vehicleId: 'V123',
      chargingState: 'Charging',
      socPercent: 75,
      exerciseData: {
        distanceMeters: 1000,
        durationSeconds: 300,
      },
    };

    const event = {
      httpMethod: 'POST',
      body: JSON.stringify(payload),
    } as unknown as APIGatewayProxyEvent;

    const result = (await handler(event)) as APIGatewayProxyResult;

    expect(result.statusCode).toBe(200);
    const body = JSON.parse(result.body);
    expect(body.vehicleId).toBe('V123');
    expect(body.status).toBe('ok');
    expect(db.upsertVehicleTelemetry).toHaveBeenCalledWith(
      expect.objectContaining({
        vehicleId: 'V123',
        chargingState: 'Charging',
        socPercent: 75,
      })
    );
  });

  /**
   * Test: POST with minimal required payload
   */
  it('should accept minimal required fields', async () => {
    const mockResult = {
      vehicleId: 'V_MIN',
      lastUpdated: '2025-11-28T10:00:00Z',
    };

    (db.upsertVehicleTelemetry as jest.Mock).mockResolvedValue(mockResult);

    const payload = {
      vehicleId: 'V_MIN',
      chargingState: 'Idle',
      socPercent: 50,
    };

    const event = {
      httpMethod: 'POST',
      body: JSON.stringify(payload),
    } as unknown as APIGatewayProxyEvent;

    const result = (await handler(event)) as APIGatewayProxyResult;

    expect(result.statusCode).toBe(200);
    expect(db.upsertVehicleTelemetry).toHaveBeenCalled();
  });

  /**
   * Test: POST with missing vehicleId returns 400
   */
  it('should return 400 when vehicleId is missing', async () => {
    const payload = {
      chargingState: 'Charging',
      socPercent: 75,
    };

    const event = {
      httpMethod: 'POST',
      body: JSON.stringify(payload),
    } as unknown as APIGatewayProxyEvent;

    const result = (await handler(event)) as APIGatewayProxyResult;

    expect(result.statusCode).toBe(400);
    const body = JSON.parse(result.body);
    expect(body.errorCode).toBe('VALIDATION_ERROR');
    expect(body.details.errors.some((e: string) => e.includes('vehicleId'))).toBe(true);
  });

  /**
   * Test: POST with missing chargingState returns 400
   */
  it('should return 400 when chargingState is missing', async () => {
    const payload = {
      vehicleId: 'V123',
      socPercent: 75,
    };

    const event = {
      httpMethod: 'POST',
      body: JSON.stringify(payload),
    } as unknown as APIGatewayProxyEvent;

    const result = (await handler(event)) as APIGatewayProxyResult;

    expect(result.statusCode).toBe(400);
    const body = JSON.parse(result.body);
    expect(body.errorCode).toBe('VALIDATION_ERROR');
    expect(body.details.errors.some((e: string) => e.includes('chargingState'))).toBe(true);
  });

  /**
   * Test: POST with invalid chargingState value returns 400
   */
  it('should return 400 for invalid chargingState value', async () => {
    const payload = {
      vehicleId: 'V123',
      chargingState: 'InvalidState',
      socPercent: 75,
    };

    const event = {
      httpMethod: 'POST',
      body: JSON.stringify(payload),
    } as unknown as APIGatewayProxyEvent;

    const result = (await handler(event)) as APIGatewayProxyResult;

    expect(result.statusCode).toBe(400);
    const body = JSON.parse(result.body);
    expect(body.errorCode).toBe('VALIDATION_ERROR');
    expect(
      body.details.errors.some((e: string) => e.includes('chargingState') && e.includes('must be one of'))
    ).toBe(true);
  });

  /**
   * Test: POST with missing socPercent returns 400
   */
  it('should return 400 when socPercent is missing', async () => {
    const payload = {
      vehicleId: 'V123',
      chargingState: 'Charging',
    };

    const event = {
      httpMethod: 'POST',
      body: JSON.stringify(payload),
    } as unknown as APIGatewayProxyEvent;

    const result = (await handler(event)) as APIGatewayProxyResult;

    expect(result.statusCode).toBe(400);
    const body = JSON.parse(result.body);
    expect(body.errorCode).toBe('VALIDATION_ERROR');
    expect(body.details.errors.some((e: string) => e.includes('socPercent'))).toBe(true);
  });

  /**
   * Test: POST with socPercent out of range returns 400
   */
  it('should return 400 when socPercent is out of range', async () => {
    const payload = {
      vehicleId: 'V123',
      chargingState: 'Charging',
      socPercent: 150, // invalid, should be 0-100
    };

    const event = {
      httpMethod: 'POST',
      body: JSON.stringify(payload),
    } as unknown as APIGatewayProxyEvent;

    const result = (await handler(event)) as APIGatewayProxyResult;

    expect(result.statusCode).toBe(400);
    const body = JSON.parse(result.body);
    expect(
      body.details.errors.some((e: string) => e.includes('socPercent') && e.includes('0 and 100'))
    ).toBe(true);
  });

  /**
   * Test: POST with empty body returns 400
   */
  it('should return 400 when body is empty', async () => {
    const event = {
      httpMethod: 'POST',
      body: '',
    } as unknown as APIGatewayProxyEvent;

    const result = (await handler(event)) as APIGatewayProxyResult;

    expect(result.statusCode).toBe(400);
    const body = JSON.parse(result.body);
    expect(body.errorCode).toBe('VALIDATION_ERROR');
  });

  /**
   * Test: POST with malformed JSON returns 400
   */
  it('should return 400 when body is invalid JSON', async () => {
    const event = {
      httpMethod: 'POST',
      body: '{ invalid json }',
    } as unknown as APIGatewayProxyEvent;

    const result = (await handler(event)) as APIGatewayProxyResult;

    expect(result.statusCode).toBe(400);
    const body = JSON.parse(result.body);
    expect(body.errorCode).toBe('VALIDATION_ERROR');
    expect(body.details.errors.some((e: string) => e.includes('JSON'))).toBe(true);
  });

  /**
   * Test: POST with null body returns 400
   */
  it('should return 400 when body is null', async () => {
    const event = {
      httpMethod: 'POST',
      body: null,
    } as unknown as APIGatewayProxyEvent;

    const result = (await handler(event)) as APIGatewayProxyResult;

    expect(result.statusCode).toBe(400);
    const body = JSON.parse(result.body);
    expect(body.errorCode).toBe('VALIDATION_ERROR');
  });

  /**
   * Test: POST with all valid chargingState enum values
   */
  it('should accept all valid chargingState values', async () => {
    const mockResult = {
      vehicleId: 'V_TEST',
      lastUpdated: '2025-11-28T10:00:00Z',
    };

    (db.upsertVehicleTelemetry as jest.Mock).mockResolvedValue(mockResult);

    const states = ['Charging', 'Idle', 'Complete', 'Error'];

    for (const state of states) {
      const payload = {
        vehicleId: 'V_TEST',
        chargingState: state,
        socPercent: 50,
      };

      const event = {
        httpMethod: 'POST',
        body: JSON.stringify(payload),
      } as unknown as APIGatewayProxyEvent;

      const result = (await handler(event)) as APIGatewayProxyResult;

      expect(result.statusCode).toBe(200);
    }

    expect(db.upsertVehicleTelemetry).toHaveBeenCalledTimes(states.length);
  });

  /**
   * Test: POST with optional exerciseData
   */
  it('should handle optional exerciseData', async () => {
    const mockResult = {
      vehicleId: 'V123',
      lastUpdated: '2025-11-28T10:00:00Z',
    };

    (db.upsertVehicleTelemetry as jest.Mock).mockResolvedValue(mockResult);

    const payload = {
      vehicleId: 'V123',
      chargingState: 'Charging',
      socPercent: 75,
      exerciseData: {
        distanceMeters: 5000,
        durationSeconds: 1800,
        lastExerciseAt: '2025-11-28T09:00:00Z',
      },
    };

    const event = {
      httpMethod: 'POST',
      body: JSON.stringify(payload),
    } as unknown as APIGatewayProxyEvent;

    const result = (await handler(event)) as APIGatewayProxyResult;

    expect(result.statusCode).toBe(200);
    expect(db.upsertVehicleTelemetry).toHaveBeenCalledWith(
      expect.objectContaining({
        exerciseData: payload.exerciseData,
      })
    );
  });

  /**
   * Test: Response includes correct headers
   */
  it('should include Content-Type header', async () => {
    const mockResult = {
      vehicleId: 'V123',
      lastUpdated: '2025-11-28T10:00:00Z',
    };

    (db.upsertVehicleTelemetry as jest.Mock).mockResolvedValue(mockResult);

    const payload = {
      vehicleId: 'V123',
      chargingState: 'Charging',
      socPercent: 75,
    };

    const event = {
      httpMethod: 'POST',
      body: JSON.stringify(payload),
    } as unknown as APIGatewayProxyEvent;

    const result = (await handler(event)) as APIGatewayProxyResult;

    expect(result.headers?.['Content-Type']).toBe('application/json');
  });
});
