import { expect, test } from '@playwright/test';
import { attachErrorCollector, gotoApp, openNav, readStore } from './helpers.js';

test.describe('Szczegóły przepisu', () => {
  test('deep link otwiera przepis z pełnymi danymi i składnikami', async ({ page }) => {
    const errors = attachErrorCollector(page);
    await gotoApp(page, '#/przepis/pierogi-ruskie');

    const detail = page.getByTestId('recipe-detail');
    await expect(detail).toBeVisible();
    await expect(detail).toHaveAttribute('data-recipe-id', 'pierogi-ruskie');
    await expect(page.locator('.detail-title')).toHaveText('Pierogi ruskie');
    await expect(page.locator('.detail-desc')).toContainText('ziemniaczano-twarogowym');
    await expect(page.getByTestId('detail-meta')).toContainText('1 godz. 15 min');
    await expect(page.getByTestId('detail-meta')).toContainText('Średni');
    await expect(page.getByTestId('detail-meta')).toContainText('540 kcal');
    await expect(page.getByTestId('detail-meta')).toContainText('4,9 / 5');
    await expect(page.locator('.detail-hero-badges')).toContainText('Obiad');
    await expect(page.locator('.detail-tags .tag')).toHaveText(['#wege', '#klasyk', '#mączne']);
    await expect(page.getByTestId('ingredient-item')).toHaveCount(9);
    await expect(page.getByTestId('ingredient-item').first()).toHaveText('500 g mąki pszennej');
    await expect(page.getByTestId('step-item')).toHaveCount(5);
    await expect(page.locator('.tip-box')).toContainText('Wskazówka kucharza');
    await expect(page.getByTestId('back-to-catalog')).toBeVisible();
    await expect(page.getByTestId('delete-recipe')).toHaveCount(0);
    expect(errors).toEqual([]);
  });

  test('skalowanie porcji przelicza składniki i respektuje zakres 1–24', async ({ page }) => {
    await gotoApp(page, '#/przepis/pierogi-ruskie');
    const servings = page.getByTestId('servings-value');
    const items = page.getByTestId('ingredient-item');

    await expect(servings).toHaveText('4');
    await expect(page.locator('.ingredients-head')).toContainText('Przepis na 4 porcje');
    await expect(page.getByTestId('servings-minus')).toBeEnabled();
    await expect(page.getByTestId('servings-plus')).toBeEnabled();

    // 4 → 2 porcje (połowa).
    await page.getByTestId('servings-minus').click();
    await expect(servings).toHaveText('3');
    await page.getByTestId('servings-minus').click();
    await expect(servings).toHaveText('2');
    await expect(items.nth(0)).toHaveText('250 g mąki pszennej');
    await expect(items.nth(1)).toHaveText('125 ml ciepłej wody');
    await expect(items.nth(2)).toHaveText('0,5 szt. jajko');
    await expect(page.locator('.ingredients-head')).toContainText('Przeliczono z 4 porcji');

    // 2 → 8 porcji (podwójna porcja wyjściowa: 1000 g mąki, 500 ml wody).
    for (let i = 0; i < 6; i += 1) await page.getByTestId('servings-plus').click();
    await expect(servings).toHaveText('8');
    await expect(items.nth(0)).toHaveText('1000 g mąki pszennej');
    await expect(items.nth(1)).toHaveText('500 ml ciepłej wody');
    await expect(items.nth(4)).toHaveText('1400 g ziemniaków');

    // Górna granica 24 porcji.
    for (let i = 0; i < 16; i += 1) await page.getByTestId('servings-plus').click();
    await expect(servings).toHaveText('24');
    await expect(page.getByTestId('servings-plus')).toBeDisabled();
    await expect(items.nth(0)).toHaveText('3000 g mąki pszennej');

    // Dolna granica 1 porcji.
    for (let i = 0; i < 23; i += 1) await page.getByTestId('servings-minus').click();
    await expect(servings).toHaveText('1');
    await expect(page.getByTestId('servings-minus')).toBeDisabled();
    await expect(items.nth(0)).toHaveText('125 g mąki pszennej');
    await expect(items.nth(1)).toHaveText('62,5 ml ciepłej wody');
  });

  test('dodawanie do listy zakupów uwzględnia liczbę porcji i scala pozycje', async ({ page }) => {
    const errors = attachErrorCollector(page);
    await gotoApp(page, '#/przepis/pierogi-ruskie');

    await page.getByTestId('add-to-shopping').click();
    await expect(page.getByTestId('toast')).toContainText('Dodano do listy zakupów: 9 składników');
    await expect(page.getByTestId('go-to-shopping')).toBeVisible();

    // Ponowne dodanie w wersji na 2 porcje: mąka 500 + 250 = 750 g, woda 250 + 125 = 375 ml.
    await page.getByTestId('servings-minus').click();
    await page.getByTestId('servings-minus').click();
    await expect(page.getByTestId('servings-value')).toHaveText('2');
    await page.getByTestId('add-to-shopping').click();
    await expect(page.getByTestId('toast')).toContainText('Dodano do listy zakupów: 9 składników');
    await expect(page.getByTestId('go-to-shopping')).toBeVisible();

    await expect.poll(async () => (await readStore(page, 'shopping')).length).toBe(9);
    const stored = await readStore(page, 'shopping');
    const flour = stored.find((item) => item.name === 'mąka pszenna');
    expect(flour).toMatchObject({ amount: 750, unit: 'g', checked: false, sources: ['pierogi-ruskie'] });
    const water = stored.find((item) => item.name === 'woda');
    expect(water).toMatchObject({ amount: 375, unit: 'ml', sources: ['pierogi-ruskie'] });
    const egg = stored.find((item) => item.name === 'jajko');
    expect(egg.amount).toBe(1.5);

    await page.getByTestId('go-to-shopping').click();
    await expect(page.locator('.shop-item[data-name="mąka pszenna"]')).toContainText('750 g');
    await expect(page.locator('.shop-item[data-name="woda"]')).toContainText('375 ml');
    await expect(page.locator('.shop-item[data-name="jajko"]')).toContainText('1,5 szt.');
    await expect(page.getByTestId('shopping-item')).toHaveCount(9);
    await expect(page.getByTestId('stats-remaining')).toHaveText('9');
    await expect(page.getByTestId('shopping-item').first().locator('.source-chip').first()).toHaveText(
      'Pierogi ruskie',
    );
    expect(errors).toEqual([]);
  });

  test('odhaczanie kroków przygotowania pokazuje postęp i gratulacje', async ({ page }) => {
    await gotoApp(page, '#/przepis/pierogi-ruskie');
    const progress = page.getByTestId('steps-progress');
    const bar = page.locator('.steps-progress-wrap [role="progressbar"]');

    await expect(progress).toHaveText('0 z 5');
    await expect(page.getByTestId('steps-done')).toHaveCount(0);
    await expect(bar).toHaveAttribute('aria-valuenow', '0');

    await page.getByTestId('step-toggle-1').click();
    await expect(progress).toHaveText('1 z 5');
    await expect(page.getByTestId('step-item').first()).toHaveClass(/is-done/);
    await expect(page.getByTestId('step-toggle-1')).toHaveAttribute('aria-pressed', 'true');
    await expect(bar).toHaveAttribute('aria-valuenow', '1');

    // Odhaczenie ponownie zdejmuje oznaczenie.
    await page.getByTestId('step-toggle-1').click();
    await expect(progress).toHaveText('0 z 5');
    await expect(page.getByTestId('step-toggle-1')).toHaveAttribute('aria-pressed', 'false');

    for (let i = 1; i <= 5; i += 1) await page.getByTestId(`step-toggle-${i}`).click();
    await expect(progress).toHaveText('5 z 5');
    await expect(page.getByTestId('steps-done')).toBeVisible();
    await expect(page.getByTestId('steps-done')).toContainText('Wszystkie kroki wykonane');
    await expect(bar).toHaveAttribute('aria-valuenow', '5');

    // Odznaczenie jednego kroku chowa baner.
    await page.getByTestId('step-toggle-3').click();
    await expect(progress).toHaveText('4 z 5');
    await expect(page.getByTestId('steps-done')).toHaveCount(0);
  });

  test('ulubione z detalu i trwałość po odświeżeniu', async ({ page }) => {
    await gotoApp(page, '#/przepis/sernik-babci');
    const fav = page.getByTestId('detail-favorite');
    await expect(fav).toHaveAttribute('aria-pressed', 'false');
    await expect(fav).toContainText('Dodaj do ulubionych');

    await fav.click();
    await expect(fav).toHaveAttribute('aria-pressed', 'true');
    await expect(fav).toContainText('W ulubionych');
    await expect(page.getByTestId('toast')).toContainText('Sernik babci');
    await expect.poll(async () => (await readStore(page, 'favorites')).map((row) => row.recipeId)).toEqual([
      'sernik-babci',
    ]);

    await page.reload({ waitUntil: 'domcontentloaded' });
    await expect(page.locator('.app-shell')).toBeVisible();
    await expect(page.getByTestId('detail-favorite')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByTestId('detail-favorite')).toContainText('W ulubionych');

    await openNav(page, 'favorites');
    await expect(page.getByTestId('favorites-grid').getByTestId('recipe-card')).toHaveCount(1);
    await expect(page.locator('[data-recipe-id="sernik-babci"] .recipe-card-title')).toHaveText('Sernik babci');

    // Ponowne kliknięcie usuwa z ulubionych.
    await page.locator('[data-recipe-id="sernik-babci"] .fav-btn').click();
    await expect(page.getByTestId('favorites-empty')).toBeVisible();
    await expect.poll(async () => (await readStore(page, 'favorites')).length).toBe(0);
  });

  test('nieistniejący przepis pokazuje przyjazny komunikat', async ({ page }) => {
    await gotoApp(page, '#/przepis/tort-czekoladowy-ktorego-nie-ma');
    await expect(page.getByTestId('recipe-not-found')).toBeVisible();
    await expect(page.getByTestId('recipe-not-found')).toContainText('Nie znaleziono tego przepisu');
    await page.getByTestId('recipe-not-found').getByRole('link', { name: 'Wróć do przepisów' }).click();
    await expect(page.getByTestId('recipe-card')).toHaveCount(12);

    // Niepoprawnie zakodowany identyfikator nie wywraca aplikacji.
    await gotoApp(page, '#/przepis/%E0%A4%A');
    await expect(page.getByTestId('recipe-not-found')).toBeVisible();
  });
});
