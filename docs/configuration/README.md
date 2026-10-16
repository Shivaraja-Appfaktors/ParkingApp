# Configuration Reference

All environment variables are documented in `.env.example` at the project root.

| Variable | Service | Description |
|---|---|---|
| `NEXT_PUBLIC_API_BASE_URL` | parkingapp-ui | Backend API base URL for browser clients |
| `CORS_ALLOWED_ORIGINS` | parkingapp-backend | Comma-separated allowed CORS origins |
| `DATABASE_URL` | parkingapp-backend | PostgreSQL connection string |
| `POSTGRES_USER` | parkingapp-postgres | DB user |
| `POSTGRES_PASSWORD` | parkingapp-postgres | DB password |
| `POSTGRES_DB` | parkingapp-postgres | DB name |
| `JWT_ISSUER` | parkingapp-backend | JWT issuer claim |
| `JWT_AUDIENCE` | parkingapp-backend | JWT audience claim |
| `JWT_SECRET` | parkingapp-backend | JWT signing secret (vault-managed in prod) |
| `JWT_ACCESS_TTL_SECONDS` | parkingapp-backend | Access token TTL in seconds |
