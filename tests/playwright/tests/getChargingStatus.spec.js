const { test, expect, request } = require('@playwright/test');

const BASE_URL = process.env.BASE_URL || 'http://localhost:3000';
const API_KEY = process.env.API_KEY || '';

test.describe('Charging API', () => {
  test('GET /charging/status returns 200 and expected shape', async () => {
    const apiContext = await request.newContext({
      baseURL: BASE_URL,
      extraHTTPHeaders: { 'x-api-key': API_KEY ? `${API_KEY}` : '' }
    });

    const res = await apiContext.get('/charging-status?vehicleId=V12345');
    expect(res.ok()).toBeTruthy();
    const body = await res.json();
    expect(body).toHaveProperty('vehicleId');
    expect(body).toHaveProperty('chargingState');
    expect(typeof body.socPercent).toBe('number');
  });

  test('POST /charging/exercise validates required fields', async () => {
    const apiContext = await request.newContext({
      baseURL: BASE_URL,
      extraHTTPHeaders: { 'x-api-key': API_KEY ? `${API_KEY}` : '', 'Content-Type': 'application/json' }
    });

    const badRes = await apiContext.post('/charging-status', { data: {} });
    expect(badRes.status()).toBe(400);

    const goodPayload = { vehicleId: 'V12345', chargingState: 'Charging', socPercent: 80 };
    const goodRes = await apiContext.post('/charging-status', { data: goodPayload });
    expect(goodRes.status()).toBeGreaterThanOrEqual(200);
    expect(goodRes.status()).toBeLessThan(300);
    const goodBody = await goodRes.json();
    expect(goodBody).toHaveProperty('vehicleId', 'V12345');
  });
});
