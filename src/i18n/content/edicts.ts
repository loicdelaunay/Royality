/** Édits de l'arbre de recherche : un nom et une phrase d'archive écrits à la main, l'effet tiré des données. */
import { DOCTRINES } from '../../sim/content/doctrines.ts';
import type { DoctrineBranch, DoctrineId, RaceId } from '../../sim/types.ts';
import { bundle, type Entries, type Pair } from './kit.ts';
import { modText, type AbilityText } from './mods.ts';

/** L'arbre de chaque peuple a un titre officiel, et ses branches un intitulé à lui. */
const TREES: Record<RaceId, { name: Pair; branch: Record<DoctrineBranch, Pair> }> = {
  human: { name: ['Code des bonnes intentions', 'Code of Good Intentions'], branch: { wealth: ['Fiscalité', 'Taxation'], war: ['Panache', 'Panache'], lore: ['Piété', 'Piety'] } },
  elf: { name: ['Grand Herbier des usages', 'Great Herbarium of Manners'], branch: { wealth: ['Racines', 'Roots'], war: ['Élégance', 'Elegance'], lore: ['Murmures', 'Whispers'] } },
  dwarf: { name: ['Tables de granit', 'Granite Tablets'], branch: { wealth: ['Filons', 'Lodes'], war: ['Enclume', 'Anvil'], lore: ['Ancêtres', 'Ancestors'] } },
  undead: { name: ['Dernières volontés', 'Last Will and Testament'], branch: { wealth: ['Successions', 'Estates'], war: ['Acharnement', 'Persistence'], lore: ['Spiritisme', 'Séances'] } },
};

