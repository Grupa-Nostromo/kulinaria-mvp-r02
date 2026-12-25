import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { assignMeal, attachErrorCollector, createCustomRecipeUI, gotoApp, openNav } from './helpers.js';

const WCAG_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];
const BLOCKING_IMPACTS = new Set(['serious', 'critical']);

async function axeScan(page) {
  // Animacje wejścia (pageIn, modalIn) zmieniają przezroczystość — czekamy, aż się skończą,
  // żeby axe oceniał docelowe kolory, a nie klatkę pośrednią animacji.
  await page
    .waitForFunction(
      () => {
        const nodes = [document.querySelector('.page'), document.querySelector('.modal')];
        return nodes.every((node) => !node || Number.parseFloat(getComputedStyle(node).opacity) >= 0.999);
      },
      undefined,
      { timeout: 3_000 },
    )
    .catch(() => {});
  await page.waitForTimeout(350);
  const results = await new AxeBuilder({ page }).withTags(WCAG_TAGS).analyze();
  const blocking = results.violations.filter((violation) => BLOCKING_IMPACTS.has(violation.impact));
  const blockingDetails = blocking.map((violation) => ({
    id: violation.id,
    impact: violation.impact,
    help: violation.help,
    nodes: violation.nodes.map((node) => ({
      target: node.target.join(' '),
      summary: node.failureSummary,
      html: node.html,
    })),
  }));
  return { blocking, blockingDetails, passes: results.passes.length, incomplete: results.incomplete.length };
}

function expectNoBlocking(scan, label) {
  expect(
    scan.blockingDetails,
    `Naruszenia WCAG A/AA w widoku „${label}”`,
  ).toEqual([]);
}

