import { test, expect } from '../fixtures/auth';

test('Reservation List page loads and shows nav section', async ({ page }) => {
  await page.goto('/reservation-list');
  await expect(page.getByTestId('reservation-list-page')).toBeVisible();
  await expect(page.getByTestId('nav-reservation-list')).toBeVisible();
  await expect(page.getByTestId('status-filter')).toBeVisible();
});

test('Edit Reservation page renders with form', async ({ page }) => {
  await page.goto('/edit-reservation/test-id');
  await expect(page.getByTestId('edit-reservation-page')).toBeVisible();
});
