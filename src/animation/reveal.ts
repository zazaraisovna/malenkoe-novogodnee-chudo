import type { GiftConfig } from '../data/types';
import { escapeHtml } from '../gift/sanitize';
import { renderGlobe, setGlobeState, type GlobeState } from '../globe/render';
import { signoffPrefix } from '../data/catalog';
import { audio } from '../audio';
import {
  ShakeMeter,
  motionNeedsPermission,
  requestMotionAccess,
  watchDeviceShake,
} from '../interaction/shake';

export interface RevealHandlers {
  onDone?: () => void;
  onCreateOwn?: () => void;
}

function signoffHtml(gift: GiftConfig): string {
  const prefix = signoffPrefix(gift.signoff);
  return prefix ? `${escapeHtml(prefix)}, ` : '';
}

function prefersReducedMotion(): boolean {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/**
 * Recipient flow:
 * A — gentle snow + idle sway; splash + Open (greeting/message hidden)
 * B — expressive open: sway → glow → snow swell → sparks → light-up (~2.4s)
 * C — fade-in greeting / message / signature; open button gone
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
      <div class="preview-stage preview-stage--shake" data-globe-host aria-label="Потряси шар, чтобы открыть подарок">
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
      <div class="cta-row cta-row--open" data-open-row>
        <p class="shake-hint" data-hint>Потряси шар, чтобы открыть подарок</p>
        <button type="button" class="btn btn--soft" data-open>Открыть без тряски</button>
      </div>
      <div class="reveal-copy" data-copy hidden aria-live="polite">
        <p class="reveal-line reveal-greeting" data-line="greeting"></p>
        <p class="reveal-line reveal-message" data-line="message"></p>
        <p class="reveal-line reveal-from" data-line="from"></p>
      </div>
      <div class="cta-row" data-end-row hidden>
        <button type="button" class="btn btn--soft" data-create>Хочу такое же чудо</button>
        <div class="recipient-author" aria-label="Автор проекта">
          <span>Создано с теплом в Azaliya Games</span>
          <a class="author-link" href="https://t.me/zazaraisovna_chanel" target="_blank" rel="noopener noreferrer">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M21.8 4.4 18.6 20c-.2 1.1-.9 1.4-1.8.9l-5-3.7-2.4 2.3c-.3.3-.5.5-1 .5l.4-5.1 9.3-8.4c.4-.4-.1-.6-.6-.2L6 13.5 1.1 12c-1.1-.3-1.1-1 .2-1.5L20.2 3c.9-.3 1.7.2 1.6 1.4Z"/></svg>
            Telegram авторки
          </a>
        </div>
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

  // The globe is rendered once; later steps only toggle classes, so the
  // glow / window light fade in smoothly and the snow never restarts.
  const globeEl = root.querySelector('[data-globe]');
  const setGlobe = (state: GlobeState) => setGlobeState(globeEl, state);

  const runSequence = async () => {
    if (cancelled) return;

    audio.unlock();
    audio.open();
    audio.startMusic();

    openRow?.remove();
    section?.setAttribute('data-phase', 'b');
    sparks?.removeAttribute('hidden');
    splash?.classList.add('is-soft');

    // Expressive open, still light for mobile
    setGlobe({ idle: false, bloom: true });
    await wait(450);
    if (cancelled) return;

    setGlobe({ glowing: true });
    await wait(700);
    if (cancelled) return;

    setGlobe({ lit: true });
    audio.light();
    await wait(900);
    if (cancelled) return;

    setGlobe({ bloom: false, idle: true });
    await wait(350);
    if (cancelled) return;

    section?.setAttribute('data-phase', 'c');
    splash?.setAttribute('hidden', '');
    copy?.removeAttribute('hidden');

    showLine(
      'greeting',
      `С Новым годом, ${escapeHtml(gift.recipientName)}!`,
    );
    audio.line(0);
    await wait(480);
    if (cancelled) return;

    showLine('message', escapeHtml(gift.message));
    audio.line(1);
    await wait(520);
    if (cancelled) return;

    showLine(
      'from',
      `${signoffHtml(gift)}<strong>${escapeHtml(gift.senderName)}</strong>`,
    );
    audio.line(2);
    await wait(320);
    if (cancelled) return;

    sparks?.setAttribute('hidden', '');
    endRow?.removeAttribute('hidden');
    audio.done();
    handlers.onDone?.();
  };

  // --- Shake to open: wiggle with a finger / mouse, or shake the phone ---
  const stage = root.querySelector<HTMLElement>('[data-globe-host]');
  const globeNode = globeEl as HTMLElement | null;
  const night = gift.style === 'night';
  document.body.classList.toggle('theme-night', night);
  const meter = new ShakeMeter();
  const cleanups: Array<() => void> = [];
  let started = false;
  let lastTinkle = 0;

  const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v));

  const setStir = (energy: number) => {
    globeNode?.classList.toggle('is-stirring', energy > 0.04);
    globeNode?.style.setProperty('--stir', energy.toFixed(2));
  };

  const tilt = (dx: number, dy: number) => {
    if (!stage) return;
    stage.style.transition = 'none';
    stage.style.transform = `translate(${clamp(dx * 0.3, -18, 18)}px, ${clamp(dy * 0.15, -8, 8)}px) rotate(${clamp(dx * 0.06, -9, 9)}deg)`;
  };

  const settle = () => {
    if (!stage) return;
    stage.style.transition = 'transform 600ms cubic-bezier(.2, 1.5, .4, 1)';
    stage.style.transform = '';
  };

  const feedback = () => {
    const now = performance.now();
    if (now - lastTinkle < 110) return;
    lastTinkle = now;
    audio.tinkle();
    navigator.vibrate?.(6);
  };

  const begin = () => {
    if (started || cancelled) return;
    started = true;
    cleanups.splice(0).forEach((fn) => fn());
    if (openBtn) openBtn.disabled = true;
    setStir(0);
    settle();
    root.querySelector('[data-hint]')?.remove();
    void runSequence();
  };

  const check = () => {
    const energy = meter.peek(performance.now());
    setStir(energy);
    if (energy >= 1) begin();
  };

  if (stage) {
    let down = false;
    let startX = 0;
    let startY = 0;

    stage.addEventListener('pointerdown', (event) => {
      if (started) return;
      down = true;
      startX = event.clientX;
      startY = event.clientY;
      stage.setPointerCapture(event.pointerId);
      stage.classList.add('is-grabbed');
      audio.unlock();
    });

    stage.addEventListener('pointermove', (event) => {
      if (!down || started) return;
      const { energy, tick } = meter.push(event.clientX, event.clientY, performance.now());
      tilt(event.clientX - startX, event.clientY - startY);
      if (tick) feedback();
      setStir(energy);
      if (energy >= 1) begin();
    });

    const release = () => {
      if (!down) return;
      down = false;
      meter.endStroke();
      stage.classList.remove('is-grabbed');
      if (!started) settle();
    };
    stage.addEventListener('pointerup', () => {
      release();
      // iOS only allows motion access from a gesture, so ask on the first touch.
      void enableMotion();
    });
    stage.addEventListener('pointercancel', release);
    // A long press on Android would open a context menu / start dragging the SVG.
    stage.addEventListener('contextmenu', (event) => event.preventDefault());
    stage.addEventListener('dragstart', (event) => event.preventDefault());
  }

  let motionOn = false;
  const enableMotion = async () => {
    if (motionOn || started || cancelled) return;
    if (!(await requestMotionAccess()) || started || cancelled) return;
    motionOn = true;
    cleanups.push(
      watchDeviceShake(() => {
        meter.addImpulse(0.24, performance.now());
        feedback();
        check();
      }),
    );
  };
  // Android / desktop need no permission, so shaking works right away.
  if (!motionNeedsPermission()) void enableMotion();

  // Energy drains and the visuals follow even when the pointer is still.
  const ticker = window.setInterval(check, 90);
  cleanups.push(() => window.clearInterval(ticker));

  openBtn?.addEventListener('click', begin);

  root.querySelector('[data-create]')?.addEventListener('click', () => {
    handlers.onCreateOwn?.();
  });

  return () => {
    document.body.classList.remove('theme-night');
    cancelled = true;
    timers.forEach((id) => window.clearTimeout(id));
    cleanups.splice(0).forEach((fn) => fn());
    audio.stopMusic(0.8);
  };
}
