/** Monuments de fin de partie : le lit, le socle ou la chaudière où dort chaque colosse. Repère 200 × 200, sol à y = 186. */
import type { RaceId } from '../../sim/types.ts';
import { BONE, CREAM, DARKWOOD, DWARF, ELF, FIRE, GOLD, HUMAN, IRON, MOSS, SPECTRE, UNDEAD, WOOD, tone, type Tone } from './color.ts';
import type { Pen } from './pen.ts';
import { banner, crown, gear, ground, smoke, tuft } from './props.ts';

const FLAT = { ink: 0, shade: 0, drop: 0 } as const;
const COPPER: Tone = { b: '#c27a42', d: '#8d5127', l: '#e4a973' }, BIRCH: Tone = { b: '#efe7d3', d: '#c4b896', l: '#fdf9ee' };

/** Atelier de la statue : un socle vide entre deux grues, la couronne attend son roi. */
function human(p: Pen): void {
  const W = HUMAN.wall;
  ground(p, tone('#cdbb93'));
  p.poly([10, 186, 18, 164, 182, 164, 190, 186], W, { light: 1 }); p.poly([28, 166, 34, 146, 166, 146, 172, 166], W, { light: 1 });
  for (const s of [-1, 1]) p.at(100, 0, 1, 0, () => { p.tube([74, 170, 66, 22], [9, 8], WOOD, { light: 1 }); p.tube([84, 28, 18, 14], [8, 7], WOOD, { light: 1 }); p.tube([68, 60, 42, 20], [5, 5], DARKWOOD, { drop: 0 }); p.line('M24 16 L24 44', 1.8, DARKWOOD.b, 0); p.rect(62, 160, 24, 14, DARKWOOD); }, s);
  crown(p, 100, 52, 66); for (const x of [76, 124]) p.line(`M${x} 40 L${x} 58`, 1.8, DARKWOOD.b, 0);
  p.poly([50, 148, 56, 92, 144, 92, 150, 148], W, { light: 1.4, shade: 1.3 }); p.poly([44, 96, 48, 82, 152, 82, 156, 96], HUMAN.plaster, { light: 1 }); p.poly([44, 96, 156, 96, 155, 103, 45, 103], GOLD, { drop: 0.4 });
  p.s('M70 82 L82 76 L92 82 Z', W.d, FLAT); p.s('M110 82 L122 75 L132 82 Z', W.d, FLAT); // deux empreintes de pied
  banner(p, 100, 124, 34, 46); tuft(p, 14, 187, 8, MOSS); tuft(p, 186, 187, 8, MOSS);
}
/** Bosquet des anciens : cinq bouleaux en voûte, deux andouillers qui dépassent de la mousse. */
function elf(p: Pen): void {
  ground(p, tone('#a9b583'));
  const D = ELF.deep, R = ELF.roof, H: Tone = { b: '#e3c794', d: '#b79862', l: '#f5e4bd' };
  for (const s of [-1, 1]) p.at(100, 0, 1, 0, () => p.tube([38, 176, 46, 96, 8, 34], [10, 9, 6], BIRCH, { light: 0.8 }), s);
  p.s('M16 58 Q14 22 52 22 Q70 -2 100 6 Q132 -4 150 22 Q188 24 184 60 Q180 80 152 74 Q130 86 100 74 Q70 86 48 74 Q20 80 16 58 Z', D, { light: 1.4 });
  p.s('M40 40 Q46 22 70 26 Q86 12 104 20 Q92 36 74 38 Q60 52 40 40 Z', R, { drop: 0.5 }); p.s('M112 40 Q122 26 144 34 Q158 40 156 54 Q132 58 112 40 Z', R, { drop: 0.5 });
  // Le dormeur : un dos de mousse, deux andouillers
  p.tube([84, 146, 66, 118, 52, 116, 40, 96], [10, 9, 7, 3], H, { light: 1 }); p.tube([64, 118, 68, 100, 60, 88], [7, 6, 2], H); p.tube([116, 146, 134, 118, 148, 116, 160, 96], [10, 9, 7, 3], H, { light: 1 }); p.tube([136, 118, 132, 100, 140, 88], [7, 6, 2], H);
  p.s('M38 176 Q42 140 100 134 Q158 140 162 176 Q100 188 38 176 Z', MOSS, { light: 1.4, shade: 1.3 }); p.s('M58 164 Q70 148 100 146 Q84 162 58 164 Z', MOSS.l, FLAT);
  for (const s of [-1, 1]) p.at(100, 0, 1, 0, () => p.tube([78, 186, 82, 110, 44, 44], [14, 12, 7], BIRCH, { light: 1 }), s); for (const [x, y] of [[24, 150], [20, 118], [177, 140], [172, 104]] as const) p.rect(x - 5, y, 10, 4, BIRCH.d, FLAT);
  banner(p, 100, 58, 24, 48); tuft(p, 60, 188, 11, D); tuft(p, 142, 188, 11, D); for (const [x, y] of [[84, 184], [118, 186]] as const) p.ell(x, y, 5, 4, CREAM, { drop: 0 });
}
/** Grande Forge : une gueule de four, une chaudière sur le toit, un engrenage grand comme une roue de moulin. */
function dwarf(p: Pen): void {
  const G = DWARF.dark, S = DWARF.wall;
  ground(p, tone('#8f8a80'));
  smoke(p, 62, 36, 11, CREAM, -1); smoke(p, 134, 32, 12, CREAM, 1);
  p.poly([50, 74, 52, 42, 76, 42, 78, 74], G, { light: 1 }); p.rect(47, 38, 34, 9, COPPER, { light: 1 }); p.poly([120, 74, 122, 36, 148, 36, 150, 74], G, { light: 1 }); p.rect(117, 32, 36, 9, COPPER, { light: 1 });
  p.s('M34 104 Q30 50 100 46 Q170 50 166 104 Z', COPPER, { light: 1.8, shade: 1.4 }); p.s('M52 60 Q66 48 76 102 L60 102 Q50 82 52 60 Z', COPPER.d, FLAT); p.s('M148 60 Q134 48 124 102 L140 102 Q150 82 148 60 Z', COPPER.d, FLAT); p.ell(100, 72, 12, 12, IRON, { light: 1 }); p.ell(100, 72, 7, 7, FIRE.l, FLAT);
  p.poly([12, 186, 20, 100, 180, 100, 188, 186], S, { light: 1.4, shade: 1.3 }); p.poly([14, 106, 20, 92, 180, 92, 186, 106], G, { light: 1 });
  p.s('M52 186 Q48 116 98 114 Q150 116 146 186 Z', G, { light: 0.8 }); p.s('M62 186 Q60 128 98 126 Q138 128 136 186 Z', FIRE.d, { drop: 0 }); p.s('M72 186 Q72 142 98 140 Q126 142 126 186 Z', FIRE, FLAT); p.s('M84 186 Q84 158 98 156 Q114 158 114 186 Z', FIRE.l, FLAT);
  gear(p, 170, 146, 56, 0.2); banner(p, 32, 124, 22, 44);
}
/** Ossuaire impérial : une crypte de travers dont l'entrée est une cage thoracique. */
function undead(p: Pen): void {
  const W = UNDEAD.wall, R = UNDEAD.roof;
  ground(p, tone('#7b8272'));
  p.poly([34, 186, 42, 62, 154, 54, 168, 186], W, { light: 1.4, shade: 1.3 }); p.poly([28, 68, 60, 34, 148, 28, 170, 58], R, { light: 1.2 }); p.poly([64, 38, 84, 20, 128, 18, 144, 32], R, { light: 1 });
  p.at(106, 30, 1, 0.1, () => { p.poly([-34, 14, -40, -14, -22, -2, -12, -26, 0, -4, 14, -26, 22, -2, 40, -14, 34, 14], BONE, { light: 1.3 }); p.rect(-34, 8, 68, 9, BONE.d, { drop: 0 }); });
  p.s('M56 186 Q50 92 100 86 Q152 90 146 186 Z', '#25332f', { drop: 0.5, shade: 0 }); p.ell(101, 148, 30, 34, SPECTRE.d, FLAT); p.ell(101, 152, 18, 22, SPECTRE, FLAT); p.ell(101, 156, 9, 12, SPECTRE.l, FLAT);
  p.rect(94, 78, 14, 52, BONE, { light: 1 }); for (const [y, w] of [[92, 50], [112, 54], [134, 54], [156, 48]] as const) for (const s of [-1, 1]) p.at(101, y, 1, 0, () => p.s(`M3 -5 Q30 -12 ${w} 8 Q${w + 4} 20 ${w - 6} 26 Q${w - 14} 8 3 8 Z`, BONE, { light: 1 }), s);
  banner(p, 174, 84, 20, 48); for (const [x, y] of [[24, 180], [44, 186], [178, 182]] as const) p.ell(x, y, 10, 7, BONE, { light: 0.8 });
}
export const wonders: Record<RaceId, (p: Pen) => void> = { human, elf, dwarf, undead };
