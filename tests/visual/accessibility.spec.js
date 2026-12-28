import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import routes from '../../frontend/src/dashboard/routes.json' with { type: 'json' };

/*
 * What axe finds against WCAG A and AA on the public pages and every
 * signed-in page, on a phone and a laptop: names for screen readers, labels,
 * contrast, zoom. Automatic checks find only some problems.
 */
const WCAG = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];
const SIZES = { phone: { width: 390, height: 844 }, laptop: { width: 1280, height: 800 } };
const PUBLIC = ['/', '/login', '/register', '/forgot-password', '/privacy', '/terms'];

// The dashboard's pages, as phone-width.spec.js finds them.
const IDS = { project: 1, expense: 1 };
const SKIP = /(login|logout|register|password|verify|api|export|download|heartbeat|notifications$|stream|file|preview|thumb|uploaded-files|search\/|presence|webhook|oauth|auth\/|\.json|sanctum|up$|storage|privacy|terms)/;
const DASHBOARD = [...new Set(Object.values(routes)
    .map((uri) => `/${String(uri).replace(/^\//, '')}`)
    .filter((uri) => !SKIP.test(uri))
    .map((uri) => uri.replace(/\{(\w+)\??\}/g, (m, key) => IDS[key] ?? '{}'))
    .filter((uri) => !uri.includes('{}')))];

async function findings(page) {
    const { violations } = await new AxeBuilder({ page })
        // Headings in order too (h2, then h3): not a WCAG rule, but how people using a screen reader find their way.
        .options({ runOnly: { type: 'tag', values: WCAG }, rules: { 'heading-order': { enabled: true } } })
        .analyze();
    return violations.flatMap((v) => v.nodes.map((n) => `${v.id}, ${n.target.join(' ')}: ${n.any[0]?.message ?? v.help}`));
}

for (const [size, viewport] of Object.entries(SIZES)) {
    test.describe(`accessibility on a ${size}`, () => {
        test.use({ viewport, reducedMotion: 'reduce' });
        test.beforeEach(async ({ page }) => {
            await page.route(/fonts\.(bunny\.net|googleapis\.com|gstatic\.com)/, (route) => route.abort());
            await page.route('**/presence/heartbeat', (route) => route.fulfill({ json: { online: [], badges: {} } }));
        });

        test('the public pages', async ({ page }) => {
            test.setTimeout(PUBLIC.length * 15_000);
            for (const path of PUBLIC) {
                await page.goto(path, { waitUntil: 'networkidle' });
                expect.soft(await findings(page), path).toEqual([]);
            }
        });

        test('the dashboard', async ({ page }) => {
            test.setTimeout(DASHBOARD.length * 15_000);
            await page.goto('/login');
            await page.fill('input[type=email]', 'visual@example.com');
            await page.fill('input[type=password]', 'password');
            await Promise.all([page.waitForURL((url) => !url.pathname.startsWith('/login')), page.click('button[type=submit]')]);
            for (const path of DASHBOARD) {
                const response = await page.goto(path, { waitUntil: 'networkidle' });
                if (!response || response.status() >= 400 || !(response.headers()['content-type'] || '').includes('html')) continue;
                expect.soft(await findings(page), path).toEqual([]);
            }
        });
    });
}
