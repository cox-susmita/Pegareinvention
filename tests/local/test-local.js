const BASE = process.env.BASE_URL || 'http://localhost:3000';
const API_KEY = process.env.API_KEY || 'test-api-key';

async function run() {
  console.log('Posting telemetry...');
  const payload = {
    vehicleId: 'VTEST1',
    chargingState: 'Charging',
    socPercent: 55,
    exerciseData: { distanceMeters: 1000, durationSeconds: 300, lastExerciseAt: new Date().toISOString() }
  };

  let res = await fetch(`${BASE}/charging-status`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-api-key': API_KEY },
    body: JSON.stringify(payload)
  });
  console.log('POST status', res.status);
  console.log('POST body', await res.text());

  console.log('GETting telemetry...');
  res = await fetch(`${BASE}/charging-status?vehicleId=VTEST1`, { headers: { 'x-api-key': API_KEY } });
  console.log('GET status', res.status);
  console.log('GET body', await res.text());
}

run().catch(err => { console.error(err); process.exit(1); });
