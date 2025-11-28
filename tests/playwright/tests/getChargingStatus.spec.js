const { test, expect } = require('@playwright/test');

const BASE_URL = process.env.BASE_URL || 'http://localhost:3000';
const API_KEY = process.env.API_KEY || 'test-api-key';

test.describe('GET /charging-status (Contract Tests)', () => {
  /**
   * Test: GET existing vehicle returns 200 with valid schema
   * Maps to spec: User Story 1 - Query vehicle charging status
   */
  test('should return 200 with valid vehicle status for existing vehicleId', async ({ request }) => {
    // First, POST a test vehicle
    const postPayload = {
      vehicleId: 'VTEST-GET-001',
      chargingState: 'Charging',
      socPercent: 75,
      exerciseData: {
        distanceMeters: 5000,
        durationSeconds: 1800,
        lastExerciseAt: '2025-11-28T09:00:00Z'
      }
    };

    const postRes = await request.post(`${BASE_URL}/charging-status`, {
      headers: { 'x-api-key': API_KEY },
      data: postPayload
    });
    expect(postRes.status()).toBe(200);

    // GET the vehicle and verify response shape
    const getRes = await request.get(
      `${BASE_URL}/charging-status?vehicleId=VTEST-GET-001`,
      { headers: { 'x-api-key': API_KEY } }
    );

    expect(getRes.status()).toBe(200);
    const body = await getRes.json();

    // Validate response schema per spec
    expect(body).toHaveProperty('vehicleId', 'VTEST-GET-001');
    expect(body).toHaveProperty('chargingState');
    expect(['Charging', 'Idle', 'Complete', 'Error']).toContain(body.chargingState);
    expect(typeof body.socPercent).toBe('number');
    expect(body.socPercent).toBeGreaterThanOrEqual(0);
    expect(body.socPercent).toBeLessThanOrEqual(100);
    expect(body).toHaveProperty('lastUpdated');
    expect(body).toHaveProperty('stale');
    expect(typeof body.stale).toBe('boolean');

    // Verify optional exerciseData if present
    if (body.exerciseData) {
      expect(body.exerciseData).toHaveProperty('distanceMeters');
      expect(body.exerciseData).toHaveProperty('durationSeconds');
      expect(body.exerciseData).toHaveProperty('lastExerciseAt');
    }
  });

  /**
   * Test: GET non-existent vehicle returns 404
   * Maps to spec: Acceptance Scenario 2 - non-existent vehicleId
   */
  test('should return 404 for non-existent vehicleId', async ({ request }) => {
    const res = await request.get(
      `${BASE_URL}/charging-status?vehicleId=VTEST-NONEXISTENT-${Date.now()}`,
      { headers: { 'x-api-key': API_KEY } }
    );

    expect(res.status()).toBe(404);
    const body = await res.json();
    expect(body).toHaveProperty('errorCode', 'NOT_FOUND');
    expect(body).toHaveProperty('message');
  });

  /**
   * Test: GET without vehicleId or fleet parameter returns 400
   */
  test('should return 400 when neither vehicleId nor fleet provided', async ({ request }) => {
    const res = await request.get(`${BASE_URL}/charging-status`, {
      headers: { 'x-api-key': API_KEY }
    });

    expect(res.status()).toBe(400);
    const body = await res.json();
    expect(body).toHaveProperty('errorCode', 'VALIDATION_ERROR');
    expect(body).toHaveProperty('details');
    expect(body.details).toHaveProperty('errors');
  });

  /**
   * Test: GET with both vehicleId and fleet returns 400
   */
  test('should return 400 when both vehicleId and fleet provided', async ({ request }) => {
    const res = await request.get(
      `${BASE_URL}/charging-status?vehicleId=V123&fleet=true`,
      { headers: { 'x-api-key': API_KEY } }
    );

    expect(res.status()).toBe(400);
    const body = await res.json();
    expect(body.errorCode).toBe('VALIDATION_ERROR');
  });

  /**
   * Test: GET fleet=true returns 200 with array of vehicles
   * Maps to spec: User Story 3 - Bulk retrieval for dashboard
   */
  test('should return 200 with fleet array for fleet=true', async ({ request }) => {
    const res = await request.get(`${BASE_URL}/charging-status?fleet=true`, {
      headers: { 'x-api-key': API_KEY }
    });

    expect(res.status()).toBe(200);
    const body = await res.json();

    // Validate response structure
    expect(body).toHaveProperty('vehicles');
    expect(Array.isArray(body.vehicles)).toBeTruthy();
    expect(body).toHaveProperty('pageSize');
    expect(typeof body.pageSize).toBe('number');

    // Each vehicle in fleet should have expected fields
    for (const vehicle of body.vehicles) {
      expect(vehicle).toHaveProperty('vehicleId');
      expect(vehicle).toHaveProperty('chargingState');
      expect(vehicle).toHaveProperty('socPercent');
      expect(vehicle).toHaveProperty('lastUpdated');
    }
  });

  /**
   * Test: GET fleet with custom pageSize
   */
  test('should accept custom pageSize parameter', async ({ request }) => {
    const res = await request.get(
      `${BASE_URL}/charging-status?fleet=true&pageSize=25`,
      { headers: { 'x-api-key': API_KEY } }
    );

    expect(res.status()).toBe(200);
    const body = await res.json();
    expect(body.pageSize).toBe(25);
  });

  /**
   * Test: GET fleet with invalid pageSize returns 400
   */
  test('should return 400 for invalid pageSize', async ({ request }) => {
    const res = await request.get(
      `${BASE_URL}/charging-status?fleet=true&pageSize=invalid`,
      { headers: { 'x-api-key': API_KEY } }
    );

    expect(res.status()).toBe(400);
    const body = await res.json();
    expect(body.errorCode).toBe('VALIDATION_ERROR');
  });

  /**
   * Test: GET returns proper Content-Type header
   */
  test('should return application/json Content-Type', async ({ request }) => {
    const res = await request.get(`${BASE_URL}/charging-status?fleet=true`, {
      headers: { 'x-api-key': API_KEY }
    });

    expect(res.headers()['content-type']).toContain('application/json');
  });

  /**
   * Test: GET single vehicle with all chargingState values
   */
  test('should handle all valid chargingState enum values', async ({ request }) => {
    const states = ['Charging', 'Idle', 'Complete', 'Error'];

    for (const state of states) {
      const postPayload = {
        vehicleId: `VTEST-STATE-${state}`,
        chargingState: state,
        socPercent: 50
      };

      const postRes = await request.post(`${BASE_URL}/charging-status`, {
        headers: { 'x-api-key': API_KEY },
        data: postPayload
      });
      expect(postRes.status()).toBe(200);

      const getRes = await request.get(
        `${BASE_URL}/charging-status?vehicleId=VTEST-STATE-${state}`,
        { headers: { 'x-api-key': API_KEY } }
      );

      expect(getRes.status()).toBe(200);
      const body = await getRes.json();
      expect(body.chargingState).toBe(state);
    }
  });
});

