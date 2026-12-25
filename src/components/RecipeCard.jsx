import { Clock, Flame, Heart, Sparkles, Star } from 'lucide-react';
import { CATEGORY_LABELS } from '../data/seedRecipes.js';
import { formatMinutes } from '../lib/format.js';
import { recipeHref } from '../lib/router.js';
import { RecipeArt } from './RecipeArt.jsx';

export function RatingValue({ value }) {
  if (!value) return null;
  return <span>{String(value).replace('.', ',')}</span>;
}

export function RecipeCard({ recipe, favorite = false, onToggleFavorite, preview = false }) {
  const categoryLabel = CATEGORY_LABELS[recipe.category] || 'Przepis';
  const hasRating = Number(recipe.reviews) > 0 && Number(recipe.rating) > 0;

  return (
    <article
      className={`recipe-card${preview ? ' recipe-card-preview' : ''}`}
      data-testid={preview ? 'recipe-preview-card' : 'recipe-card'}
      data-recipe-id={recipe.id}
    >
      <div className="recipe-card-art">
        <RecipeArt kind={recipe.art} accent={recipe.accent || '#D9A24A'} />
        <span className="badge badge-category">{categoryLabel}</span>
        {recipe.isCustom && <span className="badge badge-custom">Własny</span>}
        {!preview && (
          <button
            type="button"
            className={`fav-btn${favorite ? ' is-active' : ''}`}
            aria-pressed={favorite}
            aria-label={
              favorite
                ? `Usuń „${recipe.title}” z ulubionych`
                : `Dodaj „${recipe.title}” do ulubionych`
            }
            onClick={() => onToggleFavorite?.(recipe.id, recipe.title)}
            data-testid={`fav-${recipe.id}`}
          >
            <Heart size={19} aria-hidden="true" fill={favorite ? 'currentColor' : 'none'} />
          </button>
        )}
      </div>
      <div className="recipe-card-body">
        <h3 className="recipe-card-title">
          {preview ? (
            <span className="recipe-card-link">{recipe.title}</span>
          ) : (
            <a href={recipeHref(recipe.id)} className="recipe-card-link">
              {recipe.title}
            </a>
          )}
        </h3>
        <p className="recipe-card-desc">{recipe.description}</p>
        <div className="recipe-card-meta">
          <span className="meta-item" title="Czas przygotowania">
            <Clock size={15} aria-hidden="true" />
            {formatMinutes(recipe.prepTime)}
          </span>
          {Number(recipe.kcal) > 0 && (
            <span className="meta-item" title="Kalorie na porcję">
              <Flame size={15} aria-hidden="true" />
              {recipe.kcal} kcal
            </span>
          )}
          {hasRating ? (
            <span className="meta-item meta-rating" title={`Ocena ${recipe.rating} / 5`}>
              <Star size={15} aria-hidden="true" fill="currentColor" />
              <RatingValue value={recipe.rating} />
              <span className="meta-reviews">({recipe.reviews})</span>
            </span>
          ) : (
            <span className="meta-item meta-new">
              <Sparkles size={15} aria-hidden="true" />
              {recipe.isCustom ? 'Twój przepis' : 'Nowość'}
            </span>
          )}
        </div>
      </div>
    </article>
  );
}
