-- Synthetic seed data for vehicle_entry (development only)
-- All values are fictional; no real vehicle or personal data (POL-SDLC-TEST-001)

INSERT INTO vehicle_entry (id, license_plate, space_id, status, checked_in_at, checked_out_at)
VALUES
    (
        gen_random_uuid(),
        'ABC-001',
        NULL,
        'open',
        '2024-01-15 09:00:00+00',
        NULL
    ),
    (
        gen_random_uuid(),
        'XYZ-999',
        NULL,
        'closed',
        '2024-01-14 08:30:00+00',
        '2024-01-14 10:30:00+00'
    ),
    (
        gen_random_uuid(),
        'DEF-042',
        NULL,
        'closed',
        '2024-01-13 07:00:00+00',
        '2024-01-13 09:15:00+00'
    );
