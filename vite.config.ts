import { defineConfig, loadEnv, type Plugin } from 'vite';

/**
 * Link previews (Telegram, WhatsApp, ...) need an absolute og:image URL, so these
 * tags can only be emitted when the public URL is known (VITE_PUBLIC_ORIGIN).
 */
function socialPreviewTags(publicUrl: string | undefined): Plugin {
  return {
    name: 'social-preview-tags',
    transformIndexHtml() {
      if (!publicUrl) return [];
      let base: string;
      try {
        const url = new URL(publicUrl);
        base = `${url.origin}${url.pathname}`.replace(/\/+$/, '');
      } catch {
        return [];
      }
      return [
        { tag: 'meta', attrs: { property: 'og:url', content: `${base}/` }, injectTo: 'head' },
        { tag: 'meta', attrs: { property: 'og:image', content: `${base}/og.png` }, injectTo: 'head' },
        { tag: 'meta', attrs: { property: 'og:image:width', content: '1200' }, injectTo: 'head' },
        { tag: 'meta', attrs: { property: 'og:image:height', content: '630' }, injectTo: 'head' },
        { tag: 'meta', attrs: { name: 'twitter:card', content: 'summary_large_image' }, injectTo: 'head' },
        { tag: 'meta', attrs: { name: 'twitter:image', content: `${base}/og.png` }, injectTo: 'head' },
      ];
    },
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), 'VITE_');
  return {
    base: './',
    plugins: [socialPreviewTags(env.VITE_PUBLIC_ORIGIN?.trim() || undefined)],
    server: {
      host: true,
      port: 5173,
    },
    preview: {
      host: true,
      port: 4173,
    },
  };
});
