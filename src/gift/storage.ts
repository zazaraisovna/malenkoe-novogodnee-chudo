import type { GiftConfig } from '../data/types';
import { normalizeGift } from './encode';

const INDEX_KEY = 'mnch:gifts:index';
const giftKey = (id: string) => `mnch:gift:${id}`;

function readIndex(): string[] {
  try {
    const raw = localStorage.getItem(INDEX_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed)
      ? parsed.filter((id): id is string => typeof id === 'string')
      : [];
  } catch {
    return [];
  }
}

function writeIndex(ids: string[]): void {
  localStorage.setItem(INDEX_KEY, JSON.stringify(ids.slice(0, 50)));
}

/** Local cache only — shareable links carry the payload themselves. */
export function saveGiftLocally(gift: GiftConfig): void {
  try {
    localStorage.setItem(giftKey(gift.id), JSON.stringify(gift));
    const index = readIndex().filter((id) => id !== gift.id);
    index.unshift(gift.id);
    writeIndex(index);
  } catch {
    // Quota / private mode — URL payload still works.
  }
}

export function loadGiftLocally(id: string): GiftConfig | null {
  try {
    const raw = localStorage.getItem(giftKey(id));
    if (!raw) return null;
    return normalizeGift(JSON.parse(raw) as Partial<GiftConfig>);
  } catch {
    return null;
  }
}

export function listLocalGiftIds(): string[] {
  return readIndex();
}

export const PERSISTENCE_NOTE =
  'Подарок закодирован в ссылке. Локальный адрес — не публичная публикация. Облачное хранение появится позже.';
