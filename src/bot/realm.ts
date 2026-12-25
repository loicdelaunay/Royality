/** Ce qu'une IA sait à l'instant où elle réfléchit : son royaume, ses alliés, et ce que son équipe voit ou a vu. */
import type { ISim } from '../sim/api.ts';
import { BUILDINGS } from '../sim/content/index.ts';
import { bCx, bCy, buildingStrength, done, strength, unitDef } from '../sim/systems/stats.ts';
import type { Building, BuildingRole, Command, Flag, MapData, PlayerState, SimState, Slot, Unit } from '../sim/types.ts';
import { recall, type Memory, type Sighting } from './memory.ts';
import { profileOf, type Profile } from './profile.ts';
import { PLANS, skew, type RacePlan } from './plans.ts';
import { weightsOf, type Weights } from './weights.ts';

/** Délai après lequel un héros aperçu ne compte plus. */
const RIVAL_FADE = 3000;
const SCAR_FADE = 2400;

export const dist = (ax: number, ay: number, bx: number, by: number): number => Math.sqrt((ax - bx) * (ax - bx) + (ay - by) * (ay - by));
export const roleOf = (type: string): BuildingRole => BUILDINGS[type]!.role;
export const midX = (s: { type: string; x: number }): number => s.x + BUILDINGS[s.type]!.size / 2;
export const midY = (s: { type: string; y: number }): number => s.y + BUILDINGS[s.type]!.size / 2;

export class Realm {
  readonly sim: ISim;
  readonly state: SimState;
  readonly map: MapData;
  readonly slot: Slot;
  readonly team: number;
  readonly tick: number;
  readonly me: PlayerState;
  readonly mem: Memory;
  readonly prof: Profile;
  readonly plan: RacePlan;
  readonly w: Weights;
  readonly vis: Uint8Array;
  readonly palace: Building;
  /** Mes bâtiments, chantiers compris, puis ceux des alliés. */
  readonly mine: Building[] = [];
  readonly allied: Building[] = [];
  readonly heroes: Unit[] = [];
  readonly allyHeroes: Unit[] = [];
  readonly guards: Unit[] = [];
  /** Ennemis visibles en ce moment, monstres à part. */
  readonly foes: Unit[] = [];
  readonly beasts: Unit[] = [];
  readonly flags: Flag[] = [];
  readonly out: Command[] = [];
  /** Or encore disponible après les ordres déjà donnés. */
  gold: number;

  constructor(sim: ISim, slot: Slot, palace: Building) {
    const s = sim.state, p = sim.player(slot);
    this.sim = sim; this.state = s; this.map = sim.map; this.slot = slot; this.me = p; this.team = p.team; this.tick = s.tick;
    this.mem = recall(p); this.prof = profileOf(p.bot!.level, p.bot!.temperament); this.plan = this.mem.only === '' ? PLANS[p.race] : skew(PLANS[p.race], this.mem.only);
    this.w = weightsOf(p.bot!.level);
    this.vis = sim.visibility(p.team); this.palace = palace; this.gold = p.gold;
    for (const b of s.buildings) if (b.hp > 0) { if (b.owner === slot) this.mine.push(b); else if (b.owner >= 0 && sim.isAlly(b.owner, slot)) this.allied.push(b); }
    for (const u of s.units) {
      if (u.hp <= 0) continue;
      if (u.owner === slot) { if (u.hero) this.heroes.push(u); else if (unitDef(u).role === 'guard') this.guards.push(u); continue; }
      if (u.owner >= 0 && sim.isAlly(u.owner, slot)) { if (u.hero) this.allyHeroes.push(u); continue; }
      if (u.inside !== 0 || this.sight(u.x, u.y) !== 2) continue;
      (u.owner < 0 ? this.beasts : this.foes).push(u);
    }
    for (const f of s.flags) if (f.owner === slot) this.flags.push(f);
    this.remember();
  }

