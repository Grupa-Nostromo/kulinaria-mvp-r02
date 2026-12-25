import { useMemo, useState } from 'react';
import {
  ArrowRight,
  Check,
  ChefHat,
  ChevronLeft,
  Clock,
  Flame,
  Gauge,
  Heart,
  Lightbulb,
  Minus,
  Plus,
  SearchX,
  ShoppingBasket,
  Star,
  Trash2,
  Users,
} from 'lucide-react';
import { CATEGORY_LABELS } from '../data/seedRecipes.js';
import {
  formatIngredient,
  formatMinutes,
  formatQuantity,
  pluralPl,
  scaleIngredient,
} from '../lib/format.js';
import { getLastCatalogHash, navigate } from '../lib/router.js';
import { ConfirmDialog } from './Modal.jsx';
import { EmptyState } from './EmptyState.jsx';
import { RecipeArt } from './RecipeArt.jsx';

const MIN_SERVINGS = 1;
const MAX_SERVINGS = 24;

export function RecipeDetailNotFound() {
  return (
    <div className="page">
      <a href={getLastCatalogHash()} className="back-link">
        <ChevronLeft size={18} aria-hidden="true" />
        Wszystkie przepisy
      </a>
      <EmptyState
        icon={SearchX}
        title="Nie znaleziono tego przepisu"
        description="Mógł zostać usunięty albo link jest nieaktualny. Zajrzyj do swojej książki kucharskiej."
        testId="recipe-not-found"
        action={
          <a href="#/przepisy" className="btn btn-primary">
            Wróć do przepisów
          </a>
        }
      />
    </div>
  );
}

