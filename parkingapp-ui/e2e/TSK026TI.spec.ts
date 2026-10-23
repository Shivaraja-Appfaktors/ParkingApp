import { test, expect } from '../fixtures/auth';

test('Vehicle Check-In page renders form fields', async ({ page }) => {
  await page.goto('/vehicle-check-in');
  await expect(page.getByTestId('vehicle-check-in-page')).toBeVisible();
  await expect(page.getByTestId('vehicle-check-in-form')).toBeVisible();
  await expect(page.getByTestId('license-plate-input')).toBeVisible();
  await expect(page.getByTestId('parking-space-id-input')).toBeVisible();
  await expect(page.getByTestId('check-in-submit')).toBeVisible();
});

test('Vehicle Check-In form validates empty submission', async ({ page }) => {
  await page.goto('/vehicle-check-in');
  await page.getByTestId('check-in-submit').click();
  await expect(page.getByTestId('vehicle-check-in-form')).toBeVisible();
});

test('Vehicle Entry Detail page renders', async ({ page }) => {
  await page.goto('/vehicle-entry-detail/00000000-0000-0000-0000-000000000001');
  await expect(page.getByTestId('vehicle-entry-detail-page')).toBeVisible();
});
