import { navigate } from '../router';

export function renderOffer(_root: HTMLElement, id: string): void {
  navigate({ name: 'result', id }, true);
}
