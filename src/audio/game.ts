/** Traduit une partie en sons : événements de la simulation, caméra, chantiers visibles, intensité des combats. */
import type { MusicId } from '../assets/catalog.ts';
import type { GameSession, GameView } from '../game/contracts.ts';
import { ABILITIES, BUILDINGS, SPELLS, UNITS } from '../sim/content/index.ts';
import type { AbilityDef, AlertKind, DamageType, ProjectileKind, RaceId, SimEvent, Slot, SpellDef } from '../sim/types.ts';
import { audio } from './core.ts';
import { BattleMeter, hear } from './gates.ts';
import type { SfxName } from './recipes.ts';

const SHOT: Record<ProjectileKind, SfxName> = {
  arrow: 'shoot.arrow', bolt: 'shoot.bolt', leaf: 'shoot.leaf', bone: 'shoot.bone', cannonball: 'shoot.cannon', magic: 'shoot.magic', fireball: 'shoot.fire', rune: 'shoot.rune',
};
const HIT: Record<DamageType, SfxName> = { blade: 'hit.blade', pierce: 'hit.pierce', blunt: 'hit.blunt', magic: 'hit.magic', siege: 'hit.siege' };
/** Jingle et délai minimum (ms) avant de le rejouer pour une même nature d'alerte. */
const ALERT: Record<AlertKind, { sfx: SfxName; every: number }> = {
  palaceAttacked: { sfx: 'alert.danger', every: 12000 }, monsterRaid: { sfx: 'alert.danger', every: 12000 },
  buildingAttacked: { sfx: 'alert.bad', every: 12000 }, allyAttacked: { sfx: 'alert.bad', every: 15000 },
  heroDied: { sfx: 'alert.bad', every: 4000 }, collectorKilled: { sfx: 'alert.bad', every: 4000 },
  edictDone: { sfx: 'research', every: 0 }, itemGained: { sfx: 'levelup', every: 0 }, itemDropped: { sfx: 'alert.info', every: 2000 },
  questStarted: { sfx: 'alert.info', every: 0 }, questLost: { sfx: 'alert.bad', every: 0 },
  notEnoughGold: { sfx: 'ui.error', every: 800 }, enemySighted: { sfx: 'alert.info', every: 20000 },
  recruitDone: { sfx: 'alert.info', every: 2500 }, buildDone: { sfx: 'alert.good', every: 2500 }, upgradeDone: { sfx: 'alert.good', every: 2500 },
  flagDone: { sfx: 'alert.good', every: 2500 }, resurrectDone: { sfx: 'alert.good', every: 2500 }, researchDone: { sfx: 'research', every: 1500 },
  gift: { sfx: 'gift', every: 1500 },
};
const SCHOOL: Record<RaceId, SfxName> = { human: 'spell.human', elf: 'spell.elf', dwarf: 'spell.dwarf', undead: 'spell.undead' };
/** Deuxième couche d'un sort ou d'une capacité, selon ce qu'il fait. */
function effectSound(e: SpellDef['effect'] | AbilityDef['effect']): SfxName | null {
  switch (e.k) {
    case 'damage': return 'fx.boom';
    case 'heal': case 'repair': return 'heal';
    case 'summon': case 'raise': case 'recall': return 'fx.summon';
    case 'charge': return 'hit.blunt';
    case 'drain': return 'fx.debuff';
    case 'status': return e.on === 'enemy' ? 'fx.debuff' : 'fx.buff';
    case 'zone': return e.zone === 'quake' ? 'fx.boom' : e.zone === 'plague' || e.zone === 'thorns' ? 'fx.debuff' : 'fx.buff';
    case 'reveal': return null;
  }
}

