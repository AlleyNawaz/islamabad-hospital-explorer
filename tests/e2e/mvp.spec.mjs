import fs from 'node:fs';
import path from 'node:path';
import { test, expect } from '@playwright/test';

const FIXTURES_DIR = path.resolve(process.cwd(), 'tests', 'fixtures');
const PNG_1X1 = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+X2cAAAAAASUVORK5CYII=',
  'base64'
);

async function stubOsmTiles(page) {
  await page.route('https://fonts.googleapis.com/**', (route) => route.fulfill({ status: 200, contentType: 'text/css', body: '' }));
  await page.route('https://fonts.gstatic.com/**', (route) => route.abort());
  await page.route('https://server.arcgisonline.com/**', (route) =>
    route.fulfill({ status: 200, contentType: 'image/png', body: PNG_1X1 })
  );
  await page.route('https://tile.openstreetmap.org/**', (route) =>
    route.fulfill({ status: 200, contentType: 'image/png', body: PNG_1X1 })
  );
}

test.describe('Phase D P0 MVP Acceptance Suite (T-001 to T-014, T-020, T-021, T-030)', () => {
  test('T-001, T-003, T-004, T-006, T-007, T-008, T-012: idle startup, explicit AJAX click, markers, popup, and non-duplicating reload', async ({ page }) => {
    const consoleErrors = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') {
        consoleErrors.push(msg.text());
      }
    });

    await stubOsmTiles(page);

    const geojsonRequests = [];
    page.on('request', (req) => {
      if (req.url().includes('hospitals.geojson')) {
        geojsonRequests.push(req);
      }
    });

    await page.goto('/explore/');
    await expect(page.locator('#hospital-map')).toBeVisible();
    await expect(page.locator('#load-hospitals-btn')).toHaveText('Load hospitals');
    await expect(page.locator('#status-text')).toContainText('Load hospital locations to explore the map.');
    await expect(page.locator('.leaflet-control-attribution')).toContainText('OpenStreetMap');

    // T-001: zero premature hospital requests and zero markers before click
    expect(geojsonRequests.length).toBe(0);
    const initialMarkerCount = await page.evaluate(() => window.IslamabadHospitals.Map.getHospitalMarkerCount());
    expect(initialMarkerCount).toBe(0);

    // T-003, T-004, T-008: explicit click triggers real HTTP GET without document reload
    await page.evaluate(() => {
      window.__noReloadSentinel = 'alive';
    });

    const responsePromise = page.waitForResponse(
      (res) => res.url().includes('data/hospitals.geojson') && res.request().method() === 'GET'
    );
    await page.locator('#load-hospitals-btn').click();
    const response = await responsePromise;
    expect(response.status()).toBe(200);

    await expect(page.locator('#dataset-badge')).toHaveText('23 loaded');
    await expect(page.locator('#load-hospitals-btn')).toHaveText('Reload data');
    expect(await page.evaluate(() => window.__noReloadSentinel)).toBe('alive');

    // T-006: marker count equals validated record count (23)
    const markerCount = await page.evaluate(() => window.IslamabadHospitals.Map.getHospitalMarkerCount());
    expect(markerCount).toBe(23);
    await expect(page.locator('.hospital-marker-icon')).toHaveCount(23);
    await expect(page.locator('.hospital-item-btn')).toHaveCount(23);

    // T-007: selecting a hospital opens its popup with real name, category, and address
    await page.locator('.hospital-item-btn', { hasText: 'Pakistan Institute of Medical Sciences (PIMS)' }).click();
    await expect(page.locator('.leaflet-popup-content')).toContainText('Pakistan Institute of Medical Sciences (PIMS)');
    await expect(page.locator('.leaflet-popup-content')).toContainText('Public');
    await expect(page.locator('.leaflet-popup-content')).toContainText('G-8/3');
    await expect(page.locator('#selected-detail-panel')).toBeVisible();

    // T-012: repeated reload must not duplicate markers or directory items
    const reloadPromise = page.waitForResponse((res) => res.url().includes('data/hospitals.geojson'));
    await page.locator('#load-hospitals-btn').click();
    await reloadPromise;
    await expect(page.locator('.hospital-marker-icon')).toHaveCount(23);
    await expect(page.locator('.hospital-item-btn')).toHaveCount(23);
    expect(consoleErrors).toEqual([]);
  });

  test('T-009 and T-013: missing file 404 shows error state and recovers cleanly on retry', async ({ page }) => {
    await stubOsmTiles(page);
    let failOnce = true;

    await page.route('**/data/hospitals.geojson*', (route) => {
      if (failOnce) {
        failOnce = false;
        return route.fulfill({ status: 404, contentType: 'text/plain', body: 'Not Found' });
      }
      return route.continue();
    });

    await page.goto('/explore/');
    await page.locator('#load-hospitals-btn').click();

    await expect(page.locator('#dataset-badge')).toHaveText('Load failed');
    await expect(page.locator('#status-text')).toContainText('Could not load hospital data');
    await expect(page.locator('#retry-load-btn')).toBeVisible();

    // Retry succeeds against real local GeoJSON
    await page.locator('#retry-load-btn').click();
    await expect(page.locator('#dataset-badge')).toHaveText('23 loaded');
    await expect(page.locator('.hospital-marker-icon')).toHaveCount(23);
  });

  test('T-010: malformed JSON triggers parser error safely', async ({ page }) => {
    await stubOsmTiles(page);
    const broken = fs.readFileSync(path.join(FIXTURES_DIR, 'malformed.json'), 'utf8');
    await page.route('**/data/hospitals.geojson*', (route) =>
      route.fulfill({ status: 200, contentType: 'application/json', body: broken })
    );

    await page.goto('/explore/');
    await page.locator('#load-hospitals-btn').click();

    await expect(page.locator('#dataset-badge')).toHaveText('Load failed');
    await expect(page.locator('#status-text')).toContainText('The hospital dataset could not be read.');
    await expect(page.locator('.hospital-marker-icon')).toHaveCount(0);
  });

  test('T-011: structurally invalid GeoJSON (reversed coords) is rejected atomically', async ({ page }) => {
    await stubOsmTiles(page);
    const invalid = fs.readFileSync(path.join(FIXTURES_DIR, 'invalid-schema.geojson'), 'utf8');
    await page.route('**/data/hospitals.geojson*', (route) =>
      route.fulfill({ status: 200, contentType: 'application/json', body: invalid })
    );

    await page.goto('/explore/');
    await page.locator('#load-hospitals-btn').click();

    await expect(page.locator('#dataset-badge')).toHaveText('Load failed');
    await expect(page.locator('#status-text')).toContainText('The hospital dataset could not be read.');
    await expect(page.locator('.hospital-marker-icon')).toHaveCount(0);
  });

  test('T-014: valid empty FeatureCollection renders distinct empty state without errors', async ({ page }) => {
    const pageErrors = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));

    await stubOsmTiles(page);
    const empty = fs.readFileSync(path.join(FIXTURES_DIR, 'empty.geojson'), 'utf8');
    await page.route('**/data/hospitals.geojson*', (route) =>
      route.fulfill({ status: 200, contentType: 'application/json', body: empty })
    );

    await page.goto('/explore/');
    await page.locator('#load-hospitals-btn').click();

    await expect(page.locator('#dataset-badge')).toHaveText('0 loaded');
    await expect(page.locator('#status-text')).toContainText('No hospital locations are available in this dataset.');
    await expect(page.locator('.hospital-marker-icon')).toHaveCount(0);
    expect(pageErrors).toEqual([]);
  });

  test('T-020: tile failure shows separate basemap warning while hospital dataset remains usable', async ({ page }) => {
    await page.route('https://fonts.googleapis.com/**', (route) => route.fulfill({ status: 200, contentType: 'text/css', body: '' }));
    await page.route('https://fonts.gstatic.com/**', (route) => route.abort());
    await page.route('https://server.arcgisonline.com/**', (route) => route.abort('failed'));
    await page.route('https://tile.openstreetmap.org/**', (route) => route.abort('failed'));

    await page.goto('/explore/');
    await expect(page.locator('#tile-warning-banner')).toBeVisible();
    await expect(page.locator('#tile-warning-banner')).toContainText('background map is temporarily unavailable');

    // Dataset still loads normally despite basemap tile errors
    await page.locator('#load-hospitals-btn').click();
    await expect(page.locator('#dataset-badge')).toHaveText('23 loaded');
    await expect(page.locator('.hospital-item-btn')).toHaveCount(23);
  });

  test('T-021: untrusted XSS payloads in GeoJSON render inertly and unsafe javascript: URL is stripped', async ({ page }) => {
    await stubOsmTiles(page);
    const xss = fs.readFileSync(path.join(FIXTURES_DIR, 'xss-fixture.geojson'), 'utf8');
    await page.route('**/data/hospitals.geojson*', (route) =>
      route.fulfill({ status: 200, contentType: 'application/json', body: xss })
    );

    await page.goto('/explore/');
    await page.locator('#load-hospitals-btn').click();

    await expect(page.locator('.hospital-item-btn')).toHaveCount(1);
    await page.locator('.hospital-item-btn').first().click();

    const xssFlag = await page.evaluate(() => Boolean(window.__xssTriggered));
    expect(xssFlag).toBe(false);
    await expect(page.locator('.leaflet-popup-content')).toContainText('<img src=x onerror=');
    await expect(page.locator('.leaflet-popup-content a.popup-link')).toHaveCount(0);
    await expect(page.locator('#selected-detail-panel a.popup-link')).toHaveCount(0);
  });

  test('T-030: refresh failure after initial success retains previous valid markers with stale warning', async ({ page }) => {
    await stubOsmTiles(page);
    let callCount = 0;

    await page.route('**/data/hospitals.geojson*', (route) => {
      callCount += 1;
      if (callCount === 1) {
        return route.continue();
      }
      return route.fulfill({ status: 500, contentType: 'text/plain', body: 'Server Error' });
    });

    await page.goto('/explore/');
    await page.locator('#load-hospitals-btn').click();
    await expect(page.locator('#dataset-badge')).toHaveText('23 loaded');
    await expect(page.locator('.hospital-marker-icon')).toHaveCount(23);

    // Reload fails -> previous 23 markers remain visible with stale warning
    await page.locator('#load-hospitals-btn').click();
    await expect(page.locator('#dataset-badge')).toHaveText('Previously loaded');
    await expect(page.locator('#status-text')).toContainText('Refresh failed. Showing previously loaded hospital locations.');
    await expect(page.locator('.hospital-marker-icon')).toHaveCount(23);
    await expect(page.locator('#retry-load-btn')).toBeVisible();
  });
});
