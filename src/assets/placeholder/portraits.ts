/** Portraits : héros en buste sur carton de couleur, conseillers royaux découpés. Repère 200 × 200. */
import type { RaceId } from '../../sim/types.ts';
import { BONE, CREAM, DWARF, ELF, GOLD, HUMAN, ICON_BACK, INK, LEATHER, NIGHT, PAPER, RED, SEAL, SPECTRE, UNDEAD, tone, type Tone } from './color.ts';
import { BAND, CLEAN, COOL } from './blank.ts';
import { INKY } from './ink.ts';
import { quill } from './items.ts';
import { polyPts } from './path.ts';
import type { Pen } from './pen.ts';
import { coin, flame, leaf, sun } from './props.ts';
import { beard, head, skullHead } from './puppet.ts';
import { unitArt } from './units.ts';

const FLAT = { ink: 0, shade: 0, drop: 0 } as const;
/** Décalage de cadrage par héros : [x, y] du visage dans le repère de l'unité, agrandissement. */
const FOCUS: Record<string, readonly [number, number, number]> = {
  human_knight: [102, 80, 1.85], human_mage: [106, 72, 1.62], human_cleric: [102, 80, 1.8], elf_druid: [106, 68, 1.62], elf_bard: [106, 72, 1.75], dwarf_bombardier: [104, 82, 1.62], dwarf_breaker: [104, 86, 1.55],
  human_titan: [102, 58, 1.32], elf_titan: [124, 58, 1.24], dwarf_titan: [102, 74, 1.3], undead_titan: [104, 62, 1.3],
  undead_deathknight: [104, 78, 1.62], undead_ghoul: [122, 96, 1.7], undead_necromancer: [102, 74, 1.72], undead_banshee: [92, 80, 1.62],
};

export function heroPortrait(p: Pen, id: string, race: RaceId): void {
  const b = ICON_BACK[race]!, [fx, fy, k] = FOCUS[id] ?? [104, 80, 1.8];
  p.poly([3, 4, 197, 3, 198, 197, 2, 198], PAPER, { shade: 0.4 });
  p.poly([11, 12, 189, 11, 190, 189, 10, 190], b, { drop: 0, ink: 0.7, shade: 0.5 });
  p.inside(polyPts([12, 13, 188, 12, 189, 188, 11, 189]), () => {
    p.ell(100, 104, 84, 84, b.l, { ink: 0, shade: 0, drop: 0 }); p.s('M-10 172 Q60 150 110 164 Q160 152 214 170 L214 220 L-10 220 Z', b.d, { shade: 0, drop: 0 });
    p.at(100, 104, k, 0, () => p.at(-fx, -fy, 1, 0, () => unitArt[id]?.(p, false)));
  });
}

