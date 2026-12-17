import { audio } from './audio';
import { onNavigate, parseRoute } from './router';
import { renderHome } from './screens/home';
import { renderConstructor } from './screens/constructor';
import { renderResult } from './screens/result';
import { renderOffer } from './screens/offer';
import {
  renderRecipientFromId,
  renderRecipientFromPayload,
} from './screens/recipient';

const ICON_ON =
  '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M4 9.5v5h3.6l4.4 3.7V5.8L7.6 9.5z"/><path fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" d="M15.5 9.2a4 4 0 0 1 0 5.6M17.8 6.8a7.3 7.3 0 0 1 0 10.4"/></svg>';
const ICON_OFF =
  '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M4 9.5v5h3.6l4.4 3.7V5.8L7.6 9.5z"/><path fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" d="m15.5 9.5 5 5m0-5-5 5"/></svg>';

function mountSoundToggle(): void {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'sound-toggle';
  const paint = () => {
    const muted = audio.isMuted();
    btn.innerHTML = muted ? ICON_OFF : ICON_ON;
    btn.setAttribute('aria-pressed', String(!muted));
    btn.setAttribute('aria-label', muted ? 'Включить звук' : 'Выключить звук');
  };
  btn.addEventListener('click', (event) => {
    event.stopPropagation(); // no extra "tap" sound from the global handler
    audio.unlock();
    audio.toggleMuted();
    if (!audio.isMuted()) audio.select();
  });
  audio.onChange(paint);
  paint();
  document.body.appendChild(btn);
}

function mountUiSounds(): void {
  // Browsers only allow audio after a gesture, so the engine starts on the first touch.
  const unlockOnce = () => audio.unlock();
  document.addEventListener('pointerdown', unlockOnce, { passive: true });

  document.addEventListener('click', (event) => {
    const btn = (event.target as Element | null)?.closest('button');
    if (!btn || btn.disabled || btn.matches('[data-open]')) return;
    audio.unlock();
    if (btn.matches('[data-style],[data-world],[data-deco],[data-suggest],[data-signoff]')) {
      audio.select();
    } else {
      audio.tap();
    }
  });
}

export function startApp(root: HTMLElement): void {
  mountSoundToggle();
  mountUiSounds();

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
      case 'offer':
        renderOffer(root, route.id);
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

  // popstate fires on back/forward AND on manual hash edits; listening to
  // hashchange as well would render every history step twice.
  window.addEventListener('popstate', render);
  onNavigate(render);
  render();
}
