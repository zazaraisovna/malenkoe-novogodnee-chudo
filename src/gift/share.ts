/**
 * Share-link architecture:
 * - Payload stays in the hash (`#/o/...`) so gifts work without a backend.
 * - Public base URL can later come from `VITE_PUBLIC_ORIGIN` (real published domain).
 * - localhost / LAN hosts are demo-only — never presented as a public share.
 */

export interface ShareContext {
  url: string;
  isLocalDemo: boolean;
  usesConfiguredOrigin: boolean;
  /** Compact one-line status for the result card. */
  statusLabel: string;
  /** Short secondary line (demo vs future commercial). */
  statusDetail: string;
  /** Optional aside about future commercial / cloud. */
  commercialNote: string;
}

function isLocalHost(hostname: string): boolean {
  const host = hostname.toLowerCase();
  return (
    host === 'localhost' ||
    host === '127.0.0.1' ||
    host === '0.0.0.0' ||
    host === '[::1]' ||
    host.endsWith('.local') ||
    /^\d{1,3}(\.\d{1,3}){3}$/.test(host)
  );
}

/**
 * Public base URL of the published site, e.g. `https://chudo.example.com`
 * or `https://user.github.io/repo` (a sub-path is allowed). No trailing slash.
 */
export function getConfiguredPublicOrigin(): string | null {
  const raw = (import.meta.env.VITE_PUBLIC_ORIGIN as string | undefined)?.trim();
  if (!raw) return null;
  try {
    const url = new URL(raw);
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return null;
    return `${url.origin}${url.pathname}`.replace(/\/+$/, '');
  } catch {
    return null;
  }
}

export function buildShareContext(payload: string): ShareContext {
  const configured = getConfiguredPublicOrigin();
  const path = window.location.pathname || '/';
  const hash = `#/o/${payload}`;

  if (configured) {
    return {
      url: `${configured}/${hash}`,
      isLocalDemo: false,
      usesConfiguredOrigin: true,
      statusLabel: 'Ссылка на опубликованном домене',
      statusDetail: 'Подарок в адресе · сервер не обязателен',
      commercialNote: 'Облачные короткие ссылки и коммерческие дизайны — позже.',
    };
  }

  const origin = window.location.origin;
  const local = isLocalHost(window.location.hostname);
  const url = `${origin}${path}${hash}`;

  if (local) {
    return {
      url,
      isLocalDemo: true,
      usesConfiguredOrigin: false,
      statusLabel: 'Локальное демо',
      statusDetail: 'Не публичная ссылка · только этот компьютер / демо-сервер',
      commercialNote:
        'Публичный домен и коммерческая отправка появятся отдельно — сейчас без имитации.',
    };
  }

  return {
    url,
    isLocalDemo: false,
    usesConfiguredOrigin: false,
    statusLabel: 'Ссылка с этого сайта',
    statusDetail: 'Подарок в адресе · без сервера',
    commercialNote: 'Облачные короткие ссылки и коммерческие дизайны — позже.',
  };
}

export async function shareGiftLink(opts: {
  url: string;
  recipientName: string;
}): Promise<'shared' | 'copied' | 'cancelled' | 'failed'> {
  if (navigator.share) {
    try {
      await navigator.share({
        title: 'Маленькое новогоднее чудо',
        text: `Для тебя приготовили маленькое чудо, ${opts.recipientName}!`,
        url: opts.url,
      });
      return 'shared';
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        return 'cancelled';
      }
    }
  }

  try {
    await navigator.clipboard.writeText(opts.url);
    return 'copied';
  } catch {
    return 'failed';
  }
}

export async function copyGiftLink(url: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(url);
    return true;
  } catch {
    return false;
  }
}
