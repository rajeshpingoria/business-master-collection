-- Migration: 001_create_roles.sql
-- Creates RBAC roles table and static system role definitions.
-- Contains zero user accounts or dummy business records.

CREATE TABLE IF NOT EXISTS roles (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  code VARCHAR(50) NOT NULL,
  name VARCHAR(100) NOT NULL,
  description VARCHAR(255) NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_roles_code (code)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT IGNORE INTO roles (code, name, description) VALUES
  ('SUPER_ADMIN', 'Super Administrator', 'System-wide governance and administrator management'),
  ('MASTER_ADMIN', 'Master Administrator', 'User management and business master verification/approval'),
  ('FIELD_EMPLOYEE', 'Field Employee', 'Field capture and submission of business master records');
