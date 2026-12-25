/** Sorts : chacun est estimé en or (un PV sauvé ou retiré vaut à peu près une pièce) et lancé s'il rapporte plus qu'il ne coûte. */
import { BUILDINGS, SPELLS, SPELLS_BY_RACE } from '../sim/content/index.ts';
import { bMaxHp } from '../sim/systems/stats.ts';
import type { Building, SpellDef, Unit } from '../sim/types.ts';
import type { Alarm } from './guard.ts';
import { bCx, bCy, dist, roleOf, strength, unitDef, type Realm } from './realm.ts';
import { knowsFoe } from './scout.ts';

interface Aim { v: number; x: number; y: number; target: number }
/** Mêlées en cours : les nôtres engagés, les ennemis à leur contact, les murs ennemis qu'on assiège. */
interface Fray { friends: Unit[]; foes: Unit[]; walls: Building[]; foePower: number; travellers: Unit[] }
const NOTHING: Aim = { v: 0, x: 0, y: 0, target: 0 };
/** Rendement exigé (valeur / coût) et pause entre deux sorts, selon le talent. */
const YIELD = [99, 1.9, 1.5, 1.05], PAUSE = [0, 260, 70, 0];

const price = (r: Realm, sp: SpellDef): number => r.sim.priceOf(r.slot, 'spell', sp.id);

function gather(r: Realm): Fray {
  const all = [...r.heroes, ...r.allyHeroes].filter((u) => u.inside === 0), hostile = [...r.foes, ...r.beasts];
  const friends = all.filter((u) => r.tick - u.hurtAt < 40 || u.activity === 'fight' || ((u.activity === 'flagAttack' || u.activity === 'raid') && hostile.some((o) => dist(o.x, o.y, u.x, u.y) < 8)));
  const foes: Unit[] = [], walls: Building[] = [];
  let foePower = 0;
  for (const o of hostile) {
    if (!unitDef(o).attack || o.hp <= 0) continue;
    if (friends.some((u) => dist(o.x, o.y, u.x, u.y) < 8) || r.mine.some((b) => r.tick - b.hurtAt < 40 && dist(o.x, o.y, bCx(b), bCy(b)) < 9)) { foes.push(o); foePower += strength(o); }
  }
  for (const b of r.state.buildings) {
    if (b.hp <= 0 || r.tick - b.hurtAt > 40 || (b.owner >= 0 && r.sim.isAlly(b.owner, r.slot)) || r.sight(bCx(b), bCy(b)) !== 2) continue;
    walls.push(b);
  }
  return { friends, foes, walls, foePower, travellers: all.filter((u) => u.owner === r.slot && (u.activity === 'flagAttack' || u.activity === 'defendHome') && u.dx >= 0 && dist(u.x, u.y, u.dx, u.dy) > 10) };
}

export function enchant(r: Realm, a: Alarm | null): void {
  const { prof, mem, tick } = r;
  if (prof.magic === 0 || tick - mem.castAt < PAUSE[prof.magic]!) return;
  const ready = SPELLS_BY_RACE[r.me.race].map((id) => SPELLS[id]!).filter((sp) => price(r, sp) <= r.gold && r.sim.canCast(r.slot, sp.id).ok && (prof.magic > 1 || sp.sanctum === 0));
  if (ready.length === 0) return;
  if (seek(r, ready)) return;
  const f = gather(r);
  if (f.friends.length === 0 && f.foes.length === 0 && f.travellers.length < 4) return;
  // Un trésor plein ne sert à rien en pleine bataille : on devient moins regardant.
  const wealth = 1 + Math.min(1, Math.max(0, r.gold - 600) / 2500);
  let best: SpellDef | undefined, at = NOTHING, score = YIELD[prof.magic]! * r.w.yield;
  for (const sp of ready) {
    const m = appraise(r, sp, f, a), s = (m.v / price(r, sp)) * wealth;
    if (s > score && r.sim.canCastAt(r.slot, sp.id, m.x, m.y, m.target).ok) { score = s; best = sp; at = m; }
  }
  if (!best) return;
  mem.castAt = tick;
  r.order({ t: 'cast', spell: best.id, x: at.x, y: at.y, target: at.target }, price(r, best));
}

