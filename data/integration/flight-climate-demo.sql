CREATE TABLE IF NOT EXISTS demo_flight_emission_history (
  market_id TEXT NOT NULL,
  origin_id TEXT NOT NULL,
  destination_id TEXT NOT NULL,
  cabin TEXT NOT NULL,
  reference_year INTEGER NOT NULL,
  sample_no INTEGER NOT NULL,
  emissions_kg INTEGER NOT NULL CHECK (emissions_kg >= 0),
  operating_days INTEGER NOT NULL CHECK (operating_days > 0),
  is_simulated INTEGER NOT NULL CHECK (is_simulated = 1),
  PRIMARY KEY (market_id,sample_no)
);
CREATE TABLE IF NOT EXISTS demo_flight_leg_climate (
  profile TEXT NOT NULL,
  leg_id TEXT NOT NULL,
  estimated_emissions_kg INTEGER NOT NULL CHECK (estimated_emissions_kg >= 0),
  market_id TEXT NOT NULL,
  reference_year INTEGER NOT NULL,
  reference_samples INTEGER NOT NULL,
  typical_emissions_kg INTEGER,
  contrail_warming_potential TEXT NOT NULL CHECK (contrail_warming_potential IN ('low','medium','high')),
  is_simulated INTEGER NOT NULL CHECK (is_simulated = 1),
  PRIMARY KEY (profile,leg_id),
  FOREIGN KEY (profile,leg_id) REFERENCES v1_legs(profile,id)
);
