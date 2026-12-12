export function ambientSnowHtml(count = 20): string {
  return `<div class="ambient-snow" aria-hidden="true">${Array.from(
    { length: count },
    (_, i) => {
      const left = (i * 19) % 100;
      const dur = 9 + (i % 6);
      const delay = (i % 10) * 0.45;
      const size = 3 + (i % 4);
      return `<span style="left:${left}%;width:${size}px;height:${size}px;animation-duration:${dur}s;animation-delay:${delay}s"></span>`;
    },
  ).join('')}</div>`;
}

export function showToast(message: string): void {
  let el = document.querySelector<HTMLElement>('.toast');
  if (!el) {
    el = document.createElement('div');
    el.className = 'toast';
    el.setAttribute('role', 'status');
    document.body.appendChild(el);
  }
  el.textContent = message;
  el.classList.add('is-on');
  window.setTimeout(() => el?.classList.remove('is-on'), 1800);
}
