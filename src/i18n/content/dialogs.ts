/**
 * Dialogues de la campagne, dans l'ordre de l'histoire. Clé « mission.dialogue », une paire par réplique, dans l'ordre des voix
 * de src/sim/scenario/meta.ts. Chaque réplique est DITE (tools/assets/voices.ts) : 90 à 170 caractères, aucune variable.
 */
import { BOOK2 } from './dialogs2.ts';
import type { Entries, Pair } from './kit.ts';

const ACT1: Record<string, readonly Pair[]> = {
  // ── m01
  'm01.intro': [
    ['Majesté, la couronne vous va à ravir ! Le royaume aussi, à un détail près : nous n\'avons aucun héros. Bâtissons vite une guilde, avant que cela se remarque.',
      'Majesty, the crown suits you! So does the kingdom, bar one detail: we have no heroes at all. Let us build a guild, quickly, before anyone notices.']],
  'm01.guild': [
    ['La guilde est debout, et presque d\'aplomb ! Recrutons deux héros, Majesté. Un seul s\'ennuierait, et un héros qui s\'ennuie vide la cave.',
      'The guild is standing, and almost straight! Let us recruit two heroes, Majesty. One alone gets bored, and a bored hero empties the cellar.']],
  'm01.flag': [
    ['Deux héros ! Ne leur donnez surtout pas d\'ordres, ils se vexent. Posez plutôt une prime sur ce terrier : l\'honneur les inspire, mais l\'or les met en route.',
      'Two heroes! Never give them orders, they take offence. Place a bounty on that burrow instead: honour inspires them, but gold gets them moving.']],
  'm01.blot': [
    ['Majesté, une tache vient de sortir des décombres. Et elle marche ! J\'ai cherché le formulaire pour les taches qui marchent : nous n\'en avons pas.',
      'Majesty, a stain has just crawled out of the rubble. And it walks! I looked for the form about walking stains. We do not have one.']],
  'm01.outro': [
    ['Victoire, Majesté ! L\'argenterie est sauve. Reste cette encre... Elle a rayé mon nom du registre. Proprement, à la règle. Je n\'aime pas cela du tout.',
      'Victory, Majesty! The silverware is safe. But that ink... It has crossed my name out of the register. Neatly, with a ruler. I do not like it at all.']],
  // ── m02
  'm02.intro': [
    ['Majesté, voici maître Paraphe, notre notaire. Il doit porter le dossier « Encre » à la chancellerie, et il a peur de tout : du vent, des gobelins, des virgules.',
      'Majesty, this is Master Paraph, our notary. He must take the “Ink” file to the chancellery, and he fears everything: wind, goblins, commas.'],
    ['Pas des virgules ! De leur absence. Je ne ferai pas un pas sans escorte, Majesté. Article douze : un notaire croqué ne peut plus rien certifier.',
      'Not commas! The lack of them. I shall not take one step without an escort, Majesty. Article twelve: a chewed notary can no longer certify anything.']],
  'm02.depart': [
    ['Bon. J\'y vais. Je marche. Que l\'on note bien l\'heure, le temps qu\'il fait, et mon testament, qui se trouve dans la poche gauche, sous le mouchoir.',
      'Right. I am going. I am walking. Kindly record the hour, the weather, and my last will, which is in my left pocket, under the handkerchief.']],
  'm02.ambush1': [
    ['Des gobelins ! Sans convocation, sans signature, et avec des couteaux ! Je m\'arrête ici, je ferme les yeux, et je vous laisse instruire l\'affaire !',
      'Goblins! No appointment, no signature, and holding knives! I am stopping here, I am closing my eyes, and I leave the matter in your hands!']],
  'm02.ambush2': [
    ['Encore eux ! Et de l\'encre, de l\'encre partout ! Elle vient de raturer ma chaussure ! Une chaussure parfaitement en règle, j\'ai le certificat !',
      'Them again! And ink, ink everywhere! It has just crossed out my shoe! A perfectly lawful shoe, I have the certificate to prove it!']],
  'm02.outro': [
    ['Dossier remis, tamponné, contresigné ! L\'encre a une propriétaire : Dame Rature, scribe royale, renvoyée pour une case mal cochée. Une seule. J\'en frémis.',
      'File delivered, stamped and countersigned! The ink has an owner: Dame Rature, royal scribe, dismissed over one badly ticked box. Just one. I shudder.'],
    ['Toute cette encre pour une case ? Majesté, il me revient que c\'est peut-être moi qui ai tamponné ce refus. Un mardi. J\'avais faim. N\'en parlons plus.',
      'All this ink over one box? Majesty, it comes back to me that I may have stamped that refusal myself. On a Tuesday. I was hungry. Let us move on.']],
  // ── m03
  'm03.intro': [
    ['Majesté, un fâcheux malentendu. J\'ai écrit « reposez en paix » à la Nécropole. Par politesse ! Ils y ont vu une menace, et ils ont sorti les squelettes.',
      'Majesty, a most unfortunate misunderstanding. I wrote “rest in peace” to the Necropolis. To be polite! They took it as a threat and got the skeletons out.'],
    ['Nous avons bien reçu votre lettre. Elle est classée entre l\'insulte et la déclaration de guerre. Vos condoléances vous seront retournées. À domicile.',
      'We did receive your letter. It is filed between “insult” and “declaration of war”. Your condolences will be returned to you. By hand.']],
  'm03.knight': [
    ['Le Chevalier sans visage marche sur le palais ! Je lui ai crié « Qui va là ? », il n\'a pas répondu. Question de bouche, je suppose. Aux remparts, Majesté !',
      'The Faceless Knight is marching on the palace! I called out “Who goes there?” and got no answer. No mouth, I suppose. To the ramparts, Majesty!']],
  'm03.knight_falls': [
    ['Ah. Vous avez cassé le Chevalier sans visage. Huit cents ans de service, et il n\'était pas assuré. Je vais devoir déclarer cela à la main. Merci bien.',
      'Ah. You have broken the Faceless Knight. Eight hundred years of service, and he was not insured. I shall have to report this by hand. Thank you so much.']],
  'm03.outro': [
    ['Nous nous rendons, future Feue Majesté. Le cœur n\'y est plus : l\'encre a noyé nos archives, et la moitié de nos morts ne savent plus qu\'ils le sont.',
      'We surrender, future Late Majesty. Our heart is not in it: ink has drowned our archives, and half of our dead no longer know that they are.'],
    ['Vos archives aussi ? Alors nous avons la même ennemie, cher monsieur. Asseyons-nous et causons. Non, pas sur cette chaise, elle est propre.',
      'Your archives as well? Then we share an enemy, my dear sir. Let us sit down and talk. No, not on that chair, I beg you, it is clean.']],
};

