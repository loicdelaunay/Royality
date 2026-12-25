import { useEffect, useState } from 'preact/hooks';
/** Vrai tant que la requête média est satisfaite. */
export function useMedia(query: string): boolean {
  const [on, setOn] = useState(() => matchMedia(query).matches);
  useEffect(() => {
    const m = matchMedia(query);
    const f = (): void => setOn(m.matches);
    f();
    m.addEventListener('change', f);
    return () => m.removeEventListener('change', f);
  }, [query]);
  return on;
}
/** Téléphone couché ou fenêtre étroite : les panneaux passent en onglets. */
export const COMPACT = '(max-height: 600px), (max-width: 1023px)';
/** Le salon a besoin de plus de largeur que la partie : la tablette le voit aussi en onglets. */
export const LOBBY_COMPACT = '(max-height: 600px), (max-width: 1179px)';
