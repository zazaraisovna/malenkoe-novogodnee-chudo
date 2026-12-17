import type { AppRoute } from './data/types';

export function parseRoute(hash = window.location.hash): AppRoute {
  const raw = hash.replace(/^#/, '') || '/';
  const path = raw.startsWith('/') ? raw : `/${raw}`;
  const parts = path.split('/').filter(Boolean);

  if (parts[0] === 'create') {
    const step = Math.min(5, Math.max(1, Number(parts[1] ?? 1) || 1));
    return { name: 'create', step };
  }

  if (parts[0] === 'result' && parts[1]) {
    return { name: 'result', id: decodeURIComponent(parts[1]) };
  }

  if (parts[0] === 'offer' && parts[1]) {
    return { name: 'offer', id: decodeURIComponent(parts[1]) };
  }

  if (parts[0] === 'o' && parts[1]) {
    return { name: 'open', payload: parts[1] };
  }

  if (parts[0] === 'gift' && parts[1]) {
    return { name: 'gift', id: decodeURIComponent(parts[1]) };
  }

  return { name: 'home' };
}

export function routeToHash(route: AppRoute): string {
  switch (route.name) {
    case 'home':
      return '#/';
    case 'create':
      return `#/create/${route.step}`;
    case 'result':
      return `#/result/${encodeURIComponent(route.id)}`;
    case 'offer':
      return `#/offer/${encodeURIComponent(route.id)}`;
    case 'open':
      return `#/o/${route.payload}`;
    case 'gift':
      return `#/gift/${encodeURIComponent(route.id)}`;
  }
}

const navigateListeners = new Set<() => void>();

/** Called after navigate(); browser back/forward is covered by `popstate`. */
export function onNavigate(listener: () => void): () => void {
  navigateListeners.add(listener);
  return () => navigateListeners.delete(listener);
}

export function navigate(route: AppRoute, replace = false): void {
  const next = routeToHash(route);
  if (replace) {
    history.replaceState(null, '', next);
  } else {
    history.pushState(null, '', next);
  }
  // pushState fires no events, so notify subscribers directly.
  navigateListeners.forEach((listener) => listener());
}
