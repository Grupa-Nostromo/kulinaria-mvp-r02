import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronDown,
  Plus,
  RotateCcw,
  Search,
  SearchX,
  Sparkles,
  Star,
  Timer,
  X,
} from 'lucide-react';
import { CATEGORIES, CATEGORY_LABELS, QUICK_SEARCHES } from '../data/seedRecipes.js';
import { foldText, pluralPl } from '../lib/format.js';
import { buildCatalogHash, rememberCatalogHash } from '../lib/router.js';
import { EmptyState } from './EmptyState.jsx';
import { RecipeArt } from './RecipeArt.jsx';
import { RecipeCard } from './RecipeCard.jsx';

const TIME_OPTIONS = [
  { value: '', label: 'Dowolny czas' },
  { value: '15', label: 'do 15 min' },
  { value: '30', label: 'do 30 min' },
  { value: '60', label: 'do 60 min' },
];

const SORT_OPTIONS = [
  { value: 'polecane', label: 'Polecane' },
  { value: 'czas', label: 'Najszybsze' },
  { value: 'ocena', label: 'Najwyżej oceniane' },
  { value: 'alfabet', label: 'Alfabetycznie' },
];

function readInitial(params) {
  const categoryParam = params?.get('kat') || '';
  const timeParam = params?.get('czas') || '';
  const sortParam = params?.get('sort') || '';
  return {
    q: params?.get('q') || '',
    category: CATEGORIES.some((c) => c.id === categoryParam) ? categoryParam : 'wszystkie',
    time: TIME_OPTIONS.some((o) => o.value === timeParam) ? timeParam : '',
    sort: SORT_OPTIONS.some((o) => o.value === sortParam) ? sortParam : 'polecane',
  };
}

function searchHaystack(recipe) {
  return foldText(
    [
      recipe.title,
      recipe.description,
      CATEGORY_LABELS[recipe.category] || '',
      ...(recipe.tags || []),
      ...(recipe.ingredients || []).map((ingredient) => `${ingredient.name} ${ingredient.key || ''}`),
    ].join(' '),
  );
}

export function filterAndSortRecipes(recipes, { q, category, time, sort }, seedOrder) {
  const tokens = foldText(q).split(' ').filter(Boolean);
  const maxTime = time ? Number(time) : null;

  const filtered = recipes.filter((recipe) => {
    if (category !== 'wszystkie') {
      const matchesCategory = recipe.category === category;
      const matchesTag = category === 'wege' && (recipe.tags || []).includes('wege');
      if (!matchesCategory && !matchesTag) return false;
    }
    if (maxTime != null && Number(recipe.prepTime) > maxTime) return false;
    if (tokens.length > 0) {
      const haystack = searchHaystack(recipe);
      if (!tokens.every((token) => haystack.includes(token))) return false;
    }
    return true;
  });

  const seedIndex = (recipe) => {
    const index = seedOrder.get(recipe.id);
    return index == null ? Number.MAX_SAFE_INTEGER : index;
  };

  return filtered.sort((a, b) => {
    if (sort === 'czas') {
      return (
        (Number(a.prepTime) || 0) - (Number(b.prepTime) || 0) ||
        (Number(b.rating) || 0) - (Number(a.rating) || 0)
      );
    }
    if (sort === 'ocena') {
      return (
        (Number(b.rating) || 0) - (Number(a.rating) || 0) ||
        (Number(b.reviews) || 0) - (Number(a.reviews) || 0)
      );
    }
    if (sort === 'alfabet') {
      return String(a.title).localeCompare(String(b.title), 'pl');
    }
    return (
      seedIndex(a) - seedIndex(b) ||
      (Date.parse(a.createdAt) || 0) - (Date.parse(b.createdAt) || 0) ||
      String(a.title).localeCompare(String(b.title), 'pl')
    );
  });
}

