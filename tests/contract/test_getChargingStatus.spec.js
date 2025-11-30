const { test, expect, request } = require('@playwright/test');

const BASE_URL = process.env.BASE_URL || 'http://localhost:3000';
const CIPTOKEN = process.env.CIPTOKEN || 'test-token';

test.describe('Charging API Contract Tests', () => {
  test('GET /charging/status returns correct response shape', async () => {
    const apiContext = await request.newContext({
      baseURL: BASE_URL,
      extraHTTPHeaders: { 'CIPtoken': CIPTOKEN },
    });

    const res = await apiContext.get('/charging/status?vehicleId=V12345');
    expect(res.ok()).toBeTruthy();

    const body = await res.json();
    expect(body).toMatchObject({
      vehicleId: expect.any(String),
      status: expect.stringMatching(/charging|idle|error|complete/),
      plugged: expect.any(Boolean),
      batteryLevel: expect.any(Number),
      estimatedTimeToFullMinutes: expect.any(Number),
      lastUpdated: expect.any(String),
    });
  });

  test('POST /charging/exercise accepts valid payload', async () => {
    const apiContext = await request.newContext({
      baseURL: BASE_URL,
      extraHTTPHeaders: {
        'CIPtoken': CIPTOKEN,
        'Content-Type': 'application/json',
      },
    });

    const res = await apiContext.post('/charging/exercise', {
      data: {
        vehicleId: 'V12345',
        exerciseType: 'diagnostic',
        params: { level: 'full' },
      },
    });

    expect(res.status()).toBe(202);
    const body = await res.json();
    expect(body).toMatchObject({
      received: expect.any(Boolean),
      vehicleId: expect.any(String),
      exerciseType: expect.any(String),
    });
  });

  test('POST /charging/exercise returns 400 for missing vehicleId', async () => {
    const apiContext = await request.newContext({
      baseURL: BASE_URL,
      extraHTTPHeaders: {
        'CIPtoken': CIPTOKEN,
        'Content-Type': 'application/json',
      },
    });

    const res = await apiContext.post('/charging/exercise', {
      data: { exerciseType: 'diagnostic' },
    });

    expect(res.status()).toBe(400);
  });

  test('GET /charging/status returns 400 for missing vehicleId', async () => {
    const apiContext = await request.newContext({
      baseURL: BASE_URL,
      extraHTTPHeaders: { 'CIPtoken': CIPTOKEN },
    });

    const res = await apiContext.get('/charging/status');
    expect(res.status()).toBe(400);
  });
});