type Decree = readonly [nameFr: string, nameEn: string, loreFr: string, loreEn: string];
const DECREES: Record<DoctrineId, Decree> = {
  // ── Humains
  human_wealth1: ['Impôt sur le sourire', 'Smile Tax', 'Les gens tristes sont exonérés, sur présentation d\'une larme.', 'Sad people are exempt, upon presentation of one tear.'],
  human_wealth2a: ['Foire perpétuelle', 'Everlasting Fair', 'Ouverte tous les jours, y compris ceux qui n\'existent pas.', 'Open every day, including the ones that do not exist.'],
  human_wealth2b: ['Prime au kilomètre bossu', 'Hump Mileage', 'Le chameau est désormais fonctionnaire. Il l\'ignore encore.', 'The camel is now a civil servant. Nobody has told him yet.'],
  human_wealth3: ['Comptabilité en triple', 'Triple-Entry Bookkeeping', 'Un livre pour le roi, un pour le fisc, et un pour rire.', 'One book for the king, one for the taxman, one for laughs.'],
  human_war1: ['Exercice du dimanche', 'Sunday Drill', 'Le mannequin de paille a déposé une réclamation.', 'The straw dummy has lodged a complaint.'],
  human_war2a: ['Tôle d\'apparat', 'Parade Plate', 'Plus épaisse devant, car un chevalier ne tourne jamais le dos. Officiellement.', 'Thicker in front, since a knight never turns his back. Officially.'],
  human_war2b: ['Cours du soir de tir', 'Evening Archery Class', 'Leçon première : la cible est l\'autre bout.', 'Lesson one: the target is at the other end.'],
  human_war3: ['Charge en fanfare', 'Charge with Trumpets', 'L\'ennemi nous entend venir de loin. C\'est toute l\'idée.', 'The enemy hears us coming from afar. That is the whole idea.'],
  human_lore1: ['Prières au rabais', 'Discount Prayers', 'Deux miracles achetés, le troisième vous écoute.', 'Buy two miracles, the third one will hear you out.'],
  human_lore2a: ['Bouillon miraculeux', 'Miraculous Broth', 'La recette tient en un mot : poireau.', 'The recipe fits in one word: leek.'],
  human_lore2b: ['Grands gestes', 'Grand Gestures', 'Les manches larges sont remboursées par la couronne.', 'Wide sleeves are reimbursed by the crown.'],
  human_lore3: ['Ligne directe avec le Ciel', 'Direct Line to Heaven', 'Sonner deux fois. Ne pas demander le directeur.', 'Ring twice. Do not ask for the manager.'],
  // ── Elfes
  elf_wealth1: ['Loyer des écureuils', 'Squirrel Rent', 'Payable en noisettes, converties au cours du jour.', 'Payable in hazelnuts, converted at the daily rate.'],
  elf_wealth2a: ['Engrais confidentiel', 'Confidential Fertiliser', 'Ne demandez pas ce qu\'il contient. Respirez par la bouche.', 'Do not ask what is in it. Breathe through your mouth.'],
  elf_wealth2b: ['Rosée en flacon', 'Bottled Dew', 'Cueillie à l\'aube, vendue à midi, regrettée le soir.', 'Picked at dawn, sold at noon, regretted by evening.'],
  elf_wealth3: ['Printemps obligatoire', 'Compulsory Spring', 'L\'automne a fait appel. Il a été débouté.', 'Autumn appealed the ruling. The appeal was dismissed.'],
  elf_war1: ['Foulée de biche', 'Doe\'s Stride', 'La biche a donné son accord, puis elle est partie. Vite.', 'The doe gave her consent, then left. Quickly.'],
  elf_war2a: ['Valse à deux lames', 'Two-Blade Waltz', 'Un, deux, trois, aïe. Un, deux, trois, aïe.', 'One, two, three, ouch. One, two, three, ouch.'],
  elf_war2b: ['Corde en cheveu d\'altesse', 'Royal Hair Bowstring', 'Très résistante, très longue, et elle refuse de boucler.', 'Very strong, very long, and it refuses to curl.'],
  elf_war3: ['Grand final chorégraphié', 'Choreographed Finale', 'Le public est prié de rester à terre jusqu\'aux saluts.', 'The audience is asked to stay on the floor until the bows.'],
  elf_lore1: ['Sieste réglementaire', 'Regulation Nap', 'Quiconque réveille un elfe en remplira le rapport.', 'Whoever wakes an elf shall fill in the report.'],
  elf_lore2a: ['Cercle des barbes fleuries', 'Circle of Flowering Beards', 'Une réunion par saison. Elle dure toute la saison.', 'One meeting per season. It lasts the whole season.'],
  elf_lore2b: ['Tournée des grands chênes', 'Tour of the Great Oaks', 'Vingt-sept couplets, et un rappel que personne n\'avait demandé.', 'Twenty-seven verses, and an encore that nobody requested.'],
  elf_lore3: ['Pleine lune permanente', 'Permanent Full Moon', 'Les loups sont ravis. Les voisins des loups, moins.', 'The wolves are delighted. Their neighbours, less so.'],
  // ── Nains
  dwarf_wealth1: ['Double pioche', 'Double Pickaxe', 'Une dans chaque main. Pour se gratter, on demande au voisin.', 'One in each hand. If your nose itches, ask a colleague.'],
  dwarf_wealth2a: ['Casque obligatoire', 'Hard Hats Required', 'Même au lit. Surtout au lit, on a creusé dessous.', 'Even in bed. Especially in bed: we have been digging under it.'],
  dwarf_wealth2b: ['Bière fortifiante', 'Fortifying Stout', 'Elle nourrit, elle réchauffe, et elle dérouille les enclumes.', 'It feeds you, warms you, and takes the rust off anvils.'],
  dwarf_wealth3: ['Coffre à triple fond', 'Triple-Bottomed Vault', 'On a perdu le deuxième fond. Il doit être dans le troisième.', 'We lost the second bottom. It must be inside the third.'],
  dwarf_war1: ['Barbe annelée', 'Ringed Beard', 'Elle arrête une lame, trois flèches et toute conversation.', 'It stops a blade, three arrows and any conversation.'],
  dwarf_war2a: ['Démolition à l\'amiable', 'Amicable Demolition', 'On frappe d\'abord à la porte. Il n\'y a plus de porte.', 'We knock on the door first. There is no door any more.'],
  dwarf_war2b: ['Mèche longue, vue courte', 'Long Fuse, Short Sight', 'Les lunettes sont fournies. Les sourcils, non.', 'Goggles are provided. Eyebrows are not.'],
  dwarf_war3: ['Artillerie de courtoisie', 'Courtesy Artillery', 'Premier coup pour prévenir, les vingt suivants pour confirmer.', 'First shot to warn, the next twenty to confirm.'],
  dwarf_lore1: ['Mortier de grand-mère', 'Grandmother\'s Mortar', 'Sert aussi de sauce, une fois l\'an.', 'Doubles as gravy, once a year.'],
  dwarf_lore2a: ['Scepticisme de combat', 'Combat Scepticism', 'La magie ? Pas chez moi. Prouvez-le. Voilà, rien.', 'Magic? Not in my house. Prove it. See, nothing.'],
  dwarf_lore2b: ['Clé de remontage', 'Wind-Up Key', 'Trente tours. Au trente et unième, on se baisse.', 'Thirty turns. On the thirty-first, duck.'],
  dwarf_lore3: ['Cœur de pierre, main douce', 'Heart of Stone, Gentle Hand', 'Les ancêtres veillent. Ils n\'ont que ça à faire.', 'The ancestors are watching. They have nothing else on.'],
  // ── Morts-vivants
  undead_wealth1: ['Droits de succession', 'Inheritance Tax', 'On n\'emporte rien avec soi. Nous nous en chargeons.', 'You cannot take it with you. We take care of that.'],
  undead_wealth2a: ['Colocation en caveau', 'Shared Vaults', 'Voisins calmes, loyer éternel, vue sur les racines.', 'Quiet neighbours, eternal lease, view of the roots.'],
  undead_wealth2b: ['Concession perpétuelle', 'Perpetual Concession', 'Renouvelable à l\'infini, avec un léger supplément.', 'Renewable forever, for a small extra charge.'],
  undead_wealth3: ['Réincarnation express', 'Express Reincarnation', 'Prenez un ticket. Le numéro treize est encore coincé.', 'Take a ticket. Number thirteen is stuck again.'],
  undead_war1: ['Rien à perdre', 'Nothing to Lose', 'Un pansement par principe. La plaie, c\'est tout le reste.', 'One plaster, on principle. The wound is everything else.'],
  undead_war2a: ['Service à volonté', 'All You Can Eat', 'Merci de laisser l\'assiette. Et la table. Et le serveur.', 'Kindly leave the plate. And the table. And the waiter.'],
  undead_war2b: ['Noblesse d\'outre-tombe', 'Nobility from Beyond', 'Le titre se transmet de père en fils, puis de nouveau au père.', 'The title passes from father to son, then back to the father.'],
  undead_war3: ['Danse macabre', 'Danse Macabre', 'Les danseurs tombés rejoignent aussitôt la ronde.', 'Dancers who fall rejoin the ring at once.'],
  undead_lore1: ['Réveil matinal', 'Early Rising', 'Même la mort ne justifie plus un retard.', 'Death is no longer a valid excuse for being late.'],
  undead_lore2a: ['Acoustique de cathédrale', 'Cathedral Acoustics', 'Le dernier rang entend très bien. Il aurait préféré que non.', 'The back row can hear perfectly. It wishes it could not.'],
  undead_lore2b: ['Recommandé avec accusé', 'Registered Post', 'Trois convocations sous le même pli : on économise le timbre.', 'Three summonses in one envelope: it saves on stamps.'],
  undead_lore3: ['Séance de minuit', 'Midnight Séance', 'Si vous êtes là, frappez un coup. Pas si fort.', 'If you are there, knock once. Not that hard.'],
};

/** `textOf` décrit les capacités apprises ; il vient de powers.ts. */
export function edicts(textOf: AbilityText): ReturnType<typeof bundle> {
  const e: Entries = {};
  for (const d of Object.values(DOCTRINES)) {
    const c = DECREES[d.id];
    if (!c) continue;
    e[`${d.id}.name`] = [c[0], c[1]];
    e[`${d.id}.desc`] = modText(d.mods, textOf);
    e[`${d.id}.lore`] = [c[2], c[3]];
  }
  for (const [race, t] of Object.entries(TREES)) {
    e[`tree.${race}`] = t.name;
    for (const [b, p] of Object.entries(t.branch)) e[`branch.${race}.${b}`] = p;
  }
  return bundle(e, 'edict.');
}
