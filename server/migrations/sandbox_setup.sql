CREATE DATABASE IF NOT EXISTS resqsync_sandbox
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE resqsync_sandbox;

CREATE TABLE IF NOT EXISTS users (
  id VARCHAR(64) NOT NULL,
  name VARCHAR(120) NOT NULL,
  email VARCHAR(254) NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  role VARCHAR(32) NOT NULL DEFAULT 'Desk Staff',
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  UNIQUE KEY uq_users_email (email)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS desks (
  id VARCHAR(64) NOT NULL,
  name VARCHAR(80) NOT NULL,
  barangay VARCHAR(120) NOT NULL DEFAULT '',
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS barangays (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  name VARCHAR(120) NOT NULL,
  active BOOLEAN NOT NULL DEFAULT TRUE,
  PRIMARY KEY (id),
  UNIQUE KEY uq_barangays_name (name)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS households (
  id VARCHAR(64) NOT NULL,
  members SMALLINT UNSIGNED NOT NULL DEFAULT 1,
  member_names JSON NOT NULL,
  barangay VARCHAR(120) NOT NULL DEFAULT '',
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS people (
  id VARCHAR(64) NOT NULL,
  person_id VARCHAR(32) NULL,
  household_id VARCHAR(64) NOT NULL,
  name VARCHAR(160) NOT NULL,
  purok VARCHAR(120) NOT NULL DEFAULT '',
  barangay VARCHAR(120) NOT NULL DEFAULT '',
  birth VARCHAR(32) NOT NULL DEFAULT '',
  civil_status VARCHAR(50) NOT NULL DEFAULT '',
  contact VARCHAR(50) NOT NULL DEFAULT '',
  philsys_no VARCHAR(80) NOT NULL DEFAULT '',
  household_type VARCHAR(80) NOT NULL DEFAULT '',
  family_count SMALLINT UNSIGNED NOT NULL DEFAULT 1,
  family_members JSON NOT NULL,
  status VARCHAR(32) NOT NULL DEFAULT 'Enrolled',
  consent BOOLEAN NOT NULL DEFAULT FALSE,
  registration_source VARCHAR(20) NOT NULL DEFAULT 'manual',
  portrait_data MEDIUMTEXT NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  UNIQUE KEY uq_people_person_id (person_id),
  KEY ix_people_household (household_id),
  KEY ix_people_name (name)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS batches (
  id VARCHAR(64) NOT NULL,
  code VARCHAR(80) NOT NULL,
  item VARCHAR(160) NOT NULL,
  quantity INT UNSIGNED NOT NULL,
  remaining INT UNSIGNED NOT NULL,
  wave VARCHAR(40) NOT NULL DEFAULT '',
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  UNIQUE KEY uq_batches_code (code),
  KEY ix_batches_remaining (remaining)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS claims (
  id VARCHAR(64) NOT NULL,
  person_id VARCHAR(64) NOT NULL,
  household_id VARCHAR(64) NOT NULL,
  batch_id VARCHAR(64) NOT NULL,
  score DECIMAL(4,3) NOT NULL,
  status VARCHAR(16) NOT NULL,
  approved_household_batch VARCHAR(140) NULL,
  photo_data MEDIUMTEXT NULL,
  staff_id VARCHAR(64) NULL,
  staff_name VARCHAR(120) NOT NULL DEFAULT '',
  occurred_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  UNIQUE KEY uq_claims_approved_household_batch (approved_household_batch),
  KEY ix_claims_person (person_id),
  KEY ix_claims_batch_status (batch_id, status)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS mesh_sync_log (
  id VARCHAR(64) NOT NULL,
  message VARCHAR(255) NOT NULL,
  device_name VARCHAR(120) NOT NULL DEFAULT '',
  occurred_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  KEY ix_mesh_sync_occurred_at (occurred_at)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS lgu_deliveries (
  id VARCHAR(64) NOT NULL,
  code VARCHAR(100) NOT NULL,
  lgu VARCHAR(160) NOT NULL,
  items VARCHAR(255) NOT NULL DEFAULT '',
  quantity INT UNSIGNED NOT NULL DEFAULT 0,
  stage TINYINT UNSIGNED NOT NULL DEFAULT 0,
  delivered BOOLEAN NOT NULL DEFAULT FALSE,
  scans JSON NOT NULL,
  delivered_at DATETIME(3) NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  UNIQUE KEY uq_lgu_deliveries_code (code),
  KEY ix_lgu_deliveries_stage (stage)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS notifications (
  id VARCHAR(64) NOT NULL,
  type VARCHAR(40) NOT NULL,
  title VARCHAR(180) NOT NULL,
  message VARCHAR(500) NOT NULL,
  occurred_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  is_read BOOLEAN NOT NULL DEFAULT FALSE,
  PRIMARY KEY (id),
  KEY ix_notifications_read_time (is_read, occurred_at)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS audit_logs (
  id VARCHAR(64) NOT NULL,
  occurred_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  actor VARCHAR(120) NOT NULL DEFAULT 'System',
  area VARCHAR(80) NOT NULL,
  action VARCHAR(160) NOT NULL,
  details TEXT NOT NULL,
  PRIMARY KEY (id),
  KEY ix_audit_logs_occurred_at (occurred_at),
  KEY ix_audit_logs_area_time (area, occurred_at)
) ENGINE=InnoDB;

INSERT IGNORE INTO barangays (name) VALUES
  ('Cabadiangan'),
  ('Calero'),
  ('Catarman'),
  ('Cotcot'),
  ('Jubay'),
  ('Lataban'),
  ('Mulao'),
  ('Poblacion'),
  ('San Roque'),
  ('San Vicente'),
  ('Santa Cruz'),
  ('Tabla'),
  ('Tayud');
