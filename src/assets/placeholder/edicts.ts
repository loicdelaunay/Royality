/**
 * Édits de l'arbre de recherche : pastille à la couleur de la race, cerclée d'or (richesse), de rouge sceau (guerre) ou de bleu
 * (savoir). Le sommet d'une branche porte une couronne. Motifs centrés en (0, 0), dans environ ±52 unités.
 */
import { BLUE, BONE, CREAM, DARKWOOD, DWARF, ELF, GOLD, ICON_BACK, IRON, NIGHT, PAPER, RED, SEAL, SPECTRE, STEEL, UNDEAD, WOOD, tone, type Tone } from './color.ts';
import { crown as foliage } from './elf.ts';
import type { Pen } from './pen.ts';
import { arrow, axe, barrel, bell, bomb, bone, book, bow, coin, coins, crate, crossbow, crossed, crown, cuirass, eye, gear, gem, hammer, heart, helmet, hourglass, lantern, leaf, lute, moon, mug, pickaxe, potion, rune, scales, shield, SHIELD_D, skull, staff, star, sun, sword, target, tombstone, wisp } from './props.ts';

type Art = (p: Pen) => void;
const FLAT = { ink: 0, shade: 0, drop: 0 } as const;
const BRANCH: Record<string, Tone> = { wealth: GOLD, war: SEAL, lore: { b: '#3f6b96', d: '#2c4d70', l: '#7fa6cc' } };

const house = (p: Pen, x: number, y: number, s: number, wall: Tone, roof: Tone): void => p.at(x, y, s / 100, 0, () => { p.rect(-30, -4, 60, 48, wall, { light: 0.8 }); p.poly([-42, 2, 0, -44, 42, 2], roof, { light: 1 }); p.s('M-10 44 L-10 20 Q0 10 10 20 L10 44 Z', DARKWOOD, { drop: 0 }); });
const tree = (p: Pen, x: number, y: number, s: number, t: Tone): void => p.at(x, y, s / 100, 0, () => { p.tube([0, 50, 1, 6], [16, 11], WOOD); foliage(p, 0, -14, 38, 32, t, 8); });
const cart = (p: Pen): void => { p.s('M-42 -10 L34 -10 L28 22 L-36 22 Z', WOOD, { light: 1 }); p.s('M-40 -10 Q-34 -44 -4 -44 Q28 -44 32 -10 Z', CREAM, { light: 0.8 }); p.tube([34, 10, 54, 4], [6, 5], WOOD); for (const x of [-22, 18]) { p.ell(x, 28, 15, 15, DARKWOOD, { light: 0.8 }); p.ell(x, 28, 6, 6, GOLD, { drop: 0 }); } };
const plus = (p: Pen, x: number, y: number, s: number, t: Tone): void => p.at(x, y, s / 100, 0, () => p.poly([-14, -44, 14, -44, 14, -14, 44, -14, 44, 14, 14, 14, 14, 44, -14, 44, -14, 14, -44, 14, -44, -14, -14, -14], t, { light: 1 }));
const boot = (p: Pen, x: number, y: number, s: number, t: Tone, wing: Tone): void => p.at(x, y, s / 100, 0, () => { p.s('M-20 -44 L14 -44 L12 8 Q36 12 42 30 L42 42 L-22 42 L-20 8 Z', t, { light: 1 }); p.rect(-24, -50, 42, 15, GOLD, { light: 0.8 }); p.s('M-12 14 Q-54 10 -54 -26 Q-40 -12 -30 -12 Q-40 -26 -34 -40 Q-18 -20 -8 -10 Z', wing, { light: 1 }); });
const pennant = (p: Pen, t: Tone): void => { p.tube([-26, 52, -26, -48], [7, 6], WOOD); p.s('M-26 -44 Q4 -56 44 -40 L30 -20 L44 0 Q8 -12 -26 2 Z', t, { light: 1 }); p.ell(-26, -50, 7, 7, GOLD); };
const bat = (p: Pen, y: number, s: number, t: Tone): void => p.at(0, y, s / 100, 0, () => { p.s('M0 -10 Q-10 -26 -14 -16 Q-34 -34 -54 -20 Q-42 -12 -44 6 Q-30 0 -24 12 Q-12 6 0 20 Q12 6 24 12 Q30 0 44 6 Q42 -12 54 -20 Q34 -34 14 -16 Q10 -26 0 -10 Z', t, { light: 1 }); p.dot(-5, -4, 2.6, SPECTRE.b); p.dot(5, -4, 2.6, SPECTRE.b); });
const ghost = (p: Pen, x: number, y: number, s: number): void => p.at(x, y, s / 100, 0, () => { p.s('M-34 44 Q-40 -46 0 -48 Q40 -46 34 44 L20 30 L8 46 L-6 32 L-20 46 Z', SPECTRE, { light: 1 }); p.ell(-12, -12, 7, 10, '#26302f', FLAT); p.ell(13, -12, 7, 10, '#26302f', FLAT); p.ell(1, 13, 8, 12, '#26302f', FLAT); });
const hand = (p: Pen, x: number, y: number, s: number): void => p.at(x, y, s / 100, 0, () => { p.tube([0, 50, 0, 8], [17, 14], BONE); for (const [a, l] of [[-0.75, 34], [-0.28, 46], [0.14, 47], [0.55, 40]] as const) p.at(0, 4, 1, a, () => p.tube([0, 0, 2, -l * 0.55, -2, -l], [10, 9, 5], BONE, { drop: 0 })); p.ell(0, 2, 14, 13, BONE); });
const stone = (p: Pen, t: Tone): void => { p.at(0, 2, 1.06, 0, () => p.s(SHIELD_D, t, { light: 1.2 })); p.poly([0, -38, 4, -14, -10, 4, 6, 20, 0, 48, 26, 20, 38, -10, 37, -43], t.d, FLAT); };

