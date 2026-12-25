import { cleanIngredientName, foldText, makeIngredientKey, roundAmount } from './format.js';

export function makeId(prefix = 'id') {
  if (globalThis.crypto?.randomUUID) return globalThis.crypto.randomUUID();
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

function mergeIntoShopping(items, ingredient, { sourceId, scale = 1 }) {
  const next = items.map((item) => ({ ...item, sources: [...(item.sources || [])] }));
  const unit = ingredient.unit || '';
  const amount = ingredient.amount == null ? null : roundAmount(ingredient.amount * scale);
  const ingredientKey = makeIngredientKey(ingredient);
  const displayName = cleanIngredientName(ingredient.key || ingredient.name);
  const existing = next.find(
    (item) =>
      !item.checked &&
      item.ingredientKey === ingredientKey &&
      (item.unit || '') === unit,
  );
  if (existing) {
    if (existing.amount == null) {
      if (amount != null) existing.amount = amount;
    } else if (amount != null) {
      existing.amount = roundAmount(existing.amount + amount);
    }
    if (sourceId && !existing.sources.includes(sourceId)) existing.sources.push(sourceId);
    return { items: next, merged: 1, added: 0 };
  }
  next.push({
    id: makeId('shop'),
    name: displayName,
    ingredientKey,
    amount,
    unit,
    checked: false,
    sources: sourceId ? [sourceId] : [],
    createdAt: new Date().toISOString(),
  });
  return { items: next, merged: 0, added: 1 };
}

/** Dodaje składniki przepisu (z opcjonalnym przeliczeniem porcji) i scala je z istniejącymi pozycjami. */
export function mergeRecipeIntoShopping(items, recipe, { scale = 1, sourceId = recipe.id } = {}) {
  let next = items.map((item) => ({ ...item, sources: [...(item.sources || [])] }));
  let added = 0;
  let merged = 0;
  for (const ingredient of recipe.ingredients || []) {
    const result = mergeIntoShopping(next, ingredient, { sourceId, scale });
    next = result.items;
    added += result.added;
    merged += result.merged;
  }
  return { items: next, added, merged, touched: added + merged };
}

/** Dodaje ręczną pozycję; jeśli taka sama pozycja oczekuje na zakupy, sumuje ilość. */
export function addManualShoppingItem(items, { name, amount = null, unit = '' }) {
  const cleanedName = cleanIngredientName(name);
  const numeric = amount == null || amount === '' || Number.isNaN(Number(amount)) ? null : Number(amount);
  const ingredient = {
    amount: numeric,
    unit: unit || '',
    name: cleanedName,
    key: cleanedName,
  };
  return mergeIntoShopping(items, ingredient, { sourceId: 'manual', scale: 1 });
}

/** Usuwa powiązanie pozycji z przepisem; pozycje bez pozostałych źródeł znikają. */
export function removeRecipeSourceFromShopping(items, recipeId) {
  return items.flatMap((item) => {
    if (!item.sources?.includes(recipeId)) return [item];
    const sources = item.sources.filter((source) => source !== recipeId);
    if (sources.length === 0) return [];
    return [{ ...item, sources }];
  });
}

export function shoppingStats(items) {
  const total = items.length;
  const bought = items.filter((item) => item.checked).length;
  const progress = total === 0 ? 0 : Math.round((bought / total) * 100);
  return { total, bought, remaining: total - bought, progress };
}

export function shoppingSort(items) {
  return [...items].sort((a, b) => {
    if (a.checked !== b.checked) return Number(a.checked) - Number(b.checked);
    const nameA = foldText(a.name);
    const nameB = foldText(b.name);
    return nameA.localeCompare(nameB, 'pl');
  });
}
