import { expect, test } from '@playwright/test';

test('business-portal açılır və skeleti göstərir', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Xidmət təchizatçıları portalı');
  await expect(page.locator('html')).toHaveAttribute('lang', 'az');
  expect(errors).toEqual([]);
});

test('business-portal design token-lərini yükləyir', async ({ page }) => {
  await page.goto('/');
  const nar = await page.evaluate(() =>
    getComputedStyle(document.documentElement).getPropertyValue('--qn-color-brand-nar').trim(),
  );
  expect(nar).not.toBe('');
});
