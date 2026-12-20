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

function starPath(cx: number, cy: number, outer: number, inner: number): string {
  const pts: string[] = [];
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? outer : inner;
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    pts.push(`${(cx + r * Math.cos(a)).toFixed(1)} ${(cy + r * Math.sin(a)).toFixed(1)}`);
  }
  return `M${pts.join('L')}Z`;
}

/** Gradients shared by the scenes (same palette as before, just with depth). */
interface Palette {
  snowTop: [string, string];
  snowBack: [string, string];
  wall: [string, string];
  roofShade: [string, string];
  pineLight: [string, string];
  pineDark: [string, string];
  wood: [string, string];
  giftPink: [string, string];
  giftBlue: [string, string];
  giftGold: [string, string];
}

const DAY: Palette = {
  snowTop: ['#ffffff', '#e3eff5'],
  snowBack: ['#dcebf2', '#c6dbe6'],
  wall: ['#fcf5eb', '#e9d8c3'],
  roofShade: ['#f0b4bc', '#d68893'],
  pineLight: ['#72a686', '#477a5f'],
  pineDark: ['#5a8f72', '#3b6851'],
  wood: ['#9c7867', '#775746'],
  giftPink: ['#f2b6be', '#dc8c98'],
  giftBlue: ['#bcdeee', '#8fc1d8'],
  giftGold: ['#f3d88e', '#dbb766'],
};

/** Moonlit version: same shapes, blue-ish and dim; the warm light stands out against it. */
const NIGHT: Palette = {
  snowTop: ['#e2ecf9', '#a9bfdc'],
  snowBack: ['#95aecf', '#7e98bd'],
  wall: ['#cbbfb6', '#9c8f89'],
  roofShade: ['#a8708a', '#7b4d6a'],
  pineLight: ['#3f6d6b', '#2b5058'],
  pineDark: ['#34625f', '#244549'],
  wood: ['#6c5449', '#4d3a33'],
  giftPink: ['#c98fa1', '#9d687a'],
  giftBlue: ['#8aaec9', '#6086a6'],
  giftGold: ['#d2b673', '#a58a4b'],
};

