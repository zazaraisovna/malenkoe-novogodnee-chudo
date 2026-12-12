import type { GiftConfig } from '../data/types';
import { escapeHtml } from '../gift/sanitize';
import { renderGlobe } from '../globe/render';

export interface RevealHandlers {
  onDone?: () => void;
  onCreateOwn?: () => void;
}

function prefersReducedMotion(): boolean {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/**
 * Recipient flow:
 * A — gentle snow + idle sway; splash + Open (name/message hidden)
 * B — expressive open: sway → glow → snow swell → sparks → light-up (~2.4s)
 * C — fade-in name / greeting / message / signature; open button gone
 */
export function mountReveal(
  root: HTMLElement,
  gift: GiftConfig,
  handlers: RevealHandlers = {},
): () => void {
  const reduced = prefersReducedMotion();
  let cancelled = false;
  const timers: number[] = [];

  const wait = (ms: number) =>
    new Promise<void>((resolve) => {
      const id = window.setTimeout(
        () => resolve(),
        reduced ? Math.min(ms, 80) : ms,
      );
      timers.push(id);
    });

  root.innerHTML = `
    <section class="page page--recipient" data-reveal data-phase="a">
      <div class="ambient-snow" aria-hidden="true"></div>
      <div class="sparks" data-sparks hidden aria-hidden="true"></div>
      <h1 class="splash-title" data-splash>Для тебя приготовили маленькое чудо</h1>
      <div class="preview-stage" data-globe-host>
        ${renderGlobe({
          gift,
          size: 'hero',
          snowing: true,
          glowing: false,
          swaying: true,
          lit: false,
          className: 'is-idle',
        })}
      </div>
      <div class="cta-row" data-open-row>
        <button type="button" class="btn btn--primary" data-open>Открыть подарок</button>
      </div>
      <div class="reveal-copy" data-copy hidden aria-live="polite">
        <p class="reveal-line reveal-name" data-line="name"></p>
        <p class="reveal-line reveal-greeting" data-line="greeting"></p>
        <p class="reveal-line reveal-message" data-line="message"></p>
        <p class="reveal-line reveal-from" data-line="from"></p>
      </div>
      <div class="cta-row" data-end-row hidden>
        <button type="button" class="btn btn--soft" data-create>Хочу такое же чудо</button>
      </div>
    </section>
  `;

  const section = root.querySelector<HTMLElement>('[data-reveal]');
  const snowLayer = root.querySelector('.ambient-snow');
  if (snowLayer) {
    // Gentle ambient snow — fewer flakes for mobile cost
    snowLayer.innerHTML = Array.from({ length: 12 }, (_, i) => {
      const left = (i * 19) % 100;
      const dur = 10 + (i % 5);
      const delay = (i % 8) * 0.5;
      const size = 3 + (i % 3);
      return `<span style="left:${left}%;width:${size}px;height:${size}px;animation-duration:${dur}s;animation-delay:${delay}s"></span>`;
    }).join('');
  }

  const sparks = root.querySelector<HTMLElement>('[data-sparks]');
  if (sparks) {
    sparks.innerHTML = Array.from({ length: 10 }, (_, i) => {
      const left = 14 + ((i * 27) % 72);
      const top = 20 + ((i * 19) % 48);
      const delay = (i % 5) * 0.14;
      return `<i style="left:${left}%;top:${top}%;animation-delay:${delay}s"></i>`;
    }).join('');
  }

  const openBtn = root.querySelector<HTMLButtonElement>('[data-open]');
  const globeHost = root.querySelector('[data-globe-host]');
  const copy = root.querySelector<HTMLElement>('[data-copy]');
  const openRow = root.querySelector<HTMLElement>('[data-open-row]');
  const splash = root.querySelector<HTMLElement>('[data-splash]');
  const endRow = root.querySelector<HTMLElement>('[data-end-row]');

  const showLine = (key: string, html: string) => {
    const el = root.querySelector<HTMLElement>(`[data-line="${key}"]`);
    if (!el) return;
    el.innerHTML = html;
    void el.offsetWidth;
    el.classList.add('is-in');
  };

  const paintGlobe = (state: {
    snowing?: boolean;
    glowing?: boolean;
    swaying?: boolean;
    lit?: boolean;
    idle?: boolean;
    bloom?: boolean;
  }) => {
    if (!globeHost) return;
    const classes = [
      state.idle ? 'is-idle' : '',
      state.bloom ? 'is-bloom' : '',
    ]
      .filter(Boolean)
      .join(' ');
    globeHost.innerHTML = renderGlobe({
      gift,
      size: 'hero',
      snowing: state.snowing,
      glowing: state.glowing,
      swaying: state.swaying,
      lit: state.lit,
      className: classes,
    });
  };

  const runSequence = async () => {
    if (cancelled) return;

    openRow?.remove();
    section?.setAttribute('data-phase', 'b');
    sparks?.removeAttribute('hidden');
    splash?.classList.add('is-soft');

    // Expressive open, still light for mobile
    paintGlobe({ swaying: true, glowing: false, snowing: true, lit: false, bloom: true });
    await wait(450);
    if (cancelled) return;

    paintGlobe({ swaying: true, glowing: true, snowing: true, lit: false, bloom: true });
    await wait(700);
    if (cancelled) return;

    paintGlobe({ swaying: true, glowing: true, snowing: true, lit: true, bloom: true });
    await wait(900);
    if (cancelled) return;

    paintGlobe({
      swaying: true,
      glowing: true,
      snowing: true,
      lit: true,
      idle: true,
    });
    await wait(350);
    if (cancelled) return;

    section?.setAttribute('data-phase', 'c');
    splash?.setAttribute('hidden', '');
    copy?.removeAttribute('hidden');

    showLine('name', escapeHtml(gift.recipientName));
    await wait(420);
    if (cancelled) return;

    showLine(
      'greeting',
      `С Новым годом, ${escapeHtml(gift.recipientName)}!`,
    );
    await wait(480);
    if (cancelled) return;

    showLine('message', escapeHtml(gift.message));
    await wait(520);
    if (cancelled) return;

    showLine(
      'from',
      `С любовью, <strong>${escapeHtml(gift.senderName)}</strong>`,
    );
    await wait(320);
    if (cancelled) return;

    sparks?.setAttribute('hidden', '');
    endRow?.removeAttribute('hidden');
    handlers.onDone?.();
  };

  openBtn?.addEventListener('click', () => {
    openBtn.disabled = true;
    void runSequence();
  });

  root.querySelector('[data-create]')?.addEventListener('click', () => {
    handlers.onCreateOwn?.();
  });

  return () => {
    cancelled = true;
    timers.forEach((id) => window.clearTimeout(id));
  };
}
