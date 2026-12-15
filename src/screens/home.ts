import { ambientSnowHtml } from '../ui/ambient';
import { renderGlobe } from '../globe/render';
import { DEFAULT_DECORATIONS } from '../data/types';
import { navigate } from '../router';
import { trackFunnel } from '../gift/analytics';

export function renderHome(root: HTMLElement): void {
  root.innerHTML = `
    <section class="page page--home">
      ${ambientSnowHtml()}
      <div class="preview-stage">
        ${renderGlobe({
          gift: {
            style: 'classic',
            world: 'cozy-house',
            decorations: { ...DEFAULT_DECORATIONS, garland: true },
          },
          size: 'hero',
          snowing: true,
          glowing: true,
          lit: true,
          swaying: true,
          className: 'is-idle',
        })}
      </div>
      <h1 class="brand"><span>Маленькое новогоднее чудо</span></h1>
      <p class="lede">Собери снежный шар и подари тёплое персональное чудо — по ссылке, прямо в браузере.</p>
      <div class="cta-row">
        <button type="button" class="btn btn--primary" data-create>Создать подарок</button>
      </div>
    </section>
  `;
  trackFunnel('Pageview');

  root.querySelector('[data-create]')?.addEventListener('click', () => {
    trackFunnel('Gift Started');
    navigate({ name: 'create', step: 1 });
  });
}
