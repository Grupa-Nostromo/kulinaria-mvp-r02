import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { SEED_RECIPES, SEED_VERSION } from '../data/seedRecipes.js';
import {
  deleteCustomRecipeCascade,
  deleteFavoriteRecord,
  getFavorites,
  getMeta,
  getPlannerRecords,
  getRecipes,
  getShopping,
  initDatabase,
  putFavorite,
  putRecipe,
  replacePlanner,
  replaceShopping,
} from '../lib/db.js';
import { pluralPl } from '../lib/format.js';
import {
  EMPTY_PLAN,
  getDay,
  getMeal,
  normalizePlan,
  orderedPlanEntries,
  slotId,
} from '../lib/planner.js';
import {
  addManualShoppingItem,
  makeId,
  mergeRecipeIntoShopping,
  removeRecipeSourceFromShopping,
} from '../lib/shopping.js';

export const APP_VERSION = '0.2.0';
export const APP_RELEASE = 'MVP R02';

function sortRecipes(list) {
  const seedOrder = new Map(SEED_RECIPES.map((recipe, index) => [recipe.id, index]));
  return [...list].sort((a, b) => {
    const aSeed = seedOrder.has(a.id);
    const bSeed = seedOrder.has(b.id);
    if (aSeed && bSeed) return seedOrder.get(a.id) - seedOrder.get(b.id);
    if (aSeed !== bSeed) return aSeed ? -1 : 1;
    const timeDiff = (Date.parse(a.createdAt) || 0) - (Date.parse(b.createdAt) || 0);
    if (timeDiff !== 0) return timeDiff;
    return String(a.title).localeCompare(String(b.title), 'pl');
  });
}