export function CatalogView({ recipes, favoriteIds, onToggleFavorite, initialParams, seedOrder }) {
  const [filters, setFilters] = useState(() => readInitial(initialParams));
  const searchRef = useRef(null);
  const { q, category, time, sort } = filters;

  const patch = (next) => setFilters((current) => ({ ...current, ...next }));

  useEffect(() => {
    const hash = buildCatalogHash(filters);
    window.history.replaceState(null, '', hash);
    rememberCatalogHash(hash);
  }, [filters]);

  useEffect(() => {
    const onKeyDown = (event) => {
      const target = event.target;
      const isTyping =
        target instanceof HTMLElement &&
        (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT' || target.isContentEditable);
      if (event.key === '/' && !isTyping) {
        event.preventDefault();
        searchRef.current?.focus();
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, []);

  const results = useMemo(
    () => filterAndSortRecipes(recipes, filters, seedOrder),
    [recipes, filters, seedOrder],
  );

  const filtersActive = q.trim() !== '' || category !== 'wszystkie' || time !== '' || sort !== 'polecane';
  const resetFilters = () => {
    setFilters({ q: '', category: 'wszystkie', time: '', sort: 'polecane' });
    searchRef.current?.focus();
  };

  const countLabel = `${results.length} ${pluralPl(results.length, 'przepis', 'przepisy', 'przepisów')}`;

  return (
    <div className="page catalog-page">
      <section className="hero" aria-labelledby="catalog-heading">
        <div className="hero-copy">
          <span className="eyebrow">
            <Sparkles size={14} aria-hidden="true" />
            Kulinaria · Wydanie R02
          </span>
          <h1 id="catalog-heading" className="hero-title">
            Co dziś <em>ugotujemy?</em>
          </h1>
          <p className="hero-lead">
            Sprawdzone polskie przepisy, plan tygodnia i lista zakupów — wszystko w jednym miejscu.
            Bez kont, bez reklam, także offline.
          </p>

          <div className="hero-search">
            <Search size={20} className="hero-search-icon" aria-hidden="true" />
            <label htmlFor="recipe-search" className="sr-only">
              Szukaj przepisów po nazwie, składnikach lub kategorii
            </label>
            <input
              id="recipe-search"
              ref={searchRef}
              type="search"
              className="hero-search-input"
              placeholder="Szukaj przepisu, np. pierogi, twaróg…"
              value={q}
              onChange={(event) => patch({ q: event.target.value })}
              onKeyDown={(event) => {
                if (event.key === 'Escape') patch({ q: '' });
              }}
              autoComplete="off"
              enterKeyHint="search"
              data-testid="search-input"
            />
            {q && (
              <button
                type="button"
                className="hero-search-clear"
                onClick={() => {
                  patch({ q: '' });
                  searchRef.current?.focus();
                }}
                aria-label="Wyczyść wyszukiwanie"
                data-testid="search-clear"
              >
                <X size={18} aria-hidden="true" />
              </button>
            )}
          </div>

          <div className="hero-quick">
            <span className="hero-quick-label">Popularne:</span>
            {QUICK_SEARCHES.map((term) => (
              <button
                key={term}
                type="button"
                className={`quick-chip${foldText(q) === foldText(term) ? ' is-active' : ''}`}
                onClick={() => patch({ q: term })}
                data-testid={`quick-${term}`}
              >
                {term}
              </button>
            ))}
          </div>
        </div>

        <div className="hero-art" aria-hidden="true">
          <div className="hero-art-card">
            <RecipeArt kind="pierogi" accent="#E0A84B" />
          </div>
          <div className="hero-float hero-float-rating">
            <span className="hero-float-icon">
              <Star size={16} fill="currentColor" />
            </span>
            <div>
              <strong>4,9 / 5</strong>
              <span>Pierogi ruskie</span>
            </div>
          </div>
          <div className="hero-float hero-float-time">
            <span className="hero-float-icon hero-float-icon-olive">
              <Timer size={16} />
            </span>
            <div>
              <strong>12 przepisów</strong>
              <span>w tym 6 wegetariańskich</span>
            </div>
          </div>
        </div>
      </section>

      <section className="catalog-section" id="lista" aria-labelledby="catalog-list-heading">
        <div className="section-head">
          <div>
            <h2 id="catalog-list-heading" className="section-title">
              Przepisy
            </h2>
            <p className="section-sub">
              <span data-testid="results-count">{countLabel}</span>
              {filtersActive && (
                <span className="results-context">
                  {' '}
                  · z {recipes.length} {pluralPl(recipes.length, 'przepisu', 'przepisów', 'przepisów')} · filtry aktywne
                </span>
              )}
            </p>
          </div>
          <a href="#/nowy-przepis" className="btn btn-primary" data-testid="add-recipe-link">
            <Plus size={18} aria-hidden="true" />
            Dodaj przepis
          </a>
        </div>

        <div className="category-row" role="group" aria-label="Kategorie przepisów">
          {CATEGORIES.map((cat) => (
            <button
              key={cat.id}
              type="button"
              className={`category-chip${category === cat.id ? ' is-active' : ''}`}
              aria-pressed={category === cat.id}
              onClick={() => patch({ category: cat.id })}
              data-testid={`category-${cat.id}`}
            >
              {cat.label}
            </button>
          ))}
        </div>

        <div className="filter-row">
          <div className="filter-selects">
            <label className="select-field">
              <Timer size={16} className="select-icon" aria-hidden="true" />
              <span className="sr-only">Czas przygotowania</span>
              <select
                value={time}
                onChange={(event) => patch({ time: event.target.value })}
                data-testid="filter-time"
              >
                {TIME_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
              <ChevronDown size={16} className="select-chevron" aria-hidden="true" />
            </label>

            <label className="select-field">
              <span className="sr-only">Sortowanie</span>
              <select
                value={sort}
                onChange={(event) => patch({ sort: event.target.value })}
                data-testid="filter-sort"
              >
                {SORT_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
              <ChevronDown size={16} className="select-chevron" aria-hidden="true" />
            </label>
          </div>

          {filtersActive && (
            <button type="button" className="btn btn-ghost btn-sm" onClick={resetFilters} data-testid="reset-filters">
              <RotateCcw size={15} aria-hidden="true" />
              Wyczyść filtry
            </button>
          )}
        </div>

        {results.length > 0 ? (
          <div className="recipe-grid" data-testid="recipe-grid">
            {results.map((recipe) => (
              <RecipeCard
                key={recipe.id}
                recipe={recipe}
                favorite={favoriteIds.has(recipe.id)}
                onToggleFavorite={onToggleFavorite}
              />
            ))}
          </div>
        ) : (
          <EmptyState
            icon={SearchX}
            title="Nic nie znaleźliśmy"
            description="Spróbuj innej frazy albo poluzuj filtry — na pewno coś dla siebie znajdziesz."
            testId="empty-state"
            action={
              <button type="button" className="btn btn-primary" onClick={resetFilters} data-testid="reset-filters-empty">
                <RotateCcw size={16} aria-hidden="true" />
                Wyczyść filtry
              </button>
            }
            secondaryAction={
              <a href="#/nowy-przepis" className="btn btn-secondary">
                <Plus size={16} aria-hidden="true" />
                Dodaj własny przepis
              </a>
            }
          />
        )}
      </section>
    </div>
  );
}
