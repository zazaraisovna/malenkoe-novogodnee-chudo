import {
  DECORATION_OPTIONS,
  GLOBE_STYLES,
  MESSAGE_PRESETS_MORE,
  MESSAGE_PRESETS_PRIMARY,
  SIGNOFFS,
  WORLDS,
} from '../data/catalog';
import {
  CONSTRUCTOR_STEPS,
  DEFAULT_DECORATIONS,
  type DecorationId,
  type GiftConfig,
  type GlobeStyleId,
  type SignoffId,
  type WorldId,
} from '../data/types';
import {
  createBlankGift,
  createGiftId,
  encodeGiftPayload,
} from '../gift/encode';
import { LIMITS, sanitizeText } from '../gift/sanitize';
import { saveGiftLocally } from '../gift/storage';
import { trackFunnel } from '../gift/analytics';
import {
  patchGlobe,
  renderGlobe,
  renderGlobeThumb,
  setGlobeState,
} from '../globe/render';
import { navigate } from '../router';
import { ambientSnowHtml } from '../ui/ambient';

const DRAFT_KEY = 'mnch:draft';
const MORE_PRESETS_KEY = 'mnch:presets-more';

function loadDraft(): GiftConfig {
  try {
    const raw = sessionStorage.getItem(DRAFT_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as GiftConfig;
      return {
        ...createBlankGift(),
        ...parsed,
        decorations: { ...DEFAULT_DECORATIONS, ...parsed.decorations },
      };
    }
  } catch {
    /* ignore */
  }
  return createBlankGift();
}

function saveDraft(gift: GiftConfig): void {
  sessionStorage.setItem(DRAFT_KEY, JSON.stringify(gift));
}

const STEP_COPY: Record<number, { title: string; hint: string }> = {
  1: { title: 'Стиль шара', hint: 'Выбери стекло' },
  2: { title: 'Мир внутри', hint: 'Миниатюрная сцена' },
  3: { title: 'Украшения', hint: 'Сочетай несколько' },
  4: { title: 'Персонализация', hint: 'Имена и послание' },
  5: { title: 'Готово?', hint: 'Проверь и создай' },
};

const DECO_ICONS: Record<DecorationId, string> = {
  stars:
    '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 3.5 13.8 9h5.7l-4.6 3.4 1.8 5.5L12 14.8 7.3 17.9l1.8-5.5L4.5 9h5.7z"/></svg>',
  snowflakes:
    '<svg viewBox="0 0 24 24" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><path d="M12 3v18M3 12h18M6.2 6.2l11.6 11.6M17.8 6.2 6.2 17.8"/></g></svg>',
  garland:
    '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 10c4 6 7 2 10 0s6-4 8 2" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/><circle cx="6" cy="12" r="1.6" fill="currentColor"/><circle cx="12" cy="10" r="1.6" fill="currentColor"/><circle cx="18" cy="12" r="1.6" fill="currentColor"/></svg>',
  'small-gifts':
    '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="9" width="14" height="11" rx="1.5" fill="currentColor" opacity=".85"/><path d="M5 13h14M12 9v11" stroke="#fff" stroke-width="1.4"/><path d="M9 9c0-2 1.5-3 3-3s3 1 3 3" fill="none" stroke="currentColor" stroke-width="1.4"/></svg>',
}

function setDecoration(gift: GiftConfig, id: DecorationId, on: boolean): void {
  switch (id) {
    case 'stars':
      gift.decorations.stars = on;
      break;
    case 'snowflakes':
      gift.decorations.snowflakes = on;
      break;
    case 'garland':
      gift.decorations.garland = on;
      break;
    case 'small-gifts':
      gift.decorations.smallGifts = on;
      break;
  }
}

function isDecorationOn(gift: GiftConfig, id: DecorationId): boolean {
  switch (id) {
    case 'stars':
      return gift.decorations.stars;
    case 'snowflakes':
      return gift.decorations.snowflakes;
    case 'garland':
      return gift.decorations.garland;
    case 'small-gifts':
      return gift.decorations.smallGifts;
  }
}

function personalizationValid(gift: GiftConfig): boolean {
  return Boolean(
    gift.recipientName.trim() && gift.message.trim() && gift.senderName.trim(),
  );
}

