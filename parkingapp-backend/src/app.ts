import express from 'express';
import { corsMiddleware } from './middleware/cors';
import { authMiddleware } from './middleware/auth';
import { httpLogger } from './middleware/logger';
import { healthRouter } from './routes/health';
import { parkingSpacesRouter } from './routes/parking-spaces';
import { vehicleEntriesRouter } from './routes/vehicle-entries';
import { reservationsRouter } from './routes/reservations';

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

  // Auth middleware — deny-by-default for all routes below
  app.use(authMiddleware);

  // Route modules per contained module
  app.use('/api/parking-spaces', parkingSpacesRouter);
  app.use('/api/vehicle-entries', vehicleEntriesRouter);
  app.use('/api/reservations', reservationsRouter);

  return app;
}
