import express from 'express';
import { corsMiddleware } from './middleware/cors';
import { authMiddleware } from './middleware/auth';
import { httpLogger } from './middleware/logger';
import { healthRouter } from './routes/health';
import { parkingLotsRouter } from './routes/parking-lots';
import { parkingSpacesRouter } from './routes/parking-spaces';
import { vehicleEntriesRouter } from './routes/vehicle-entries';
import { reservationsRouter } from './routes/reservations';
import { availableSpacesRouter } from './routes/available-spaces';

export function createApp(): express.Application {
  const app = express();

  // CORS before everything so preflight OPTIONS never hits auth
  app.use(corsMiddleware);

  // Structured JSON request logging with request id
  app.use(httpLogger);

  // Parse JSON bodies
  app.use(express.json());

  // Health endpoint — always public, mounted before auth
  app.use(healthRouter);

  // parking-space-management routes are auth=none per TDD spec
  app.use('/api/parking-lots', parkingLotsRouter);
  app.use('/api/parking-spaces', parkingSpacesRouter);

  // vehicle-entry-tracking routes are auth=none per TDD spec
  app.use('/api/vehicle-entries', vehicleEntriesRouter);

  // parking-reservations routes are auth=none per TDD spec
  app.use('/api/available-spaces', availableSpacesRouter);
  app.use('/api/reservations', reservationsRouter);

  // Auth middleware — deny-by-default for all routes below
  app.use(authMiddleware);

  return app;
}
