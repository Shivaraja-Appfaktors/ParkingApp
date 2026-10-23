import { test, expect } from '../fixtures/auth';

test('vehicle entries page loads with filter form', async ({ page }) => {
  await page.goto('/vehicle-entries');
  await expect(page.getByTestId('vehicle-entries-page')).toBeVisible();
  await expect(page.getByTestId('search-form')).toBeVisible();
  await expect(page.getByTestId('status-filter')).toBeVisible();
  await expect(page.getByTestId('plate-filter')).toBeVisible();
  await expect(page.getByTestId('apply-filters')).toBeVisible();
});

test('vehicle entries date range validation shows error for invalid range', async ({ page }) => {
  await page.goto('/vehicle-entries');
  await page.getByTestId('date-from').fill('2024-12-31');
  await page.getByTestId('date-to').fill('2024-01-01');
  await page.getByTestId('apply-filters').click();
  await expect(page.getByTestId('date-range-error')).toBeVisible();
});

test('vehicle entry detail page loads for a given id', async ({ page }) => {
  await page.goto('/vehicle-entry-detail/test-entry-id');
  await expect(page.getByTestId('vehicle-entry-detail-page')).toBeVisible();
});
