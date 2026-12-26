/** Campagne : titres, actes, ordres de mission et objectifs. Les dialogues sont dans dialogs.ts. Aucune variable : l'interface affiche les compteurs. */
import type { ScenarioId } from '../../sim/types.ts';
import { BOOK2_TEXTS } from './campaign2.ts';
import { DIALOG_LINES } from './dialogs.ts';
import { bundle, merge, type Entries, type Pair } from './kit.ts';

const acts: Record<1 | 2 | 3 | 4 | 5 | 6 | 7 | 8, readonly [name: Pair, desc: Pair]> = {
  1: [['Vice de forme', 'A Matter of Form'],
    ['Un petit royaume, un grand trône, et une tache qui marche toute seule. Les Humains ouvrent un dossier.', 'A small kingdom, a big throne, and a stain that walks by itself. The Humans open a file.']],
  2: [['Les bonnes manières', 'Good Manners'],
    ['L\'encre atteint la forêt. Les Elfes résistent avec grâce, et se disputent avec tout le monde.', 'The ink reaches the forest. The Elves resist with grace, and quarrel with everyone.']],
  3: [['Or, barbes et canon', 'Gold, Beards and a Cannon'],
    ['Les Nains prennent l\'affaire en main. Il y aura des comptes, des gravats et un emprunt.', 'The Dwarves take matters in hand. There will be sums, rubble and a loan.']],
  4: [['Dernières signatures', 'Final Signatures'],
    ['Les morts se relèvent, les vivants aussi, et quatre peuples signent le même formulaire.', 'The dead rise, so do the living, and four peoples sign the same form.']],
  5: [['Grand ménage', 'Spring Cleaning'],
    ['L\'encre a séché, et quelqu\'un trouve qu\'il reste des traces. Les Humains découvrent que l\'on peut être effacé très poliment.', 'The ink has dried, and someone finds that it left marks. The Humans discover that one can be erased very politely.']],
  6: [['Feuilles volantes', 'Loose Leaves'],
    ['La forêt perd ses contours et le bal ses manières. Les Elfes acceptent l\'aide d\'une scribe, en regardant ailleurs.', 'The forest loses its outlines and the ball its manners. The Elves accept a scribe\'s help, while looking the other way.']],
  7: [['Au pied de la lettre', 'To the Letter'],
    ['Des lettres volées, une forge assiégée. Les Nains tiennent la porte, et ils tiennent surtout à leurs enseignes.', 'Stolen letters, a forge under siege. The Dwarves hold the gate, and hold their signs even dearer.']],
  8: [['Ce qui ne s\'efface pas', 'What Will Not Fade'],
    ['Les morts font grève, les colosses s\'alignent, et la Grande Gomme s\'éveille. Il faudra laisser une trace.', 'The dead go on strike, the colossi line up, and the Great Eraser awakens. It is time to leave a mark.']],
};

