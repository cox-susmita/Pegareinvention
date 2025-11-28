/**
 * Minimal DB helper. In production this should use a connection pool and RDS Proxy.
 * This implementation falls back to an in-memory store if DB config is not provided.
 */

import { Client } from 'pg';

type Vehicle = {
  vehicleId: string;
  vin_num?: string;
  ev_charge_status?: string;
  soc_percent?: number;
  last_updated?: string;
  distance_meters?: number;
  duration_seconds?: number;
  last_exercise_at?: string;
};

const inMemory = new Map<string, Vehicle>();

async function connectClient(): Promise<Client | null> {
  const host = process.env.DB_HOST;
  if (!host) return null;
  const client = new Client({
    host,
    port: parseInt(process.env.DB_PORT || '5432', 10),
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME
  });
  await client.connect();
  return client;
}

export async function getVehicleStatus(vehicleId?: string): Promise<any> {
  const client = await connectClient();
  if (!client) {
    if (!vehicleId) return Array.from(inMemory.values());
    return inMemory.get(vehicleId) || null;
  }

  try {
    if (vehicleId) {
      const res = await client.query('SELECT * FROM fact_vehicle_telemetry WHERE vehicle_id = $1 ORDER BY last_updated DESC LIMIT 1', [vehicleId]);
      if (res.rowCount === 0) return null;
      return res.rows[0];
    } else {
      const res = await client.query('SELECT vehicle_id, ev_charge_status, soc_percent, last_updated FROM fact_vehicle_telemetry ORDER BY last_updated DESC LIMIT 100');
      return res.rows;
    }
  } finally {
    await client.end();
  }
}

export async function upsertVehicleTelemetry(payload: any): Promise<{ vehicleId: string; lastUpdated: string }> {
  const client = await connectClient();
  const now = new Date().toISOString();

  if (!client) {
    const v: Vehicle = {
      vehicleId: payload.vehicleId,
      vin_num: payload.vin_num,
      ev_charge_status: payload.chargingState || payload.ev_charge_status,
      soc_percent: payload.socPercent,
      last_updated: payload.timestamp || now,
      distance_meters: payload.exerciseData?.distanceMeters,
      duration_seconds: payload.exerciseData?.durationSeconds,
      last_exercise_at: payload.exerciseData?.lastExerciseAt
    };
    inMemory.set(payload.vehicleId, v);
    return { vehicleId: payload.vehicleId, lastUpdated: v.last_updated! };
  }

  try {
    // Insert as a new telemetry row (simple append). In real design you might upsert a summary table.
    const lastUpdated = payload.timestamp || now;
    await client.query(
      `INSERT INTO fact_vehicle_telemetry (vehicle_id, ev_charge_status, soc_percent, distance_meters, duration_seconds, last_exercise_at, last_updated)
       VALUES ($1,$2,$3,$4,$5,$6,$7)`,
      [payload.vehicleId, payload.chargingState, payload.socPercent, payload.exerciseData?.distanceMeters || null, payload.exerciseData?.durationSeconds || null, payload.exerciseData?.lastExerciseAt || null, lastUpdated]
    );
    return { vehicleId: payload.vehicleId, lastUpdated };
  } finally {
    await client.end();
  }
}