export function useKulinaria() {
  const [status, setStatus] = useState('loading');
  const [error, setError] = useState(null);
  const [recipes, setRecipes] = useState([]);
  const [favorites, setFavorites] = useState([]);
  const [shopping, setShopping] = useState([]);
  const [plan, setPlan] = useState(EMPTY_PLAN);
  const [meta, setMeta] = useState({});
  const [toast, setToast] = useState(null);

  const recipesRef = useRef([]);
  const favoritesRef = useRef([]);
  const shoppingRef = useRef([]);
  const planRef = useRef(EMPTY_PLAN);
  const toastTimer = useRef(null);

  const applyRecipes = useCallback((next) => {
    recipesRef.current = next;
    setRecipes(next);
  }, []);
  const applyFavorites = useCallback((next) => {
    favoritesRef.current = next;
    setFavorites(next);
  }, []);
  const applyShopping = useCallback((next) => {
    shoppingRef.current = next;
    setShopping(next);
  }, []);
  const applyPlan = useCallback((next) => {
    planRef.current = next;
    setPlan(next);
  }, []);

  const dismissToast = useCallback(() => {
    if (toastTimer.current) clearTimeout(toastTimer.current);
    setToast(null);
  }, []);

  const showToast = useCallback((message, tone = 'success') => {
    if (toastTimer.current) clearTimeout(toastTimer.current);
    setToast({ id: makeId('toast'), message, tone });
    toastTimer.current = setTimeout(() => setToast(null), 3400);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimer.current) clearTimeout(toastTimer.current);
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        await initDatabase(SEED_RECIPES, SEED_VERSION, APP_VERSION);
        const [recipeRows, favoriteRows, shoppingRows, plannerRows, metaRows] = await Promise.all([
          getRecipes(),
          getFavorites(),
          getShopping(),
          getPlannerRecords(),
          getMeta(),
        ]);
        if (cancelled) return;
        applyRecipes(sortRecipes(recipeRows));
        applyFavorites(favoriteRows);
        applyShopping(shoppingRows);
        applyPlan(normalizePlan(plannerRows.find((row) => row.id === 'week') || plannerRows[0]));
        setMeta(Object.fromEntries(metaRows.map((row) => [row.key, row.value])));
        setStatus('ready');
      } catch (err) {
        console.error('Kulinaria: błąd inicjalizacji IndexedDB', err);
        if (!cancelled) {
          setError(err?.message || 'Nie udało się otworzyć pamięci aplikacji.');
          setStatus('error');
        }
      }
    }
    load();
    return () => {
      cancelled = true;
    };
  }, [applyFavorites, applyPlan, applyRecipes, applyShopping]);

  const recipeById = useMemo(() => new Map(recipes.map((recipe) => [recipe.id, recipe])), [recipes]);

  const favoriteIds = useMemo(
    () => new Set(favorites.map((favorite) => favorite.recipeId)),
    [favorites],
  );

  const toggleFavorite = useCallback(
    async (recipeId, title) => {
      const previous = favoritesRef.current;
      const existing = previous.find((favorite) => favorite.recipeId === recipeId);
      const record = { recipeId, addedAt: new Date().toISOString() };
      const next = existing
        ? previous.filter((favorite) => favorite.recipeId !== recipeId)
        : [...previous, record];
      applyFavorites(next);
      try {
        if (existing) await deleteFavoriteRecord(recipeId);
        else await putFavorite(record);
        showToast(
          existing
            ? `Usunięto „${title}” z ulubionych`
            : `Dodano „${title}” do ulubionych`,
          existing ? 'info' : 'success',
        );
        return !existing;
      } catch (err) {
        console.error('Kulinaria: błąd zapisu ulubionych', err);
        applyFavorites(previous);
        showToast('Nie udało się zapisać ulubionych. Spróbuj ponownie.', 'error');
        return Boolean(existing);
      }
    },
    [applyFavorites, showToast],
  );

  const addRecipeToShopping = useCallback(
    async (recipe, scale = 1) => {
      const previous = shoppingRef.current;
      const result = mergeRecipeIntoShopping(previous, recipe, { scale });
      if (result.touched === 0) {
        showToast('Ten przepis nie ma jeszcze składników.', 'info');
        return false;
      }
      applyShopping(result.items);
      try {
        await replaceShopping(result.items);
        showToast(
          `Dodano do listy zakupów: ${result.touched} ${pluralPl(result.touched, 'składnik', 'składniki', 'składników')}`,
          'success',
        );
        return true;
      } catch (err) {
        console.error('Kulinaria: błąd zapisu listy zakupów', err);
        applyShopping(previous);
        showToast('Nie udało się zapisać listy zakupów. Spróbuj ponownie.', 'error');
        return false;
      }
    },
    [applyShopping, showToast],
  );

  const addPlannedToShopping = useCallback(async () => {
    const entries = orderedPlanEntries(planRef.current);
    const plannedRecipes = entries
      .map((entry) => recipeById.get(entry.recipeId))
      .filter(Boolean);
    if (plannedRecipes.length === 0) {
      showToast('Plan tygodnia jest pusty — najpierw zaplanuj posiłki.', 'info');
      return false;
    }
    const previous = shoppingRef.current;
    let next = previous;
    let touched = 0;
    for (const recipe of plannedRecipes) {
      const result = mergeRecipeIntoShopping(next, recipe, { scale: 1 });
      next = result.items;
      touched += result.touched;
    }
    applyShopping(next);
    try {
      await replaceShopping(next);
      showToast(
        `Dodano z planu: ${touched} ${pluralPl(touched, 'składnik', 'składniki', 'składników')} z ${plannedRecipes.length} ${pluralPl(plannedRecipes.length, 'posiłku', 'posiłków', 'posiłków')}`,
        'success',
      );
      return true;
    } catch (err) {
      console.error('Kulinaria: błąd zapisu listy zakupów z planu', err);
      applyShopping(previous);
      showToast('Nie udało się zapisać listy zakupów. Spróbuj ponownie.', 'error');
      return false;
    }
  }, [applyShopping, recipeById, showToast]);

  const addManualItem = useCallback(
    async ({ name, amount, unit }) => {
      if (!String(name || '').trim()) return false;
      const previous = shoppingRef.current;
      const result = addManualShoppingItem(previous, { name, amount, unit });
      applyShopping(result.items);
      try {
        await replaceShopping(result.items);
        showToast('Dodano pozycję do listy zakupów', 'success');
        return true;
      } catch (err) {
        console.error('Kulinaria: błąd dodawania pozycji', err);
        applyShopping(previous);
        showToast('Nie udało się dodać pozycji. Spróbuj ponownie.', 'error');
        return false;
      }
    },
    [applyShopping, showToast],
  );

  const updateShopping = useCallback(
    async (updater, successMessage) => {
      const previous = shoppingRef.current;
      const next = updater(previous);
      applyShopping(next);
      try {
        await replaceShopping(next);
        if (successMessage) showToast(successMessage, 'info');
        return true;
      } catch (err) {
        console.error('Kulinaria: błąd aktualizacji listy zakupów', err);
        applyShopping(previous);
        showToast('Nie udało się zapisać zmiany. Spróbuj ponownie.', 'error');
        return false;
      }
    },
    [applyShopping, showToast],
  );

  const toggleShoppingItem = useCallback(
    (itemId) =>
      updateShopping(
        (items) => items.map((item) => (item.id === itemId ? { ...item, checked: !item.checked } : item)),
        null,
      ),
    [updateShopping],
  );

  const removeShoppingItem = useCallback(
    (itemId) =>
      updateShopping(
        (items) => items.filter((item) => item.id !== itemId),
        'Usunięto pozycję z listy zakupów',
      ),
    [updateShopping],
  );

  const clearBoughtItems = useCallback(() => {
    const boughtCount = shoppingRef.current.filter((item) => item.checked).length;
    if (boughtCount === 0) {
      showToast('Brak kupionych pozycji do usunięcia.', 'info');
      return Promise.resolve(false);
    }
    return updateShopping(
      (items) => items.filter((item) => !item.checked),
      `Usunięto kupione pozycje (${boughtCount})`,
    );
  }, [showToast, updateShopping]);

  const assignMeal = useCallback(
    async (dayId, mealId, recipeId) => {
      const recipe = recipeById.get(recipeId);
      if (!recipe) return false;
      const previous = planRef.current;
      const key = slotId(dayId, mealId);
      const next = {
        id: 'week',
        slots: { ...previous.slots, [key]: { recipeId, addedAt: new Date().toISOString() } },
      };
      applyPlan(next);
      try {
        await replacePlanner(next);
        showToast(`Zaplanowano: ${getDay(dayId)?.label} · ${getMeal(mealId)?.label}`, 'success');
        return true;
      } catch (err) {
        console.error('Kulinaria: błąd zapisu planu', err);
        applyPlan(previous);
        showToast('Nie udało się zapisać planu. Spróbuj ponownie.', 'error');
        return false;
      }
    },
    [applyPlan, recipeById, showToast],
  );

  const removeMeal = useCallback(
    async (dayId, mealId) => {
      const previous = planRef.current;
      const key = slotId(dayId, mealId);
      if (!previous.slots[key]) return false;
      const slots = { ...previous.slots };
      delete slots[key];
      const next = { id: 'week', slots };
      applyPlan(next);
      try {
        await replacePlanner(next);
        showToast('Usunięto posiłek z planu', 'info');
        return true;
      } catch (err) {
        console.error('Kulinaria: błąd usuwania posiłku', err);
        applyPlan(previous);
        showToast('Nie udało się zapisać zmiany. Spróbuj ponownie.', 'error');
        return false;
      }
    },
    [applyPlan, showToast],
  );

  const clearPlan = useCallback(async () => {
    const previous = planRef.current;
    if (Object.keys(previous.slots).length === 0) return false;
    const next = { id: 'week', slots: {} };
    applyPlan(next);
    try {
      await replacePlanner(next);
      showToast('Wyczyszczono plan tygodnia', 'info');
      return true;
    } catch (err) {
      console.error('Kulinaria: błąd czyszczenia planu', err);
      applyPlan(previous);
      showToast('Nie udało się wyczyścić planu. Spróbuj ponownie.', 'error');
      return false;
    }
  }, [applyPlan, showToast]);

  const createCustomRecipe = useCallback(
    async (input) => {
      const recipe = {
        ...input,
        id: input.id || `custom-${makeId('recipe')}`,
        isCustom: true,
        rating: 0,
        reviews: 0,
        tags: ['własny'],
        createdAt: new Date().toISOString(),
      };
      const previous = recipesRef.current;
      const next = [...previous, recipe];
      applyRecipes(next);
      try {
        await putRecipe(recipe);
        showToast('Dodano nowy przepis do Twojej kolekcji', 'success');
        return recipe;
      } catch (err) {
        console.error('Kulinaria: błąd zapisu przepisu', err);
        applyRecipes(previous);
        showToast('Nie udało się zapisać przepisu. Spróbuj ponownie.', 'error');
        return null;
      }
    },
    [applyRecipes, showToast],
  );

  const removeCustomRecipe = useCallback(
    async (recipeId) => {
      const recipe = recipeById.get(recipeId);
      if (!recipe || !recipe.isCustom) return false;
      const prevRecipes = recipesRef.current;
      const prevFavorites = favoritesRef.current;
      const prevShopping = shoppingRef.current;
      const prevPlan = planRef.current;
      const nextRecipes = prevRecipes.filter((item) => item.id !== recipeId);
      const nextFavorites = prevFavorites.filter((favorite) => favorite.recipeId !== recipeId);
      const nextShopping = removeRecipeSourceFromShopping(prevShopping, recipeId);
      const nextSlots = Object.fromEntries(
        Object.entries(prevPlan.slots).filter(([, value]) => value.recipeId !== recipeId),
      );
      const nextPlan = { id: 'week', slots: nextSlots };
      applyRecipes(nextRecipes);
      applyFavorites(nextFavorites);
      applyShopping(nextShopping);
      applyPlan(nextPlan);
      try {
        await deleteCustomRecipeCascade({
          recipeId,
          favorites: nextFavorites,
          shopping: nextShopping,
          plan: nextPlan,
        });
        showToast(`Usunięto przepis „${recipe.title}”`, 'info');
        return true;
      } catch (err) {
        console.error('Kulinaria: błąd usuwania przepisu', err);
        applyRecipes(prevRecipes);
        applyFavorites(prevFavorites);
        applyShopping(prevShopping);
        applyPlan(prevPlan);
        showToast('Nie udało się usunąć przepisu. Spróbuj ponownie.', 'error');
        return false;
      }
    },
    [applyFavorites, applyPlan, applyRecipes, applyShopping, recipeById, showToast],
  );

  return {
    status,
    error,
    recipes,
    recipeById,
    favorites,
    favoriteIds,
    shopping,
    plan,
    meta,
    toast,
    dismissToast,
    showToast,
    toggleFavorite,
    addRecipeToShopping,
    addPlannedToShopping,
    addManualItem,
    toggleShoppingItem,
    removeShoppingItem,
    clearBoughtItems,
    assignMeal,
    removeMeal,
    clearPlan,
    createCustomRecipe,
    removeCustomRecipe,
  };
}