export function createGameAudio(session: GameSession, view: GameView): { dispose(): void } {
  const slot = session.localSlot, me = session.sim.player(slot), race = me.race, team = me.team;
  const calm: MusicId = `${race}_calm`, battle: MusicId = `${race}_battle`;
  const meter = new BattleMeter(), lastAlert = new Map<string, number>(), sites = new Map<number, number>(), undo: (() => void)[] = [];
  let hx = 14, hy = 9, over = false, welcome = 0;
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
  const at = (name: SfxName, x: number, y: number, gain = 1, spread = 0, rate = 1): number => {
    if (!seen(x, y)) return 0;
    const c = view.camera, h = hear(x - c.x, y - c.y, hx, hy, c.zoom);
    if (h.gain > 0.02) audio.sfx(name, { gain: gain * h.gain, pan: h.pan, rate, ...(spread ? { delay: Math.random() * spread } : {}) });
    return h.gain;
  };

  const alert = (kind: AlertKind): void => {
    const a = ALERT[kind], now = performance.now();
    if (now - (lastAlert.get(kind) ?? -1e9) < a.every) return;
    lastAlert.set(kind, now);
    audio.sfx(a.sfx);
    audio.autoVoice(race, kind, Math.floor(Math.random() * 3));
  };

  const handle = (e: SimEvent): void => {
    const sim = session.sim, now = performance.now();
    switch (e.t) {
      case 'hit': {
        const target = sim.building(e.dst), big = e.dmgType === 'siege';
        const g = at(target && !big ? 'hit.wall' : HIT[e.dmgType], e.x, e.y, 0.55 + Math.min(0.45, e.dmg / 50), 0.09, big ? 1 : e.dmg > 25 ? 0.88 : 1);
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
        if (def?.role === 'hero') at('hero.die', e.x, e.y); else at('unit.die', e.x, e.y, 0.9, 0.05, def && def.radius > 0.5 ? 0.72 : 1);
        if (def?.role === 'monster' && def.radius >= 0.6) at('monster.growl', e.x, e.y, 0.9);
        return;
      }
      case 'unitSpawned': {
        const u = sim.unit(e.id), def = UNITS[e.type];
        if (!u || !def) return;
        if (e.type === 'mon_dragon') at('dragon.roar', u.x, u.y); else if (def.role === 'monster') at('monster.growl', u.x, u.y, 0.35, 0.2, def.radius < 0.3 ? 1.9 : 1.2); else if (def.role === 'hero' || def.role === 'summon') at('unit.spawn', u.x, u.y);
        return;
      }
      case 'buildingPlaced': if (e.owner === slot) { audio.sfx('build.place'); return; } place(e.id, 'build.place'); return;
      case 'buildingDone': place(e.id, 'build.done'); return;
      case 'buildingUpgraded': place(e.id, 'build.upgrade'); return;
      case 'buildingDestroyed': at('build.collapse', e.x, e.y, 1, 0, (BUILDINGS[e.type]?.size ?? 2) >= 4 ? 0.8 : 1); if (friend(e.owner)) meter.add(6, now); return;
      case 'gold': if (e.slot === slot) at(e.amount >= 120 ? 'coin.big' : 'coin.small', e.x, e.y, 0.85, 0.05); return;
      case 'levelUp': { const u = sim.unit(e.id); if (u) at('levelup', u.x, u.y, u.owner === slot ? 1 : 0.4); return; }
      case 'speech': { const u = sim.unit(e.id); if (u) at('bubble', u.x, u.y); return; }
      case 'flagPlaced': if (e.slot === slot) audio.sfx('flag.place'); return;
      case 'flagDone': if (e.slot === slot) at('flag.done', e.x, e.y); return;
      case 'alert': if (e.slot === slot) alert(e.kind); return;
      case 'ping': if (friend(e.slot)) audio.sfx('ping'); return;
      case 'gift': if (e.to === slot) alert('gift'); return;
      case 'rejected': if (e.slot === slot) audio.sfx('ui.error'); return;
      case 'eliminated': if (e.slot !== slot) audio.sfx('alert.info'); return;
      default: return;
    }
  };
  const place = (id: number, name: SfxName): void => {
    const b = session.sim.building(id), s = b ? (BUILDINGS[b.type]?.size ?? 2) / 2 : 0;
    if (b) at(name, b.x + s, b.y + s);
  };

  /** Coups de marteau : un chantier visible qui avance s'entend. */
  const hammer = (): void => {
    for (const b of session.sim.state.buildings) {
      if (b.progress >= 1) { sites.delete(b.id); continue; }
      const before = sites.get(b.id) ?? b.progress;
      sites.set(b.id, b.progress);
      if (b.progress > before && Math.random() < 0.55) { const s = (BUILDINGS[b.type]?.size ?? 2) / 2; at('build.hammer', b.x + s, b.y + s, 0.9, 0.15); }
    }
  };

  undo.push(session.onEvents((events) => { for (const e of events) handle(e); }));
  undo.push(session.uiTick.subscribe(() => {
    refreshEar();
    if (over || session.paused.peek()) return;
    hammer();
    const want = meter.update(performance.now()) ? battle : calm;
    if (audio.currentMusic !== want) audio.playMusic(want, want === battle ? 1.2 : 4);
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
      if (cur === calm || cur === battle || cur === 'victory' || cur === 'defeat') audio.stopMusic(1.5);
    },
  };
}
