/** Objectifs disputés et quêtes personnelles. `{need}` est remplacé par l'interface. */
import { RULES } from '../../sim/content/rules.ts';
import { TICKS_PER_SECOND, type QuestKind, type RoyalQuestKind } from '../../sim/types.ts';
import { bundle, cards, merge, type Card, type Pair } from './kit.ts';

const quests: Record<QuestKind, Card> = {
  altar: ['L\'autel s\'éveille', 'The Altar Awakens',
    `Occupez son cercle ${RULES.altarTicks / TICKS_PER_SECOND} s en tout, sans héros ennemi dedans. Le compte ne redescend jamais : revenez finir. Une prime de défense y attire du monde.`,
    `Hold its circle for ${RULES.altarTicks / TICKS_PER_SECOND} s in all, with no enemy hero inside. The count never drops: come back and finish. A defence bounty will draw a crowd.`],
  beast: ['Une bête légendaire rôde', 'A Legendary Beast Roams',
    'Le royaume qui la blesse le plus emporte la relique à sa mort. Une prime d\'attaque, plusieurs héros, et personne devant.',
    'The realm that hurts it most takes the relic when it dies. One attack bounty, several heroes, and nobody standing in front.'],
  chest: ['Un coffre maudit s\'entrouvre', 'A Cursed Chest Creaks Open',
    'Forcez-le à grands coups : il libère trois fois des gardiens avant de céder. Le royaume qui frappe le plus garde le contenu.',
    'Hit it until it opens: it lets out guardians three times before giving in. The realm that hits most keeps the contents.'],
};
const royal: Record<RoyalQuestKind, Pair> = {
  slay: ['Abattre {need} monstres', 'Slay {need} monsters'],
  raze: ['Raser {need} tanières', 'Raze {need} lairs'],
  mentor: ['Mener un héros au niveau {need}', 'Raise a hero to level {need}'],
  wealth: ['Gagner {need} or', 'Earn {need} gold'],
  posts: ['Tenir {need} comptoirs en même temps', 'Hold {need} trading posts at once'],
  bounties: ['Verser {need} or de primes', 'Pay out {need} gold in bounties'],
};
export const legends = merge(cards('quest', quests), bundle(royal, 'royal.'));
