import { Router } from 'express';

// parking-space-management-api-svc routing shell
// Business logic implemented in subsequent tasks
export const parkingSpacesRouter = Router();

parkingSpacesRouter.get('/', (_req, res) => {
  res.json({ data: [] });
});

parkingSpacesRouter.post('/', (_req, res) => {
  res.status(501).json({ error: 'Not implemented' });
});

parkingSpacesRouter.get('/:id', (_req, res) => {
  res.status(501).json({ error: 'Not implemented' });
});

parkingSpacesRouter.put('/:id', (_req, res) => {
  res.status(501).json({ error: 'Not implemented' });
});

parkingSpacesRouter.delete('/:id', (_req, res) => {
  res.status(501).json({ error: 'Not implemented' });
});
