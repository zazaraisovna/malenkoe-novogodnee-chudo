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
- A copy is also saved in `localStorage` on the sender’s browser for the result screen.
- **localhost is demo-only** — the UI says so and does not pretend it is a public share.
- For a real published domain, set `VITE_PUBLIC_ORIGIN=https://your.domain` (see `.env.example`). The hash scheme stays the same.
- Optional **Save video** appears only when `MediaRecorder` + `canvas.captureStream` are supported; otherwise the button is hidden (no fake control).

## Scripts

- `npm run dev` — local demo
- `npm run build` — typecheck + static build to `dist/`
- `npm run preview` — serve `dist/`
