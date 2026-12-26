/**
 * Petit compositeur de secours : quand les musiques enregistrées manquent, il écrit une pièce discrète par thème.
 * Calcul pur : un thème et une graine donnent toujours la même section (motif, variation, réponse, cadence).
 */
import type { MusicId } from '../assets/catalog.ts';
import { makeRng, type Rng } from './dsp.ts';

export type Instrument = 'lute' | 'harp' | 'pizz' | 'recorder' | 'musicbox' | 'cello' | 'bassoon' | 'brass' | 'choir' | 'drum' | 'tom' | 'shaker' | 'stick' | 'anvil' | 'bones';
export interface Note { beat: number; inst: Instrument; midi: number; dur: number; vel: number }
export interface Section { bpm: number; beats: number; notes: Note[] }

interface Theme {
  bpm: number;
  /** Temps par mesure. */
  meter: 3 | 4;
  root: number;
  scale: readonly number[];
  /** Degré de l'accord de chaque mesure (8 mesures). */
  prog: readonly number[];
  lead: Instrument; second: Instrument; arp: Instrument; bass: Instrument; pad: Instrument | null;
  leadOct: number; bassOct: number;
  /** Une case par croche : D grosse caisse, t tom, s caisse claire/bâton, x maracas, a enclume, b osselets. */
  perc: readonly string[];
  arpShape: readonly number[];
  /** Part des croches jouées par la mélodie. */
  busy: number;
  loud: number;
}

const MAJOR = [0, 2, 4, 5, 7, 9, 11], MIXO = [0, 2, 4, 5, 7, 9, 10], DORIAN = [0, 2, 3, 5, 7, 9, 10];
const LYDIAN = [0, 2, 4, 6, 7, 9, 11], MINOR = [0, 2, 3, 5, 7, 8, 10], HARM = [0, 2, 3, 5, 7, 8, 11];

