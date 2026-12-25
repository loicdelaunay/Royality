/** Maîtrises : qui choisit, quand, et ce que la partie en retient. */
import { describe, expect, it } from 'vitest';
import { HEROES_BY_RACE, MASTERIES, MASTERY_LEVEL, RULES, UNITS, XP_TABLE } from '../../src/sim/content/index.ts';
import { createSim, createSimFromSnapshot } from '../../src/sim/index.ts';
import { heroXp } from '../../src/sim/systems/death.ts';
import type { ISim } from '../../src/sim/api.ts';
import type { SimEvent, Unit } from '../../src/sim/types.ts';
import { config, putHeroType, setup, world } from './helpers.ts';

const run = (s: ISim, n: number): SimEvent[] => { const out: SimEvent[] = []; for (let i = 0; i < n; i++) { s.step([]); out.push(...s.drainEvents()); } return out; };
const send = (s: ISim, slot: number, hero: number, pick: string): SimEvent[] => { s.step([{ slot, cmd: { t: 'mastery', hero, pick } }]); return s.drainEvents(); };
const mage = (s: ISim, over = {}): Unit => { const u = putHeroType(s, 0, 'human_mage', 24, 24, { level: MASTERY_LEVEL, ...over }); return u; };

describe('maîtrises', () => {
  it('chaque classe a deux maîtrises, toutes différentes', () => {
    const all = Object.values(HEROES_BY_RACE).flat();
    expect(Object.keys(MASTERIES).sort()).toEqual([...all].sort());
    expect(new Set(Object.values(MASTERIES).flat()).size).toBe(all.length * 2);
  });
  it('proposée en atteignant le niveau, une seule fois, et la recharge des autres pouvoirs ne bouge pas', () => {
    const s = setup(), u = mage(s, { level: MASTERY_LEVEL - 1, xp: XP_TABLE[MASTERY_LEVEL - 2]! });
    expect(run(s, 5).some((e) => e.t === 'masteryReady')).toBe(false); expect(s.masteryOffer(u.id)).toBeNull();
    heroXp(world(s), u, 2000);
    expect(run(s, 30).filter((e) => e.t === 'masteryReady')).toEqual([{ t: 'masteryReady', id: u.id }]);
    expect(s.masteryOffer(u.id)).toEqual(MASTERIES['human_mage']);
  });
  it('le joueur choisit : appris, définitif, et refusé à tout autre', () => {
    const s = setup(), u = mage(s); run(s, 3);
    for (const [slot, pick] of [[1, 'sky_pebble'], [0, 'encore'], [0, 'fireball']] as const) { expect(send(s, slot, u.id, pick).some((e) => e.t === 'rejected')).toBe(true); expect(u.hero!.mastery).toBeNull(); }
    expect(send(s, 0, u.id, 'sky_pebble')).toContainEqual({ t: 'mastered', id: u.id, ability: 'sky_pebble' });
    expect(s.heroAbilities(u.id)).toEqual([...UNITS['human_mage']!.abilities, 'sky_pebble']); expect(s.masteryOffer(u.id)).toBeNull();
    send(s, 0, u.id, 'vanishing_act'); expect(u.hero!.mastery).toBe('sky_pebble');
    expect(run(s, RULES.masteryTicks + 5).some((e) => e.t === 'mastered')).toBe(false);
  });
  it('sans réponse, l’audacieux attaque et le prudent ruse', () => {
    const s = setup(), base = UNITS['human_mage']!.traits!.courage, bold = mage(s, { courage: base + 10 }), shy = putHeroType(s, 0, 'human_mage', 26, 24, { level: MASTERY_LEVEL, courage: base - 10 });
    run(s, RULES.masteryTicks - 5); expect([bold.hero!.mastery, shy.hero!.mastery]).toEqual([null, null]);
    run(s, 10); expect([bold.hero!.mastery, shy.hero!.mastery]).toEqual(['sky_pebble', 'vanishing_act']);
  });
  it('un instantané garde le choix, et l’attente en cours', () => {
    // Sur une vraie carte : la carte plate des essais ne se recharge pas.
    const s = createSim(config()), c = s.map.starts[0]!, a = putHeroType(s, 0, 'human_mage', c.x + 4, c.y + 4, { level: 8, mastery: 'vanishing_act' }), b = putHeroType(s, 0, 'human_cleric', c.x + 5, c.y + 4, { level: 8 }); run(s, 20);
    const t = createSimFromSnapshot(s.snapshot());
    expect(t.heroAbilities(a.id)).toEqual(s.heroAbilities(a.id));
    run(s, RULES.masteryTicks); run(t, RULES.masteryTicks);
    expect(t.unit(b.id)!.hero!.mastery).not.toBeNull(); expect(t.hash()).toBe(s.hash());
  });
  it('voler un royaume sans le sou ne crée pas d’or', () => {
    const s = setup(), w = world(s), u = putHeroType(s, 0, 'human_ranger', 24, 24, { level: 7, mastery: 'light_fingers', courage: 100 });
    const f = putHeroType(s, 1, 'human_knight', 27, 24); f.hp = f.maxHp = 5000; f.thinkAt = 1e6; u.activity = 'fight'; u.target = f.id; u.thinkAt = 1e6; w.player(1).gold = 0;
    for (let i = 0; i < 200; i++) { w.player(1).gold = 0; s.step([]); if (s.drainEvents().some((e) => e.t === 'ability' && e.ability === 'light_fingers')) break; }
    expect(w.player(1).gold).toBe(0); expect(u.gold).toBe(0);
  });
});
