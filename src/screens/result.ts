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
import { trackFunnel } from '../gift/analytics';

function resolvePayload(id: string): string | null {
  const fromSession = sessionStorage.getItem(`mnch:payload:${id}`);
  if (fromSession) return fromSession;
  const gift = loadGiftLocally(id);
  if (!gift) return null;
  const payload = encodeGiftPayload(gift);
  sessionStorage.setItem(`mnch:payload:${id}`, payload);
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
        <div class="result-actions">
          <button type="button" class="btn btn--primary btn--block" data-send>Отправить подарок</button>
          ${
            videoCap.supported
              ? `<button type="button" class="btn btn--soft btn--block" data-video>Сохранить видео</button>`
              : ''
          }
          <button type="button" class="btn btn--ghost btn--block" data-copy>Скопировать ссылку</button>
          <button type="button" class="btn btn--ghost btn--block btn--quiet" data-view>Посмотреть как получатель</button>
        </div>
        <section class="result-offer" aria-labelledby="result-offer-title">
          <h2 id="result-offer-title">Понравилось? Создайте подарки для других близких</h2>
          <p>Создавайте персональные поздравления для родных и друзей — на дни рождения, праздники и просто без повода.</p>
          <div class="result-offer__packages">
            <article class="result-offer__package">
              <strong>Пакет 5 подарков</strong><span>99 ₽</span>
              <small>19,80 ₽ за подарок · действует 12 месяцев</small>
              <button type="button" class="btn btn--soft" data-interest="5">Выбрать 5</button>
            </article>
            <article class="result-offer__package result-offer__package--value">
              <strong>Пакет 10 подарков</strong><span>149 ₽</span>
              <small>14,90 ₽ за подарок · действует 12 месяцев</small>
              <button type="button" class="btn btn--soft" data-interest="10">Выбрать 10</button>
            </article>
          </div>
          <p class="result-offer__caption">Пакет действует 12 месяцев. Каждый подарок можно скачать и отправить по ссылке.</p>
        </section>
      </div>
    </section>
  `;

  root.querySelector('[data-send]')?.addEventListener('click', async () => {
    const outcome = await shareGiftLink({
      url: share.url,
      recipientName: gift.recipientName,
    });
    if (outcome === 'shared') {
      trackFunnel('Gift Shared');
      showToast('Отправлено');
    } else if (outcome === 'copied') {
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

  root.querySelectorAll<HTMLButtonElement>('[data-interest]').forEach((button) => {
    button.addEventListener('click', () => {
      showToast('Покупка пока недоступна');
    });
  });

  const videoBtn = root.querySelector<HTMLButtonElement>('[data-video]');
  videoBtn?.addEventListener('click', async () => {
    if (!videoCap.mimeType) return;
    videoBtn.disabled = true;
    const prev = videoBtn.textContent;
    videoBtn.textContent = 'Записываем… не закрывай вкладку';
    try {
      const blob = await recordGiftVideo(gift, videoCap.mimeType);
      const filename = `chudo-${gift.id}.${extensionForMime(videoCap.mimeType)}`;
      videoBtn.textContent = 'Сохраняем…';
      const outcome = await saveOrShareVideo(blob, filename);
      if (outcome === 'shared') showToast('Видео готово к отправке');
      else if (outcome === 'downloaded') showToast('Видео сохранено');
      else showToast('Не удалось сохранить видео');
    } catch (err) {
      console.error('Video export failed:', err);
      showToast('Запись не удалась');
    } finally {
      videoBtn.disabled = false;
      videoBtn.textContent = prev || 'Сохранить видео';
    }
  });
}
