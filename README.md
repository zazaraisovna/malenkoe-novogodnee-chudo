# Маленькое новогоднее чудо

Mobile-first personalized New Year snow-globe gift in the browser.

## Run

```bash
npm install
npm run dev
```

Open the printed local URL (default `http://localhost:5173/`).

Production build:

```bash
npm run build
npm run preview
```

## Persistence & links (honest)

- Share links encode the full gift in the URL hash (`#/o/<payload>`). No backend required.
- A copy is also saved in `localStorage` on the sender's browser for the result screen.
- **localhost is demo-only** — the UI says so and does not pretend it is a public share.
- For a real published site set `VITE_PUBLIC_ORIGIN` (see `.env.example`); a sub-path such as
  `https://user.github.io/repo` is fine. It is used for share links and for the link preview
  (`og:image`) in Telegram / WhatsApp. The hash scheme stays the same.
- Optional **Save video** appears only when `MediaRecorder` + `canvas.captureStream` are supported; otherwise the button is hidden (no fake control).
- Old links stay valid: new optional fields (e.g. `signoff`) fall back to defaults.

## Deploy (GitHub Pages)

`.github/workflows/deploy.yml` runs tests, builds and publishes `dist/` on every push to `main`
(pull requests only build and test). One-time setup: repository **Settings → Pages → Source:
GitHub Actions**. The site will be at `https://<user>.github.io/<repo>/`.

## Scripts

- `npm run dev` — local demo
- `npm test` — unit tests (`node:test` via `tsx`) for the gift encoding and sanitizing
- `npm run build` — typecheck + static build to `dist/`
- `npm run preview` — serve `dist/`