export function RecipeDetail({
  recipe,
  favorite,
  onToggleFavorite,
  onAddToShopping,
  onRemoveCustom,
}) {
  const [servings, setServings] = useState(recipe.servings || 1);
  const [doneSteps, setDoneSteps] = useState(() => new Set());
  const [added, setAdded] = useState(false);
  const [adding, setAdding] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const baseServings = recipe.servings || 1;
  const factor = servings / baseServings;
  const scaled = factor === 1;

  const categoryLabel = CATEGORY_LABELS[recipe.category] || 'Przepis';
  const steps = recipe.steps || [];
  const doneCount = doneSteps.size;
  const allDone = steps.length > 0 && doneCount === steps.length;
  const hasRating = Number(recipe.reviews) > 0 && Number(recipe.rating) > 0;

  const ingredientRows = useMemo(
    () =>
      (recipe.ingredients || []).map((ingredient, index) => {
        const scaledIngredient = scaleIngredient(ingredient, factor);
        return {
          key: `${ingredient.key || ingredient.name}-${ingredient.unit || ''}-${index}`,
          quantity: formatQuantity(scaledIngredient),
          name: ingredient.name,
          full: formatIngredient(scaledIngredient),
        };
      }),
    [recipe.ingredients, factor],
  );

  const toggleStep = (index) => {
    setDoneSteps((current) => {
      const next = new Set(current);
      if (next.has(index)) next.delete(index);
      else next.add(index);
      return next;
    });
  };

  const handleAdd = async () => {
    if (adding) return;
    setAdding(true);
    const ok = await onAddToShopping(recipe, factor);
    setAdding(false);
    if (ok) setAdded(true);
  };

  const handleDelete = async () => {
    if (deleting) return;
    setDeleting(true);
    const ok = await onRemoveCustom(recipe.id);
    setDeleting(false);
    setConfirmOpen(false);
    if (ok) navigate('/przepisy');
  };

  return (
    <div className="page detail-page" data-testid="recipe-detail" data-recipe-id={recipe.id}>
      <a href={getLastCatalogHash()} className="back-link" data-testid="back-to-catalog">
        <ChevronLeft size={18} aria-hidden="true" />
        Wszystkie przepisy
      </a>

      <div className="detail-grid">
        <div className="detail-hero">
          <RecipeArt kind={recipe.art} accent={recipe.accent || '#D9A24A'} />
          <div className="detail-hero-badges">
            <span className="badge badge-on-art">{categoryLabel}</span>
            {recipe.isCustom && <span className="badge badge-on-art badge-custom-on-art">Własny przepis</span>}
          </div>
        </div>

        <div className="detail-intro">
          <h1 className="detail-title">{recipe.title}</h1>
          <p className="detail-desc">{recipe.description}</p>

          <div className="detail-tags">
            {(recipe.tags || []).map((tag) => (
              <span key={tag} className="tag">
                #{tag}
              </span>
            ))}
          </div>

          <div className="detail-meta" data-testid="detail-meta">
            <div className="meta-tile">
              <span className="meta-tile-icon">
                <Clock size={18} aria-hidden="true" />
              </span>
              <span className="meta-tile-label">Czas</span>
              <strong className="meta-tile-value">{formatMinutes(recipe.prepTime)}</strong>
            </div>
            <div className="meta-tile">
              <span className="meta-tile-icon">
                <Gauge size={18} aria-hidden="true" />
              </span>
              <span className="meta-tile-label">Trudność</span>
              <strong className="meta-tile-value">{recipe.difficulty}</strong>
            </div>
            <div className="meta-tile">
              <span className="meta-tile-icon">
                <Flame size={18} aria-hidden="true" />
              </span>
              <span className="meta-tile-label">Kalorie</span>
              <strong className="meta-tile-value">
                {Number(recipe.kcal) > 0 ? `${recipe.kcal} kcal` : '—'}
              </strong>
            </div>
            <div className="meta-tile">
              <span className="meta-tile-icon meta-tile-icon-gold">
                <Star size={18} aria-hidden="true" fill={hasRating ? 'currentColor' : 'none'} />
              </span>
              <span className="meta-tile-label">Ocena</span>
              <strong className="meta-tile-value">
                {hasRating ? `${String(recipe.rating).replace('.', ',')} / 5` : 'Nowość'}
              </strong>
            </div>
          </div>

          <div className="detail-actions">
            <button
              type="button"
              className={`btn btn-favorite${favorite ? ' is-active' : ''}`}
              aria-pressed={favorite}
              onClick={() => onToggleFavorite(recipe.id, recipe.title)}
              data-testid="detail-favorite"
            >
              <Heart size={18} aria-hidden="true" fill={favorite ? 'currentColor' : 'none'} />
              {favorite ? 'W ulubionych' : 'Dodaj do ulubionych'}
            </button>
            {recipe.isCustom && (
              <button
                type="button"
                className="btn btn-danger-ghost"
                onClick={() => setConfirmOpen(true)}
                data-testid="delete-recipe"
              >
                <Trash2 size={18} aria-hidden="true" />
                Usuń przepis
              </button>
            )}
          </div>
        </div>

        <aside className="detail-aside" aria-label="Składniki">
          <div className="ingredients-card">
            <div className="ingredients-head">
              <div>
                <h2 className="card-title">Składniki</h2>
                <p className="card-sub" data-testid="ingredients-subtitle">
                  {scaled
                    ? `Przepis na ${baseServings} ${pluralPl(baseServings, 'porcję', 'porcje', 'porcji')}`
                    : `Przeliczono z ${baseServings} ${pluralPl(baseServings, 'porcji', 'porcji', 'porcji')}`}
                </p>
              </div>
              <ShoppingBasket size={22} className="card-title-icon" aria-hidden="true" />
            </div>

            <div className="servings-stepper" role="group" aria-label="Liczba porcji">
              <button
                type="button"
                className="stepper-btn"
                onClick={() => {
                  setServings((value) => Math.max(MIN_SERVINGS, value - 1));
                  setAdded(false);
                }}
                disabled={servings <= MIN_SERVINGS}
                aria-label="Zmniejsz liczbę porcji"
                data-testid="servings-minus"
              >
                <Minus size={18} aria-hidden="true" />
              </button>
              <div className="stepper-value">
                <Users size={17} aria-hidden="true" />
                <span>
                  <strong data-testid="servings-value">{servings}</strong>{' '}
                  {pluralPl(servings, 'porcja', 'porcje', 'porcji')}
                </span>
              </div>
              <button
                type="button"
                className="stepper-btn"
                onClick={() => {
                  setServings((value) => Math.min(MAX_SERVINGS, value + 1));
                  setAdded(false);
                }}
                disabled={servings >= MAX_SERVINGS}
                aria-label="Zwiększ liczbę porcji"
                data-testid="servings-plus"
              >
                <Plus size={18} aria-hidden="true" />
              </button>
            </div>

            <ul className="ingredient-list" data-testid="ingredient-list">
              {ingredientRows.map((row) => (
                <li key={row.key} className="ingredient-row" data-testid="ingredient-item">
                  <span className="ingredient-dot" aria-hidden="true" />
                  <span className="ingredient-text">
                    {row.quantity && <strong className="ingredient-qty">{row.quantity}</strong>}{' '}
                    <span className="ingredient-name">{row.name}</span>
                  </span>
                </li>
              ))}
            </ul>

            <button
              type="button"
              className="btn btn-primary btn-block"
              onClick={handleAdd}
              disabled={adding}
              data-testid="add-to-shopping"
            >
              <ShoppingBasket size={18} aria-hidden="true" />
              {adding ? 'Dodawanie…' : 'Dodaj do listy zakupów'}
            </button>
            <p className="ingredients-hint">
              {scaled
                ? 'Składniki trafią na listę w ilościach dla tej liczby porcji.'
                : `Na liście znajdą się ilości dla ${servings} ${pluralPl(servings, 'porcji', 'porcji', 'porcji')}.`}
            </p>
            {added && (
              <a href="#/zakupy" className="added-link" data-testid="go-to-shopping">
                Otwórz listę zakupów
                <ArrowRight size={16} aria-hidden="true" />
              </a>
            )}
          </div>
        </aside>

        <section className="steps-card" aria-labelledby="steps-heading">
          <div className="steps-head">
            <div>
              <h2 id="steps-heading" className="card-title">
                <ChefHat size={22} className="card-title-icon" aria-hidden="true" />
                Przygotowanie
              </h2>
              <p className="card-sub">
                {steps.length} {pluralPl(steps.length, 'krok', 'kroki', 'kroków')} · odhaczaj kolejne etapy
              </p>
            </div>
            <div className="steps-progress-wrap">
              <span className="steps-progress-label" data-testid="steps-progress">
                {doneCount} z {steps.length}
              </span>
              <div
                className="steps-progress-bar"
                role="progressbar"
                aria-valuemin={0}
                aria-valuemax={steps.length}
                aria-valuenow={doneCount}
                aria-label="Postęp przygotowania"
              >
                <span
                  className="steps-progress-fill"
                  style={{ width: `${steps.length ? (doneCount / steps.length) * 100 : 0}%` }}
                />
              </div>
            </div>
          </div>

          {allDone && (
            <div className="steps-done-banner" role="status" data-testid="steps-done">
              <Check size={18} aria-hidden="true" />
              Wszystkie kroki wykonane — smacznego!
            </div>
          )}

          <ol className="steps-list">
            {steps.map((step, index) => {
              const active = doneSteps.has(index);
              return (
                <li
                  key={index}
                  className={`step-row${active ? ' is-done' : ''}`}
                  data-testid="step-item"
                >
                  <button
                    type="button"
                    className="step-check"
                    aria-pressed={active}
                    aria-label={
                      active
                        ? `Oznacz krok ${index + 1} jako niewykonany`
                        : `Oznacz krok ${index + 1} jako wykonany`
                    }
                    onClick={() => toggleStep(index)}
                    data-testid={`step-toggle-${index + 1}`}
                  >
                    {active ? <Check size={18} aria-hidden="true" /> : <span>{index + 1}</span>}
                  </button>
                  <p className="step-text">{step}</p>
                </li>
              );
            })}
          </ol>

          {recipe.tip && (
            <div className="tip-box">
              <span className="tip-icon" aria-hidden="true">
                <Lightbulb size={19} />
              </span>
              <div>
                <strong>Wskazówka kucharza</strong>
                <p>{recipe.tip}</p>
              </div>
            </div>
          )}
        </section>
      </div>

      <ConfirmDialog
        open={confirmOpen}
        title="Usunąć ten przepis?"
        description={`Przepis „${recipe.title}” zniknie z Twojej kolekcji, ulubionych, planu tygodnia i listy zakupów. Tej operacji nie można cofnąć.`}
        confirmLabel="Usuń przepis"
        cancelLabel="Zostaw"
        onConfirm={handleDelete}
        onCancel={() => setConfirmOpen(false)}
        busy={deleting}
        testId="delete-dialog"
      />
    </div>
  );
}
