import {
  DEFAULT_DECORATIONS,
  GIFT_SCHEMA_VERSION,
  type GiftConfig,
  type GlobeStyleId,
  type SignoffId,
  type WorldId,
} from '../data/types';
import { deflateSync, inflateSync } from 'fflate';
import { SIGNOFF_IDS } from '../data/catalog';
import { LIMITS, sanitizeText } from './sanitize';

// Order matters: the index is stored in the share link (2 bits). Only append.
const STYLES: GlobeStyleId[] = ['classic', 'pink', 'blue', 'night'];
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

/**
 * Payload living inside the share URL — no server required.
 *
 * Format v2 (short):  byte 0 = 2 (plain) or 3 (deflated), then
 *   [style<<2 | world] [decorations bits | signoff<<4] + "recipient\u0001sender\u0001message" (UTF-8).
 * Format v1 (legacy): base64url of the whole gift as JSON — still decoded, so old links keep working.
 */
const FORMAT_PLAIN = 2;
const FORMAT_DEFLATED = 3;
const SEPARATOR = '\u0001'; // sanitizeText() strips control characters, so it never occurs in text
/** Largest valid decoded body: 2 + 3 texts of at most 4 UTF-8 bytes per character, with margin. */
const MAX_BODY_BYTES = 4096;
const MAX_PAYLOAD_CHARS = 8000;

function packBody(gift: GiftConfig): Uint8Array {
  const d = gift.decorations;
  const flags =
    (d.stars ? 1 : 0) | (d.snowflakes ? 2 : 0) | (d.garland ? 4 : 0) | (d.smallGifts ? 8 : 0);
  const head = new Uint8Array([
    (Math.max(0, STYLES.indexOf(gift.style)) << 2) | Math.max(0, WORLDS.indexOf(gift.world)),
    flags | (Math.max(0, SIGNOFF_IDS.indexOf(gift.signoff)) << 4),
  ]);
  const text = new TextEncoder().encode(
    [gift.recipientName, gift.senderName, gift.message].join(SEPARATOR),
  );
  const body = new Uint8Array(head.length + text.length);
  body.set(head, 0);
  body.set(text, head.length);
  return body;
}

function unpackBody(body: Uint8Array): GiftConfig | null {
  if (body.length < 3) return null;
  const head0 = body[0]!;
  const head1 = body[1]!;
  const parts = new TextDecoder().decode(body.subarray(2)).split(SEPARATOR);
  if (parts.length !== 3) return null;
  return normalizeGift({
    style: STYLES[(head0 >> 2) & 3],
    world: WORLDS[head0 & 3],
    decorations: {
      stars: Boolean(head1 & 1),
      snowflakes: Boolean(head1 & 2),
      garland: Boolean(head1 & 4),
      smallGifts: Boolean(head1 & 8),
    },
    signoff: SIGNOFF_IDS[(head1 >> 4) & 7],
    recipientName: parts[0],
    senderName: parts[1],
    message: parts[2],
  });
}

export function encodeGiftPayload(gift: GiftConfig): string {
  const body = packBody(gift);
  const deflated = deflateSync(body, { level: 9 });
  const useDeflate = deflated.length < body.length;
  const chosen = useDeflate ? deflated : body;
  const out = new Uint8Array(chosen.length + 1);
  out[0] = useDeflate ? FORMAT_DEFLATED : FORMAT_PLAIN;
  out.set(chosen, 1);
  return toBase64Url(out);
}

export function decodeGiftPayload(payload: string): GiftConfig | null {
  try {
    if (payload.length === 0 || payload.length > MAX_PAYLOAD_CHARS) return null;
    const bytes = fromBase64Url(payload);
    const marker = bytes[0];
    if (marker === FORMAT_PLAIN) {
      return bytes.length - 1 > MAX_BODY_BYTES ? null : unpackBody(bytes.subarray(1));
    }
    if (marker === FORMAT_DEFLATED) {
      // A fixed output buffer stops "zip bombs": anything larger fails to inflate.
      const body = inflateSync(bytes.subarray(1), { out: new Uint8Array(MAX_BODY_BYTES) });
      return unpackBody(body);
    }
    // Legacy v1: JSON starts with "{"
    const json = new TextDecoder().decode(bytes);
    return normalizeGift(JSON.parse(json) as Partial<GiftConfig>);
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
