import { Router, Request, Response } from 'express';
import { ZodError } from 'zod';
import { logger } from '../middleware/logger';
import { ConflictError, NotFoundError } from '../errors';
import {
  checkInSchema,
  checkOutParamsSchema,
  createVehicleEntryTrackingService,
} from '../services/vehicle-entry-tracking.service';
import { mockVehicleEntries, mockOutboxEvents, resetVehicleEntryRepository } from '../repositories/vehicle-entry.repository';

export const vehicleEntriesRouter = Router();

function handleError(err: unknown, res: Response, context: string): void {
  if (err instanceof ZodError) {
    res.status(400).json({ error: 'Validation error', details: err.issues });
    return;
  }
  if (err instanceof ConflictError) {
    res.status(409).json({ error: err.message });
    return;
  }
  if (err instanceof NotFoundError) {
    res.status(404).json({ error: err.message });
    return;
  }
  logger.error({ err }, `Unexpected error in ${context}`);
  res.status(500).json({ error: 'Internal server error' });
}

// POST / — Check In Vehicle
vehicleEntriesRouter.post('/', async (req: Request, res: Response): Promise<void> => {
  try {
    const input = checkInSchema.parse(req.body);
    logger.info({ licensePlate: input.licensePlate, parkingSpaceId: input.parkingSpaceId }, 'CheckInVehicle');
    const service = createVehicleEntryTrackingService();
    const entry = await service.checkInVehicle(input);
    res.status(201).json(entry);
  } catch (err) {
    handleError(err, res, 'vehicle-entries check-in');
  }
});

// POST /:id/check-out — Check Out Vehicle
vehicleEntriesRouter.post('/:id/check-out', async (req: Request, res: Response): Promise<void> => {
  try {
    const { id } = checkOutParamsSchema.parse(req.params);
    logger.info({ entryId: id }, 'CheckOutVehicle');
    const service = createVehicleEntryTrackingService();
    const entry = await service.checkOutVehicle(id);
    res.status(200).json(entry);
  } catch (err) {
    handleError(err, res, 'vehicle-entries check-out');
  }
});

// GET / — list (stub; to be implemented in a later task)
vehicleEntriesRouter.get('/', (_req, res) => {
  res.json({ data: [] });
});

// GET /:id — single entry lookup (stub)
vehicleEntriesRouter.get('/:id', (_req, res) => {
  res.status(501).json({ error: 'Not implemented' });
});

// Test hooks — only active when MOCK_INFRA=1
if (process.env.MOCK_INFRA === '1') {
  // Inspect outbox events written during tests
  vehicleEntriesRouter.get('/test-mock-outbox', (_req, res) => {
    res.json([...mockOutboxEvents.values()]);
  });

  // Inspect vehicle entries
  vehicleEntriesRouter.get('/test-mock-entries', (_req, res) => {
    res.json([...mockVehicleEntries.values()]);
  });

  // Reset state between test scenarios
  vehicleEntriesRouter.post('/test-mock-reset', (_req, res) => {
    resetVehicleEntryRepository();
    res.json({ ok: true });
  });
}
