-- V3__reservation_schema.sql: adds btree_gist extension, reservation_status enum and
-- reservation table with non-overlap exclusion constraint on active bookings.

CREATE EXTENSION IF NOT EXISTS btree_gist;

CREATE TYPE reservation_status AS ENUM ('pending', 'active', 'cancelled', 'completed');

CREATE TABLE reservation (
    id uuid NOT NULL DEFAULT gen_random_uuid(),
    parking_space_id uuid NOT NULL,
    vehicle_id uuid NOT NULL,
    status reservation_status NOT NULL DEFAULT 'pending',
    start_time timestamptz NOT NULL,
    end_time timestamptz NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT reservation_pkey PRIMARY KEY (id),
    -- End must be strictly after start (no volatile functions in predicate)
    CONSTRAINT reservation_window_order CHECK (end_time > start_time),
    -- Prevent overlapping active reservations for the same space
    CONSTRAINT reservation_no_overlap EXCLUDE USING gist (
        parking_space_id WITH =,
        tstzrange(start_time, end_time) WITH &&
    ) WHERE (status = 'active')
);