/** Hard-coded colours inside the scenes that need a night counterpart. */
const NIGHT_COLORS: [RegExp, string][] = [
  [/#fff(?![0-9a-f])/gi, '#e4edf9'],
  [/#6f9a7d/gi, '#3f6b63'],
  [/#7aa788/gi, '#43716b'],
  [/#8b6b5a/gi, '#5a453c'],
  [/#f3e6d3/gi, '#b8a897'],
  [/#b7d0db/gi, '#5e7898'],
  [/#d48993/gi, '#8c566f'],
  [/#f7f0d8/gi, '#c3bea6'],
  [/#f8fbfd/gi, '#dbe6f4'],
  [/#f1f7fa/gi, '#cfdcec'],
];

function nightify(svg: string): string {
  return NIGHT_COLORS.reduce((acc, [from, to]) => acc.replace(from, to), svg);
}

/** Moon and stars inside the glass (night style only). */
function skyMarkup(style: GlobeStyleId, uid: string): string {
  if (style !== 'night') return '';
  const stars: [number, number, number][] = [
    [96, 34, 1.3], [128, 44, 1], [150, 66, 1.4], [44, 78, 1], [118, 24, 0.9], [76, 30, 1.1],
    [160, 96, 0.9], [36, 104, 1.1], [104, 58, 0.8], [140, 30, 1], [84, 70, 0.8], [56, 36, 0.9],
  ];
  return `
    <circle cx="64" cy="50" r="28" fill="url(#moonGlow-${uid})"/>
    <mask id="moonMask-${uid}"><rect width="200" height="214" fill="#fff"/><circle cx="70.5" cy="46" r="10" fill="#000"/></mask>
    <circle cx="64" cy="50" r="11.5" fill="#f8f1d2" mask="url(#moonMask-${uid})"/>
    ${stars
      .map(
        ([x, y, r], i) =>
          `<circle class="night-star" style="animation-delay:${((i * 0.37) % 2.4).toFixed(2)}s" cx="${x}" cy="${y}" r="${r}" fill="#fff6d8"/>`,
      )
      .join('')}`;
}

function sceneDefs(uid: string, style: GlobeStyleId = 'classic'): string {
  const pal = style === 'night' ? NIGHT : DAY;
  const lin = (id: string, a: string, b: string, dir = 'x1="0" y1="0" x2="0" y2="1"') =>
    `<linearGradient id="${id}-${uid}" ${dir}><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient>`;
  const diag = 'x1="0" y1="0" x2="1" y2="1"';
  return `
    ${lin('snowTop', pal.snowTop[0], pal.snowTop[1])}
    ${lin('snowBack', pal.snowBack[0], pal.snowBack[1])}
    ${lin('wall', pal.wall[0], pal.wall[1], 'x1="0" y1="0" x2="1" y2="0"')}
    ${lin('roofShade', pal.roofShade[0], pal.roofShade[1], diag)}
    ${lin('pineLight', pal.pineLight[0], pal.pineLight[1], diag)}
    ${lin('pineDark', pal.pineDark[0], pal.pineDark[1], diag)}
    ${lin('wood', pal.wood[0], pal.wood[1], 'x1="0" y1="0" x2="1" y2="0"')}
    ${lin('giftPink', pal.giftPink[0], pal.giftPink[1], diag)}
    ${lin('giftBlue', pal.giftBlue[0], pal.giftBlue[1], diag)}
    ${lin('giftGold', pal.giftGold[0], pal.giftGold[1], diag)}
    ${lin('collar', '#ecdbb0', '#a98957')}
    <linearGradient id="glassBottom-${uid}" x1="0" y1="0" x2="0" y2="1">
      <stop offset=".62" stop-color="#4c7488" stop-opacity="0"/>
      <stop offset="1" stop-color="#4c7488" stop-opacity=".18"/>
    </linearGradient>
    <radialGradient id="moonGlow-${uid}">
      <stop offset="0" stop-color="#fff6d8" stop-opacity=".55"/>
      <stop offset="1" stop-color="#fff6d8" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="shadowGrad-${uid}">
      <stop offset="0" stop-color="#5f8497" stop-opacity=".38"/>
      <stop offset="1" stop-color="#5f8497" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="poolLight-${uid}">
      <stop offset="0" stop-color="#ffe4a0" stop-opacity=".75"/>
      <stop offset="1" stop-color="#ffe4a0" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="starGlow-${uid}">
      <stop offset="0" stop-color="#fff1b8" stop-opacity=".9"/>
      <stop offset="1" stop-color="#fff1b8" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="orbGlow-${uid}">
      <stop offset="0" stop-color="#fff4c8" stop-opacity=".95"/>
      <stop offset=".45" stop-color="#ffe9b0" stop-opacity=".5"/>
      <stop offset="1" stop-color="#ffe9b0" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="rayGrad-${uid}" gradientUnits="userSpaceOnUse" x1="0" y1="118" x2="0" y2="68">
      <stop offset="0" stop-color="#ffeebe" stop-opacity=".55"/>
      <stop offset="1" stop-color="#ffeebe" stop-opacity="0"/>
    </linearGradient>`;
}

const mound = (uid: string, y = 142) =>
  `<path d="M40 153C56 ${y} 80 ${y - 2} 100 ${y} C122 ${y - 2} 146 ${y} 160 153Z" fill="url(#snowTop-${uid})"/>
   <path d="M40 153C56 ${y} 80 ${y - 2} 100 ${y} C122 ${y - 2} 146 ${y} 160 153" fill="none" stroke="#b9d1de" stroke-width=".9" opacity=".6"/>`;

function worldMarkup(world: WorldId, uid: string, night = false): string {
  switch (world) {
    case 'cozy-house':
      return `
        <g class="world world-house">
          ${mound(uid)}
          <ellipse cx="108" cy="151" rx="34" ry="4.5" fill="url(#shadowGrad-${uid})"/>
          <ellipse class="globe-lightpool" cx="100" cy="152" rx="40" ry="6.5" fill="url(#poolLight-${uid})"/>
          <!-- bushes with snow -->
          <ellipse cx="64" cy="144" rx="9" ry="7" fill="#6f9a7d"/>
          <ellipse cx="63" cy="139.5" rx="6.2" ry="2.5" fill="#fff"/>
          <circle cx="59" cy="143" r="2.2" fill="#f2c9d4"/>
          <ellipse cx="136" cy="145" rx="8" ry="6" fill="#7aa788"/>
          <ellipse cx="137" cy="141" rx="5.5" ry="2.2" fill="#fff"/>
          <circle cx="140" cy="145" r="2" fill="#e8c97a"/>
          <!-- little tree -->
          <rect x="48" y="142" width="4" height="5" rx="1" fill="#8b6b5a"/>
          <path d="M50 128l8.5 15h-17z" fill="url(#pineLight-${uid})"/>
          <path d="M50 118.5l6.8 13h-13.6z" fill="url(#pineDark-${uid})"/>
          <path d="M50 118.5l-2.6 5h5.2zM50 128l-3.4 6h6.8z" fill="#fff" opacity=".9"/>
          <!-- house walls -->
          <path d="M72 120h56v30H72z" fill="url(#wall-${uid})"/>
          <path d="M72 120h56v5H72z" fill="#b99f86" opacity=".3"/>
          <path d="M119 125h9v25h-9z" fill="#d9c4a8" opacity=".3"/>
          <path d="M70 152c4-5 9-3 14-3.5s10 .5 16-.2 10-.8 16 .2 9 0 14 3.5z" fill="#f8fbfd"/>
          <!-- roof -->
          <path d="M65 122L100 88l35 34z" fill="url(#roofShade-${uid})"/>
          <path d="M100 88l35 34h-9z" fill="#b8707c" opacity=".22"/>
          <path d="M79 113h42M72 118h56" stroke="#c07a86" stroke-opacity=".3" stroke-width=".9" stroke-linecap="round"/>
          <rect x="111" y="93" width="9" height="17" fill="#d48993"/>
          <rect x="109.5" y="90.5" width="12" height="4" rx="2" fill="#fff"/>
          <path d="M66.5 121L100 89l33.5 32" fill="none" stroke="#fff" stroke-width="5" stroke-linejoin="round" stroke-linecap="round" stroke-dasharray="15 2.4"/>
          <circle cx="100" cy="89.6" r="2.6" fill="#fff"/>
          <!-- windows -->
          <rect x="76.6" y="125.6" width="14.8" height="14.8" rx="2.4" fill="#f3e6d3"/>
          <rect class="globe-window" x="78" y="127" width="12" height="12" rx="1.6" fill="#b7d0db"/>
          <path d="M84 127v12M78 133h12" stroke="#f3e6d3" stroke-width="1.1"/>
          <path d="M79 128h5l-5 5z" fill="#fff" opacity=".4"/>
          <rect x="75.6" y="140" width="16.8" height="2.2" rx="1.1" fill="#fff"/>
          <rect x="108.6" y="125.6" width="14.8" height="14.8" rx="2.4" fill="#f3e6d3"/>
          <rect class="globe-window" x="110" y="127" width="12" height="12" rx="1.6" fill="#b7d0db"/>
          <path d="M116 127v12M110 133h12" stroke="#f3e6d3" stroke-width="1.1"/>
          <path d="M111 128h5l-5 5z" fill="#fff" opacity=".4"/>
          <rect x="107.6" y="140" width="16.8" height="2.2" rx="1.1" fill="#fff"/>
          <!-- door -->
          <path d="M94 150v-11a6 6 0 0 1 12 0v11z" fill="url(#wood-${uid})"/>
          <circle cx="100" cy="139.5" r="2.8" fill="none" stroke="#5c8a6e" stroke-width="1.5"/>
          <circle cx="100" cy="136.8" r="1" fill="#e8a0a8"/>
          <circle cx="103.3" cy="145" r=".9" fill="#e8c97a"/>
          <rect x="92" y="149.2" width="16" height="2.4" rx="1.2" fill="#f1f7fa"/>
          <!-- smoke -->
          <g class="house-smoke">
            <circle cx="116" cy="84" r="3" fill="#fff"/>
            <circle cx="120" cy="78" r="2.4" fill="#fff"/>
            <circle cx="115" cy="73" r="2" fill="#fff"/>
          </g>
        </g>`;
    case 'tree-gifts': {
      const bauble = (x: number, y: number, r: number, c: string) =>
        `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}"/><circle cx="${x - r * 0.3}" cy="${y - r * 0.3}" r="${(r * 0.28).toFixed(2)}" fill="#fff" opacity=".85"/>`;
      return `
        <g class="world world-tree">
          ${mound(uid)}
          <ellipse cx="106" cy="150" rx="34" ry="4.5" fill="url(#shadowGrad-${uid})"/>
          <ellipse class="globe-lightpool" cx="100" cy="151" rx="42" ry="6.5" fill="url(#poolLight-${uid})"/>
          <rect x="96" y="130" width="8" height="18" rx="2" fill="url(#wood-${uid})"/>
          <!-- tiers -->
          <path d="M100 104L138 134H62z" fill="url(#pineDark-${uid})"/>
          <path d="M62 134h76l-2-3H64z" fill="#2f5646" opacity=".35"/>
          <path d="M100 86L134 118H66z" fill="url(#pineLight-${uid})"/>
          <path d="M66 118h68l-2-3H68z" fill="#2f5646" opacity=".3"/>
          <path d="M100 72L130 102H70z" fill="url(#pineDark-${uid})"/>
          <path d="M70 102h60l-2-3H72z" fill="#2f5646" opacity=".3"/>
          <g stroke="#fff" stroke-linecap="round" fill="none" opacity=".8">
            <path d="M100 74.5L74 100" stroke-width="1.2" stroke-dasharray="4 6"/>
            <path d="M100 88.5L70 116" stroke-width="1.2" stroke-dasharray="4 6"/>
            <path d="M100 106.5L66 132" stroke-width="1.2" stroke-dasharray="4 6"/>
          </g>
          <g fill="#fff" opacity=".9">
            <path d="M100 72l-3 3h6z"/><ellipse cx="73" cy="100.6" rx="3" ry="1.1"/><ellipse cx="127" cy="100.6" rx="3" ry="1.1"/>
            <ellipse cx="68.5" cy="116.6" rx="3.2" ry="1.1"/><ellipse cx="131.5" cy="116.6" rx="3.2" ry="1.1"/>
            <ellipse cx="64.5" cy="132.6" rx="3.4" ry="1.1"/><ellipse cx="135.5" cy="132.6" rx="3.4" ry="1.1"/>
          </g>
          <path d="M78 106c10 7 24 8 40 0M70 128c14 9 38 9 60 0" fill="none" stroke="#d4c8e8" stroke-width="1.3" opacity=".8"/>
          ${bauble(88, 98, 2.4, '#f2c9d4')}${bauble(113, 108, 2.2, '#a8d4e6')}${bauble(95, 119, 2, '#e8c97a')}
          ${bauble(119, 95, 1.8, '#d4c8e8')}${bauble(82, 126, 2.2, '#d4c8e8')}${bauble(119, 126, 2.2, '#f2c9d4')}
          <circle class="globe-starglow" cx="100" cy="69" r="11" fill="url(#starGlow-${uid})"/>
          <path class="globe-star" d="${starPath(100, 69, 6.6, 2.9)}" fill="#e8c97a" stroke="#f6e3a6" stroke-width=".6" stroke-linejoin="round"/>
          <!-- gifts -->
          <ellipse cx="78" cy="149.6" rx="11" ry="2.2" fill="url(#shadowGrad-${uid})"/>
          <ellipse cx="123" cy="149.6" rx="10" ry="2.2" fill="url(#shadowGrad-${uid})"/>
          <rect x="70" y="138" width="16" height="11" rx="2" fill="url(#giftPink-${uid})"/>
          <path d="M70 143h16M78 138v11" stroke="#fff" stroke-opacity=".8" stroke-width="1.4"/>
          <path d="M78 138c-3-3-5-1-3.5 0.2M78 138c3-3 5-1 3.5 0.2" fill="none" stroke="#fff" stroke-width="1.1" stroke-linecap="round"/>
          <rect x="116" y="136" width="14" height="13" rx="2" fill="url(#giftBlue-${uid})"/>
          <path d="M116 142h14M123 136v13" stroke="#fff" stroke-opacity=".8" stroke-width="1.3"/>
          <path d="M123 136c-2.6-3-4.4-1-3 .2M123 136c2.6-3 4.4-1 3 .2" fill="none" stroke="#fff" stroke-width="1" stroke-linecap="round"/>
          <rect x="90" y="141" width="12" height="8" rx="1.6" fill="url(#giftGold-${uid})"/>
          <path d="M90 145h12M96 141v8" stroke="#fff" stroke-opacity=".8" stroke-width="1.1"/>
        </g>`;
    }
    case 'fairy-clearing':
    default: {
      const tree = (x: number, base: number, w: number, h: number) => {
        const half = w / 2;
        return `
          <ellipse cx="${x + 4}" cy="${base + 0.5}" rx="${half * 0.9}" ry="2.6" fill="url(#shadowGrad-${uid})"/>
          <path d="M${x} ${base - h}l${half} ${h}h${-w}z" fill="url(#pineLight-${uid})"/>
          <path d="M${x} ${base - h * 1.45}l${half * 0.8} ${h * 0.75}h${-w * 0.8}z" fill="url(#pineDark-${uid})"/>
          <path d="M${x} ${base - h * 1.45}l${-half * 0.3} ${h * 0.28}h${half * 0.6}z" fill="#fff" opacity=".92"/>
          <path d="M${x} ${base - h}l${-half * 0.45} ${h * 0.4}" fill="none" stroke="#fff" stroke-width="1.5" stroke-linecap="round" stroke-dasharray="5 4" opacity=".9"/>`;
      };
      return `
        <g class="world world-clearing">
          <path d="M40 153C54 130 78 124 100 134C122 124 148 130 162 153Z" fill="url(#snowBack-${uid})"/>
          ${mound(uid, 140)}
          ${night ? '' : `<path class="globe-rays" d="M100 116L90 68h20zM100 116L66 80l9-8zM100 116L134 80l-9-8z" fill="url(#rayGrad-${uid})"/>`}
          ${tree(56, 150, 28, 30)}
          ${tree(80, 151, 22, 26)}
          ${tree(138, 150, 32, 34)}
          ${night
            ? `<ellipse class="globe-lightpool" cx="100" cy="148" rx="30" ry="5" fill="url(#poolLight-${uid})"/>
          <path d="M100 122v27" stroke="#4d3a33" stroke-width="2.2" stroke-linecap="round"/>
          <circle class="globe-clearing-halo" cx="100" cy="116" r="15" fill="url(#orbGlow-${uid})"/>
          <rect class="globe-clearing-core" x="95.5" y="110" width="9" height="12" rx="3" fill="#c3bea6"/>
          <path d="M94.5 110.6h11l-1.6-3.4h-7.8z" fill="#4d3a33"/>
          <path d="M96 122.6h8" stroke="#4d3a33" stroke-width="1.6" stroke-linecap="round"/>`
            : `<circle class="globe-clearing-halo" cx="100" cy="116" r="24" fill="url(#orbGlow-${uid})"/>
          <circle cx="100" cy="116" r="8" fill="#f7f0d8" class="globe-clearing-core"/>
          <circle cx="100" cy="116" r="3.4" fill="#fff8e8"/>`}
          <path d="M90 150c8-12 14-16 20-8 5-10 12-12 20 4" fill="none" stroke="#c9b28a" stroke-width="2.2" stroke-linecap="round"/>
          <path d="M90 149c8-12 14-16 20-8" fill="none" stroke="#fff" stroke-width=".8" stroke-linecap="round" opacity=".6"/>
          <circle cx="68" cy="143" r="3" fill="#f2c9d4"/><circle cx="67" cy="142" r=".8" fill="#fff" opacity=".8"/>
          <circle cx="127" cy="146" r="2.7" fill="#b8e0d2"/><circle cx="126.2" cy="145.2" r=".7" fill="#fff" opacity=".8"/>
          <circle cx="88" cy="139" r="2" fill="#d4c8e8"/>
          <circle cx="118" cy="141" r="1.8" fill="#e8c97a"/>
          <g class="globe-firefly" fill="#fff4c8">
            <circle cx="84" cy="104" r="1.4"/><circle cx="116" cy="98" r="1.2"/><circle cx="106" cy="86" r="1"/>
            <circle cx="92" cy="92" r="1"/><circle cx="122" cy="116" r="1.3"/>
          </g>
        </g>`;
    }
  }
}

function worldSvg(world: WorldId, uid: string, style: GlobeStyleId = 'classic'): string {
  const night = style === 'night';
  const svg = worldMarkup(world, uid, night);
  return night ? nightify(svg) : svg;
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
    case 'night':
      return {
        fill: `url(#glassNight-${uid})`,
        stroke: '#9db4d6',
        rim: '#6f8fc0',
        tint: 'rgba(40, 62, 110, 0.18)',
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
  if (world) world.innerHTML = worldSvg(gift.world, uid, gift.style);
  const sky = globe.querySelector('[data-slot="sky"]');
  if (sky) sky.innerHTML = skyMarkup(gift.style, uid);
  const defs = globe.querySelector('[data-slot="scenedefs"]');
  if (defs) defs.innerHTML = sceneDefs(uid, gift.style);
  const deco = globe.querySelector('[data-slot="deco"]');
  if (deco) deco.innerHTML = decorationsSvg(gift.decorations);

  (['classic', 'pink', 'blue', 'night'] as GlobeStyleId[]).forEach((id) => {
    globe.classList.toggle(`snow-globe--${id}`, id === gift.style);
  });
}

/**
 * CSS for the "lit" look, for SVG rendered outside the page (video export),
 * where the page stylesheet does not apply.
 */
export const LIT_SVG_STYLE = `<style>
  .globe-window{fill:#ffe7a0;filter:drop-shadow(0 0 6px rgba(255,231,160,.95))}
  .globe-warmlite,.globe-lightpool,.globe-starglow{opacity:1}
  .globe-rays{opacity:.9}
  .house-smoke{opacity:.7}
  .globe-clearing-core{fill:#ffe9b0}
  .globe-clearing-halo{opacity:1}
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
          <linearGradient id="glassNight-${uid}" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#16244a"/>
            <stop offset="55%" stop-color="#27406f"/>
            <stop offset="100%" stop-color="#40608f"/>
          </linearGradient>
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
        <defs data-slot="scenedefs">${sceneDefs(uid, gift.style)}</defs>

        <ellipse class="snow-globe__base-shadow" cx="100" cy="202" rx="52" ry="9" fill="#1f2a3333"/>

        <!-- wooden base -->
        <path d="M60 166h80l10 24c0 7-12 14-50 14s-50-7-50-14l10-24z" fill="url(#baseWood-${uid})"/>
        <path d="M64 166h72l7 11H57z" fill="#b79a6f"/>
        <ellipse cx="100" cy="166" rx="42" ry="5.5" fill="#e2d0a8"/>
        <ellipse cx="100" cy="166" rx="28" ry="2.8" fill="#f0e2c0" opacity=".7"/>
        <path d="M78 178h44" stroke="#a07d4e" stroke-opacity=".35" stroke-width="2" stroke-linecap="round"/>
        <circle cx="100" cy="186" r="3" fill="#e8c97a" opacity=".85"/>
        ${options.thumb ? '' : '<text x="100" y="199" text-anchor="middle" font-family="system-ui, sans-serif" font-size="4.2" font-weight="600" letter-spacing=".2" fill="#fff4d8" fill-opacity=".88">Azaliya Games</text>'}

        <g clip-path="url(#globeClip-${uid})">
          <circle data-slot="glass" cx="100" cy="94" r="78" fill="${glass.fill}"/>
          <g data-slot="sky">${skyMarkup(gift.style, uid)}</g>
          <ellipse cx="100" cy="148" rx="70" ry="28" fill="url(#ground-${uid})"/>
          <circle class="globe-warmlite" cx="100" cy="120" r="55" fill="url(#warmLite-${uid})"/>
          <g data-slot="world">${worldSvg(gift.world, uid, gift.style)}</g>
          <g data-slot="deco">${decorationsSvg(gift.decorations)}</g>
          <g class="snow-globe__snow-layers" aria-hidden="true">
            ${snowLayerMarkup()}
          </g>
          <circle data-slot="tint" cx="100" cy="94" r="78" fill="${glass.tint}"/>
          <circle cx="100" cy="94" r="78" fill="url(#glassBottom-${uid})"/>
          <!-- glass reflections -->
          <path d="M48 56c20-30 58-40 88-24" fill="none" stroke="#fff" stroke-opacity=".62" stroke-width="5" stroke-linecap="round"/>
          <path d="M44 88c8-18 18-28 28-34" fill="none" stroke="#fff" stroke-opacity=".28" stroke-width="3" stroke-linecap="round"/>
          <ellipse cx="64" cy="70" rx="10" ry="14" fill="#fff" fill-opacity=".22"/>
          <ellipse cx="148" cy="118" rx="8" ry="18" fill="#fff" fill-opacity=".08"/>
          <path d="M150 70c6 14 8 30 4 46" fill="none" stroke="#fff" stroke-opacity=".22" stroke-width="3" stroke-linecap="round"/>
          <path d="M146 146c-10 14-26 22-44 24" fill="none" stroke="#fff" stroke-opacity=".38" stroke-width="2.4" stroke-linecap="round"/>
        </g>

        <circle data-slot="stroke" cx="100" cy="94" r="78" fill="none" stroke="${glass.stroke}" stroke-width="3.2"/>
        <circle data-slot="rim" cx="100" cy="94" r="81" fill="none" stroke="${glass.rim}" stroke-opacity=".28" stroke-width="1.2"/>

        <!-- collar between glass and base -->
        <path d="M57 160Q100 173 143 160L147 171Q100 186 53 171Z" fill="url(#collar-${uid})"/>
        <path d="M57 160Q100 173 143 160" fill="none" stroke="#f6ecc9" stroke-width="1.2" stroke-linecap="round" opacity=".9"/>
        <path d="M53 171Q100 186 147 171" fill="none" stroke="#8d7048" stroke-width="1" opacity=".45"/>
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