const ACT2: Record<string, readonly Pair[]> = {
  // ── m04
  'm04.intro': [
    ['Votre Splendeur, l\'encre ronge la lisière. Elle a déjà rayé trois chênes et une clairière où j\'avais mes habitudes. Il va falloir tenir, et tenir avec grâce.',
      'Your Splendour, ink is gnawing at the edge of the forest. It has crossed out three oaks and my favourite clearing. We must hold, and hold gracefully.']],
  'm04.wave2': [
    ['Les revoilà, plus nombreuses, et des deux côtés à la fois. Aucune conversation, aucune tenue. Protégez l\'Arbre-Mère : elle a trois mille ans et le sommeil léger.',
      'They are back, in greater numbers, and from both sides. No conversation, no manners. Protect the Mother Tree: she is three thousand and a light sleeper.']],
  'm04.scribe': [
    ['Dame Rature, scribe. Ne vous levez pas. Forêt, sans objet : je raye. Arbre-Mère, hors gabarit : je raye. Et vous, vous dépassez dans la marge.',
      'Dame Rature, scribe. Do not get up. Forest, irrelevant: struck out. Mother Tree, oversized: struck out. And you, you are writing in my margin.']],
  'm04.last': [
    ['Encore une minute, Votre Splendeur. Une minute ! J\'ai connu des révérences plus longues. Que personne ne meure maintenant, ce serait d\'un goût affreux.',
      'One more minute, Your Splendour. One minute! I have seen curtsies last longer. Let nobody die now, it would be in dreadful taste.']],
  'm04.outro': [
    ['La forêt tient toujours. Décoiffée, certes, mais debout. Madame la scribe, vous avez une tache sur la manche. Je tiens à ce que cela figure au dossier.',
      'The forest still stands. Dishevelled, granted, but standing. Madam scribe, there is a stain on your sleeve. I should like that put on record.'],
    ['Très spirituel. Vous avez gagné un sursis, pas une signature. Je reviendrai avec une annexe. J\'ai beaucoup d\'encre, madame, et une excellente mémoire.',
      'How witty. You have earned a reprieve, not a signature. I shall be back with an appendix. I have plenty of ink, madam, and an excellent memory.']],
  // ── m05
  'm05.intro': [
    ['Cinq sceaux peuvent refermer l\'encrier de Dame Rature. Ils dorment sous la neige, Votre Splendeur. Hélas, nos voisins savent lire une carte. Qui l\'eût cru ?',
      'Five seals can close Dame Rature\'s inkwell. They sleep under the snow, Your Splendour. Alas, our neighbours can read a map. Who would have thought?'],
    ['On lit très bien, merci ! Les sceaux sont dans la montagne, la montagne est aux Nains, donc les sceaux sont aux Nains. Ça s\'appelle la logique, madame !',
      'We read just fine, thanks! The seals are in the mountain, the mountain is ours, so the seals are ours. That\'s what we call logic, madam!']],
  'm05.seal1': [
    ['Un premier sceau est à nous. Il ronronne, comme un chat qui aurait lu des livres. Au suivant, Votre Splendeur, et sans courir : nous autres, nous glissons.',
      'The first seal is ours. It purrs, like a cat that has read a few books. On to the next, Your Splendour, and no running: we elves glide.']],
  'm05.rival': [
    ['Ha ! Un sceau pour la montagne ! Fallait pas s\'arrêter pour renifler les flocons, madame ! On le prend, on le range, on le compte, et on recommence !',
      'Ha! One seal for the mountain! Shouldn\'t have stopped to sniff the snowflakes, madam! We grab it, we shelve it, we count it, and off we go again!']],
  'm05.taunt': [
    ['Des sceaux pour fermer mon encrier ? C\'est touchant. Vous vous battez pour le bouchon pendant que la bouteille se vide. Continuez, je prends des notes.',
      'Seals to close my inkwell? How touching. You are fighting over the stopper while the bottle empties. Do carry on, I am taking notes.']],
  'm05.outro': [
    ['Les sceaux sont réunis. Maître Grobedaine, je vous propose une trêve. À contrecœur, du bout des doigts, et à condition que personne ne me serre la main.',
      'The seals are gathered. Master Grobedaine, I offer you a truce. Reluctantly, at arm\'s length, and provided that nobody shakes my hand.'],
    ['Topez là ! De loin, alors. Gardez vos sceaux, on garde un œil dessus. Et si cette scribe touche à ma bière, je signe tout ce que vous voudrez.',
      'Done! From over here, then. You keep the seals, we keep an eye on them. And if that scribe touches my beer, I\'ll sign anything you like.']],
  // ── m06
  'm06.intro': [
    ['Le grand concours de prestige, Votre Splendeur. Trois royaumes, un trophée, ni tour ni sanctuaire : le règlement les trouve voyants. Enfin un texte bien écrit.',
      'The grand contest of prestige, Your Splendour. Three realms, one trophy, no towers, no sanctuaries: the rules find them gaudy. Well written, for once.'],
    ['Ce règlement est de moi ! Quarante pages, reliées. Un monstre occis, des points. Une prime payée, des points. Applaudir le voisin, zéro. J\'ai vérifié.',
      'I wrote those rules! Forty pages, bound. Slay a monster, points. Pay a bounty, points. Applaud your neighbour, nothing. I double-checked.']],
  'm06.lead': [
    ['Les Elfes prennent la tête ! C\'est... c\'est réglementaire, hélas. J\'ai relu mes quarante pages, et je n\'ai rien trouvé contre vous. J\'y retourne.',
      'The Elves take the lead! It is... it is within the rules, alas. I reread all forty pages and found nothing against you. I shall look again.']],
  'm06.behind': [
    ['Vous n\'êtes plus devant, madame ! Je vous le dis sans joie. Enfin si, avec beaucoup de joie. Vos pirouettes rapportent moins qu\'un bon coup de pioche !',
      'You\'re not in front any more, madam! I say it without joy. No, wait, with plenty of joy. Your pirouettes score less than one good swing of a pick!']],
  'm06.ink': [
    ['Un bien beau trophée. C\'est moi qui en avais tracé les plans, avant que l\'on me remercie. Je viens donc de le rayer. Le premier prix est désormais un trait.',
      'A very fine trophy. I drew the plans for it, before I was let go. So I have just crossed it out. First prize is now a straight line.']],
  'm06.outro': [
    ['Nous avons gagné, et il n\'y a plus de trophée. Un trait, une tache, un silence. C\'est curieux : pour une fois, je ne trouve aucune remarque à faire.',
      'We have won, and there is no trophy. A line, a stain, a silence. How curious: for once in my life, I cannot think of a single remark.'],
    ['Elle a même rayé l\'article premier, mon préféré ! Le jury a délibéré, et il est unanime : à compter d\'aujourd\'hui, c\'est l\'encre qui perd.',
      'She even crossed out article one, my favourite! The jury has deliberated, and it is unanimous: as of today, the loser is the ink.'],
    ['Voté ! Et pour la coupe, pas de panique : j\'en fonds une autre, en plus lourd. La suite se règle chez nous. À la mine, et cette fois on parle sérieux !',
      'Seconded! And don\'t fret about the cup: I\'ll cast another, only heavier. We settle the rest at our place. To the mine, and this time we mean business!']],
};

