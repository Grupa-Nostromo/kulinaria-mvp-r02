export const DAYS = [
  { id: 'pon', short: 'Pon', label: 'Poniedziałek' },
  { id: 'wt', short: 'Wt', label: 'Wtorek' },
  { id: 'sr', short: 'Śr', label: 'Środa' },
  { id: 'czw', short: 'Czw', label: 'Czwartek' },
  { id: 'pt', short: 'Pt', label: 'Piątek' },
  { id: 'sob', short: 'Sob', label: 'Sobota' },
  { id: 'nd', short: 'Nd', label: 'Niedziela' },
];

export const MEALS = [
  { id: 'sniadanie', label: 'Śniadanie', icon: 'sunrise' },
  { id: 'obiad', label: 'Obiad', icon: 'sun' },
  { id: 'kolacja', label: 'Kolacja', icon: 'moon' },
];

export const TOTAL_SLOTS = DAYS.length * MEALS.length;

export function slotId(dayId, mealId) {
  return `${dayId}-${mealId}`;
}

export function getDay(dayId) {
  return DAYS.find((day) => day.id === dayId);
}

export function getMeal(mealId) {
  return MEALS.find((meal) => meal.id === mealId);
}

export const EMPTY_PLAN = { id: 'week', slots: {} };

export function normalizePlan(record) {
  if (!record || typeof record !== 'object' || !record.slots || typeof record.slots !== 'object') {
    return { ...EMPTY_PLAN, slots: {} };
  }
  return { id: 'week', slots: { ...record.slots } };
}

/** Iteruje sloty planu w kolejności dni i posiłków. */
export function orderedPlanEntries(plan) {
  const entries = [];
  for (const day of DAYS) {
    for (const meal of MEALS) {
      const key = slotId(day.id, meal.id);
      const value = plan?.slots?.[key];
      if (value?.recipeId) entries.push({ slot: key, day, meal, ...value });
    }
  }
  return entries;
}
