-- V7__reservation_honored_outbox.sql: transactional outbox for the ReservationHonored domain event.
-- Written in the same transaction as the reservation UPDATE to guarantee at-least-once delivery.
-- event_key carries a unique key on reservationId so the downstream consumer remains idempotent.

CREATE TABLE reservation_honored_outbox (
    id              uuid         NOT NULL DEFAULT gen_random_uuid(),
    reservation_id  uuid         NOT NULL,
    event_type      varchar(100) NOT NULL DEFAULT 'ReservationHonored',
    payload         jsonb        NOT NULL,
    event_key       varchar(200) NOT NULL,
    created_at      timestamptz  NOT NULL DEFAULT now(),
    published_at    timestamptz,
    CONSTRAINT reservation_honored_outbox_pkey PRIMARY KEY (id),
    CONSTRAINT uq_reservation_honored_outbox_event_key UNIQUE (event_key)
);

CREATE INDEX idx_reservation_honored_outbox_unpublished
    ON reservation_honored_outbox (created_at)
    WHERE published_at IS NULL;