function thumbGift(
  style: GlobeStyleId,
  world: WorldId,
  decorations: GiftConfig['decorations'] = DEFAULT_DECORATIONS,
): Pick<GiftConfig, 'style' | 'world' | 'decorations'> {
  return { style, world, decorations: { ...decorations } };
}

function morePresetsOpen(): boolean {
  return sessionStorage.getItem(MORE_PRESETS_KEY) === '1';
}

function setMorePresetsOpen(open: boolean): void {
  sessionStorage.setItem(MORE_PRESETS_KEY, open ? '1' : '0');
}

export function renderConstructor(root: HTMLElement, step: number): void {
  const gift = loadDraft();
  const safeStep = Math.min(CONSTRUCTOR_STEPS, Math.max(1, step));
  const copy = STEP_COPY[safeStep]!;

  const updateGlobe = () => {
    const globeHost = root.querySelector('[data-globe-host]');
    if (!globeHost) return;
    const lit = safeStep >= 5 || gift.decorations.garland || gift.decorations.stars;
    let globe = globeHost.querySelector('[data-globe]');
    if (!globe) {
      // First paint only. Afterwards the globe is patched in place, so the
      // snowfall keeps going while the person picks options.
      globeHost.innerHTML = renderGlobe({
        gift,
        size: 'md',
        snowing: true,
        swaying: true,
        className: 'is-idle',
      });
      globe = globeHost.querySelector('[data-globe]');
    } else {
      patchGlobe(globe, gift);
    }
    setGlobeState(globe, { glowing: lit, lit });
  };

  const syncNext = () => {
    const nextBtn = root.querySelector<HTMLButtonElement>('[data-next]');
    if (!nextBtn) return;
    nextBtn.disabled = safeStep === 4 && !personalizationValid(gift);
    nextBtn.textContent =
      safeStep === CONSTRUCTOR_STEPS ? 'Создать мой подарок' : 'Далее';
  };

  const refreshSelectionUi = () => {
    root.querySelectorAll<HTMLButtonElement>('[data-style]').forEach((btn) => {
      btn.classList.toggle('is-selected', btn.dataset.style === gift.style);
    });
    root.querySelectorAll<HTMLButtonElement>('[data-world]').forEach((btn) => {
      btn.classList.toggle('is-selected', btn.dataset.world === gift.world);
    });
    root.querySelectorAll<HTMLButtonElement>('[data-deco]').forEach((btn) => {
      const id = btn.dataset.deco as DecorationId;
      const on = isDecorationOn(gift, id);
      btn.classList.toggle('is-selected', on);
      btn.setAttribute('aria-pressed', String(on));
    });
    root.querySelectorAll<HTMLButtonElement>('[data-suggest]').forEach((btn) => {
      btn.classList.toggle('is-on', btn.dataset.text === gift.message);
    });
    root.querySelectorAll<HTMLButtonElement>('[data-signoff]').forEach((btn) => {
      const on = btn.dataset.signoff === gift.signoff;
      btn.classList.toggle('is-on', on);
      btn.setAttribute('aria-pressed', String(on));
    });
    const previewNote = root.querySelector('[data-preview-name]');
    if (previewNote) {
      previewNote.textContent = gift.recipientName || 'получатель';
    }
    const count = root.querySelector('[data-deco-count]');
    if (count) {
      const n = DECORATION_OPTIONS.filter((d) => isDecorationOn(gift, d.id)).length;
      count.textContent =
        n === 0 ? 'Пока без украшений — можно добавить' : `Выбрано: ${n}`;
    }
  };

  const paintPanel = () => {
    const panel = root.querySelector('[data-panel]');
    if (!panel) return;
    panel.innerHTML = renderStepPanel(safeStep, gift);
    bindPanel();
    refreshSelectionUi();
    syncNext();
  };

  const bindPanel = () => {
    root.querySelectorAll<HTMLButtonElement>('[data-style]').forEach((btn) => {
      btn.addEventListener('click', () => {
        gift.style = btn.dataset.style as GlobeStyleId;
        saveDraft(gift);
        refreshSelectionUi();
        updateGlobe();
      });
    });

    root.querySelectorAll<HTMLButtonElement>('[data-world]').forEach((btn) => {
      btn.addEventListener('click', () => {
        gift.world = btn.dataset.world as WorldId;
        saveDraft(gift);
        refreshSelectionUi();
        updateGlobe();
      });
    });

    root.querySelectorAll<HTMLButtonElement>('[data-deco]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.deco as DecorationId;
        setDecoration(gift, id, !isDecorationOn(gift, id));
        saveDraft(gift);
        refreshSelectionUi();
        updateGlobe();
      });
    });

    root
      .querySelectorAll<HTMLInputElement | HTMLTextAreaElement>('[data-field]')
      .forEach((field) => {
        field.addEventListener('input', () => {
          const key = field.dataset.field as
            | 'recipientName'
            | 'message'
            | 'senderName';
          const max =
            key === 'message' ? LIMITS.message : LIMITS[key] ?? LIMITS.recipientName;
          gift[key] = field.value.slice(0, max);
          saveDraft(gift);
          syncNext();
          refreshSelectionUi();
        });
      });

    root.querySelectorAll<HTMLButtonElement>('[data-suggest]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const text = btn.dataset.text ?? '';
        if (!text) return;
        gift.message = text;
        const area = root.querySelector<HTMLTextAreaElement>('[data-field="message"]');
        if (area) area.value = text;
        saveDraft(gift);
        refreshSelectionUi();
        syncNext();
      });
    });

    root.querySelectorAll<HTMLButtonElement>('[data-signoff]').forEach((btn) => {
      btn.addEventListener('click', () => {
        gift.signoff = btn.dataset.signoff as SignoffId;
        saveDraft(gift);
        refreshSelectionUi();
      });
    });

    root.querySelector('[data-more-presets]')?.addEventListener('click', () => {
      const next = !morePresetsOpen();
      setMorePresetsOpen(next);
      paintPanel();
    });
  };

  root.innerHTML = `
    <section class="page page--create">
      ${ambientSnowHtml(10)}
      <div class="create-top">
        <button type="button" class="icon-btn" data-back aria-label="Назад">←</button>
        <div class="step-meta">
          <h1>${copy.title}</h1>
          <p>Шаг ${safeStep} из ${CONSTRUCTOR_STEPS} · ${copy.hint}</p>
        </div>
      </div>
      <div class="progress" aria-hidden="true">
        ${Array.from(
          { length: CONSTRUCTOR_STEPS },
          (_, i) => `<i class="${i < safeStep ? 'is-on' : ''}"></i>`,
        ).join('')}
      </div>
      <div class="preview-stage preview-stage--sticky" data-globe-host></div>
      <div class="panel" data-panel></div>
      <div class="create-actions">
        <button type="button" class="btn btn--primary btn--block" data-next>Далее</button>
      </div>
    </section>
  `;

  root.querySelector('[data-back]')?.addEventListener('click', () => {
    saveDraft(gift);
    if (safeStep <= 1) navigate({ name: 'home' });
    else navigate({ name: 'create', step: safeStep - 1 });
  });

  root.querySelector('[data-next]')?.addEventListener('click', () => {
    gift.recipientName = sanitizeText(gift.recipientName, LIMITS.recipientName);
    gift.senderName = sanitizeText(gift.senderName, LIMITS.senderName);
    gift.message = sanitizeText(gift.message, LIMITS.message, { multiline: true });
    saveDraft(gift);

    if (safeStep < CONSTRUCTOR_STEPS) {
      if (safeStep === 4 && !personalizationValid(gift)) return;
      navigate({ name: 'create', step: safeStep + 1 });
      return;
    }

    if (!personalizationValid(gift)) {
      navigate({ name: 'create', step: 4 });
      return;
    }

    gift.id = createGiftId();
    gift.createdAt = new Date().toISOString();
    gift.v = 1;
    saveGiftLocally(gift);
    trackFunnel('Gift Completed');
    sessionStorage.setItem(`mnch:payload:${gift.id}`, encodeGiftPayload(gift));
    sessionStorage.removeItem(DRAFT_KEY);
    navigate({ name: 'result', id: gift.id });
  });

  paintPanel();
  updateGlobe();
  syncNext();
}

