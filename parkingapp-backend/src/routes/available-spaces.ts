import { Router, Request, Response } from 'express';
import { ZodError } from 'zod';
import { logger } from '../middleware/logger';
import {
  findAvailableSpacesQuerySchema,
  createReservationService,
} from '../services/reservation.service';

export const availableSpacesRouter = Router();

function handleError(err: unknown, res: Response, context: string): void {
  if (err instanceof ZodError) {
    res.status(400).json({ error: 'Validation error', details: err.issues });
    return;
  }
  logger.error({ err }, `Unexpected error in ${context}`);
  res.status(500).json({ error: 'Internal server error' });
}

// GET / — Find available spaces for a time window
availableSpacesRouter.get('/', async (req: Request, res: Response): Promise<void> => {
  try {
    const query = findAvailableSpacesQuerySchema.parse(req.query);
    logger.info({ startTime: query.startTime, endTime: query.endTime }, 'FindAvailableSpacesForTimeWindow');
    const service = createReservationService();
    const spaces = await service.findAvailableSpacesForTimeWindow(
      new Date(query.startTime),
      new Date(query.endTime)
    );
    res.json({ data: spaces });
  } catch (err) {
    handleError(err, res, 'available-spaces');
  }
});
