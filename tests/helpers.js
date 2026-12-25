import { expect } from '@playwright/test';

export const DB_NAME = 'kulinaria-db';
export const SEED_VERSION = 'r02-1';

export const CUSTOM_RECIPE = {
  title: 'Kluski śląskie babci Halinki',
  category: 'obiad',
  description: 'Miękkie kluski z dziurką, podawane z okrasą z cebulki i skwarkami.',
  prepTime: '45',
  difficulty: 'Średni',
  servings: '4',
  kcal: '320',
  ingredients: '500 g mąki pszennej\n250 ml mleka\n2 jajka\n1 łyżeczka soli\nsól do smaku',
  steps:
    'Ziemniaki ugotuj i przeciśnij przez praskę.\nWymieszaj z mąką ziemniaczaną i jajkiem.\nFormuj kluski i gotuj 2 minuty od wypłynięcia.',
  tip: 'Podawaj z okrasą z cebulki i skwarkami.',
};

/** Zbiera błędy strony (wyjątki JS + console.error), żeby test mógł sprawdzić ich brak. */
export function attachErrorCollector(page, { ignoreNetworkIds = [] } = {}) {
  const errors = [];
  page.on('pageerror', (error) => errors.push(`pageerror: ${error.message}`));
  page.on('console', (message) => {
    if (message.type() !== 'error') return;
    const text = message.text();
    const location = message.location()?.url || '';
    if (ignoreNetworkIds.some((part) => text.includes(part) || location.includes(part))) return;
    errors.push(`console: ${text}`);
  });
  return errors;
}

/** Otwiera aplikację pod wskazaną trasą (hash) i czeka na koniec ekranu startowego. */
export async function gotoApp(page, hash = '') {
  await page.goto(`/${hash}`, { waitUntil: 'domcontentloaded' });
  await expect(page.locator('.app-shell')).toBeVisible({ timeout: 15_000 });
}

/** Klika pozycję nawigacji: w sidebarze (desktop) albo w dolnym pasku (mobile). */
export async function openNav(page, key) {
  for (const testId of [`nav-${key}`, `bottom-nav-${key}`]) {
    const locator = page.getByTestId(testId);
    if ((await locator.count()) > 0 && (await locator.first().isVisible())) {
      await locator.first().click();
      return;
    }
  }
  throw new Error(`Nie znaleziono widocznej nawigacji dla „${key}”.`);
}

/** Odczytuje wszystkie rekordy z magazynu IndexedDB. */
export function readStore(page, storeName) {
  return page.evaluate(
    ({ dbName, name }) =>
      new Promise((resolve, reject) => {
        const request = indexedDB.open(dbName);
        request.onerror = () => reject(request.error);
        request.onsuccess = () => {
          const db = request.result;
          if (!db.objectStoreNames.contains(name)) {
            db.close();
            resolve([]);
            return;
          }
          const tx = db.transaction(name, 'readonly');
          const getAll = tx.objectStore(name).getAll();
          getAll.onsuccess = () => {
            const result = getAll.result;
            tx.oncomplete = () => {
              db.close();
              resolve(result);
            };
          };
          getAll.onerror = () => {
            db.close();
            reject(getAll.error);
          };
        };
      }),
    { dbName: DB_NAME, name: storeName },
  );
}

/** Informacje o schemacie bazy: wersja, magazyny, klucze i indeksy. */
export function readDbInfo(page) {
  return page.evaluate(
    (dbName) =>
      new Promise((resolve, reject) => {
        const open = indexedDB.open(dbName);
        open.onerror = () => reject(open.error);
        open.onsuccess = async () => {
          const db = open.result;
          const stores = [...db.objectStoreNames].sort().map((name) => {
            const tx = db.transaction(name, 'readonly');
            const store = tx.objectStore(name);
            return {
              name,
              keyPath: store.keyPath,
              autoIncrement: store.autoIncrement,
              indexes: [...store.indexNames].sort(),
            };
          });
          const databases =
            typeof indexedDB.databases === 'function' ? await indexedDB.databases() : [];
          const info = { version: db.version, stores, databases };
          db.close();
          resolve(info);
        };
      }),
    DB_NAME,
  );
}

