/**
 * Met des modificateurs en phrases : « Vos chevaliers gagnent +20 % de PV et +2 d'armure. »
 * Les chiffres viennent toujours des données : changer l'équilibrage suffit à corriger tous les textes.
 */
import { ADDITIVE_MODS } from '../../sim/content/mods.ts';
import type { Mod, ModKey } from '../../sim/types.ts';
import type { Pair } from './kit.ts';

const PLURAL: Record<string, Pair> = {
  human_knight: ['chevaliers', 'knights'], human_ranger: ['rôdeurs', 'rangers'], human_cleric: ['clercs', 'clerics'], human_mage: ['mages', 'mages'],
  elf_blade: ['danselames', 'bladedancers'], elf_archer: ['archers', 'archers'], elf_druid: ['druides', 'druids'], elf_bard: ['bardes', 'bards'],
  dwarf_breaker: ['briseurs', 'breakers'], dwarf_crossbow: ['arbalétriers', 'crossbowmen'], dwarf_priest: ['prêtres', 'priests'], dwarf_bombardier: ['bombardiers', 'bombardiers'],
  undead_deathknight: ['chevaliers trépassés', 'departed knights'], undead_ghoul: ['goules', 'ghouls'], undead_necromancer: ['nécromanciens', 'necromancers'], undead_banshee: ['banshees', 'banshees'],
  market: ['marchés', 'markets'], inn: ['auberges', 'inns'], post: ['comptoirs', 'trading posts'], house: ['maisons', 'houses'], tower: ['tours', 'towers'],
};
const HEROES: Pair = ['héros', 'heroes'], WALLS: Pair = ['bâtiments', 'buildings'], TOWERS: Pair = ['tours', 'towers'], SPELLS: Pair = ['sorts', 'spells'], BOUNTIES: Pair = ['primes', 'bounties'];

const andFr = (l: readonly string[]): string => (l.length < 2 ? l.join('') : `${l.slice(0, -1).join(', ')} et ${l.at(-1)}`);
const andEn = (l: readonly string[]): string => (l.length < 2 ? l.join('') : `${l.slice(0, -1).join(', ')} and ${l.at(-1)}`);
const num = (n: number): Pair => { const s = String(Math.round(n * 100) / 100); return [s.replace('.', ','), s]; };

/** Ce qu'on « gagne » : un nom chiffré. */
const STATS: Partial<Record<ModKey, Pair>> = {
  hp: ['% de PV', '% HP'], dmg: ['% de dégâts', '% damage'], speed: ['% de vitesse', '% speed'], haste: ['% de cadence d\'attaque', '% attack speed'], vsBuilding: ['% de dégâts aux bâtiments', '% damage to buildings'],
  xp: ['% d\'expérience', '% experience'], heroGold: ['% de butin', '% loot'], lifesteal: ['% de vol de vie', '% life steal'], armor: ['d\'armure', 'armour'], resist: ['de résistance magique', 'magic resistance'],
  range: ['case(s) de portée', 'tile(s) of range'], regen: ['PV par seconde', 'HP per second'], startLevel: ['niveau(x) à l\'embauche', 'level(s) when hired'], capacity: ['place(s) par guilde', 'slot(s) per guild'],
  towerDmg: ['% de dégâts', '% damage'], towerRange: ['case(s) de portée', 'tile(s) of range'], buildingHp: ['% de PV', '% HP'], spellPower: ['% de puissance', '% power'], spellRadius: ['case(s) de rayon', 'tile(s) of radius'],
};
/** « place(s) » : singulier sous 2, comme en français. */
const count = (s: string, n: number, fr: boolean): string => s.replace(/\((\w+)\)/g, (_, end: string) => (fr ? (n < 2 ? '' : end) : n === 1 ? '' : end));
const PERCENT_ADDS: ReadonlySet<ModKey> = new Set<ModKey>(['lifesteal', 'raise']);
function stat(m: Mod): Pair {
  const s = STATS[m.k]!, share = !ADDITIVE_MODS.has(m.k) || PERCENT_ADDS.has(m.k), v = share ? Math.round(m.v * 100) : m.v, [fr, en] = num(v), sign = v >= 0 ? '+' : '';
  return share ? [`${sign}${fr} ${s[0]}`, `${sign}${en}${s[1]}`] : [`${sign}${fr} ${count(s[0], Math.abs(v), true)}`, `${sign}${en} ${count(s[1], Math.abs(v), false)}`];
}

