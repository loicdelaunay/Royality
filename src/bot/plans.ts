/** Livres d'ouverture et goûts de chaque race. */
import type { BotTemperament, BuildingRole, RaceId } from '../sim/types.ts';

type Guild = 'guild1' | 'guild2' | 'guild3' | 'guild4';
export type Step = 'hero' | 'potions' | 'weapon1' | 'armor1' | 'school' | BuildingRole;
export interface RacePlan {
  /** Premières dépenses, dans l'ordre. Un mot répété en demande un de plus ; 'palace' = palais au niveau 2, 'school' = une guilde au niveau 2, une recherche = ce palier. */
  opening: Record<BotTemperament, readonly Step[]>;
  /** Ouverture équilibrée des niveaux experts, trouvée en faisant jouer des milliers de parties. */
  expert: readonly Step[];
  /** Ordre des guildes sur toute la partie ; le recrutement suit les mêmes proportions. */
  guilds: readonly Guild[];
  /** Goûts : comptoirs, tours, bâtiment unique, sanctuaire. 1 = neutre. */
  posts: number; towers: number; unique: number; sanctum: number;
}

export const PLANS: Record<RaceId, RacePlan> = {
  // Marchands : un royaume équilibré, vite relié par ses caravanes.
  human: {
    opening: {
      balanced: ['guild1', 'hero', 'market', 'potions', 'hero', 'post', 'forge', 'weapon1', 'school', 'tower', 'armor1', 'guild2', 'hero', 'palace', 'hero', 'guild3', 'hero'],
      aggressive: ['guild1', 'hero', 'hero', 'market', 'potions', 'hero', 'post', 'forge', 'weapon1', 'school', 'hero', 'guild1', 'hero', 'hero', 'guild2', 'palace', 'hero'],
      economic: ['guild1', 'hero', 'market', 'potions', 'post', 'inn', 'hero', 'guild2', 'hero', 'palace', 'tower', 'forge', 'weapon1', 'school', 'guild3', 'hero'],
    },
    expert: ['guild1', 'hero', 'market', 'potions', 'hero', 'post', 'forge', 'weapon1', 'school', 'tower', 'armor1', 'guild2', 'hero', 'palace', 'hero', 'guild3', 'hero'],
    guilds: ['guild1', 'guild2', 'guild3', 'guild4', 'guild1', 'guild2', 'guild4', 'guild3', 'guild1', 'guild2'],
    posts: 1.05, towers: 1, unique: 1.3, sanctum: 1,
  },
  // Guetteurs : des archers dès le début, et des guildes en lisière pour l'or des forêts.
  elf: {
    opening: {
      balanced: ['guild1', 'hero', 'hero', 'market', 'potions', 'hero', 'guild1', 'hero', 'post', 'forge', 'weapon1', 'school', 'tower', 'armor1', 'palace', 'hero', 'guild2', 'hero', 'guild3', 'hero'],
      aggressive: ['guild1', 'hero', 'hero', 'market', 'potions', 'hero', 'guild1', 'hero', 'post', 'forge', 'weapon1', 'school', 'hero', 'hero', 'guild2', 'hero', 'palace', 'hero'],
      economic: ['guild1', 'hero', 'market', 'potions', 'post', 'hero', 'inn', 'guild1', 'hero', 'palace', 'tower', 'guild2', 'forge', 'weapon1', 'school', 'hero'],
    },
    expert: ['guild1', 'hero', 'market', 'potions', 'hero', 'guild1', 'hero', 'post', 'forge', 'weapon1', 'school', 'tower', 'armor1', 'palace', 'hero', 'guild2', 'hero', 'hero'],
    guilds: ['guild1', 'guild1', 'guild2', 'guild3', 'guild4', 'guild2', 'guild3', 'guild1', 'guild4', 'guild2'],
    posts: 0.95, towers: 0.8, unique: 1.25, sanctum: 1.05,
  },
  // Mineurs : les comptoirs d'abord, les briseurs ensuite, et la forge très tôt.
  dwarf: {
    opening: {
      balanced: ['guild1', 'hero', 'market', 'potions', 'hero', 'post', 'forge', 'weapon1', 'school', 'tower', 'armor1', 'guild2', 'hero', 'palace', 'hero', 'guild3', 'hero'],
      aggressive: ['guild1', 'hero', 'hero', 'market', 'potions', 'post', 'hero', 'forge', 'weapon1', 'school', 'guild2', 'hero', 'hero', 'palace', 'hero', 'guild1', 'hero'],
      economic: ['guild1', 'hero', 'post', 'market', 'potions', 'post', 'forge', 'weapon1', 'school', 'tower', 'armor1', 'guild2', 'hero', 'palace', 'hero', 'tower', 'guild3', 'hero'],
    },
    expert: ['guild1', 'hero', 'market', 'potions', 'hero', 'post', 'forge', 'weapon1', 'school', 'tower', 'armor1', 'guild2', 'hero', 'palace', 'hero', 'guild3', 'hero'],
    guilds: ['guild1', 'guild2', 'guild3', 'guild4', 'guild1', 'guild2', 'guild4', 'guild1', 'guild3', 'guild2'],
    posts: 1.45, towers: 1.25, unique: 0.8, sanctum: 0.9,
  },
  // Meute : beaucoup de goules bon marché, le nécromancien dès qu'il y a des morts à relever.
  undead: {
    opening: {
      balanced: ['guild2', 'hero', 'hero', 'market', 'potions', 'hero', 'guild1', 'hero', 'post', 'forge', 'weapon1', 'school', 'tower', 'armor1', 'palace', 'hero', 'guild3', 'hero'],
      aggressive: ['guild2', 'hero', 'hero', 'hero', 'market', 'potions', 'hero', 'post', 'guild1', 'hero', 'hero', 'forge', 'weapon1', 'school', 'guild2', 'hero', 'hero', 'palace', 'hero'],
      economic: ['guild2', 'hero', 'hero', 'market', 'potions', 'post', 'guild1', 'hero', 'palace', 'inn', 'tower', 'guild3', 'forge', 'weapon1', 'school', 'hero'],
    },
    expert: ['guild2', 'hero', 'hero', 'hero', 'market', 'potions', 'hero', 'guild1', 'post', 'forge', 'weapon1', 'school', 'tower', 'armor1', 'palace', 'hero', 'guild3', 'hero'],
    guilds: ['guild2', 'guild1', 'guild3', 'guild4', 'guild2', 'guild1', 'guild3', 'guild1', 'guild4', 'guild2'],
    posts: 0.95, towers: 0.85, unique: 1.15, sanctum: 1.05,
  },
};

