# Security

## Threat Model

- **In-scope:** Unauthorized access to parking data, injection attacks on API/DB, misconfigured CORS
- **Out-of-scope (MVP):** Multi-tenant isolation, payment data, PII beyond operator use

## Controls

| Control | Implementation |
|---|---|
| Transport encryption | HTTPS via DO App Platform (TLS termination at edge) |
| Encryption at rest | DO Managed PostgreSQL enables at-rest encryption by default |
| CORS | `CORS_ALLOWED_ORIGINS` env var, defaults to `http://localhost:6417` |
| Auth stubs | JWT issuer/audience/secret — real values from vault, never committed |
| Secrets management | `.env.example` for structure; `.env` never committed |