  sight(x: number, y: number): number {
    const tx = Math.floor(x), ty = Math.floor(y);
    return tx < 0 || ty < 0 || tx >= this.map.w || ty >= this.map.h ? 0 : this.vis[ty * this.map.w + tx]!;
  }
  /** Le bâtiment est-il au moins en partie sous nos yeux ? */
  private sees(x: number, y: number, n: number): boolean {
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) if (this.sight(x + i, y + j) === 2) return true;
    return false;
  }

  /** Met à jour les souvenirs avec ce qui est visible maintenant. */
  private remember(): void {
    const { mem, state, tick } = this;
    const index = new Map(mem.known.map((k) => [k.id, k]));
    for (const b of state.buildings) {
      if (b.hp <= 0 || (b.owner >= 0 && this.sim.isAlly(b.owner, this.slot))) continue;
      if (!this.sees(b.x, b.y, BUILDINGS[b.type]!.size)) continue;
      const k = index.get(b.id);
      if (k) { k.at = tick; k.level = b.level; } else mem.known.push({ id: b.id, type: b.type, owner: b.owner, x: b.x, y: b.y, level: b.level, at: tick });
    }
    // On n'oublie un bâtiment qu'en constatant sa disparition (ou la chute de son royaume, annoncée à tous).
    mem.known = mem.known.filter((k) => {
      if (k.owner >= 0 && (!state.players[k.owner]!.alive || this.sim.isAlly(k.owner, this.slot))) return false;
      return this.sim.building(k.id) !== undefined || !this.sees(k.x, k.y, BUILDINGS[k.type]!.size);
    });
    for (const u of this.foes) if (u.hero) mem.rivals[u.id] = [u.owner, Math.round(strength(u) / Math.max(0.3, Math.sqrt(u.hp / u.maxHp))), tick];
    for (const k of Object.keys(mem.rivals)) {
      const r = mem.rivals[k]!;
      // Disparu sous nos yeux : il est mort (ou rentré se soigner, il réapparaîtra).
      if (tick - r[2] > RIVAL_FADE || !state.players[r[0]]!.alive || (tick - r[2] < 40 && !this.sim.unit(Number(k)))) delete mem.rivals[k];
    }
    mem.shun = mem.shun.filter((s) => s[1] > tick);
    mem.scars = mem.scars.filter((s) => tick - s[2] < SCAR_FADE);
  }

  order(cmd: Command, cost = 0): void { this.out.push(cmd); this.gold += cmd.t === 'flagRemove' ? this.sim.flagRefund(cmd.id) : -cost; }

  // ───────────── Royaume ─────────────
  /** Bâtiments à moi de ce rôle, chantiers compris. */
  count(role: BuildingRole): number { let n = 0; for (const b of this.mine) if (roleOf(b.type) === role) n++; return n; }
  ready(role: BuildingRole): Building | undefined { return this.mine.find((b) => done(b) && roleOf(b.type) === role); }
  sites(): number { let n = 0; for (const b of this.mine) if (b.progress < 1 && BUILDINGS[b.type]!.playerBuilt) n++; return n; }

  /** Héros en état de se battre. */
  fit(u: Unit): boolean { return u.hp > u.maxHp * 0.5; }
  army(): number { let n = 0; for (const u of this.heroes) if (this.fit(u)) n += strength(u); return n; }

  // ───────────── Rivaux ─────────────
  enemies(): Slot[] { return this.state.players.filter((p) => p.alive && !this.sim.isAlly(p.slot, this.slot)).map((p) => p.slot); }
  knownOf(slot: Slot): Sighting[] { return this.mem.known.filter((k) => k.owner === slot); }
  /**
   * Force estimée d'un rival : les héros aperçus récemment, plus ce que cachent sans doute ses guildes.
   * Un bon stratège se fie à ce qu'il vient de voir ; un médiocre s'imagine toujours une armée au complet.
   */
  might(slot: Slot): number {
    const each = 48 * (1 + Math.min(1.1, this.tick / 16000)), sharp = this.prof.insight;
    let seen = 0, hidden = 0, guilds = 0;
    for (const k of Object.keys(this.mem.rivals)) {
      const r = this.mem.rivals[k]!, age = this.tick - r[2];
      if (r[0] === slot) seen += r[1] * (age < 600 ? 1 : 1 - ((age - 600) / (RIVAL_FADE - 600)) * 0.7);
    }
    for (const k of this.mem.known) {
      if (k.owner !== slot || !BUILDINGS[k.type]!.recruits) continue;
      guilds++;
      // Une guilde vue à l'instant n'a plus rien à cacher.
      hidden += 2.1 * each * (1 - sharp * (1 - Math.min(1, (this.tick - k.at) / 3600) * 0.6));
    }
    if (guilds === 0) {
      // Aucune guilde connue : on suppose une troupe moyenne, sauf si son palais vient d'être vu tout seul.
      const bare = this.mem.known.some((k) => k.owner === slot && roleOf(k.type) === 'palace' && this.tick - k.at < 3600);
      hidden = Math.min(6, this.tick / 1500) * each * 0.7 * (bare ? 1 - sharp * 0.7 : 1);
    }
    return seen * sharp + Math.max(seen * (1 - sharp), hidden);
  }
  /** Danger des murs armés connus autour d'un point (tours, palais, canons), sauf `except`. */
  batteries(x: number, y: number, r: number, except = 0): number {
    let n = 0;
    for (const k of this.mem.known) {
      const a = BUILDINGS[k.type]!.attack;
      if (!a || k.owner < 0 || k.id === except || dist(midX(k), midY(k), x, y) > r) continue;
      n += buildingStrength({ type: k.type, level: Math.min(k.level, a.length), hp: 1, progress: 1 } as Building);
    }
    return n;
  }

  /** Direction du danger, vecteur unitaire depuis le palais : l'ennemi connu le plus proche, sinon le cœur de la carte. */
  front(): { x: number; y: number } {
    const px = bCx(this.palace), py = bCy(this.palace);
    let tx = this.map.w / 2, ty = this.map.h / 2, best = Infinity;
    for (const k of this.mem.known) {
      if (k.owner < 0) continue;
      const d = dist(midX(k), midY(k), px, py) - (roleOf(k.type) === 'palace' ? 20 : 0);
      if (d < best) { best = d; tx = midX(k); ty = midY(k); }
    }
    const d = dist(tx, ty, px, py);
    return d < 1 ? { x: 0, y: 0 } : { x: (tx - px) / d, y: (ty - py) / d };
  }
}
export const buildingPower = buildingStrength;
export { bCx, bCy, done, strength, unitDef };
