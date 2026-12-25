/** Couleurs : trois tons par matière (base, ombre, lumière) et palettes de races. */
export interface Tone { readonly b: string; readonly d: string; readonly l: string }

export const INK = '#2b2118';
export const PAPER = '#f6efdf';

type Rgb = readonly [number, number, number];
export function rgb(hex: string): Rgb {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
const h2 = (v: number): string => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0');
export const toHex = (r: number, g: number, b: number): string => `#${h2(r)}${h2(g)}${h2(b)}`;
export function mix(a: string, b: string, t: number): string {
  const x = rgb(a), y = rgb(b);
  return toHex(x[0] + (y[0] - x[0]) * t, x[1] + (y[1] - x[1]) * t, x[2] + (y[2] - x[2]) * t);
}
export function alpha(hex: string, a: number): string {
  const [r, g, b] = rgb(hex);
  return `rgba(${r},${g},${b},${a})`;
}
/** Quantité de clé magenta d'une couleur : doit rester nulle hors des tissus du royaume. */
export function magentaKey(hex: string): number {
  const [r, g, b] = rgb(hex);
  return Math.max(0, Math.min(r, b) - g);
}

const cache = new Map<string, Tone>();
/** Trois tons tirés d'une base : l'ombre glisse vers un bleu-vert sombre, la lumière vers le papier. */
export function tone(base: string, dark = 0.26, light = 0.34): Tone {
  const key = `${base}${dark}${light}`;
  let t = cache.get(key);
  if (!t) {
    t = { b: base, d: mix(base, '#1f2a26', dark), l: mix(base, '#fff6dc', light) };
    cache.set(key, t);
  }
  return t;
}
export const toneOf = (c: string | Tone): Tone => (typeof c === 'string' ? tone(c) : c);

/** Tissu du royaume : clé magenta et ses nuances (remplacées par la couleur du joueur). */
export const TEAM: Tone = { b: '#ff00ff', d: '#bd00bd', l: '#ff6aff' };

export const GOLD: Tone = { b: '#e0a526', d: '#ad7413', l: '#f8d978' };
export const SEAL: Tone = { b: '#b3372b', d: '#85261f', l: '#d8685a' };
export const WOOD: Tone = { b: '#9a683c', d: '#6f4727', l: '#c39561' };
export const DARKWOOD: Tone = { b: '#6b4629', d: '#4a2f1b', l: '#94683f' };
export const IRON: Tone = { b: '#6a727a', d: '#474e56', l: '#a4adb3' };
export const STEEL: Tone = { b: '#c3ccd0', d: '#8d999f', l: '#eef2f0' };
export const LEATHER: Tone = { b: '#a5703f', d: '#774b28', l: '#cb9b66' };
export const CREAM: Tone = { b: '#f1e6cb', d: '#d3c29b', l: '#fdf8ea' };
export const MOSS: Tone = { b: '#7d9d55', d: '#597640', l: '#a7c37d' };
export const NIGHT: Tone = { b: '#2d4057', d: '#1d2b3c', l: '#506a86' };
export const FIRE: Tone = { b: '#f08a2c', d: '#cf5420', l: '#ffd867' };
export const BONE: Tone = { b: '#e9e1c6', d: '#bdb18c', l: '#faf5e4' };
export const SPECTRE: Tone = { b: '#74dc9a', d: '#3f9f6b', l: '#cdfad8' };
export const RED: Tone = { b: '#c9473a', d: '#94302a', l: '#e98172' };
export const BLUE: Tone = { b: '#4a86c4', d: '#2f5f94', l: '#9cc6e6' };
export const EARTH: Tone = { b: '#b99a6b', d: '#8f744b', l: '#d6bd92' };
export const BLACK: Tone = { b: '#4a4a4c', d: '#323336', l: '#75777a' };

export const HUMAN = {
  wall: { b: '#e9dfc4', d: '#c9b991', l: '#f8f2e0' } as Tone, roof: { b: '#4b6f9b', d: '#35547c', l: '#7d9dc4' } as Tone,
  plaster: { b: '#f3e7c9', d: '#d6c399', l: '#fdf8e8' } as Tone, skin: { b: '#efc49b', d: '#cf966c', l: '#fbdfc0' } as Tone,
  cloth: { b: '#41659f', d: '#2d4a7a', l: '#7798c9' } as Tone,
};
export const ELF = {
  wall: { b: '#dcbf8f', d: '#b39162', l: '#f0dcb2' } as Tone, roof: { b: '#97b567', d: '#6e8d49', l: '#c0d695' } as Tone,
  deep: { b: '#587f4c', d: '#3f6039', l: '#85a86e' } as Tone, skin: { b: '#f4d6b0', d: '#d3a87d', l: '#fdebd0' } as Tone,
  glow: { b: '#ffe58a', d: '#e7b84a', l: '#fff8d0' } as Tone, cloth: { b: '#6a9659', d: '#476d3f', l: '#a0c485' } as Tone,
};
export const DWARF = {
  wall: { b: '#92959a', d: '#6b6f76', l: '#b9bcbe' } as Tone, roof: { b: '#b97446', d: '#87502d', l: '#dca273' } as Tone,
  dark: { b: '#5c6168', d: '#41454c', l: '#848a90' } as Tone, skin: { b: '#e5ab82', d: '#bd7b55', l: '#f6cfae' } as Tone,
  glow: { b: '#ffb23e', d: '#e07a22', l: '#ffe79a' } as Tone, cloth: { b: '#b5642f', d: '#83441f', l: '#dc955a' } as Tone,
};
export const UNDEAD = {
  wall: { b: '#7c919b', d: '#566a75', l: '#a8babf' } as Tone, roof: { b: '#40515b', d: '#2b3941', l: '#647984' } as Tone,
  dark: { b: '#4a5b63', d: '#333f46', l: '#6f828a' } as Tone, skin: { b: '#a9c2a4', d: '#7a9778', l: '#d0e0c6' } as Tone,
  glow: SPECTRE, cloth: { b: '#4b7a72', d: '#335650', l: '#7fb0a2' } as Tone,
};
export const RACE_CLOTH = { human: HUMAN.cloth, elf: ELF.cloth, dwarf: DWARF.cloth, undead: UNDEAD.cloth } as const;
/** Fond des pastilles, portraits et édits. */
export const ICON_BACK: Record<string, Tone> = { human: { b: '#86a9d6', d: '#5f86ba', l: '#b9d0ea' }, elf: { b: '#a6c687', d: '#7da25f', l: '#cfe3b6' }, dwarf: { b: '#dba577', d: '#b67c4d', l: '#f1cda9' }, undead: { b: '#6f9089', d: '#4c6c66', l: '#a3c0b8' }, research: { b: '#e3cb94', d: '#bd9f60', l: '#f4e6c2' } };