interface Clause { subject: Pair; verb: Pair | null; stat: Pair | null }
const cap = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);
const your = (names: readonly Pair[]): Pair => [andFr(names.map((n) => `vos ${n[0]}`)), `your ${andEn(names.map((n) => n[1]))}`];

/** Nom et effet d'une capacité, fournis par l'appelant pour ne pas lier ce fichier aux fiches de capacités. */
export type AbilityText = (ability: string) => { name: Pair; desc: Pair };
/** Petits nombres en toutes lettres : ils ouvrent la phrase. */
const WORDS: readonly Pair[] = [['', ''], ['une', 'one'], ['deux', 'two'], ['trois', 'three'], ['quatre', 'four']];
/** Suite de phrase : sans majuscule ni point final. */
const tail = (s: string): string => s.charAt(0).toLowerCase() + s.slice(1).replace(/\.$/, '');

function clause(m: Mod, textOf: AbilityText): Clause {
  const who = m.who?.map((w) => PLURAL[w] ?? ([w, w] as const)), pct = Math.round(Math.abs(m.v) * 100), n = num(m.v), some = WORDS[m.v] ?? n, few = Math.abs(m.v) < 2;
  const say = (subject: Pair, fr: string, en: string): Clause => ({ subject, verb: [fr, en], stat: null });
  const gain = (subject: Pair): Clause => ({ subject, verb: null, stat: stat(m) });
  const less = m.v < 0;
  switch (m.k) {
    case 'tax': return say(['vos collecteurs', 'your collectors'], `rapportent ${pct} % d'or en plus`, `bring back ${pct}% more gold`);
    case 'income': return say(who ? your(who) : ['tous vos bâtiments', 'all your buildings'], m.v === 1 ? 'rapportent deux fois plus' : `rapportent ${pct} % de plus`, m.v === 1 ? 'earn twice as much' : `earn ${pct}% more`);
    case 'caravan': return say(['vos caravanes', 'your caravans'], `rapportent ${pct} % de plus`, `earn ${pct}% more`);
    case 'forest': return say(['vos forêts', 'your forests'], `rapportent ${pct} % de plus`, `earn ${pct}% more`);
    case 'soul': return say(['les âmes', 'souls'], `valent ${pct} % d'or en plus`, `are worth ${pct}% more gold`);
    case 'shopPrice': return say(your([HEROES]), `paient leurs achats ${pct} % moins cher`, `pay ${pct}% less in your shops`);
    case 'goldPerMinute': return say(['le trésor', 'your treasury'], `reçoit ${n[0]} or par minute`, `receives ${n[1]} gold per minute`);
    case 'buildCost': return say(['vos chantiers', 'your building works'], `coûtent ${pct} % de ${less ? 'moins' : 'plus'}`, `cost ${pct}% ${less ? 'less' : 'more'}`);
    case 'buildTime': return say(['vos chantiers', 'your building works'], `durent ${pct} % de ${less ? 'moins' : 'plus'}`, `take ${pct}% ${less ? 'less' : 'more'} time`);
    case 'recruitCost': return say(your(who ?? [HEROES]), `se recrutent ${pct} % ${less ? 'moins' : 'plus'} cher`, `cost ${pct}% ${less ? 'less' : 'more'} to recruit`);
    case 'recruitTime': return say(your(who ?? [HEROES]), `arrivent ${pct} % plus ${less ? 'tôt' : 'tard'}`, `arrive ${pct}% ${less ? 'sooner' : 'later'}`);
    case 'houses': return say([`${some[0]} maison${few ? '' : 's'} de plus`, `${some[1]} more house${few ? '' : 's'}`], `${few ? 's\'installe' : 's\'installent'} près du palais`, `settle${few ? 's' : ''} near the palace`);
    case 'collectors': return say([`${n[0]} collecteur${few ? '' : 's'} de plus`, `${n[1]} more collector${few ? '' : 's'}`], `${few ? 'sort' : 'sortent'} du palais`, `work${few ? 's' : ''} for the palace`);
    case 'guards': return say([`${n[0]} garde${few ? '' : 's'} de plus`, `${n[1]} more guard${few ? '' : 's'}`], `${few ? 'veille' : 'veillent'} sur le palais`, `watch${few ? 'es' : ''} over the palace`);
    case 'grow': return say(your([WALLS]), m.v === 1 ? 'grandissent deux fois plus vite' : `grandissent ${pct} % plus vite`, m.v === 1 ? 'grow twice as fast' : `grow ${pct}% faster`);
    case 'repair': return say(your([WALLS]), `se réparent ${pct} % plus vite`, `are repaired ${pct}% faster`);
    case 'flagPull': return say(your([BOUNTIES]), `tentent les héros ${pct} % de plus`, `are ${pct}% more tempting to heroes`);
    case 'ability': { const a = textOf(m.ability ?? ''); return say(your(who ?? [HEROES]), `apprennent « ${a.name[0]} » : ${tail(a.desc[0])}`, `learn “${a.name[1]}”: ${tail(a.desc[1])}`); }
    case 'spellCost': return say(your([SPELLS]), `coûtent ${pct} % de ${less ? 'moins' : 'plus'}`, `cost ${pct}% ${less ? 'less' : 'more'}`);
    case 'spellCooldown': return say(your([SPELLS]), `se rechargent ${pct} % plus ${less ? 'tôt' : 'tard'}`, `recharge ${pct}% ${less ? 'sooner' : 'later'}`);
    case 'summonTime': return say(['vos invocations', 'your summoned creatures'], `restent ${pct} % plus longtemps`, `stay ${pct}% longer`);
    case 'raise': return say(['vos victimes', 'your victims'], `ont ${pct} % de chances de plus de se relever à votre service`, `are ${pct}% more likely to rise and serve you`);
    case 'resCost': return say(['ressusciter un héros', 'resurrecting a hero'], `coûte ${pct} % de ${less ? 'moins' : 'plus'}`, `costs ${pct}% ${less ? 'less' : 'more'}`);
    case 'resTime': return say(['ressusciter un héros', 'resurrecting a hero'], `prend ${pct} % de temps en ${less ? 'moins' : 'plus'}`, `takes ${pct}% ${less ? 'less' : 'more'} time`);
    case 'towerDmg': case 'towerRange': return gain(your([TOWERS]));
    case 'buildingHp': return gain(your(who ?? [WALLS]));
    case 'spellPower': case 'spellRadius': return gain(your([SPELLS]));
    default: return gain(your(who ?? [HEROES]));
  }
}

