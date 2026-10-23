import { test, expect } from '../e2e/fixtures/auth';

test('Space Availability page renders with heading and filters', async ({ page }) => {
  await page.goto('/space-availability');
  await expect(page.getByTestId('space-availability-page')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Space Availability' })).toBeVisible();
  await expect(page.getByTestId('space-filters')).toBeVisible();
  await expect(page.getByTestId('filter-status')).toBeVisible();
  await expect(page.getByTestId('filter-type')).toBeVisible();
});

test('Space Availability filter controls have expected options', async ({ page }) => {
  await page.goto('/space-availability');
  await expect(page.getByTestId('filter-status')).toBeVisible();
  const statusSelect = page.getByTestId('filter-status');
  await expect(statusSelect.locator('option[value="Free"]')).toHaveCount(1);
  await expect(statusSelect.locator('option[value="Occupied"]')).toHaveCount(1);
  await expect(statusSelect.locator('option[value="Reserved"]')).toHaveCount(1);
});
