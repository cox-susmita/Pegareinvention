/**
 * Unit tests for GET /charging-status handler
 */

import { APIGatewayProxyEvent, APIGatewayProxyResult } from 'aws-lambda';
import { handler } from '../../../src/handlers/chargingStatusHandler';
import * as db from '../../../src/lib/db';
import { ChargingState, VehicleStatus } from '../../../src/lib/validation';

// Mock the db module
jest.mock('../../../src/lib/db');

describe('chargingStatusHandler - GET', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  /**
   * Test: GET existing vehicle returns 200 with valid response
   */
  it('should return 200 with vehicle status for valid vehicleId', async () => {
    const mockStatus: VehicleStatus = {
      vehicleId: 'V123',
      chargingState: ChargingState.Charging,
      socPercent: 75,
      lastUpdated: '2025-11-28T10:00:00Z',
      exerciseData: {
        distanceMeters: 1000,
        durationSeconds: 300,
        lastExerciseAt: '2025-11-28T09:00:00Z',
      },
    };

    (db.getVehicleStatus as jest.Mock).mockResolvedValue(mockStatus);

    const event = {
      httpMethod: 'GET',
      queryStringParameters: { vehicleId: 'V123' },
    } as unknown as APIGatewayProxyEvent;

    const result = (await handler(event)) as APIGatewayProxyResult;

    expect(result.statusCode).toBe(200);
    const body = JSON.parse(result.body);
    expect(body.vehicleId).toBe('V123');
    expect(body.chargingState).toBe(ChargingState.Charging);
    expect(body.socPercent).toBe(75);
    expect(body.stale).toBe(false);
    expect(db.getVehicleStatus).toHaveBeenCalledWith('V123');
  });

  /**
   * Test: GET non-existent vehicle returns 404
   */
  it('should return 404 when vehicle not found', async () => {
    (db.getVehicleStatus as jest.Mock).mockResolvedValue(null);

    const event = {
      httpMethod: 'GET',
      queryStringParameters: { vehicleId: 'V_NOT_FOUND' },
    } as unknown as APIGatewayProxyEvent;

    const result = (await handler(event)) as APIGatewayProxyResult;

    expect(result.statusCode).toBe(404);
    const body = JSON.parse(result.body);
    expect(body.errorCode).toBe('NOT_FOUND');
    expect(body.message).toContain('V_NOT_FOUND');
  });

  /**
   * Test: GET with neither vehicleId nor fleet returns 400
   */
  it('should return 400 when neither vehicleId nor fleet provided', async () => {
    const event = {
      httpMethod: 'GET',
      queryStringParameters: {},
    } as unknown as APIGatewayProxyEvent;

    const result = (await handler(event)) as APIGatewayProxyResult;

    expect(result.statusCode).toBe(400);
    const body = JSON.parse(result.body);
    expect(body.errorCode).toBe('VALIDATION_ERROR');
    expect(body.details.errors).toContain('Must provide either vehicleId or fleet=true');
  });

  /**
   * Test: GET with both vehicleId and fleet returns 400
   */
  it('should return 400 when both vehicleId and fleet are provided', async () => {
    const event = {
      httpMethod: 'GET',
      queryStringParameters: { vehicleId: 'V123', fleet: 'true' },
    } as unknown as APIGatewayProxyEvent;

    const result = (await handler(event)) as APIGatewayProxyResult;

    expect(result.statusCode).toBe(400);
    const body = JSON.parse(result.body);
    expect(body.errorCode).toBe('VALIDATION_ERROR');
    expect(body.details.errors).toContain('Cannot provide both vehicleId and fleet=true');
  });

  /**
   * Test: GET with invalid pageSize returns 400
   */
  it('should return 400 for invalid pageSize', async () => {
    const event = {
      httpMethod: 'GET',
      queryStringParameters: { fleet: 'true', pageSize: 'not_a_number' },
    } as unknown as APIGatewayProxyEvent;

    const result = (await handler(event)) as APIGatewayProxyResult;

    expect(result.statusCode).toBe(400);
    const body = JSON.parse(result.body);
    expect(body.errorCode).toBe('VALIDATION_ERROR');
    expect(body.details.errors.some((e: string) => e.includes('pageSize'))).toBe(true);
  });

  /**
   * Test: GET fleet query returns 200 with empty array
   */
  it('should return 200 with empty fleet for fleet=true', async () => {
    const event = {
      httpMethod: 'GET',
      queryStringParameters: { fleet: 'true' },
    } as unknown as APIGatewayProxyEvent;

    const result = (await handler(event)) as APIGatewayProxyResult;

    expect(result.statusCode).toBe(200);
    const body = JSON.parse(result.body);
    expect(body.vehicles).toBeDefined();
    expect(Array.isArray(body.vehicles)).toBe(true);
    expect(body.pageSize).toBe(50); // default page size
  });

  /**
   * Test: GET with custom pageSize
   */
  it('should accept custom pageSize in fleet query', async () => {
    const event = {
      httpMethod: 'GET',
      queryStringParameters: { fleet: 'true', pageSize: '100' },
    } as unknown as APIGatewayProxyEvent;

    const result = (await handler(event)) as APIGatewayProxyResult;

    expect(result.statusCode).toBe(200);
    const body = JSON.parse(result.body);
    expect(body.pageSize).toBe(100);
  });

  /**
   * Test: Response has correct headers
   */
  it('should include Content-Type header in response', async () => {
    const mockStatus: VehicleStatus = {
      vehicleId: 'V123',
      chargingState: ChargingState.Idle,
      socPercent: 50,
      lastUpdated: '2025-11-28T10:00:00Z',
    };

    (db.getVehicleStatus as jest.Mock).mockResolvedValue(mockStatus);

    const event = {
      httpMethod: 'GET',
      queryStringParameters: { vehicleId: 'V123' },
    } as unknown as APIGatewayProxyEvent;

    const result = (await handler(event)) as APIGatewayProxyResult;

    expect(result.headers?.['Content-Type']).toBe('application/json');
  });
});
