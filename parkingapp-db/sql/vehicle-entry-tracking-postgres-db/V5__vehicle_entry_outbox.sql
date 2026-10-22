-- V5__vehicle_entry_outbox.sql: transactional outbox for Vehicle Entry domain events.
-- Written in the same transaction as the entry INSERT/UPDATE to guarantee at-least-once delivery.

CREATE TABLE vehicle_entry_outbox (
    id            uuid         NOT NULL DEFAULT gen_random_uuid(),
    aggregate_id  uuid         NOT NULL,
    event_type    varchar(100) NOT NULL,
    payload       jsonb        NOT NULL,
    created_at    timestamptz  NOT NULL DEFAULT now(),
    published_at  timestamptz,
    CONSTRAINT vehicle_entry_outbox_pkey PRIMARY KEY (id)
);

CREATE INDEX vehicle_entry_outbox_unpublished
    ON vehicle_entry_outbox (created_at)
    WHERE published_at IS NULL;
