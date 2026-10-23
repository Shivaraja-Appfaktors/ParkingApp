import { test, expect } from '../e2e/fixtures/auth';

test('Parking Lots page renders and shows create form', async ({ page }) => {
  await page.goto('/parking-lots');
  await expect(page.getByTestId('parking-lots-page')).toBeVisible();
  await expect(page.getByTestId('create-lot-form')).toBeVisible();
  await expect(page.getByTestId('lot-name-input')).toBeVisible();
  await expect(page.getByTestId('create-lot-submit')).toBeVisible();
});

test('New Space page renders with form fields', async ({ page }) => {
  await page.goto('/new-space');
  await expect(page.getByTestId('new-space-page')).toBeVisible();
  await expect(page.getByTestId('new-space-form')).toBeVisible();
  await expect(page.getByTestId('lot-select')).toBeVisible();
  await expect(page.getByTestId('space-number-input')).toBeVisible();
  await expect(page.getByTestId('space-type-select')).toBeVisible();
  await expect(page.getByTestId('location-input')).toBeVisible();
});

test('Space Inventory page renders', async ({ page }) => {
  await page.goto('/space-inventory');
  await expect(page.getByTestId('space-inventory-page')).toBeVisible();
  await expect(page.getByTestId('add-space-link')).toBeVisible();
});

test('Space Detail page renders for a given id', async ({ page }) => {
  await page.goto('/space-detail/test-id');
  await expect(page.getByTestId('space-detail-page')).toBeVisible();
});