const bust = (p: Pen, d: string, t: Tone): void => p.s(d, t, { light: 0.8 });
const ADVISOR: Record<RaceId, (p: Pen) => void> = {
  // Chancelier : fraise, monocle, moustache en croc, parchemin
  human: (p) => {
    const V = HUMAN.cloth, H = tone('#b9b2a4');
    bust(p, 'M22 196 Q26 146 64 136 L142 136 Q178 146 182 196 Q100 188 22 196 Z', V); p.s('M84 140 L118 140 L124 194 L78 194 Z', GOLD, { drop: 0.5 }); for (const y of [152, 166, 180]) p.dot(101, y, 3, SEAL.b); p.curve([44, 156, 52, 176, 50, 192], 1, V.d); p.curve([158, 156, 152, 176, 154, 192], 1, V.d);
    for (let i = 0; i < 9; i++) p.ell(52 + i * 12.5, 137 + Math.sin(i * 0.39) * 9, 10.5, 12.5, CREAM, { ink: 0.8, drop: 0.3 });
    p.s('M56 92 Q46 60 66 44 L70 108 Q58 106 56 92 Z', H, { light: 0.8 });
    head(p, 102, 86, { skin: HUMAN.skin, mood: 'smug', k: 1.72, front: () => { p.s('M13 9 Q2 5 -6 12 Q-16 20 -26 10 Q-22 26 -4 20 Q6 17 13 13 Q20 18 28 18 Q42 18 42 4 Q34 12 26 8 Q18 5 13 9 Z', H, { ink: 0.8, drop: 0.5, light: 0.8 }); p.s('M8 24 L17 24 L13 38 Z', H, { ink: 0.8, drop: 0.3 }); } });
    p.curve([140, 88, 150, 116, 142, 140], 0.9, GOLD.d); ringGlass(p, 134, 85, 14);
    p.s('M50 58 Q44 26 92 20 Q150 14 162 44 Q168 58 150 60 Q100 44 50 58 Z', V, { light: 1 }); p.s('M48 54 Q100 38 156 54 L157 64 Q100 50 49 66 Z', GOLD, { drop: 0 }); p.tube([62, 34, 40, 20, 14, 26, 6, 44], [12, 15, 11, 2], CREAM, { light: 1 }); sun()(p, 108, 36, 26);
    p.at(168, 158, 1, 0.2, () => { p.rect(-16, -34, 32, 62, CREAM, { light: 0.6 }); for (const y of [-20, -10, 0, 10]) p.line(`M-10 ${y} L10 ${y}`, 0.8, '#8b7a5c'); p.rect(-20, -40, 40, 10, CREAM.d); p.rect(-20, 24, 40, 10, CREAM.d); p.ell(8, 18, 7, 7, SEAL, { drop: 0 }); }); p.ell(152, 172, 11, 10, HUMAN.skin);
  },
  // Doyenne sylvestre : longue chevelure argentée, couronne de feuilles, chouette
  elf: (p) => {
    const H: Tone = { b: '#e4e6dc', d: '#aeb6a6', l: '#ffffff' }, V = ELF.cloth;
    p.s('M52 60 Q34 110 28 192 Q60 200 74 180 L132 178 Q150 196 168 190 Q164 110 146 58 Z', H, { light: 1 }); bust(p, 'M34 197 Q40 152 74 142 L128 142 Q160 152 166 197 Q100 190 34 197 Z', V);
    p.s('M66 146 Q100 166 134 146 L140 164 Q100 186 60 164 Z', ELF.roof, { light: 0.8 }); leaf(GOLD)(p, 100, 164, 30);
    head(p, 100, 88, { skin: ELF.skin, mood: 'calm', ear: 'long', k: 1.68 }); p.curve([92, 106, 98, 109, 104, 107], 0.7, ELF.skin.d); p.curve([86, 78, 82, 82, 80, 88], 0.7, ELF.skin.d);
    p.s('M56 96 Q48 42 104 34 Q154 38 148 78 Q138 58 116 56 Q96 60 84 78 Q78 98 74 118 Q72 150 58 176 Q50 170 54 140 Q58 118 56 96 Z', H, { light: 1 }); p.s('M140 62 Q152 88 146 128 Q150 152 162 168 Q168 150 160 118 Q160 80 148 58 Z', H, { light: 0.6 });
    for (const [x, y, r] of [[62, 58, -1.1], [78, 46, -0.6], [97, 38, -0.15], [117, 40, 0.3], [134, 50, 0.8]] as const) leaf(x === 97 ? GOLD : ELF.roof)(p, x, y - 4, 30, r);
    // Chouette sur l'épaule
    const O = tone('#a9805a'); p.s('M146 132 Q142 98 166 96 Q190 98 188 132 Q186 162 166 164 Q148 160 146 132 Z', O, { light: 1 }); p.poly([148, 106, 150, 90, 162, 99], O, { drop: 0 }); p.poly([186, 106, 184, 90, 172, 99], O, { drop: 0 }); p.ell(159, 116, 11, 11, CREAM, { drop: 0 }); p.ell(175, 116, 11, 11, CREAM, { drop: 0 }); p.dot(161, 116, 5.4); p.dot(174, 116, 5.4); p.dot(159.5, 114, 1.8, '#ffffff'); p.dot(172.5, 114, 1.8, '#ffffff'); p.poly([163, 121, 171, 121, 167, 131], GOLD, { drop: 0, ink: 0.8 }); for (const [x, y] of [[158, 140], [168, 138], [178, 141], [163, 150], [173, 150]] as const) p.curve([x - 4, y, x, y + 4, x + 4, y], 1, O.d);
  },
  // Trésorier : bésicles, barbe à pièces, registre
  dwarf: (p) => {
    const B = tone('#9b9186'), V = DWARF.cloth;
    bust(p, 'M10 197 Q16 146 58 132 L146 132 Q186 146 190 197 Q100 188 10 197 Z', V); p.s('M22 170 Q30 140 60 132 L70 190 L20 194 Z', LEATHER, { light: 0.8 }); p.s('M178 170 Q170 140 142 132 L132 190 L182 194 Z', LEATHER, { light: 0.8 });
    head(p, 102, 78, { skin: DWARF.skin, mood: 'smug', k: 1.8, front: () => { beard(p, B, 58, 44); } });
    for (const [x, y] of [[82, 160], [106, 170], [130, 156]] as const) coin(p, x, y, 22);
    for (const x of [112, 137]) ringGlass(p, x, 78, 12.5); p.line('M123 77 L126 77', 2, GOLD.d, 0); p.line('M99 77 L76 74', 1.4, GOLD.d, 0);
    p.s('M46 66 Q44 26 100 20 Q158 20 158 62 Q104 40 46 66 Z', DWARF.roof, { light: 1.1 }); p.s('M44 60 Q102 34 160 56 L160 68 Q102 46 45 74 Z', GOLD, { drop: 0 }); for (const x of [62, 82, 104, 126, 146]) p.dot(x, 58 - Math.sin((x - 44) / 37) * 9 + 6, 2.6, DWARF.roof.d); p.rect(94, 8, 14, 18, GOLD);
    p.at(162, 160, 1, 0.12, () => { p.poly([-26, 30, -26, -28, 24, -28, 24, 30], SEAL, { light: 1 }); p.poly([-20, 26, -20, -30, 18, -30, 18, 26], CREAM, { drop: 0 }); for (const y of [-18, -8, 2, 12]) p.line(`M-14 ${y} L10 ${y}`, 0.8, '#8b7a5c'); }); p.ell(140, 170, 13, 11, DWARF.skin); p.tube([142, 160, 156, 130, 172, 104], [3, 7, 1], CREAM, { light: 0.8 });
  },
  // Majordome squelette : perruque poudrée, nœud papillon, chandelier
  undead: (p) => {
    const V = NIGHT, H: Tone = { b: '#e8ebe2', d: '#b4bfb4', l: '#ffffff' };
    bust(p, 'M26 197 Q30 150 66 140 L136 140 Q170 150 174 197 Q100 190 26 197 Z', V); p.s('M84 142 L118 142 L114 192 L88 192 Z', CREAM, { drop: 0.5 }); p.s('M66 140 L88 142 L96 194 L64 196 Z', UNDEAD.cloth, { light: 0.8 }); p.s('M136 140 L114 142 L106 194 L140 196 Z', UNDEAD.cloth, { light: 0.8 }); for (const y of [168, 182]) p.dot(101, y, 2.6, INK);
    skullHead(p, 100, 86, 1.75, BONE, SPECTRE.b); p.s('M100 138 L74 126 L76 152 Z', RED, { light: 0.8 }); p.s('M102 138 L128 126 L126 152 Z', RED, { light: 0.8 }); p.ell(101, 139, 6.5, 7, RED, { drop: 0 });
    p.s('M54 92 Q46 34 102 28 Q152 30 150 74 Q138 60 122 62 Q108 52 94 62 Q78 62 74 78 L72 98 Q60 104 54 92 Z', H, { light: 1 }); for (const [x, y] of [[60, 94], [56, 112], [62, 128]] as const) { p.ell(x, y, 13, 10, H, { light: 0.8 }); p.curve([x - 6, y, x, y + 4, x + 7, y - 1], 1, H.d); } p.curve([76, 48, 100, 38, 128, 46], 1, H.d); p.curve([70, 60, 98, 48, 136, 58], 1, H.d); p.s('M52 104 L40 122 L52 132 L62 120 Z', RED, { drop: 0.5 });
    ringGlass(p, 133, 86, 15); p.curve([146, 92, 154, 118, 146, 142], 0.9, GOLD.d);
    p.tube([170, 196, 172, 150], [8, 6], GOLD); p.tube([152, 148, 156, 158, 172, 162, 188, 158, 192, 148], [4, 5, 7, 5, 4], GOLD, { drop: 0 }); for (const [x, y] of [[152, 138], [172, 132], [192, 138]] as const) { p.rect(x - 4.5, y - 6, 9, 18, CREAM, { drop: 0 }); flame({ b: SPECTRE.b, d: SPECTRE.d, l: SPECTRE.l })(p, x, y - 17, 24); }
  },
};
/** Verre cerclé d'or, transparent. */
function ringGlass(p: Pen, x: number, y: number, r: number): void {
  const v: number[] = [];
  for (let i = 0; i <= 14; i++) { const a = (i / 14) * 6.2832; v.push(x + Math.cos(a) * r, y + Math.sin(a) * r); }
  p.curve(v, 2.6, INK, 0); p.curve(v, 1.5, GOLD.b, 0); p.curve([x - r * 0.5, y - r * 0.1, x - r * 0.3, y - r * 0.5, x, y - r * 0.62], 1.1, '#ffffff');
}
export function advisorPortrait(p: Pen, race: RaceId): void { p.at(100, 100, 0.93, 0, () => p.at(-101, -99, 1, 0, () => ADVISOR[race](p))); }

