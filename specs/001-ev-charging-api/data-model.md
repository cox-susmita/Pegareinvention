# Phase 1 — Data Model

## Entities

- VehicleStatus (fact)
  - vehicle_id: varchar(64) PK
  - vin_num: varchar(64) (vehicle VIN)
  - ev_charge_status: varchar(32)
  - soc_percent: integer
  - last_updated: timestamptz
  - stale: boolean

- ExerciseData (dimension / nested summary)
  - vehicle_id: varchar(64) FK -> VehicleStatus.vehicle_id
  - distance_meters: bigint
  - duration_seconds: bigint
  - last_exercise_at: timestamptz

## Star Schema (high level)

- Fact table: `fact_vehicle_telemetry`
  - Primary numeric keys and time-based columns. Contains event-level or aggregated telemetry per load.

- Dimension tables:
  - `dim_vehicle` (vehicle static attributes: vin_num, make/model if available)
  - `dim_time` (date partitions)

## Example SQL for Aurora PostgreSQL

```sql
CREATE TABLE dim_vehicle (
  vehicle_id VARCHAR(64) PRIMARY KEY,
  vin_num VARCHAR(64) UNIQUE
);

CREATE TABLE fact_vehicle_telemetry (
  telemetry_id BIGSERIAL PRIMARY KEY,
  vehicle_id VARCHAR(64) REFERENCES dim_vehicle(vehicle_id),
  ev_charge_status VARCHAR(32),
  soc_percent INTEGER,
  distance_meters BIGINT,
  duration_seconds BIGINT,
  last_exercise_at TIMESTAMPTZ,
  last_updated TIMESTAMPTZ DEFAULT now()
);

-- Alias table per user request
CREATE TABLE "MyIVehicle_WorkOrder" (
  Vin_num VARCHAR(64) PRIMARY KEY,
  EV_charge_status VARCHAR(64)
);

-- Indexes for fast lookup
CREATE INDEX idx_fact_vehicle_telemetry_vehicle_id ON fact_vehicle_telemetry(vehicle_id);
CREATE INDEX idx_fact_vehicle_telemetry_last_updated ON fact_vehicle_telemetry(last_updated);
```

## Notes

- Use RDS Proxy to manage DB connections from Lambdas in VPC.
- Partition or TTL older telemetry rows according to retention policy (default 90 days).
