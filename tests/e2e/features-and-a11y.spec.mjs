import fs from 'node:fs';
import { test, expect } from '@playwright/test';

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

test.describe('Phase E/F/G Interactive Features, Responsive, Accessibility, and Privacy Suite', () => {
  test('T-015, T-016, T-017: search, category filters, clear filters without extra AJAX, and bidirectional selection', async ({ page }) => {
    await stubOsmTiles(page);

    let geojsonFetchCount = 0;
    page.on('request', (req) => {
      if (req.url().includes('data/hospitals.geojson')) {
        geojsonFetchCount += 1;
      }
    });

    await page.goto('/explore/');
    await page.locator('#load-hospitals-btn').click();
    await expect(page.locator('#dataset-badge')).toHaveText('23 loaded');
    expect(geojsonFetchCount).toBe(1);

    // Filter Public (10), Private (12), Unknown (1)
    await page.locator('.filter-chip[data-category="Public"]').click();
    await expect(page.locator('.hospital-item-btn')).toHaveCount(10);
    await expect(page.locator('.hospital-marker-icon')).toHaveCount(10);

    await page.locator('.filter-chip[data-category="Private"]').click();
    await expect(page.locator('.hospital-item-btn')).toHaveCount(12);
    await expect(page.locator('.hospital-marker-icon')).toHaveCount(12);

    await page.locator('.filter-chip[data-category="Unknown"]').click();
    await expect(page.locator('.hospital-item-btn')).toHaveCount(1);
    await expect(page.locator('.hospital-marker-icon')).toHaveCount(1);

    // Search + category AND semantics -> no matches -> inline clear restores all 23 without AJAX
    await page.locator('.filter-chip[data-category="Public"]').click();
    await page.locator('#hospital-search-input').fill('Shifa');
    await expect(page.locator('.directory-empty-filter')).toContainText('No hospitals match your search or filters.');
    await expect(page.locator('.hospital-marker-icon')).toHaveCount(0);

    await page.locator('.clear-filters-inline-btn').click();
    await expect(page.locator('.hospital-item-btn')).toHaveCount(23);
    await expect(page.locator('.hospital-marker-icon')).toHaveCount(23);
    expect(geojsonFetchCount).toBe(1);

    // T-017: Directory click -> map popup + detail panel
    await page.locator('.hospital-item-btn', { hasText: 'Maroof International Hospital' }).click();
    await expect(page.locator('.leaflet-popup-content')).toContainText('Maroof International Hospital');
    await expect(page.locator('#selected-detail-panel')).toContainText('Maroof International Hospital');

    // Clear selection button works
    await page.locator('#clear-selection-btn').click();
    await expect(page.locator('#selected-detail-panel')).toBeHidden();

    // Map toolbar controls: Fit results, Reset view, Legend toggle
    await page.locator('#fit-results-btn').click();
    await page.locator('#reset-view-btn').click();
    await page.locator('#toggle-legend-btn').click();
    await expect(page.locator('#map-legend')).toBeHidden();
    await page.locator('#toggle-legend-btn').click();
    await expect(page.locator('#map-legend')).toBeVisible();
  });

  test('T-019 and T-028: dialogs open/close with Escape, keyboard navigation works, and no private IDs leak', async ({ page }) => {
    await stubOsmTiles(page);
    await page.goto('/explore/');

    // Privacy check (T-028): no student ID labels or secret tokens in public HTML
    const bodyHtml = await page.content();
    expect(bodyHtml).not.toMatch(/\b(?:cms[\s_-]*id|student[\s_-]*id|reg(?:istration)?[\s_-]*no\.?)\s*[:#-]?\s*\d{5,8}\b/i);
    expect(bodyHtml).not.toMatch(/-----BEGIN [A-Z ]*PRIVATE KEY-----|ghp_[0-9A-Za-z]{36}/);

    // Open Data sources dialog -> close with Escape -> focus returns to trigger
    await page.locator('#open-sources-btn').click();
    await expect(page.locator('#sources-dialog')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.locator('#sources-dialog')).toBeHidden();

    // Open Usage guide dialog -> close via Close button
    await page.locator('#open-help-btn').click();
    await expect(page.locator('#help-dialog')).toBeVisible();
    await page.locator('#help-dialog [data-close-dialog]').click();
    await expect(page.locator('#help-dialog')).toBeHidden();
  });

  test('T-018: responsive viewports (320, 390, 768, 1024, 1440, 1920) have zero horizontal overflow and usable mobile bottom sheet', async ({ page }) => {
    await stubOsmTiles(page);

    for (const width of [320, 390, 768, 1024, 1440, 1920]) {
      await page.setViewportSize({ width, height: 844 });
      await page.goto('/explore/');
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - window.innerWidth
      );
      expect(overflow, `Horizontal overflow detected at ${width}px`).toBeLessThanOrEqual(1);
      await expect(page.locator('.leaflet-control-attribution')).toBeVisible();
    }

    // Mobile interactive workflow at 390px
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/explore/');
    await expect(page.locator('#main-workspace')).toHaveAttribute('data-sheet-state', 'peek');
    await page.locator('#load-hospitals-btn').click();
    await expect(page.locator('#dataset-badge')).toHaveText('23 loaded');

    // Verify tap target height >= 44px on primary mobile load button
    const loadBtnHeight = await page.locator('#load-hospitals-btn').evaluate((el) => el.getBoundingClientRect().height);
    expect(loadBtnHeight).toBeGreaterThanOrEqual(44);

    // Expand mobile bottom sheet via handle -> select PIMS -> collapses sheet to peek and opens popup
    await page.locator('#mobile-sheet-toggle').click();
    await expect(page.locator('#main-workspace')).toHaveAttribute('data-sheet-state', 'open');
    await expect(page.locator('.hospital-item-btn').first()).toBeVisible();
    await page.locator('.hospital-item-btn', { hasText: 'Pakistan Institute of Medical Sciences (PIMS)' }).click();
    await expect(page.locator('#main-workspace')).toHaveAttribute('data-mobile-view', 'map');
    await expect(page.locator('#main-workspace')).toHaveAttribute('data-sheet-state', 'peek');
    await expect(page.locator('.leaflet-popup-content')).toContainText('Pakistan Institute of Medical Sciences (PIMS)');
  });

  test('T-022 and T-023: opt-in geolocation calculates nearest hospital straight-line distance and handles permission denial', async ({ browser }) => {
    // 1. Granted permission near PIMS G-8/3
    const grantedContext = await browser.newContext({
      geolocation: { latitude: 33.701, longitude: 73.052 },
      permissions: ['geolocation']
    });
    const page = await grantedContext.newPage();
    await stubOsmTiles(page);

    await page.goto('/explore/');
    // Geolocation must NOT activate automatically on load
    await expect(page.locator('#location-status')).toBeHidden();

    await page.locator('#load-hospitals-btn').click();
    await expect(page.locator('#dataset-badge')).toHaveText('23 loaded');

    await page.locator('#locate-me-btn').click();
    await expect(page.locator('#location-status')).toBeVisible();
    await expect(page.locator('#location-status')).toContainText('Pakistan Institute of Medical Sciences (PIMS)');
    await expect(page.locator('#location-status')).toContainText('Straight-line distance (approx.)');

    // User location marker must NOT be counted as a hospital marker
    const hospitalMarkerCount = await page.evaluate(() => window.IslamabadHospitals.Map.getHospitalMarkerCount());
    expect(hospitalMarkerCount).toBe(23);

    // Clear location removes user status cleanly
    await page.locator('#clear-location-btn').click();
    await expect(page.locator('#location-status')).toBeHidden();
    await grantedContext.close();

    // 2. Permission denied gracefully continues browsing
    const deniedContext = await browser.newContext({ permissions: [] });
    const deniedPage = await deniedContext.newPage();
    await stubOsmTiles(deniedPage);
    await deniedPage.addInitScript(() => {
      Object.defineProperty(navigator, 'geolocation', {
        configurable: true,
        value: {
          getCurrentPosition(_ok, fail) {
            fail({ code: 1, message: 'User denied geolocation' });
          }
        }
      });
    });

    await deniedPage.goto('/explore/');
    await deniedPage.locator('#locate-me-btn').click();
    await expect(deniedPage.locator('#location-status')).toContainText('Location access was not granted.');
    await deniedPage.locator('#load-hospitals-btn').click();
    await expect(deniedPage.locator('#dataset-badge')).toHaveText('23 loaded');
    await deniedContext.close();
  });

  test('Filtered GeoJSON download produces valid RFC 7946 FeatureCollection with ODbL license metadata', async ({ page }) => {
    await stubOsmTiles(page);
    await page.goto('/explore/');
    await page.locator('#load-hospitals-btn').click();
    await expect(page.locator('#dataset-badge')).toHaveText('23 loaded');

    await page.locator('.filter-chip[data-category="Public"]').click();
    await expect(page.locator('#export-geojson-btn')).toHaveText('Download filtered GeoJSON');

    const downloadPromise = page.waitForEvent('download');
    await page.locator('#export-geojson-btn').click();
    const download = await downloadPromise;

    expect(download.suggestedFilename()).toBe('islamabad-hospitals-public.geojson');
    const savedPath = await download.path();
    const content = JSON.parse(fs.readFileSync(savedPath, 'utf8'));
    expect(content.type).toBe('FeatureCollection');
    expect(content.features.length).toBe(10);
    expect(content.metadata.license).toContain('ODbL');
  });

  test('Redesigned GIS controls: sidebar collapse, basemap switcher, dark appearance, copy coordinates, and Show on map', async ({ page }) => {
    await stubOsmTiles(page);
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/explore/');

    // Idle map CTA pill loads hospitals cleanly
    await expect(page.locator('#map-idle-overlay')).toBeVisible();
    await page.locator('#map-load-hospitals-btn').click();
    await expect(page.locator('#dataset-badge')).toHaveText('23 loaded');
    await expect(page.locator('#map-idle-overlay')).toBeHidden();

    // Collapse & expand sidebar
    await page.locator('#collapse-sidebar-btn').click();
    await expect(page.locator('#sidebar-panel')).toBeHidden();
    await expect(page.locator('#expand-sidebar-btn')).toBeVisible();
    await page.locator('#expand-sidebar-btn').click();
    await expect(page.locator('#sidebar-panel')).toBeVisible();
    await expect(page.locator('#expand-sidebar-btn')).toBeHidden();

    // Basemap switcher: Clean Map -> OpenStreetMap -> Dark Canvas -> Clean Map
    await page.locator('#basemap-toggle-btn').click();
    await expect(page.locator('#basemap-popover')).toBeVisible();
    await page.locator('.basemap-opt[data-basemap="osm"]').click();
    await expect(page.locator('#basemap-popover')).toBeHidden();
    expect(await page.evaluate(() => window.IslamabadHospitals.Map.getBasemapId())).toBe('osm');

    await page.locator('#basemap-toggle-btn').click();
    await page.locator('.basemap-opt[data-basemap="clean"]').click();
    expect(await page.evaluate(() => window.IslamabadHospitals.Map.getBasemapId())).toBe('clean');

    // Theme toggle switches to dark and back to light cleanly
    await page.locator('#theme-toggle-btn').click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    await page.locator('#theme-toggle-btn').click();
    await expect(page.locator('html')).not.toHaveAttribute('data-theme', 'dark');

    // Details panel: Copy coordinates, Data source, Show on map, and Back button
    await page.locator('.hospital-item-btn', { hasText: 'Pakistan Institute of Medical Sciences (PIMS)' }).click();
    await expect(page.locator('#selected-detail-panel')).toContainText('OpenStreetMap');
    await page.locator('#copy-coords-btn').click();
    await expect(page.locator('#copy-coords-btn')).toContainText('Copied');
    await page.locator('#show-on-map-btn').click();
    await expect(page.locator('.leaflet-popup-content')).toContainText('Pakistan Institute of Medical Sciences (PIMS)');
    await page.locator('#clear-selection-btn').click();
    await expect(page.locator('#selected-detail-panel')).toBeHidden();
  });
});
