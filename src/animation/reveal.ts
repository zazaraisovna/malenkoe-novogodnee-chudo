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
      const { energy, reversal } = meter.push(event.clientX, event.clientY, performance.now());
      tilt(event.clientX - startX, event.clientY - startY);
      if (reversal) feedback();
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
      // iOS permission, when required, can only be requested from a gesture.
      // Android starts listening on page load below.
      if (motionNeedsPermission()) void enableMotion();
    });
    stage.addEventListener('pointercancel', release);
  }

  let motionOn = false;
  let deviceShakeCount = 0;
  let lastDeviceShake = 0;
  const enableMotion = async () => {
    if (motionOn || started || cancelled) return;
    if (!(await requestMotionAccess()) || started || cancelled) return;
    motionOn = true;
    cleanups.push(
      watchDeviceShake(() => {
        const now = performance.now();
        deviceShakeCount = now - lastDeviceShake > 1800 ? 1 : deviceShakeCount + 1;
        lastDeviceShake = now;
        // Motion events arrive at different rates across Android browsers.
        // A stronger impulse with gentler decay makes a real shake accumulate
        // reliably while the detector still filters ordinary movement.
        meter.addImpulse(0.38, performance.now());
        feedback();
        check();
        // The detector has already filtered sensor noise. Requiring a short
        // sequence avoids relying on energy surviving between sparse events.
        if (deviceShakeCount >= 3) begin();
      }),
    );
  };
  // Start as soon as the recipient screen appears where permission is not
  // gated by the browser (including Android). iOS prompts on first gesture.
  if (!motionNeedsPermission()) void enableMotion();

  // Energy drains and the visuals follow even when the pointer is still.
  const ticker = window.setInterval(check, 90);
  cleanups.push(() => window.clearInterval(ticker));

  openBtn?.addEventListener('click', begin);

  root.querySelector('[data-create]')?.addEventListener('click', () => {
    handlers.onCreateOwn?.();
  });

  return () => {
    cancelled = true;
    timers.forEach((id) => window.clearTimeout(id));
    cleanups.splice(0).forEach((fn) => fn());
    audio.stopMusic(0.8);
  };
}
