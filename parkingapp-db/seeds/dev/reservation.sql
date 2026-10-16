-- Synthetic seed data for reservation (development only)
-- All values are fictional; no real vehicle or personal data (POL-SDLC-TEST-001)
-- Row 1 and 3 share a parking space with the same window but different statuses (cancelled vs active)
-- demonstrating that only active rows participate in the exclusion constraint.

INSERT INTO reservation (id, parking_space_id, vehicle_id, status, start_time, end_time)
VALUES
    (
        'a1b2c3d4-e5f6-7890-abcd-ef1234567801',
        'f0e1d2c3-b4a5-9678-0123-456789abcde1',
        'b2c3d4e5-f6a7-8901-bcde-f12345678901',
        'active',
        '2024-02-01 10:00:00+00',
        '2024-02-01 12:00:00+00'
    ),
    (
        'a1b2c3d4-e5f6-7890-abcd-ef1234567802',
        'f0e1d2c3-b4a5-9678-0123-456789abcde2',
        'b2c3d4e5-f6a7-8901-bcde-f12345678902',
        'cancelled',
        '2024-02-01 10:00:00+00',
        '2024-02-01 12:00:00+00'
    ),
    (
        'a1b2c3d4-e5f6-7890-abcd-ef1234567803',
        'f0e1d2c3-b4a5-9678-0123-456789abcde2',
        'b2c3d4e5-f6a7-8901-bcde-f12345678903',
        'active',
        '2024-02-01 10:00:00+00',
        '2024-02-01 12:00:00+00'
    ),
    (
        'a1b2c3d4-e5f6-7890-abcd-ef1234567804',
        'f0e1d2c3-b4a5-9678-0123-456789abcde1',
        'b2c3d4e5-f6a7-8901-bcde-f12345678904',
        'active',
        '2024-02-01 14:00:00+00',
        '2024-02-01 16:00:00+00'
    );
