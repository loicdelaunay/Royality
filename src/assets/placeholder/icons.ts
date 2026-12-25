/** Icônes : pastilles de papier pour les sorts et recherches, petites découpes pour l'interface, emblèmes de royaume. */
import type { RaceId } from '../../sim/types.ts';
import { BLUE, BONE, CREAM, DWARF, ELF, FIRE, GOLD, NIGHT, PAPER, RED, SEAL, SPECTRE, STEEL, UNDEAD, WOOD, tone, type Tone } from './color.ts';
import { crown as foliage } from './elf.ts';
import type { Pen } from './pen.ts';
import { amulet, axe, bomb, bone, book, coin, crossed, crown, cuirass, eye, flame, gear, hammer, heart, helmet, hourglass, leaf, moon, mug, potion, shield, SHIELD_D, skull, star, sun, sword, wisp } from './props.ts';

type Art = (p: Pen) => void;
const FLAT = { ink: 0, shade: 0, drop: 0 } as const;
const WHITE: Tone = { b: '#f4fbf4', d: '#c5dcd0', l: '#ffffff' };
const ghost = (p: Pen, x: number, y: number, s: number, t: Tone = WHITE): void => p.at(x, y, s / 100, 0, () => {
  p.s('M-34 44 Q-40 -46 0 -48 Q40 -46 34 44 L20 30 L8 46 L-6 32 L-20 46 Z', t, { light: 1 }); p.ell(-12, -12, 7, 10, '#26302f', FLAT); p.ell(13, -12, 7, 10, '#26302f', FLAT); p.ell(1, 13, 8, 12, '#26302f', FLAT);
});
const cloud = (p: Pen, x: number, y: number, s: number, t: Tone): void => p.at(x, y, s / 100, 0, () => p.s('M-46 20 Q-58 -4 -34 -10 Q-30 -34 -6 -28 Q12 -44 28 -22 Q52 -20 48 4 Q54 24 30 24 L-34 24 Q-44 24 -46 20 Z', t, { light: 1 }));
const swirl = (p: Pen, c: string, w: number, k = 1): void => p.curve([-40 * k, 18 * k, -18 * k, 30 * k, 20 * k, 24 * k, 36 * k, 0, 20 * k, -22 * k, -4 * k, -18 * k, -8 * k, 0, 6 * k, 6 * k], w, c, 0.7);

