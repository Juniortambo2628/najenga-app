import { test, expect } from '@playwright/test';

/*
 * The sign-in pages are a light card, but share the dashboard's theme class:
 * its dark glass must not reach their fields.
 */
for (const path of ['/login', '/forgot-password']) {
    test(`the fields on ${path} are white`, async ({ page }) => {
        await page.route(/fonts\.(bunny\.net|googleapis\.com|gstatic\.com)/, (route) => route.abort());
        await page.goto(path);
        // Once the theme is on and has finished fading in: before that every field is white.
        await expect(page.locator('html')).toHaveClass(/admin-theme/);
        await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
        await page.evaluate(() => Promise.all(document.querySelector('input[type=email]').getAnimations().map((a) => a.finished)));
        await expect(page.locator('input[type=email]')).toHaveCSS('background-color', 'rgb(255, 255, 255)');
    });
}
