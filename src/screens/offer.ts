import { navigate } from '../router';

export function renderOffer(root: HTMLElement, id: string): void {
  navigate({ name: 'result', id }, true);
}
