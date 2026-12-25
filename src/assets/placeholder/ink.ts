/** Encre de la campagne (tache, plume, scribe, Grand Pâté) et notaire à escorter. Repère 200 × 200, sol à y = 188, regard à droite. */
import { CREAM, DARKWOOD, GOLD, HUMAN, NIGHT, SEAL, tone, type Tone } from './color.ts';
import { quill } from './items.ts';
import type { Pen } from './pen.ts';
import { arm, cape, hand, head, leaning, legs, robe, sparks, torso } from './puppet.ts';

const FLAT = { ink: 0, shade: 0, drop: 0 } as const;
/** L'encre : bleu nuit presque noir, reflets froids. Jamais de noir pur, sinon les couches se confondent. */
export const INKY: Tone = { b: '#2f3644', d: '#1f242f', l: '#66728a' };
const GLOSS = '#8fa0b8', DROP: Tone = { b: '#3d4658', d: '#29303d', l: '#7785a0' };
const PALE: Tone = { b: '#dfe0d6', d: '#adb0a6', l: '#f8f8f0' };

const eyes = (p: Pen, x: number, y: number, r: number, gap: number, angry: boolean): void => {
  for (const d of [-gap, gap]) { p.ell(x + d, y, r, r * 1.2, '#fbf7ea', { drop: 0, shade: 0.4 }); p.dot(x + d + r * 0.32, y + r * 0.1, r * 0.46); }
  if (angry) { p.poly([x - gap - r * 1.3, y - r * 1.9, x - gap + r * 1.2, y - r * 0.8, x - gap + r * 1.1, y - r * 0.2, x - gap - r * 1.4, y - r * 1.2], INKY, { drop: 0, shade: 0 }); p.poly([x + gap + r * 1.3, y - r * 1.9, x + gap - r * 1.2, y - r * 0.8, x + gap - r * 1.1, y - r * 0.2, x + gap + r * 1.4, y - r * 1.2], INKY, { drop: 0, shade: 0 }); }
};
const puddle = (p: Pen, x: number, w: number): void => p.s(`M${x - w} 187 Q${x - w * 0.8} 178 ${x - w * 0.3} 180 Q${x} 176 ${x + w * 0.4} 180 Q${x + w * 0.9} 178 ${x + w} 187 Q${x} 194 ${x - w} 187 Z`, DROP, { drop: 0, shade: 0 });

