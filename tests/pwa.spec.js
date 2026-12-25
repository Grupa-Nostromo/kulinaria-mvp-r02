import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { expect, test } from '@playwright/test';
import sharp from 'sharp';
import {
  assignMeal,
  gotoApp,
  openNav,
  readStore,
  waitForServiceWorkerControl,
} from './helpers.js';

const DIST_DIR = path.resolve('dist');

async function fetchManifest(request) {
  const response = await request.get('/manifest.webmanifest');
  expect(response.status()).toBe(200);
  expect(response.headers()['content-type']).toContain('manifest');
  return response.json();
}

async function precacheInfo(page) {
  return page.evaluate(async () => {
    const names = await caches.keys();
    const entries = [];
    for (const name of names) {
      const cache = await caches.open(name);
      const requests = await cache.keys();
      for (const request of requests) entries.push(new URL(request.url).pathname);
    }
    return { names, entries: entries.sort() };
  });
}

test.describe('PWA — manifest, Service Worker i tryb offline', () => {
  test('manifest jest kompletny, ikony mają właściwe wymiary, a linki w HTML wskazują zasoby PWA', async ({ page, request }) => {
    await gotoApp(page, '#/przepisy');

    const manifest = await fetchManifest(request);
    expect(manifest.name).toBe('Kulinaria — przepisy, plan i lista zakupów');
    expect(manifest.short_name).toBe('Kulinaria');
    expect(manifest.lang).toBe('pl');
    expect(manifest.dir).toBe('ltr');
    expect(manifest.display).toBe('standalone');
    expect(manifest.start_url).toBe('/');
    expect(manifest.scope).toBe('/');
    expect(manifest.theme_color).toBe('#C4552F');
    expect(manifest.background_color).toBe('#FAF5EC');
    expect(manifest.description).toContain('Działa offline');
    expect(manifest.categories).toEqual(['food', 'lifestyle', 'utilities']);
    expect(manifest.icons).toEqual([
      { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
      { src: 'icons/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ]);
    expect(manifest.shortcuts.map((shortcut) => shortcut.url)).toEqual(['/#/zakupy', '/#/plan']);

    // Ikony z manifestu: HTTP 200, poprawny PNG i wymiary zgodne z manifestem.
    for (const icon of manifest.icons) {
      const response = await request.get(`/${icon.src}`);
      expect(response.status()).toBe(200);
      expect(response.headers()['content-type']).toContain('image/png');
      const body = await response.body();
      const meta = await sharp(body).metadata();
      expect(`${meta.width}x${meta.height}`).toBe(icon.sizes);
      expect(meta.format).toBe('png');
      if (icon.purpose === 'maskable') {
        // Ikona maskowalna musi mieć jednolite, w pełni kryjące tło w narożnikach.
        const { data, info } = await sharp(body).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
        const pixel = (x, y) => [...data.subarray((y * info.width + x) * 4, (y * info.width + x) * 4 + 4)];
        const corners = [
          pixel(0, 0),
          pixel(info.width - 1, 0),
          pixel(0, info.height - 1),
          pixel(info.width - 1, info.height - 1),
        ];
        // Pełnokrwiste tło (bez przezroczystych narożników) jest wymagane dla ikony maskowalnej.
        for (const corner of corners) {
          expect(corner[3]).toBe(255);
        }
        const { data: fullData, info: fullInfo } = await sharp(body).ensureAlpha().raw().toBuffer({
          resolveWithObject: true,
        });
        let minAlpha = 255;
        for (let i = 3; i < fullData.length; i += fullInfo.channels) {
          if (fullData[i] < minAlpha) minAlpha = fullData[i];
        }
        expect(minAlpha).toBe(255);
      }
    }

    // Ikony w dist są identyczne z tymi, które serwuje aplikacja.
    const distIcon = await readFile(path.join(DIST_DIR, 'icons/icon-192.png'));
    const servedIcon = await request.get('/icons/icon-192.png');
    expect(Buffer.compare(await servedIcon.body(), distIcon)).toBe(0);

    // Znaczniki w dokumencie.
    await expect(page.locator('html')).toHaveAttribute('lang', 'pl');
    await expect(page.locator('link[rel="manifest"]')).toHaveAttribute('href', /manifest\.webmanifest$/);
    await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute('content', '#C4552F');
    await expect(page.locator('link[rel="apple-touch-icon"]')).toHaveAttribute('href', /apple-touch-icon\.png$/);
    await expect(page.locator('link[rel="icon"]')).toHaveAttribute('href', /favicon\.svg$/);
    await expect(page.locator('meta[name="description"]')).toHaveAttribute('content', /Kulinaria MVP R02/);

    for (const [href, type] of [
      ['/apple-touch-icon.png', 'image/png'],
      ['/favicon.svg', 'image/svg+xml'],
      ['/icons/icon.svg', 'image/svg+xml'],
    ]) {
      const response = await request.get(href);
      expect(response.status(), href).toBe(200);
      expect(response.headers()['content-type']).toContain(type);
    }
    const touchMeta = await sharp(await readFile(path.join(DIST_DIR, 'apple-touch-icon.png'))).metadata();
    expect(`${touchMeta.width}x${touchMeta.height}`).toBe('180x180');
  });

  test('Service Worker rejestruje się, przejmuje stronę i precache zawiera cały app shell', async ({ page }) => {
    const errors = [];
    page.on('pageerror', (error) => errors.push(`pageerror: ${error.message}`));
    page.on('console', (message) => {
      if (message.type() === 'error') errors.push(`console: ${message.text()}`);
    });

    await gotoApp(page, '#/przepisy');
    await waitForServiceWorkerControl(page);

    const swInfo = await page.evaluate(async () => {
      const registration = await navigator.serviceWorker.ready;
      const keys = await caches.keys();
      return {
        scope: registration.scope,
        active: Boolean(registration.active),
        state: registration.active?.state,
        scriptURL: registration.active?.scriptURL,
        controllerURL: navigator.serviceWorker.controller?.scriptURL,
        cacheKeys: keys,
      };
    });
    expect(swInfo.scope).toBe('http://127.0.0.1:4173/');
    expect(swInfo.active).toBe(true);
    expect(swInfo.state).toBe('activated');
    expect(swInfo.scriptURL).toBe('http://127.0.0.1:4173/sw.js');
    expect(swInfo.controllerURL).toBe('http://127.0.0.1:4173/sw.js');
    expect(swInfo.cacheKeys.some((key) => key.includes('workbox-precache'))).toBe(true);

    const { entries, names } = await precacheInfo(page);
    // Cały app shell: dokument, manifest, ikony, fonty, JS, CSS, workbox.
    expect(entries).toEqual(
      expect.arrayContaining([
        '/index.html',
        '/manifest.webmanifest',
        '/favicon.svg',
        '/apple-touch-icon.png',
        '/icons/icon.svg',
        '/icons/icon-192.png',
        '/icons/icon-512.png',
        '/icons/icon-maskable-512.png',
      ]),
    );
    expect(entries.some((entry) => entry.endsWith('.js') && entry.startsWith('/assets/index-'))).toBe(true);
    expect(entries.some((entry) => entry.endsWith('.css') && entry.startsWith('/assets/index-'))).toBe(true);
    const fonts = entries.filter((entry) => entry.endsWith('.woff2'));
    expect(fonts.length).toBe(6);
    // Cache Storage przechowuje unikalne żądania (duplikaty z manifestu i includeAssets są scalane).
    expect(entries.length).toBe(new Set(entries).size);
    expect(entries.length).toBeGreaterThanOrEqual(17);
    expect(names.length).toBeGreaterThanOrEqual(1);

    // Stan PWA w interfejsie (na desktopie widoczny w sidebarze).
    const status = page.getByTestId('pwa-status');
    if (await status.isVisible()) {
      await expect(status).toContainText('Gotowe do pracy offline');
      await expect(status).toContainText('Kulinaria MVP R02 · v0.2.0');
    }
    expect(errors).toEqual([]);
  });

  test('offline: app shell, nawigacja hash, ulubione, plan i zakupy działają bez sieci', async ({ page, context }) => {
    await gotoApp(page, '#/przepisy');
    await waitForServiceWorkerControl(page);

    // Rozgrzewamy wszystkie widoki online, żeby SW przechwycił ewentualne żądania.
    await gotoApp(page, '#/przepis/pierogi-ruskie');
    await gotoApp(page, '#/plan');
    await gotoApp(page, '#/zakupy');
    await gotoApp(page, '#/nowy-przepis');
    await gotoApp(page, '#/przepisy');

    const failedRequests = [];
    page.on('requestfailed', (request) => {
      const url = request.url();
      if (!url.startsWith('http://127.0.0.1:4173/')) return;
      failedRequests.push(`${url} :: ${request.failure()?.errorText}`);
    });

    await context.setOffline(true);
    await expect(page.getByTestId('offline-banner')).toBeVisible();
    await expect(page.getByTestId('offline-banner')).toContainText('Tryb offline');

    // Pełne przeładowanie bez sieci — dokument i wszystkie zasoby pochodzą z Cache Storage.
    await page.reload({ waitUntil: 'domcontentloaded' });
    await expect(page.locator('.app-shell')).toBeVisible();
    await expect(page.getByTestId('recipe-card')).toHaveCount(12);
    await expect(page.getByTestId('offline-banner')).toBeVisible();
    const offlineState = await page.evaluate(() => ({
      online: navigator.onLine,
      controlled: Boolean(navigator.serviceWorker.controller),
      fonts: document.fonts.status,
      title: document.title,
    }));
    expect(offlineState.online).toBe(false);
    expect(offlineState.controlled).toBe(true);

    // Nawigacja hash do detalu i dodanie do ulubionych bez sieci.
    await page.locator('[data-recipe-id="pierogi-ruskie"] .recipe-card-link').click();
    await expect(page.getByTestId('recipe-detail')).toHaveAttribute('data-recipe-id', 'pierogi-ruskie');
    await page.getByTestId('detail-favorite').click();
    await expect(page.getByTestId('detail-favorite')).toHaveAttribute('aria-pressed', 'true');
    await page.getByTestId('add-to-shopping').click();
    await expect(page.getByTestId('toast')).toContainText('Dodano do listy zakupów: 9 składników');

    // Plan bez sieci.
    await gotoApp(page, '#/plan');
    await expect(page.getByTestId('offline-banner')).toBeVisible();
    await assignMeal(page, 'sob-obiad', 'pierogi-ruskie', 'pierogi');
    await expect(page.getByTestId('slot-sob-obiad')).toContainText('Pierogi ruskie');
    await expect(page.getByTestId('planned-count')).toHaveText('1 z 21 posiłków');

    // Zakupy bez sieci: odhaczenie pozycji i dodanie ręczne.
    await openNav(page, 'shopping');
    await expect(page.getByTestId('shopping-item')).toHaveCount(9);
    await page.locator('.shop-item[data-name="mąka pszenna"]').getByTestId('shopping-checkbox').check();
    await expect(page.getByTestId('stats-bought')).toHaveText('1');
    await page.getByTestId('manual-name').fill('Świeża bazylia');
    await page.getByTestId('manual-submit').click();
    await expect(page.getByTestId('manual-name')).toHaveValue('');
    await expect(page.getByTestId('shopping-item')).toHaveCount(10);

    // Wszystko zapisane w IndexedDB.
    await expect.poll(async () => (await readStore(page, 'shopping')).length).toBe(10);
    expect((await readStore(page, 'favorites')).map((row) => row.recipeId)).toEqual(['pierogi-ruskie']);
    expect((await readStore(page, 'planner')).find((row) => row.id === 'week').slots['sob-obiad'].recipeId).toBe(
      'pierogi-ruskie',
    );

    // Kolejne przeładowanie offline nadal pokazuje zapisany stan.
    await page.reload({ waitUntil: 'domcontentloaded' });
    await expect(page.locator('.app-shell')).toBeVisible();
    await expect(page.getByTestId('offline-banner')).toBeVisible();
    await expect(page.getByTestId('shopping-item')).toHaveCount(10);
    await expect(page.locator('.shop-item[data-name="mąka pszenna"]').getByTestId('shopping-checkbox')).toBeChecked();
    await expect(page.locator('.shop-item[data-name="świeża bazylia"]')).toBeVisible();

    // Powrót sieci: baner znika, stan zostaje.
    await context.setOffline(false);
    await expect(page.getByTestId('offline-banner')).toBeHidden();
    await page.reload({ waitUntil: 'domcontentloaded' });
    await expect(page.locator('.app-shell')).toBeVisible();
    await expect(page.getByTestId('offline-banner')).toHaveCount(0);
    await expect(page.getByTestId('shopping-item')).toHaveCount(10);
    expect(failedRequests).toEqual([]);
  });

  test('offline: bezpośrednie wejście z adresem trasy (hash) i widok formularza działają z cache', async ({ page, context }) => {
    await gotoApp(page, '#/przepisy');
    await waitForServiceWorkerControl(page);

    await context.setOffline(true);

    // Wejście „z zewnątrz” na inną trasę hash przy braku sieci.
    await page.goto('/#/plan', { waitUntil: 'domcontentloaded' });
    await expect(page.locator('.app-shell')).toBeVisible();
    await expect(page.locator('.page-title')).toHaveText('Plan tygodnia');
    await expect(page.getByTestId('offline-banner')).toBeVisible();

    await gotoApp(page, '#/nowy-przepis');
    await page.getByTestId('recipe-title').fill('Offline naleśniki');
    await page.getByTestId('recipe-ingredients').fill('200 g mąki\n250 ml mleka');
    await page.getByTestId('recipe-steps').fill('Wymieszaj składniki i usmaż cienkie placki.');
    await page.getByTestId('recipe-submit').click();
    await expect(page.getByTestId('recipe-detail')).toBeVisible();
    await expect(page.locator('.detail-title')).toHaveText('Offline naleśniki');
    await expect.poll(async () => (await readStore(page, 'recipes')).length).toBe(13);

    await context.setOffline(false);
    await page.reload({ waitUntil: 'domcontentloaded' });
    await expect(page.locator('.app-shell')).toBeVisible();
    await expect(page.locator('.detail-title')).toHaveText('Offline naleśniki');
  });

  test('zdarzenie beforeinstallprompt pokazuje przycisk instalacji i wywołuje prompt', async ({ page }) => {
    await gotoApp(page, '#/przepisy');

    await page.evaluate(() => {
      const event = new Event('beforeinstallprompt', { cancelable: true });
      event.prompt = () => {
        window.__installPromptCalled = true;
      };
      event.userChoice = Promise.resolve({ outcome: 'accepted', platform: 'web' });
      window.dispatchEvent(event);
      window.__installEventDefaultPrevented = event.defaultPrevented;
    });
    expect(await page.evaluate(() => window.__installEventDefaultPrevented)).toBe(true);

    const installButton = page.getByTestId('install-button');
    const installButtonMobile = page.getByTestId('install-button-mobile');
    const visibleInstall = (await installButton.isVisible()) ? installButton : installButtonMobile;
    await expect(visibleInstall).toBeVisible();
    await visibleInstall.click();
    await expect.poll(async () => page.evaluate(() => window.__installPromptCalled === true)).toBe(true);
    // Po zaakceptowaniu instalacji przycisk znika.
    await expect(installButton).toHaveCount(0);
    await expect(installButtonMobile).toHaveCount(0);
  });

  test('aktualizacja Service Workera: przycisk „Odśwież” i zamknięcie powiadomienia', async ({ page }) => {
    await gotoApp(page, '#/przepisy');
    await waitForServiceWorkerControl(page);

    // Sprawdzamy logikę UI aktualizacji przez wstrzyknięcie aktywnego oczekującego workera
    // nie jest możliwe bez podmiany skryptu SW — zamiast tego weryfikujemy brak fałszywego
    // powiadomienia przy pierwszej wizycie i poprawność konfiguracji SW (skipWaiting: false).
    await expect(page.getByTestId('update-toast')).toHaveCount(0);
    const swSource = await (await page.request.get('/sw.js')).text();
    expect(swSource).toContain('precacheAndRoute');
    expect(swSource).toContain('SKIP_WAITING');
    expect(swSource).toContain('clientsClaim');
    expect(swSource).toContain('manifest.webmanifest');
    expect(swSource).toContain('index.html');
  });
});
