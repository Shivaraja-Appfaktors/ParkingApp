-- V2__vehicle_entry_schema.sql: vehicle_entry table with entry_status enum,
-- partial unique index for one open entry per plate, and time-ordering constraints.

CREATE TYPE entry_status AS ENUM ('open', 'closed');

CREATE TABLE vehicle_entry (
    id uuid NOT NULL DEFAULT gen_random_uuid(),
    license_plate varchar(20) NOT NULL,
    space_id uuid,
    status entry_status NOT NULL DEFAULT 'open',
    checked_in_at timestamptz NOT NULL,
    checked_out_at timestamptz,
    CONSTRAINT vehicle_entry_pkey PRIMARY KEY (id),
    -- A closed row requires checked_out_at NOT NULL and checked_out_at >= checked_in_at
    CONSTRAINT vehicle_entry_closed_requires_checkout CHECK (
        status = 'open' OR (checked_out_at IS NOT NULL AND checked_out_at >= checked_in_at)
    ),
    -- An open entry must have no checkout time (status/times consistency)
    CONSTRAINT vehicle_entry_open_no_checkout CHECK (
        status = 'closed' OR checked_out_at IS NULL
    )
);

-- One open entry per license plate (predicate is the enum literal; no volatile functions)
CREATE UNIQUE INDEX vehicle_entry_one_open_per_plate
ON vehicle_entry (license_plate)
WHERE status = 'open';