function renderStepPanel(step: number, gift: GiftConfig): string {
  if (step === 1) {
    return `<div class="visual-grid visual-grid--3">${GLOBE_STYLES.map((item) => {
      const thumb = renderGlobeThumb(
        thumbGift(item.id, gift.world, {
          stars: false,
          snowflakes: false,
          garland: false,
          smallGifts: false,
        }),
      );
      return `
        <button type="button" class="visual-option ${gift.style === item.id ? 'is-selected' : ''}" data-style="${item.id}" aria-pressed="${gift.style === item.id}">
          <span class="visual-option__art">${thumb}</span>
          <strong>${item.title}</strong>
        </button>`;
    }).join('')}</div>`;
  }

  if (step === 2) {
    return `<div class="visual-grid visual-grid--3">${WORLDS.map((item) => {
      const thumb = renderGlobeThumb(
        thumbGift(gift.style, item.id, {
          stars: false,
          snowflakes: false,
          garland: false,
          smallGifts: false,
        }),
      );
      return `
        <button type="button" class="visual-option ${gift.world === item.id ? 'is-selected' : ''}" data-world="${item.id}" aria-pressed="${gift.world === item.id}">
          <span class="visual-option__art">${thumb}</span>
          <strong>${item.title}</strong>
        </button>`;
    }).join('')}</div>`;
  }

  if (step === 3) {
    return `
      <p class="note note--center" data-deco-count></p>
      <div class="deco-grid">${DECORATION_OPTIONS.map((item) => {
        const on = isDecorationOn(gift, item.id);
        return `
          <button type="button" class="deco-chip ${on ? 'is-selected' : ''}" data-deco="${item.id}" aria-pressed="${on}">
            <span class="deco-chip__icon" aria-hidden="true">${DECO_ICONS[item.id]}</span>
            <strong>${item.title}</strong>
            <span>${item.hint}</span>
          </button>`;
      }).join('')}</div>
      <p class="note note--center">Сочетания видны в шаре сверху.</p>`;
  }

  if (step === 4) {
    const showMore = morePresetsOpen();
    const primary = MESSAGE_PRESETS_PRIMARY.map((text) => chipButton(text, gift.message)).join(
      '',
    );
    const more = MESSAGE_PRESETS_MORE.map((text) => chipButton(text, gift.message)).join('');
    const selectedInMore = (MESSAGE_PRESETS_MORE as readonly string[]).includes(
      gift.message,
    );

    return `
      <form class="persona-form" onsubmit="return false">
        <div class="field">
          <label for="recipient">Имя получателя</label>
          <input id="recipient" data-field="recipientName" maxlength="${LIMITS.recipientName}" value="${escapeAttr(gift.recipientName)}" placeholder="Например, Маша" autocomplete="nickname" enterkeyhint="next"/>
        </div>
        <div class="field">
          <label for="message">Послание</label>
          <textarea id="message" data-field="message" maxlength="${LIMITS.message}" rows="3" placeholder="Напиши тёплые слова…">${escapeText(gift.message)}</textarea>
          <div class="chips" role="list">${primary}</div>
          <div class="chips chips--more" data-more-wrap ${showMore || selectedInMore ? '' : 'hidden'}>${more}</div>
          <button type="button" class="linkish" data-more-presets>${showMore || selectedInMore ? 'Свернуть' : 'Ещё'}</button>
        </div>
        <div class="field">
          <label for="sender">Твоё имя</label>
          <input id="sender" data-field="senderName" maxlength="${LIMITS.senderName}" value="${escapeAttr(gift.senderName)}" placeholder="От кого подарок" autocomplete="name" enterkeyhint="done"/>
          <div class="chips chips--signoff" role="group" aria-label="Подпись">${SIGNOFFS.map(
            (item) =>
              `<button type="button" class="chip" data-signoff="${item.id}" aria-pressed="false">${item.title}</button>`,
          ).join('')}</div>
        </div>
      </form>`;
  }

  return `
    <p class="note note--center">Так подарок увидит <strong data-preview-name>${escapeText(gift.recipientName || 'получатель')}</strong>.</p>
  `;
}

function chipButton(text: string, current: string): string {
  return `<button type="button" class="chip ${current === text ? 'is-on' : ''}" data-suggest data-text="${escapeAttr(text)}">${escapeText(text)}</button>`;
}

function escapeAttr(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;');
}

function escapeText(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}