/** Point où la somme des valeurs à portée est la plus forte, en ne visant que le centre d'une unité. */
function spread(units: readonly Unit[], radius: number, worth: (u: Unit) => number): Aim {
  let best = NOTHING;
  const w = units.map(worth);
  for (let i = 0; i < units.length; i++) {
    const c = units[i]!;
    let v = 0;
    for (let j = 0; j < units.length; j++) if (w[j]! > 0 && dist(units[j]!.x, units[j]!.y, c.x, c.y) <= radius) v += w[j]!;
    if (v > best.v) best = { v, x: c.x, y: c.y, target: 0 };
  }
  return best;
}
/** Ajoute à une visée la valeur des murs ennemis pris dans la zone ; si les murs seuls valent mieux, on les vise. */
function withWalls(f: Fray, at: Aim, radius: number, worth: (b: Building) => number): Aim {
  let best = at;
  const sum = (x: number, y: number): number => {
    let v = 0;
    for (const b of f.walls) { const n = BUILDINGS[b.type]!.size / 2; if (Math.max(0, dist(bCx(b), bCy(b), x, y) - n) <= radius) v += worth(b); }
    return v;
  };
  if (at.v > 0) best = { ...at, v: at.v + sum(at.x, at.y) };
  for (const b of f.walls) { const v = sum(bCx(b), bCy(b)); if (v > best.v) best = { v, x: bCx(b), y: bCy(b), target: 0 }; }
  return best;
}
const soaked = (u: Unit, amount: number, magic: boolean): number => {
  const d = unitDef(u), arm = magic ? d.resist : d.armor + (u.hero ? u.hero.armor * 3 : 0), hit = (amount * 100) / (100 + 6 * arm);
  return Math.min(u.hp, hit) * (u.hero ? (hit >= u.hp ? 2.2 : 1.1) : u.owner >= 0 ? 0.7 : 0.45);
};
const wallWorth = (b: Building, amount: number): number => Math.min(b.hp, amount) * (roleOf(b.type) === 'palace' ? 0.8 : 0.45);

