import { useEffect, useMemo } from 'react';
import {
  AlertCircle,
  BookOpen,
  CalendarDays,
  Download,
  Heart,
  Plus,
  RefreshCw,
  SearchX,
  ShoppingBasket,
  WifiOff,
} from 'lucide-react';
import { SEED_RECIPES } from './data/seedRecipes.js';
import { APP_RELEASE, APP_VERSION, useKulinaria } from './hooks/useKulinaria.js';
import { usePwa } from './hooks/usePwa.js';
import { TOTAL_SLOTS } from './lib/planner.js';
import { useRoute } from './lib/router.js';
import { shoppingStats } from './lib/shopping.js';
import { AddRecipeView } from './components/AddRecipeView.jsx';
import { CatalogView } from './components/CatalogView.jsx';
import { EmptyState } from './components/EmptyState.jsx';
import { FavoritesView } from './components/FavoritesView.jsx';
import { PlannerView } from './components/PlannerView.jsx';
import { RecipeDetail, RecipeDetailNotFound } from './components/RecipeDetail.jsx';
import { ShoppingView } from './components/ShoppingView.jsx';
import { Toast } from './components/Toast.jsx';

const BASE_URL = import.meta.env.BASE_URL || '/';

function resolveView(path) {
  if (path === '/przepisy' || path === '/') return { name: 'catalog' };
  if (path === '/ulubione') return { name: 'favorites' };
  if (path === '/plan') return { name: 'planner' };
  if (path === '/zakupy') return { name: 'shopping' };
  if (path === '/nowy-przepis') return { name: 'add' };
  if (path.startsWith('/przepis/')) {
    let recipeId = '';
    try {
      recipeId = decodeURIComponent(path.slice('/przepis/'.length));
    } catch {
      recipeId = '';
    }
    return { name: 'detail', recipeId };
  }
  return { name: 'notFound' };
}

function SplashScreen() {
  return (
    <div className="splash" role="status" aria-live="polite" data-testid="splash">
      <img src={`${BASE_URL}icons/icon.svg`} alt="" width="76" height="76" className="splash-mark" />
      <strong className="splash-name">Kulinaria</strong>
      <span className="splash-text">Uruchamiamy Twoją kuchnię…</span>
      <span className="spinner" aria-hidden="true" />
    </div>
  );
}

function ErrorScreen({ message }) {
  return (
    <div className="splash splash-error" role="alert" data-testid="app-error">
      <span className="splash-error-icon" aria-hidden="true">
        <AlertCircle size={34} />
      </span>
      <strong className="splash-name">Nie udało się otworzyć pamięci aplikacji</strong>
      <p className="splash-text">
        {message || 'Sprawdź, czy przeglądarka pozwala na zapis danych (tryb prywatny może to blokować), i spróbuj ponownie.'}
      </p>
      <button type="button" className="btn btn-primary" onClick={() => window.location.reload()}>
        <RefreshCw size={17} aria-hidden="true" />
        Spróbuj ponownie
      </button>
    </div>
  );
}

function NotFoundView() {
  return (
    <div className="page">
      <EmptyState
        icon={SearchX}
        title="Ta strona nie istnieje"
        description="Wygląda na to, że link prowadzi donikąd. Wróć do przepisów i gotuj dalej."
        testId="not-found"
        action={
          <a href="#/przepisy" className="btn btn-primary">
            Wróć do przepisów
          </a>
        }
      />
    </div>
  );
}