/** Motifs centrés en (0, 0), dans environ ±52 unités. */
const SPELL: Record<string, Art> = {
  human_heal: (p) => { sun()(p, 0, 0, 108); heart(RED)(p, 0, 2, 62); p.rect(-5, -14, 10, 32, CREAM, { ink: 0.6, drop: 0, shade: 0.4 }); p.rect(-16, -3, 32, 10, CREAM, { ink: 0.6, drop: 0, shade: 0.4 }); },
  human_eye: (p) => { eye(BLUE)(p, 0, 2, 104); crown(p, 0, -40, 34); },
  human_bless: (p) => { sun()(p, 0, -6, 100); sword(p, 0, 2, 104); leaf(GOLD)(p, -34, 28, 34, -0.7); leaf(GOLD)(p, 34, 28, 34, 0.7); },
  human_lightning: (p) => { cloud(p, 0, -28, 96, tone('#a9bccb')); p.s('M8 -20 L-20 16 L-3 14 L-12 52 L24 4 L6 6 L20 -20 Z', GOLD, { light: 1.2 }); },
  human_recall: (p) => { p.s('M-22 50 L-22 -8 L-28 -8 L-28 -26 L-16 -26 L-16 -18 L-6 -18 L-6 -26 L6 -26 L6 -18 L16 -18 L16 -26 L28 -26 L28 -8 L22 -8 L22 50 Z', tone('#e7dabb'), { light: 1 }); p.s('M-8 50 L-8 28 Q0 18 8 28 L8 50 Z', WOOD, { drop: 0 }); p.curve([-44, 26, -56, -10, -34, -44, 4, -50, 34, -42], 5, GOLD.b, 0.6); p.s('M28 -58 L54 -36 L24 -24 Z', GOLD, { drop: 0 }); },
  human_judgement: (p) => { for (const a of [-0.5, -0.17, 0.17, 0.5]) p.at(0, -52, 1, a, () => p.s('M-5 0 L-13 108 L13 108 L5 0 Z', '#ffe9a2', { ink: 0, shade: 0, drop: 0 })); sun()(p, 0, -28, 68); hammer(p, 0, 24, 66, Math.PI); },
  elf_bloom: (p) => { for (let i = 0; i < 8; i++) p.at(0, 0, 1, (i * Math.PI) / 4, () => p.s('M0 -8 Q-20 -30 0 -50 Q20 -30 0 -8 Z', i % 2 ? '#f6e6b8' : '#f2a65c', { light: 0.8 })); p.ell(0, 0, 15, 15, GOLD, { light: 1.2 }); },
  elf_wind: (p) => { swirl(p, '#f7fdf5', 7); swirl(p, '#6fb39a', 3); leaf(ELF.roof)(p, -26, -26, 34, -0.9); leaf(ELF.roof)(p, 34, 34, 28, 1.6); },
  elf_thorns: (p) => { p.tube([-48, 34, -20, -10, 12, 14, 46, -36], [13, 12, 11, 6], ELF.deep, { light: 0.8 }); p.tube([-40, -34, -10, -26, 20, 30, 44, 34], [8, 11, 11, 7], ELF.deep, { light: 0.8 }); for (const [x, y, a] of [[-34, 8, -0.8], [-12, -8, 0.4], [14, 8, 3], [32, -14, -1.2], [-18, -34, 0.2], [6, 18, 2.4], [30, 24, 0.5], [-38, 34, -2]] as const) p.at(x, y, 1, a, () => p.poly([-5, 2, 0, -18, 5, 2], CREAM, { ink: 0.8, drop: 0 })); },
  elf_mist: (p) => { moon(ELF.glow)(p, 0, -18, 66); cloud(p, -14, 18, 72, WHITE); cloud(p, 20, 32, 66, tone('#cfe3da')); },
  elf_treants: (p) => { p.tube([-14, 52, -18, 20, -34, 4], [16, 11, 5], WOOD); p.tube([14, 52, 18, 20, 36, 6], [16, 11, 5], WOOD); p.s('M-22 50 L-20 -8 L20 -8 L22 50 Q0 40 -22 50 Z', WOOD, { light: 1 }); foliage(p, 0, -24, 44, 28, ELF.roof, 9); p.dot(-7, 12, 4, ELF.glow.b); p.dot(8, 12, 4, ELF.glow.b); p.curve([-9, 28, 0, 32, 10, 27], 1.6); },
  elf_starfall: (p) => { for (const [x, y, s] of [[-20, -10, 44], [24, 8, 52], [-14, 34, 30], [32, -34, 26]] as const) { p.s(`M${x - 4} ${y - s * 0.2} L${x - s * 0.7 - 12} ${y - s * 0.9 - 8} L${x + s * 0.12} ${y - s * 0.3} Z`, '#fdf3b5', { ink: 0.5, shade: 0, drop: 0 }); star(ELF.glow)(p, x, y, s, 0.2); } },
  dwarf_ale: (p) => { mug(p, 0, 2, 104, -0.08); },
  dwarf_repair: (p) => { p.poly([-46, 50, -46, 10, 46, 10, 46, 50], DWARF.wall, { light: 1 }); p.line('M-46 30 L46 30', 1.2, DWARF.wall.d, 0); p.line('M-14 12 L-14 30', 1.2, DWARF.wall.d, 0); p.line('M18 32 L18 50', 1.2, DWARF.wall.d, 0); hammer(p, 4, -14, 84, 0.6); },
  dwarf_stoneskin: (p) => { p.at(0, 0, 1.05, 0, () => { p.s(SHIELD_D, DWARF.wall, { light: 1.4 }); p.poly([0, -39, 4, -14, -10, 4, 6, 20, 0, 48, 26, 20, 38, -10, 37, -43], DWARF.wall.d, FLAT); p.line('M-28 -18 L-12 -10 L-18 8', 1.1, DWARF.wall.d); }); gemish(p); },
  dwarf_barrage: (p) => { for (const [x, y, s] of [[-24, -14, 50], [22, 4, 56], [-10, 34, 34]] as const) { p.s(`M${x - 8} ${y - s * 0.3} L${x - 2} ${y - s} L${x + 10} ${y - s * 0.3} Z`, FIRE, { ink: 0.6, drop: 0 }); bomb(p, x, y, s); } },
  dwarf_golem: (p) => { p.poly([-36, 44, -44, -6, -26, -40, 26, -40, 44, -6, 36, 44], DWARF.wall, { light: 1.4 }); p.poly([-34, -14, 34, -14, 30, -2, -30, -2], DWARF.dark, { drop: 0, shade: 0 }); p.s('M-24 -2 L-6 2 L-6 12 L-22 8 Z', DWARF.glow.b, FLAT); p.s('M24 -2 L6 2 L6 12 L22 8 Z', DWARF.glow.b, FLAT); p.glow(0, 6, 34, DWARF.glow.b, 0.4); p.s('M-28 22 L28 22 L22 50 L10 36 L0 54 L-10 36 L-22 50 Z', DWARF.roof, { light: 1 }); p.rect(-30, -48, 60, 13, DWARF.roof); },
  dwarf_quake: (p) => { p.poly([-52, 10, -20, 2, 2, 12, 26, 0, 52, 8, 48, 46, -48, 46], tone('#a58b66'), { light: 1 }); p.poly([-6, 4, 6, 12, -4, 24, 8, 34, 0, 48, -14, 48, -10, 34, -18, 22, -10, 12], '#2f241c', { ink: 0.8, shade: 0, drop: 0 }); p.glow(-4, 36, 22, DWARF.glow.b, 0.9); for (const [x, y, s] of [[-30, -20, 1], [2, -34, 1.2], [32, -16, 1]] as const) p.at(x, y, s, 0.3, () => p.poly([-9, 8, -11, -5, 4, -10, 12, 2, 6, 10], DWARF.wall, { light: 1 })); },
  undead_raise: (p) => { p.s('M-50 48 Q-36 18 0 16 Q36 18 50 48 Z', tone('#7d6d56'), { light: 1 }); p.tube([0, 40, 0, 4], [16, 14], BONE); for (const [a, l] of [[-0.75, 34], [-0.28, 44], [0.12, 46], [0.5, 40]] as const) p.at(0, -2, 1, a, () => p.tube([0, 0, 2, -l * 0.55, -2, -l], [10, 9, 5], BONE, { drop: 0 })); p.ell(0, -2, 14, 12, BONE); wisp(p, -36, 24, 28, SPECTRE, -1); wisp(p, 36, 24, 28, SPECTRE, 1); },
  undead_drain: (p) => { swirl(p, SPECTRE.d, 7, 1.15); swirl(p, SPECTRE.b, 4, 1.15); heart(RED)(p, 2, -2, 58); p.tube([10, 24, 2, 40, -14, 48], [9, 6, 2], RED, { drop: 0 }); },
  undead_plague: (p) => { cloud(p, 0, 22, 104, SPECTRE); skull(p, 0, -6, 66); p.ell(-34, -26, 7, 7, SPECTRE, { light: 1.2 }); p.ell(36, -30, 9, 9, SPECTRE, { light: 1.2 }); p.ell(24, -46, 5, 5, SPECTRE, { light: 1.2 }); },
  undead_terror: (p) => ghost(p, 0, 0, 108),
  undead_curse: (p) => { p.ell(0, 0, 44, 44, UNDEAD.dark, { light: 1 }); p.s('M0 -36 L22 32 L-34 -10 L34 -10 L-22 32 Z', SPECTRE.b, { ink: 0.8, shade: 0, drop: 0 }); p.s('M0 -20 L11 17 L-18 -4 L18 -4 L-11 17 Z', UNDEAD.dark.b, FLAT); eye(SPECTRE)(p, 0, 0, 46); },
  undead_horde: (p) => { skull(p, -26, -14, 50, -0.12); skull(p, 28, -14, 50, 0.12); skull(p, 0, 16, 66); },
};
function gemish(p: Pen): void { p.at(0, -2, 0.44, 0, () => p.s('M-34 -20 L-16 -44 L16 -44 L34 -20 L0 46 Z', DWARF.glow, { light: 1 })); }

