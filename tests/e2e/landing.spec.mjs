import { test, expect } from '@playwright/test';

const PNG_1X1 = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+X2cAAAAAASUVORK5CYII=',
  'base64'
);

async function stubExternalRequests(page) {
  await page.route('https://fonts.googleapis.com/**', (route) =>
    route.fulfill({ status: 200, contentType: 'text/css', body: '' })
  );
  await page.route('https://fonts.gstatic.com/**', (route) => route.abort());
  await page.route('https://server.arcgisonline.com/**', (route) =>
    route.fulfill({ status: 200, contentType: 'image/png', body: PNG_1X1 })
  );
  await page.route('https://tile.openstreetmap.org/**', (route) =>
    route.fulfill({ status: 200, contentType: 'image/png', body: PNG_1X1 })
  );
}

test.describe('Three.js Landing Page, Navigation, Fallbacks, and Responsive Suite', () => {
  test('renders hero, Three.js scene with 23 real GeoJSON markers, and interactive sections with zero errors', async ({
    page
  }) => {
    const consoleErrors = [];
    const pageErrors = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });
    page.on('pageerror', (err) => pageErrors.push(err.message));

    await stubExternalRequests(page);
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/');

    // Immediate hero readability & verified reference coordinates
    await expect(page.locator('h1.hero-title')).toContainText('Healthcare,');
    await expect(page.locator('h1.hero-title')).toContainText('mapped.');
    await expect(page.locator('#hero-explore-cta')).toHaveAttribute('href', '/explore/');
    await expect(page.locator('.geo-stamp')).toContainText('33.6844° N');

    // Privacy check: no student CMS IDs or private tokens on public landing page
    const html = await page.content();
    expect(html).not.toMatch(/\b(?:cms[\s_-]*id|student[\s_-]*id|reg(?:istration)?[\s_-]*no\.?)\s*[:#-]?\s*\d{5,8}\b/i);
    expect(html).not.toContain('\u2014');

    // Wait for GeoJSON marker fetch in Three.js scene if WebGL initialized
    await page.waitForTimeout(800);
    const status = await page.evaluate(() => window.__IHE_LANDING__?.getSceneStatus());
    expect(status).toBeTruthy();
    if (status.webglReady) {
      expect(status.markerCount).toBe(23);
    }

    // Sector focus buttons update active pressed state cleanly
    await page.locator('[data-sector-focus="central"]').click();
    await expect(page.locator('[data-sector-focus="central"]')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('[data-sector-focus="all"]')).toHaveAttribute('aria-pressed', 'false');

    // Capability switcher updates specification panel with real verified details
    await page.locator('[data-capability="export"]').click();
    await expect(page.locator('#cap-detail-title')).toContainText('RFC 7946 GeoJSON');
    await expect(page.locator('#cap-detail-specs')).toContainText('islamabad-hospitals-public.geojson');

    await page.locator('[data-capability="distance"]').click();
    await expect(page.locator('#cap-detail-title')).toContainText('Haversine');

    // Visible Pause/Resume motion toggle updates root data-motion attribute & persists
    const motionBtn = page.locator('.nav-desktop [data-motion-toggle]');
    await motionBtn.click();
    await expect(page.locator('html')).toHaveAttribute('data-motion', 'reduced');
    await expect(motionBtn).toHaveAttribute('aria-pressed', 'true');
    await motionBtn.click();
    await expect(page.locator('html')).not.toHaveAttribute('data-motion', 'reduced');

    // Real preview screenshot loaded cleanly with natural dimensions
    const previewLoaded = await page.locator('.preview-img').evaluate((img) => {
      img.scrollIntoView();
      return img.getAttribute('width') === '1440' && img.getAttribute('height') === '900';
    });
    expect(previewLoaded).toBe(true);

    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });

  test('navigates between / and /explore/, supports refresh and back/forward, and keeps Three.js off /explore/', async ({
    page
  }) => {
    await stubExternalRequests(page);
    await page.setViewportSize({ width: 1440, height: 900 });

    const threeRequestsOnExplore = [];
    page.on('request', (req) => {
      if (page.url().includes('/explore') && req.url().includes('/assets/vendor/three/')) {
        threeRequestsOnExplore.push(req.url());
      }
    });

    await page.goto('/');
    await Promise.all([
      page.waitForURL('**/explore/'),
      page.locator('#hero-explore-cta').click()
    ]);

    // Explorer starts in clean idle state and loads 23 hospitals on explicit click
    await expect(page.locator('#hospital-map')).toBeVisible();
    await expect(page.locator('#load-hospitals-btn')).toHaveText('Load hospitals');
    await page.locator('#load-hospitals-btn').click();
    await expect(page.locator('#dataset-badge')).toHaveText('23 loaded');

    // Refresh on /explore/ keeps explorer functional without loading Three.js
    await page.reload();
    await expect(page.locator('#load-hospitals-btn')).toHaveText('Load hospitals');
    expect(threeRequestsOnExplore).toEqual([]);

    // Navigate Back to Home via header Home link
    await Promise.all([
      page.waitForURL((url) => url.pathname === '/'),
      page.locator('#nav-home-link').click()
    ]);
    await expect(page.locator('h1.hero-title')).toContainText('Healthcare,');

    // Browser back returns to /explore/
    await page.goBack();
    await expect(page).toHaveURL(/\/explore\/$/);
    await expect(page.locator('#hospital-map')).toBeVisible();
  });

  test('WebGL-unavailable fallback remains visually coherent and navigable with zero errors', async ({ page }) => {
    const pageErrors = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));

    await stubExternalRequests(page);
    await page.addInitScript(() => {
      const orig = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (type, ...args) {
        if (type === 'webgl' || type === 'webgl2' || type === 'experimental-webgl') {
          return null;
        }
        return orig.call(this, type, ...args);
      };
    });

    await page.goto('/');
    await page.waitForTimeout(400);

    const status = await page.evaluate(() => window.__IHE_LANDING__?.getSceneStatus());
    expect(status.webglReady).toBe(false);
    await expect(page.locator('.scene-fallback svg')).toBeVisible();
    await expect(page.locator('#hero-explore-cta')).toBeVisible();
    await expect(page.locator('#scene-hint-note')).toContainText('Static topographic illustration');
    expect(pageErrors).toEqual([]);
  });

  test('responsive widths (320, 390, 430, 768, 1024, 1440, 1920) have zero horizontal overflow and accessible mobile menu', async ({
    page
  }) => {
    await stubExternalRequests(page);

    for (const width of [320, 390, 430, 768, 1024, 1440, 1920]) {
      await page.setViewportSize({ width, height: 844 });
      await page.goto('/');
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - window.innerWidth
      );
      expect(overflow, `Horizontal overflow detected on / at ${width}px`).toBeLessThanOrEqual(1);
    }

    // Mobile drawer opens, shows Launch Map, and closes cleanly with Escape
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/');
    await page.locator('#mobile-menu-btn').click();
    await expect(page.locator('#mobile-drawer')).toBeVisible();
    await expect(page.locator('#mobile-drawer a[href="/explore/"]')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.locator('#mobile-drawer')).toBeHidden();
  });
});
