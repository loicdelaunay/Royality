/** Point d'entrée du navigateur. */
import { render } from 'preact';
import './ui/theme/index.css';
import { App } from './ui/app.tsx';
import { startPwa } from './ui/menus/pwa.ts';
import { startMenuSound } from './ui/menus/sound.ts';

startPwa();
const root = document.getElementById('app');
if (root) { root.textContent = ''; render(<App />, root); }
// Le son vient après l'image : il n'est audible qu'au premier geste de toute façon.
if (document.readyState === 'complete') startMenuSound(); else addEventListener('load', startMenuSound, { once: true });
