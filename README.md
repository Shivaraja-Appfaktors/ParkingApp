# ParkingApp

An application for managing parking spaces, vehicle entries, and parking reservations.

## Local Development

This project is organized as a multi-service monorepo:

**Services:**
- `parkingapp-ui/` — frontend-app (TypeScript, Next.js) — port 6417
- `parkingapp-backend/` — backend-service (TypeScript, Node.js) — port 7263
- `parkingapp-db/` — database-migrations (SQL, Flyway/PostgreSQL)

**Infrastructure:**
- PostgreSQL 15+ — port 5432

### Prerequisites

- Docker & Docker Compose (recommended for local dev)
- OR Node.js ≥ 18 (use [nvm](https://github.com/nvm-sh/nvm)) for running services without Docker

### Quick Start (with Docker — recommended)

```bash
# Copy environment file
cp .env.example .env

# Start all services (runs migrations automatically before backend starts)
docker compose up --build

# View logs
docker compose logs -f

# Stop services
docker compose down
```

Service URLs:
- Frontend (parkingapp-ui): http://localhost:6417
- API (parkingapp-backend): http://localhost:7263
- PostgreSQL: localhost:5432

### Running Tests

```bash
# Run every service's Gherkin suite, plus the cross-service requirement scenario
task test

# Run a single service's suite
task test:parkingapp-ui
task test:parkingapp-backend
task test:parkingapp-db
```

### Local Development (without Docker)

For each service, navigate to the service directory and follow the steps below.

**parkingapp-ui (Next.js):**
```bash
cd parkingapp-ui
cp ../.env.example ../.env
npm install
npm run dev
# Available at http://localhost:6417
```

**parkingapp-backend (Node.js):**
```bash
cd parkingapp-backend
npm install
npm run dev
# Available at http://localhost:7263
```

**Database migrations (Flyway):**
```bash
# Apply all pending migrations via docker compose
docker compose run --rm parkingapp-db

# Repair checksum mismatches (dev only — never edit committed migrations)
docker compose run --rm parkingapp-db repair
```

### Adding a New Database Migration

1. Create `parkingapp-db/sql/migrations/V{next}__{description}.sql`
2. Write your DDL/DML
3. Restart the stack — migrations run automatically before the backend starts

> **Never edit a committed migration** that has already been applied to a shared environment.
