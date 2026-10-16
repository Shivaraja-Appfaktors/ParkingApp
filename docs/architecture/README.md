# Architecture

## Data Flows

Describe the primary data flows between services here.

- **Client → parkingapp-ui:** Browser requests served by Next.js SSR/SSG
- **parkingapp-ui → parkingapp-backend:** REST API calls via `/api/*` proxy
- **parkingapp-backend → parkingapp-postgres:** Direct PostgreSQL queries

## Trust Boundaries

- Public internet → parkingapp-ui (HTTPS, DO App Platform edge)
- parkingapp-ui → parkingapp-backend (internal, CORS-controlled)
- parkingapp-backend → parkingapp-postgres (private network, credential-authenticated)

## ADR

Architecture Decision Records are stored in `adr/`. Use the format `ADR-NNNN-title.md`.
