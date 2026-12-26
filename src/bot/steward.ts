/** Intendance : une liste d'envies notées, qu'on satisfait dans l'ordre. Une envie trop chère mais importante fait épargner. */
import { BUILDINGS, DOCTRINES, MASTERY_GUILD, MASTERY_LEVEL, RESEARCH, RULES, TITANS, buildingId } from '../sim/content/index.ts';
import type { Building, BuildingRole, Command } from '../sim/types.ts';
import { decrees, favourites } from './edicts.ts';
import { errand } from './legends.ts';
import { bestVein, findSite } from './sites.ts';
import { shun, shunned } from './memory.ts';
import { bookOf, type Step } from './plans.ts';
import { bCx, bCy, dist, done, midX, midY, roleOf, type Realm } from './realm.ts';

export interface Wish {
  s: number; cost: number;
  /** Calculé au moment de payer : chercher un emplacement coûte cher. */
  make: () => Command | null;
}
/** Héros souhaités à cette heure de la partie. */
function quota(r: Realm): number {
  const m = r.tick / 600;
  return Math.min(r.prof.heroes, (r.w.quotaBase + m * r.w.quotaSlope + Math.max(0, m - 10) * r.w.quotaLate) * r.prof.army);
}
/** Prime qu'on veut pouvoir poser d'un coup au lancement d'une offensive. */
export const warChest = (r: Realm): number => Math.round(((r.w.chest + r.tick / 24) * (0.4 + r.prof.bounty)) / 50) * 50;

export function manage(r: Realm): void {
  const list: Wish[] = [];
  const step = r.tick < r.w.book ? nextStep(r) : null;
  recruits(r, list, step === 'hero');
  fallen(r, list);
  if (step !== null) opening(r, list, step);
  else { expansion(r, list); upgrades(r, list); }
  colossus(r, list);
  studies(r, list);
  decrees(r, list);
  list.sort((a, b) => b.s - a.s || a.cost - b.cost);
  // On s'apprête à attaquer : le trésor de guerre ne se dépense pas en tapisseries.
  const chest = r.tick < r.mem.armingUntil ? warChest(r) : 0;
  let left = r.prof.orders, purse = r.gold - r.prof.float - chest;
  for (const w of list) {
    if (left <= 0 || w.s <= 0) break;
    if (w.cost > purse) {
      if (w.s >= r.w.save) purse -= w.cost * (w.s >= r.w.hoard ? 1 : 0.5);
      if (purse <= 50) break;
      continue;
    }
    const cmd = w.make();
    if (!cmd) continue;
    r.order(cmd, w.cost);
    purse -= w.cost; left--;
  }
}

// ───────────── Troupes ─────────────
interface Muster { alive: number; queued: number; room: number }
function muster(r: Realm): Muster {
  const m: Muster = { alive: r.heroes.length, queued: 0, room: 0 };
  for (const b of r.mine) {
    for (const q of b.queue) if (q.kind === 'recruit' || q.kind === 'resurrect') m.queued++;
    if (!BUILDINGS[b.type]!.recruits || roleOf(b.type) === 'wonder' || !done(b)) continue;
    const g = r.sim.guildRoster(b.id);
    m.room += Math.max(0, g.capacity - g.heroes.length - g.queued);
  }
  return m;
}
function recruits(r: Realm, list: Wish[], wanted: boolean): void {
  const m = muster(r), have = m.alive + m.queued, need = wanted ? have + 1 : quota(r);
  // La première guilde se monte : l'or des recrues est déjà réservé.
  if (wanted && m.room === 0 && r.mine.some((b) => b.progress < 1 && BUILDINGS[b.type]!.recruits)) list.push({ s: 90, cost: 300, make: () => null });
  if (have >= r.prof.heroes) return;
  // Proportions voulues : celles du livre de race, pour garder une troupe variée.
  const want = new Map<string, number>(), got = new Map<string, number>();
  for (const g of r.plan.guilds) { const id = BUILDINGS[buildingId(r.me.race, g)]!.recruits!; want.set(id, (want.get(id) ?? 0) + 1); }
  for (const u of r.heroes) got.set(u.type, (got.get(u.type) ?? 0) + 1);
  const pets = favourites(r);
  for (const b of r.mine) {
    const type = BUILDINGS[b.type]!.recruits;
    if (!type || roleOf(b.type) === 'wonder' || !done(b) || b.queue.length >= 2) continue;
    const g = r.sim.guildRoster(b.id), v = r.sim.canRecruit(r.slot, b.id);
    if (!v.ok && v.reason !== 'gold') continue;
    const share = ((got.get(type) ?? 0) + g.queued) / Math.max(1, have), fair = (want.get(type) ?? 0.5) / r.plan.guilds.length + (pets.has(type) ? 0.2 : 0);
    const s = (wanted ? 90 : have < need ? r.w.recruit + (1 - have / need) * r.w.recruitNeed : r.w.recruitIdle) + (fair - share) * r.w.variety - b.queue.length * 7;
    list.push({ s: s * (have < need ? 1 : r.prof.army), cost: r.sim.priceOf(r.slot, 'recruit', type), make: () => (manned(r) ? null : { t: 'recruit', id: b.id }) });
  }
}
/** Un ancien relevé dans la même réflexion a peut-être pris la dernière place : on recomptera au prochain tour. */
const manned = (r: Realm): boolean => r.out.some((c) => c.t === 'resurrect');
/** Relever un ancien vaut mieux qu'engager un débutant : il garde son niveau et ses armes. */
function fallen(r: Realm, list: Wish[]): void {
  if (!r.prof.mourns) return;
  let n = 0;
  for (const d of [...r.me.dead].sort((a, b) => b.hero.level - a.hero.level || a.id - b.id)) {
    if (n >= 3 || (r.prof.pace >= 4 && n >= 1)) return;
    const v = r.sim.canResurrect(r.slot, d.id);
    if (!v.ok && v.reason !== 'gold') continue;
    n++;
    const gear = d.hero.weapon + d.hero.armor + d.hero.trinket;
    list.push({ s: r.w.fallen + d.hero.level * r.w.fallenLevel + gear * r.w.fallenGear, cost: r.sim.resurrectCost(r.slot, d.id), make: () => (manned(r) ? null : { t: 'resurrect', hero: d.id }) });
  }
}

