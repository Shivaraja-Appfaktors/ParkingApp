-- V8__vehicle_entry_search_indexes.sql
-- Search indexes supporting List, Search and Get Vehicle Entry read queries.

-- Status filter: GET /?status=<status>
CREATE INDEX vehicle_entry_status_idx ON vehicle_entry (status);

-- License plate search: GET /search?licensePlate=<plate>
CREATE INDEX vehicle_entry_license_plate_idx ON vehicle_entry (license_plate);

-- Keyset pagination: covers ORDER BY checked_in_at DESC, id DESC for both list and search
CREATE INDEX vehicle_entry_keyset_idx ON vehicle_entry (checked_in_at DESC, id DESC);
