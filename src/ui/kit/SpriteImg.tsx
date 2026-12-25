import type { CSSProperties, JSX } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import { spriteUrl } from '../../assets/url.ts';

export interface SpriteImgProps {
  /** Identifiant du catalogue (src/assets/catalog.ts), ex. 'p/human_knight'. */
  id: string;
  /** Couleur de royaume qui remplace la clé magenta, ex. '#2f6fd1'. */
  team?: string;
  /** Vide = décoratif. */
  alt?: string;
  /** Côté en rem (carré) ; sinon la taille vient du CSS. */
  size?: number;
  class?: string;
  style?: CSSProperties;
}
export function SpriteImg({ id, team, alt = '', size, class: cls, style }: SpriteImgProps): JSX.Element {
  const [src, setSrc] = useState<string | null>(null);
  useEffect(() => {
    let live = true;
    spriteUrl(id, team).then((u) => { if (live) setSrc(u); }, () => { /* image absente : la place reste vide, le texte voisin suffit */ });
    return () => { live = false; };
  }, [id, team]);
  const box = size ? { width: `${size}rem`, height: `${size}rem` } : {};
  return <img class={`k-sprite${src ? '' : ' k-sprite--wait'}${cls ? ` ${cls}` : ''}`} src={src ?? undefined} alt={alt} draggable={false} decoding="async" style={{ ...box, ...style }} />;
}
/** Icône du catalogue : `<Icon name="gold" />` → i/gold. */
export function Icon({ name, size = 1.5, alt, class: cls }: { name: string; size?: number; alt?: string; class?: string }): JSX.Element {
  return <SpriteImg id={`i/${name}`} size={size} {...(alt ? { alt } : {})} {...(cls ? { class: cls } : {})} />;
}
