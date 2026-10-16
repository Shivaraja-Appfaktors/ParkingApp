# parkingapp-db

Flyway-managed PostgreSQL migrations for ParkingApp. Covers three bounded-context modules under `sql/`.

## Structure

```
parkingapp-db/
├── Dockerfile                          # flyway/flyway:10.21.0 image used for migration runs
├── conf/
│   └── flyway.conf                     # Flyway location and validation settings
├── sql/
│   ├── parking-space-management-postgres-db/   # Parking Space Management migrations
│   ├── vehicle-entry-tracking-postgres-db/     # Vehicle Entry Tracking migrations
│   └── parking-reservations-postgres-db/       # Parking Reservations migrations
└── seeds/
    └── dev/                            # Dev-only seed SQL — never on the production migration path
```

## Migration Conventions

- **Tool**: Flyway 10.x (server mode against PostgreSQL 15+)
- **Version sequence**: shared across all three modules — V numbers must be globally unique. V1 is owned by `parking-space-management-postgres-db/`. Next features start at V2.
- **Naming**: `V<n>__<description>.sql` using `snake_case` descriptions (e.g. `V2__create_parking_spaces.sql`).
- **No volatile functions** in partial-index `WHERE` predicates, `CHECK` constraints, or `GENERATED ALWAYS AS` expressions. `DEFAULT now()` on plain columns is fine.
- **Immutable once merged**: never edit a migration that has been applied to any environment. Always add a new versioned file.

## Running Migrations

### Local development (Docker Compose)

```bash
docker-compose up parkingapp-postgres -d
docker-compose run --rm parkingapp-db
```

The Compose service passes `FLYWAY_URL`, `FLYWAY_USER`, and `FLYWAY_PASSWORD` from environment variables. The backend connects to the database via `DATABASE_URL`.

### With dev seeds (local only)

Add the seed location to Flyway's locations environment variable:

```bash
FLYWAY_LOCATIONS="filesystem:/flyway/sql/parking-space-management-postgres-db,filesystem:/flyway/sql/vehicle-entry-tracking-postgres-db,filesystem:/flyway/sql/parking-reservations-postgres-db,filesystem:/flyway/seeds/dev" \
docker-compose run --rm parkingapp-db
```

Seeds use Flyway versioned migrations with high version numbers (e.g. `V9001__dev_seed_parking_spaces.sql`) and must match the declared schema exactly (valid IDs and enum values). **Seeds are never included in `conf/flyway.conf`** — only injected via the `FLYWAY_LOCATIONS` override in the dev Compose profile.

### Production

The production migration step runs against the `parkingapp-postgres` DigitalOcean Managed PostgreSQL service. The Flyway image is pulled from the container registry and run as a one-off job before the application services start.

## Clean Migration Verification

A clean migration applies all versioned files against an empty PostgreSQL 15+ database, validates checksums, then re-runs — the second run must be a no-op (exit 0, zero applied migrations).

```bash
# Spin up a temporary Postgres, migrate, validate, re-run
docker run --rm -d --name pg_verify -e POSTGRES_PASSWORD=verify postgres:15-alpine
docker run --rm \
  -e FLYWAY_URL=jdbc:postgresql://pg_verify:5432/postgres \
  -e FLYWAY_USER=postgres \
  -e FLYWAY_PASSWORD=verify \
  --link pg_verify \
  parkingapp-db:local \
  migrate
# Second run — must report "Successfully applied 0 migrations"
docker run --rm \
  -e FLYWAY_URL=jdbc:postgresql://pg_verify:5432/postgres \
  -e FLYWAY_USER=postgres \
  -e FLYWAY_PASSWORD=verify \
  --link pg_verify \
  parkingapp-db:local \
  migrate
docker rm -f pg_verify
```

## Security Runbook

- No secrets or real credentials appear in any migration or seed file (`CONS-SDLC-SEC-002`, `SCM-003`).
- Seed data is synthetic only; no production data (`CONS-SDLC-ENV-002`, `TEST-004`).
- The dev seed location is never included in the production Flyway configuration (`CONS-SDLC-ENV-001`).
- The Flyway image (`flyway/flyway:10.21.0`) should be scanned with Trivy before production use (`CONS-SDLC-SEC-003`, `TECH-004`).
- SQL is flagged as not in the approved-language list (`CONS-SDLC-CODE-001`) — noted in build plan errors.
