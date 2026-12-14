import type { DecorationsState, GiftConfig, GlobeStyleId, WorldId } from '../data/types';

export interface GlobeRenderOptions {
  gift: Pick<GiftConfig, 'style' | 'world' | 'decorations'>;
  className?: string;
  snowing?: boolean;
  glowing?: boolean;
  swaying?: boolean;
  lit?: boolean;
  size?: 'sm' | 'md' | 'lg' | 'hero' | 'thumb';
  /** Compact thumb without base label noise */
  thumb?: boolean;
}

function worldSvg(world: WorldId, uid: string): string {
  switch (world) {
    case 'cozy-house':
      return `
        <g class="world world-house">
          <ellipse cx="100" cy="150" rx="58" ry="11" fill="#d5e6ee" opacity=".85"/>
          <ellipse cx="100" cy="148" rx="46" ry="7" fill="#eef6fa"/>
          <path d="M56 148h88v5H56z" fill="#c4ad82"/>
          <!-- bushes -->
          <ellipse cx="64" cy="142" rx="9" ry="7" fill="#6f9a7d"/>
          <ellipse cx="136" cy="143" rx="8" ry="6" fill="#7aa788"/>
          <circle cx="60" cy="138" r="3" fill="#f2c9d4"/>
          <circle cx="140" cy="139" r="2.5" fill="#e8c97a"/>
          <!-- house -->
          <path d="M72 120h56v30H72z" fill="#f6eee4"/>
          <path d="M72 120h56v8H72z" fill="#efe2d2"/>
          <path d="M68 120h64l-32-30-32 30z" fill="#e8a0a8"/>
          <path d="M68 120h64l-32-30-32 30z" fill="url(#roofPink-${uid})" opacity=".9"/>
          <path d="M92 96h16v10H92z" fill="#d48993"/>
          <rect class="globe-window" x="80" y="128" width="14" height="12" rx="2" fill="#b7d0db"/>
          <path d="M87 128v12M80 134h14" stroke="#f7f0c8" stroke-opacity=".55" stroke-width="1"/>
          <rect class="globe-window" x="106" y="128" width="14" height="12" rx="2" fill="#b7d0db"/>
          <path d="M113 128v12M106 134h14" stroke="#f7f0c8" stroke-opacity=".55" stroke-width="1"/>
          <rect x="94" y="134" width="12" height="16" rx="1.5" fill="#8b6b5a"/>
          <circle cx="103" cy="142" r="1.1" fill="#e8c97a"/>
          <!-- tiny tree -->
          <path d="M54 126l8 16H46z" fill="#5c8a6e"/>
          <path d="M54 118l7 12H47z" fill="#4f7d62"/>
          <rect x="52" y="140" width="4" height="6" rx="1" fill="#8b6b5a"/>
          <!-- smoke -->
          <g class="house-smoke">
            <circle cx="100" cy="84" r="3.2" fill="#fff"/>
            <circle cx="104" cy="78" r="2.4" fill="#fff"/>
            <circle cx="98" cy="74" r="2" fill="#fff"/>
          </g>
        </g>`;
    case 'tree-gifts':
      return `
        <g class="world world-tree">
          <ellipse cx="100" cy="150" rx="56" ry="10" fill="#d5e6ee" opacity=".85"/>
          <ellipse cx="100" cy="148" rx="44" ry="6" fill="#eef6fa"/>
          <rect x="96" y="130" width="8" height="18" rx="2" fill="#8b6b5a"/>
          <path d="M100 72l30 30H70z" fill="#5c8a6e"/>
          <path d="M100 86l34 32H66z" fill="#4f7d62"/>
          <path d="M100 104l38 30H62z" fill="#5c8a6e"/>
          <path d="M100 72l30 30H70z" fill="#fff" opacity=".08"/>
          <circle cx="100" cy="70" r="5" fill="#e8c97a" class="globe-star"/>
          <circle cx="100" cy="70" r="2.2" fill="#fff8e0"/>
          <!-- ornaments -->
          <circle cx="88" cy="100" r="2.4" fill="#f2c9d4"/>
          <circle cx="112" cy="108" r="2.2" fill="#a8d4e6"/>
          <circle cx="96" cy="118" r="2" fill="#e8c97a"/>
          <circle cx="118" cy="96" r="1.8" fill="#d4c8e8"/>
          <!-- gifts -->
          <rect x="70" y="138" width="16" height="11" rx="2" fill="#e8a0a8"/>
          <path d="M70 143h16M78 138v11" stroke="#fff8" stroke-width="1.3"/>
          <rect x="114" y="136" width="14" height="13" rx="2" fill="#a8d4e6"/>
          <path d="M114 142h14M121 136v13" stroke="#fff8" stroke-width="1.2"/>
          <rect x="90" y="141" width="12" height="8" rx="1.5" fill="#e8c97a"/>
          <path d="M90 145h12M96 141v8" stroke="#fff8" stroke-width="1"/>
          <path d="M84 126c8 6 16 4 24-2" fill="none" stroke="#d4c8e8" stroke-width="1.4" opacity=".7"/>
        </g>`;
    case 'fairy-clearing':
    default:
      return `
        <g class="world world-clearing">
          <ellipse cx="100" cy="150" rx="58" ry="11" fill="#d5e6ee" opacity=".85"/>
          <path d="M46 150c20-20 40-24 54-10 16-18 38-22 56 8" fill="#eef6f4"/>
          <path d="M46 150c20-20 40-24 54-10 16-18 38-22 56 8" fill="#fff" opacity=".25"/>
          <path d="M58 128l12 22H46z" fill="#5c8a6e"/>
          <path d="M58 118l10 16H48z" fill="#4f7d62"/>
          <path d="M78 120l16 30H62z" fill="#5c8a6e"/>
          <path d="M78 108l14 22H64z" fill="#4f7d62"/>
          <path d="M134 126l14 24h-28z" fill="#5c8a6e"/>
          <path d="M134 116l11 18h-22z" fill="#4f7d62"/>
          <circle cx="100" cy="116" r="14" fill="#f7f0d8" class="globe-clearing-halo" opacity=".55"/>
          <circle cx="100" cy="116" r="8" fill="#f7f0d8" class="globe-clearing-core" opacity=".95"/>
          <circle cx="100" cy="116" r="3.2" fill="#fff8e8"/>
          <path d="M90 150c8-12 14-16 20-8 5-10 12-12 20 4" fill="none" stroke="#c9b28a" stroke-width="2.2" stroke-linecap="round"/>
          <circle cx="68" cy="142" r="3.2" fill="#f2c9d4"/>
          <circle cx="132" cy="144" r="2.8" fill="#b8e0d2"/>
          <circle cx="88" cy="138" r="2" fill="#d4c8e8"/>
          <circle cx="118" cy="140" r="1.8" fill="#e8c97a"/>
        </g>`;
  }
}

