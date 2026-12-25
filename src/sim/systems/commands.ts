/** Application des ordres : validation, paiement, effet. Un ordre venu du réseau peut contenir n'importe quoi. */
import type { Verdict } from '../api.ts';
import { BUILDINGS, RESEARCH, RULES, UNITS } from '../content/index.ts';
import { NEUTRAL, type BotConfig, type Building, type Command, type Flag, type ModKey, type QueueItem, type Slot } from '../types.ts';
import { destroyBuilding, eliminate } from './death.ts';
import { withdraw } from './flags.ts';
import { canEdict, cancelEdict, startEdict } from './legends.ts';
import { realmMod } from './mods.ts';
import { halt } from './move.ts';
import { idleRival, placementOf } from './placement.ts';
import { canMaster, master } from './mastery.ts';
import { canGive, giveItem } from './relics.ts';
import { canBuild, canCastAt, canFlag, canRecruit, canResearch, canResurrect, canUpgrade, flagLike, no, priceOf, resurrectCost, resurrectSite } from './rules.ts';
import { castSpell, spellDef } from './spells.ts';
import { bCx, bCy, bDef, razeRefund } from './stats.ts';
import type { World } from './world.ts';

const OK: Verdict = { ok: true };
const isInt = (n: unknown): n is number => typeof n === 'number' && Number.isInteger(n);

export function runCommand(w: World, slot: Slot, cmd: Command): Verdict {
  if (!isInt(slot) || !w.s.players[slot] || typeof cmd !== 'object' || cmd === null) return no('invalid');
  const v = apply(w, slot, cmd);
  if (!v.ok) {
    w.emit({ t: 'rejected', slot, reason: v.reason });
    if (v.reason === 'gold') w.alert(slot, 'notEnoughGold', -1, -1, cmd.t, 30);
  }
  return v;
}

function enqueue(w: World, b: Building, kind: QueueItem['kind'], what: string, cost: number, ticks: number): Verdict {
  w.spend(b.owner, cost);
  b.queue.push({ kind, what, ticksLeft: ticks, ticksTotal: ticks, paid: cost });
  return OK;
}

/** Durée réelle, édits compris. */
const lasts = (w: World, slot: Slot, ticks: number, k: ModKey, who: string): number => Math.max(1, Math.round(ticks * realmMod(w, slot, k, who)));

function apply(w: World, slot: Slot, c: Command): Verdict {
  const p = w.player(slot);
  if (c.t === 'ping') {
    if (!Number.isFinite(c.x) || !Number.isFinite(c.y)) return no('invalid');
    w.emit({ t: 'ping', slot, x: c.x, y: c.y });
    return OK;
  }
  if (c.t === 'setBot') return setBot(w, slot, c.bot);
  if (!p.alive) return no('invalid');
  switch (c.t) {
    case 'build': return build(w, slot, c.type, c.x, c.y);
    case 'demolish': return demolish(w, slot, c.id);
    case 'upgrade': {
      const v = canUpgrade(w, slot, c.id);
      if (!v.ok) return v;
      const b = w.buildings.get(c.id)!, d = bDef(b);
      return enqueue(w, b, 'upgrade', '', priceOf(w, slot, 'upgrade', b.type, b.level), lasts(w, slot, d.upgrades[b.level - 1]!.ticks, 'buildTime', d.role));
    }
    case 'recruit': {
      const v = canRecruit(w, slot, c.id);
      if (!v.ok) return v;
      const b = w.buildings.get(c.id)!, d = UNITS[bDef(b).recruits!]!;
      return enqueue(w, b, 'recruit', d.id, priceOf(w, slot, 'recruit', d.id), lasts(w, slot, d.recruitTicks ?? 100, 'recruitTime', d.id));
    }
    case 'research': {
      const v = canResearch(w, slot, c.id, c.what);
      if (!v.ok) return v;
      const r = RESEARCH[c.what]!;
      return enqueue(w, w.buildings.get(c.id)!, 'research', r.id, r.cost, r.ticks);
    }
    case 'cancel': {
      const b = w.buildings.get(c.id);
      if (!b || b.owner !== slot || !isInt(c.index) || !b.queue[c.index]) return no('invalid');
      w.refund(slot, b.queue.splice(c.index, 1)[0]!.paid);
      return OK;
    }
    case 'resurrect': {
      const v = canResurrect(w, slot, c.hero);
      if (!v.ok) return v;
      const type = p.dead.find((o) => o.id === c.hero)!.type;
      return enqueue(w, resurrectSite(w, slot)!, 'resurrect', String(c.hero), resurrectCost(w, slot, c.hero), lasts(w, slot, RULES.resurrectTicks, 'resTime', type));
    }
    case 'cast': {
      const v = canCastAt(w, slot, c.spell, c.x, c.y, c.target);
      if (!v.ok) return v;
      const sp = spellDef(c.spell)!;
      w.spend(slot, priceOf(w, slot, 'spell', sp.id));
      p.spellReady[sp.id] = w.tick + lasts(w, slot, sp.cooldown, 'spellCooldown', sp.id);
      p.stats.spellsCast++;
      castSpell(w, slot, sp, c.x, c.y, c.target);
      return OK;
    }
    case 'flag': return placeFlag(w, slot, c);
    case 'flagAdd': {
      const f = w.flags.get(c.id);
      if (!f || f.owner !== slot || !isInt(c.gold) || c.gold <= 0 || f.gold + c.gold > RULES.flagMax) return no('invalid');
      if (p.gold < c.gold) return no('gold');
      w.spend(slot, c.gold); f.gold += c.gold;
      return OK;
    }
    case 'flagRemove': {
      const f = w.flags.get(c.id);
      if (!f || f.owner !== slot) return no('invalid');
      withdraw(w, f);
      return OK;
    }
    case 'gift': {
      const to = isInt(c.to) ? w.s.players[c.to] : undefined;
      if (!to || c.to === slot || !to.alive || !w.ally(slot, c.to) || !isInt(c.gold) || c.gold <= 0) return no('invalid');
      if (p.gold < c.gold) return no('gold');
      p.gold -= c.gold; to.gold += c.gold;
      w.emit({ t: 'gift', from: slot, to: c.to, gold: c.gold });
      const h = w.palace(c.to);
      w.alert(c.to, 'gift', h ? bCx(h) : 0, h ? bCy(h) : 0, String(slot));
      return OK;
    }
    case 'edict': {
      const v = canEdict(w, slot, c.id);
      if (v.ok) startEdict(w, slot, c.id);
      return v;
    }
    case 'edictCancel': return cancelEdict(w, slot);
    case 'mastery': {
      const v = canMaster(w, slot, c.hero, c.pick);
      if (v.ok) master(w, w.units.get(c.hero)!, c.pick);
      return v;
    }
    case 'giveItem': {
      const v = canGive(w, slot, c.item, c.hero);
      if (v.ok) giveItem(w, slot, c.item, c.hero);
      return v;
    }
    case 'surrender': {
      const h = w.palace(slot);
      if (h) destroyBuilding(w, h, NEUTRAL, 0, true);
      eliminate(w, slot, NEUTRAL);
      return OK;
    }
    default: return no('invalid');
  }
}

