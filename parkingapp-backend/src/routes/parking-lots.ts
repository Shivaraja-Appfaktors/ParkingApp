import { Router, Request, Response } from 'express';
import { ZodError } from 'zod';
import { logger } from '../middleware/logger';
import { ConflictError } from '../errors';
import {
  createParkingLotSchema,
  createParkingSpaceManagementService,
} from '../services/parking-space-management.service';

export const parkingLotsRouter = Router();

function handleError(err: unknown, res: Response): void {
  if (err instanceof ZodError) {
    res.status(400).json({ error: 'Validation error', details: err.issues });
    return;
  }
  if (err instanceof ConflictError) {
    res.status(409).json({ error: err.message });
    return;
  }
  logger.error({ err }, 'Unexpected error in parking-lots');
  res.status(500).json({ error: 'Internal server error' });
}

parkingLotsRouter.post('/', async (req: Request, res: Response): Promise<void> => {
  try {
    const input = createParkingLotSchema.parse(req.body);
    logger.info({ name: input.name }, 'CreateParkingLot');
    const service = createParkingSpaceManagementService();
    const lot = await service.createParkingLot(input);
    res.status(201).json(lot);
  } catch (err) {
    handleError(err, res);
  }
});

parkingLotsRouter.get('/', async (_req: Request, res: Response): Promise<void> => {
  try {
    logger.info('ListParkingLots');
    const service = createParkingSpaceManagementService();
    const lots = await service.listParkingLots();
    res.json({ data: lots });
  } catch (err) {
    handleError(err, res);
  }
});