function decorationsSvg(d: DecorationsState): string {
  const parts: string[] = [];
  if (d.stars) {
    parts.push(`
      <g class="deco-stars">
        <path d="M50 54l1.8 3.8 3.8 1.8-3.8 1.8L50 65.2l-1.8-3.8-3.8-1.8 3.8-1.8z" fill="#e8c97a"/>
        <path d="M150 62l1.4 2.8 2.8 1.4-2.8 1.4L150 71.4l-1.4-2.8-2.8-1.4 2.8-1.4z" fill="#ffe9b0"/>
        <path d="M120 46l1.1 2.4 2.4 1.1-2.4 1.1L120 53.1l-1.1-2.4-2.4-1.1 2.4-1.1z" fill="#e8c97a"/>
        <path d="M68 44l1 2 2 1-2 1L68 50l-1-2-2-1 2-1z" fill="#fff4c8"/>
        <path d="M140 48l.9 1.8 1.8.9-1.8.9L140 53.4l-.9-1.8-1.8-.9 1.8-.9z" fill="#ffe9b0"/>
      </g>`);
  }
  if (d.snowflakes) {
    parts.push(`
      <g class="deco-flakes">
        <g transform="translate(56 76)" stroke="#fff" stroke-width="1.2" stroke-linecap="round">
          <path d="M0-5.5v11M-5.5 0h11M-3.8-3.8l7.6 7.6M-3.8 3.8l7.6-7.6"/>
        </g>
        <g transform="translate(142 86)" stroke="#fff" stroke-width="1" stroke-linecap="round" opacity=".88">
          <path d="M0-4.2v8.4M-4.2 0h8.4M-3-3l6 6M-3 3l6-6"/>
        </g>
        <g transform="translate(84 54)" stroke="#eef8fc" stroke-width="1" stroke-linecap="round" opacity=".9">
          <path d="M0-3.6v7.2M-3.6 0h7.2"/>
        </g>
        <g transform="translate(124 70)" stroke="#fff" stroke-width=".9" stroke-linecap="round" opacity=".75">
          <path d="M0-3v6M-3 0h6"/>
        </g>
      </g>`);
  }
  if (d.garland) {
    parts.push(`
      <g class="deco-garland">
        <path d="M44 90c22 20 40 12 56 0s36-16 56 8" fill="none" stroke="#cbbfe0" stroke-width="2.2" stroke-linecap="round"/>
        <circle cx="58" cy="98" r="2.6" fill="#f2c9d4"/>
        <circle cx="82" cy="104" r="2.6" fill="#e8c97a"/>
        <circle cx="108" cy="96" r="2.6" fill="#b8e0d2"/>
        <circle cx="134" cy="100" r="2.6" fill="#a8d4e6"/>
        <circle cx="154" cy="110" r="2.3" fill="#f2c9d4"/>
      </g>`);
  }
  if (d.smallGifts) {
    parts.push(`
      <g class="deco-gifts">
        <rect x="50" y="136" width="12" height="10" rx="1.5" fill="#d4c8e8"/>
        <path d="M50 141h12M56 136v10" stroke="#fff9" stroke-width="1"/>
        <rect x="138" y="134" width="11" height="11" rx="1.5" fill="#f2c9d4"/>
        <path d="M138 139.5h11M143.5 134v11" stroke="#fff9" stroke-width="1"/>
      </g>`);
  }
  return parts.join('');
}