/** Fin de partie : le monument dès qu'un sommet est proclamé, puis son colosse, et un autre s'il tombe. */
function colossus(r: Realm, list: Wish[]): void {
  const w = r.mine.find((b) => roleOf(b.type) === 'wonder');
  if (!w) { if (r.palace.level >= 3) raise(r, list, 'wonder', r.w.wonder); return; }
  if (!done(w)) return;
  const v = r.sim.canRecruit(r.slot, w.id), type = TITANS[r.me.race];
  if (v.ok || v.reason === 'gold') list.push({ s: r.w.titan, cost: r.sim.priceOf(r.slot, 'recruit', type), make: () => ({ t: 'recruit', id: w.id }) });
}

// ───────────── Chantiers ─────────────
function raise(r: Realm, list: Wish[], role: BuildingRole, s: number): void {
  const type = buildingId(r.me.race, role);
  const v = r.sim.canBuild(r.slot, type);
  if (!v.ok && v.reason !== 'gold') return;
  if (r.tick - r.mem.builtAt < r.prof.buildGap || shunned(r.mem, `b${role}`)) return;
  list.push({ s, cost: r.sim.priceOf(r.slot, 'build', type), make: () => {
    // Un seul chantier par réflexion : deux recherches d'emplacement ignoreraient l'une l'autre.
    if (r.mem.builtAt === r.tick) return null;
    const at = findSite(r, role);
    // Nulle part où le poser : on n'économise pas en vain, on y repensera plus tard.
    if (!at) { shun(r.mem, `b${role}`, r.tick + 600); return null; }
    r.mem.builtAt = r.tick;
    return { t: 'build', type, x: at.x, y: at.y };
  } });
}
const guildCount = (r: Realm): number => { let n = 0; for (const b of r.mine) if (BUILDINGS[b.type]!.recruits && roleOf(b.type) !== 'wonder') n++; return n; };
const roles = (r: Realm): Map<BuildingRole, number> => {
  const have = new Map<BuildingRole, number>();
  for (const b of r.mine) { const k = roleOf(b.type); have.set(k, (have.get(k) ?? 0) + 1); }
  return have;
};
/** Première dépense du livre d'ouverture qui n'est pas faite ; null quand il est terminé. */
function nextStep(r: Realm): Step | null {
  const have = roles(r), m = muster(r);
  let heroes = m.alive + m.queued;
  for (const step of bookOf(r.plan, r.prof.book, r.me.bot!.temperament)) {
    if (step === 'hero') {
      if (heroes-- > 0) continue;
      if (m.room > 0 || (m.alive === 0 && have.size > 1 && r.sites() > 0)) return step;
      continue;
    }
    if (step === 'palace') {
      if (r.palace.level > 1 || r.palace.queue.some((q) => q.kind === 'upgrade') || r.prof.palace < 2) continue;
      return step;
    }
    if (step === 'school') {
      if (r.prof.palace < 2 || r.mine.some((b) => roleOf(b.type).startsWith('guild') && (b.level > 1 || b.queue.some((q) => q.kind === 'upgrade'))) || !classroom(r)) continue;
      return step;
    }
    if (isStudy(step)) {
      if (r.prof.science === 0 || r.me.research.includes(step) || r.mine.some((b) => b.queue.some((q) => q.what === step))) continue;
      if (!r.ready(RESEARCH[step]!.role)) continue;
      return step;
    }
    // Interdit par la mission : on tourne la page.
    if (forbidden(r, step)) continue;
    const n = have.get(step) ?? 0;
    if (n > 0) { have.set(step, n - 1); continue; }
    if (step.startsWith('guild') && guildCount(r) >= r.prof.guilds) continue;
    // Pas de gisement sûr en vue : on passe à la suite, on y reviendra.
    if (step === 'post' && (r.count('post') >= r.prof.posts || !bestVein(r))) continue;
    return step;
  }
  return null;
}
/** La guilde la plus fréquentée parmi celles qu'on peut agrandir. */
function classroom(r: Realm): Building | null {
  let best: Building | null = null, most = 1;
  for (const b of r.mine) {
    if (!done(b) || !roleOf(b.type).startsWith('guild') || BUILDINGS[b.type]!.upgrades[b.level - 1]?.palace !== 1) continue;
    const n = r.heroes.filter((u) => u.type === BUILDINGS[b.type]!.recruits).length;
    if (n > most) { most = n; best = b; }
  }
  return best;
}
/** Première classe du livre de race qu'on n'emploie pas encore : soigneurs et mages comptent plus qu'une caserne de plus. */
const missing = (r: Realm): BuildingRole | null => r.plan.guilds.find((g) => r.count(g) === 0 && BUILDINGS[buildingId(r.me.race, g)]!.palace <= r.palace.level && !forbidden(r, g)) ?? null;
const forbidden = (r: Realm, role: string): boolean => r.state.scenario?.banned.includes(role) === true;
const isStudy = (s: Step): s is 'potions' | 'weapon1' | 'armor1' => s === 'potions' || s === 'weapon1' || s === 'armor1';
function opening(r: Realm, list: Wish[], step: Step): void {
  if (step === 'hero') return;
  if (isStudy(step)) { const b = r.ready(RESEARCH[step]!.role)!; list.push({ s: 82, cost: RESEARCH[step]!.cost, make: () => ({ t: 'research', id: b.id, what: step }) }); return; }
  if (step === 'school') { const b = classroom(r)!; list.push({ s: 82, cost: r.sim.priceOf(r.slot, 'upgrade', b.type, b.level), make: () => ({ t: 'upgrade', id: b.id }) }); return; }
  if (step === 'palace') { list.push({ s: 82, cost: r.sim.priceOf(r.slot, 'upgrade', r.palace.type, 1), make: () => ({ t: 'upgrade', id: r.palace.id }) }); return; }
  raise(r, list, step, 82);
}

