import { test, expect } from './fixtures/auth';

test('Book Reservation page renders with time-window form', async ({ page }) => {
  await page.goto('/book-reservation');
  await expect(page.getByTestId('book-reservation-page')).toBeVisible();
  await expect(page.getByTestId('book-reservation-form')).toBeVisible();
  await expect(page.getByTestId('time-window-start-input')).toBeVisible();
  await expect(page.getByTestId('time-window-end-input')).toBeVisible();
  await expect(page.getByTestId('find-spaces-button')).toBeVisible();
});

test('Find Available Spaces button is disabled with empty time window', async ({ page }) => {
  await page.goto('/book-reservation');
  await expect(page.getByTestId('find-spaces-button')).toBeDisabled();
});

test('Book Reservation is accessible from navigation', async ({ page }) => {
  await page.goto('/');
  await page.getByTestId('nav-book-reservation').click();
  await expect(page.getByTestId('book-reservation-page')).toBeVisible();
});
