import {
  DEFAULT_DECORATIONS,
  GIFT_SCHEMA_VERSION,
  type GiftConfig,
  type GlobeStyleId,
  type SignoffId,
  type WorldId,
} from '../data/types';
import { SIGNOFF_IDS } from '../data/catalog';
import { LIMITS, sanitizeText } from './sanitize';

const STYLES: GlobeStyleId[] = ['classic', 'pink', 'blue'];
const WORLDS: WorldId[] = ['cozy-house', 'tree-gifts', 'fairy-clearing'];

function toBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]!);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function fromBase64Url(value: string): Uint8Array {
  const padded = value.replace(/-/g, '+').replace(/_/g, '/');
  const pad = padded.length % 4 === 0 ? '' : '='.repeat(4 - (padded.length % 4));
  const binary = atob(padded + pad);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) out[i] = binary.charCodeAt(i);
  return out;
}

/** Compact payload living inside the share URL — no server required. */
export function encodeGiftPayload(gift: GiftConfig): string {
  const json = JSON.stringify(gift);
  const bytes = new TextEncoder().encode(json);
  return toBase64Url(bytes);
}

export function decodeGiftPayload(payload: string): GiftConfig | null {
  try {
    const json = new TextDecoder().decode(fromBase64Url(payload));
    const raw = JSON.parse(json) as Partial<GiftConfig>;
    return normalizeGift(raw);
  } catch {
    return null;
  }
}

export function createGiftId(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) {
    return crypto.randomUUID().replace(/-/g, '').slice(0, 12);
  }
  return `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
}

export function createBlankGift(): GiftConfig {
  return {
    v: GIFT_SCHEMA_VERSION,
    id: createGiftId(),
    style: 'classic',
    world: 'cozy-house',
    decorations: { ...DEFAULT_DECORATIONS },
    recipientName: '',
    message: '',
    senderName: '',
    signoff: 'love',
    createdAt: new Date().toISOString(),
  };
}

export function normalizeGift(raw: Partial<GiftConfig>): GiftConfig | null {
  if (!raw || typeof raw !== 'object') return null;

  const style = STYLES.includes(raw.style as GlobeStyleId)
    ? (raw.style as GlobeStyleId)
    : 'classic';
  const world = WORLDS.includes(raw.world as WorldId)
    ? (raw.world as WorldId)
    : 'cozy-house';

  const decorations = {
    stars: Boolean(raw.decorations?.stars ?? DEFAULT_DECORATIONS.stars),
    snowflakes: Boolean(
      raw.decorations?.snowflakes ?? DEFAULT_DECORATIONS.snowflakes,
    ),
    garland: Boolean(raw.decorations?.garland ?? DEFAULT_DECORATIONS.garland),
    smallGifts: Boolean(
      raw.decorations?.smallGifts ?? DEFAULT_DECORATIONS.smallGifts,
    ),
  };

  const recipientName = sanitizeText(
    String(raw.recipientName ?? ''),
    LIMITS.recipientName,
  );
  const senderName = sanitizeText(String(raw.senderName ?? ''), LIMITS.senderName);
  const message = sanitizeText(String(raw.message ?? ''), LIMITS.message, {
    multiline: true,
  });
  const signoff = SIGNOFF_IDS.includes(raw.signoff as SignoffId)
    ? (raw.signoff as SignoffId)
    : 'love';

  if (!recipientName || !senderName || !message) return null;

  return {
    v: GIFT_SCHEMA_VERSION,
    id: sanitizeText(String(raw.id ?? createGiftId()), 32) || createGiftId(),
    style,
    world,
    decorations,
    recipientName,
    message,
    senderName,
    signoff,
    createdAt:
      typeof raw.createdAt === 'string' && raw.createdAt
        ? raw.createdAt
        : new Date().toISOString(),
  };
}