function styleGlass(
  style: GlobeStyleId,
  uid: string,
): { fill: string; stroke: string; rim: string; tint: string } {
  switch (style) {
    case 'pink':
      return {
        fill: `url(#glassPink-${uid})`,
        stroke: '#f4cfd8',
        rim: '#e8a0a8',
        tint: 'rgba(242, 201, 212, 0.22)',
      };
    case 'blue':
      return {
        fill: `url(#glassBlue-${uid})`,
        stroke: '#c5e4ef',
        rim: '#7eb6c9',
        tint: 'rgba(122, 182, 206, 0.22)',
      };
    default:
      return {
        fill: `url(#glassClassic-${uid})`,
        stroke: '#e8f4f8',
        rim: '#9fc7d6',
        tint: 'rgba(255, 255, 255, 0.1)',
      };
  }
}

function warmLiteDef(uid: string): string {
  return `
    <radialGradient id="warmLite-${uid}" cx="50%" cy="62%" r="45%">
      <stop offset="0%" stop-color="#ffe9b0" stop-opacity=".35"/>
      <stop offset="100%" stop-color="#ffe9b0" stop-opacity="0"/>
    </radialGradient>`;
}

function snowLayerMarkup(): string {
  return `
    ${Array.from({ length: 10 }, (_, i) => {
      const x = 36 + ((i * 47) % 128);
      const y = 30 + ((i * 23) % 96);
      return `<circle class="flake flake--far" cx="${x}" cy="${y}" r="0.7" style="--d:${(i % 5) * 0.4}s" fill="#fff" opacity=".55"/>`;
    }).join('')}
    ${Array.from({ length: 14 }, (_, i) => {
      const x = 32 + ((i * 33) % 136);
      const y = 24 + ((i * 19) % 108);
      const r = 1 + (i % 2) * 0.4;
      return `<circle class="flake flake--mid" cx="${x}" cy="${y}" r="${r}" style="--d:${(i % 7) * 0.32}s" fill="#f7fcff" opacity=".85"/>`;
    }).join('')}
    ${Array.from({ length: 12 }, (_, i) => {
      const x = 28 + ((i * 41) % 144);
      const y = 18 + ((i * 29) % 100);
      const r = 1.4 + (i % 3) * 0.55;
      return `<circle class="flake flake--near" cx="${x}" cy="${y}" r="${r}" style="--d:${(i % 6) * 0.28}s" fill="#fff"/>`;
    }).join('')}`;
}

export interface GlobeState {
  snowing?: boolean;
  glowing?: boolean;
  swaying?: boolean;
  lit?: boolean;
  idle?: boolean;
  bloom?: boolean;
}

const STATE_CLASSES: Record<keyof GlobeState, string> = {
  snowing: 'is-snowing',
  glowing: 'is-glowing',
  swaying: 'is-swaying',
  lit: 'is-lit',
  idle: 'is-idle',
  bloom: 'is-bloom',
};

