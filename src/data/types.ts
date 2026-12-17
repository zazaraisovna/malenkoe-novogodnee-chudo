/** Extensible gift schema — ready for future worlds, themes, paid designs, backend. */

export const GIFT_SCHEMA_VERSION = 1 as const;

export type GlobeStyleId = 'classic' | 'pink' | 'blue' | 'night';
export type WorldId = 'cozy-house' | 'tree-gifts' | 'fairy-clearing';
export type SignoffId = 'love' | 'warm' | 'respect' | 'plain';
export type DecorationId = 'stars' | 'snowflakes' | 'garland' | 'small-gifts';

export interface DecorationsState {
  stars: boolean;
  snowflakes: boolean;
  garland: boolean;
  smallGifts: boolean;
}

export interface GiftConfig {
  /** Schema version for migrations / backend later */
  v: typeof GIFT_SCHEMA_VERSION;
  id: string;
  style: GlobeStyleId;
  world: WorldId;
  decorations: DecorationsState;
  recipientName: string;
  message: string;
  senderName: string;
  /** Closing phrase before the sender name. Old links without it fall back to 'love'. */
  signoff: SignoffId;
  createdAt: string;
}

export interface CatalogItem<T extends string> {
  id: T;
  title: string;
  hint: string;
}

export type AppRoute =
  | { name: 'home' }
  | { name: 'create'; step: number }
  | { name: 'result'; id: string }
  | { name: 'offer'; id: string }
  | { name: 'open'; payload: string }
  | { name: 'gift'; id: string };

export const DEFAULT_DECORATIONS: DecorationsState = {
  stars: true,
  snowflakes: true,
  garland: false,
  smallGifts: false,
};

export const CONSTRUCTOR_STEPS = 5;
