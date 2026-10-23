import { Router, Request, Response } from 'express';
import { ZodError } from 'zod';
import { logger } from '../middleware/logger';
import { ConflictError, NotFoundError } from '../errors';
import {
  createParkingSpaceSchema,
  updateParkingSpaceSchema,
  idParamSchema,
  listParkingSpacesQuerySchema,
  spaceStatusValid,
  createParkingSpaceManagementService,
} from '../services/parking-space-management.service';
import { mockSpaces } from '../repositories/parking-space.repository';

export const parkingSpacesRouter = Router();

function handleError(err: unknown, res: Response): void {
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
  logger.error({ err }, 'Unexpected error in parking-spaces');
  res.status(500).json({ error: 'Internal server error' });
}

parkingSpacesRouter.get('/', async (req: Request, res: Response): Promise<void> => {
  try {
    const filters = listParkingSpacesQuerySchema.parse(req.query);
    logger.info({ filters }, 'ListParkingSpaces');
    const service = createParkingSpaceManagementService();
    const spaces = await service.listParkingSpaces(filters);
    res.json({ data: spaces });
  } catch (err) {
    handleError(err, res);
  }
});

parkingSpacesRouter.post('/', async (req: Request, res: Response): Promise<void> => {
  try {
    const input = createParkingSpaceSchema.parse(req.body);
    logger.info({ parkingLotId: input.parkingLotId, spaceNumber: input.spaceNumber }, 'CreateParkingSpace');
    const service = createParkingSpaceManagementService();
    const space = await service.createParkingSpace(input);
    res.status(201).json(space);
  } catch (err) {
    handleError(err, res);
  }
});

parkingSpacesRouter.get('/:id', async (req: Request, res: Response): Promise<void> => {
  try {
    const { id } = idParamSchema.parse(req.params);
    logger.info({ id }, 'GetParkingSpaceById');
    const service = createParkingSpaceManagementService();
    const space = await service.getParkingSpaceById(id);
    res.json(space);
  } catch (err) {
    handleError(err, res);
  }
});

parkingSpacesRouter.put('/:id', async (req: Request, res: Response): Promise<void> => {
  try {
    const { id } = idParamSchema.parse(req.params);
    const input = updateParkingSpaceSchema.parse(req.body);
    logger.info({ id }, 'UpdateParkingSpace');
    const service = createParkingSpaceManagementService();
    const space = await service.updateParkingSpace(id, input);
    res.json(space);
  } catch (err) {
    handleError(err, res);
  }
});

parkingSpacesRouter.put('/:id/status', async (req: Request, res: Response): Promise<void> => {
  try {
    const { id } = idParamSchema.parse(req.params);
    const { status } = spaceStatusValid.parse(req.body);
    logger.info({ id, status }, 'ChangeSpaceStatus');
    const service = createParkingSpaceManagementService();
    const space = await service.changeSpaceStatus(id, status);
    res.json(space);
  } catch (err) {
    handleError(err, res);
  }
});

parkingSpacesRouter.post('/:id/activate', async (req: Request, res: Response): Promise<void> => {
  try {
    const { id } = idParamSchema.parse(req.params);
    logger.info({ id }, 'ActivateParkingSpace');
    const service = createParkingSpaceManagementService();
    const space = await service.activateParkingSpace(id);
    res.json(space);
  } catch (err) {
    handleError(err, res);
  }
});

parkingSpacesRouter.post('/:id/deactivate', async (req: Request, res: Response): Promise<void> => {
  try {
    const { id } = idParamSchema.parse(req.params);
    logger.info({ id }, 'DeactivateParkingSpace');
    const service = createParkingSpaceManagementService();
    const space = await service.deactivateParkingSpace(id);
    res.json(space);
  } catch (err) {
    handleError(err, res);
  }
});

// Test hook — only usable when MOCK_INFRA=1; sets a space's status to Occupied in the mock store
if (process.env.MOCK_INFRA === '1') {
  parkingSpacesRouter.post(
    '/test-mock-set-occupied/:id',
    (req: Request, res: Response): void => {
      const space = mockSpaces.get(req.params.id);
      if (!space) {
        res.status(404).json({ error: 'Space not found in mock store' });
        return;
      }
      mockSpaces.set(space.id, { ...space, status: 'Occupied' });
      res.json({ ok: true });
    }
  );
}