function expansion(r: Realm, list: Wish[]): void {
  const { prof, plan, w } = r, m = muster(r), min = r.tick / 600, lv = r.palace.level;
  const guilds = guildCount(r);
  // Trésor plein et peu de places : c'est la caserne qui manque, pas l'or.
  const rich = r.gold > 900;
  // Une classe encore absente du royaume vaut une guilde même s'il reste des lits ailleurs.
  const fresh = lv >= 2 && guilds >= 2 && missing(r) !== null;
  if (guilds < prof.guilds && (m.room === 0 || fresh || (rich && m.room <= 2))) {
    const role = (lv >= 2 && guilds >= 2 && missing(r)) || nextGuild(r);
    if (role) raise(r, list, role, (fresh ? w.guildFresh : m.alive + m.queued < quota(r) + 2 || rich ? w.guildNeed : w.guildIdle) * (0.6 + 0.4 * prof.army));
  }
  // Plus qu'un comptoir ou deux pour honorer la quête du royaume : on fait un effort.
  const posts = r.count('post'), vow = errand(r) === 'posts' ? 1 : 0;
  if (posts < prof.posts + vow && bestVein(r)) raise(r, list, 'post', (w.post - posts * w.postStep) * (0.5 + 0.5 * prof.trade) * (0.7 + 0.3 * plan.posts) + vow * 12);
  const markets = r.count('market');
  if (markets < (prof.trade > 1 || min > 9 ? 2 : 1)) raise(r, list, 'market', (markets === 0 ? w.market : w.market2) * (0.5 + 0.5 * prof.trade));
  if (r.count('forge') === 0 && m.alive >= 3) raise(r, list, 'forge', w.forge);
  const inns = r.count('inn');
  if (inns < (min > 8 ? 2 : 1)) raise(r, list, 'inn', (inns === 0 ? w.inn : w.inn2) * (0.5 + 0.5 * prof.trade));
  if (lv >= 2) {
    if (r.count('unique') === 0) raise(r, list, 'unique', w.unique * plan.unique);
    else if (r.me.race === 'dwarf' && r.count('unique') < 2 && min > 14) raise(r, list, 'unique', 50);
    if (r.count('sanctum') === 0 && prof.magic >= 2) raise(r, list, 'sanctum', w.sanctum * plan.sanctum);
  }
  towers(r, list, min);
}
/** Prochaine guilde du livre qui manque, sous sa limite et accessible au niveau du palais. */
function nextGuild(r: Realm): BuildingRole | null {
  const have = roles(r), pets = favourites(r);
  // Un édit favorise une classe qu'on n'emploie pas encore : sa guilde d'abord.
  if (pets.size > 0) for (const g of r.plan.guilds) {
    const d = BUILDINGS[buildingId(r.me.race, g)]!;
    if (pets.has(d.recruits!) && !have.has(g) && d.palace <= r.palace.level && !forbidden(r, g)) return g;
  }
  for (const g of r.plan.guilds) {
    const n = have.get(g) ?? 0;
    if (n > 0) { have.set(g, n - 1); continue; }
    if (BUILDINGS[buildingId(r.me.race, g)]!.palace <= r.palace.level && !forbidden(r, g)) return g;
  }
  return null;
}
function towers(r: Realm, list: Wish[], min: number): void {
  const { prof, plan, w } = r, n = r.count('tower');
  if (n >= prof.towers || r.tick < 1500) return;
  const burns = r.mem.scars.length, wanted = (min * w.towerPace + burns * w.towerScar) * prof.walls * plan.towers;
  if (n < wanted) raise(r, list, 'tower', w.tower + Math.min(4, burns) * w.towerBurn * (prof.guard ? 1 : 0.3) + (prof.walls - 1) * 8 - n * 1.5);
}

