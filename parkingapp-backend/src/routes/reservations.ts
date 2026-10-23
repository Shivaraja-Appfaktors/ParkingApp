import { Router, Request, Response } from 'express';
import { ZodError } from 'zod';
import { logger } from '../middleware/logger';
import { ConflictError, NotFoundError } from '../errors';
import {
  bookReservationSchema,
  idParamSchema,
  modifyReservationSchema,
  listReservationsQuerySchema,
  createReservationService,
} from '../services/reservation.service';
import { mockReservations, mockOutboxEntries, resetReservationRepository } from '../repositories/reservation.repository';

export const reservationsRouter = Router();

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

// Test hooks — mounted BEFORE /:id so they are not swallowed by the id wildcard
if (process.env.MOCK_INFRA === '1') {
  reservationsRouter.get('/test-mock-reservations', (_req, res) => {
    res.json([...mockReservations.values()]);
  });

  reservationsRouter.get('/test-mock-outbox', (_req, res) => {
    res.json([...mockOutboxEntries.values()]);
  });

  reservationsRouter.post('/test-mock-reset', (_req, res) => {
    resetReservationRepository();
    res.json({ ok: true });
  });
}

// POST / — BookReservation
reservationsRouter.post('/', async (req: Request, res: Response): Promise<void> => {
  try {
    const input = bookReservationSchema.parse(req.body);
    logger.info(
      { parkingSpaceId: input.parkingSpaceId, licensePlate: input.licensePlate },
      'BookReservation'
    );
    const service = createReservationService();
    const reservation = await service.bookReservation(input);
    res.status(201).json(reservation);
  } catch (err) {
    handleError(err, res, 'reservations book');
  }
});

// GET / — ListReservations
reservationsRouter.get('/', async (req: Request, res: Response): Promise<void> => {
  try {
    const filters = listReservationsQuerySchema.parse(req.query);
    logger.info({ filters }, 'ListReservations');
    const service = createReservationService();
    const result = await service.listReservations(filters);
    res.json(result);
  } catch (err) {
    handleError(err, res, 'reservations list');
  }
});

// GET /:id — GetReservationById
reservationsRouter.get('/:id', async (req: Request, res: Response): Promise<void> => {
  try {
    const { id } = idParamSchema.parse(req.params);
    logger.info({ id }, 'GetReservationById');
    const service = createReservationService();
    const reservation = await service.getReservationById(id);
    res.json(reservation);
  } catch (err) {
    handleError(err, res, 'reservations get by id');
  }
});

// PUT /:id — ModifyReservation
reservationsRouter.put('/:id', async (req: Request, res: Response): Promise<void> => {
  try {
    const { id } = idParamSchema.parse(req.params);
    const input = modifyReservationSchema.parse(req.body);
    logger.info({ id }, 'ModifyReservation');
    const service = createReservationService();
    const reservation = await service.modifyReservation(id, input);
    res.json(reservation);
  } catch (err) {
    handleError(err, res, 'reservations modify');
  }
});

// POST /:id/cancel — CancelReservation
reservationsRouter.post('/:id/cancel', async (req: Request, res: Response): Promise<void> => {
  try {
    const { id } = idParamSchema.parse(req.params);
    logger.info({ id }, 'CancelReservation');
    const service = createReservationService();
    const reservation = await service.cancelReservation(id);
    res.json(reservation);
  } catch (err) {
    handleError(err, res, 'reservations cancel');
  }
});

// POST /:id/honor — HonorReservation
reservationsRouter.post('/:id/honor', async (req: Request, res: Response): Promise<void> => {
  try {
    const { id } = idParamSchema.parse(req.params);
    logger.info({ id }, 'HonorReservation');
    const service = createReservationService();
    const result = await service.honorReservation(id);
    res.json(result);
  } catch (err) {
    handleError(err, res, 'reservations honor');
  }
});
