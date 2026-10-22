-- V6__reservation_add_license_plate.sql: adds license_plate to reservation for MVP tracking.
-- vehicle_id is kept as a generated UUID placeholder (no vehicle entity in MVP scope).

ALTER TABLE reservation ADD COLUMN license_plate varchar(20) NOT NULL DEFAULT '';
ALTER TABLE reservation ALTER COLUMN license_plate DROP DEFAULT;
