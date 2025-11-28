-- V2__add_fleet_indexes.sql
-- Add additional indexes to support efficient fleet queries with pagination

-- Index for fleet bulk queries (ordered by vehicle_id for pagination)
CREATE INDEX IF NOT EXISTS idx_fact_vehicle_id_asc ON fact_vehicle_telemetry(vehicle_id ASC);

-- Index for filtering by charge status (for dashboard filters)
CREATE INDEX IF NOT EXISTS idx_fact_charge_status ON fact_vehicle_telemetry(ev_charge_status, last_updated DESC);

-- Partial index for active charging vehicles (common query pattern)
CREATE INDEX IF NOT EXISTS idx_fact_charging ON fact_vehicle_telemetry(vehicle_id, last_updated DESC)
WHERE ev_charge_status = 'Charging';

-- Index supporting retention/cleanup queries (find old records)
CREATE INDEX IF NOT EXISTS idx_fact_retention ON fact_vehicle_telemetry(created_at ASC)
WHERE created_at < CURRENT_TIMESTAMP - INTERVAL '90 days';