// ───────────── Améliorations ─────────────
function upgrades(r: Realm, list: Wish[]): void {
  const { prof, w } = r, min = r.tick / 600, elf = r.me.race === 'elf', full = muster(r).room === 0;
  for (const b of r.mine) {
    const up = BUILDINGS[b.type]!.upgrades[b.level - 1];
    if (!up || !done(b)) continue;
    const v = r.sim.canUpgrade(r.slot, b.id);
    if (!v.ok && v.reason !== 'gold') continue;
    const role = roleOf(b.type);
    let s = 0;
    switch (role) {
      case 'palace':
        if (b.level >= prof.palace) continue;
        // Le palais ouvre tout le reste : il finit par passer devant, quelle que soit l'armée.
        s = b.level === 1 ? Math.min(82, w.palace2 + Math.max(0, min - 4) * w.palace2Slope) : Math.min(w.hoard - 1, w.palace3 + Math.max(0, min - 11) * w.palace3Slope);
        // Une branche ouverte appelle son rang suivant : le palais qui y mène vaut davantage.
        if (r.me.doctrines.some((id) => DOCTRINES[id]!.row === b.level)) s += b.level === 1 ? w.edictHall * 0.5 : w.edictHall;
        else if (r.heroes.length < 4 + b.level * 3) s -= w.palaceThin;
        s *= 0.6 + 0.4 * prof.trade;
        break;
      case 'post': s = (w.upPost + (r.me.race === 'dwarf' ? 8 : 0)) * (0.5 + 0.5 * prof.trade); break;
      case 'market': s = w.upMarket * (0.5 + 0.5 * prof.trade); break;
      case 'forge': s = prof.science >= 2 ? w.upForge : 0; break;
      case 'sanctum': s = prof.magic >= 2 ? w.upSanctum : 0; break;
      case 'unique': s = w.upUnique; break;
      case 'tower': s = (w.upTower + burning(r, b) * 9) * (0.5 + 0.5 * prof.walls); break;
      default: s = role.startsWith('guild') ? (full ? w.upGuildFull : w.upGuild) + syllabus(r, b) : 0;
    }
    if (prof.science === 0 && role !== 'palace') s -= 25;
    // Le bois elfe pousse tout seul : on ne paie que ce qui presse.
    if (elf && role !== 'palace') s -= 4 + (b.timer2 / RULES.elfGrowTicks) * 24;
    if (b.queue.length > 0 && role !== 'palace') s -= 8;
    list.push({ s, cost: r.sim.priceOf(r.slot, 'upgrade', b.type, b.level), make: () => ({ t: 'upgrade', id: b.id }) });
  }
}
const burning = (r: Realm, b: Building): number => { let n = 0; for (const s of r.mem.scars) if (dist(s[0], s[1], bCx(b), bCy(b)) < 9) n++; return Math.min(3, n); };