const THEMES: Record<MusicId, Theme> = {
  menu: { bpm: 88, meter: 4, root: 50, scale: MIXO, prog: [0, 3, 0, 6, 0, 3, 6, 0], lead: 'recorder', second: 'lute', arp: 'lute', bass: 'pizz', pad: 'choir', leadOct: 2, bassOct: -1, perc: ['D...x...', 'D...x.x.'], arpShape: [0, 2, 4, 2, 7, 4, 2, 4], busy: 0.45, loud: 0.8 },
  lobby: { bpm: 104, meter: 4, root: 55, scale: MAJOR, prog: [0, 5, 1, 4, 0, 3, 4, 0], lead: 'pizz', second: 'recorder', arp: 'pizz', bass: 'bassoon', pad: null, leadOct: 1, bassOct: -2, perc: ['s...s...', 's...s.s.'], arpShape: [0, -1, 4, -1, 2, -1, 4, -1], busy: 0.5, loud: 0.7 },
  human_calm: { bpm: 84, meter: 3, root: 50, scale: MAJOR, prog: [0, 3, 4, 0, 5, 3, 4, 0], lead: 'recorder', second: 'lute', arp: 'lute', bass: 'pizz', pad: null, leadOct: 2, bassOct: -1, perc: ['......', '....x.'], arpShape: [0, 4, 2, 7, 4, 2], busy: 0.42, loud: 0.62 },
  human_battle: { bpm: 132, meter: 4, root: 50, scale: DORIAN, prog: [0, 0, 6, 0, 3, 6, 4, 0], lead: 'brass', second: 'lute', arp: 'lute', bass: 'cello', pad: null, leadOct: 1, bassOct: -1, perc: ['D.tsD.s.', 'D.tsD.st'], arpShape: [0, 0, 4, 0, 7, 0, 4, 2], busy: 0.5, loud: 0.85 },
  elf_calm: { bpm: 72, meter: 4, root: 52, scale: LYDIAN, prog: [0, 1, 0, 5, 3, 1, 4, 0], lead: 'harp', second: 'recorder', arp: 'harp', bass: 'harp', pad: 'choir', leadOct: 2, bassOct: -1, perc: ['........'], arpShape: [0, 4, 7, 9, 11, 9, 7, 4], busy: 0.35, loud: 0.62 },
  elf_battle: { bpm: 126, meter: 3, root: 52, scale: DORIAN, prog: [0, 6, 5, 0, 3, 6, 4, 0], lead: 'recorder', second: 'harp', arp: 'harp', bass: 'cello', pad: null, leadOct: 2, bassOct: -1, perc: ['D.xt.x', 'D.xtxx'], arpShape: [0, 4, 7, 9, 7, 4], busy: 0.55, loud: 0.8 },
  dwarf_calm: { bpm: 92, meter: 4, root: 43, scale: DORIAN, prog: [0, 0, 3, 0, 6, 3, 4, 0], lead: 'bassoon', second: 'lute', arp: 'pizz', bass: 'cello', pad: null, leadOct: 1, bassOct: 0, perc: ['D...a...', 'D...a.t.'], arpShape: [0, -1, 4, -1, 7, -1, 4, -1], busy: 0.42, loud: 0.62 },
  dwarf_battle: { bpm: 116, meter: 4, root: 43, scale: MINOR, prog: [0, 0, 5, 6, 0, 3, 4, 0], lead: 'brass', second: 'bassoon', arp: 'pizz', bass: 'cello', pad: 'choir', leadOct: 1, bassOct: 0, perc: ['D.DaD.a.', 'DtDaDtaa'], arpShape: [0, 0, 7, 0, 4, 0, 7, 4], busy: 0.45, loud: 0.88 },
  undead_calm: { bpm: 96, meter: 3, root: 49, scale: HARM, prog: [0, 3, 0, 4, 5, 3, 4, 0], lead: 'musicbox', second: 'cello', arp: 'pizz', bass: 'cello', pad: 'choir', leadOct: 2, bassOct: -1, perc: ['......', '..b.b.'], arpShape: [0, -1, 4, -1, 7, -1], busy: 0.42, loud: 0.6 },
  undead_battle: { bpm: 152, meter: 3, root: 49, scale: HARM, prog: [0, 0, 3, 4, 5, 3, 4, 0], lead: 'cello', second: 'musicbox', arp: 'pizz', bass: 'cello', pad: null, leadOct: 1, bassOct: -1, perc: ['D.b.b.', 'D.bbtb'], arpShape: [0, -1, 7, 4, 7, 4], busy: 0.55, loud: 0.85 },
  victory: { bpm: 108, meter: 4, root: 48, scale: MAJOR, prog: [0, 3, 4, 0, 5, 3, 4, 0], lead: 'brass', second: 'recorder', arp: 'lute', bass: 'cello', pad: 'choir', leadOct: 1, bassOct: -1, perc: ['D..sD.s.', 'D.ssD.ss'], arpShape: [0, 2, 4, 7, 4, 2, 4, 7], busy: 0.5, loud: 0.85 },
  defeat: { bpm: 58, meter: 4, root: 45, scale: MINOR, prog: [0, 5, 3, 4, 0, 5, 4, 0], lead: 'cello', second: 'recorder', arp: 'harp', bass: 'cello', pad: 'choir', leadOct: 1, bassOct: -1, perc: ['D.......'], arpShape: [0, -1, 4, -1, 7, -1, 4, -1], busy: 0.3, loud: 0.65 },
  // Livre d'images qu'on ouvre : une marche tranquille, un peu solennelle, qui donne envie de tourner la page.
  campaign: { bpm: 98, meter: 4, root: 50, scale: MIXO, prog: [0, 6, 3, 0, 5, 3, 6, 0], lead: 'brass', second: 'recorder', arp: 'lute', bass: 'cello', pad: 'choir', leadOct: 1, bassOct: -1, perc: ['D..sD...', 'D..sD.ss'], arpShape: [0, 4, 2, 4, 7, 4, 2, 4], busy: 0.42, loud: 0.76 },
  // Un colosse approche : basse qui piétine, demi-ton menaçant, tambours sans repos.
  boss: { bpm: 140, meter: 4, root: 45, scale: HARM, prog: [0, 0, 5, 4, 0, 3, 4, 0], lead: 'cello', second: 'brass', arp: 'pizz', bass: 'bassoon', pad: 'choir', leadOct: 1, bassOct: -1, perc: ['D.DtD.tt', 'DDtDDtDt'], arpShape: [0, 0, 7, 0, 5, 0, 4, 2], busy: 0.5, loud: 0.9 },
  // Le Blanc : trop propre, trop régulier, comme un robinet dans une pièce vide.
  blank: { bpm: 126, meter: 4, root: 48, scale: LYDIAN, prog: [0, 1, 0, 1, 5, 1, 4, 0], lead: 'musicbox', second: 'cello', arp: 'pizz', bass: 'bassoon', pad: 'choir', leadOct: 2, bassOct: -1, perc: ['D.s.t.s.', 'D.s.tts.'], arpShape: [0, 0, 7, 0, 5, 0, 4, 2], busy: 0.5, loud: 0.9 },
};

