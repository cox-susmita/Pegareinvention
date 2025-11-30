import { handler } from '../../src/handler';
import * as rdsQueries from '../../src/rds-queries';

// Mock the RDS queries module
jest.mock('../../src/rds-queries', () => ({
  getChargingStatusFromRDS: jest.fn(),
  recordExerciseInRDS: jest.fn()
}));

const mockGetChargingStatusFromRDS = rdsQueries.getChargingStatusFromRDS as jest.MockedFunction<typeof rdsQueries.getChargingStatusFromRDS>;
const mockRecordExerciseInRDS = rdsQueries.recordExerciseInRDS as jest.MockedFunction<typeof rdsQueries.recordExerciseInRDS>;

describe('Handler - GET /charging/status', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    // Default mock response for successful queries
    mockGetChargingStatusFromRDS.mockResolvedValue({
      success: true,
      data: {
        vin_num: 'V12345',
        ev_charge_status: 'CHARGING',
        battery_level: 82,
        estimated_time_to_full_minutes: 45,
        notes: 'Normal operation'
      }
    });
  });

  it('should return 400 when vehicleId is missing', async () => {
    const event = {
      requestContext: { http: { method: 'GET' } },
      rawPath: '/charging/status',
      queryStringParameters: {},
    };
    const context = { awsRequestId: 'test-123' } as any;

    const response = await handler(event, context);
    expect(response.statusCode).toBe(400);
    expect(response.body).toContain('Missing vehicleId');
  });

  it('should return 200 with charging status when vehicleId is provided', async () => {
    const event = {
      requestContext: { http: { method: 'GET' } },
      rawPath: '/charging/status',
      queryStringParameters: { vehicleId: 'V12345' },
    };
    const context = { awsRequestId: 'test-123' } as any;

    const response = await handler(event, context);
    expect(response.statusCode).toBe(200);
    const body = JSON.parse(response.body);
    expect(body).toHaveProperty('vehicleId', 'V12345');
    expect(body).toHaveProperty('status', 'CHARGING');
    expect(body).toHaveProperty('batteryLevel', 82);
    expect(body).toHaveProperty('estimatedTimeToFullMinutes', 45);
  });
});

describe('Handler - POST /charging/exercise', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    // Default mock response for successful exercise recording
    mockRecordExerciseInRDS.mockResolvedValue({
      success: true,
      data: {
        vin_num: 'V12345',
        ev_charge_status: 'EXERCISE_INITIATED',
        battery_level: 0,
        estimated_time_to_full_minutes: 0
      }
    });
  });

  it('should return 400 when vehicleId is missing', async () => {
    const event = {
      requestContext: { http: { method: 'POST' } },
      rawPath: '/charging/exercise',
      body: JSON.stringify({ exerciseType: 'diagnostic' }),
    };
    const context = { awsRequestId: 'test-123' } as any;

    const response = await handler(event, context);
    expect(response.statusCode).toBe(400);
    expect(response.body).toContain('Missing required fields');
  });

  it('should return 400 when exerciseType is missing', async () => {
    const event = {
      requestContext: { http: { method: 'POST' } },
      rawPath: '/charging/exercise',
      body: JSON.stringify({ vehicleId: 'V12345' }),
    };
    const context = { awsRequestId: 'test-123' } as any;

    const response = await handler(event, context);
    expect(response.statusCode).toBe(400);
    expect(response.body).toContain('Missing required fields');
  });

  it('should return 202 when valid payload is provided', async () => {
    const event = {
      requestContext: { http: { method: 'POST' } },
      rawPath: '/charging/exercise',
      body: JSON.stringify({ vehicleId: 'V12345', exerciseType: 'diagnostic' }),
    };
    const context = { awsRequestId: 'test-123' } as any;

    const response = await handler(event, context);
    expect(response.statusCode).toBe(202);
    const body = JSON.parse(response.body);
    expect(body).toHaveProperty('received', true);
    expect(body).toHaveProperty('vehicleId', 'V12345');
    expect(mockRecordExerciseInRDS).toHaveBeenCalledWith('V12345', 'diagnostic', undefined);
  });

  it('should return 400 when JSON is invalid', async () => {
    const event = {
      requestContext: { http: { method: 'POST' } },
      rawPath: '/charging/exercise',
      body: 'invalid json {',
    };
    const context = { awsRequestId: 'test-123' } as any;

    const response = await handler(event, context);
    expect(response.statusCode).toBe(400);
    expect(response.body).toContain('Invalid JSON');
  });
});

describe('Handler - routing', () => {
  it('should return 404 for unknown routes', async () => {
    const event = {
      requestContext: { http: { method: 'GET' } },
      rawPath: '/unknown/path',
    };
    const context = { awsRequestId: 'test-123' } as any;

    const response = await handler(event, context);
    expect(response.statusCode).toBe(404);
  });
});
