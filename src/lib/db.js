/**
 * Warstwa IndexedDB dla Kulinaria MVP R02.
 * Baza: kulinaria-db (wersja 1), magazyny: recipes, favorites, planner, shopping, meta.
 */
export const DB_NAME = 'kulinaria-db';
export const DB_VERSION = 1;

export const STORES = {
  recipes: 'recipes',
  favorites: 'favorites',
  planner: 'planner',
  shopping: 'shopping',
  meta: 'meta',
};

let dbPromise = null;

export function openKulinariaDB() {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB nie jest dostępne w tej przeglądarce.'));
      return;
    }
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORES.recipes)) {
        const store = db.createObjectStore(STORES.recipes, { keyPath: 'id' });
        store.createIndex('by_category', 'category', { unique: false });
      }
      if (!db.objectStoreNames.contains(STORES.favorites)) {
        db.createObjectStore(STORES.favorites, { keyPath: 'recipeId' });
      }
      if (!db.objectStoreNames.contains(STORES.planner)) {
        db.createObjectStore(STORES.planner, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORES.shopping)) {
        db.createObjectStore(STORES.shopping, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORES.meta)) {
        db.createObjectStore(STORES.meta, { keyPath: 'key' });
      }
    };
    request.onsuccess = () => {
      const db = request.result;
      db.onversionchange = () => {
        db.close();
        dbPromise = null;
      };
      resolve(db);
    };
    request.onerror = () => reject(request.error || new Error('Nie udało się otworzyć bazy danych.'));
    request.onblocked = () => reject(new Error('Baza danych jest zablokowana przez inną kartę.'));
  });
  return dbPromise;
}

function requestResult(request) {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

function transactionDone(tx) {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error || new Error('Transakcja IndexedDB zakończyła się błędem.'));
    tx.onabort = () => reject(tx.error || new Error('Transakcja IndexedDB została przerwana.'));
  });
}

async function getAll(storeName) {
  const db = await openKulinariaDB();
  const tx = db.transaction(storeName, 'readonly');
  const done = transactionDone(tx);
  const result = await requestResult(tx.objectStore(storeName).getAll());
  await done;
  return result;
}

async function putOne(storeName, value) {
  const db = await openKulinariaDB();
  const tx = db.transaction(storeName, 'readwrite');
  tx.objectStore(storeName).put(value);
  await transactionDone(tx);
  return value;
}

async function deleteOne(storeName, key) {
  const db = await openKulinariaDB();
  const tx = db.transaction(storeName, 'readwrite');
  tx.objectStore(storeName).delete(key);
  await transactionDone(tx);
}

async function replaceAll(storeName, values) {
  const db = await openKulinariaDB();
  const tx = db.transaction(storeName, 'readwrite');
  const store = tx.objectStore(storeName);
  store.clear();
  for (const value of values) store.put(value);
  await transactionDone(tx);
}

export const getRecipes = () => getAll(STORES.recipes);
export const getFavorites = () => getAll(STORES.favorites);
export const getShopping = () => getAll(STORES.shopping);
export const getPlannerRecords = () => getAll(STORES.planner);
export const getMeta = () => getAll(STORES.meta);

export const putRecipe = (recipe) => putOne(STORES.recipes, recipe);
export const deleteRecipeRecord = (id) => deleteOne(STORES.recipes, id);
export const putFavorite = (favorite) => putOne(STORES.favorites, favorite);
export const deleteFavoriteRecord = (recipeId) => deleteOne(STORES.favorites, recipeId);
export const replaceShopping = (items) => replaceAll(STORES.shopping, items);
export const replacePlanner = (plan) => putOne(STORES.planner, plan);

export async function getMetaValue(key) {
  const db = await openKulinariaDB();
  const tx = db.transaction(STORES.meta, 'readonly');
  const done = transactionDone(tx);
  const record = await requestResult(tx.objectStore(STORES.meta).get(key));
  await done;
  return record?.value;
}

export async function setMetaValue(key, value) {
  return putOne(STORES.meta, { key, value });
}

/**
 * Tworzy bazę i wgrywa wbudowane przepisy, zachowując przepisy użytkownika.
 * `seedVersion` pozwala bezpiecznie odświeżyć wbudowany zestaw przy aktualizacji.
 */
export async function initDatabase(seedRecipes, seedVersion, appVersion) {
  const db = await openKulinariaDB();
  const currentSeed = await getMetaValue('seedVersion');
  if (currentSeed !== seedVersion) {
    await new Promise((resolve, reject) => {
      const tx = db.transaction([STORES.recipes, STORES.meta], 'readwrite');
      const recipesStore = tx.objectStore(STORES.recipes);
      const metaStore = tx.objectStore(STORES.meta);
      for (const recipe of seedRecipes) {
        recipesStore.put({ ...recipe, isCustom: false });
      }
      metaStore.put({ key: 'seedVersion', value: seedVersion });
      const seededAtRequest = metaStore.get('seededAt');
      seededAtRequest.onsuccess = () => {
        if (!seededAtRequest.result) {
          metaStore.put({ key: 'seededAt', value: new Date().toISOString() });
        }
      };
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error || new Error('Nie udało się zapisać przepisów startowych.'));
      tx.onabort = () => reject(tx.error || new Error('Przerwano zapis przepisów startowych.'));
    });
  }
  await setMetaValue('appVersion', appVersion);
  const seededAt = await getMetaValue('seededAt');
  if (!seededAt) await setMetaValue('seededAt', new Date().toISOString());
}

/**
 * Atomowe usunięcie własnego przepisu wraz z powiązanymi ulubionymi, planem i listą zakupów.
 */
export async function deleteCustomRecipeCascade({ recipeId, favorites, shopping, plan }) {
  const db = await openKulinariaDB();
  const tx = db.transaction(
    [STORES.recipes, STORES.favorites, STORES.shopping, STORES.planner],
    'readwrite',
  );
  tx.objectStore(STORES.recipes).delete(recipeId);
  tx.objectStore(STORES.favorites).delete(recipeId);
  const shoppingStore = tx.objectStore(STORES.shopping);
  shoppingStore.clear();
  for (const item of shopping) shoppingStore.put(item);
  tx.objectStore(STORES.planner).put(plan);
  await transactionDone(tx);
}

export async function resetAllUserData() {
  const db = await openKulinariaDB();
  const tx = db.transaction(
    [STORES.favorites, STORES.shopping, STORES.planner, STORES.recipes, STORES.meta],
    'readwrite',
  );
  tx.objectStore(STORES.favorites).clear();
  tx.objectStore(STORES.shopping).clear();
  tx.objectStore(STORES.planner).clear();
  tx.objectStore(STORES.recipes).clear();
  tx.objectStore(STORES.meta).clear();
  await transactionDone(tx);
}

export function closeKulinariaDB() {
  if (!dbPromise) return;
  dbPromise.then((db) => db.close()).catch(() => {});
  dbPromise = null;
}