const PERC: Record<string, Instrument> = { D: 'drum', t: 'tom', s: 'stick', x: 'shaker', a: 'anvil', b: 'bones' };
export const scaleOf = (id: MusicId): { root: number; scale: readonly number[] } => ({ root: THEMES[id].root, scale: THEMES[id].scale });

/** Hauteur MIDI du degré `d` de la gamme (peut dépasser l'octave dans les deux sens). */
const pitch = (th: Theme, d: number, oct: number): number => {
  const n = th.scale.length, o = Math.floor(d / n);
  return th.root + th.scale[d - o * n]! + 12 * (o + oct);
};

interface Cell { at: number; len: number; step: number }
/** Un motif de deux mesures : un rythme, et un contour en degrés relatifs à l'accord. */
function motif(th: Theme, rnd: Rng): Cell[] {
  const slots = th.meter * 4, cells: Cell[] = [];
  let step = [0, 2, 4][Math.floor(rnd() * 3)]!, at = 0;
  while (at < slots) {
    const strong = at % (th.meter * 2) === 0;
    const len = strong ? 2 + Math.floor(rnd() * 2) : rnd() < 0.6 ? 1 : 2;
    if (strong || rnd() < th.busy + 0.2) {
      if (strong) step = [0, 2, 4, 7][Math.floor(rnd() * 4)]!;
      else step += rnd() < 0.8 ? (rnd() < 0.5 ? 1 : -1) : rnd() < 0.5 ? 2 : -2;
      step = Math.max(-2, Math.min(8, step));
      cells.push({ at, len: Math.min(len, slots - at), step });
    }
    at += len;
  }
  return cells;
}

/** Une section de 16 mesures. `n` = numéro de section : l'orchestration change, le thème revient. */
export function compose(id: MusicId, seed: number, n: number): Section {
  const th = THEMES[id], themeRnd = makeRng(seed), rnd = makeRng(seed + n * 977 + 13), bar = th.meter;
  const a = motif(th, themeRnd), b = motif(th, themeRnd), notes: Note[] = [];
  // AABA, puis A'BA' : on doit pouvoir fredonner le thème.
  const form = [a, a, b, a, a, b, b, a];
  const leadRests = n % 3 === 2, swap = n % 2 === 1;
  const add = (beat: number, inst: Instrument, midi: number, dur: number, vel: number): void => { notes.push({ beat, inst, midi, dur, vel: vel * th.loud }); };
  for (let m = 0; m < 16; m++) {
    const chord = th.prog[m % 8]!, start = m * bar;
    const full = m >= 4 || n > 0;
    add(start, th.bass, pitch(th, chord, th.bassOct), bar * 0.9, 0.6);
    if (full && bar === 4) add(start + 2, th.bass, pitch(th, chord + 4, th.bassOct), 1.6, 0.45);
    if (th.pad && m % 2 === 0) for (const d of [0, 2, 4]) add(start, th.pad, pitch(th, chord + d, 1), bar * 2, 0.16);
    th.arpShape.forEach((d, i) => { if (d >= 0 && i < bar * 2) add(start + i / 2, th.arp, pitch(th, chord + d, 0), 1, i % 2 ? 0.2 : 0.3); });
    const pattern = th.perc[m % 4 === 3 ? th.perc.length - 1 : 0]!;
    if (full) [...pattern].forEach((c, i) => { const p = PERC[c]; if (p) add(start + i / 2, p, 60, 0.4, i === 0 ? 0.6 : 0.34 + rnd() * 0.08); });
  }
  for (let ph = 0; ph < 8; ph++) {
    if (leadRests && ph < 4) continue;
    const inst = swap && ph < 4 ? th.second : th.lead, oct = th.leadOct;
    for (const c of form[ph]!) {
      const m = ph * 2 + Math.floor(c.at / (bar * 2)), chord = th.prog[m % 8]!;
      const last = ph === 3 || ph === 7;
      // Cadence : la dernière mesure de phrase se pose sur la tonique.
      if (last && c.at > bar * 2) continue;
      const step = last && c.at === bar * 2 ? 0 : c.step;
      const len = last && c.at === bar * 2 ? bar : c.len / 2;
      add(ph * 2 * bar + c.at / 2, inst, pitch(th, chord + step, oct), len * 0.95, 0.42 + (c.at % (bar * 2) === 0 ? 0.1 : 0) + rnd() * 0.06);
    }
  }
  notes.sort((x, y) => x.beat - y.beat);
  return { bpm: th.bpm, beats: 16 * bar, notes };
}