export default function App() {
  const store = useKulinaria();
  const pwa = usePwa();
  const route = useRoute();
  const { path, params } = route;
  const view = useMemo(() => resolveView(path), [path]);

  const seedOrder = useMemo(
    () => new Map(SEED_RECIPES.map((recipe, index) => [recipe.id, index])),
    [],
  );

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [path]);

  if (store.status === 'loading') return <SplashScreen />;
  if (store.status === 'error') return <ErrorScreen message={store.error} />;

  // Liczymy tylko posiłki wskazujące na istniejący przepis (np. po awaryjnym usunięciu rekordu).
  const plannedCount = Object.values(store.plan?.slots || {}).filter(
    (entry) => entry?.recipeId && store.recipeById.has(entry.recipeId),
  ).length;
  const stats = shoppingStats(store.shopping);

  const navItems = [
    {
      key: 'recipes',
      href: '#/przepisy',
      label: 'Przepisy',
      icon: BookOpen,
      active: view.name === 'catalog' || view.name === 'detail' || view.name === 'add',
      badge: null,
    },
    {
      key: 'favorites',
      href: '#/ulubione',
      label: 'Ulubione',
      icon: Heart,
      active: view.name === 'favorites',
      badge: store.favorites.length > 0 ? store.favorites.length : null,
    },
    {
      key: 'planner',
      href: '#/plan',
      label: 'Plan tygodnia',
      shortLabel: 'Plan',
      icon: CalendarDays,
      active: view.name === 'planner',
      badge: plannedCount > 0 ? `${plannedCount}/${TOTAL_SLOTS}` : null,
    },
    {
      key: 'shopping',
      href: '#/zakupy',
      label: 'Lista zakupów',
      shortLabel: 'Zakupy',
      icon: ShoppingBasket,
      active: view.name === 'shopping',
      badge: stats.remaining > 0 ? stats.remaining : null,
    },
  ];

  let content;
  if (view.name === 'catalog') {
    content = (
      <CatalogView
        key={`catalog:${params.toString()}`}
        recipes={store.recipes}
        favoriteIds={store.favoriteIds}
        onToggleFavorite={store.toggleFavorite}
        initialParams={params}
        seedOrder={seedOrder}
      />
    );
  } else if (view.name === 'favorites') {
    content = (
      <FavoritesView
        recipes={store.recipes}
        favorites={store.favorites}
        favoriteIds={store.favoriteIds}
        onToggleFavorite={store.toggleFavorite}
      />
    );
  } else if (view.name === 'planner') {
    content = (
      <PlannerView
        recipes={store.recipes}
        recipeById={store.recipeById}
        plan={store.plan}
        onAssignMeal={store.assignMeal}
        onRemoveMeal={store.removeMeal}
        onClearPlan={store.clearPlan}
        onAddPlannedToShopping={store.addPlannedToShopping}
      />
    );
  } else if (view.name === 'shopping') {
    content = (
      <ShoppingView
        shopping={store.shopping}
        recipeById={store.recipeById}
        plan={store.plan}
        onToggleItem={store.toggleShoppingItem}
        onRemoveItem={store.removeShoppingItem}
        onClearBought={store.clearBoughtItems}
        onAddManual={store.addManualItem}
        onAddPlannedToShopping={store.addPlannedToShopping}
      />
    );
  } else if (view.name === 'add') {
    content = <AddRecipeView onCreate={store.createCustomRecipe} />;
  } else if (view.name === 'detail') {
    const recipe = view.recipeId ? store.recipeById.get(view.recipeId) : null;
    content = recipe ? (
      <RecipeDetail
        key={recipe.id}
        recipe={recipe}
        favorite={store.favoriteIds.has(recipe.id)}
        onToggleFavorite={store.toggleFavorite}
        onAddToShopping={store.addRecipeToShopping}
        onRemoveCustom={store.removeCustomRecipe}
      />
    ) : (
      <RecipeDetailNotFound />
    );
  } else {
    content = <NotFoundView />;
  }

  return (
    <div className="app-shell">
      <a
        href="#main-content"
        className="skip-link"
        onClick={(event) => {
          event.preventDefault();
          const main = document.getElementById('main-content');
          main?.focus();
          main?.scrollIntoView({ block: 'start' });
        }}
      >
        Przejdź do treści
      </a>

      <aside className="sidebar" aria-label="Nawigacja główna">
        <div className="sidebar-inner">
        <a href="#/przepisy" className="brand">
          <img src={`${BASE_URL}icons/icon.svg`} alt="" width="44" height="44" className="brand-mark" />
          <span className="brand-text">
            <span className="brand-name">Kulinaria</span>
            <span className="brand-tagline">Twoja książka kucharska</span>
          </span>
        </a>

        <nav className="sidebar-nav" aria-label="Główne sekcje">
          <span className="nav-section-label">Odkrywaj</span>
          {navItems.slice(0, 2).map((item) => (
            <a
              key={item.key}
              href={item.href}
              className={`nav-link${item.active ? ' is-active' : ''}`}
              aria-current={item.active ? 'page' : undefined}
              data-testid={`nav-${item.key}`}
            >
              <item.icon size={20} aria-hidden="true" />
              <span className="nav-label">{item.label}</span>
              {item.badge != null && <span className="nav-badge">{item.badge}</span>}
            </a>
          ))}

          <span className="nav-section-label">Zaplanuj</span>
          {navItems.slice(2).map((item) => (
            <a
              key={item.key}
              href={item.href}
              className={`nav-link${item.active ? ' is-active' : ''}`}
              aria-current={item.active ? 'page' : undefined}
              data-testid={`nav-${item.key}`}
            >
              <item.icon size={20} aria-hidden="true" />
              <span className="nav-label">{item.label}</span>
              {item.badge != null && <span className="nav-badge">{item.badge}</span>}
            </a>
          ))}
        </nav>

        <a href="#/nowy-przepis" className="sidebar-add" data-testid="sidebar-add-recipe">
          <Plus size={18} aria-hidden="true" />
          Nowy przepis
        </a>

        <div className="sidebar-pwa" data-testid="pwa-status">
          <div className="sidebar-pwa-row">
            <span
              className={`status-dot${pwa.swReady && pwa.online ? ' is-ready' : ''}${!pwa.online ? ' is-offline' : ''}`}
              aria-hidden="true"
            />
            <span>
              {!pwa.online
                ? 'Tryb offline — dane lokalne'
                : pwa.swReady
                  ? 'Gotowe do pracy offline'
                  : 'Przygotowuję tryb offline…'}
            </span>
          </div>
          <div className="sidebar-pwa-meta">
            Kulinaria {APP_RELEASE} · v{APP_VERSION}
          </div>
          {pwa.canInstall && (
            <button
              type="button"
              className="btn btn-secondary btn-sm btn-block"
              onClick={pwa.promptInstall}
              data-testid="install-button"
            >
              <Download size={16} aria-hidden="true" />
              Zainstaluj aplikację
            </button>
          )}
        </div>
        </div>
      </aside>

      <header className="mobile-header">
        <a href="#/przepisy" className="brand brand-mobile">
          <img src={`${BASE_URL}icons/icon.svg`} alt="" width="36" height="36" className="brand-mark" />
          <span className="brand-text">
            <span className="brand-name">Kulinaria</span>
          </span>
        </a>
        <div className="mobile-header-actions">
          {pwa.canInstall && (
            <button
              type="button"
              className="icon-btn icon-btn-bordered"
              onClick={pwa.promptInstall}
              aria-label="Zainstaluj aplikację"
              data-testid="install-button-mobile"
            >
              <Download size={18} aria-hidden="true" />
            </button>
          )}
          <a href="#/nowy-przepis" className="btn btn-primary btn-sm" data-testid="mobile-add-recipe">
            <Plus size={16} aria-hidden="true" />
            Dodaj
          </a>
        </div>
      </header>

      <div className="app-body">
        {!pwa.online && (
          <div className="offline-banner" role="status" data-testid="offline-banner">
            <WifiOff size={16} aria-hidden="true" />
            Tryb offline — aplikacja działa z pamięci urządzenia, a zmiany zapisują się lokalnie.
          </div>
        )}

        <main id="main-content" className="main" tabIndex={-1}>
          {content}
        </main>

        <footer className="site-footer">
          <span>
            Kulinaria {APP_RELEASE} · v{APP_VERSION}
          </span>
          <span>Dane zapisują się tylko na Twoim urządzeniu (IndexedDB).</span>
        </footer>
      </div>

      <nav className="bottom-nav" aria-label="Nawigacja mobilna">
        {navItems.map((item) => (
          <a
            key={item.key}
            href={item.href}
            className={`bottom-nav-link${item.active ? ' is-active' : ''}`}
            aria-current={item.active ? 'page' : undefined}
            data-testid={`bottom-nav-${item.key}`}
          >
            <span className="bottom-nav-icon">
              <item.icon size={21} aria-hidden="true" />
              {item.badge != null && <span className="bottom-nav-badge">{item.badge}</span>}
            </span>
            <span className="bottom-nav-label">{item.shortLabel || item.label}</span>
          </a>
        ))}
      </nav>

      {pwa.needRefresh && (
        <div className="update-toast" role="status" data-testid="update-toast">
          <RefreshCw size={18} aria-hidden="true" />
          <span>Dostępna jest nowa wersja Kulinarii.</span>
          <button type="button" className="btn btn-primary btn-sm" onClick={pwa.applyUpdate} data-testid="update-button">
            Odśwież
          </button>
          <button
            type="button"
            className="toast-close"
            onClick={pwa.dismissUpdate}
            aria-label="Zamknij powiadomienie o aktualizacji"
          >
            ×
          </button>
        </div>
      )}

      <Toast toast={store.toast} onDismiss={store.dismissToast} />
    </div>
  );
}