test.describe('Dostępność i obsługa klawiaturą', () => {
  test('główne widoki przechodzą audyt axe-core (WCAG 2.0/2.1/2.2 A i AA) bez naruszeń poważnych', async ({ page }) => {
    test.setTimeout(90_000);

    // Katalog — widok domyślny.
    await gotoApp(page, '#/przepisy');
    await expect(page.getByTestId('recipe-card')).toHaveCount(12);
    await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1);
    let scan = await axeScan(page);
    expectNoBlocking(scan, 'katalog');

    // Katalog — pusty stan po wyszukaniu.
    await page.getByTestId('search-input').fill('kawior');
    await expect(page.getByTestId('empty-state')).toBeVisible();
    scan = await axeScan(page);
    expectNoBlocking(scan, 'katalog — brak wyników');

    // Szczegóły przepisu.
    await gotoApp(page, '#/przepis/pierogi-ruskie');
    await expect(page.getByTestId('recipe-detail')).toBeVisible();
    await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1);
    scan = await axeScan(page);
    expectNoBlocking(scan, 'szczegóły przepisu');

    // Ulubione — pusty stan.
    await gotoApp(page, '#/ulubione');
    await expect(page.getByTestId('favorites-empty')).toBeVisible();
    scan = await axeScan(page);
    expectNoBlocking(scan, 'ulubione — pusty stan');

    // Plan tygodnia z wypełnionym posiłkiem.
    await gotoApp(page, '#/plan');
    await expect(page.getByTestId('planner-board')).toBeVisible();
    await assignMeal(page, 'pon-obiad', 'pierogi-ruskie', 'pierogi');
    await expect(page.getByTestId('slot-pon-obiad')).toContainText('Pierogi ruskie');
    await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1);
    scan = await axeScan(page);
    expectNoBlocking(scan, 'plan tygodnia');

    // Lista zakupów z pozycjami (dodanymi z planu) i jedną kupioną.
    await openNav(page, 'shopping');
    await expect(page.getByTestId('shopping-empty')).toBeVisible();
    await page.getByTestId('shopping-from-plan').click();
    await expect(page.getByTestId('shopping-item')).toHaveCount(9);
    await page.locator('.shop-item[data-name="mąka pszenna"]').getByTestId('shopping-checkbox').check();
    await expect(page.getByTestId('shopping-bought')).toBeVisible();
    await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1);
    scan = await axeScan(page);
    expectNoBlocking(scan, 'lista zakupów');

    // Formularz nowego przepisu z błędami walidacji.
    await gotoApp(page, '#/nowy-przepis');
    await page.getByTestId('recipe-submit').click();
    await expect(page.getByTestId('form-errors')).toBeVisible();
    await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1);
    scan = await axeScan(page);
    expectNoBlocking(scan, 'formularz nowego przepisu z błędami');
  });

  test('modale (wybór przepisu i potwierdzenie) są dostępne i mają poprawny fokus', async ({ page }) => {
    await gotoApp(page, '#/plan');
    await page.getByTestId('slot-pon-obiad').click();
    const picker = page.getByTestId('recipe-picker');
    await expect(picker).toBeVisible();
    await expect(page.getByTestId('picker-search')).toBeFocused();

    let scan = await axeScan(page);
    expectNoBlocking(scan, 'modal wyboru przepisu');
    await page.keyboard.press('Escape');
    await expect(picker).toBeHidden();

    // Modal potwierdzenia na przykładzie czyszczenia planu (dialog z autofokusem na Anuluj).
    await assignMeal(page, 'pon-obiad', 'pierogi-ruskie', 'pierogi');
    await page.getByTestId('clear-plan').click();
    const dialog = page.getByTestId('clear-plan-dialog');
    await expect(dialog).toBeVisible();
    await expect(page.getByTestId('cancel-dialog')).toBeFocused();
    await expect(dialog).toHaveAttribute('aria-modal', 'true');
    await expect(dialog).toHaveAttribute('role', 'dialog');
    const labelledBy = await dialog.getAttribute('aria-labelledby');
    expect(labelledBy).toBeTruthy();
    await expect(page.locator(`#${labelledBy}`)).toHaveText('Wyczyścić cały plan?');

    scan = await axeScan(page);
    expectNoBlocking(scan, 'modal potwierdzenia');
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await expect(page.getByTestId('clear-plan')).toBeFocused();
  });

  test('klawiatura: skip link, skrót „/”, Escape i pułapka fokusu w modalu', async ({ page }) => {
    const errors = attachErrorCollector(page);
    await gotoApp(page, '#/przepisy');
    await expect(page.getByTestId('recipe-card')).toHaveCount(12);

    // Skip link jest pierwszym elementem osiągalnym Tabem i przenosi fokus do <main>.
    await page.keyboard.press('Tab');
    const skipLink = page.locator('.skip-link');
    await expect(skipLink).toBeFocused();
    await expect(skipLink).toBeVisible();
    await page.keyboard.press('Enter');
    await expect(page.locator('#main-content')).toBeFocused();
    await expect(page).toHaveURL(/#\/przepisy$/);

    // Skrót „/” ustawia fokus w wyszukiwaniu (poza polami formularza).
    await page.locator('h1').click();
    await page.keyboard.press('/');
    const search = page.getByTestId('search-input');
    await expect(search).toBeFocused();
    await page.keyboard.type('twaróg');
    await expect(page.getByTestId('recipe-card')).toHaveCount(3);
    await page.keyboard.press('Escape');
    await expect(search).toHaveValue('');
    await expect(page.getByTestId('recipe-card')).toHaveCount(12);

    // Struktura nagłówków i punkty orientacyjne.
    const structure = await page.evaluate(() => ({
      mains: document.querySelectorAll('main').length,
      h1s: [...document.querySelectorAll('h1')].map((node) => node.textContent.trim()),
      navLabels: [...document.querySelectorAll('nav')].map((nav) => nav.getAttribute('aria-label')),
      lang: document.documentElement.lang,
    }));
    expect(structure.mains).toBe(1);
    expect(structure.h1s).toHaveLength(1);
    expect(structure.lang).toBe('pl');
    expect(structure.navLabels).toEqual(expect.arrayContaining(['Główne sekcje', 'Nawigacja mobilna']));

    // Pułapka fokusu w modalu wyboru przepisu.
    await openNav(page, 'planner');
    const trigger = page.getByTestId('slot-pon-obiad');
    await trigger.focus();
    await page.keyboard.press('Enter');
    const picker = page.getByTestId('recipe-picker');
    await expect(picker).toBeVisible();
    await expect(page.getByTestId('picker-search')).toBeFocused();
    expect(await page.evaluate(() => document.body.style.overflow)).toBe('hidden');

    // Shift+Tab z pierwszego elementu przenosi fokus na ostatni element dialogu.
    const firstFocusable = await picker.evaluate((dialog) => {
      const nodes = [...dialog.querySelectorAll('a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled])')].filter(
        (node) => node.offsetParent !== null,
      );
      nodes[0].setAttribute('data-first-focusable', 'true');
      nodes[nodes.length - 1].setAttribute('data-last-focusable', 'true');
      nodes[0].focus();
      return nodes.length;
    });
    expect(firstFocusable).toBeGreaterThan(3);
    await expect(picker.locator('[data-first-focusable="true"]')).toBeFocused();
    await page.keyboard.press('Shift+Tab');
    await expect(picker.locator('[data-last-focusable="true"]')).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(picker.locator('[data-first-focusable="true"]')).toBeFocused();

    // Fokus nie ucieka poza dialog przy kolejnych Tabach.
    for (let i = 0; i < 20; i += 1) {
      await page.keyboard.press('Tab');
      const inside = await page.evaluate(() => Boolean(document.activeElement?.closest('[data-testid="recipe-picker"]')));
      expect(inside).toBe(true);
    }

    // Escape zamyka modal, przywraca fokus na wyzwalacz i zdejmuje blokadę przewijania.
    await page.keyboard.press('Escape');
    await expect(picker).toBeHidden();
    await expect(trigger).toBeFocused();
    expect(await page.evaluate(() => document.body.style.overflow)).toBe('');

    // Wybór przepisu klawiaturą (wpisanie frazy + Enter na pierwszym wyniku).
    await page.keyboard.press('Enter');
    await expect(picker).toBeVisible();
    await page.keyboard.type('pierogi');
    await page.keyboard.press('Tab');
    await page.keyboard.press('Enter');
    await expect(picker).toBeHidden();
    await expect(page.getByTestId('slot-pon-obiad')).toContainText('Pierogi ruskie');
    expect(errors).toEqual([]);
  });

  test('ikony dekoracyjne są ukryte przed czytnikami, a przyciski mają nazwy', async ({ page }) => {
    await gotoApp(page, '#/przepisy');
    await expect(page.getByTestId('recipe-card')).toHaveCount(12);

    const unnamed = await page.evaluate(() => {
      const nodes = [...document.querySelectorAll('button, a[href]')];
      return nodes
        .filter((node) => {
          const rect = node.getBoundingClientRect();
          if (rect.width === 0 || rect.height === 0) return false;
          const style = getComputedStyle(node);
          if (style.visibility === 'hidden' || style.display === 'none') return false;
          const name = (node.getAttribute('aria-label') || node.textContent || '').trim();
          return name.length === 0;
        })
        .map((node) => `${node.tagName}.${node.className}`);
    });
    expect(unnamed).toEqual([]);

    // Wszystkie dekoracyjne SVG w kartach przepisów są ukryte przed AT.
    const exposedArt = await page.locator('.recipe-card-art svg').evaluateAll((svgs) =>
      svgs.filter((svg) => svg.getAttribute('aria-hidden') !== 'true' && !svg.getAttribute('role')).length,
    );
    expect(exposedArt).toBe(0);

    // Przycisk ulubionych ma stan wyrażony przez aria-pressed.
    const fav = page.getByTestId('fav-pierogi-ruskie');
    await expect(fav).toHaveAttribute('aria-pressed', 'false');
    await expect(fav).toHaveAttribute('aria-label', /Pierogi ruskie/);
    await fav.click();
    await expect(fav).toHaveAttribute('aria-pressed', 'true');

    // Formularz własnego przepisu: każde pole ma dostępną etykietę.
    const customId = await createCustomRecipeUI(page);
    expect(customId).toMatch(/^custom-/);
    const unlabeledFields = await page.evaluate(() => {
      const fields = [...document.querySelectorAll('input:not([type="hidden"]), select, textarea')];
      return fields
        .filter((field) => {
          const rect = field.getBoundingClientRect();
          if (rect.width === 0 || rect.height === 0) return false;
          const id = field.id;
          const labelled =
            field.getAttribute('aria-label') ||
            field.getAttribute('aria-labelledby') ||
            (id && document.querySelector(`label[for="${CSS.escape(id)}"]`)) ||
            field.closest('label');
          return !labelled;
        })
        .map((field) => `${field.tagName}[name="${field.name}"]`);
    });
    expect(unlabeledFields).toEqual([]);
  });
});