const pips = (p: Pen, n: number): void => { for (let i = 0; i < n; i++) star(GOLD)(p, (i - (n - 1) / 2) * 27, 44, 27); };
const RESEARCH: Record<string, Art> = {
  potions: (p) => { potion(tone('#5fae6c'))(p, 24, 6, 74); potion(RED)(p, -18, 2, 92); },
  trinkets: (p) => amulet(p, 0, 0, 108),
};
for (const n of [1, 2, 3]) {
  RESEARCH[`weapon${n}`] = (p) => { if (n === 1) sword(p, 0, -14, 88, 0.6); else crossed(sword, n === 3 ? axe : sword)(p, 0, -14, 88); if (n === 3) flame()(p, 0, -34, 34); pips(p, n); };
  RESEARCH[`armor${n}`] = (p) => { if (n === 3) sun()(p, 0, -14, 104); cuirass(p, 0, -14, n === 1 ? 72 : 78); if (n >= 2) for (const s of [-1, 1]) p.ell(s * 30, -40, 13, 10, n === 3 ? GOLD : STEEL, { light: 1.2 }); pips(p, n); };
}

const UI: Record<string, Art> = {
  gold: (p) => { coin(p, 14, 12, 84); coin(p, -12, -10, 92); },
  attack: (p) => crossed(sword, sword)(p, 0, 4, 112),
  explore: (p) => { p.ell(0, 4, 44, 44, GOLD, { light: 1.2 }); p.ell(0, 4, 34, 34, CREAM, { drop: 0 }); for (let i = 0; i < 4; i++) p.at(0, 4, 1, (i * Math.PI) / 2, () => p.line('M0 -31 L0 -24', 1.8)); p.at(0, 4, 1, 0.6, () => { p.s('M0 -28 L8 0 L-8 0 Z', RED, { drop: 0 }); p.s('M0 28 L8 0 L-8 0 Z', NIGHT, { drop: 0 }); }); p.ell(0, 4, 4, 4, GOLD, { drop: 0 }); p.ell(0, -44, 8, 7, GOLD, { drop: 0 }); },
  defend: (p) => { shield(BLUE)(p, 0, 0, 106); star(GOLD)(p, 0, -4, 50); },
  build: (p) => { hammer(p, -6, 0, 104, -0.6); p.at(14, 14, 1, 0.75, () => { p.tube([0, 38, 0, -4], [9, 9], WOOD); p.s('M-3 -2 L-16 -34 Q0 -48 16 -34 L4 -2 Z', STEEL, { light: 1.2 }); }); },
  spells: (p) => { book(NIGHT)(p, 0, 16, 98); star(GOLD)(p, 0, -22, 50); star(CREAM)(p, -32, -28, 20); star(CREAM)(p, 34, -34, 24); },
  heroes: (p) => { p.s('M0 -32 Q-34 -62 -48 -30 Q-52 -8 -38 4 Q-32 -24 0 -22 Z', RED, { light: 1 }); helmet(p, 6, 6, 92); },
  gift: (p) => { p.rect(-38, -8, 76, 54, SEAL, { light: 1 }); p.rect(-44, -22, 88, 18, SEAL, { light: 1 }); p.rect(-8, -22, 16, 68, GOLD, { drop: 0 }); p.s('M0 -22 Q-34 -26 -34 -42 Q-22 -54 0 -22 Q22 -54 34 -42 Q34 -26 0 -22 Z', GOLD, { light: 1 }); },
  settings: (p) => gear(p, 0, 0, 102),
  star: (p) => star(GOLD)(p, 0, 2, 112),
  potion: (p) => potion(RED)(p, 0, 0, 108),
  weapon: (p) => sword(p, 0, 0, 122, 0.7),
  armor: (p) => cuirass(p, 0, 0, 108),
  trinket: (p) => amulet(p, 0, 0, 108),
  skull: (p) => skull(p, 0, 2, 108),
  clock: (p) => hourglass(p, 0, 0, 108),
};
export const ICON_BACK: Record<string, Tone> = { human: { b: '#86a9d6', d: '#5f86ba', l: '#b9d0ea' }, elf: { b: '#a6c687', d: '#7da25f', l: '#cfe3b6' }, dwarf: { b: '#dba577', d: '#b67c4d', l: '#f1cda9' }, undead: { b: '#6f9089', d: '#4c6c66', l: '#a3c0b8' }, research: { b: '#e3cb94', d: '#bd9f60', l: '#f4e6c2' } };

