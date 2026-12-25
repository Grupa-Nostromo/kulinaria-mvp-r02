// Nagrywa demonstrację KULINARIA MVP R02 (1440×900) z polskimi napisami i montuje MP4 (H.264).
// Uruchomienie: node scripts/record-demo.mjs (wymaga wcześniejszego `npm run build`).
import { spawn, spawnSync } from 'node:child_process';
import { copyFile, mkdir, readdir, rm, stat } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const VIDEO_DIR = path.join(ROOT, 'artifacts', 'video');
const RAW_DIR = path.join(VIDEO_DIR, '_raw');
const BASE = 'http://127.0.0.1:4173';
const FFMPEG = process.env.FFMPEG_PATH || '/opt/homebrew/bin/ffmpeg';

async function isUp() {
  try {
    const response = await fetch(BASE, { signal: AbortSignal.timeout(1200) });
    return response.ok;
  } catch {
    return false;
  }
}

async function ensurePreview() {
  if (await isUp()) return null;
  const child = spawn('npm', ['run', 'preview'], { cwd: ROOT, stdio: 'ignore' });
  const started = Date.now();
  while (Date.now() - started < 30_000) {
    if (await isUp()) return child;
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  child.kill('SIGTERM');
  throw new Error('Serwer podglądu nie wystartował na porcie 4173.');
}

/** Nakładka demonstracyjna: pasek z krokiem i opisem po polsku + animowany wskaźnik kliknięcia. */
function demoLayer() {
  const install = () => {
    if (document.getElementById('demo-caption')) return;
    const style = document.createElement('style');
    style.textContent = `
      #demo-brand{position:fixed;top:18px;right:22px;z-index:2147483646;display:flex;align-items:center;gap:9px;
        padding:9px 15px;border-radius:999px;background:rgba(34,24,18,.88);color:#fff7ea;
        font:700 12px/1 'Manrope Variable',system-ui,-apple-system,sans-serif;letter-spacing:.09em;
        box-shadow:0 8px 24px rgba(34,24,18,.28);pointer-events:none}
      #demo-brand .demo-brand-dot{width:8px;height:8px;border-radius:50%;background:#e9854f;box-shadow:0 0 0 4px rgba(233,133,79,.25)}
      #demo-brand .demo-brand-sub{font-weight:600;letter-spacing:.02em;color:#f3c9a8;font-size:11px}
      #demo-caption{position:fixed;left:50%;bottom:26px;transform:translateX(-50%);z-index:2147483646;
        display:flex;align-items:center;gap:14px;max-width:min(1100px,calc(100vw - 64px));
        padding:13px 26px 13px 15px;border-radius:18px;
        background:linear-gradient(135deg,rgba(34,24,18,.96),rgba(62,38,22,.96));color:#fffaf2;
        font:600 19px/1.35 'Manrope Variable',system-ui,-apple-system,sans-serif;
        box-shadow:0 18px 48px rgba(34,24,18,.42),inset 0 0 0 1px rgba(255,255,255,.08);pointer-events:none}
      #demo-caption.demo-pulse{animation:demoCaptionIn .5s cubic-bezier(.2,.8,.2,1)}
      #demo-step{flex:0 0 auto;display:grid;place-items:center;min-width:54px;height:34px;padding:0 10px;border-radius:999px;
        background:#c4552f;color:#fff;font:800 14px/1 'Manrope Variable',system-ui,sans-serif;letter-spacing:.04em}
      @keyframes demoCaptionIn{0%{opacity:.15;transform:translate(-50%,16px) scale(.98)}100%{opacity:1;transform:translate(-50%,0) scale(1)}}
      #demo-ring{position:fixed;left:0;top:0;width:38px;height:38px;margin:-19px 0 0 -19px;border-radius:50%;
        border:3px solid #f59e0b;background:rgba(245,158,11,.2);opacity:0;z-index:2147483647;pointer-events:none}
      #demo-ring.demo-active{animation:demoRing .62s ease-out}
      @keyframes demoRing{0%{opacity:.95;transform:scale(.4)}70%{opacity:.9;transform:scale(1.12)}100%{opacity:0;transform:scale(1.4)}}
    `;
    document.head.appendChild(style);

    const brand = document.createElement('div');
    brand.id = 'demo-brand';
    brand.innerHTML = '<span class="demo-brand-dot"></span>KULINARIA MVP R02<span class="demo-brand-sub">demo</span>';

    const caption = document.createElement('div');
    caption.id = 'demo-caption';
    caption.innerHTML = '<span id="demo-step">1/8</span><span id="demo-text"></span>';

    const ring = document.createElement('div');
    ring.id = 'demo-ring';

    document.body.append(brand, caption, ring);

    window.__demo = {
      setCaption(step, text) {
        const cap = document.getElementById('demo-caption');
        document.getElementById('demo-step').textContent = step;
        document.getElementById('demo-text').textContent = text;
        cap.classList.remove('demo-pulse');
        void cap.offsetWidth;
        cap.classList.add('demo-pulse');
      },
      pulse(x, y) {
        const node = document.getElementById('demo-ring');
        node.style.left = `${x}px`;
        node.style.top = `${y}px`;
        node.classList.remove('demo-active');
        void node.offsetWidth;
        node.classList.add('demo-active');
      },
    };
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', install);
  else install();
}

const wait = (page, ms) => page.waitForTimeout(ms);

async function setCaption(page, step, text) {
  await page.evaluate(({ s, t }) => window.__demo?.setCaption(s, t), { s: step, t: text });
  await wait(page, 520);
}

/** Klika z widocznym „pierścieniem” w punkcie kliknięcia (żeby widz wiedział, gdzie patrzeć). */
async function tap(page, locator, pause = 480) {
  await locator.scrollIntoViewIfNeeded().catch(() => {});
  const box = await locator.boundingBox().catch(() => null);
  if (!box) {
    await locator.click();
    await wait(page, pause);
    return;
  }
  const x = Math.round(box.x + box.width / 2);
  const y = Math.round(box.y + box.height / 2);
  await page.mouse.move(x, y, { steps: 6 });
  await page.evaluate(({ px, py }) => window.__demo?.pulse(px, py), { px: x, py: y });
  await wait(page, 200);
  await page.mouse.click(x, y);
  await wait(page, pause);
}

async function scrollToY(page, y, pause = 800) {
  await page.evaluate((top) => window.scrollTo({ top, behavior: 'smooth' }), y);
  await wait(page, pause);
}

async function dismissToast(page) {
  const close = page.locator('.toast-close');
  if ((await close.count()) > 0) await close.first().click({ timeout: 1500 }).catch(() => {});
  await wait(page, 300);
}

async function record() {
  await mkdir(RAW_DIR, { recursive: true });
  for (const name of await readdir(RAW_DIR)) await rm(path.join(RAW_DIR, name), { force: true });

  const server = await ensurePreview();
  const browser = await chromium.launch();
  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    locale: 'pl-PL',
    timezoneId: 'Europe/Warsaw',
    recordVideo: { dir: RAW_DIR, size: { width: 1440, height: 900 } },
  });
  const page = await context.newPage();
  await page.addInitScript(demoLayer);
  const startedAt = Date.now();
  const log = (label) => console.log(`  [${((Date.now() - startedAt) / 1000).toFixed(1)}s] ${label}`);

  try {
    // ── 1. Katalog ────────────────────────────────────────────────────────────
    await page.goto(`${BASE}/#/przepisy`, { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => document.querySelectorAll('[data-testid="recipe-card"]').length === 12);
    await wait(page, 900);
    await setCaption(page, '1/8', 'Katalog 12 polskich przepisów — wyszukiwanie po składniku i nazwie');
    log('katalog');
    await wait(page, 900);
    const search = page.getByTestId('search-input');
    await tap(page, search, 250);
    await page.keyboard.type('twaróg', { delay: 130 });
    await wait(page, 1300);
    await setCaption(page, '2/8', 'Filtry: kategoria, czas przygotowania i sortowanie — wyniki aktualizują się na żywo');
    log('wyszukiwanie');
    await wait(page, 500);
    await tap(page, page.getByTestId('search-clear'), 450);
    await tap(page, page.getByTestId('category-obiad'), 900);
    await page.getByTestId('filter-time').selectOption('60');
    await wait(page, 900);
    await page.getByTestId('filter-sort').selectOption('ocena');
    await wait(page, 1100);
    await tap(page, page.getByTestId('reset-filters'), 600);
    await page.waitForFunction(() => document.querySelectorAll('[data-testid="recipe-card"]').length === 12);
    log('filtry gotowe');

    // ── 3. Szczegóły przepisu, ulubione i przeliczanie porcji ───────────────
    await setCaption(page, '3/8', 'Szczegóły przepisu — ulubione, przeliczanie porcji i składniki do listy zakupów');
    log('wejście w przepis');
    await tap(page, page.locator('[data-recipe-id="pierogi-ruskie"] .recipe-card-link'), 900);
    await page.getByTestId('recipe-detail').waitFor();
    await wait(page, 1100);
    await tap(page, page.getByTestId('detail-favorite'), 700);
    await dismissToast(page);
    await scrollToY(page, 520, 1100);
    await tap(page, page.getByTestId('servings-minus'), 350);
    await tap(page, page.getByTestId('servings-minus'), 900);
    await wait(page, 900);
    await scrollToY(page, 0, 900);
    await tap(page, page.getByTestId('add-to-shopping'), 900);
    await wait(page, 700);
    await dismissToast(page);
    log('przepis gotowy');

    // ── 4. Plan tygodnia ─────────────────────────────────────────────────────
    await setCaption(page, '4/8', 'Plan tygodnia — przypisz przepis do śniadania, obiadu lub kolacji');
    log('plan');
    await tap(page, page.getByTestId('nav-planner'), 800);
    await page.getByTestId('planner-board').waitFor();
    await wait(page, 900);

    const assign = async (slot, query, recipeId) => {
      await tap(page, page.getByTestId(`slot-${slot}`), 550);
      const picker = page.getByTestId('recipe-picker');
      await picker.waitFor();
      await page.getByTestId('picker-search').fill(query);
      await wait(page, 450);
      await tap(page, page.getByTestId(`pick-${recipeId}`), 600);
      await picker.waitFor({ state: 'hidden' });
      await dismissToast(page);
    };
    await assign('pon-obiad', 'pierogi', 'pierogi-ruskie');
    await assign('wt-obiad', 'curry', 'kurczak-curry');
    await assign('sr-obiad', 'żurek', 'zurek-staropolski');
    await wait(page, 600);
    log('plan gotowy');

    // ── 5. Lista zakupów ────────────────────────────────────────────────────
    await setCaption(page, '5/8', 'Lista zakupów — scalone składniki z planu i przepisu, odhaczanie kupionych');
    log('zakupy');
    await tap(page, page.getByTestId('nav-shopping'), 800);
    // W kroku 3 dodaliśmy pierogi (2 porcje = 9 pozycji) — lista nie jest już pusta.
    await page.waitForFunction(() => document.querySelectorAll('[data-testid="shopping-item"]').length >= 9);
    await wait(page, 1100);
    await tap(page, page.getByTestId('shopping-from-plan'), 1300);
    await page.waitForFunction(() => document.querySelectorAll('[data-testid="shopping-item"]').length >= 15);
    await wait(page, 800);
    const rows = page.getByTestId('shopping-item');
    await tap(page, rows.nth(0).getByTestId('shopping-checkbox'), 550);
    await tap(page, rows.nth(2).getByTestId('shopping-checkbox'), 750);
    await wait(page, 500);
    log('zakupy gotowe');

    // ── 6. Własny przepis ───────────────────────────────────────────────────
    await setCaption(page, '6/8', 'Własny przepis — formularz z walidacją i podglądem karty zapisuje się w IndexedDB');
    log('formularz');
    await tap(page, page.getByTestId('sidebar-add-recipe'), 800);
    await page.getByTestId('recipe-form').waitFor();
    await wait(page, 700);
    await tap(page, page.getByTestId('recipe-title'), 250);
    await page.keyboard.type('Kluski śląskie babci Halinki', { delay: 32 });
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
    await wait(page, 500);
    await scrollToY(page, 760, 1000);
    await wait(page, 900);
    await tap(page, page.getByTestId('recipe-submit'), 900);
    await page.getByTestId('recipe-detail').waitFor();
    await wait(page, 1600);
    await scrollToY(page, 480, 900);
    await wait(page, 800);
    log('przepis zapisany');

    // ── 7. Tryb offline (Service Worker) ────────────────────────────────────
    await setCaption(page, '7/8', 'Tryb offline — Service Worker przechowuje aplikację w pamięci urządzenia');
    log('offline');
    await page.waitForFunction(() => Boolean(navigator.serviceWorker?.controller), undefined, { timeout: 15_000 });
    await wait(page, 600);
    await context.setOffline(true);
    await wait(page, 700);
    await page.reload({ waitUntil: 'domcontentloaded' });
    // Po przeładowaniu offline zostajemy na szczegółach świeżo zapisanego przepisu
    // (IndexedDB + cache Service Workera działają bez sieci).
    await page.locator('.app-shell').waitFor({ timeout: 15_000 });
    await page.getByTestId('offline-banner').waitFor({ timeout: 10_000 });
    await page.getByTestId('recipe-detail').waitFor({ timeout: 10_000 });
    await wait(page, 1400);
    await tap(page, page.getByTestId('nav-favorites'), 900);
    await page.waitForFunction(() => document.querySelectorAll('[data-testid="recipe-card"]').length === 1);
    await wait(page, 1600);
    log('offline działa');

    // ── 8. Dane lokalne i zakończenie ───────────────────────────────────────
    await setCaption(page, '8/8', 'Dane zapisane lokalnie w IndexedDB — bez konta, bez chmury, bez kosztów');
    await context.setOffline(false);
    await wait(page, 900);
    await tap(page, page.getByTestId('nav-shopping'), 900);
    await page.waitForFunction(() => document.querySelectorAll('[data-testid="shopping-item"]').length >= 10);
    await wait(page, 1700);
    await setCaption(page, '★', 'KULINARIA MVP R02 · React 19 · PWA · IndexedDB · offline');
    log('finał');
    await wait(page, 3200);
  } finally {
    const rawTempPath = await page.video()?.path().catch(() => null);
    await context.close();
    await browser.close();
    if (server) server.kill('SIGTERM');

    const rawVideo = rawTempPath || (await readdir(RAW_DIR)).filter((f) => f.endsWith('.webm')).map((f) => path.join(RAW_DIR, f))[0];
    if (!rawVideo) throw new Error('Nie znaleziono nagrania WebM z przeglądarki.');
    const webmTarget = path.join(VIDEO_DIR, 'kulinaria-mvp-r02-demo.webm');
    await copyFile(rawVideo, webmTarget);

    const mp4Target = path.join(VIDEO_DIR, 'kulinaria-mvp-r02-demo.mp4');
    const ffmpeg = spawnSync(
      FFMPEG,
      [
        '-y',
        '-loglevel',
        'error',
        '-i',
        webmTarget,
        '-an',
        '-c:v',
        'libx264',
        '-profile:v',
        'high',
        '-preset',
        'slow',
        '-crf',
        '21',
        '-pix_fmt',
        'yuv420p',
        '-r',
        '25',
        '-movflags',
        '+faststart',
        mp4Target,
      ],
      { encoding: 'utf8' },
    );
    if (ffmpeg.status !== 0) throw new Error(`ffmpeg nie powiódł się: ${ffmpeg.stderr}`);
    await rm(RAW_DIR, { recursive: true, force: true });

    const mp4Info = await stat(mp4Target);
    const webmInfo = await stat(webmTarget);
    console.log(`Gotowe: ${path.relative(ROOT, mp4Target)} (${(mp4Info.size / 1024 / 1024).toFixed(2)} MB) oraz ${path.basename(webmTarget)} (${(webmInfo.size / 1024 / 1024).toFixed(2)} MB)`);
  }
}

record().catch((error) => {
  console.error(error);
  process.exit(1);
});