/** Effet du sort, édits compris. */
function boosted(r: Realm, sp: SpellDef): SpellDef['effect'] {
  const e = sp.effect, k = r.sim.realmMod(r.slot, 'spellPower');
  return k === 1 ? e : e.k === 'heal' || e.k === 'damage' || e.k === 'repair' ? { ...e, amount: e.amount * k } : e.k === 'zone' && e.zone !== 'fog' ? { ...e, mag: e.mag * k } : e;
}
function appraise(r: Realm, sp: SpellDef, f: Fray, a: Alarm | null): Aim {
  const e = boosted(r, sp), rad = sp.radius + r.sim.realmMod(r.slot, 'spellRadius');
  switch (e.k) {
    case 'heal': return spread(f.friends, rad, (u) => Math.min(e.amount, u.maxHp - u.hp) * (u.hp < u.maxHp * 0.45 ? 1.5 : 1));
    case 'damage': {
      if (sp.aim === 'unit') {
        let best = NOTHING;
        for (const u of f.foes) { const v = soaked(u, e.amount, e.type === 'magic') * 1.6; if (v > best.v) best = { v, x: u.x, y: u.y, target: u.id }; }
        return best;
      }
      return withWalls(f, spread(f.foes, rad, (u) => soaked(u, e.amount, e.type === 'magic')), rad, (b) => wallWorth(b, e.amount * e.vsBuilding));
    }
    case 'status': {
      const secs = e.ticks / 10;
      if (e.on === 'enemy') return spread(f.foes, rad, (u) => (f.friends.length < 2 ? 0 : strength(u) * 0.25 * secs * (e.status === 'curse' ? e.mag * 1.5 : 1.1)));
      if (e.status === 'haste') return spread(f.travellers, rad, () => 34);
      if (e.status === 'shield') { const each = (f.foePower * 0.2 * e.mag * secs) / Math.max(3, f.friends.length); return spread(f.friends, rad, () => each); }
      return f.foes.length + f.walls.length === 0 ? NOTHING : spread(f.friends, rad, (u) => strength(u) * 0.2 * e.mag * secs);
    }
    case 'zone': {
      const secs = e.ticks / 10;
      if (e.zone === 'heal') return spread(f.friends, rad, (u) => Math.min(e.mag * secs * 0.7, u.maxHp - u.hp) * (u.hp < u.maxHp * 0.45 ? 1.5 : 1.1));
      if (e.zone === 'fog') return f.foePower < 180 ? NOTHING : spread(f.friends, rad, (u) => (u.hp < u.maxHp * 0.5 ? 75 : 30));
      const magic = e.zone === 'plague', dmg = e.mag * (e.zone === 'quake' ? 0.4 : 1) * secs * 0.65;
      const at = spread(f.foes, rad, (u) => soaked(u, dmg, magic) * (magic ? 1 : 1.25));
      return magic || e.zone === 'quake' ? withWalls(f, at, rad, (b) => wallWorth(b, e.mag * secs * (magic ? 0.35 : 0.8))) : at;
    }
    case 'summon': {
      // Des renforts là où ça chauffe : devant les murs assiégés, ou à la porte qu'on nous défonce.
      const heat = Math.min(1, f.foePower / 320), wall = f.walls.find((b) => b.owner >= 0);
      if (a && a.own && a.threat > 150) return { v: sp.cost * (0.9 + heat), x: bCx(a.b) + 0.5, y: bCy(a.b) + BUILDINGS[a.b.type]!.size / 2 + 1, target: 0 };
      const lead = f.friends[0];
      if (!lead || (!wall && heat < 0.7)) return NOTHING;
      return { v: sp.cost * (0.55 + heat * 0.8 + (wall ? 0.4 : 0)), x: lead.x, y: lead.y, target: 0 };
    }
    case 'raise': {
      let best = NOTHING;
      if (f.foes.length === 0) return best;
      for (const u of f.friends) {
        let n = 0;
        for (const c of r.state.corpses) if (dist(c.x, c.y, u.x, u.y) <= rad) n++;
        const v = Math.min(e.max, n) * 62;
        if (v > best.v) best = { v, x: u.x, y: u.y, target: 0 };
      }
      return best;
    }
    case 'repair': {
      let best = NOTHING;
      for (const b of r.mine) {
        const lost = bMaxHp(b) - b.hp;
        if (b.progress < 1 || r.tick - b.hurtAt > 50 || lost < e.amount * 0.8 || b.hp > bMaxHp(b) * 0.7) continue;
        const v = e.amount * (roleOf(b.type) === 'palace' ? 1 : 0.55);
        if (v > best.v) best = { v, x: bCx(b), y: bCy(b), target: b.id };
      }
      return best;
    }
    case 'recall': {
      // Le palais brûle et la troupe est au loin.
      if (!a || !a.own || roleOf(a.b.type) !== 'palace' || a.threat < a.help * 1.3) return NOTHING;
      return spread(r.heroes.filter((u) => u.inside === 0 && r.fit(u) && dist(u.x, u.y, bCx(r.palace), bCy(r.palace)) > 25), rad, () => 130);
    }
    case 'reveal': return NOTHING;
  }
}

/** Œil magique : l'ennemi reste introuvable, on regarde en face de chez nous, là où logiquement il se cache. */
function seek(r: Realm, ready: readonly SpellDef[]): boolean {
  const sp = ready.find((s) => s.effect.k === 'reveal');
  if (!sp || r.prof.magic < 2 || r.tick < 2400 || r.gold < 420 || knowsFoe(r)) return false;
  const { w, h } = r.map, px = bCx(r.palace), py = bCy(r.palace);
  for (const [x, y] of [[w - px, h - py], [w - px, py], [px, h - py], [w - py, px], [py, h - px], [w / 2, h / 2]] as const) {
    if (r.sight(x, y) !== 0) continue;
    r.mem.castAt = r.tick;
    r.order({ t: 'cast', spell: sp.id, x, y, target: 0 }, price(r, sp));
    return true;
  }
  return false;
}
