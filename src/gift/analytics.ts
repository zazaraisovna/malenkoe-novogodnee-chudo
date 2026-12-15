type FunnelEvent = 'Pageview' | 'Gift Started' | 'Gift Completed' | 'Gift Shared';

/** Optional Plausible custom events. No gift text, names, or IDs are sent. */
export function trackFunnel(event: FunnelEvent): void {
  const plausible = (window as Window & {
    plausible?: (name: string, options?: { props?: Record<string, string> }) => void;
  }).plausible;
  plausible?.(event);
}
