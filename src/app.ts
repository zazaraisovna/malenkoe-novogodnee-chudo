import { parseRoute } from './router';
import { renderHome } from './screens/home';
import { renderConstructor } from './screens/constructor';
import { renderResult } from './screens/result';
import {
  renderRecipientFromId,
  renderRecipientFromPayload,
} from './screens/recipient';

export function startApp(root: HTMLElement): void {
  let cleanup: (() => void) | undefined;

  const render = () => {
    cleanup?.();
    cleanup = undefined;
    const route = parseRoute();

    switch (route.name) {
      case 'home':
        renderHome(root);
        break;
      case 'create':
        renderConstructor(root, route.step);
        break;
      case 'result':
        renderResult(root, route.id);
        break;
      case 'open':
        cleanup = renderRecipientFromPayload(root, route.payload);
        break;
      case 'gift':
        cleanup = renderRecipientFromId(root, route.id);
        break;
    }

    window.scrollTo(0, 0);
  };

  window.addEventListener('hashchange', render);
  window.addEventListener('popstate', render);
  render();
}