/** Pastille : disque de papier, fond de couleur à rayons, motif. Repère 200 × 200. */
function pastille(p: Pen, back: Tone, art: Art): void {
  p.ell(100, 100, 94, 94, PAPER, { shade: 0.6, light: 0.6 }); p.ell(100, 100, 82, 82, back, { drop: 0, ink: 0.8, shade: 0.8 });
  for (let i = 0; i < 12; i++) p.at(100, 100, 1, i * 0.5236 + 0.12, () => p.s('M-3 -30 L-9 -76 L9 -76 L3 -30 Z', back.l, { ink: 0, shade: 0, drop: 0 }));
  p.at(100, 100, 1.3, 0, () => art(p));
}
export function iconArt(name: string): Art | null {
  if (name.startsWith('spell_')) { const id = name.slice(6), a = SPELL[id]; return a ? (p) => pastille(p, ICON_BACK[id.split('_')[0]!]!, a) : null; }
  if (name.startsWith('research_')) { const a = RESEARCH[name.slice(9)]; return a ? (p) => pastille(p, ICON_BACK.research!, a) : null; }
  const a = UI[name];
  return a ? (p) => p.at(100, 100, 1.54, 0, () => a(p)) : null;
}
/** Blason de race sur écu aux couleurs du royaume. */
export function emblem(p: Pen, race: RaceId): void {
  p.at(100, 100, 1.86, 0, () => {
    p.s(SHIELD_D, { human: GOLD, elf: ELF.wall, dwarf: DWARF.roof, undead: BONE }[race], { light: 1 }); p.at(0, 0, 0.84, 0, () => { p.s(SHIELD_D, p.cloth, { light: 1, shade: 1.2 }); });
  });
  if (race === 'human') { sun()(p, 100, 92, 108); crown(p, 100, 92, 44); }
  else if (race === 'elf') { p.tube([100, 156, 99, 110], [13, 9], ELF.wall, { drop: 0.5 }); foliage(p, 100, 78, 42, 34, ELF.roof, 9); star(ELF.glow)(p, 100, 76, 34); leaf(ELF.roof)(p, 74, 134, 28, -1); leaf(ELF.roof)(p, 126, 134, 28, 1); }
  else if (race === 'dwarf') { crossed(axe, hammer)(p, 100, 92, 110); }
  else { bone(p, 100, 100, 120, 0.8); bone(p, 100, 100, 120, -0.8); skull(p, 100, 88, 88); p.dot(85, 86, 6, SPECTRE.b); p.dot(115, 86, 6, SPECTRE.b); }
}
