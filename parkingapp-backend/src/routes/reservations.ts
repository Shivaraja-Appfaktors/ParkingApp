import { Router, Request, Response } from 'express';
import { ZodError } from 'zod';
import { logger } from '../middleware/logger';
import { ConflictError, NotFoundError } from '../errors';
import {
  bookReservationSchema,
  createReservationService,
} from '../services/reservation.service';
import { mockReservations, resetReservationRepository } from '../repositories/reservation.repository';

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

// GET / — list (stub; reservation management is a subsequent task)
reservationsRouter.get('/', (_req, res) => {
  res.json({ data: [] });
});

// GET /:id — single lookup (stub)
reservationsRouter.get('/:id', (_req, res) => {
  res.status(501).json({ error: 'Not implemented' });
});

// PUT /:id — update (stub)
reservationsRouter.put('/:id', (_req, res) => {
  res.status(501).json({ error: 'Not implemented' });
});

// DELETE /:id — remove (stub)
reservationsRouter.delete('/:id', (_req, res) => {
  res.status(501).json({ error: 'Not implemented' });
});

// POST /:id/cancel — cancel reservation (stub)
reservationsRouter.post('/:id/cancel', (_req, res) => {
  res.status(501).json({ error: 'Not implemented' });
});

// POST /:id/honor — honor reservation on check-in (stub)
reservationsRouter.post('/:id/honor', (_req, res) => {
  res.status(501).json({ error: 'Not implemented' });
});

// Test hooks — only active when MOCK_INFRA=1
if (process.env.MOCK_INFRA === '1') {
  reservationsRouter.get('/test-mock-reservations', (_req, res) => {
    res.json([...mockReservations.values()]);
  });

  reservationsRouter.post('/test-mock-reset', (_req, res) => {
    resetReservationRepository();
    res.json({ ok: true });
  });
}
