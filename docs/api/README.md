# API Documentation

API design artifacts are located in `.design/apidesign/`.

This document provides an overview of the ParkingApp REST API exposed by `parkingapp-backend` on port 7263.

## Base URL

- Local: `http://localhost:7263/api`
- Production: served via DO App Platform routing

## Capabilities

- **Parking Space Management** — CRUD for parking spaces and availability
- **Vehicle Entry Tracking** — check-in/check-out and entry history
- **Parking Reservations** — booking, modification, and cancellation