/** Une phrase par sujet, dans l'ordre des données. `holder` remplace « vos héros » (porteur d'un objet), au singulier. */
export function modText(mods: readonly Mod[], textOf: AbilityText, holder?: Pair): Pair {
  const groups = new Map<string, { subject: Pair; stats: Pair[]; verbs: Pair[] }>();
  for (const m of mods) {
    const c = clause(m, textOf), g = groups.get(c.subject[0]) ?? { subject: c.subject, stats: [], verbs: [] };
    if (c.stat) g.stats.push(c.stat);
    if (c.verb) g.verbs.push(c.verb);
    groups.set(c.subject[0], g);
  }
  const list = [...groups.values()], mine = your([HEROES])[0];
  const line = (g: (typeof list)[number], k: 0 | 1): string => {
    const one = holder && g.subject[0] === mine, and = k ? andEn : andFr, verb = k ? (one ? 'gains' : 'gain') : one ? 'gagne' : 'gagnent';
    return `${cap(one ? holder[k] : g.subject[k])} ${and([...(g.stats.length ? [`${verb} ${and(g.stats.map((s) => s[k]))}`] : []), ...g.verbs.map((v) => v[k])])}.`;
  };
  return [list.map((g) => line(g, 0)).join(' '), list.map((g) => line(g, 1)).join(' ')];
}