function build(w: World, slot: Slot, type: string, x: number, y: number): Verdict {
  let v = canBuild(w, slot, type);
  if (v.ok) v = placementOf(w, slot, type, x, y);
  if (!v.ok) return v;
  const d = BUILDINGS[type]!, idle = d.role === 'post' ? idleRival(w, slot, x, y) : undefined;
  if (idle) raze(w, idle);
  w.spend(slot, priceOf(w, slot, 'build', type));
  const b = w.addBuilding(type, slot, x, y, false, d.role === 'post' ? w.depositAt.get(y * w.map.w + x)! - 1 : -1);
  w.emit({ t: 'buildingPlaced', id: b.id, type, owner: slot });
  // Ceux qui flânaient sur l'emplacement cherchent un nouveau chemin.
  for (const u of w.near(x + d.size / 2, y + d.size / 2, d.size, [])) halt(u);
  return OK;
}

function demolish(w: World, slot: Slot, id: number): Verdict {
  const b = w.buildings.get(id);
  if (!b || b.owner !== slot || !bDef(b).playerBuilt) return no('invalid');
  raze(w, b);
  return OK;
}
function raze(w: World, b: Building): void {
  w.refund(b.owner, razeRefund(b));
  b.queue = [];
  destroyBuilding(w, b, NEUTRAL, 0, true);
}

function placeFlag(w: World, slot: Slot, c: Extract<Command, { t: 'flag' }>): Verdict {
  const v = canFlag(w, slot, c);
  if (!v.ok) return v;
  const target = c.kind === 'explore' ? 0 : c.target, same = flagLike(w, slot, c);
  if (same) {
    if (same.gold + c.gold > RULES.flagMax) return no('invalid', 'amount');
    w.spend(slot, c.gold); same.gold += c.gold;
    return OK;
  }
  w.spend(slot, c.gold);
  const u = w.units.get(target), b = u ? undefined : w.buildings.get(target);
  const f: Flag = {
    id: w.s.nextId++, owner: slot, kind: c.kind, x: u ? u.x : b ? bCx(b) : c.x, y: u ? u.y : b ? bCy(b) : c.y,
    target, gold: c.gold, bornAt: w.tick, shares: [],
  };
  w.s.flags.push(f);
  w.flags.set(f.id, f);
  w.emit({ t: 'flagPlaced', id: f.id, slot });
  return OK;
}

function setBot(w: World, slot: Slot, bot: BotConfig | null): Verdict {
  const p = w.player(slot);
  if (bot === null) { p.bot = null; p.botMemory = {}; return OK; }
  if (typeof bot !== 'object' || !isInt(bot.level) || bot.level < 0 || bot.level > 4) return no('invalid');
  if (bot.temperament !== 'aggressive' && bot.temperament !== 'balanced' && bot.temperament !== 'economic') return no('invalid');
  if (!p.bot) p.botMemory = {};
  p.bot = { level: bot.level, temperament: bot.temperament };
  return OK;
}
