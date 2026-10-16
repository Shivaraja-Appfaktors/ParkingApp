# parkingapp-ui

Next.js TypeScript frontend for ParkingApp — the parking space management operator portal.

## Overview

The app shell hosts three contained modules as App Router route groups:

| Route | Module |
|---|---|
| `/parking-spaces` | Parking Space Management |
| `/vehicle-entry` | Vehicle Entry Tracking |
| `/reservations` | Parking Reservations |

All module routes are protected. Unauthenticated users are redirected to `/login`.

## Setup

### Prerequisites

- Node.js 22 LTS
- npm 10+

### Install dependencies

```bash
npm install
```

### Environment variables

| Variable | Description | Default |
|---|---|---|
| `PORT` | HTTP port | `6417` |
| `API_PROXY_TARGET` | Backend base URL for the Next.js API proxy | `http://localhost:7263` |

The app uses a built-in Next.js API proxy (`next.config.js` rewrites): any call to `/api/*` is forwarded to `API_PROXY_TARGET`. No secrets are exposed via `NEXT_PUBLIC_*` variables.

### Development

```bash
npm run dev
# App served at http://localhost:6417
```

### Build

```bash
npm run build
```

### Run (standalone)

```bash
# After build:
PORT=6417 HOSTNAME=0.0.0.0 node .next/standalone/server.js
```

## Docker

```bash
docker build -t parkingapp-ui .
docker run -p 6417:6417 \
  -e API_PROXY_TARGET=http://your-backend:7263 \
  parkingapp-ui
```

The container runs as a non-root user (`nextjs`, uid 1001) and exposes port 6417.

## Architecture

- **Framework**: Next.js 14 (App Router) with TypeScript
- **Auth**: JWT stored in `localStorage`; `AuthContext` manages state; `RouteGuard` enforces auth on protected routes
- **API client**: `src/lib/apiClient.ts` — calls `/api/*`, attaches `Authorization: Bearer <token>`
- **Navigation**: Server component (always SSR'd); `AuthButtons` client component handles Login/Logout
- **CSS**: CSS Modules + CSS custom properties (design tokens)

## Testing

```bash
# Gherkin/Cucumber suite (task-level)
task test:parkingapp-ui

# Playwright E2E (release-level)
npx playwright test
```

## Runbook

- **Port conflict**: change `PORT` env var; update `playwright.config.ts` `baseURL` to match
- **Backend unreachable**: set `API_PROXY_TARGET` to the correct backend URL; the app still loads, API calls will fail with 502
- **Auth loop**: clear `auth_token` from localStorage; navigate to `/login`
