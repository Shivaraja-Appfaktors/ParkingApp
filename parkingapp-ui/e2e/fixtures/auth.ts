import { test as base, expect } from '@playwright/test';

export const test = base.extend<{ page: import('@playwright/test').Page }>({
  page: async ({ page, baseURL }, use) => {
    await page.goto(`${baseURL}/login`);
    await page.getByLabel(/email/i).fill(process.env.E2E_LOGIN_EMAIL ?? 'seeded-user@example.com');
    await page.getByLabel(/password/i).fill(process.env.E2E_LOGIN_PASSWORD ?? 'seeded-password');
    await page.getByRole('button', { name: /log ?in|sign ?in/i }).click();
    await expect(page).not.toHaveURL(/\/login$/);
    await use(page);
  },
});

export { expect };
