/** Traduit une partie en sons : événements de la simulation, caméra, chantiers visibles, intensité des combats. */
import { facesBlank } from '../assets/book.ts';
import type { MusicId } from '../assets/catalog.ts';
import type { GameSession, GameView } from '../game/contracts.ts';
import { ABILITIES, BUILDINGS, SPELLS, UNITS } from '../sim/content/index.ts';
import type { AbilityDef, AbilityId, AlertKind, DamageType, ProjectileKind, RaceId, SimEvent, Slot, SpellDef, Unit, UnitTypeId } from '../sim/types.ts';
import { audio } from './core.ts';
import { BattleMeter, BossMeter, hear } from './gates.ts';
import type { SfxName } from './recipes.ts';

const SHOT: Record<ProjectileKind, SfxName> = {
  arrow: 'shoot.arrow', bolt: 'shoot.bolt', leaf: 'shoot.leaf', bone: 'shoot.bone', cannonball: 'shoot.cannon', magic: 'shoot.magic', fireball: 'shoot.fire', rune: 'shoot.rune',
};
const HIT: Record<DamageType, SfxName> = { blade: 'hit.blade', pierce: 'hit.pierce', blunt: 'hit.blunt', magic: 'hit.magic', siege: 'hit.siege' };
/** Jingle et délai minimum (ms) avant de le rejouer pour une même nature d'alerte. */
const ALERT: Record<AlertKind, { sfx: SfxName | null; every: number }> = {
  palaceAttacked: { sfx: 'alert.danger', every: 12000 }, monsterRaid: { sfx: 'alert.danger', every: 12000 },
  buildingAttacked: { sfx: 'alert.bad', every: 12000 }, allyAttacked: { sfx: 'alert.bad', every: 15000 },
  heroDied: { sfx: 'alert.bad', every: 4000 }, collectorKilled: { sfx: 'alert.bad', every: 4000 },
  // Les événements du même nom ont leur propre son : l'alerte porte seulement la voix du conseiller.
  edictDone: { sfx: null, every: 0 }, itemGained: { sfx: null, every: 0 }, itemDropped: { sfx: 'alert.bad', every: 2000 },
  titanRisen: { sfx: 'titan.wake', every: 0 },
  questStarted: { sfx: null, every: 0 }, questLost: { sfx: 'quest.lost', every: 0 },
  notEnoughGold: { sfx: 'ui.error', every: 800 }, enemySighted: { sfx: 'alert.info', every: 20000 },
  recruitDone: { sfx: 'alert.info', every: 2500 }, buildDone: { sfx: 'alert.good', every: 2500 }, upgradeDone: { sfx: 'alert.good', every: 2500 },
  flagDone: { sfx: 'alert.good', every: 2500 }, resurrectDone: { sfx: 'alert.good', every: 2500 }, researchDone: { sfx: 'research', every: 1500 },
  gift: { sfx: 'gift', every: 1500 },
};
/** Pouvoirs de légende : un timbre propre à chacun. */
const POWER: Partial<Record<AbilityId, SfxName>> = {
  storm_call: 'power.storm', titan_blow: 'power.titan', league_leap: 'power.leap', mirror_wall: 'power.mirror', spiral_call: 'power.graves', time_stop: 'power.time', hatch: 'power.hatch',
  kings_call: 'power.banner', fang_drain: 'power.fang', avalanche: 'power.avalanche', miracle: 'power.miracle', leaf_storm: 'power.leaves', stone_heart: 'power.stone', raise_many: 'power.graves',
  ink_spit: 'ink.splat', ink_wave: 'ink.wave',
  crown_verdict: 'titan.crown', antler_grove: 'titan.grove', full_steam: 'titan.steam', family_reunion: 'titan.family',
  white_out: 'blank.dab', rub_out: 'blank.rub', clean_sweep: 'blank.sweep',
};
const VOICE: Record<UnitTypeId, SfxName> = { leg_boar: 'beast.roar', leg_owl: 'beast.hoot', leg_knight: 'beast.clank', ink_boss: 'ink.boss', blank_boss: 'blank.arrive' };
/** Secondes entre l'apparition d'un colosse et son arrivée au sol (render/fx/titanFx.ts), et entre deux pas à une tuile par seconde. */
const LANDING_MS = 620, STRIDE_MS = 1416;
const SCHOOL: Record<RaceId, SfxName> = { human: 'spell.human', elf: 'spell.elf', dwarf: 'spell.dwarf', undead: 'spell.undead' };
/** Deuxième couche d'un sort ou d'une capacité, selon ce qu'il fait. */
function effectSound(e: SpellDef['effect'] | AbilityDef['effect']): SfxName | null {
  switch (e.k) {
    case 'damage': return 'fx.boom';
    case 'heal': case 'repair': return 'heal';
    case 'summon': case 'raise': case 'recall': return 'fx.summon';
    case 'charge': return 'hit.blunt';
    case 'drain': return 'fx.debuff';
    case 'steal': return 'coin.small';
    case 'blink': return 'fx.buff';
    case 'status': return e.on === 'enemy' ? 'fx.debuff' : 'fx.buff';
    case 'zone': return e.zone === 'quake' ? 'fx.boom' : e.zone === 'plague' || e.zone === 'thorns' ? 'fx.debuff' : 'fx.buff';
    case 'reveal': return null;
  }
}