const GUEST: Record<string, (p: Pen) => void> = {
  // Dame Rature : chignon piqué de plumes, lunettes sévères, encre jusqu'aux joues, et tout ce qu'elle porte est barré
  rature: (p) => {
    const V = INKY, H = tone('#5a5f6d'), S = tone('#ecd3b8');
    bust(p, 'M20 197 Q26 150 66 138 L138 138 Q176 150 182 197 Q100 190 20 197 Z', V); p.s('M74 140 L130 140 L112 176 L102 186 L92 176 Z', CREAM, { drop: 0.6 }); p.line('M82 152 L124 148', 2.6, INK, 0.4); p.line('M86 164 L116 160', 2.6, INK, 0.4);
    quill(p, 40, 44, 92, -0.75, CREAM); quill(p, 160, 34, 92, 0.62, CREAM); p.ell(98, 30, 34, 26, H, { light: 1 }); p.curve([74, 34, 96, 22, 122, 32], 1.4, H.d);
    p.s('M52 92 Q44 38 100 34 Q156 36 150 92 Q146 112 138 116 L62 116 Q54 108 52 92 Z', H, { light: 0.8 });
    head(p, 102, 88, { skin: S, mood: 'grim', k: 1.66, blush: false, ear: 'none' });
    p.s('M56 92 Q52 48 102 44 Q150 46 150 84 Q136 62 116 60 Q88 60 74 82 Q70 98 66 112 Q58 106 56 92 Z', H, { light: 1 });
    ringGlass(p, 111, 88, 13.5); ringGlass(p, 135, 88, 12); p.line('M124 87 L124 87', 2, GOLD.d, 0); p.line('M98 86 L74 82', 1.4, GOLD.d, 0);
    p.s('M84 108 Q94 104 97 113 Q95 120 90 118 Q90 132 86 132 Q82 130 84 118 Q80 114 84 108 Z', INKY, { drop: 0 });
    p.at(160, 160, 1, 0.16, () => { p.rect(-20, -26, 40, 54, CREAM, { light: 0.6 }); for (const y of [-14, -3, 8]) p.line(`M-13 ${y} L13 ${y}`, 1, '#8b7a5c'); p.line('M-16 -20 L15 18', 3.4, SEAL.b, 0.3); }); p.tube([176, 190, 168, 178, 152, 170], [16, 14, 12], V); p.ell(148, 168, 12, 10, S); p.ell(142, 164, 4, 4, INKY, { drop: 0 });
  },
  // Notaire royal : perruque à marteaux, lorgnon, sceau et dossier « Encre »
  notary: (p) => {
    const C = tone('#5a4a52'), W: Tone = { b: '#ece6d6', d: '#c0b79f', l: '#ffffff' };
    p.s('M54 66 Q38 118 46 150 Q64 160 78 146 L76 80 Z', W, { light: 0.8 }); p.s('M150 66 Q164 118 158 150 Q142 160 128 146 L132 80 Z', W, { light: 0.8 });
    bust(p, 'M18 197 Q24 152 66 140 L138 140 Q178 152 184 197 Q100 190 18 197 Z', C); p.s('M78 140 L126 140 L122 194 L82 194 Z', CREAM, { drop: 0.5 }); p.s('M76 136 L128 136 L120 160 L103 176 L86 160 Z', W, { light: 0.8 });
    head(p, 102, 86, { skin: HUMAN.skin, mood: 'smug', k: 1.7 });
    p.s('M56 96 Q42 34 102 28 Q162 30 150 88 Q140 58 118 60 Q104 66 90 58 Q74 66 74 92 Q70 108 62 108 Z', W, { light: 1 }); for (const [x, y] of [[58, 104], [56, 124], [60, 143], [150, 104], [152, 124], [148, 143]] as const) p.ell(x, y, 15, 10, W, { light: 0.8 });
    ringGlass(p, 133, 86, 14); p.curve([146, 92, 156, 120, 146, 146], 0.9, GOLD.d);
    p.s('M66 32 L140 32 L134 6 Q102 -4 74 6 Z', C, { light: 0.8 }); p.s('M44 40 Q102 18 162 38 L161 48 Q102 28 46 50 Z', C.d, { drop: 0.6 });
    p.at(48, 172, 1, -0.14, () => { p.rect(-28, -26, 56, 50, tone('#a5703f'), { light: 1 }); p.rect(-24, -30, 48, 12, CREAM, { drop: 0 }); p.rect(-28, -6, 56, 8, SEAL, { drop: 0 }); p.ell(0, -2, 11, 11, SEAL, { light: 1 }); }); p.ell(74, 176, 12, 10, HUMAN.skin);
  },
};
/** L'inspecteur Blanc : raie au cordeau, redingote sans un pli, et ce qu'il a trouvé au bout de l'index. */
GUEST['inspector'] = (p) => {
  const S = tone('#f0ddc8'), H: Tone = { b: '#eef2f3', d: '#b9c6cd', l: '#ffffff' };
  bust(p, 'M18 197 Q24 150 66 138 L138 138 Q178 150 184 197 Q100 190 18 197 Z', CLEAN); p.s('M70 138 L98 134 L102 194 L62 194 Z', COOL, { drop: 0.5 }); p.poly([40, 150, 62, 142, 150, 188, 142, 197, 124, 197], BAND, { light: 1 }); for (const y of [154, 174]) p.dot(118, y, 3.4, BAND.d);
  p.poly([76, 122, 128, 122, 134, 146, 102, 152, 70, 146], CLEAN, { light: 1 });
  p.s('M58 78 Q56 28 102 26 Q150 28 148 78 Q148 124 104 134 Q62 126 58 78 Z', S, { light: 1 }); p.ell(62, 86, 8, 13, S, { drop: 0 });
  for (const x of [98, 128]) { p.dot(x, 84, 5); p.poly([x - 8, 75, x + 8, 75, x + 8, 82, x - 8, 82], S, FLAT); p.line(`M${x - 7} 82 L${x + 7} 82`, 1.6); p.curve([x - 8, 70, x, 66.5, x + 8, 69], 1.2, H.d); }
  p.s('M113 86 Q122 98 116 102 Q109 102 108 99 Z', S, { drop: 0, shade: 0.8 }); p.curve([104, 112, 113, 116.5, 124, 111], 1.8);
  p.s('M54 88 Q42 18 104 14 L106 48 Q80 50 70 66 Q68 88 62 98 Z', H, { light: 1.2 }); p.s('M104 14 Q162 16 154 88 L144 96 Q148 66 136 56 Q122 48 106 48 Z', H, { light: 1.2 }); p.line('M105 16 L106 47', 1.4, H.d);
  // Plumeau sous le bras, index levé : une poussière
  for (let i = 0; i < 5; i++) p.at(34, 132, 1, -1.1 + i * 0.5, () => p.s('M-9 0 Q-13 -26 0 -36 Q13 -26 9 0 Z', i % 2 ? COOL : CLEAN, { light: 0.6 })); p.rect(26, 130, 14, 10, BAND, { drop: 0.5 });
  p.s('M146 197 L148 160 L144 118 Q148 108 157 114 L162 146 Q188 144 190 162 L186 197 Z', CLEAN, { light: 1.2 }); p.s('M150 164 Q160 152 180 158 Q184 168 172 172 L152 176 Z', CLEAN, { light: 0.8 }); p.ell(148, 102, 4, 3.6, INK, FLAT);
};
/** Personnages de la campagne, découpés comme les conseillers. */
export function guestPortrait(p: Pen, name: string): void { p.at(100, 100, 0.93, 0, () => p.at(-101, -96, 1, 0, () => GUEST[name]?.(p))); }
