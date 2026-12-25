import { useEffect, useState } from 'react';

export const DEFAULT_ROUTE = '/przepisy';
export const LAST_CATALOG_KEY = 'kulinaria:lastCatalogHash';

export function parseHash(hash = window.location.hash) {
  const raw = String(hash || '').replace(/^#/, '');
  // Trasy aplikacji zaczynają się od „/”. Puste lub obce kotwice traktujemy jak katalog.
  if (raw && !raw.startsWith('/')) {
    return { path: DEFAULT_ROUTE, params: new URLSearchParams() };
  }
  const [pathPart, queryPart = ''] = raw.split('?');
  const normalized = pathPart && pathPart !== '/' ? pathPart.replace(/\/+$/, '') : DEFAULT_ROUTE;
  return { path: normalized || DEFAULT_ROUTE, params: new URLSearchParams(queryPart) };
}

export function useRoute() {
  const [route, setRoute] = useState(() => parseHash());
  useEffect(() => {
    const onChange = () => setRoute(parseHash());
    window.addEventListener('hashchange', onChange);
    return () => window.removeEventListener('hashchange', onChange);
  }, []);
  return route;
}

export function navigate(path) {
  const target = path.startsWith('#') ? path : `#${path}`;
  if (window.location.hash === target) return;
  window.location.hash = target;
}

export function recipeHref(recipeId) {
  return `#/przepis/${encodeURIComponent(recipeId)}`;
}

export function buildCatalogHash({ q = '', category = '', time = '', sort = '' } = {}) {
  const params = new URLSearchParams();
  if (q.trim()) params.set('q', q.trim());
  if (category && category !== 'wszystkie') params.set('kat', category);
  if (time) params.set('czas', time);
  if (sort && sort !== 'polecane') params.set('sort', sort);
  const qs = params.toString();
  return `#/przepisy${qs ? `?${qs}` : ''}`;
}

export function rememberCatalogHash(hash) {
  try {
    if (hash && hash.startsWith('#/przepisy')) sessionStorage.setItem(LAST_CATALOG_KEY, hash);
  } catch {
    /* sessionStorage może być niedostępny — ignorujemy */
  }
}

export function getLastCatalogHash() {
  try {
    return sessionStorage.getItem(LAST_CATALOG_KEY) || '#/przepisy';
  } catch {
    return '#/przepisy';
  }
}
