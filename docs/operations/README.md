# Operations Runbook

## Deployment

- **Platform:** DigitalOcean App Platform (serverless containers)
- **Strategy:** Recreate (zero-downtime not required for MVP)
- **Frequency:** Monthly releases

## Local Smoke Check

```bash
docker compose up --build -d
curl -f http://localhost:7263/health || echo "Backend not ready"
curl -f http://localhost:6417/ || echo "Frontend not ready"
docker compose down
```

## Database Migrations

Flyway migrations run automatically on every deploy before the backend starts.
To manually trigger: `docker compose run --rm parkingapp-db`

## Logs

```bash
docker compose logs -f parkingapp-backend-runtime
docker compose logs -f parkingapp-ui-runtime
docker compose logs -f parkingapp-postgres
```
