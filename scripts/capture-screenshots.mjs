// Zrzuty ekranu dostarczane razem z KULINARIA MVP R02.
// Uruchomienie: node scripts/capture-screenshots.mjs (wymaga wcześniejszego `npm run build`).
import { spawn } from 'node:child_process';
import { mkdir, readdir, rm, stat, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';
import sharp from 'sharp';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'artifacts', 'screenshots');
const BASE = 'http://127.0.0.1:4173';

async function isUp() {
  try {
    const response = await fetch(BASE, { signal: AbortSignal.timeout(1500) });
    return response.ok;
  } catch {
    return false;
  }
}

async function waitForServer(timeoutMs = 30_000) {
  const started = Date.now();
  while (Date.now() - started < timeoutMs) {
    if (await isUp()) return;
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  throw new Error('Serwer podglądu nie wystartował na porcie 4173.');
}

async function ensurePreview() {
  if (await isUp()) return null;
  const child = spawn('npm', ['run', 'preview'], { cwd: ROOT, stdio: 'ignore', detached: false });
  await waitForServer();
  return child;
}

async function settle(page, extra = 450) {
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(extra);
}

async function dismissToasts(page) {
  const close = page.locator('.toast-close');
  for (let attempt = 0; attempt < 3; attempt += 1) {
    if ((await close.count()) === 0) break;
    await close.first().click({ timeout: 1500 }).catch(() => {});
    await page.waitForTimeout(150);
  }
  await page.locator('.toast').first().waitFor({ state: 'hidden', timeout: 4000 }).catch(() => {});
}

async function waitForNoToast(page) {
  await dismissToasts(page);
}

async function shot(page, file, description, fullPage = false) {
  // Zrzuty mają być czyste — bez chwilowych powiadomień (toastów) po akcjach.
  await dismissToasts(page);
  const target = path.join(OUT, file);
  await page.screenshot({ path: target, fullPage, animations: 'disabled' });
  const meta = await sharp(target).metadata();
  const info = await stat(target);
  entries.push({
    file,
    description,
    viewport: page.viewportSize(),
    fullPage,
    width: meta.width,
    height: meta.height,
    bytes: info.size,
  });
  console.log(`  ✓ ${file} (${meta.width}×${meta.height}, ${(info.size / 1024).toFixed(0)} KB)`);
}

async function assign(page, slot, recipeId, search) {
  await page.getByTestId(`slot-${slot}`).scrollIntoViewIfNeeded();
  await page.getByTestId(`slot-${slot}`).click();
  const picker = page.getByTestId('recipe-picker');
  await picker.waitFor({ state: 'visible' });
  await page.getByTestId('picker-search').fill(search);
  await page.getByTestId(`pick-${recipeId}`).click();
  await picker.waitFor({ state: 'hidden' });
}

const entries = [];

async function captureDesktop(browser) {
  console.log('Desktop 1440×900');
  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    locale: 'pl-PL',
    timezoneId: 'Europe/Warsaw',
    deviceScaleFactor: 1,
  });
  const page = await context.newPage();

  // 1. Katalog.
  await page.goto(`${BASE}/#/przepisy`, { waitUntil: 'domcontentloaded' });
  await page.locator('[data-testid="recipe-card"]').first().waitFor();
  await page.waitForFunction(() => document.querySelectorAll('[data-testid="recipe-card"]').length === 12);
  await settle(page);
  await shot(page, 'desktop-01-katalog.png', 'Katalog przepisów — widok domyślny (1440×900)');

  // 2. Katalog z wyszukiwaniem i filtrem czasu.
  await page.getByTestId('search-input').fill('twaróg');
  await page.waitForFunction(() => document.querySelectorAll('[data-testid="recipe-card"]').length === 3);
  await settle(page, 300);
  await shot(page, 'desktop-02-katalog-filtry.png', 'Katalog — wyszukiwanie „twaróg” zawęża listę do 3 przepisów');

  // 3. Ulubione (dodajemy trzy przepisy z katalogu).
  await page.getByTestId('search-input').fill('');
  for (const id of ['pierogi-ruskie', 'zurek-staropolski', 'sernik-babci']) {
    await page.getByTestId(`fav-${id}`).click();
  }
  await page.waitForTimeout(250);
  await page.evaluate(() => {
    window.location.hash = '#/ulubione';
  });
  await page.waitForFunction(() => document.querySelectorAll('[data-testid="recipe-card"]').length === 3);
  await settle(page);
  await shot(page, 'desktop-03-ulubione.png', 'Ulubione — trzy zapisane przepisy');

  // 4. Szczegóły przepisu.
  await page.evaluate(() => {
    window.location.hash = '#/przepis/pierogi-ruskie';
  });
  await page.getByTestId('recipe-detail').waitFor();
  await settle(page);
  await shot(page, 'desktop-04-przepis.png', 'Szczegóły przepisu „Pierogi ruskie” z porcjami i listą składników');

  // 5. Plan tygodnia.
  await page.evaluate(() => {
    window.location.hash = '#/plan';
  });
  await page.getByTestId('planner-board').waitFor();
  await assign(page, 'pon-sniadanie', 'owsianka-z-owocami', 'owsianka');
  await assign(page, 'pon-obiad', 'pierogi-ruskie', 'pierogi');
  await assign(page, 'wt-obiad', 'kurczak-curry', 'curry');
  await assign(page, 'sr-obiad', 'zurek-staropolski', 'żurek');
  await assign(page, 'czw-kolacja', 'salatka-grecka', 'sałatka');
  await assign(page, 'pt-obiad', 'losos-z-pieca', 'łosoś');
  await assign(page, 'nd-obiad', 'bigos-domowy', 'bigos');
  await page.evaluate(() => {
    window.scrollTo(0, 0);
  });
  await settle(page);
  await shot(page, 'desktop-05-plan.png', 'Plan tygodnia — siedem zaplanowanych posiłków');

  // 6. Lista zakupów (z planu + ręcznie dodana pozycja).
  await page.evaluate(() => {
    window.location.hash = '#/zakupy';
  });
  await page.getByTestId('shopping-empty').waitFor();
  await page.getByTestId('shopping-from-plan').click();
  await page.waitForFunction(() => document.querySelectorAll('[data-testid="shopping-item"]').length > 0);
  const names = await page.getByTestId('shopping-item').evaluateAll((nodes) => nodes.map((n) => n.getAttribute('data-name')));
  for (const name of names.slice(0, 2)) {
    await page.locator(`.shop-item[data-name="${name}"]`).getByTestId('shopping-checkbox').check();
  }
  await page.getByTestId('manual-name').fill('Kawa ziarnista');
  await page.getByTestId('manual-amount').fill('250');
  await page.getByTestId('manual-unit').selectOption('g');
  await page.getByTestId('manual-submit').click();
  // Nazwa jest normalizowana (pierwsza litera mała), żeby łączyć duplikaty.
  await page.locator('.shop-item[data-name="kawa ziarnista"]').waitFor();
  await page.getByTestId('manual-name').fill('');
  await page.evaluate(() => {
    window.scrollTo(0, 0);
  });
  await settle(page);
  await shot(page, 'desktop-06-zakupy.png', 'Lista zakupów — pozycje z planu, dwie kupione i ręcznie dodana kawa');

  // 7. Nowy przepis (formularz z przykładową treścią i podglądem składników).
  await page.evaluate(() => {
    window.location.hash = '#/nowy-przepis';
  });
  await page.getByTestId('recipe-form').waitFor();
  await page.getByTestId('recipe-title').fill('Kluski śląskie babci Halinki');
  await page.getByTestId('recipe-category').selectOption('obiad');
  await page.getByTestId('recipe-time').fill('45');
  await page.getByTestId('recipe-difficulty').selectOption('Średni');
  await page.getByTestId('recipe-servings').fill('4');
  await page.getByTestId('recipe-kcal').fill('320');
  await page
    .getByTestId('recipe-description')
    .fill('Miękkie kluski z dziurką, podawane z okrasą z cebulki i skwarkami. Smak domowego obiadu z niedzieli u babci.');
  await page
    .getByTestId('recipe-ingredients')
    .fill('1 kg ziemniaków\n300 g mąki ziemniaczanej\n1 jajko\n1 łyżeczka soli\n2 łyżki masła');
  await page
    .getByTestId('recipe-steps')
    .fill(
      'Ziemniaki ugotuj w osolonej wodzie i dokładnie przeciśnij przez praskę.\nWymieszaj z mąką ziemniaczaną, jajkiem i solą, zagnieć gładkie ciasto.\nFormuj kulki, rób wgłębienie kciukiem i gotuj 2 minuty od wypłynięcia.\nPodawaj z okrasą z cebulki i skwarkami.',
    );
  await page.getByTestId('recipe-tip').fill('Ciasto będzie elastyczniejsze, jeśli ziemniaki wystygną przed zagniataniem.');
  await page.evaluate(() => {
    window.scrollTo(0, 0);
  });
  await settle(page);
  await shot(page, 'desktop-07-nowy-przepis.png', 'Formularz „Dodaj własny przepis” z wypełnionymi danymi i podglądem składników');

  await context.close();
}

