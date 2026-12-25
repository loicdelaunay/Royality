/** Lieux d'objectif : autel, coffre maudit, encrier. Aucune zone magenta. Repère 200 × 200, sol à y = 186. */
import { CREAM, DARKWOOD, GOLD, IRON, MOSS, SEAL, SPECTRE, tone, type Tone } from './color.ts';
import { INKY } from './ink.ts';
import { quill } from './items.ts';
import type { Pen } from './pen.ts';
import { ground, rune, skull, star, tuft } from './props.ts';

const FLAT = { ink: 0, shade: 0, drop: 0 } as const;
const STONE: Tone = { b: '#aaa396', d: '#7a7468', l: '#cfc9bb' }, DARK: Tone = { b: '#8b8578', d: '#625d53', l: '#aea89a' };

export const sites: Record<string, (p: Pen) => void> = {
  /** Trois marches, une table de pierre, deux colonnes brisées ; le prix flotte au-dessus (dessiné par le rendu). */
  altar: (p) => {
    ground(p, tone('#a08258'));
    p.poly([24, 106, 27, 62, 40, 56, 47, 66, 50, 106], DARK, { light: 1 }); p.poly([150, 106, 152, 46, 164, 52, 176, 42, 178, 106], DARK, { light: 1 }); p.rect(20, 104, 36, 12, STONE); p.rect(146, 104, 38, 12, STONE);
    p.poly([12, 186, 18, 162, 182, 162, 188, 186], DARK, { light: 1 }); p.poly([28, 164, 34, 142, 166, 142, 172, 164], STONE, { light: 1 });
    p.poly([58, 144, 64, 108, 136, 108, 142, 144], STONE, { light: 1.2 }); p.poly([44, 110, 50, 90, 150, 90, 156, 110], STONE, { light: 1.4 });
    p.s('M84 92 L118 92 L116 134 L108 128 L100 138 L92 128 L85 134 Z', SEAL, { light: 1 }); star(GOLD)(p, 100.5, 110, 22); rune(GOLD, 0)(p, 50, 153, 16); rune(GOLD, 1)(p, 150, 153, 16);
    tuft(p, 30, 187, 14, MOSS); tuft(p, 176, 187, 12, MOSS);
  },
  /** Coffre à crocs, ceinturé de chaînes. Le rendu soulève sa moitié haute quand on le force. */
  chest: (p) => {
    ground(p, tone('#a08258')); const W = tone('#7d5233'), R: Tone = { b: '#5f6b74', d: '#414b53', l: '#8d99a1' };
    p.poly([20, 184, 24, 112, 176, 112, 180, 184], W, { light: 1.2 }); for (const x of [66, 134]) p.line(`M${x} 122 L${x} 180`, 1.3, W.d, 0);
    p.poly([18, 114, 20, 80, 38, 54, 72, 42, 128, 42, 162, 54, 180, 80, 182, 114], tone('#8f6040'), { light: 1.4 });
    for (const x of [34, 150]) { p.poly([x, 112, x + 1, 56, x + 15, 48, x + 16, 112], R, { drop: 0.7 }); p.rect(x, 112, 16, 72, R, { drop: 0.7 }); }
    p.rect(17, 104, 166, 14, R, { light: 0.8 });
    for (let i = 0; i < 5; i++) p.poly([60 + i * 17, 117, 73 + i * 17, 117, 66 + i * 17, 132], CREAM, { drop: 0.4 });
    p.ell(82, 82, 12, 9, '#1f1712', FLAT, 0.25); p.ell(118, 82, 12, 9, '#1f1712', FLAT, -0.25); p.dot(84, 83, 4.4, SPECTRE.b); p.dot(116, 83, 4.4, SPECTRE.b);
    p.s('M86 138 L114 138 L112 170 L100 176 L88 170 Z', GOLD, { light: 1 }); p.ell(100, 150, 5, 5, DARKWOOD.d, FLAT); p.poly([97, 150, 103, 150, 105, 164, 95, 164], DARKWOOD.d, FLAT);
  },
  /** Encrier renversé grand comme une maison ; une plume y trempe. */
  inkwell: (p) => {
    p.s('M4 186 Q14 168 60 170 Q150 160 194 180 Q196 192 140 192 Q40 196 4 186 Z', INKY, { light: 0.6, drop: 0 }); quill(p, 140, 58, 118, 0.42, CREAM);
    const G: Tone = { b: '#6f8791', d: '#4b6069', l: '#a5bac1' };
    p.s('M34 176 Q18 120 50 96 L144 96 Q178 120 162 176 Q98 190 34 176 Z', G, { light: 1.4 }); p.s('M38 172 Q28 140 42 126 Q74 138 102 128 Q134 118 156 130 Q168 148 158 172 Q98 184 38 172 Z', INKY, { drop: 0.5 });
    p.poly([56, 98, 60, 74, 134, 74, 138, 98], G, { light: 1 }); p.ell(97, 74, 46, 13, IRON, { light: 1 }); p.ell(97, 73, 36, 8.5, INKY.d, FLAT);
    p.s('M58 76 Q60 100 52 118 Q50 132 60 134 Q70 132 68 116 Q66 104 74 82 Z', INKY, { light: 1 }); p.s('M112 82 Q112 96 108 106 Q108 114 114 114 Q121 112 120 104 Q118 94 126 80 Z', INKY, { light: 1 });
    p.poly([82, 142, 118, 138, 122, 160, 84, 164], CREAM, { light: 0.6 }); skull(p, 102, 151, 20); p.s('M42 124 Q38 108 52 100 L58 102 Q48 112 50 126 Z', '#d6e3e6', FLAT);
  },
};