/** Ce que ferait quelqu'un qui découvre le jeu : une tour trop tôt, l'auberge avant le marché, la forge oubliée. */
const NOVICE: readonly Step[] = ['guild2', 'hero', 'tower', 'hero', 'inn', 'guild1', 'hero', 'market', 'hero', 'hero', 'post', 'potions', 'hero', 'forge', 'guild3', 'hero'];
export type Book = 'novice' | 'regular' | 'expert';
export const bookOf = (p: RacePlan, book: Book, mood: BotTemperament): readonly Step[] =>
  (book === 'novice' ? NOVICE : book === 'expert' && mood === 'balanced' ? p.expert : p.opening[mood]);

/**
 * Livre détourné pour les essais d'équilibrage : 'guild2' = cette seule guilde, '!guild2' = toutes sauf elle.
 * Aucune classe ne doit suffire seule, et aucune ne doit être inutile.
 */
export function skew(p: RacePlan, rule: string): RacePlan {
  const banned = rule.startsWith('!') ? rule.slice(1) : '';
  let k = 0;
  const rest = p.guilds.filter((g) => g !== banned && g !== 'guild4');
  const swap = <T extends Step>(g: T): T | Guild => (!g.startsWith('guild') ? g : banned === '' ? (rule as Guild) : g === banned ? rest[k++ % rest.length]! : g);
  const book = (l: readonly Step[]): Step[] => l.map(swap);
  return { ...p, guilds: p.guilds.map((g) => swap(g) as Guild), opening: { balanced: book(p.opening.balanced), aggressive: book(p.opening.aggressive), economic: book(p.opening.economic) }, expert: book(p.expert) };
}
