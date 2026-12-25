/** Le son sans navigateur : tampons sains, dosage, hystérésis de la musique, justesse du compositeur de secours. */
import { describe, expect, it } from 'vitest';
import { MUSIC } from '../../src/assets/catalog.ts';
import { renderAmbience } from '../../src/audio/ambience.ts';
import { compose, scaleOf } from '../../src/audio/compose.ts';
import { BATTLE, BattleMeter, hear, SfxGate, VoiceGate, VOICE_GAP_MS } from '../../src/audio/gates.ts';
import { renderNote, VOICES } from '../../src/audio/instruments.ts';
import { RECIPES, renderSfx, SFX_NAMES } from '../../src/audio/recipes.ts';
import { BIOMES } from '../../src/sim/types.ts';

const stats = (d: Float32Array): { peak: number; rms: number; end: number; bad: number } => {
  let peak = 0, sum = 0, bad = 0;
  for (const v of d) { if (!Number.isFinite(v)) bad++; peak = Math.max(peak, Math.abs(v)); sum += v * v; }
  return { peak, rms: Math.sqrt(sum / d.length), end: Math.abs(d[d.length - 1] ?? 1), bad };
};

describe('effets synthétisés', () => {
  it('sont audibles, sans saturation, sans clic final, et identiques à chaque rendu', () => {
    for (const n of SFX_NAMES) for (let v = 0; v < RECIPES[n].n; v++) {
      const d = renderSfx(n, v), s = stats(d);
      expect(s.bad, n).toBe(0);
      expect(s.peak, n).toBeLessThanOrEqual(0.86);
      expect(s.rms, n).toBeGreaterThan(0.04);
      expect(s.end, n).toBeLessThan(0.01);
      if (v === 0) expect(renderSfx(n, 0)).toEqual(d);
      else expect(renderSfx(n, 0)).not.toEqual(d);
    }
  });
  it('ont des ambiances qui bouclent sans saut', () => {
    for (const b of BIOMES) {
      const d = renderAmbience(b), s = stats(d);
      expect(s.bad).toBe(0);
      expect(Math.abs(d[0]! - d[d.length - 1]!), b).toBeLessThan(0.25);
      expect(s.rms, b).toBeGreaterThan(0.02);
    }
  });
});

describe('dosage', () => {
  it('espace un même son et limite le nombre de voix, l’important chassant le mineur', () => {
    const g = new SfxGate(2);
    expect(g.ask('a', 1, 50, 500, 0).ok).toBe(true);
    expect(g.ask('a', 1, 50, 500, 20).ok).toBe(false);
    expect(g.ask('b', 1, 50, 500, 30).ok).toBe(true);
    expect(g.ask('c', 1, 50, 500, 40).ok).toBe(false);
    const alert = g.ask('d', 5, 50, 500, 45);
    expect(alert.ok && alert.cut !== null).toBe(true);
    expect(g.ask('c', 1, 50, 500, 700).ok).toBe(true);
  });
  it('fait parler un seul conseiller à la fois, le palais pouvant couper la parole', () => {
    const v = new VoiceGate();
    expect(v.ask(false, 0)).toBe(true);
    v.started(false, 3000, 0);
    expect(v.ask(false, 1000)).toBe(false);
    expect(v.ask(true, 1000)).toBe(true);
    expect(v.ask(false, 3000 + VOICE_GAP_MS - 1)).toBe(false);
    expect(v.ask(false, 3000 + VOICE_GAP_MS)).toBe(true);
    v.started(true, 2000, 10000);
    expect(v.ask(true, 11000)).toBe(false);
  });
  it('passe en musique de bataille, y reste, puis revient au calme', () => {
    const m = new BattleMeter();
    let t = 0;
    const run = (ms: number, perSecond: number): void => { for (const end = t + ms; t < end; t += 200) { if (perSecond) m.add(perSecond / 5, t); m.update(t); } };
    run(10000, 1);
    expect(m.battle).toBe(false);
    run(8000, 5);
    expect(m.battle).toBe(true);
    run(BATTLE.leaveMs, 0);
    expect(m.battle).toBe(true);
    run(30000, 0);
    expect(m.battle).toBe(false);
  });
  it('place les sons : fort au centre, muet au loin, à droite quand x - y augmente', () => {
    expect(hear(0, 0, 14, 9, 1)).toEqual({ gain: 1, pan: 0 });
    expect(hear(60, 0, 14, 9, 1).gain).toBe(0);
    expect(hear(5, -5, 14, 9, 1).pan).toBeGreaterThan(0.2);
    expect(hear(-5, 5, 14, 9, 1).pan).toBeLessThan(-0.2);
    expect(hear(0, 0, 14, 9, 0).gain).toBeLessThan(1);
  });
});

describe('musique de secours', () => {
  it('reste dans la gamme, dans le temps, et varie d’une section à l’autre', () => {
    for (const id of MUSIC) {
      const { root, scale } = scaleOf(id), a = compose(id, 5, 0), b = compose(id, 5, 1);
      expect(a.notes.length, id).toBeGreaterThan(60);
      expect(a.notes).not.toEqual(b.notes);
      expect(compose(id, 5, 0)).toEqual(a);
      for (const n of [...a.notes, ...b.notes]) {
        expect(n.beat >= 0 && n.beat < a.beats, id).toBe(true);
        expect(n.vel > 0 && n.vel <= 1, id).toBe(true);
        if (VOICES[n.inst].refs.length > 1) expect(scale, `${id} ${n.midi}`).toContain((((n.midi - root) % 12) + 12) % 12);
      }
    }
  });
  it('a des instruments justes et sains', () => {
    for (const [name, v] of Object.entries(VOICES)) {
      const s = stats(renderNote(name as keyof typeof VOICES, v.refs[0]!));
      expect(s.bad, name).toBe(0);
      expect(s.rms, name).toBeGreaterThan(0.02);
    }
  });
});
