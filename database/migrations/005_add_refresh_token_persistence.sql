-- Migration: 005_add_refresh_token_persistence.sql
-- Tracks whether a refresh token family uses persistent (Remember Me) cookies
-- so token rotations preserve both cookie persistence and original expiry.

ALTER TABLE refresh_tokens
  ADD COLUMN is_persistent TINYINT(1) NOT NULL DEFAULT 0 AFTER family_id;