/** Wykonuje transakcję zapisu w IndexedDB (do testów odporności / reseedowania). */
export function mutateStores(page, storeNames, mode, operations) {
  return page.evaluate(
    ({ dbName, names, txMode, ops }) =>
      new Promise((resolve, reject) => {
        const request = indexedDB.open(dbName);
        request.onerror = () => reject(request.error);
        request.onsuccess = () => {
          const db = request.result;
          const tx = db.transaction(names, txMode);
          const results = [];
          for (const op of ops) {
            const store = tx.objectStore(op.store);
            if (op.type === 'clear') store.clear();
            else if (op.type === 'delete') store.delete(op.key);
            else if (op.type === 'put') store.put(op.value);
            else if (op.type === 'get') {
              const getReq = store.get(op.key);
              getReq.onsuccess = () => results.push({ key: op.key, value: getReq.result ?? null });
            }
          }
          tx.oncomplete = () => {
            db.close();
            resolve(results);
          };
          tx.onerror = () => {
            db.close();
            reject(tx.error);
          };
          tx.onabort = () => {
            db.close();
            reject(tx.error || new Error('Transakcja przerwana'));
          };
        };
      }),
    { dbName: DB_NAME, names: storeNames, txMode: mode, ops: operations },
  );
}

/** Czeka, aż Service Worker będzie aktywny i przejmie kontrolę nad stroną. */
export async function waitForServiceWorkerControl(page) {
  await page.waitForFunction(
    () =>
      'serviceWorker' in navigator &&
      Boolean(navigator.serviceWorker.controller) &&
      Boolean(navigator.serviceWorker.controller.scriptURL),
    undefined,
    { timeout: 20_000 },
  );
}

/** Wypełnia formularz nowego przepisu i zapisuje go. Zwraca id utworzonego przepisu. */
export async function createCustomRecipeUI(page, overrides = {}) {
  const data = { ...CUSTOM_RECIPE, ...overrides };
  await gotoApp(page, '#/nowy-przepis');
  await page.getByTestId('recipe-title').fill(data.title);
  await page.getByTestId('recipe-category').selectOption(data.category);
  await page.getByTestId('recipe-time').fill(data.prepTime);
  await page.getByTestId('recipe-difficulty').selectOption(data.difficulty);
  await page.getByTestId('recipe-servings').fill(data.servings);
  await page.getByTestId('recipe-kcal').fill(data.kcal);
  await page.getByTestId('recipe-description').fill(data.description);
  await page.getByTestId('recipe-ingredients').fill(data.ingredients);
  await page.getByTestId('recipe-steps').fill(data.steps);
  if (data.tip) await page.getByTestId('recipe-tip').fill(data.tip);
  await page.getByTestId('recipe-submit').click();
  await expect(page.getByTestId('recipe-detail')).toBeVisible();
  return page.getByTestId('recipe-detail').getAttribute('data-recipe-id');
}

/** Przypisuje przepis do slotu planu przez modal wyboru. */
export async function assignMeal(page, slotKey, recipeId, searchText = '') {
  await page.getByTestId(`slot-${slotKey}`).click();
  const picker = page.getByTestId('recipe-picker');
  await expect(picker).toBeVisible();
  if (searchText) await page.getByTestId('picker-search').fill(searchText);
  await page.getByTestId(`pick-${recipeId}`).click();
  await expect(picker).toBeHidden();
}

/** Zwraca listę widocznych pozycji listy zakupów w kolejności wyświetlania. */
export async function shoppingRows(page) {
  return page.getByTestId('shopping-item').evaluateAll((nodes) =>
    nodes.map((node) => ({
      name: node.getAttribute('data-name'),
      text: node.textContent.replace(/\s+/g, ' ').trim(),
      checked: node.classList.contains('is-checked'),
    })),
  );
}

/** Zamienia liczbę z polskim przecinkiem na number. */
export function plNumber(text) {
  return Number(String(text).replace(/\s/g, '').replace(',', '.'));
}