const ACT3: Record<string, readonly Pair[]> = {
  // ── m07
  'm07.intro': [
    ['Mauvaise nouvelle, chef : la banque réclame ses sous. Pire nouvelle : la mine a pris froid. Trois comptoirs et un coffre plein, vite, avant qu\'elle éternue !',
      'Bad news, chief: the bank wants its money. Worse news: the mine has caught a cold. Three posts and a full vault, quick, before it sneezes!']],
  'm07.post3': [
    ['Trois comptoirs, chef ! Trois ! Ça va faire des jaloux, alors gardez l\'œil dessus. Un comptoir qui brûle, ça éclaire bien, mais ça rapporte peu.',
      'Three posts, chief! Three! That\'ll make folk jealous, so keep an eye on them. A burning post gives good light, but very poor returns.']],
  'm07.sneeze': [
    ['Ça y est, la mine a éternué ! Elle a rasé la cantine et craché un sanglier en carton gros comme une grange ! Quelqu\'un a un mouchoir ? Un grand ?',
      'There it goes, the mine has sneezed! It flattened the canteen and spat out a cardboard boar the size of a barn! Anyone got a hanky? A big one?']],
  'm07.half': [
    ['La moitié de la somme, chef ! J\'ai compté trois fois, et j\'ai pleuré deux fois. Ne dépensez plus rien. Même pas en pensée. Surtout pas en pensée !',
      'Half the sum, chief! I counted it three times and cried twice. Don\'t spend another coin. Not even in your head. Especially not in your head!']],
  'm07.outro': [
    ['Le compte est bon, la banque se tait, et la mine ronfle. Tiens, voilà un petit gars tout maigre avec des papiers. Assieds-toi, mange, et parle plus fort.',
      'The sum is right, the bank is quiet, and the mine is snoring. Hello, here\'s a skinny little fellow with papers. Sit down, eat, and speak up.'],
    ['Merci, je... je certifie la somme. Et voici la carte de l\'encrier, copiée de nuit, en tremblant. Là, c\'est une forteresse. Le gribouillis, c\'est moi.',
      'Thank you, I... I certify the sum. And here is a map to the inkwell, copied at night, while shaking. This is a fortress. The scribble is me.']],
  // ── m08
  'm08.intro': [
    ['La forteresse des scribes, chef. Quatre tours, des murs épais, et pas une seule cheminée correcte. On a le Grand Canon et de solides gaillards. On frappe ?',
      'The scribes\' fortress, chief. Four towers, thick walls, and not one decent chimney. We\'ve got the Great Cannon and some sturdy lads. Shall we knock?'],
    ['Je vous vois très bien de ma fenêtre. Vos bottes font des traces, votre canon est de travers, et votre demande d\'entrée est refusée. Motif : tout.',
      'I can see you perfectly well from my window. Your boots leave marks, your cannon is crooked, and your request to enter is denied. Reason: everything.']],
  'm08.tower1': [
    ['Et une tour par terre ! Elle penchait, de toute façon. Moi, j\'appelle ça une correction. Les autres, maintenant, et par les fondations : c\'est plus poli !',
      'One tower down! It was leaning anyway. I\'d call that a correction. Now for the others, chief, and start at the foundations: it\'s more polite!']],
  'm08.towers': [
    ['Vous avez abattu quatre tours pour me parler ? À la chancellerie, personne n\'a jamais monté un seul étage. C\'est... c\'est sans rapport. Sortez.',
      'You knocked down four towers to talk to me? At the chancellery, nobody ever climbed a single flight of stairs. That is... that is beside the point. Out.']],
  'm08.outro': [
    ['N\'approchez pas ! Reculez, vous allez renverser le... Oh. Il était plein. Et il se lève. L\'encre ne se lève pas. Pourquoi se lève-t-elle ?',
      'Keep away! Step back, you will knock over the... Oh. It was full. And it is getting up. Ink does not get up. Why is it getting up?'],
    ['Chef... La flaque vient de s\'asseoir. Elle a deux yeux, et elle nous regarde comme un dîner. J\'ai cassé bien des choses dans ma vie. Jamais ça.',
      'Chief... The puddle just sat up. It\'s got two eyes, and it\'s looking at us like supper. I\'ve broken plenty of things in my life. Never one of those.']],
  // ── m09
  'm09.intro': [
    ['Chef, il existe une Plume qui n\'a jamais raturé. Elle seule peut tenir tête au Pâté. Elle est chez les Elfes. On ne vole pas, on emprunte. De nuit. En courant.',
      'Chief, there\'s a Quill that has never made a mistake. Only that can stand up to the Blot. The Elves have it. We\'re not stealing, we\'re borrowing. At a run.']],
  'm09.spotted': [
    ['Des pas lourds, une odeur de bière, et quelqu\'un vient de saluer un rosier. Ce sont des Nains. Sonnez l\'alarme, et que l\'on protège la Plume !',
      'Heavy footsteps, a smell of beer, and somebody has just greeted a rose bush. These are Dwarves. Sound the alarm, and protect the Quill!']],
  'm09.grabbed': [
    ['On l\'a, chef ! On tient la Plume ! Elle est toute légère, elle chatouille, et tout le royaume elfe nous court après. À la maison, vite, vite, vite !',
      'Got it, chief! We\'ve got the Quill! It\'s light as anything, it tickles, and the whole elven kingdom is after us. Home, quick, quick, quick!']],
  'm09.lost': [
    ['Votre porteur est tombé, maître Nain. La Plume est à terre, et elle mérite mieux. Que l\'on me la ramasse. Délicatement. Avec des gants. Propres.',
      'Your carrier has fallen, Master Dwarf. The Quill is on the ground, and it deserves better. Somebody pick it up. Delicately. With gloves. Clean ones.']],
  'm09.outro': [
    ['Avant de crier, madame : voilà la Plume, voilà un reçu, et voilà ce qui arrive par la plaine. C\'est noir, c\'est gros, et ça mâche. On fait quoi ?',
      'Before you shout, madam: here\'s the Quill, here\'s a receipt, and there\'s what\'s coming across the plain. It\'s black, it\'s big, and it chews. Now what?'],
    ['Vous auriez pu demander. J\'aurais refusé, certes. Mais cette chose vient d\'avaler ma roseraie. Passez-moi votre reçu, maître Nain. Je signe au dos.',
      'You could have asked. I would have refused, granted. But that thing has just swallowed my rose garden. Your receipt, Master Dwarf. I shall sign on the back.']],
};

