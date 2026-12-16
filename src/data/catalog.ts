import type {
  CatalogItem,
  DecorationId,
  GlobeStyleId,
  SignoffId,
  WorldId,
} from './types';

export const GLOBE_STYLES: CatalogItem<GlobeStyleId>[] = [
  {
    id: 'classic',
    title: 'Классический',
    hint: 'Прозрачный стеклянный шар',
  },
  {
    id: 'pink',
    title: 'Розовый',
    hint: 'Нежное порошковое стекло',
  },
  {
    id: 'blue',
    title: 'Голубой',
    hint: 'Зимний ледяной оттенок',
  },
  {
    id: 'night',
    title: 'Ночной',
    hint: 'Звёздное небо и луна',
  },
];

export const WORLDS: CatalogItem<WorldId>[] = [
  {
    id: 'cozy-house',
    title: 'Уютный домик',
    hint: 'Огонёк в окошке и снежная крыша',
  },
  {
    id: 'tree-gifts',
    title: 'Ёлка с подарками',
    hint: 'Ёлочка и коробочки под ней',
  },
  {
    id: 'fairy-clearing',
    title: 'Сказочная полянка',
    hint: 'Ёлочки, тропинка и мягкий свет',
  },
];

export const DECORATION_OPTIONS: CatalogItem<DecorationId>[] = [
  { id: 'stars', title: 'Звёздочки', hint: 'Тёплые огоньки' },
  { id: 'snowflakes', title: 'Снежинки', hint: 'Лёгкий снег' },
  { id: 'garland', title: 'Гирлянда', hint: 'Мягкие огоньки' },
  { id: 'small-gifts', title: 'Подарки', hint: 'Крошечные коробочки' },
];

/** First 3 shown by default — short for mobile chips. */
export const MESSAGE_PRESETS_PRIMARY = [
  'Пусть год будет тёплым и светлым.',
  'Желаю чудес, уюта и добрых сюрпризов.',
  'Спасибо, что ты есть. С Новым годом!',
] as const;

/** Extra presets behind «Ещё». */
export const MESSAGE_PRESETS_MORE = [
  'Пусть сбудутся даже самые тихие мечты.',
  'Ты — моё маленькое чудо. С Новым годом!',
  'Обнимаю тебя этим маленьким чудом.',
] as const;

export const SIGNOFFS: CatalogItem<SignoffId>[] = [
  { id: 'love', title: 'С любовью', hint: 'Для самых близких' },
  { id: 'warm', title: 'С теплом', hint: 'Для друзей и родных' },
  { id: 'respect', title: 'С уважением', hint: 'Для коллег и знакомых' },
  { id: 'plain', title: 'Только имя', hint: 'Без слов перед именем' },
];

export const SIGNOFF_IDS: SignoffId[] = SIGNOFFS.map((s) => s.id);

/** Phrase shown before the sender name ('' for the plain signature). */
export function signoffPrefix(id: SignoffId): string {
  if (id === 'plain') return '';
  return SIGNOFFS.find((s) => s.id === id)?.title ?? 'С любовью';
}