export function createGameAudio(session: GameSession, view: GameView): { dispose(): void } {
  const slot = session.localSlot, me = session.sim.player(slot), race = me.race, team = me.team;
  // Contre le Blanc, les batailles du livre II ont leur propre musique.
  const blank = facesBlank(session.sim.state.scenario?.id), calm: MusicId = `${race}_calm`, battle: MusicId = blank ? 'blank' : `${race}_battle`;
  const meter = new BattleMeter(), colossus = new BossMeter(), lastAlert = new Map<string, number>(), sites = new Map<number, number>(), strides = new Map<number, number>(), undo: (() => void)[] = [];
  let hx = 14, hy = 9, over = false, welcome = 0, theme: MusicId = 'boss';
  const friend = (s: Slot): boolean => s >= 0 && session.sim.isAlly(slot, s);

  const refreshEar = (): void => {
    const c = view.camera, f = c.footprint();
    if (!f.length) return;
    // Demi-étendue visible sur les axes de l'écran (l'axe horizontal est x - y).
    hx = Math.max(4, ...f.map(([x, y]) => Math.abs((x - c.x) - (y - c.y)) * Math.SQRT1_2));
    hy = Math.max(3, ...f.map(([x, y]) => Math.abs((x - c.x) + (y - c.y)) * Math.SQRT1_2));
  };
  const seen = (x: number, y: number): boolean => session.spectating.peek() || session.sim.isVisible(team, x, y);
  /** Joue un son du monde s'il est visible et à portée d'oreille. Rend son volume. */
  const at = (name: SfxName, x: number, y: number, gain = 1, spread = 0, rate = 1, delay = 0): number => {
    if (!seen(x, y)) return 0;
    const c = view.camera, h = hear(x - c.x, y - c.y, hx, hy, c.zoom);
    if (h.gain > 0.02) audio.sfx(name, { gain: gain * h.gain, pan: h.pan, rate, ...(spread || delay ? { delay: delay + Math.random() * spread } : {}) });
    return h.gain;
  };

  const alert = (kind: AlertKind): void => {
    const a = ALERT[kind], now = performance.now();
    if (now - (lastAlert.get(kind) ?? -1e9) < a.every) return;
    lastAlert.set(kind, now);
    if (a.sfx) audio.sfx(a.sfx);
    audio.autoVoice(race, kind, Math.floor(Math.random() * 3));
  };

  const handle = (e: SimEvent): void => {
    const sim = session.sim, now = performance.now();
    switch (e.t) {
      case 'hit': {
        const target = sim.building(e.dst), type = sim.unit(e.dst)?.type ?? '', big = e.dmgType === 'siege';
        const g = at(target && !big ? 'hit.wall' : HIT[e.dmgType], e.x, e.y, 0.55 + Math.min(0.45, e.dmg / 50), 0.09, big ? 1 : e.dmg > 25 ? 0.88 : 1);
        if (type.startsWith('ink_')) at('ink.splat', e.x, e.y, 0.35, 0.06, type === 'ink_boss' ? 0.7 : 1.15); else if (type.startsWith('blank_')) at('blank.pop', e.x, e.y, 0.35, 0.06, type === 'blank_boss' ? 0.65 : 1.1); else if (target?.type === 'quest_chest') at('chest.creak', e.x, e.y, 0.8);
        if (g > 0 && (friend(e.owner) || (target && friend(target.owner)))) meter.add((Math.min(40, e.dmg) / 20) * g * (target?.owner === slot ? 1.5 : 1), now);
        return;
      }
      case 'projectile': {
        const p = sim.state.projectiles.findLast((q) => q.id === e.id);
        if (p) at(SHOT[p.kind], p.x, p.y, 1, 0.08);
        return;
      }
      case 'ability': {
        const src = sim.unit(e.src), caster = src ? UNITS[src.type]?.race : null, def = ABILITIES[e.ability];
        if (!def) return;
        const power = POWER[e.ability];
        if (power) { at(power, e.x, e.y, src && src.hero && friend(src.owner) ? 1 : 0.8); return; }
        if (e.ability === 'beast_roar') { at(VOICE[src?.type ?? ''] ?? 'beast.roar', e.x, e.y); return; }
        if (e.ability === 'fire_breath') { at('dragon.roar', e.x, e.y, 0.8); at('shoot.fire', e.x, e.y); return; }
        if (e.ability === 'ground_slam' || e.ability === 'stomp') { at('hit.siege', e.x, e.y, 0.8); return; }
        if (e.ability === 'wail') { at('spell.undead', e.x, e.y, 0.7, 0, 1.6); return; }
        const kind = effectSound(def.effect);
        if (kind) at(kind, e.x, e.y, 0.75);
        if (caster && def.effect.k !== 'charge') at(SCHOOL[caster], e.x, e.y, 0.22, 0.05, 1.3);
        return;
      }
      case 'spell': {
        const s = SPELLS[e.spell];
        if (!s) return;
        // Un sort lancé par le joueur s'entend toujours ; celui des autres, seulement s'il est à portée d'oreille.
        const mine = e.slot === slot, layer = effectSound(s.effect);
        if (mine) audio.sfx(SCHOOL[s.race], { gain: 0.8 }); else at(SCHOOL[s.race], e.x, e.y);
        if (layer) at(layer, e.x, e.y, mine ? 1 : 0.85, 0, 1);
        return;
      }
      case 'heal': if (e.amount >= 12) { const u = sim.unit(e.dst); if (u) at('heal', u.x, u.y, 0.5); } return;
      case 'unitDied': {
        const def = UNITS[e.type];
        if (def?.titan) { at('titan.fall', e.x, e.y); return; }
        if (e.type === 'blank_boss') { at('blank.end', e.x, e.y); return; }
        if (e.type.startsWith('blank_')) { at(e.type === 'blank_eraser' ? 'blank.rub' : 'blank.pop', e.x, e.y, 1, 0.05, e.type === 'blank_eraser' ? 1.2 : 1); return; }
        if (e.type === 'ink_boss' || e.type.startsWith('leg_')) { at(e.type === 'ink_boss' ? 'ink.end' : 'beast.fall', e.x, e.y); return; }
        if (e.type.startsWith('ink_')) { at('ink.splat', e.x, e.y, 1, 0.05, e.type === 'ink_scribe' ? 0.8 : 1); return; }
        if (def?.role === 'hero') at('hero.die', e.x, e.y); else at('unit.die', e.x, e.y, 0.9, 0.05, def && def.radius > 0.5 ? 0.72 : 1);
        if (def?.role === 'monster' && def.radius >= 0.6) at('monster.growl', e.x, e.y, 0.9);
        return;
      }
      case 'unitSpawned': {
        const u = sim.unit(e.id), def = UNITS[e.type];
        if (!u || !def) return;
        // L'alerte porte le réveil d'un colosse partout ; ici, seulement l'instant où il touche terre.
        if (def.titan) { window.setTimeout(() => { if (!over) at('beast.land', u.x, u.y, 1, 0, 0.8); }, LANDING_MS); return; }
        if (e.type === 'blank_boss') { at('blank.arrive', u.x, u.y); return; }
        if (e.type.startsWith('blank_')) { at('blank.pop', u.x, u.y, 0.5, 0.2, 0.9); return; }
        const voice = VOICE[e.type];
        if (voice) { at('beast.land', u.x, u.y, e.type === 'ink_boss' ? 0.7 : 1); window.setTimeout(() => { if (!over) at(voice, u.x, u.y); }, 900); return; }
        if (e.type.startsWith('ink_')) { at('ink.splat', u.x, u.y, 0.5, 0.2, 0.8); return; }
        if (e.type === 'mon_dragon') at('dragon.roar', u.x, u.y); else if (def.role === 'monster') at('monster.growl', u.x, u.y, 0.35, 0.2, def.radius < 0.3 ? 1.9 : 1.2); else if (def.role === 'hero' || def.role === 'summon') at('unit.spawn', u.x, u.y);
        return;
      }
      case 'buildingPlaced': if (e.owner === slot) { audio.sfx('build.place'); return; } place(e.id, 'build.place'); return;
      case 'buildingDone': place(e.id, 'build.done'); return;
      case 'buildingUpgraded': place(e.id, 'build.upgrade'); return;
      case 'buildingDestroyed':
        if (e.type === 'quest_altar') return;
        if (e.type === 'quest_chest') { at('chest.burst', e.x, e.y); return; }
        if (e.type === 'lair_inkwell') at('ink.wave', e.x, e.y); else if (e.type === 'lair_pencase') at('blank.sweep', e.x, e.y);
        // Effacé, pas démoli : la gomme couvre l'écroulement.
        if (blank && e.killer < 0 && e.owner >= 0) { at('blank.rub', e.x, e.y); at('build.collapse', e.x, e.y, 0.35, 0, 1.2); if (friend(e.owner)) meter.add(6, now); return; }
        at('build.collapse', e.x, e.y, 1, 0, (BUILDINGS[e.type]?.size ?? 2) >= 4 ? 0.8 : 1); if (friend(e.owner)) meter.add(6, now); return;
      case 'gold': if (e.slot === slot) at(e.amount >= 120 ? 'coin.big' : 'coin.small', e.x, e.y, 0.85, 0.05); return;
      case 'levelUp': { const u = sim.unit(e.id); if (u) at('levelup', u.x, u.y, u.owner === slot ? 1 : 0.4); return; }
      case 'speech': { const u = sim.unit(e.id); if (u) at('bubble', u.x, u.y); return; }
      case 'flagPlaced': if (e.slot === slot) audio.sfx('flag.place'); return;
      case 'flagDone': if (e.slot === slot) at('flag.done', e.x, e.y); return;
      case 'alert': if (e.slot === slot) alert(e.kind); return;
      case 'ping': if (friend(e.slot)) audio.sfx('ping'); return;
      case 'gift': if (e.to === slot) alert('gift'); return;
      case 'rejected': if (e.slot === slot) audio.sfx('ui.error'); return;
      case 'edictDone': if (e.slot === slot) audio.sfx('edict'); return;
      case 'itemGained': if (e.item && e.slot === slot) audio.sfx('item.gain'); return;
      case 'itemGiven': { const u = sim.unit(e.hero); if (e.slot === slot) audio.sfx('item.take', { delay: 0.35 }); else if (u) at('item.take', u.x, u.y, 0.7); return; }
      case 'itemDropped': at('item.drop', e.x, e.y); return;
      case 'itemReturned': if (e.slot === slot) audio.sfx('item.return'); else at('item.return', e.x, e.y, 0.8); return;
      case 'rebirth': at('rebirth', e.x, e.y); return;
      case 'questStarted': audio.sfx('quest.start'); return;
      case 'questEnded': if (e.slot >= 0 && friend(e.slot)) audio.sfx('quest.win'); return;
      case 'objective': if (e.status === 'done') audio.sfx('quest.win'); else if (e.status === 'failed') audio.sfx('quest.lost'); return;
      case 'eliminated': if (e.slot !== slot) audio.sfx('alert.info'); return;
      default: return;
    }
  };
  const place = (id: number, name: SfxName): void => {
    const b = session.sim.building(id), s = b ? (BUILDINGS[b.type]?.size ?? 2) / 2 : 0;
    if (b) at(name, b.x + s, b.y + s);
  };

  /** Coups de marteau : un chantier visible qui avance s'entend, une amélioration aussi, plus doucement. */
  const hammer = (): void => {
    for (const b of session.sim.state.buildings) {
      if (b.progress >= 1) {
        sites.delete(b.id);
        if (b.queue[0]?.kind === 'upgrade' && Math.random() < 0.35) { const s = (BUILDINGS[b.type]?.size ?? 2) / 2; at('build.hammer', b.x + s, b.y + s, 0.55, 0.15); }
        continue;
      }
      const before = sites.get(b.id) ?? b.progress;
      sites.set(b.id, b.progress);
      if (b.progress > before && Math.random() < 0.55) { const s = (BUILDINGS[b.type]?.size ?? 2) / 2; at('build.hammer', b.x + s, b.y + s, 0.9, 0.15); }
    }
  };

  /** Pas de colosse : même cadence que la marionnette, posés à l'heure juste entre deux relevés. */
  const march = (): void => {
    const now = performance.now();
    for (const u of session.sim.state.units) {
      if (!UNITS[u.type]!.titan || u.inside !== 0) continue;
      const speed = Math.hypot(u.x - u.px, u.y - u.py) * 10;
      if (speed < 0.35 || speed > 6) { strides.delete(u.id); continue; }
      let next = strides.get(u.id) ?? now + 200;
      if (next < now + 260) { at('titan.step', u.x, u.y, 0.9, 0, 1, Math.max(0, next - now) / 1000); next = Math.max(now, next) + STRIDE_MS / speed; }
      strides.set(u.id, next);
    }
  };

  /** Grand adversaire dans le champ de la caméra : une bête aux prises avec quelqu'un, ou un colosse ennemi, qui n'a pas besoin de frapper pour faire peur. */
  const brawling = (u: Unit): boolean => {
    const foe = UNITS[u.type]!.titan === true && !friend(u.owner);
    if (!(u.type in VOICE || foe) || u.hp <= 0 || !(foe || session.sim.state.tick - u.hurtAt < 50 || u.activity === 'fight') || !seen(u.x, u.y)) return false;
    const c = view.camera;
    return hear(u.x - c.x, u.y - c.y, hx, hy, c.zoom).gain > 0.25;
  };

  undo.push(session.onEvents((events) => { for (const e of events) handle(e); }));
  undo.push(session.uiTick.subscribe(() => {
    refreshEar();
    if (over || session.paused.peek()) return;
    hammer(); march();
    const now = performance.now(), fight = meter.update(now), big = session.sim.state.units.find(brawling);
    if (big) theme = big.type === 'blank_boss' ? 'blank' : 'boss';
    const want: MusicId = colossus.update(big !== undefined, now) ? theme : fight ? battle : calm;
    if (audio.currentMusic !== want) audio.playMusic(want, want === calm ? 4 : 1.2);
  }));
  undo.push(session.result.subscribe((r) => {
    if (!r) {
      // Fausse fin, démentie par l'hôte : la partie reprend, sa musique et son ambiance aussi.
      if (over) { over = false; audio.effects.startAmbience(session.sim.map.biome); audio.playMusic(calm, 2); }
      return;
    }
    if (over) return;
    over = true;
    audio.effects.stopAmbience();
    audio.stopMusic(0.6);
    audio.sfx(r.won ? 'victory' : 'defeat');
    window.setTimeout(() => { if (over) audio.autoVoice(race, r.won ? 'victory' : 'defeat', Math.floor(Math.random() * 3)); }, 2600);
    window.setTimeout(() => { if (over && audio.currentMusic === null) audio.playMusic(r.won ? 'victory' : 'defeat', 2); }, 2400);
  }));
  audio.playMusic(calm, 3);
  audio.effects.startAmbience(session.sim.map.biome);
  if (session.sim.state.tick < 50) welcome = window.setTimeout(() => { audio.autoVoice(race, 'welcome', Math.floor(Math.random() * 3)); }, 1400);

  return {
    dispose(): void {
      over = false;
      window.clearTimeout(welcome);
      for (const u of undo) u();
      audio.effects.stopAmbience();
      audio.stopVoice();
      // Si le menu a déjà lancé sa musique, on n'y touche pas.
      const cur = audio.currentMusic;
      if (cur === calm || cur === battle || cur === 'boss' || cur === 'blank' || cur === 'victory' || cur === 'defeat') audio.stopMusic(1.5);
    },
  };
}
