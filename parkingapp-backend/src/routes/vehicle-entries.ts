import { Router, Request, Response } from 'express';
import { ZodError } from 'zod';
import { logger } from '../middleware/logger';
import { ConflictError, NotFoundError } from '../errors';
import {
  checkInSchema,
  checkOutParamsSchema,
  listQuerySchema,
  searchQuerySchema,
  getEntryByIdSchema,
  decodeCursor,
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

// Test hooks — declared BEFORE /:id so they are not shadowed by the wildcard route
if (process.env.MOCK_INFRA === '1') {
  vehicleEntriesRouter.get('/test-mock-outbox', (_req, res) => {
    res.json([...mockOutboxEvents.values()]);
  });

  vehicleEntriesRouter.get('/test-mock-entries', (_req, res) => {
    res.json([...mockVehicleEntries.values()]);
  });

  vehicleEntriesRouter.post('/test-mock-reset', (_req, res) => {
    resetVehicleEntryRepository();
    res.json({ ok: true });
  });
}

// GET /search — Search Vehicle Entries (declared BEFORE /:id to avoid shadowing)
vehicleEntriesRouter.get('/search', async (req: Request, res: Response): Promise<void> => {
  try {
    const parsed = searchQuerySchema.safeParse(req.query);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid search criteria', details: parsed.error.issues });
      return;
    }
    const { licensePlate, dateFrom, dateTo, pageSize, cursor: cursorParam } = parsed.data;
    const cursor = cursorParam ? decodeCursor(cursorParam) : undefined;
    if (cursorParam && !cursor) {
      res.status(400).json({ error: 'Invalid cursor' });
      return;
    }
    logger.info({ licensePlate, dateFrom, dateTo, pageSize }, 'SearchVehicleEntries');
    const service = createVehicleEntryTrackingService();
    const result = await service.searchEntries({
      licensePlate,
      dateFrom,
      dateTo,
      pageSize,
      cursor: cursor ?? undefined,
    });
    res.json(result);
  } catch (err) {
    handleError(err, res, 'vehicle-entries search');
  }
});

// GET / — List Vehicle Entries
vehicleEntriesRouter.get('/', async (req: Request, res: Response): Promise<void> => {
  try {
    const parsed = listQuerySchema.safeParse(req.query);
    if (!parsed.success) {
      res.status(400).json({ error: 'Validation error', details: parsed.error.issues });
      return;
    }
    const { status, pageSize, cursor: cursorParam } = parsed.data;
    const cursor = cursorParam ? decodeCursor(cursorParam) : undefined;
    if (cursorParam && !cursor) {
      res.status(400).json({ error: 'Invalid cursor' });
      return;
    }
    logger.info({ status, pageSize }, 'ListVehicleEntries');
    const service = createVehicleEntryTrackingService();
    const result = await service.listEntries({ status, pageSize, cursor: cursor ?? undefined });
    res.json(result);
  } catch (err) {
    handleError(err, res, 'vehicle-entries list');
  }
});

// GET /:id — Get Vehicle Entry by Id
vehicleEntriesRouter.get('/:id', async (req: Request, res: Response): Promise<void> => {
  try {
    const { id } = getEntryByIdSchema.parse(req.params);
    logger.info({ entryId: id }, 'GetVehicleEntryById');
    const service = createVehicleEntryTrackingService();
    const entry = await service.getEntryById(id);
    if (!entry) {
      res.status(404).json({ error: 'Vehicle entry not found' });
      return;
    }
    res.json(entry);
  } catch (err) {
    handleError(err, res, 'vehicle-entries get-by-id');
  }
});
