const { test, expect } = require('@playwright/test');

const BASE_URL = process.env.BASE_URL || 'http://localhost:3000';
const API_KEY = process.env.API_KEY || 'test-api-key';

test.describe('POST /charging-status (Contract Tests)', () => {
  /**
   * Test: POST with valid payload returns 200 and subsequent GET reflects data
   * Maps to spec: User Story 2 - Update vehicle charging data
   */
  test('should return 200 and persist valid telemetry (POST then GET flow)', async ({
    request
  }) => {
    const vehicleId = `VTEST-POST-${Date.now()}`;
    const postPayload = {
      vehicleId,
      chargingState: 'Charging',
      socPercent: 85,
      exerciseData: {
        distanceMeters: 10000,
        durationSeconds: 3600,
        lastExerciseAt: '2025-11-28T08:00:00Z'
      }
    };

    // POST the telemetry
    const postRes = await request.post(`${BASE_URL}/charging-status`, {
      headers: { 'x-api-key': API_KEY },
      data: postPayload
    });

    expect(postRes.status()).toBe(200);
    const postBody = await postRes.json();
    expect(postBody).toHaveProperty('vehicleId', vehicleId);
    expect(postBody).toHaveProperty('status', 'ok');
    expect(postBody).toHaveProperty('lastUpdated');

    // GET the vehicle and verify data was persisted
    const getRes = await request.get(`${BASE_URL}/charging-status?vehicleId=${vehicleId}`, {
      headers: { 'x-api-key': API_KEY }
    });

    expect(getRes.status()).toBe(200);
    const getBody = await getRes.json();
    expect(getBody.vehicleId).toBe(vehicleId);
    expect(getBody.chargingState).toBe('Charging');
    expect(getBody.socPercent).toBe(85);
    expect(getBody.exerciseData).toBeDefined();
    expect(getBody.exerciseData.distanceMeters).toBe(10000);
  });

  /**
   * Test: POST with missing required fields returns 400
   * Maps to spec: Acceptance Scenario 2 - malformed payload
   */
  test('should return 400 for missing required fields', async ({ request }) => {
    const badPayloads = [
      { chargingState: 'Charging', socPercent: 50 }, // missing vehicleId
      { vehicleId: 'V123', socPercent: 50 }, // missing chargingState
      { vehicleId: 'V123', chargingState: 'Charging' } // missing socPercent
    ];

    for (const payload of badPayloads) {
      const res = await request.post(`${BASE_URL}/charging-status`, {
        headers: { 'x-api-key': API_KEY },
        data: payload
      });

      expect(res.status()).toBe(400);
      const body = await res.json();
      expect(body.errorCode).toBe('VALIDATION_ERROR');
      expect(body.details).toHaveProperty('errors');
    }
  });

  /**
   * Test: POST with invalid chargingState returns 400
   */
  test('should return 400 for invalid chargingState', async ({ request }) => {
    const payload = {
      vehicleId: 'V123',
      chargingState: 'InvalidState',
      socPercent: 50
    };

    const res = await request.post(`${BASE_URL}/charging-status`, {
      headers: { 'x-api-key': API_KEY },
      data: payload
    });

    expect(res.status()).toBe(400);
    const body = await res.json();
    expect(body.errorCode).toBe('VALIDATION_ERROR');
    expect(body.details.errors.some((e) => e.includes('chargingState'))).toBeTruthy();
  });

  /**
   * Test: POST with socPercent out of range returns 400
   */
  test('should return 400 for socPercent out of range', async ({ request }) => {
    const invalidPayloads = [
      { vehicleId: 'V123', chargingState: 'Charging', socPercent: -10 },
      { vehicleId: 'V123', chargingState: 'Charging', socPercent: 150 }
    ];

    for (const payload of invalidPayloads) {
      const res = await request.post(`${BASE_URL}/charging-status`, {
        headers: { 'x-api-key': API_KEY },
        data: payload
      });

      expect(res.status()).toBe(400);
      const body = await res.json();
      expect(body.errorCode).toBe('VALIDATION_ERROR');
    }
  });

  /**
   * Test: POST with malformed JSON returns 400
   */
  test('should return 400 for malformed JSON', async ({ request }) => {
    const res = await request.post(`${BASE_URL}/charging-status`, {
      headers: { 'x-api-key': API_KEY },
      data: '{ invalid json }'
    });

    expect(res.status()).toBe(400);
    const body = await res.json();
    expect(body.errorCode).toBe('VALIDATION_ERROR');
  });

  /**
   * Test: POST with empty body returns 400
   */
  test('should return 400 for empty body', async ({ request }) => {
    const res = await request.post(`${BASE_URL}/charging-status`, {
      headers: { 'x-api-key': API_KEY },
      data: ''
    });

    expect(res.status()).toBe(400);
    const body = await res.json();
    expect(body.errorCode).toBe('VALIDATION_ERROR');
  });

  /**
   * Test: POST with minimal required fields
   */
  test('should accept minimal required fields', async ({ request }) => {
    const vehicleId = `VTEST-MIN-${Date.now()}`;
    const payload = {
      vehicleId,
      chargingState: 'Idle',
      socPercent: 50
    };

    const res = await request.post(`${BASE_URL}/charging-status`, {
      headers: { 'x-api-key': API_KEY },
      data: payload
    });

    expect(res.status()).toBe(200);
    const body = await res.json();
    expect(body.vehicleId).toBe(vehicleId);
    expect(body.status).toBe('ok');
  });

  /**
   * Test: POST with optional exerciseData
   */
  test('should handle optional exerciseData fields', async ({ request }) => {
    const vehicleId = `VTEST-EXERCISE-${Date.now()}`;
    const payload = {
      vehicleId,
      chargingState: 'Complete',
      socPercent: 100,
      exerciseData: {
        distanceMeters: 25000,
        durationSeconds: 7200,
        lastExerciseAt: '2025-11-28T06:00:00Z'
      }
    };

    const res = await request.post(`${BASE_URL}/charging-status`, {
      headers: { 'x-api-key': API_KEY },
      data: payload
    });

    expect(res.status()).toBe(200);

    // Verify persisted data
    const getRes = await request.get(`${BASE_URL}/charging-status?vehicleId=${vehicleId}`, {
      headers: { 'x-api-key': API_KEY }
    });

    expect(getRes.status()).toBe(200);
    const getBody = await getRes.json();
    expect(getBody.exerciseData.distanceMeters).toBe(25000);
    expect(getBody.exerciseData.durationSeconds).toBe(7200);
  });

  /**
   * Test: POST with optional timestamp parameter
   */
  test('should accept optional timestamp parameter', async ({ request }) => {
    const vehicleId = `VTEST-TS-${Date.now()}`;
    const customTimestamp = '2025-11-28T10:00:00Z';
    const payload = {
      vehicleId,
      chargingState: 'Charging',
      socPercent: 60,
      timestamp: customTimestamp
    };

    const res = await request.post(`${BASE_URL}/charging-status`, {
      headers: { 'x-api-key': API_KEY },
      data: payload
    });

    expect(res.status()).toBe(200);
    const body = await res.json();
    expect(body.lastUpdated).toBeDefined();
  });

  /**
   * Test: POST with all valid chargingState values
   */
  test('should accept all valid chargingState enum values', async ({ request }) => {
    const states = ['Charging', 'Idle', 'Complete', 'Error'];

    for (const state of states) {
      const payload = {
        vehicleId: `VTEST-STATE-${state}-${Date.now()}`,
        chargingState: state,
        socPercent: 50
      };

      const res = await request.post(`${BASE_URL}/charging-status`, {
        headers: { 'x-api-key': API_KEY },
        data: payload
      });

      expect(res.status()).toBe(200);
      const body = await res.json();
      expect(body.status).toBe('ok');
    }
  });

  /**
   * Test: POST returns proper Content-Type header
   */
  test('should return application/json Content-Type', async ({ request }) => {
    const payload = {
      vehicleId: `VTEST-HEADER-${Date.now()}`,
      chargingState: 'Charging',
      socPercent: 75
    };

    const res = await request.post(`${BASE_URL}/charging-status`, {
      headers: { 'x-api-key': API_KEY },
      data: payload
    });

    expect(res.headers()['content-type']).toContain('application/json');
  });
});
