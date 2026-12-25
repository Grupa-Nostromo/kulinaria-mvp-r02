import { useCallback, useMemo, useState } from 'react';
import {
  CalendarDays,
  CalendarPlus,
  Clock,
  Moon,
  Plus,
  RefreshCw,
  Search,
  ShoppingBasket,
  Sun,
  Sunrise,
  Trash2,
  X,
} from 'lucide-react';
import { CATEGORY_LABELS } from '../data/seedRecipes.js';
import { foldText, formatMinutes, pluralPl } from '../lib/format.js';
import { DAYS, MEALS, TOTAL_SLOTS, slotId } from '../lib/planner.js';
import { recipeHref } from '../lib/router.js';
import { ConfirmDialog, Modal } from './Modal.jsx';
import { RecipeArt } from './RecipeArt.jsx';

const MEAL_ICONS = { sniadanie: Sunrise, obiad: Sun, kolacja: Moon };
const TODAY_IDS = ['nd', 'pon', 'wt', 'sr', 'czw', 'pt', 'sob'];

export function PlannerView({
  recipes,
  recipeById,
  plan,
  onAssignMeal,
  onRemoveMeal,
  onClearPlan,
  onAddPlannedToShopping,
}) {
  const [picker, setPicker] = useState({ open: false, dayId: null, mealId: null });
  const [query, setQuery] = useState('');
  const [assigning, setAssigning] = useState(false);
  const [clearOpen, setClearOpen] = useState(false);
  const [clearing, setClearing] = useState(false);
  const [sending, setSending] = useState(false);

  const todayId = TODAY_IDS[new Date().getDay()];

  let plannedCount = 0;
  for (const day of DAYS) {
    for (const meal of MEALS) {
      const entry = plan?.slots?.[slotId(day.id, meal.id)];
      if (entry?.recipeId && recipeById.has(entry.recipeId)) plannedCount += 1;
    }
  }
  const plannedPercent = Math.round((plannedCount / TOTAL_SLOTS) * 100);

  const pickerDay = picker.dayId ? DAYS.find((day) => day.id === picker.dayId) : null;
  const pickerMeal = picker.mealId ? MEALS.find((meal) => meal.id === picker.mealId) : null;

  const pickerResults = useMemo(() => {
    const tokens = foldText(query).split(' ').filter(Boolean);
    if (tokens.length === 0) return recipes;
    return recipes.filter((recipe) => {
      const haystack = foldText(
        [
          recipe.title,
          recipe.description,
          CATEGORY_LABELS[recipe.category] || '',
          ...(recipe.tags || []),
          ...(recipe.ingredients || []).map((ingredient) => ingredient.name),
        ].join(' '),
      );
      return tokens.every((token) => haystack.includes(token));
    });
  }, [recipes, query]);

  const openPicker = (dayId, mealId) => {
    setQuery('');
    setPicker({ open: true, dayId, mealId });
  };

  const closePicker = useCallback(() => {
    setAssigning(false);
    setPicker({ open: false, dayId: null, mealId: null });
  }, []);

  const handlePick = async (recipeId) => {
    if (assigning || !picker.dayId || !picker.mealId) return;
    setAssigning(true);
    const ok = await onAssignMeal(picker.dayId, picker.mealId, recipeId);
    setAssigning(false);
    if (ok) closePicker();
  };

  const handlePlanToShopping = async () => {
    if (sending) return;
    setSending(true);
    await onAddPlannedToShopping();
    setSending(false);
  };

  const handleClear = async () => {
    if (clearing) return;
    setClearing(true);
    await onClearPlan();
    setClearing(false);
    setClearOpen(false);
  };

  return (
    <div className="page planner-page">
      <header className="page-head">
        <div>
          <span className="eyebrow">
            <CalendarDays size={14} aria-hidden="true" />
            Zaplanuj tydzień
          </span>
          <h1 className="page-title">Plan tygodnia</h1>
          <p className="page-lead">
            Rozpisz śniadania, obiady i kolacje. Składniki z całego planu przeniesiesz na listę
            zakupów jednym kliknięciem.
          </p>
        </div>
        <div className="page-actions">
          <button
            type="button"
            className="btn btn-primary"
            onClick={handlePlanToShopping}
            disabled={plannedCount === 0 || sending}
            data-testid="plan-to-shopping"
          >
            <ShoppingBasket size={18} aria-hidden="true" />
            {sending ? 'Dodawanie…' : 'Dodaj z planu do zakupów'}
          </button>
          <button
            type="button"
            className="btn btn-ghost"
            onClick={() => setClearOpen(true)}
            disabled={plannedCount === 0}
            data-testid="clear-plan"
          >
            <Trash2 size={17} aria-hidden="true" />
            Wyczyść plan
          </button>
        </div>
      </header>

      <div className="planner-summary">
        <div className="planner-summary-copy">
          <strong data-testid="planned-count">
            {plannedCount} z {TOTAL_SLOTS} posiłków
          </strong>
          <span>
            {plannedCount === 0
              ? 'Kliknij dowolny wolny slot, aby dodać przepis.'
              : `Zaplanowano ${plannedCount} ${pluralPl(plannedCount, 'posiłek', 'posiłki', 'posiłków')} na ten tydzień.`}
          </span>
        </div>
        <div
          className="progress"
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={TOTAL_SLOTS}
          aria-valuenow={plannedCount}
          aria-label="Postęp planowania tygodnia"
        >
          <span className="progress-fill" style={{ width: `${plannedPercent}%` }} />
        </div>
        <span className="planner-percent">{plannedPercent}%</span>
      </div>

      <div className="planner-board" data-testid="planner-board">
        <div className="planner-header-row" aria-hidden="true">
          <span>Dzień</span>
          {MEALS.map((meal) => {
            const Icon = MEAL_ICONS[meal.id];
            return (
              <span key={meal.id} className="planner-header-meal">
                <Icon size={16} />
                {meal.label}
              </span>
            );
          })}
        </div>

        {DAYS.map((day) => {
          const isToday = day.id === todayId;
          return (
            <div
              key={day.id}
              className={`planner-day${isToday ? ' is-today' : ''}`}
              data-testid={`day-${day.id}`}
            >
              <div className="planner-day-label">
                <span className="day-short" aria-hidden="true">
                  {day.short}
                </span>
                <span className="day-full">{day.label}</span>
                {isToday && <span className="today-badge">Dziś</span>}
              </div>

              {MEALS.map((meal) => {
                const key = slotId(day.id, meal.id);
                const entry = plan?.slots?.[key];
                const recipe = entry ? recipeById.get(entry.recipeId) : null;
                if (!recipe) {
                  return (
                    <button
                      key={meal.id}
                      type="button"
                      className="slot slot-empty"
                      onClick={() => openPicker(day.id, meal.id)}
                      aria-label={`Zaplanuj: ${day.label}, ${meal.label}`}
                      data-testid={`slot-${key}`}
                    >
                      <span className="slot-meal">{meal.label}</span>
                      <span className="slot-empty-inner">
                        <Plus size={17} aria-hidden="true" />
                        <span>Dodaj {meal.label.toLowerCase()}</span>
                      </span>
                    </button>
                  );
                }
                return (
                  <div key={meal.id} className="slot slot-filled" data-testid={`slot-${key}`}>
                    <span className="slot-meal">{meal.label}</span>
                    <div className="slot-content">
                      <span className="slot-art" aria-hidden="true">
                        <RecipeArt kind={recipe.art} accent={recipe.accent || '#D9A24A'} />
                      </span>
                      <span className="slot-info">
                        <a href={recipeHref(recipe.id)} className="slot-title">
                          {recipe.title}
                        </a>
                        <span className="slot-meta">
                          <Clock size={13} aria-hidden="true" />
                          {formatMinutes(recipe.prepTime)}
                          {Number(recipe.kcal) > 0 ? ` · ${recipe.kcal} kcal` : ''}
                        </span>
                      </span>
                    </div>
                    <div className="slot-actions">
                      <button
                        type="button"
                        className="icon-btn"
                        onClick={() => openPicker(day.id, meal.id)}
                        aria-label={`Zmień przepis: ${day.label}, ${meal.label}`}
                        title="Zmień przepis"
                        data-testid={`change-${key}`}
                      >
                        <RefreshCw size={15} aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        className="icon-btn icon-btn-danger"
                        onClick={() => onRemoveMeal(day.id, meal.id)}
                        aria-label={`Usuń posiłek: ${day.label}, ${meal.label}`}
                        title="Usuń z planu"
                        data-testid={`remove-${key}`}
                      >
                        <X size={17} aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          );
        })}
      </div>

      <Modal
        open={picker.open}
        title="Wybierz przepis"
        subtitle={
          pickerDay && pickerMeal ? `${pickerDay.label} · ${pickerMeal.label}` : undefined
        }
        onClose={closePicker}
        size="md"
        testId="recipe-picker"
      >
        <div className="picker-search">
          <Search size={18} className="picker-search-icon" aria-hidden="true" />
          <label htmlFor="picker-search-input" className="sr-only">
            Szukaj przepisu wśród dostępnych
          </label>
          <input
            id="picker-search-input"
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Szukaj wśród przepisów…"
            autoComplete="off"
            data-autofocus="true"
            data-testid="picker-search"
          />
        </div>

        {pickerResults.length === 0 ? (
          <p className="picker-empty" data-testid="picker-empty">
            Żaden przepis nie pasuje do frazy „{query}”. Spróbuj inaczej.
          </p>
        ) : (
          <ul className="picker-list" data-testid="picker-list">
            {pickerResults.map((recipe) => (
              <li key={recipe.id}>
                <button
                  type="button"
                  className="picker-item"
                  onClick={() => handlePick(recipe.id)}
                  disabled={assigning}
                  data-testid={`pick-${recipe.id}`}
                >
                  <span className="picker-art" aria-hidden="true">
                    <RecipeArt kind={recipe.art} accent={recipe.accent || '#D9A24A'} />
                  </span>
                  <span className="picker-info">
                    <strong>{recipe.title}</strong>
                    <span>
                      {CATEGORY_LABELS[recipe.category] || 'Przepis'} · {formatMinutes(recipe.prepTime)}
                      {Number(recipe.kcal) > 0 ? ` · ${recipe.kcal} kcal` : ''}
                    </span>
                  </span>
                  <span className="picker-plus" aria-hidden="true">
                    <CalendarPlus size={19} />
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </Modal>

      <ConfirmDialog
        open={clearOpen}
        title="Wyczyścić cały plan?"
        description="Wszystkie zaplanowane posiłki znikną z planu tygodnia. Lista zakupów i ulubione pozostaną bez zmian."
        confirmLabel="Wyczyść plan"
        cancelLabel="Zostaw"
        onConfirm={handleClear}
        onCancel={() => setClearOpen(false)}
        busy={clearing}
        testId="clear-plan-dialog"
      />
    </div>
  );
}