/**
 * Switches visual state on an already-rendered globe by toggling classes.
 * Nothing is re-created, so CSS transitions (window light, glow) stay smooth
 * and the falling snow does not restart. Omitted keys are left unchanged.
 */
export function setGlobeState(globe: Element | null, state: GlobeState): void {
  if (!globe) return;
  (Object.keys(STATE_CLASSES) as (keyof GlobeState)[]).forEach((key) => {
    if (state[key] === undefined) return;
    globe.classList.toggle(STATE_CLASSES[key], Boolean(state[key]));
  });
}

/**
 * Updates style / world / decorations of an already-rendered globe in place.
 * The snow layer and the glass element are untouched, so the snowfall keeps going.
 */
export function patchGlobe(
  globe: Element | null,
  gift: Pick<GiftConfig, 'style' | 'world' | 'decorations'>,
): void {
  if (!globe) return;
  const uid = (globe as HTMLElement).dataset.uid;
  if (!uid) return;

  const glass = styleGlass(gift.style, uid);
  const setAttrs = (slot: string, attrs: Record<string, string>) => {
    const el = globe.querySelector(`[data-slot="${slot}"]`);
    if (!el) return;
    Object.entries(attrs).forEach(([k, v]) => el.setAttribute(k, v));
  };
  setAttrs('glass', { fill: glass.fill });
  setAttrs('tint', { fill: glass.tint });
  setAttrs('stroke', { stroke: glass.stroke });
  setAttrs('rim', { stroke: glass.rim });

  const world = globe.querySelector('[data-slot="world"]');
  if (world) world.innerHTML = worldSvg(gift.world, uid);
  const deco = globe.querySelector('[data-slot="deco"]');
  if (deco) deco.innerHTML = decorationsSvg(gift.decorations);

  (['classic', 'pink', 'blue'] as GlobeStyleId[]).forEach((id) => {
    globe.classList.toggle(`snow-globe--${id}`, id === gift.style);
  });
}

/**
 * CSS for the "lit" look, for SVG rendered outside the page (video export),
 * where the page stylesheet does not apply.
 */
export const LIT_SVG_STYLE = `<style>
  .globe-window{fill:#ffe7a0;filter:drop-shadow(0 0 6px rgba(255,231,160,.95))}
  .globe-warmlite{opacity:1}
  .house-smoke{opacity:.7}
  .globe-clearing-halo,.globe-clearing-core{fill:#ffe9b0}
  .globe-clearing-halo{filter:drop-shadow(0 0 12px rgba(255,233,176,.9))}
</style>`;

