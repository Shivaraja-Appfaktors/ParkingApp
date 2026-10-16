import { test, expect } from './fixtures/auth';

test('Navigation has module links after login', async ({ page }) => {
  await expect(page.getByTestId('nav-parking-spaces')).toBeVisible();
  await expect(page.getByTestId('nav-vehicle-entry')).toBeVisible();
  await expect(page.getByTestId('nav-reservations')).toBeVisible();
});

test('Parking Spaces module renders placeholder after login', async ({ page }) => {
  await page.goto('/parking-spaces');
  await expect(page.getByTestId('parking-spaces-page')).toBeVisible();
});

test('Vehicle Entry module renders placeholder after login', async ({ page }) => {
  await page.goto('/vehicle-entry');
  await expect(page.getByTestId('vehicle-entry-page')).toBeVisible();
});

test('Reservations module renders placeholder after login', async ({ page }) => {
  await page.goto('/reservations');
  await expect(page.getByTestId('reservations-page')).toBeVisible();
});