export interface Text { name: Pair; brief: Pair; goals: Record<string, Pair> }
const missions: Record<ScenarioId, Text> = {
  ...BOOK2_TEXTS,
  m01: {
    name: ['Un trône à dépoussiérer', 'A Dusty Throne'],
    brief: ['Vous voilà roi, et personne n\'a encore protesté. Bâtissez une guilde, recrutez deux héros, puis apprenez l\'art suprême du souverain : payer quelqu\'un pour s\'occuper du terrier d\'à côté.',
      'You are king, and nobody has objected yet. Build a guild, recruit two heroes, then learn the sovereign\'s supreme art: paying someone to deal with the burrow next door.'],
    goals: {
      guild: ['Achever une guilde', 'Complete a guild'], recruit: ['Recruter deux héros', 'Recruit two heroes'], burrow: ['Raser le terrier et essuyer ce qui en sort', 'Raze the burrow and wipe up whatever comes out'],
      no_loss: ['Ne perdre aucun héros', 'Lose no heroes'], quick: ['Finir dans les temps', 'Finish in time'],
    } },
  m02: {
    name: ['Un notaire à découvert', 'The Exposed Notary'],
    brief: ['Maître Paraphe doit porter le dossier « Encre » à la chancellerie, au bout de la vallée. Il marche seul, s\'arrête au moindre danger et ne sait pas crier discrètement. Dégagez la route devant lui.',
      'Master Paraph must take the “Ink” file to the chancellery, across the valley. He walks alone, stops at the slightest danger and cannot scream discreetly. Clear the road ahead of him.'],
    goals: {
      escort: ['Mener le notaire à la chancellerie', 'See the notary to the chancellery'], notary: ['Garder le notaire en vie', 'Keep the notary alive'],
      lairs: ['Raser les tanières de la vallée avant son arrivée', 'Raze the valley\'s lairs before he arrives'], unhurt: ['Ne jamais le laisser tomber sous la moitié de ses PV', 'Never let him drop below half his HP'],
    } },
  m03: {
    name: ['Reposez en paix', 'Rest in Peace'],
    brief: ['Une formule de politesse a mis la Nécropole hors d\'elle. Montez une vraie troupe et faites tomber son palais. Quelque chose de très grand et de très vide s\'est mis en route vers le vôtre.',
      'A polite turn of phrase has infuriated the Necropolis. Raise a proper band and bring down its palace. Something very tall and very empty has set off towards yours.'],
    goals: {
      palace: ['Raser le palais mort-vivant', 'Raze the undead palace'],
      veteran: ['Avoir un héros aguerri de niveau 5', 'Have a seasoned level 5 hero'], knight: ['Abattre le Chevalier sans visage', 'Bring down the Faceless Knight'],
    } },
  m04: {
    name: ['La lisière raturée', 'The Crossed-Out Forest'],
    brief: ['L\'encre arrive des deux côtés de la forêt, par vagues, et chacune est plus grosse que la précédente. Tenez jusqu\'au bout du compte à rebours. L\'Arbre-Mère, elle, n\'a pas l\'intention de déménager.',
      'Ink is pouring in from both sides of the forest, in waves, each bigger than the last. Hold until the countdown ends. The Mother Tree has no intention of moving house.'],
    goals: {
      survive: ['Tenir jusqu\'à la fin du compte à rebours', 'Hold until the countdown ends'], mother: ['Garder l\'Arbre-Mère debout', 'Keep the Mother Tree standing'],
      well: ['Tarir l\'Encrier caché dans la forêt', 'Drain the Inkwell hidden in the forest'], houses: ['Ne perdre aucune maison', 'Lose no houses'],
    } },
  m05: {
    name: ['Cinq sceaux sous la neige', 'Five Seals in the Snow'],
    brief: ['Cinq sceaux anciens peuvent refermer l\'encrier de Dame Rature. Occupez leurs autels pour en rompre l\'enchantement, avant les Nains, qui ont eu la même idée et des bottes plus chaudes.',
      'Five ancient seals can close Dame Rature\'s inkwell. Hold their altars to break the enchantment before the Dwarves, who had the same idea and warmer boots.'],
    goals: {
      seals: ['Rompre trois sceaux avant les Nains', 'Break three seals before the Dwarves'],
      all_seals: ['Ne pas laisser un seul sceau aux Nains', 'Leave the Dwarves without a single seal'], owl: ['Abattre la Chouette Douairière', 'Defeat the Dowager Owl'],
    } },
  m06: {
    name: ['Le concours de prestige', 'The Prestige Contest'],
    brief: ['Trois royaumes, un trophée, quarante pages de règlement. Monstres abattus, tanières rasées et primes versées rapportent des points. Tours et sanctuaires sont interdits : le jury les trouve voyants.',
      'Three realms, one trophy, forty pages of rules. Slain monsters, razed lairs and paid bounties earn points. Towers and sanctuaries are banned: the jury finds them gaudy.'],
    goals: {
      fame: ['Atteindre le premier le score de prestige', 'Be first to reach the prestige score'],
      spotless: ['Ne perdre aucun bâtiment', 'Lose no buildings'], humble: ['Gagner sans agrandir le palais', 'Win without upgrading the palace'],
    } },
  m07: {
    name: ['La mine a le rhume', 'The Mine Has a Cold'],
    brief: ['La banque réclame une fortune, et elle la veut aujourd\'hui. Tenez trois comptoirs, remplissez le coffre et repoussez les raids. La mine renifle depuis ce matin : c\'est mauvais signe.',
      'The bank wants a fortune, and it wants it today. Hold three posts, fill the vault and fend off the raids. The mine has been sniffling since morning: that is a bad sign.'],
    goals: {
      gold: ['Réunir la somme au trésor', 'Gather the sum in the treasury'], posts: ['Tenir trois comptoirs en même temps', 'Hold three trading posts at once'],
      no_post_lost: ['Ne perdre aucun comptoir', 'Lose no trading posts'], boar: ['Abattre le Sanglier de Carton', 'Defeat the Cardboard Boar'],
    } },
  m08: {
    name: ['Quatre tours et un refus', 'Four Towers and a Refusal'],
    brief: ['Dame Rature s\'est retranchée dans la forteresse des scribes, passée à l\'encre de la cave au grenier. Vous avez un Grand Canon et une escouade aguerrie. Les tours d\'abord, le palais ensuite.',
      'Dame Rature has holed up in the scribes\' fortress, inked from cellar to attic. You have a Great Cannon and a seasoned squad. Towers first, palace next.'],
    goals: {
      towers: ['Raser les quatre grandes tours', 'Raze the four great towers'], palace: ['Raser le palais des scribes', 'Raze the scribes\' palace'],
      cannon: ['Ramener le Grand Canon entier', 'Keep the Great Cannon in one piece'], quick: ['Finir dans les temps', 'Finish in time'],
    } },
  m09: {
    name: ['Emprunt de nuit', 'A Night Loan'],
    brief: ['La Plume qui n\'a jamais raturé est exposée au cœur du royaume elfe. Envoyez un héros la ramasser, puis ramenez-la au palais. Les Elfes dorment ; ils ont hélas le réveil très susceptible.',
      'The Quill that never made a mistake is on display in the heart of the elven realm. Send a hero to pick it up, then bring it home. The Elves are asleep; sadly, they wake up in a temper.'],
    goals: {
      grab: ['Ramasser la Plume dans la cour elfe', 'Pick up the Quill in the elven courtyard'], bring: ['Rapporter la Plume au palais', 'Bring the Quill back to the palace'],
      swift: ['La rapporter dans les temps', 'Bring it back in time'], polite: ['Ne raser aucun bâtiment elfe', 'Raze no elven buildings'],
    } },
  m10: {
    name: ['Nous embauchons', 'Now Hiring'],
    brief: ['L\'encre prépare trois assauts, et la Nécropole manque de bras, de jambes et de crânes. Relevez les morts par sorts, par nécromanciens ou en abattant l\'ennemi. Des elfes passés à l\'encre rôdent aussi.',
      'The ink is preparing three assaults, and the Necropolis is short of arms, legs and skulls. Raise the dead with spells, necromancers or by slaying enemies. Some inked elves are prowling too.'],
    goals: {
      raised: ['Relever des morts', 'Raise the dead'], assaults: ['Repousser les trois assauts d\'encre', 'Repel the three ink assaults'],
      scribes: ['Abattre des Scribes d\'encre', 'Slay Ink Scribes'], raze: ['Raser le palais des elfes encrés', 'Raze the inked elves\' palace'],
    } },
  m11: {
    name: ['Vivants, morts et associés', 'Living, Dead & Partners'],
    brief: ['Premier contrat commun : trois Encriers bien gardés à tarir, avec le royaume humain pour associé. Un royaume d\'encre fera tout pour l\'empêcher. Si le palais allié tombe, le contrat aussi.',
      'A first joint contract: drain three well-guarded Inkwells, with the human realm as your partner. An ink realm will do anything to stop you. If the allied palace falls, so does the contract.'],
    goals: {
      wells: ['Tarir les trois Encriers', 'Drain the three Inkwells'], ally: ['Garder le palais allié debout', 'Keep the allied palace standing'],
      raze: ['Raser le palais du royaume d\'encre', 'Raze the ink realm\'s palace'], quick: ['Finir dans les temps', 'Finish in time'],
    } },
  m12: {
    name: ['Le Grand Pâté', 'The Great Blot'],
    brief: ['Il marche sur les quatre palais, et il a faim de tout ce qui est écrit. Quand il se répand, plus rien ne l\'atteint : tarissez d\'abord ses Encriers. Ensuite, que chacun apporte son buvard.',
      'It is marching on all four palaces, hungry for anything ever written. When it spreads, nothing can touch it: drain its Inkwells first. Then, everyone bring your blotting paper.'],
    goals: {
      boss: ['Assécher le Grand Pâté', 'Dry up the Great Blot'], realms: ['Garder votre palais et au moins un allié debout', 'Keep your palace and at least one ally standing'],
      all_realms: ['Sauver les quatre palais', 'Save all four palaces'], legend: ['Finir avec un objet légendaire porté par un héros', 'Finish with a legendary object carried by a hero'],
    } },
};

const list: Entries = { title: ['L\'Affaire de la case mal cochée', 'The Case of the Badly Ticked Box'] };
for (const [n, [name, desc]] of Object.entries(acts)) { list[`act.${n}.name`] = name; list[`act.${n}.desc`] = desc; }
for (const [id, m] of Object.entries(missions)) {
  list[`${id}.name`] = m.name;
  list[`${id}.brief`] = m.brief;
  for (const [goal, p] of Object.entries(m.goals)) list[`${id}.objective.${goal}`] = p;
}
/** Nom complet de ceux qui n'ont pas de royaume ; les conseillers ont le leur sous advisor.<race>.name. */
list['speaker.rature'] = ['Dame Rature, scribe', 'Dame Rature, Scribe'];
list['speaker.notary'] = ['Maître Paraphe, notaire', 'Master Paraph, Notary'];
list['speaker.inspector'] = ['L\'inspecteur Blanc', 'Inspector White'];
export const campaign = merge(bundle(list, 'campaign.'), bundle(DIALOG_LINES, 'campaign.'));
