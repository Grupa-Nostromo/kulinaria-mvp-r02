import { Heart, Plus } from 'lucide-react';
import { pluralPl } from '../lib/format.js';
import { EmptyState } from './EmptyState.jsx';
import { RecipeCard } from './RecipeCard.jsx';

export function FavoritesView({ recipes, favorites, favoriteIds, onToggleFavorite }) {
  const byId = new Map(recipes.map((recipe) => [recipe.id, recipe]));
  const list = [...favorites]
    .sort((a, b) => (Date.parse(b.addedAt) || 0) - (Date.parse(a.addedAt) || 0))
    .map((favorite) => byId.get(favorite.recipeId))
    .filter(Boolean);

  return (
    <div className="page favorites-page">
      <header className="page-head">
        <div>
          <span className="eyebrow">
            <Heart size={14} aria-hidden="true" />
            Twoja kolekcja
          </span>
          <h1 className="page-title">Ulubione</h1>
          <p className="page-lead" data-testid="favorites-count">
            {list.length === 0
              ? 'Przepisy, do których wracasz najczęściej, będą czekać właśnie tutaj.'
              : `${list.length} ${pluralPl(list.length, 'ulubiony przepis', 'ulubione przepisy', 'ulubionych przepisów')} — zawsze pod ręką.`}
          </p>
        </div>
        <div className="page-actions">
          <a href="#/przepisy" className="btn btn-secondary">
            Przeglądaj przepisy
          </a>
        </div>
      </header>

      {list.length === 0 ? (
        <EmptyState
          icon={Heart}
          title="Jeszcze nic tu nie ma"
          description="Kliknij serduszko przy przepisie, który lubisz, a wróci do Ciebie jednym kliknięciem."
          testId="favorites-empty"
          action={
            <a href="#/przepisy" className="btn btn-primary">
              Odkrywaj przepisy
            </a>
          }
          secondaryAction={
            <a href="#/nowy-przepis" className="btn btn-secondary">
              <Plus size={16} aria-hidden="true" />
              Dodaj własny przepis
            </a>
          }
        />
      ) : (
        <div className="recipe-grid" data-testid="favorites-grid">
          {list.map((recipe) => (
            <RecipeCard
              key={recipe.id}
              recipe={recipe}
              favorite={favoriteIds.has(recipe.id)}
              onToggleFavorite={onToggleFavorite}
            />
          ))}
        </div>
      )}
    </div>
  );
}
