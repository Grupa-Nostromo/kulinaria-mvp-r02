import { expect, test } from '@playwright/test';
import { attachErrorCollector, gotoApp, openNav, readStore } from './helpers.js';

const ALL_TITLES = [
  'Pierogi ruskie',
  'Żurek staropolski',
  'Bigos domowy',
  'Naleśniki z twarogiem',
  'Avocado toast z jajkiem',
  'Krem pomidorowy z bazylią',
  'Kurczak curry z kokosem',
  'Sałatka grecka',
  'Owsianka z owocami',
  'Łosoś z pieca ze szparagami',
  'Sernik babci',
  'Hummus z chrupiącymi warzywami',
];

async function hashParams(page) {
  const url = new URL(page.url());
  return new URLSearchParams(url.hash.split('?')[1] || '');
}

function cardTitles(page) {
  return page.getByTestId('recipe-card').locator('.recipe-card-title');
}

test.describe('Katalog przepisów', () => {
  test('wyświetla 12 przepisów startowych i oznaczenie wydania R02', async ({ page }) => {
    const errors = attachErrorCollector(page);
    await gotoApp(page, '#/przepisy');

    await expect(page.getByTestId('recipe-card')).toHaveCount(12);
    await expect(page.getByTestId('results-count')).toHaveText('12 przepisów');
    await expect(cardTitles(page)).toHaveText(ALL_TITLES);
    await expect(page.locator('.hero')).toContainText('Wydanie R02');
    await expect(page.getByTestId('add-recipe-link')).toBeVisible();
    await expect(page.locator('.site-footer')).toContainText('MVP R02 · v0.2.0');
    expect(errors).toEqual([]);
  });

  test('wyszukuje po nazwie i składnikach, ignoruje polskie znaki i czyści frazę', async ({ page }) => {
    const errors = attachErrorCollector(page);
    await gotoApp(page, '');

    // Skrót klawiszowy „/” ustawia fokus w wyszukiwaniu.
    await page.locator('h1').click();
    await page.keyboard.press('/');
    const search = page.getByTestId('search-input');
    await expect(search).toBeFocused();

    await search.fill('pierogi');
    await expect(page.getByTestId('recipe-card')).toHaveCount(1);
    await expect(page.getByTestId('results-count')).toHaveText('1 przepis');
    await expect(cardTitles(page)).toHaveText(['Pierogi ruskie']);

    await search.fill('twaróg');
    await expect(page.getByTestId('recipe-card')).toHaveCount(3);
    await expect(page.getByTestId('results-count')).toHaveText('3 przepisy');
    await expect(cardTitles(page)).toHaveText(['Pierogi ruskie', 'Naleśniki z twarogiem', 'Sernik babci']);

    // Wyszukiwanie bez polskich znaków (foldText) też działa.
    await search.fill('zurek');
    await expect(page.getByTestId('recipe-card')).toHaveCount(1);
    await expect(cardTitles(page)).toHaveText(['Żurek staropolski']);

    // Escape czyści frazę.
    await search.press('Escape');
    await expect(search).toHaveValue('');
    await expect(page.getByTestId('recipe-card')).toHaveCount(12);

    // Popularne frazy.
    await page.getByTestId('quick-twaróg').click();
    await expect(search).toHaveValue('twaróg');
    await expect(page.getByTestId('quick-twaróg')).toHaveClass(/is-active/);
    await expect(page.getByTestId('recipe-card')).toHaveCount(3);

    // Przycisk „x” czyści wyszukiwanie i przywraca fokus.
    await page.getByTestId('search-clear').click();
    await expect(search).toHaveValue('');
    await expect(search).toBeFocused();
    await expect(page.getByTestId('recipe-card')).toHaveCount(12);

    // Brak wyników → czytelny pusty stan z możliwością wyczyszczenia filtrów.
    await search.fill('kawior');
    await expect(page.getByTestId('empty-state')).toBeVisible();
    await expect(page.getByTestId('recipe-card')).toHaveCount(0);
    await expect(page.getByTestId('results-count')).toHaveText('0 przepisów');
    await page.getByTestId('reset-filters-empty').click();
    await expect(page.getByTestId('recipe-card')).toHaveCount(12);
    await expect(search).toHaveValue('');
    expect(errors).toEqual([]);
  });

  test('filtruje po kategorii i czasie, sortuje i resetuje filtry z synchronizacją URL', async ({ page }) => {
    const errors = attachErrorCollector(page);
    await gotoApp(page, '');

    await page.getByTestId('category-obiad').click();
    await expect(page.getByTestId('category-obiad')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByTestId('recipe-card')).toHaveCount(3);
    await expect(cardTitles(page)).toHaveText(['Pierogi ruskie', 'Bigos domowy', 'Kurczak curry z kokosem']);
    await expect.poll(async () => (await hashParams(page)).get('kat')).toBe('obiad');

    await page.getByTestId('category-wege').click();
    await expect(page.getByTestId('recipe-card')).toHaveCount(6);
    await expect(page.getByTestId('results-count')).toHaveText('6 przepisów');

    await page.getByTestId('filter-time').selectOption('15');
    await expect(page.getByTestId('recipe-card')).toHaveCount(4);
    await expect(cardTitles(page)).toHaveText([
      'Avocado toast z jajkiem',
      'Sałatka grecka',
      'Owsianka z owocami',
      'Hummus z chrupiącymi warzywami',
    ]);

    await page.getByTestId('filter-sort').selectOption('czas');
    await expect(cardTitles(page)).toHaveText([
      'Owsianka z owocami',
      'Avocado toast z jajkiem',
      'Sałatka grecka',
      'Hummus z chrupiącymi warzywami',
    ]);

    await expect.poll(async () => {
      const params = await hashParams(page);
      return `${params.get('kat')}|${params.get('czas')}|${params.get('sort')}`;
    }).toBe('wege|15|czas');

    await page.getByTestId('reset-filters').click();
    await expect(page.getByTestId('recipe-card')).toHaveCount(12);
    await expect(page.getByTestId('category-wszystkie')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByTestId('filter-time')).toHaveValue('');
    await expect(page.getByTestId('filter-sort')).toHaveValue('polecane');
    await expect.poll(async () => (await hashParams(page)).toString()).toBe('');
    await expect(page.getByTestId('reset-filters')).toHaveCount(0);
    expect(errors).toEqual([]);
  });

  test('sortowanie po ocenie, czasie i alfabetycznie', async ({ page }) => {
    await gotoApp(page, '');
    const sort = page.getByTestId('filter-sort');

    await sort.selectOption('ocena');
    await expect(cardTitles(page).first()).toHaveText('Sernik babci');
    await expect(cardTitles(page).nth(1)).toHaveText('Pierogi ruskie');
    await expect(cardTitles(page).last()).toHaveText('Hummus z chrupiącymi warzywami');
    await expect(page.getByTestId('recipe-card')).toHaveCount(12);

    await sort.selectOption('czas');
    await expect(cardTitles(page).nth(0)).toHaveText('Owsianka z owocami');
    await expect(cardTitles(page).nth(1)).toHaveText('Avocado toast z jajkiem');
    await expect(cardTitles(page).last()).toHaveText('Bigos domowy');

    await sort.selectOption('alfabet');
    await expect(cardTitles(page)).toHaveText([
      'Avocado toast z jajkiem',
      'Bigos domowy',
      'Hummus z chrupiącymi warzywami',
      'Krem pomidorowy z bazylią',
      'Kurczak curry z kokosem',
      'Łosoś z pieca ze szparagami',
      'Naleśniki z twarogiem',
      'Owsianka z owocami',
      'Pierogi ruskie',
      'Sałatka grecka',
      'Sernik babci',
      'Żurek staropolski',
    ]);

    await sort.selectOption('polecane');
    await expect(cardTitles(page)).toHaveText(ALL_TITLES);
  });

  test('deep link z parametrami, powrót z detalu i reset przez nawigację', async ({ page }) => {
    await gotoApp(page, '#/przepisy?kat=zupa&sort=czas');

    await expect(page.getByTestId('recipe-card')).toHaveCount(2);
    await expect(page.getByTestId('results-count')).toHaveText('2 przepisy');
    await expect(cardTitles(page)).toHaveText(['Krem pomidorowy z bazylią', 'Żurek staropolski']);
    await expect(page.getByTestId('category-zupa')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByTestId('filter-sort')).toHaveValue('czas');

    await page.getByTestId('search-input').fill('krem');
    await expect(page.getByTestId('recipe-card')).toHaveCount(1);
    await expect.poll(async () => {
      const params = await hashParams(page);
      return `${params.get('q')}|${params.get('kat')}|${params.get('sort')}`;
    }).toBe('krem|zupa|czas');

    await page.locator('[data-recipe-id="krem-pomidorowy"] .recipe-card-link').click();
    await expect(page.getByTestId('recipe-detail')).toHaveAttribute('data-recipe-id', 'krem-pomidorowy');
    await expect(page.locator('.detail-title')).toHaveText('Krem pomidorowy z bazylią');

    // Powrót z detalu przywraca filtry katalogu.
    const back = page.getByTestId('back-to-catalog');
    await expect(back).toHaveAttribute('href', '#/przepisy?q=krem&kat=zupa&sort=czas');
    await back.click();
    await expect(page.getByTestId('search-input')).toHaveValue('krem');
    await expect(page.getByTestId('recipe-card')).toHaveCount(1);
    await expect(page.getByTestId('category-zupa')).toHaveAttribute('aria-pressed', 'true');

    // Kliknięcie „Przepisy” w nawigacji otwiera pełny katalog (bez filtrów).
    await openNav(page, 'recipes');
    await expect(page.getByTestId('recipe-card')).toHaveCount(12);
    await expect(page.getByTestId('search-input')).toHaveValue('');
    await expect(page).toHaveURL(/#\/przepisy$/);

    // Świeże wejście z parametrami w adresie (np. z zakładki) również działa.
    await gotoApp(page, '#/przepisy?q=twar%C3%B3g&kat=deser');
    await expect(page.getByTestId('search-input')).toHaveValue('twaróg');
    await expect(page.getByTestId('category-deser')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByTestId('recipe-card')).toHaveCount(2);
    await expect(cardTitles(page)).toHaveText(['Naleśniki z twarogiem', 'Sernik babci']);
  });

  test('ulubione z katalogu zapisują się w IndexedDB i przetrwają odświeżenie', async ({ page }) => {
    await gotoApp(page, '');
    const fav = page.getByTestId('fav-pierogi-ruskie');
    await expect(fav).toHaveAttribute('aria-pressed', 'false');

    await fav.click();
    await expect(fav).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByTestId('toast')).toContainText('Pierogi ruskie');
    await expect(page.getByTestId('toast')).toContainText('ulubionych');
    await openNav(page, 'favorites');
    await expect(page.getByTestId('favorites-grid')).toBeVisible();
    await expect(page.getByTestId('favorites-grid').getByTestId('recipe-card')).toHaveCount(1);
    await expect(page.getByTestId('favorites-count')).toContainText('1 ulubiony przepis');

    await expect.poll(async () => (await readStore(page, 'favorites')).map((row) => row.recipeId)).toEqual([
      'pierogi-ruskie',
    ]);

    await page.reload({ waitUntil: 'domcontentloaded' });
    await expect(page.locator('.app-shell')).toBeVisible();
    await expect(page.getByTestId('favorites-grid').getByTestId('recipe-card')).toHaveCount(1);
    await expect(page.locator('[data-recipe-id="pierogi-ruskie"] .fav-btn')).toHaveAttribute('aria-pressed', 'true');

    // Dodanie drugiego ulubionego z katalogu.
    await openNav(page, 'recipes');
    await page.getByTestId('fav-sernik-babci').click();
    await expect(page.getByTestId('fav-sernik-babci')).toHaveAttribute('aria-pressed', 'true');
    await openNav(page, 'favorites');
    await expect(page.getByTestId('favorites-grid').getByTestId('recipe-card')).toHaveCount(2);
    await expect(page.getByTestId('favorites-count')).toContainText('2 ulubione przepisy');

    // Usunięcie z ulubionych.
    await page.getByTestId('fav-pierogi-ruskie').click();
    await expect(page.getByTestId('favorites-grid').getByTestId('recipe-card')).toHaveCount(1);
    await expect(page.getByTestId('fav-sernik-babci')).toHaveAttribute('aria-pressed', 'true');
    await expect.poll(async () => (await readStore(page, 'favorites')).map((row) => row.recipeId)).toEqual([
      'sernik-babci',
    ]);

    await page.reload({ waitUntil: 'domcontentloaded' });
    await expect(page.locator('.app-shell')).toBeVisible();
    await expect(page.getByTestId('favorites-grid').getByTestId('recipe-card')).toHaveCount(1);

    await page.getByTestId('fav-sernik-babci').click();
    await expect(page.getByTestId('favorites-empty')).toBeVisible();
    await expect
      .poll(async () => (await readStore(page, 'favorites')).length)
      .toBe(0);

    await page.reload({ waitUntil: 'domcontentloaded' });
    await expect(page.locator('.app-shell')).toBeVisible();
    await expect(page.getByTestId('favorites-empty')).toBeVisible();
    await expect(page.getByTestId('favorites-count')).toContainText('Przepisy, do których wracasz');
  });

  test('nieznana trasa i obca kotwica prowadzą do katalogu lub strony 404', async ({ page }) => {
    await gotoApp(page, '#/nie-ma-takiej-strony');
    await expect(page.getByTestId('not-found')).toBeVisible();
    await expect(page.getByTestId('not-found')).toContainText('Ta strona nie istnieje');
    await page.getByTestId('not-found').getByRole('link', { name: 'Wróć do przepisów' }).click();
    await expect(page.getByTestId('recipe-card')).toHaveCount(12);

    // Kotwica spoza routera (np. stary link #main-content) nie psuje widoku.
    await gotoApp(page, '#main-content');
    await expect(page.getByTestId('recipe-card')).toHaveCount(12);
  });
});
