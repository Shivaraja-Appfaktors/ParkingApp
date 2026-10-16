-- V4__parking_lot_parking_space.sql: parking_lot and parking_space tables with enums.
-- space_status and space_type are declared here; no volatile functions in constraints.

CREATE TYPE space_status AS ENUM ('Free', 'Occupied', 'Reserved');
CREATE TYPE space_type AS ENUM ('Standard', 'Compact', 'Handicapped', 'EV');

CREATE TABLE parking_lot (
    id          uuid         NOT NULL DEFAULT gen_random_uuid(),
    name        varchar(100) NOT NULL,
    location    varchar(255),
    created_at  timestamptz  NOT NULL DEFAULT now(),
    updated_at  timestamptz  NOT NULL DEFAULT now(),
    CONSTRAINT parking_lot_pkey         PRIMARY KEY (id),
    CONSTRAINT parking_lot_name_unique  UNIQUE      (name)
);

CREATE TABLE parking_space (
    id              uuid         NOT NULL DEFAULT gen_random_uuid(),
    parking_lot_id  uuid         NOT NULL,
    space_number    varchar(20)  NOT NULL,
    space_type      space_type   NOT NULL DEFAULT 'Standard',
    location        varchar(255),
    status          space_status NOT NULL DEFAULT 'Free',
    active          boolean      NOT NULL DEFAULT true,
    created_at      timestamptz  NOT NULL DEFAULT now(),
    updated_at      timestamptz  NOT NULL DEFAULT now(),
    CONSTRAINT parking_space_pkey             PRIMARY KEY (id),
    CONSTRAINT parking_space_lot_fk           FOREIGN KEY (parking_lot_id) REFERENCES parking_lot(id),
    CONSTRAINT parking_space_lot_number_unique UNIQUE      (parking_lot_id, space_number)
);
