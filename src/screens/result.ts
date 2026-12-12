import { encodeGiftPayload } from '../gift/encode';
import {
  buildShareContext,
  copyGiftLink,
  shareGiftLink,
} from '../gift/share';
import {
  extensionForMime,
  probeVideoExport,
  recordGiftVideo,
  saveOrShareVideo,
} from '../gift/video';
import { loadGiftLocally } from '../gift/storage';
import { escapeHtml } from '../gift/sanitize';
import { renderGlobe } from '../globe/render';
import { navigate } from '../router';
import { ambientSnowHtml, showToast } from '../ui/ambient';

function resolvePayload(id: string): string | null {
  try {
    const fromSession = sessionStorage.getItem(`mnch:payload:${id}`);
    if (fromSession) return fromSession;
  } catch {
    /* blocked sessionStorage — fall through to local gift */
  }
  const gift = loadGiftLocally(id);
  if (!gift) return null;
  const payload = encodeGiftPayload(gift);
  try {
    sessionStorage.setItem(`mnch:payload:${id}`, payload);
  } catch {
    /* share URL still works from returned payload */
  }
  return payload;
}

export function renderResult(root: HTMLElement, id: string): void {
  const gift = loadGiftLocally(id);
  const payload = resolvePayload(id);

  if (!gift || !payload) {
    root.innerHTML = `
      <section class="page page--result">
        ${ambientSnowHtml(10)}
        <div class="error-card">
          <h1>Подарок не найден</h1>
          <p>Локальная копия недоступна в этом браузере. Создай чудо заново.</p>
          <button type="button" class="btn btn--primary" data-home>На главную</button>
        </div>
      </section>
    `;
    root.querySelector('[data-home]')?.addEventListener('click', () => {
      navigate({ name: 'home' });
    });
    return;
  }

  const share = buildShareContext(payload);
  const videoCap = probeVideoExport();

  root.innerHTML = `
    <section class="page page--result">
      ${ambientSnowHtml(12)}
      <div class="result-card">
        <div class="preview-stage result-card__globe">
          ${renderGlobe({
            gift,
            size: 'lg',
            snowing: true,
            glowing: true,
            lit: true,
            swaying: true,
            className: 'is-idle',
          })}
        </div>
        <h1 class="result-card__title">Твоё маленькое чудо готово!</h1>
        <p class="result-card__for">Для <strong>${escapeHtml(gift.recipientName)}</strong></p>
        <div class="status-compact ${share.isLocalDemo ? 'status-compact--demo' : 'status-compact--ok'}" role="status">
          <strong>${escapeHtml(share.statusLabel)}</strong>
          <span>${escapeHtml(share.statusDetail)}</span>
        </div>
        <p class="status-aside">${escapeHtml(share.commercialNote)}</p>
        <div class="result-actions">
          <button type="button" class="btn btn--primary btn--block" data-send>Отправить подарок</button>
          ${
            videoCap.supported
              ? `<button type="button" class="btn btn--soft btn--block" data-video>Сохранить видео</button>`
              : videoCap.unsupportedNote
                ? `<p class="note note--center" data-video-note>${escapeHtml(videoCap.unsupportedNote)}</p>`
                : ''
          }
          <button type="button" class="btn btn--ghost btn--block" data-copy>Скопировать ссылку</button>
          <button type="button" class="btn btn--ghost btn--block btn--quiet" data-view>Посмотреть как получатель</button>
        </div>
      </div>
    </section>
  `;

  root.querySelector('[data-send]')?.addEventListener('click', async () => {
    const outcome = await shareGiftLink({
      url: share.url,
      recipientName: gift.recipientName,
    });
    if (outcome === 'shared') showToast('Отправлено');
    else if (outcome === 'copied') {
      showToast(share.isLocalDemo ? 'Скопировано · локальное демо' : 'Ссылка скопирована');
    } else if (outcome === 'failed') {
      showToast('Не удалось поделиться — попробуй скопировать');
    }
  });

  root.querySelector('[data-copy]')?.addEventListener('click', async () => {
    const ok = await copyGiftLink(share.url);
    showToast(
      ok
        ? share.isLocalDemo
          ? 'Скопировано · локальный адрес'
          : 'Ссылка скопирована'
        : 'Не удалось скопировать',
    );
  });

  root.querySelector('[data-view]')?.addEventListener('click', () => {
    navigate({ name: 'open', payload });
  });

  const videoBtn = root.querySelector<HTMLButtonElement>('[data-video]');
  videoBtn?.addEventListener('click', async () => {
    if (!videoCap.mimeType) return;
    videoBtn.disabled = true;
    const prev = videoBtn.textContent;
    videoBtn.textContent = 'Записываем…';
    try {
      const blob = await recordGiftVideo(gift, videoCap.mimeType);
      const filename = `chudo-${gift.id}.${extensionForMime(blob.type || videoCap.mimeType)}`;
      videoBtn.textContent = 'Сохраняем…';
      const outcome = await saveOrShareVideo(blob, filename);
      if (outcome === 'shared') showToast('Видео готово к отправке');
      else if (outcome === 'downloaded') showToast('Видео сохранено');
      else if (outcome === 'cancelled') showToast('Отменено');
      else showToast('Не удалось сохранить видео');
    } catch {
      showToast(
        isAppleTouchBrowser()
          ? 'Запись на этом устройстве не удалась — отправь ссылку'
          : 'Запись не удалась — попробуй ещё раз или отправь ссылку',
      );
      // Hide flaky control after a hard failure so we stay honest.
      videoBtn.hidden = true;
      const note = document.createElement('p');
      note.className = 'note note--center';
      note.textContent =
        'Видео здесь недоступно. Подарок по ссылке работает без записи.';
      videoBtn.insertAdjacentElement('afterend', note);
    } finally {
      videoBtn.disabled = false;
      videoBtn.textContent = prev || 'Сохранить видео';
    }
  });
}

function isAppleTouchBrowser(): boolean {
  const ua = navigator.userAgent;
  if (/iPad|iPhone|iPod/.test(ua)) return true;
  return navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1;
}