async function captureMobile(browser) {
  console.log('Mobile 390×844 @2x');
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    screen: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
    locale: 'pl-PL',
    timezoneId: 'Europe/Warsaw',
    userAgent:
      'Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36',
  });
  const page = await context.newPage();

  // 1. Katalog.
  await page.goto(`${BASE}/#/przepisy`, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => document.querySelectorAll('[data-testid="recipe-card"]').length === 12);
  await settle(page);
  await shot(page, 'mobile-01-katalog.png', 'Katalog przepisów na telefonie 390×844 (widok z dolną nawigacją)');

  // 2. Ulubione — dodajemy dwa przepisy z katalogu.
  await page.getByTestId('fav-pierogi-ruskie').scrollIntoViewIfNeeded();
  await page.getByTestId('fav-pierogi-ruskie').click();
  await waitForNoToast(page);
  await page.getByTestId('fav-sernik-babci').scrollIntoViewIfNeeded();
  await page.getByTestId('fav-sernik-babci').click();
  await waitForNoToast(page);
  await page.evaluate(() => {
    window.scrollTo(0, 0);
  });
  await page.getByTestId('bottom-nav-favorites').click();
  await page.waitForFunction(() => document.querySelectorAll('[data-testid="recipe-card"]').length === 2);
  await settle(page);
  await shot(page, 'mobile-02-ulubione.png', 'Ulubione na telefonie — dwa zapisane przepisy');

  // 3. Szczegóły przepisu.
  await page.getByTestId('bottom-nav-recipes').click();
  await page.locator('[data-recipe-id="pierogi-ruskie"] .recipe-card-link').click();
  await page.getByTestId('recipe-detail').waitFor();
  await settle(page);
  await shot(page, 'mobile-03-przepis.png', 'Szczegóły przepisu na telefonie — nagłówek, ilustracja i akcje');
  await shot(page, 'mobile-03b-przepis-full.png', 'Szczegóły przepisu na telefonie — cała strona', true);

  // 4. Plan tygodnia.
  await page.getByTestId('bottom-nav-planner').click();
  await page.getByTestId('planner-board').waitFor();
  await assign(page, 'pon-sniadanie', 'owsianka-z-owocami', 'owsianka');
  await assign(page, 'pon-obiad', 'pierogi-ruskie', 'pierogi');
  await assign(page, 'wt-obiad', 'kurczak-curry', 'curry');
  await assign(page, 'sr-kolacja', 'salatka-grecka', 'sałatka');
  await page.evaluate(() => {
    window.scrollTo(0, 0);
  });
  await settle(page);
  await shot(page, 'mobile-04-plan.png', 'Plan tygodnia na telefonie — jeden dzień w kolumnie, 4 zaplanowane posiłki');

  // 5. Lista zakupów.
  await page.getByTestId('bottom-nav-shopping').click();
  await page.getByTestId('shopping-empty').waitFor();
  await page.getByTestId('shopping-from-plan').scrollIntoViewIfNeeded();
  await page.getByTestId('shopping-from-plan').click();
  await page.waitForFunction(() => document.querySelectorAll('[data-testid="shopping-item"]').length > 0);
  const shopNames = await page.getByTestId('shopping-item').evaluateAll((nodes) => nodes.map((n) => n.getAttribute('data-name')));
  await page.locator(`.shop-item[data-name="${shopNames[0]}"]`).getByTestId('shopping-checkbox').check();
  await page.waitForTimeout(250);
  await page.evaluate(() => {
    window.scrollTo(0, 0);
  });
  await settle(page);
  await shot(page, 'mobile-05-zakupy.png', 'Lista zakupów na telefonie — postęp, pozycje z planu i pierwsza kupiona');

  // 6. Nowy przepis.
  await page.getByTestId('mobile-add-recipe').click();
  await page.getByTestId('recipe-form').waitFor();
  await page.getByTestId('recipe-title').fill('Kluski śląskie babci Halinki');
  await page.getByTestId('recipe-time').fill('45');
  await page.getByTestId('recipe-description').fill('Miękkie kluski z dziurką, podawane z okrasą z cebulki i skwarkami.');
  await page
    .getByTestId('recipe-ingredients')
    .fill('1 kg ziemniaków\n300 g mąki ziemniaczanej\n1 jajko\n1 łyżeczka soli');
  await page
    .getByTestId('recipe-steps')
    .fill('Ziemniaki ugotuj i przeciśnij przez praskę.\nWymieszaj z mąką, jajkiem i solą.\nFormuj kluski i gotuj 2 minuty od wypłynięcia.');
  await page.evaluate(() => {
    window.scrollTo(0, 0);
  });
  await settle(page);
  await shot(page, 'mobile-06-nowy-przepis.png', 'Formularz nowego przepisu na telefonie');

  await context.close();
}

async function main() {
  await mkdir(OUT, { recursive: true });
  // Usuwamy tymczasowe zrzuty z wcześniejszych prób.
  for (const name of await readdir(OUT)) {
    if (name.startsWith('_peek-')) await rm(path.join(OUT, name), { force: true });
  }
  const server = await ensurePreview();
  const browser = await chromium.launch();
  try {
    await captureDesktop(browser);
    await captureMobile(browser);
  } finally {
    await browser.close();
    if (server) server.kill('SIGTERM');
  }
  entries.sort((a, b) => a.file.localeCompare(b.file));
  await writeFile(path.join(OUT, 'manifest.json'), `${JSON.stringify({ capturedAt: new Date().toISOString(), base: BASE, entries }, null, 2)}\n`);
  console.log(`Zapisano ${entries.length} zrzutów w artifacts/screenshots/`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