export function renderGlobe(options: GlobeRenderOptions): string {
  const { gift } = options;
  const size = options.size ?? 'md';
  const uid = `g${Math.random().toString(36).slice(2, 9)}`;
  const classes = [
    'snow-globe',
    `snow-globe--${size}`,
    `snow-globe--${gift.style}`,
    options.snowing ? 'is-snowing' : '',
    options.glowing ? 'is-glowing' : '',
    options.swaying ? 'is-swaying' : '',
    options.lit ? 'is-lit' : '',
    options.thumb ? 'snow-globe--thumb' : '',
    options.className ?? '',
  ]
    .filter(Boolean)
    .join(' ');

  const glass = styleGlass(gift.style, uid);

  return `
    <div class="${classes}" data-globe data-uid="${uid}" role="img" aria-label="Снежный шар">
      <div class="snow-globe__shine" aria-hidden="true"></div>
      <div class="snow-globe__shine snow-globe__shine--side" aria-hidden="true"></div>
      <svg class="snow-globe__svg" viewBox="0 0 200 214" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <radialGradient id="glassClassic-${uid}" cx="34%" cy="26%" r="72%">
            <stop offset="0%" stop-color="#ffffff" stop-opacity=".98"/>
            <stop offset="38%" stop-color="#eaf5f9" stop-opacity=".55"/>
            <stop offset="78%" stop-color="#b7d7e4" stop-opacity=".38"/>
            <stop offset="100%" stop-color="#8fbbc8" stop-opacity=".42"/>
          </radialGradient>
          <radialGradient id="glassPink-${uid}" cx="34%" cy="26%" r="72%">
            <stop offset="0%" stop-color="#fff9fb" stop-opacity=".98"/>
            <stop offset="42%" stop-color="#f8d8e1" stop-opacity=".55"/>
            <stop offset="100%" stop-color="#e59aaa" stop-opacity=".42"/>
          </radialGradient>
          <radialGradient id="glassBlue-${uid}" cx="34%" cy="26%" r="72%">
            <stop offset="0%" stop-color="#f5fbff" stop-opacity=".98"/>
            <stop offset="42%" stop-color="#b9dce9" stop-opacity=".55"/>
            <stop offset="100%" stop-color="#6aa4bb" stop-opacity=".45"/>
          </radialGradient>
          <linearGradient id="roofPink-${uid}" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="#f2c9d4"/>
            <stop offset="100%" stop-color="#e0909c"/>
          </linearGradient>
          <linearGradient id="baseWood-${uid}" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#d8c29a"/>
            <stop offset="55%" stop-color="#c9b28a"/>
            <stop offset="100%" stop-color="#b08958"/>
          </linearGradient>
          <radialGradient id="ground-${uid}" cx="50%" cy="30%" r="70%">
            <stop offset="0%" stop-color="#ffffff"/>
            <stop offset="70%" stop-color="#e8f2f6"/>
            <stop offset="100%" stop-color="#d5e4ec"/>
          </radialGradient>
          <clipPath id="globeClip-${uid}">
            <circle cx="100" cy="94" r="78"/>
          </clipPath>
          ${warmLiteDef(uid)}
        </defs>

        <ellipse class="snow-globe__base-shadow" cx="100" cy="202" rx="52" ry="9" fill="#1f2a3333"/>

        <!-- wooden base -->
        <path d="M60 166h80l10 24c0 7-12 14-50 14s-50-7-50-14l10-24z" fill="url(#baseWood-${uid})"/>
        <path d="M64 166h72l7 11H57z" fill="#b79a6f"/>
        <ellipse cx="100" cy="166" rx="42" ry="5.5" fill="#e2d0a8"/>
        <ellipse cx="100" cy="166" rx="28" ry="2.8" fill="#f0e2c0" opacity=".7"/>
        <path d="M78 178h44" stroke="#a07d4e" stroke-opacity=".35" stroke-width="2" stroke-linecap="round"/>
        <circle cx="100" cy="186" r="3" fill="#e8c97a" opacity=".85"/>

        <g clip-path="url(#globeClip-${uid})">
          <circle data-slot="glass" cx="100" cy="94" r="78" fill="${glass.fill}"/>
          <ellipse cx="100" cy="148" rx="70" ry="28" fill="url(#ground-${uid})"/>
          <circle class="globe-warmlite" cx="100" cy="120" r="55" fill="url(#warmLite-${uid})"/>
          <g data-slot="world">${worldSvg(gift.world, uid)}</g>
          <g data-slot="deco">${decorationsSvg(gift.decorations)}</g>
          <g class="snow-globe__snow-layers" aria-hidden="true">
            ${snowLayerMarkup()}
          </g>
          <circle data-slot="tint" cx="100" cy="94" r="78" fill="${glass.tint}"/>
          <!-- glass reflections -->
          <path d="M48 56c20-30 58-40 88-24" fill="none" stroke="#fff" stroke-opacity=".62" stroke-width="5" stroke-linecap="round"/>
          <path d="M44 88c8-18 18-28 28-34" fill="none" stroke="#fff" stroke-opacity=".28" stroke-width="3" stroke-linecap="round"/>
          <ellipse cx="64" cy="70" rx="10" ry="14" fill="#fff" fill-opacity=".22"/>
          <ellipse cx="148" cy="118" rx="8" ry="18" fill="#fff" fill-opacity=".08"/>
        </g>

        <circle data-slot="stroke" cx="100" cy="94" r="78" fill="none" stroke="${glass.stroke}" stroke-width="3.2"/>
        <circle data-slot="rim" cx="100" cy="94" r="81" fill="none" stroke="${glass.rim}" stroke-opacity=".28" stroke-width="1.2"/>
      </svg>
      <div class="snow-globe__glow" aria-hidden="true"></div>
    </div>
  `;
}

/** Tiny visual chip preview for constructor options. */
export function renderGlobeThumb(
  gift: Pick<GiftConfig, 'style' | 'world' | 'decorations'>,
): string {
  return renderGlobe({
    gift,
    size: 'thumb',
    thumb: true,
    snowing: false,
    glowing: false,
    lit: gift.decorations.garland || gift.decorations.stars,
  });
}
