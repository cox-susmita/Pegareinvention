const express = require('express');
const bodyParser = require('body-parser');

const app = express();
app.use(bodyParser.json());

const PORT = process.env.PORT || 3000;
const API_KEY = process.env.API_KEY || 'test-api-key';

// Simple in-memory store
const store = new Map();

function nowIso() { return new Date().toISOString(); }

app.get('/charging-status', (req, res) => {
  const vehicleId = req.query.vehicleId;
  const fleet = req.query.fleet === 'true' || req.query.fleet === '1';

  if (!fleet && !vehicleId) {
    return res.status(400).json({ errorCode: 'invalid_request', message: 'vehicleId required' });
  }

  if (fleet) {
    const items = Array.from(store.values()).map(v => ({ vehicleId: v.vehicleId, chargingState: v.chargingState, socPercent: v.socPercent, lastUpdated: v.lastUpdated }));
    return res.json(items);
  }

  const v = store.get(vehicleId);
  if (!v) return res.status(404).json({ errorCode: 'not_found', message: 'vehicle not found' });
  return res.json(v);
});

app.post('/charging-status', (req, res) => {
  const apiKey = req.headers['x-api-key'] || req.headers['ciptoken'];
  if (!apiKey || apiKey !== API_KEY) {
    return res.status(401).json({ errorCode: 'unauthorized', message: 'invalid api key' });
  }

  const payload = req.body || {};
  const required = ['vehicleId', 'chargingState', 'socPercent'];
  for (const f of required) {
    if (payload[f] === undefined || payload[f] === null) {
      return res.status(400).json({ errorCode: 'validation_error', message: `${f} is required` });
    }
  }

  const entry = {
    vehicleId: payload.vehicleId,
    vin_num: payload.vin_num || null,
    chargingState: payload.chargingState,
    socPercent: payload.socPercent,
    exerciseData: payload.exerciseData || null,
    lastUpdated: payload.timestamp || nowIso()
  };
  store.set(payload.vehicleId, entry);
  return res.json({ vehicleId: payload.vehicleId, status: 'ok', lastUpdated: entry.lastUpdated });
});

app.listen(PORT, () => {
  console.log(`Local server listening on http://localhost:${PORT} (API_KEY=${API_KEY})`);
});
