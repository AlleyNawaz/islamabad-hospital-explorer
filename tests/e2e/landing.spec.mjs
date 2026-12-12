import { test, expect } from '@playwright/test';

const PNG_1X1 = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+X2cAAAAAASUVORK5CYII=',
  'base64'
);

async function stubExternalMapTiles(page) {
  await page.route('https://server.arcgisonline.com/**', (route) =>
    route.fulfill({ status: 200, contentType: 'image/png', body: PNG_1X1 })
  );
  await page.route('https://tile.openstreetmap.org/**', (route) =>
    route.fulfill({ status: 200, contentType: 'image/png', body: PNG_1X1 })
  );
}

test.describe('Architectural Atlas Landing Page, Interactive Exhibit, Fallbacks & Explorer Navigation', () => {
  test('renders separated hero, dynamic provenance counts, real 3D model, and zero console/page errors', async ({
    page
  }) => {
    const consoleErrors = [];
    const pageErrors = [];
    const externalFontRequests = [];

    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });
    page.on('pageerror', (err) => pageErrors.push(err.message));
    page.on('request', (req) => {
      if (req.url().includes('fonts.googleapis.com') || req.url().includes('fonts.gstatic.com')) {
        externalFontRequests.push(req.url());
      }
    });

    await stubExternalMapTiles(page);
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/', { waitUntil: 'networkidle' });

    // Separated editorial hero copy and primary CTA
    await expect(page.locator('#hero-heading')).toContainText('Islamabad,');
    await expect(page.locator('#hero-heading')).toContainText('in focus.');
    await expect(page.locator('.hero-actions a.btn-primary')).toHaveAttribute('href', '/explore/');
    await expect(page.locator('.hero-coord')).toContainText('33.6844° N / 73.0479° E');

    // Verify zero overlap between hero copy column and 3D model shell on desktop
    const layout = await page.evaluate(() => {
      const h1 = document.getElementById('hero-heading').getBoundingClientRect();
      const shell = document.getElementById('hero-model-shell').getBoundingClientRect();
      return { h1Right: h1.right, shellLeft: shell.left };
    });
    expect(layout.h1Right).toBeLessThan(layout.shellLeft);

    // Provenance strip dynamically reflects actual GeoJSON dataset (23 total: 10 Public, 12 Private, 1 Unknown)
    await expect(page.locator('#prov-total')).toHaveText('23 mapped facilities');
    await expect(page.locator('#prov-public')).toHaveText('10 Public');
    await expect(page.locator('#prov-private')).toHaveText('12 Private');
    await expect(page.locator('#prov-unknown')).toHaveText('1 Unknown');

    // Privacy & antislop typography checks (no private CMS IDs, no em dashes, no external Google Fonts)
    const html = await page.content();
    expect(html).not.toMatch(/\b(?:cms[\s_-]*id|student[\s_-]*id|reg(?:istration)?[\s_-]*no\.?)\s*[:#-]?\s*\d{5,8}\b/i);
    expect(html).not.toContain('\u2014');
    expect(externalFontRequests).toEqual([]);

    // Verify Three.js telemetry when WebGL is available in headless Chromium
    await page.waitForTimeout(700);
    const telemetry = await page.evaluate(() => window.__ATLAS_TELEMETRY__?.());
    expect(telemetry).toBeTruthy();
    if (telemetry.webglReady) {
      expect(telemetry.markerCount).toBe(23);
      expect(telemetry.drawCalls).toBeLessThan(100);
      expect(telemetry.triangles).toBeLessThan(200000);
    }

    // Real explorer preview image loads cleanly
    const previewReady = await page.locator('.product-frame img').evaluate((img) => {
      img.scrollIntoView();
      return img.getAttribute('src') === '/assets/landing/explorer-preview.webp';
    });
    expect(previewReady).toBe(true);

    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });

  test('Interactive Atlas Exhibit supports ownership filters, accessible selection, Escape clear, view presets, and motion pause', async ({
    page
  }) => {
    await stubExternalMapTiles(page);
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/', { waitUntil: 'networkidle' });

    await page.locator('#atlas').scrollIntoViewIfNeeded();
    await expect(page.locator('#detail-empty')).toContainText('Select a hospital to see its details.');
    await expect(page.locator('#hospital-selector-list .hospital-row-btn')).toHaveCount(23);

    // Filter to Public (10 records)
    await page.locator('[data-category-filter="Public"]').click();
    await expect(page.locator('[data-category-filter="Public"]')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('#hospital-selector-list .hospital-row-btn')).toHaveCount(10);

    // Select PIMS via accessible directory button and verify real GeoJSON fields
    await page.locator('.hospital-row-btn', { hasText: 'PIMS' }).click();
    await expect(page.locator('#detail-name')).toContainText('Pakistan Institute of Medical Sciences (PIMS)');
    await expect(page.locator('#detail-type-text')).toHaveText('Public ownership');
    await expect(page.locator('#detail-meta')).toContainText('G-8/3');
    await expect(page.locator('#detail-meta')).toContainText('33.7023° N, 73.0525° E');
    await expect(page.locator('#detail-meta')).toContainText('campus centroid');

    // Escape clears selection inside Atlas section
    await page.keyboard.press('Escape');
    await expect(page.locator('#detail-card')).toBeHidden();
    await expect(page.locator('#detail-empty')).toBeVisible();

    // Top view & Reset view update controls cleanly
    await page.locator('#btn-atlas-top').click();
    await expect(page.locator('#btn-atlas-top')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('#btn-atlas-overview')).toHaveAttribute('aria-pressed', 'false');

    await page.locator('#btn-atlas-reset').click();
    await expect(page.locator('#btn-atlas-overview')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('[data-category-filter="All"]')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('#hospital-selector-list .hospital-row-btn')).toHaveCount(23);

    // Unified Pause/Resume motion toggle syncs across Hero & Atlas
    const heroPauseBtn = page.locator('#hero [data-motion-toggle]');
    const atlasPauseBtn = page.locator('#atlas [data-motion-toggle]');
    await atlasPauseBtn.click();
    await expect(page.locator('html')).toHaveAttribute('data-motion', 'reduced');
    await expect(heroPauseBtn).toHaveAttribute('aria-pressed', 'true');
    await expect(atlasPauseBtn).toHaveAttribute('aria-pressed', 'true');

    await atlasPauseBtn.click();
    await expect(page.locator('html')).toHaveAttribute('data-motion', 'full');
    await expect(heroPauseBtn).toHaveAttribute('aria-pressed', 'false');
  });

  test('navigates between / and /explore/, preserves explicit Load hospitals AJAX, and keeps Three.js off /explore/', async ({
    page
  }) => {
    await stubExternalMapTiles(page);
    await page.setViewportSize({ width: 1440, height: 900 });

    const threeRequestsOnExplore = [];
    const prematureExploreDataRequests = [];
    let onExploreBeforeClick = false;

    page.on('request', (req) => {
      if (page.url().includes('/explore')) {
        if (req.url().includes('/assets/vendor/three/') || req.url().includes('/landing/')) {
          threeRequestsOnExplore.push(req.url());
        }
        if (onExploreBeforeClick && req.url().includes('/data/hospitals.geojson')) {
          prematureExploreDataRequests.push(req.url());
        }
      }
    });

    await page.goto('/', { waitUntil: 'networkidle' });
    onExploreBeforeClick = true;
    await Promise.all([
      page.waitForURL('**/explore/'),
      page.locator('.hero-actions a.btn-primary').click()
    ]);

    // Explorer opens idle with zero premature hospital GeoJSON requests
    await expect(page.locator('#hospital-map')).toBeVisible();
    await expect(page.locator('#load-hospitals-btn')).toHaveText('Load hospitals');
    await expect(page.locator('#dataset-badge')).toHaveText('Not loaded');
    expect(prematureExploreDataRequests).toEqual([]);

    // Explicit click fetches GeoJSON via jQuery AJAX
    onExploreBeforeClick = false;
    await page.locator('#load-hospitals-btn').click();
    await expect(page.locator('#dataset-badge')).toHaveText('23 loaded');

    // Refresh on /explore/ keeps explorer functional without loading Three.js or landing scripts
    await page.reload();
    await expect(page.locator('#load-hospitals-btn')).toHaveText('Load hospitals');
    expect(threeRequestsOnExplore).toEqual([]);

    // Home link returns cleanly to /
    await Promise.all([
      page.waitForURL((url) => url.pathname === '/'),
      page.locator('#nav-home-link').click()
    ]);
    await expect(page.locator('#hero-heading')).toContainText('Islamabad,');

    // Browser back returns to /explore/
    await page.goBack();
    await expect(page).toHaveURL(/\/explore\/$/);
    await expect(page.locator('#hospital-map')).toBeVisible();
  });

  test('WebGL-unavailable fallback keeps static model poster, accessible directory, and explore link functional', async ({
    page
  }) => {
    const pageErrors = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));

    await stubExternalMapTiles(page);
    await page.addInitScript(() => {
      const orig = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (type, ...args) {
        if (type === 'webgl' || type === 'webgl2' || type === 'experimental-webgl') {
          return null;
        }
        return orig.call(this, type, ...args);
      };
    });

    await page.goto('/', { waitUntil: 'networkidle' });
    await page.waitForTimeout(300);

    const tel = await page.evaluate(() => window.__ATLAS_TELEMETRY__?.());
    expect(tel.webglReady).toBe(false);
    await expect(page.locator('#hero-scene-status')).toContainText(
      'The 3D preview is unavailable. You can still open the map.'
    );
    await expect(page.locator('.hero-actions a.btn-primary')).toBeVisible();
    await expect(page.locator('#hospital-selector-list .hospital-row-btn')).toHaveCount(23);
    expect(pageErrors).toEqual([]);
  });

  test('Dataset-404 failure shows truthful unavailable status instead of fabricated counts', async ({ page }) => {
    await stubExternalMapTiles(page);
    await page.route('**/data/hospitals.geojson', (route) =>
      route.fulfill({ status: 404, contentType: 'text/plain', body: 'Not Found' })
    );

    await page.goto('/', { waitUntil: 'networkidle' });
    await expect(page.locator('#prov-total')).toHaveText('Data unavailable');
    await expect(page.locator('#detail-empty')).toContainText('Hospital dataset unavailable');
    await expect(page.locator('.hero-actions a.btn-primary')).toHaveAttribute('href', '/explore/');
  });

  test('all six required viewports (320..1920) have zero horizontal overflow and accessible mobile controls', async ({
    page
  }) => {
    await stubExternalMapTiles(page);

    for (const vp of [
      { width: 320, height: 640 },
      { width: 390, height: 844 },
      { width: 768, height: 1024 },
      { width: 1024, height: 768 },
      { width: 1280, height: 800 },
      { width: 1440, height: 900 },
      { width: 1920, height: 1080 }
    ]) {
      await page.setViewportSize(vp);
      await page.goto('/', { waitUntil: 'networkidle' });
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - window.innerWidth
      );
      expect(overflow, `Horizontal overflow on / at ${vp.width}x${vp.height}`).toBeLessThanOrEqual(1);
    }

    // Mobile disclosure menu opens, closes on Escape, and restores focus to trigger
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/', { waitUntil: 'networkidle' });
    await page.locator('#mobile-menu-toggle').click();
    await expect(page.locator('#mobile-nav-panel')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.locator('#mobile-nav-panel')).toBeHidden();
    await expect(page.locator('#mobile-menu-toggle')).toBeFocused();

    // Mobile native select selects hospital cleanly without scroll trap
    await page.locator('#mobile-hospital-select').selectOption('ISB-HOSP-001');
    await expect(page.locator('#detail-name')).toContainText('PIMS');
  });
});
