import './styles/main.css';
import './styles/globe.css';
import { startApp } from './app';

// Plausible is optional until a site domain is configured at build time.
const analyticsDomain = import.meta.env.VITE_PLAUSIBLE_DOMAIN?.trim();
if (analyticsDomain) {
  const script = document.createElement('script');
  script.defer = true;
  script.dataset.domain = analyticsDomain;
  script.src = 'https://plausible.io/js/script.js';
  document.head.append(script);
}

const root = document.querySelector<HTMLElement>('#app');
if (!root) {
  throw new Error('App root #app not found');
}

startApp(root);