const ART: Record<string, Art> = {
  // ── Humains ──
  human_wealth1: (p) => { coin(p, 0, 8, 88); crown(p, 0, -34, 52); },
  human_wealth2a: (p) => { house(p, -14, 0, 92, { b: '#f3e7c9', d: '#d6c399', l: '#fdf8e8' }, BLUE); coin(p, 30, 28, 46); },
  human_wealth2b: cart,
  human_wealth3: (p) => { sun()(p, 0, -8, 108); coins(p, 0, 22, 96); },
  human_war1: (p) => { sword(p, -10, 2, 104, 0.35); star(GOLD)(p, 26, 24, 46); },
  human_war2a: (p) => { shield(BLUE)(p, 0, 10, 92); helmet(p, 2, -14, 60); },
  human_war2b: (p) => { bow(p, 0, 0, 104, 0.5); arrow(p, 2, 0, 104, 0.5 + Math.PI / 2); },
  human_war3: (p) => { pennant(p, RED); sword(p, 24, 24, 62, 0.5); },
  human_lore1: (p) => { book(NIGHT)(p, 0, 12, 100); coin(p, 0, -26, 40); },
  human_lore2a: (p) => { heart(RED)(p, 0, 4, 98); plus(p, 0, -2, 44, CREAM); },
  human_lore2b: (p) => { staff(BLUE)(p, -12, 4, 104, 0.2); star(GOLD)(p, 26, -20, 44); star(CREAM)(p, 30, 22, 26); },
  human_lore3: (p) => { sun()(p, 0, 0, 112); bell(p, 0, 4, 66); },
  // ── Elfes ──
  elf_wealth1: (p) => { tree(p, 0, 0, 108, ELF.roof); },
  elf_wealth2a: (p) => { tree(p, -18, 0, 88, ELF.deep); hammer(p, 24, 12, 62, 0.4); },
  elf_wealth2b: (p) => { scales(p, 0, 0, 104); leaf(ELF.roof)(p, 0, -30, 36); },
  elf_wealth3: (p) => { sun({ b: '#f2dc82', d: '#d2b14e', l: '#fdf6c8' })(p, 0, -10, 112); tree(p, 0, 6, 96, ELF.roof); },
  elf_war1: (p) => boot(p, 6, 2, 100, ELF.cloth, CREAM),
  elf_war2a: (p) => { for (const s of [-1, 1]) p.at(0, 2, 1, s * 0.6, () => { p.s('M-6 20 Q-14 -20 8 -54 Q16 -18 7 20 Z', STEEL, { light: 1 }); p.rect(-13, 18, 26, 7, GOLD, { drop: 0 }); p.rect(-4, 25, 8, 20, ELF.deep, { drop: 0 }); }); },
  elf_war2b: (p) => { bow(p, -4, 0, 104, -0.5); for (const a of [-0.9, -0.5, -0.1]) p.at(0, 0, 1, a + Math.PI / 2, () => arrow(p, 0, -6, 84)); },
  elf_war3: (p) => { for (let i = 0; i < 8; i++) p.at(0, 0, 1, (i * Math.PI) / 4, () => leaf(i % 2 ? ELF.deep : ELF.roof)(p, 20, -30, 42, 1)); p.ell(0, 0, 11, 11, GOLD, { light: 1.2 }); },
  elf_lore1: (p) => { potion(tone('#6fae52'))(p, 0, 2, 104); leaf(CREAM)(p, 0, 16, 32); },
  elf_lore2a: (p) => { staff(ELF.glow)(p, 0, 2, 108); leaf(ELF.roof)(p, -28, 8, 46, -0.8); leaf(ELF.roof)(p, 28, 8, 46, 0.8); },
  elf_lore2b: (p) => { lute(p, 0, 2, 108, 0.4); },
  elf_lore3: (p) => { moon(ELF.glow)(p, -8, -4, 104); star(ELF.glow)(p, 24, -18, 36); star(CREAM)(p, 20, 18, 24); },
  // ── Nains ──
  dwarf_wealth1: (p) => { pickaxe(p, -4, -4, 104, 0.4); gem(DWARF.glow)(p, 24, 30, 42); },
  dwarf_wealth2a: (p) => { crate(p, 0, 14, 76); hammer(p, 6, -20, 70, 1.1); },
  dwarf_wealth2b: (p) => { barrel(p, -20, 6, 78); mug(p, 24, 12, 66); },
  dwarf_wealth3: (p) => { gear(p, 0, 0, 112); coin(p, 0, 0, 62); },
  dwarf_war1: (p) => { cuirass(p, 0, 2, 108); },
  dwarf_war2a: (p) => { hammer(p, -6, -4, 104, 0.5); for (const [x, y, s] of [[30, 30, 1], [10, 42, 0.8], [40, 10, 0.7]] as const) p.at(x, y, s, 0.4, () => p.poly([-11, 8, -9, -8, 6, -10, 12, 6], DWARF.wall, { light: 1 })); },
  dwarf_war2b: (p) => { crossbow(p, -10, 0, 96, -0.4); bomb(p, 24, 22, 60); },
  dwarf_war3: (p) => { target(p, 24, -20, 56); p.s('M-46 40 L-40 16 L16 -16 L28 6 L-14 40 Z', IRON, { light: 1.2 }); p.ell(-24, 34, 17, 17, DWARF.roof, { light: 1 }); p.ell(-24, 34, 6, 6, GOLD, { drop: 0 }); },
  dwarf_lore1: (p) => { stone(p, DWARF.wall); for (const [a, b] of [[-26, -18], [8, -18], [-14, 6], [14, 6]] as const) p.rect(a, b, 24, 16, DWARF.wall.l, { drop: 0.6 }); },
  dwarf_lore2a: (p) => { p.poly([0, -52, 44, 0, 0, 52, -44, 0], DWARF.dark, { light: 1.2 }); rune(DWARF.glow, 1)(p, 0, 0, 76); },
  dwarf_lore2b: (p) => { p.poly([-36, 44, -44, -6, -26, -40, 26, -40, 44, -6, 36, 44], DWARF.wall, { light: 1.4 }); p.poly([-34, -14, 34, -14, 30, 0, -30, 0], DWARF.dark, { drop: 0, shade: 0 }); p.ell(-14, -7, 7, 5, DWARF.glow.b, FLAT); p.ell(14, -7, 7, 5, DWARF.glow.b, FLAT); hourglass(p, 0, 28, 36); },
  dwarf_lore3: (p) => { heart({ b: '#8f9299', d: '#676b73', l: '#b7babd' })(p, 0, 4, 108); p.poly([-4, -14, 10, 0, -4, 12, 6, 28, -4, 40, -12, 14, -4, 2], DWARF.glow.b, FLAT); },
  // ── Morts-vivants ──
  undead_wealth1: (p) => { wisp(p, -16, 38, 58, SPECTRE, 1); coin(p, 26, 28, 46); },
  undead_wealth2a: (p) => { house(p, -16, 0, 86, UNDEAD.wall, UNDEAD.roof); tombstone({ b: '#b5bbab', d: '#8d9488', l: '#dfe3d6' })(p, 28, 22, 54); },
  undead_wealth2b: (p) => { lantern(SPECTRE)(p, -8, 0, 104); coin(p, 28, 28, 44); },
  undead_wealth3: (p) => { coins(p, 0, 22, 84); skull(p, 0, -16, 66); },
  undead_war1: (p) => { bone(p, 0, 0, 116, 0.8); bone(p, 0, 0, 116, -0.8); },
  undead_war2a: (p) => { for (let i = -1; i <= 1; i++) p.s(`M${i * 26 - 8} -46 Q${i * 26 + 16} -4 ${i * 26 - 10} 48 Q${i * 26 - 2} 0 ${i * 26 - 8} -46 Z`, RED, { light: 1 }); p.ell(-34, -40, 6, 6, BONE); p.ell(-8, -48, 6, 6, BONE); p.ell(18, -46, 6, 6, BONE); },
  undead_war2b: (p) => { crossed(axe, axe)(p, 0, -4, 112); skull(p, 0, 16, 56); },
  undead_war3: (p) => { bat(p, -6, 104, UNDEAD.dark); heart(RED)(p, 0, 30, 40); },
  undead_lore1: (p) => { p.s('M-50 48 Q-36 20 0 18 Q36 20 50 48 Z', tone('#7d6d56'), { light: 1 }); hand(p, 0, -6, 96); },
  undead_lore2a: (p) => ghost(p, 0, 0, 108),
  undead_lore2b: (p) => { p.s('M-54 50 Q-36 26 0 24 Q36 26 54 50 Z', tone('#7d6d56'), { light: 1 }); hand(p, -30, 8, 62); hand(p, 30, 8, 62); hand(p, 0, -8, 74); },
  undead_lore3: (p) => { p.at(0, 0, 1, 0, () => { for (let i = 0; i < 8; i++) p.at(0, 0, 1, (i * Math.PI) / 4, () => p.poly([-7, -30, 0, -54, 7, -30], SPECTRE, { drop: 0.5 })); }); p.ell(0, 0, 36, 36, UNDEAD.dark, { light: 1 }); eye(SPECTRE)(p, 0, 0, 62); },
};
const SMALLER: Record<string, number> = { human_wealth3: 0.92, elf_wealth3: 0.92, dwarf_wealth3: 0.9 };

/** `name` = identifiant de l'édit, ex. 'human_war2a'. */
export function edictArt(name: string): Art | null {
  const art = ART[name], m = /^([a-z]+)_([a-z]+)(\d)/.exec(name);
  if (!art || !m) return null;
  const back = ICON_BACK[m[1]!]!, ring = BRANCH[m[2]!] ?? GOLD, top = m[3] === '3';
  return (p) => {
    p.ell(100, 100, 94, 94, PAPER, { shade: 0.6, light: 0.6 }); p.ell(100, 100, 85, 85, ring, { drop: 0, ink: 0.8, shade: 0.8 }); p.ell(100, 100, 75, 75, PAPER, { drop: 0.6, ink: 0.8, shade: 0 }); p.ell(100, 100, 72, 72, back, FLAT);
    p.at(100, top ? 108 : 100, 1.14 * (SMALLER[name] ?? 1), 0, () => art(p));
    if (top) crown(p, 100, 33, 58);
  };
}
