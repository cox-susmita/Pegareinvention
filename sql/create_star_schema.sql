-- Star schema for EV charging reporting
-- Dimension tables and a fact table <MyIVehicle_WorkOrder>

CREATE TABLE dim_vehicle (
  vehicle_key BIGSERIAL PRIMARY KEY,
  vin_num VARCHAR(64) UNIQUE NOT NULL,
  make VARCHAR(64),
  model VARCHAR(64),
  year INT
);

CREATE TABLE dim_time (
  time_key BIGSERIAL PRIMARY KEY,
  ts TIMESTAMP NOT NULL,
  day INT,
  month INT,
  year INT,
  hour INT
);

CREATE TABLE dim_location (
  location_key BIGSERIAL PRIMARY KEY,
  facility VARCHAR(128),
  zone VARCHAR(64)
);

CREATE TABLE MyIVehicle_WorkOrder (
  workorder_key BIGSERIAL PRIMARY KEY,
  vehicle_key BIGINT REFERENCES dim_vehicle(vehicle_key),
  time_key BIGINT REFERENCES dim_time(time_key),
  location_key BIGINT REFERENCES dim_location(location_key),
  vin_num VARCHAR(64) NOT NULL,
  ev_charge_status VARCHAR(64),
  battery_level INT,
  estimated_time_to_full_minutes INT,
  notes TEXT
);

-- Indexes for common queries
CREATE INDEX idx_workorder_vin ON MyIVehicle_WorkOrder(vin_num);
CREATE INDEX idx_workorder_time ON MyIVehicle_WorkOrder(time_key);

-- Example insert (replace with real ETL)
-- INSERT INTO dim_vehicle (vin_num, make, model, year) VALUES ('V12345','Make','Model',2024);
-- INSERT INTO dim_time (ts, day, month, year, hour) VALUES (now(), extract(day from now()), extract(month from now()), extract(year from now()), extract(hour from now()));
-- INSERT INTO MyIVehicle_WorkOrder (vehicle_key, time_key, location_key, vin_num, ev_charge_status, battery_level) VALUES (1,1,1,'V12345','charging',82);
