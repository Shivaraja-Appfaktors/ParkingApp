import { Router } from 'express';

// vehicle-entry-tracking-api-svc routing shell
// Business logic implemented in subsequent tasks
export const vehicleEntriesRouter = Router();

vehicleEntriesRouter.get('/', (_req, res) => {
  res.json({ data: [] });
});

vehicleEntriesRouter.post('/', (_req, res) => {
  res.status(501).json({ error: 'Not implemented' });
});

vehicleEntriesRouter.get('/:id', (_req, res) => {
  res.status(501).json({ error: 'Not implemented' });
});

vehicleEntriesRouter.put('/:id', (_req, res) => {
  res.status(501).json({ error: 'Not implemented' });
});

vehicleEntriesRouter.delete('/:id', (_req, res) => {
  res.status(501).json({ error: 'Not implemented' });
});
