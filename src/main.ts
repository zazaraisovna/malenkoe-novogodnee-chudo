import './styles/main.css';
import './styles/globe.css';
import { startApp } from './app';

const root = document.querySelector<HTMLElement>('#app');
if (!root) {
  throw new Error('App root #app not found');
}

startApp(root);