export function blot(p: Pen, atk: boolean): void {
  puddle(p, 100, 88);
  p.s(atk ? 'M20 182 Q22 130 60 118 Q64 86 96 78 Q112 34 124 66 Q160 60 172 98 Q196 106 178 132 Q188 170 168 186 Q90 194 20 182 Z' : 'M22 184 Q14 142 48 124 Q50 96 74 94 Q82 52 96 84 Q116 60 128 88 Q160 92 158 124 Q186 142 178 184 Q100 194 22 184 Z', INKY, { light: 1.4 });
  p.ell(atk ? 82 : 66, atk ? 112 : 118, 11, 7, GLOSS, FLAT, -0.6);
  eyes(p, atk ? 134 : 112, atk ? 106 : 126, 10, 15, atk);
  p.s(atk ? 'M112 132 Q136 140 162 128 Q160 158 136 158 Q116 156 112 132 Z' : 'M96 150 Q114 158 134 149 Q130 166 114 166 Q100 164 96 150 Z', '#c9473a', { drop: 0, shade: 0.6 });
  for (const [x, y, r] of atk ? [[30, 104, 8], [186, 70, 7], [48, 78, 5]] as const : [[34, 98, 6], [168, 92, 7]] as const) p.ell(x, y, r, r * 1.2, INKY, { light: 1 });
}
/** Plume volante : une plume de scribe qui pique, la pointe encore mouillée. */
export function quillBird(p: Pen, atk: boolean): void {
  p.ell(100, 184, 40, 7, DROP, { drop: 0, shade: 0 });
  p.at(100, 104, 1, atk ? 0.9 : 0.42, () => {
    p.s('M0 62 Q-46 24 -34 -30 Q-24 -74 18 -92 Q44 -48 36 0 Q28 40 0 62 Z', CREAM, { light: 1.2 }); p.s('M0 62 Q-46 24 -34 -30 Q-28 -56 -8 -76 Q-14 -10 0 62 Z', tone('#d8c9a4'), { drop: 0, shade: 0 });
    for (const [x, y] of [[-38, -14], [-34, 14], [38, -18], [34, 12]] as const) p.poly(x < 0 ? [x - 4, y - 8, x + 18, y + 2, x - 2, y + 10] : [x + 4, y - 8, x - 16, y + 2, x + 2, y + 10], INKY, { drop: 0, shade: 0 });
    p.tube([12, -70, 2, 0, -2, 78], [3, 6, 5], tone('#b79a62')); p.poly([-8, 64, 5, 64, -3, 94], INKY, { light: 1 });
  });
  eyes(p, atk ? 118 : 112, atk ? 82 : 88, 9, 13, true);
  if (atk) sparks(p, 182, 150, 6, 18, 7, INKY.b, 2);
  else p.s('M66 176 Q74 188 66 194 Q56 190 66 176 Z', INKY, { drop: 0 });
}
/** Scribe d'encre : robe qui goutte, visage de papier, plume brandie comme une lance. */
export function scribe(p: Pen, atk: boolean): void {
  puddle(p, 98, 66);
  cape(p, atk, DROP, { torn: true, len: 84 }); robe(p, atk, INKY, { w: 48, hem: 88 });
  leaning(p, atk, () => {
    p.s('M78 104 L122 104 L112 150 L100 158 L88 150 Z', PALE, { drop: 0.7 }); for (const y of [114, 124, 134]) p.line(`M88 ${y} L112 ${y}`, 1.1, '#8f938c');
    p.at(102, 74, 1.12, 0, () => {
      p.s('M-26 10 Q-34 -34 4 -38 Q36 -34 30 8 Q26 34 4 34 Q-20 32 -26 10 Z', INKY, { light: 1 }); p.s('M-12 -4 Q-10 -22 10 -22 Q28 -20 27 0 Q26 22 10 24 Q-10 22 -12 -4 Z', PALE, { drop: 0.6 });
      p.ell(4, -2, 3.8, 5.4, '#2b2118', FLAT); p.ell(18, -2, 3.6, 5.2, '#2b2118', FLAT); p.s('M3 4 Q6 12 3 18 Q-1 12 3 4 Z', INKY, FLAT); p.curve([5, 15, 11, 12, 18, 15], 1.4);
    });
    p.s('M78 46 Q100 20 130 44 L126 56 Q102 42 80 58 Z', INKY, { light: 0.8 });
    if (atk) { quill(p, 150, 74, 96, 1.15, CREAM); arm(p, [84, 112, 100, 122, 132, 92], INKY, 15); hand(p, 136, 88, PALE); arm(p, [116, 108, 134, 118, 148, 126], INKY, 13); hand(p, 151, 128, PALE); sparks(p, 178, 112, 5, 16, 6, INKY.b, 2); }
    else { quill(p, 60, 98, 104, -0.25, CREAM); arm(p, [84, 112, 68, 130, 62, 126], INKY, 15); hand(p, 61, 122, PALE); arm(p, [116, 112, 132, 128, 126, 142], INKY, 13); p.at(130, 146, 1, 0.15, () => { p.rect(-15, -11, 30, 24, CREAM, { light: 0.6 }); p.line('M-9 -3 L9 -3', 1, '#8b7a5c'); p.line('M-9 4 L5 4', 1, '#8b7a5c'); }); hand(p, 120, 144, PALE); }
  }, 0.1);
}
/** Le Grand Pâté : une montagne d'encre qui a déjà avalé un chapeau, un dossier et une borne. */
export function boss(p: Pen, atk: boolean): void {
  p.s('M4 188 Q10 170 40 172 Q100 164 164 172 Q192 172 196 188 Q100 196 4 188 Z', DROP, { drop: 0, shade: 0 });
  // Bras lointain
  if (atk) p.s('M138 96 Q160 84 158 52 Q150 34 164 24 Q172 34 178 22 Q188 28 184 42 Q196 46 188 60 Q186 104 150 128 Z', INKY.d, { light: 0.6 });
  else p.s('M150 98 Q188 110 188 146 Q198 154 190 164 Q184 172 176 166 Q166 174 160 164 Q164 140 140 128 Z', INKY.d, { light: 0.6 });
  p.s(atk ? 'M14 184 Q18 140 34 122 Q30 86 54 72 Q58 40 86 34 Q104 12 124 34 Q152 42 154 76 Q172 100 164 126 Q182 150 180 184 Q100 194 14 184 Z' : 'M12 184 Q12 142 30 120 Q28 84 50 72 Q54 42 80 36 Q96 14 116 34 Q146 40 150 72 Q170 92 166 122 Q188 146 188 184 Q100 194 12 184 Z', INKY, { light: 1.6, shade: 1.2 });
  p.ell(62, 82, 16, 9, GLOSS, FLAT, -0.7); p.ell(46, 104, 6, 5, GLOSS, FLAT);
  // Ce qu'il a avalé dépasse
  p.at(56, 146, 1, -0.3, () => { p.rect(-15, -18, 30, 34, CREAM, { light: 0.6, drop: 0.6 }); for (const y of [-9, -1, 7]) p.line(`M-9 ${y} L9 ${y}`, 1.2, '#8b7a5c'); p.ell(8, 11, 5, 5, SEAL, { drop: 0 }); });
  p.at(150, 150, 1, 0.35, () => { p.rect(-15, -10, 30, 8, NIGHT.l, { drop: 0.5 }); p.rect(-10, -30, 20, 21, NIGHT.l, { drop: 0.4 }); p.rect(-10, -16, 20, 5, SEAL, { drop: 0 }); });
  // Couronne de plumes plantées
  for (const [x, y, r, s] of [[76, 40, -0.6, 44], [98, 28, -0.05, 52], [122, 38, 0.55, 44]] as const) quill(p, x, y - 6, s, r + Math.PI, CREAM);
  eyes(p, 116, 84, 15, 23, true);
  p.s(atk ? 'M72 114 Q116 128 158 108 Q160 158 118 162 Q76 160 72 114 Z' : 'M80 118 Q116 132 152 116 Q148 146 118 148 Q86 146 80 118 Z', '#a8382c', { drop: 0, shade: 0.8 });
  for (const [x, h] of [[92, 13], [110, 15], [128, 14], [144, 11]] as const) p.poly([x - 7, 119, x + 6, 119, x, 119 + h], CREAM, { drop: 0 });
  // Bras proche
  if (atk) p.s('M40 118 Q14 104 20 66 Q10 58 18 46 Q26 50 28 38 Q38 36 40 48 Q52 46 48 60 Q44 84 66 104 Z', INKY, { light: 1 });
  else p.s('M36 116 Q10 124 12 150 Q2 160 10 168 Q18 176 26 168 Q36 176 42 164 Q36 144 62 134 Z', INKY, { light: 1 });
  for (const [x, y, r] of [[22, 34, 6], [176, 82, 7], [186, 98, 4]] as const) p.ell(x, y, r, r * 1.25, INKY, { light: 1 });
}
/** Notaire royal : perruque, lorgnon, dossier serré contre lui. Sans arme, sans courage. */
export function notary(p: Pen, atk: boolean): void {
  const C = tone('#5a4a52'), W: Tone = { b: '#ece6d6', d: '#c0b79f', l: '#ffffff' };
  legs(p, atk, tone('#e4d9bd'), DARKWOOD, { w: 12 });
  p.s('M70 104 Q98 92 126 104 L136 166 Q100 178 62 166 Z', C, { light: 0.8 }); torso(p, C, { w: 44, hip: 46, h: 46 }); p.s('M90 100 L112 100 L108 146 L94 146 Z', CREAM, { drop: 0.5 }); p.s('M88 98 L114 98 L108 116 L101 122 L94 116 Z', W, { drop: 0.6 });
  arm(p, [116, 110, 132, 128, 120, 136], C, 13, CREAM);
  p.at(104, 138, 1, -0.12, () => { p.rect(-26, -17, 52, 36, tone('#a5703f'), { light: 1 }); p.rect(-22, -21, 44, 10, CREAM, { drop: 0 }); p.rect(-26, -4, 52, 7, SEAL, { drop: 0 }); p.ell(0, 0, 8, 8, SEAL, { light: 1 }); });
  hand(p, 126, 138, HUMAN.skin); arm(p, [80, 110, 66, 130, 82, 142], C, 13, CREAM); hand(p, 86, 143, HUMAN.skin);
  p.s('M72 62 Q66 96 78 108 Q90 108 88 88 Z', W, { light: 0.6 });
  head(p, 104, 72, { skin: HUMAN.skin, mood: 'smug' });
  p.s('M76 74 Q66 38 104 34 Q136 34 132 58 Q118 48 106 54 Q94 56 92 70 L90 92 Q78 94 76 74 Z', W, { light: 1 }); for (const y of [80, 94]) p.ell(80, y, 10, 8, W, { light: 0.8 });
  p.ell(122, 72, 8, 8, '#e8f1ee', { drop: 0, shade: 0 }); p.dot(123, 72, 3); p.curve([130, 74, 136, 92, 130, 108], 1.2, GOLD.d);
  p.s('M84 40 L128 40 L122 22 Q104 14 90 22 Z', C, { light: 0.8 }); p.s('M70 44 Q104 30 142 42 L142 48 Q104 38 72 51 Z', C.d, { drop: 0.6 });
}
