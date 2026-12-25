/** Son des menus : musique d'ambiance et froissements de papier. Chargé après le premier affichage ; son absence ne gêne rien. */
import { effect } from '@preact/signals';
import type { GameAudio, SfxName } from '../../audio/index.ts';
import { playing } from './flow.ts';
import { route } from './route.ts';

/** Bruit de chaque sorte de commande ; null = silencieuse. */
function soundOf(el: Element): SfxName | null {
  const b = el.closest('button, [role="option"]');
  if (!b || (b instanceof HTMLButtonElement && b.disabled)) return null;
  if (b.getAttribute('aria-disabled') === 'true') return 'ui.error';
  const role = b.getAttribute('role');
  if (role === 'tab') return 'ui.tab';
  if (role === 'switch') return 'ui.toggle';
  return b.classList.contains('launch') ? 'ui.stamp' : b.classList.contains('mark') ? 'build.place' : 'ui.click';
}

export function startMenuSound(): void {
  import('../../audio/index.ts').then((m) => {
    const audio: GameAudio = m.audio;
    document.addEventListener('click', (e) => {
      const name = !playing.peek() && e.target instanceof Element ? soundOf(e.target) : null;
      if (name) audio.sfx(name);
    }, true);
    effect(() => {
      // En partie, c'est createGameAudio qui choisit la musique.
      if (playing.value) return;
      const page = route.value.page;
      const want = page === 'campaign' ? 'campaign' : page === 'solo' || page === 'room' ? 'lobby' : 'menu';
      if (audio.currentMusic !== want) audio.playMusic(want, 2);
    });
  }, (e: unknown) => { console.warn('son', e); });
}