// ───────────── Recherches ─────────────
type Study = 'potions' | 'trinkets' | 'weapon1' | 'armor1' | 'weapon2' | 'armor2' | 'weapon3' | 'armor3';
const TIER: Record<string, number> = { potions: 1, weapon1: 1, armor1: 1, trinkets: 2, weapon2: 2, armor2: 2, weapon3: 3, armor3: 3 };
function studies(r: Realm, list: Wish[]): void {
  // Deux guildes jumelles proposent la même leçon : une seule commande.
  const asked = new Set<string>();
  for (const b of r.mine) {
    if (!done(b)) continue;
    for (const id of BUILDINGS[b.type]!.research ?? []) {
      if (RESEARCH[id]!.unit) { if (!asked.has(id)) { asked.add(id); lesson(r, list, b, id); } continue; }
      if (r.prof.science === 0) continue;
      if (TIER[id]! > r.prof.science) continue;
      const v = r.sim.canResearch(r.slot, b.id, id);
      if (!v.ok && v.reason !== 'gold') continue;
      // Une recherche se rembourse sur les achats : elle vaut par le nombre de clients.
      const s = r.w[id as Study] + Math.min(8, r.heroes.length - 5) * 1.4 - b.queue.length * 6;
      list.push({ s, cost: RESEARCH[id]!.cost, make: () => ({ t: 'research', id: b.id, what: id }) });
    }
  }
}
/** Une leçon vaut par le nombre de héros qui la suivront, et par leur métier : un soigneur qui ne soigne pas ne sert à rien. */
function lesson(r: Realm, list: Wish[], b: Building, id: string): void {
  const l = RESEARCH[id]!, v = r.sim.canResearch(r.slot, b.id, id);
  if ((!v.ok && v.reason !== 'gold') || l.level > r.prof.science + 1) return;
  const pupils = r.heroes.filter((u) => u.type === l.unit), ripe = pupils.filter((u) => u.hero!.level >= MASTERY_LEVEL - 1).length;
  if (pupils.length === 0 || (l.level === MASTERY_GUILD && ripe === 0)) return;
  const s = l.level === 1 ? r.w.lesson1 : l.level === MASTERY_GUILD ? r.w.lesson3 + ripe * 4 : r.w.lesson2 + pupils.length * 3;
  list.push({ s: s - b.queue.length * 6, cost: l.cost, make: () => ({ t: 'research', id: b.id, what: id }) });
}
/** Ce que le niveau suivant d'une guilde ouvrirait de neuf à ceux qui y logent. */
function syllabus(r: Realm, b: Building): number {
  const next = (BUILDINGS[b.type]!.research ?? []).find((id) => RESEARCH[id]!.level === b.level + 1);
  if (!next || r.me.research.includes(next) || r.mine.some((o) => o.type === b.type && (o.level > b.level || o.queue.some((q) => q.kind === 'upgrade')))) return 0;
  const pupils = r.heroes.filter((u) => u.type === RESEARCH[next]!.unit && (b.level + 1 < MASTERY_GUILD || u.hero!.level >= MASTERY_LEVEL - 1)).length;
  return pupils === 0 ? 0 : r.w.upLesson + Math.min(3, pupils) * 3;
}
/** Un comptoir connu tout près d'une tanière debout ? (utilisé par la chasse) */
export const threatensVein = (r: Realm, x: number, y: number): boolean =>
  r.map.deposits.some((d) => r.vis[d.y * r.map.w + d.x]! > 0 && dist(d.x + 1, d.y + 1, x, y) < 10)
  || r.mine.some((b) => dist(bCx(b), bCy(b), x, y) < 14)
  || r.mem.known.some((k) => k.owner === r.slot && dist(midX(k), midY(k), x, y) < 10);
