-- V1__create_telemetry_tables.sql
-- Create star schema tables for vehicle telemetry fact and dimensions

-- Dimension: Vehicle information
CREATE TABLE IF NOT EXISTS dim_vehicle (
  vehicle_id VARCHAR(50) PRIMARY KEY,
  vin_num VARCHAR(17),
  vehicle_type VARCHAR(50),
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Fact: Vehicle telemetry (charging status and exercise data)
CREATE TABLE IF NOT EXISTS fact_vehicle_telemetry (
  id BIGSERIAL PRIMARY KEY,
  vehicle_id VARCHAR(50) NOT NULL REFERENCES dim_vehicle(vehicle_id),
  ev_charge_status VARCHAR(20) NOT NULL, -- Charging, Idle, Complete, Error
  soc_percent NUMERIC(5, 2) NOT NULL CHECK (soc_percent >= 0 AND soc_percent <= 100),
  distance_meters BIGINT,
  duration_seconds BIGINT,
  last_exercise_at TIMESTAMP,
  last_updated TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_vehicle FOREIGN KEY (vehicle_id) REFERENCES dim_vehicle(vehicle_id)
);

-- Index for fast lookup by vehicle_id (single vehicle queries)
CREATE INDEX IF NOT EXISTS idx_fact_vehicle_id ON fact_vehicle_telemetry(vehicle_id);

-- Index for time-based queries (latest updates, retention policies)
CREATE INDEX IF NOT EXISTS idx_fact_last_updated ON fact_vehicle_telemetry(last_updated DESC);

-- Composite index for efficient fleet queries with pagination
CREATE INDEX IF NOT EXISTS idx_fact_vehicle_updated ON fact_vehicle_telemetry(vehicle_id, last_updated DESC);

-- Summary view: Latest telemetry per vehicle (for efficient single-vehicle lookups)
CREATE OR REPLACE VIEW v_latest_vehicle_telemetry AS
SELECT DISTINCT ON (vehicle_id)
  vehicle_id,
  ev_charge_status,
  soc_percent,
  distance_meters,
  duration_seconds,
  last_exercise_at,
  last_updated
FROM fact_vehicle_telemetry
ORDER BY vehicle_id, last_updated DESC;