const ACT4: Record<string, readonly Pair[]> = {
  // ── m10
  'm10.intro': [
    ['Feue Majesté, nous embauchons. L\'encre arrive en trois assauts, et il nous manque du monde. Offre aux défunts : contrat à durée très indéterminée.',
      'Late Majesty, we are hiring. The ink will attack three times, and we are short of staff. Our offer to the deceased: an extremely permanent contract.']],
  'm10.first': [
    ['Un premier relevé. Il demande s\'il doit pointer. Je lui ai répondu : oui, sa lance, vers l\'ennemi. Il a ri. Sa mâchoire est tombée. Bon élément.',
      'Our first recruit is up. He asked where to clock in. I told him: with a mace, over there. He laughed. His jaw fell off. A promising employee.']],
  'm10.assault2': [
    ['Deuxième assaut, Feue Majesté, plus épais que le premier. J\'ai connu des enterrements plus gais. Relevez tout ce qui se relève, et le reste aussi.',
      'Second assault, Late Majesty, thicker than the first. I have been to merrier funerals. Raise anything that can be raised, and the rest as well.']],
  'm10.assault3': [
    ['Écoutez-moi, c\'est Rature. Je raye, et rien ne s\'arrête ! Cette encre n\'obéit plus. Elle a mangé mon bureau, ma chaise et ma lettre de réclamation !',
      'Listen to me, this is Rature. I strike things out, and nothing stops! The ink no longer obeys. It ate my desk, my chair and my letter of complaint!'],
    ['Vous criez dans un cimetière, madame. Mais je note la chaise. Troisième assaut, Feue Majesté : tenez bon, et elle signera. Les désespérés signent toujours.',
      'You are shouting in a graveyard, madam. But I have noted the chair. Third assault, Late Majesty: hold on, and she will sign. The desperate always do.']],
  'm10.outro': [
    ['Bon. Je vais le dire une seule fois, sur papier libre, sans en-tête. J\'ai besoin d\'aide. Voilà. Tout cela pour une case... Regardez ce que j\'en ai fait.',
      'Right. I shall say this only once, on plain paper, without letterhead. I need help. There. All this over one box... Look what I have done with it.'],
    ['Demande bien reçue. Ni formulaire, ni tampon, et une seule tache, sans doute une larme. C\'est la première lettre correcte que je lis en quatre siècles.',
      'Request duly received. No form, no stamp, and a single stain, probably a tear. It is the first proper letter I have read in four centuries.']],
  // ── m11
  'm11.intro': [
    ['Premier contrat commun entre les vivants et les morts, Feue Majesté. Objet : tarir trois encriers. Durée : jusqu\'à la victoire, ou l\'inverse. Paraphez ici.',
      'The first joint contract between the living and the dead, Late Majesty. Purpose: drain three inkwells. Term: until victory, or the opposite. Initial here.'],
    ['J\'ai tout relu, et la clause sur mes ossements me chagrine un peu. Mais soit, nous signons ! Veillez sur notre palais, de grâce : j\'y ai laissé le beau service.',
      'I read it all, and the clause about my bones does trouble me. Still, we sign! Do watch over our palace, I beg you: I left the good china there.']],
  'm11.well1': [
    ['Un encrier à sec ! Mes gens dansent, vos squelettes aussi, et l\'on ne distingue plus les applaudissements des genoux. Au suivant, chers voisins !',
      'One inkwell dry! My people are dancing, so are your skeletons, and one can no longer tell applause from kneecaps. On to the next, dear neighbours!']],
  'm11.well2': [
    ['Écoutez bien, je ne me répète jamais. Le Pâté ne tient que par ses encriers. Quand il se répand, il devient intouchable. Videz-les d\'abord. Vous avez noté ?',
      'Listen well, I never repeat myself. The Blot lives off its inkwells. When it spreads, nothing can touch it. Drain them first. Did you write that down?']],
  'm11.ally': [
    ['Ici le palais voisin ! On enfonce la porte, et ce n\'est pas le facteur ! Pour rester protocolaire : au secours, au secours, et encore au secours !',
      'This is the palace next door! Someone is breaking the door down, and it is not the postman! To put it formally: help, help, and once again, help!']],
  'm11.outro': [
    ['Le dernier encrier est tari ! Du champagne ! Enfin, du cidre. Mais... pourquoi la terre tremble-t-elle ? Dites-moi que c\'est votre façon d\'applaudir.',
      'The last inkwell is dry! Champagne! Well, cider. But... why is the ground shaking? Please tell me that this is how you people applaud.'],
    ['Nous n\'applaudissons pas. C\'est le Grand Pâté, et il s\'est mis en marche sans nous attendre. Prévenez les Elfes et les Nains. Il me faut quatre signatures.',
      'We do not applaud. That is the Great Blot, and it has set off without waiting for us. Send for the Elves and the Dwarves. I need four signatures.']],
  // ── m12
  'm12.intro': [
    ['Article premier : les quatre royaumes combattent ensemble. Les Humains signent ! Et ils apportent les nappes, car on ne sauve pas le monde sur une table nue.',
      'Article one: the four realms fight side by side. The Humans sign! And they bring the tablecloths, for one does not save the world on a bare table.'],
    ['Article deux : plus personne ne dira « grande asperge ». Les Elfes signent, d\'une écriture que vous trouverez sublime. Ne me remerciez pas, admirez.',
      'Article two: nobody shall say “beanpole” ever again. The Elves sign, in a hand that you will find sublime. Do not thank me. Admire.'],
    ['Article trois : celui qui recule paie la tournée. Les Nains signent, en appuyant bien fort ! Et si quelqu\'un perd la plume, j\'en ai forgé six autres.',
      'Article three: whoever runs away pays for the drinks. The Dwarves sign, pressing good and hard! And if anyone loses the pen, I\'ve forged six more.'],
    ['Article quatre : les pertes restent au service du royaume. Les Morts-vivants contresignent. Il arrive bientôt, Feue Majesté. Fortifiez, je range les actes.',
      'Article four: all losses remain in the service of the realm. The Undead countersign. It will be here soon, Late Majesty. Fortify. I shall file the deeds.']],
  'm12.boss': [
    ['Il arrive. Il est plus long que mon pire rapport, et il a gardé mon écriture. Ne le laissez pas atteindre les palais. Et visez bien. S\'il vous plaît.',
      'It is coming. It is longer than my worst report, and it has kept my handwriting. Do not let it reach the palaces. And aim well. Please.']],
  'm12.phase2': [
    ['Il se répand ! N\'usez pas vos lames dessus, il ne sent plus rien ! Deux encriers viennent de s\'ouvrir : videz-les, et il redeviendra solide. Vite !',
      'It is spreading! Do not waste your blades on it, it feels nothing now! Two inkwells have just opened: drain them, and it will turn solid. Hurry!']],
  'm12.phase3': [
    ['Encore ! Il refait des flaques, et des plus grosses ! On connaît la recette, les gars : d\'abord on bouche les encriers, ensuite on tape dans le tas !',
      'Again! It\'s making puddles, and bigger ones! You know the recipe, lads: first we plug the inkwells, then we hit the big lump!'],
    ['Je déteste être d\'accord avec un Nain, je le serai donc brièvement. Les encriers d\'abord, chers voisins. Ensuite, finissons-en, et avec élégance.',
      'I loathe agreeing with a Dwarf, so I shall be brief about it. The inkwells first, dear neighbours. Then let us finish this, and elegantly.']],
  'm12.outro': [
    ['Il sèche. Regardez, il pâlit... Il n\'en reste qu\'une tache, toute petite, en forme de case. Et quelqu\'un l\'a cochée. Correctement. C\'était vous ?',
      'It is drying. Look, it is fading... Only one stain left, a tiny one, shaped like a box. And someone has ticked it. Correctly. Was that you?'],
    ['Nous avons tous tenu la plume, madame. Grand Pâté, décédé ce jour, de sécheresse. Je l\'inscris au registre. Pour une fois, nul ne réclame le corps.',
      'We all held the pen, madam. Great Blot, deceased this day, cause of death: drought. I am entering it in the register. For once, nobody claims the body.']],
  'm12.epilogue': [
    ['Dame Rature, j\'ai retrouvé votre dossier, et le tampon du refus. C\'était le mien. Je vous présente les excuses du royaume, et les miennes, qui sont plus longues.',
      'Dame Rature, I found your file, and the stamp that refused it. It was mine. I offer you the apologies of the realm, and my own, which are longer.'],
    ['Le monde est sec, les arbres ont retrouvé leurs feuilles, et j\'ai souri. Deux fois. Que cela reste entre nous, et ne figure dans aucune annexe.',
      'The world is dry, the trees have their leaves again, and I have smiled. Twice. Let that stay between us, and out of any appendix.'],
    ['On a un poste pour vous, madame : chef des plans de toute la montagne. Bien payé, bien chauffé. Et si une case est mal cochée, eh bien, on refait la case !',
      'We\'ve got a job for you, madam: head of plans for the whole mountain. Well paid, well heated. And if a box is badly ticked, well, we make a new box!'],
    ['Dossier Rature : accepté, à l\'unanimité des vivants et des morts. Effet immédiat, durée perpétuelle. Feue Majesté, vous pouvez poser la plume.',
      'The Rature file: approved, by unanimous vote of the living and the dead. Effective now, valid forever. Late Majesty, you may put down your pen.']],
};

export const DIALOGS: Readonly<Record<string, readonly Pair[]>> = { ...ACT1, ...ACT2, ...ACT3, ...ACT4, ...BOOK2 };
/** « m01.intro.0 » → paire : la forme attendue par dialogKeys (meta.ts) et par la chaîne des voix. */
export const DIALOG_LINES: Entries = Object.fromEntries(Object.entries(DIALOGS).flatMap(([k, list]) => list.map((p, i) => [`${k}.${i}`, p] as const)));
