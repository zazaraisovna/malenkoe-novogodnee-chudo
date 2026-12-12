import { decodeGiftPayload } from '../gift/encode';
import { loadGiftLocally } from '../gift/storage';
import { mountReveal } from '../animation/reveal';
import { navigate } from '../router';
import { ambientSnowHtml } from '../ui/ambient';

export function renderRecipientFromPayload(
  root: HTMLElement,
  payload: string,
): () => void {
  const gift = decodeGiftPayload(payload);
  if (!gift) return renderMissing(root);
  return mountReveal(root, gift, {
    onCreateOwn: () => navigate({ name: 'create', step: 1 }),
  });
}

export function renderRecipientFromId(root: HTMLElement, id: string): () => void {
  const gift = loadGiftLocally(id);
  if (!gift) return renderMissing(root);
  return mountReveal(root, gift, {
    onCreateOwn: () => navigate({ name: 'create', step: 1 }),
  });
}

function renderMissing(root: HTMLElement): () => void {
  root.innerHTML = `
    <section class="page page--recipient">
      ${ambientSnowHtml(10)}
      <div class="error-card">
        <h1>Чудо не нашлось</h1>
        <p>Ссылка повреждена или подарок недоступен в этом браузере. Попроси отправителя прислать ссылку ещё раз.</p>
        <button type="button" class="btn btn--primary" data-home>На главную</button>
      </div>
    </section>
  `;
  root.querySelector('[data-home]')?.addEventListener('click', () => {
    navigate({ name: 'home' });
  });
  return () => undefined;
}
