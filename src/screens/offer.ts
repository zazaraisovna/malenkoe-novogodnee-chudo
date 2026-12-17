import { loadGiftLocally } from '../gift/storage';
import { renderGlobe } from '../globe/render';
import { navigate } from '../router';
import { ambientSnowHtml, showToast } from '../ui/ambient';

export function renderOffer(root: HTMLElement, id: string): void {
  const gift = loadGiftLocally(id);
  if (!gift) {
    root.innerHTML = `<section class="page page--result">${ambientSnowHtml(8)}<div class="error-card"><h1>Подарок не найден</h1><p>Вернись в конструктор и создай подарок ещё раз.</p><button type="button" class="btn btn--primary" data-home>На главную</button></div></section>`;
    root.querySelector('[data-home]')?.addEventListener('click', () => navigate({ name: 'home' }));
    return;
  }

  root.innerHTML = `
    <section class="page page--result page--offer">
      ${ambientSnowHtml(10)}
      <div class="offer-card">
        <div class="preview-stage offer-card__globe">${renderGlobe({ gift, size: 'md', snowing: true, glowing: true, lit: true, swaying: true, className: 'is-idle' })}</div>
        <h1>Дарите близким больше маленьких чудес</h1>
        <p class="offer-intro">Создавайте персональные подарки для родных и друзей в течение всего года.</p>
        <div class="offer-packages">
          <article class="offer-package">
            <h2>5 подарков</h2><p class="offer-price">99 ₽</p>
            <ul><li>5 дополнительных подарков</li><li>Срок использования — 12 месяцев</li><li>Каждый можно скачать и отправить по ссылке</li></ul>
            <button type="button" class="btn btn--soft btn--block" data-interest="5">Выбрать 5 подарков</button>
          </article>
          <article class="offer-package offer-package--featured">
            <h2>10 подарков</h2><p class="offer-price">149 ₽</p>
            <ul><li>10 дополнительных подарков</li><li>Срок использования — 12 месяцев</li><li>Каждый можно скачать и отправить по ссылке</li></ul>
            <button type="button" class="btn btn--primary btn--block" data-interest="10">Выбрать 10 подарков</button>
          </article>
        </div>
        <p class="offer-notice" data-offer-notice role="status" hidden></p>
        <button type="button" class="btn btn--ghost btn--block" data-return>Вернуться к созданному подарку</button>
      </div>
    </section>
  `;

  root.querySelectorAll<HTMLButtonElement>('[data-interest]').forEach((button) => {
    button.addEventListener('click', () => {
      const notice = root.querySelector<HTMLElement>('[data-offer-notice]');
      if (notice) {
        notice.textContent = 'Скоро здесь можно будет приобрести дополнительные подарки. Пока вы можете продолжать пользоваться бесплатным конструктором';
        notice.hidden = false;
      }
      showToast('Покупка пока недоступна');
    });
  });
  root.querySelector('[data-return]')?.addEventListener('click', () => navigate({ name: 'result', id }));
}
