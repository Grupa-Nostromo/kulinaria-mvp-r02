import { expect, test } from '@playwright/test';
import {
  CUSTOM_RECIPE,
  DB_NAME,
  SEED_VERSION,
  assignMeal,
  createCustomRecipeUI,
  gotoApp,
  mutateStores,
  openNav,
  readDbInfo,
  readStore,
} from './helpers.js';

const STORE_NAMES = ['favorites', 'meta', 'planner', 'recipes', 'shopping'];
const SEED_IDS = [
  'pierogi-ruskie',
  'zurek-staropolski',
  'bigos-domowy',
  'nalesniki-z-twarogiem',
  'avocado-toast',
  'krem-pomidorowy',
  'kurczak-curry',
  'salatka-grecka',
  'owsianka-z-owocami',
  'losos-z-pieca',
  'sernik-babci',
  'hummus-z-warzywami',
];

test.describe('IndexedDB — trwałość i odporność danych', () => {
  test('schemat bazy: wersja, magazyny, klucze, indeksy i dane startowe', async ({ page }) => {
    await gotoApp(page, '#/przepisy');
    await expect(page.getByTestId('recipe-card')).toHaveCount(12);

    const info = await readDbInfo(page);
    expect(info.version).toBe(1);
    expect(info.databases.some((db) => db.name === DB_NAME && db.version === 1)).toBe(true);
    expect(info.stores).toEqual([
      { name: 'favorites', keyPath: 'recipeId', autoIncrement: false, indexes: [] },
      { name: 'meta', keyPath: 'key', autoIncrement: false, indexes: [] },
      { name: 'planner', keyPath: 'id', autoIncrement: false, indexes: [] },
      { name: 'recipes', keyPath: 'id', autoIncrement: false, indexes: ['by_category'] },
      { name: 'shopping', keyPath: 'id', autoIncrement: false, indexes: [] },
    ]);

    await expect.poll(async () => (await readStore(page, 'recipes')).length).toBe(12);
    const recipes = await readStore(page, 'recipes');
    // getAll zwraca rekordy w kolejności kluczy (id), a nie kolejności zasiewu.
    expect(recipes.map((recipe) => recipe.id).sort()).toEqual([...SEED_IDS].sort());
    expect(recipes.every((recipe) => recipe.isCustom === false)).toBe(true);
    const pierogi = recipes.find((recipe) => recipe.id === 'pierogi-ruskie');
    expect(pierogi).toMatchObject({
      title: 'Pierogi ruskie',
      category: 'obiad',
      prepTime: 75,
      difficulty: 'Średni',
      servings: 4,
      kcal: 540,
      rating: 4.9,
      reviews: 128,
      art: 'pierogi',
    });
    expect(pierogi.ingredients).toHaveLength(9);
    expect(pierogi.ingredients[0]).toMatchObject({ amount: 500, unit: 'g', name: 'mąki pszennej' });
    expect(pierogi.steps).toHaveLength(5);

    const metaRows = await readStore(page, 'meta');
    const meta = Object.fromEntries(metaRows.map((row) => [row.key, row.value]));
    expect(meta.seedVersion).toBe(SEED_VERSION);
    expect(meta.appVersion).toBe('0.2.0');
    expect(Number.isNaN(Date.parse(meta.seededAt))).toBe(false);

    // Plan nie jest zapisywany, dopóki użytkownik nie doda pierwszego posiłku — aplikacja
    // normalizuje brak rekordu do pustego planu tygodnia.
    expect(await readStore(page, 'planner')).toEqual([]);
    expect(await readStore(page, 'favorites')).toEqual([]);
    expect(await readStore(page, 'shopping')).toEqual([]);

    // Indeks `by_category` działa poprawnie (3 przepisy w kategorii obiad).
    const obiady = await page.evaluate(
      (dbName) =>
        new Promise((resolve, reject) => {
          const open = indexedDB.open(dbName);
          open.onerror = () => reject(open.error);
          open.onsuccess = () => {
            const db = open.result;
            const tx = db.transaction('recipes', 'readonly');
            const req = tx.objectStore('recipes').index('by_category').getAll('obiad');
            req.onsuccess = () => {
              const ids = req.result.map((recipe) => recipe.id).sort();
              db.close();
              resolve(ids);
            };
            req.onerror = () => reject(req.error);
          };
        }),
      DB_NAME,
    );
    expect(obiady).toEqual(['bigos-domowy', 'kurczak-curry', 'pierogi-ruskie']);

    // Wszystkie magazyny są dostępne w jednej transakcji wielomagazynowej.
    expect(STORE_NAMES).toHaveLength(info.stores.length);
  });

  test('zapisuje wszystkie typy danych z metadanymi i odtwarza je po odświeżeniu', async ({ page }) => {
    await gotoApp(page, '#/przepis/pierogi-ruskie');
    await page.getByTestId('detail-favorite').click();
    await expect(page.getByTestId('detail-favorite')).toHaveAttribute('aria-pressed', 'true');
    await page.getByTestId('add-to-shopping').click();
    await expect(page.getByTestId('toast')).toContainText('Dodano do listy zakupów: 9 składników');

    await gotoApp(page, '#/zakupy');
    await page.getByTestId('manual-name').fill('Kawa ziarnista');
    await page.getByTestId('manual-amount').fill('250');
    await page.getByTestId('manual-unit').selectOption('g');
    await page.getByTestId('manual-submit').click();
    await expect(page.getByTestId('manual-name')).toHaveValue('');

    await gotoApp(page, '#/plan');
    await assignMeal(page, 'pt-kolacja', 'pierogi-ruskie');

    const customId = await createCustomRecipeUI(page, {
      title: 'Kawa mrożona po domowemu',
      category: 'deser',
      prepTime: '5',
      servings: '2',
      ingredients: '250 ml kawy\n2 gałki lodów waniliowych',
      steps: 'Zaparz mocną kawę i ostudź.\nZalej lody kawą i podawaj od razu.',
    });

    // Kształt rekordów w IndexedDB.
    await expect.poll(async () => (await readStore(page, 'shopping')).length).toBe(10);
    const favorites = await readStore(page, 'favorites');
    expect(favorites).toHaveLength(1);
    expect(favorites[0]).toMatchObject({ recipeId: 'pierogi-ruskie' });
    expect(Object.keys(favorites[0]).sort()).toEqual(['addedAt', 'recipeId']);
    expect(Number.isNaN(Date.parse(favorites[0].addedAt))).toBe(false);

    const planner = await readStore(page, 'planner');
    expect(planner).toHaveLength(1);
    expect(planner[0].id).toBe('week');
    expect(planner[0].slots['pt-kolacja'].recipeId).toBe('pierogi-ruskie');
    expect(Number.isNaN(Date.parse(planner[0].slots['pt-kolacja'].addedAt))).toBe(false);
    expect(Object.keys(planner[0].slots)).toEqual(['pt-kolacja']);

    const shopping = await readStore(page, 'shopping');
    const manual = shopping.find((item) => item.name === 'kawa ziarnista');
    expect(manual).toBeDefined();
    expect(manual).toMatchObject({
      name: 'kawa ziarnista',
      ingredientKey: 'kawa ziarnista|g',
      amount: 250,
      unit: 'g',
      checked: false,
      sources: ['manual'],
    });
    expect(typeof manual.id).toBe('string');
    expect(manual.id.length).toBeGreaterThan(5);
    expect(Number.isNaN(Date.parse(manual.createdAt))).toBe(false);
    expect(manual.updatedAt).toBeUndefined();
    const flour = shopping.find((item) => item.name === 'mąka pszenna');
    expect(flour).toMatchObject({ amount: 500, unit: 'g', checked: false, sources: ['pierogi-ruskie'] });

    const recipes = await readStore(page, 'recipes');
    expect(recipes).toHaveLength(13);
    const custom = recipes.find((recipe) => recipe.id === customId);
    expect(custom).toMatchObject({ title: 'Kawa mrożona po domowemu', category: 'deser', isCustom: true });
    expect(Object.keys(custom).sort()).toEqual(
      [
        'accent',
        'art',
        'category',
        'createdAt',
        'description',
        'difficulty',
        'id',
        'ingredients',
        'isCustom',
        'kcal',
        'prepTime',
        'rating',
        'reviews',
        'servings',
        'steps',
        'tags',
        'tip',
        'title',
      ].sort(),
    );

    // Pełne odświeżenie aplikacji odtwarza stan z bazy.
    await gotoApp(page, '#/przepisy');
    await page.reload({ waitUntil: 'domcontentloaded' });
    await expect(page.locator('.app-shell')).toBeVisible();
    await expect(page.getByTestId('recipe-card')).toHaveCount(13);
    await expect(page.locator(`[data-recipe-id="${customId}"] .recipe-card-title`)).toHaveText(
      'Kawa mrożona po domowemu',
    );

    await openNav(page, 'favorites');
    await expect(page.getByTestId('favorites-grid').getByTestId('recipe-card')).toHaveCount(1);
    await openNav(page, 'planner');
    await expect(page.getByTestId('slot-pt-kolacja')).toContainText('Pierogi ruskie');
    await expect(page.getByTestId('planned-count')).toHaveText('1 z 21 posiłków');
    await openNav(page, 'shopping');
    await expect(page.getByTestId('shopping-item')).toHaveCount(10);
    await expect(page.locator('.shop-item[data-name="kawa ziarnista"]')).toContainText('250 g');
  });

  test('ponowne wgranie przepisów startowych zachowuje własne przepisy i pozostałe dane', async ({ page }) => {
    const customId = await createCustomRecipeUI(page);

    await gotoApp(page, '#/przepis/pierogi-ruskie');
    await page.getByTestId('detail-favorite').click();
    await page.getByTestId('add-to-shopping').click();
    await expect(page.getByTestId('toast')).toContainText('Dodano do listy zakupów: 9 składników');
    await gotoApp(page, '#/plan');
    await assignMeal(page, 'nd-obiad', customId);
    await expect(page.getByTestId('toast')).toContainText('Zaplanowano: Niedziela · Obiad');

    await expect.poll(async () => (await readStore(page, 'recipes')).length).toBe(13);
    const before = await readStore(page, 'recipes');
    const customBefore = before.find((recipe) => recipe.id === customId);
    expect(customBefore.title).toBe(CUSTOM_RECIPE.title);

    // Symulujemy starszą wersję danych startowych: brak seedVersion, brak jednego z przepisów,
    // zmieniona treść innego przepisu startowego i brak daty pierwszego zasiewu.
    await mutateStores(page, ['recipes', 'meta'], 'readwrite', [
      { type: 'delete', store: 'meta', key: 'seedVersion' },
      { type: 'delete', store: 'meta', key: 'seededAt' },
      { type: 'delete', store: 'recipes', key: 'pierogi-ruskie' },
      { type: 'put', store: 'recipes', value: { ...before.find((r) => r.id === 'bigos-domowy'), title: 'Bigos (stara wersja)' } },
    ]);

    await page.reload({ waitUntil: 'domcontentloaded' });
    await expect(page.locator('.app-shell')).toBeVisible();

    // Po odświeżeniu initDatabase uzupełnia 12 przepisów startowych, nie ruszając własnego.
    await expect.poll(async () => (await readStore(page, 'recipes')).length).toBe(13);
    const after = await readStore(page, 'recipes');
    const afterIds = after.map((recipe) => recipe.id);
    expect(afterIds.filter((id) => SEED_IDS.includes(id)).sort()).toEqual([...SEED_IDS].sort());
    expect(afterIds.filter((id) => id.startsWith('custom-'))).toEqual([customId]);
    expect(after.find((recipe) => recipe.id === 'pierogi-ruskie')?.title).toBe('Pierogi ruskie');
    expect(after.find((recipe) => recipe.id === 'bigos-domowy')?.title).toBe('Bigos domowy');
    expect(after.find((recipe) => recipe.id === customId)).toEqual(customBefore);

    const meta = Object.fromEntries((await readStore(page, 'meta')).map((row) => [row.key, row.value]));
    expect(meta.seedVersion).toBe(SEED_VERSION);
    expect(Number.isNaN(Date.parse(meta.seededAt))).toBe(false);

    // Ulubione, plan i zakupy przetrwały ponowny zasiew.
    expect((await readStore(page, 'favorites')).map((row) => row.recipeId)).toEqual(['pierogi-ruskie']);
    expect((await readStore(page, 'shopping')).length).toBe(9);
    const planner = await readStore(page, 'planner');
    expect(planner.find((row) => row.id === 'week')?.slots['nd-obiad']?.recipeId).toBe(customId);

    await openNav(page, 'recipes');
    await expect(page.getByTestId('recipe-card')).toHaveCount(13);
    await expect(page.locator(`[data-recipe-id="${customId}"]`)).toBeVisible();
    await expect(page.locator('[data-recipe-id="pierogi-ruskie"]')).toBeVisible();
    await openNav(page, 'planner');
    await expect(page.getByTestId('slot-nd-obiad')).toContainText(CUSTOM_RECIPE.title);
  });

  test('brak rekordu planu i uszkodzone dane planu są bezpiecznie normalizowane', async ({ page }) => {
    await gotoApp(page, '#/plan');
    await expect(page.getByTestId('planned-count')).toHaveText('0 z 21 posiłków');

    // Brak rekordu planu w bazie.
    await mutateStores(page, ['planner'], 'readwrite', [{ type: 'clear', store: 'planner' }]);
    await page.reload({ waitUntil: 'domcontentloaded' });
    await expect(page.locator('.app-shell')).toBeVisible();
    await expect(page.getByTestId('planned-count')).toHaveText('0 z 21 posiłków');
    await expect(page.locator('.planner-board [data-testid^="slot-"]')).toHaveCount(21);
    await expect.poll(async () => (await readStore(page, 'planner')).length).toBe(0);

    // Uszkodzony rekord (slots nieobiektowe) nie wywraca planu.
    await mutateStores(page, ['planner'], 'readwrite', [
      { type: 'put', store: 'planner', value: { id: 'week', slots: 'uszkodzone' } },
    ]);
    await page.reload({ waitUntil: 'domcontentloaded' });
    await expect(page.locator('.app-shell')).toBeVisible();
    await expect(page.getByTestId('planned-count')).toHaveText('0 z 21 posiłków');
    await expect(page.getByTestId('plan-to-shopping')).toBeDisabled();

    // Plan z nieistniejącym przepisem: licznik pokazuje slot, ale dodanie do zakupów go pomija.
    await mutateStores(page, ['planner'], 'readwrite', [
      {
        type: 'put',
        store: 'planner',
        value: { id: 'week', slots: { 'pon-obiad': { recipeId: 'nie-ma-takiego', addedAt: new Date().toISOString() } } },
      },
    ]);
    await page.reload({ waitUntil: 'domcontentloaded' });
    await expect(page.locator('.app-shell')).toBeVisible();
    await expect(page.getByTestId('planned-count')).toHaveText('0 z 21 posiłków');
    await expect(page.locator('.slot-filled')).toHaveCount(0);
  });

  test('świeża baza powstaje po usunięciu IndexedDB (jak pierwsza wizyta)', async ({ page, context }) => {
    await gotoApp(page, '#/przepisy');
    await page.getByTestId('fav-pierogi-ruskie').click();
    await expect.poll(async () => (await readStore(page, 'favorites')).length).toBe(1);

    // Strona pomocnicza w tym samym origin, bez otwartego połączenia z bazą aplikacji.
    await context.route('**/__test_blank.html', (route) =>
      route.fulfill({ status: 200, contentType: 'text/html', body: '<!doctype html><title>blank</title>' }),
    );
    await page.goto('/__test_blank.html');
    const deleted = await page.evaluate(
      (dbName) =>
        new Promise((resolve) => {
          const req = indexedDB.deleteDatabase(dbName);
          req.onsuccess = () => resolve(true);
          req.onerror = () => resolve(false);
          req.onblocked = () => resolve(false);
        }),
      DB_NAME,
    );
    expect(deleted).toBe(true);

    await gotoApp(page, '#/przepisy');
    await expect(page.getByTestId('recipe-card')).toHaveCount(12);
    await expect(page.getByTestId('fav-pierogi-ruskie')).toHaveAttribute('aria-pressed', 'false');
    await expect.poll(async () => (await readStore(page, 'recipes')).length).toBe(12);
    expect(await readStore(page, 'favorites')).toEqual([]);
    const meta = Object.fromEntries((await readStore(page, 'meta')).map((row) => [row.key, row.value]));
    expect(meta.seedVersion).toBe(SEED_VERSION);
  });

  test('brak dostępnego IndexedDB pokazuje czytelny ekran błędu zamiast pustej strony', async ({ page }) => {
    const pageErrors = [];
    page.on('pageerror', (error) => pageErrors.push(error.message));
    await page.addInitScript(() => {
      Object.defineProperty(window, 'indexedDB', { configurable: true, get: () => undefined });
    });
    await page.goto('/', { waitUntil: 'domcontentloaded' });
    const errorScreen = page.getByTestId('app-error');
    await expect(errorScreen).toBeVisible();
    await expect(errorScreen).toContainText('Nie udało się otworzyć pamięci aplikacji');
    await expect(errorScreen).toContainText('IndexedDB nie jest dostępne w tej przeglądarce.');
    await expect(errorScreen.getByRole('button', { name: 'Spróbuj ponownie' })).toBeVisible();
    await expect(page.getByTestId('recipe-card')).toHaveCount(0);
    expect(pageErrors).toEqual([]);
  });
});
