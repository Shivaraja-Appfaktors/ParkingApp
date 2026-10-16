import { Router } from 'express';

// parking-reservations-api-svc routing shell
// Business logic implemented in subsequent tasks
export const reservationsRouter = Router();

reservationsRouter.get('/', (_req, res) => {
  res.json({ data: [] });
});

reservationsRouter.post('/', (_req, res) => {
  res.status(501).json({ error: 'Not implemented' });
});

reservationsRouter.get('/:id', (_req, res) => {
  res.status(501).json({ error: 'Not implemented' });
});

reservationsRouter.put('/:id', (_req, res) => {
  res.status(501).json({ error: 'Not implemented' });
});

reservationsRouter.delete('/:id', (_req, res) => {
  res.status(501).json({ error: 'Not implemented' });
});

// Reservation-specific actions
reservationsRouter.post('/:id/cancel', (_req, res) => {
  res.status(501).json({ error: 'Not implemented' });
});

reservationsRouter.post('/:id/honor', (_req, res) => {
  res.status(501).json({ error: 'Not implemented' });
});
