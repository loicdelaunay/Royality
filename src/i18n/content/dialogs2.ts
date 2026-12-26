/** Dialogues du livre II, mêmes règles que dialogs.ts : dits à voix haute, 90 à 170 caractères, aucune variable. */
import type { Pair } from './kit.ts';

export const BOOK2: Record<string, readonly Pair[]> = {
  'm13.intro': [
    ['Majesté, le ménage de printemps avance bien ! Le salon brille, l\'escalier brille... Tiens ! Où est passé le mur du fond ? Et la moitié du boulanger ?',
      'Majesty, the spring cleaning goes well! The parlour gleams, the stairs gleam... Wait! Where is the back wall? And half of the baker?']],
  'm13.inspector': [
    ['Bonjour. Inspecteur Blanc, Inspection générale de la Propreté. Votre royaume présente des traces de vie. Rassurez-vous, cela part très bien.',
      'Good day. Inspector White, General Inspectorate of Cleanliness. Your realm shows traces of life. Rest assured, they come off very easily.']],
  'm13.half': [
    ['Un Plumier refermé, Majesté ! Tout un quartier a retrouvé ses contours. Le boulanger aussi, à une oreille près. Au suivant !',
      'One Pencil Case shut, Majesty! A whole district has its outlines back. So does the baker, bar one ear. On to the next!']],
  'm13.low': [
    ['Majesté, le bourg s\'efface ! J\'ai voulu fermer une porte, il n\'y avait plus que la poignée. Il faut réparer, et vite, tant qu\'il reste des murs !',
      'Majesty, the town is fading! I tried to shut a door, and only the handle was left. We must repair, quickly, while there are walls to repair!']],
  'm13.outro': [
    ['Le bourg tient debout, Majesté, et il a même des taches ! Jamais une tache ne m\'a fait autant plaisir. Mais qui donc envoie ce monsieur si poli ?',
      'The town still stands, Majesty, and it even has stains! Never has a stain pleased me so much. But who on earth sends such a polite man?'],
    ['Personne ne l\'envoie. On efface parce qu\'on a honte d\'un trait. Je connais cela. Ce qui est gommé, je peux le retracer. Emmenez-moi.',
      'Nobody sends him. One erases because one is ashamed of a line. I know the feeling. What is rubbed out, I can redraw. Take me along.']],
  'm14.intro': [
    ['Majesté, la statue du Fondateur se plaint d\'avoir froid aux pieds. Oui, elle parle. Proclamez un sommet, bâtissons-lui un atelier, et elle descendra nous aider.',
      'Majesty, the Founder\'s statue complains of cold feet. Yes, it talks. Proclaim a summit, let us build it a workshop, and it will step down to help.']],
  'm14.summit': [
    ['Le sommet est proclamé, Majesté ! Il nous faut maintenant le monument. Prévoyez large : le Fondateur n\'aime pas se cogner, et le plafond non plus.',
      'The summit is proclaimed, Majesty! Now we need the monument. Build it roomy: the Founder hates bumping his head, and so does the ceiling.']],
  'm14.risen': [
    ['Il descend ! Godefroy le Fondateur, Majesté, en pierre et en personne ! Il demande où est la guerre, et qui a changé les rideaux.',
      'He is stepping down! Godfrey the Founder, Majesty, in stone and in person! He asks where the war is, and who changed the curtains.']],
  'm14.counter': [
    ['Une statue qui marche laisse des empreintes. C\'est très contrariant. J\'envoie quelques Gommes. Elles ne feront pas de bruit, elles n\'en font jamais.',
      'A walking statue leaves footprints. How very upsetting. I am sending a few Erasers. They will make no noise, they never do.']],
  'm14.outro': [
    ['Votre palais blanc est tombé, et il y a des gravats partout. Je ne vous en veux pas. Je reviendrai avec un modèle plus grand.',
      'My white palace has fallen, and there is rubble everywhere. I bear no grudge. I shall return with a larger model.'],
    ['Il a dit merci en partant, Majesté. Merci ! Je n\'ai jamais eu aussi peur de quelqu\'un d\'aussi bien élevé.',
      'He said thank you as he left, Majesty. Thank you! I have never been so afraid of someone so well brought up.']],
  'm15.intro': [
    ['Votre Splendeur, la moitié de la forêt est devenue une nappe. Madame Rature propose de la redessiner. Je n\'ai rien dit sur son trait. C\'est un effort immense.',
      'Your Splendour, half the forest has become a tablecloth. Madam Rature offers to redraw it. I said nothing about her line work. The effort is immense.'],
    ['Quatre lieux, une bonne minute chacun, et que personne ne me pousse le coude. Je dessine de mémoire. Vous avez de la chance, elle est excellente.',
      'Four places, a good minute each, and nobody jogs my elbow. I draw from memory. You are fortunate, it is excellent.']],
  'm15.first': [
    ['Et voilà. Le tronc penche un peu, je sais. Les vrais troncs penchent. Au suivant, et surveillez ma droite, j\'ai de l\'encre sur les lunettes.',
      'There. The trunk leans a little, I know. Real trunks lean. Next one, and watch my right side, there is ink on my glasses.']],
  'm15.third': [
    ['Trois clairières sont revenues, avec leurs merles et leurs courants d\'air. Tenez bon, Votre Splendeur : elles attirent aussi ce qui les avait ôtées.',
      'Three glades have returned, with their blackbirds and their draughts. Hold on, Your Splendour: they also draw back what removed them.']],
  'm15.inspector': [
    ['Madame Rature, vous dépassez. Là, au bord de la feuille. Je le signale par pure courtoisie, avant de l\'enlever. Et vous avec.',
      'Madam Rature, you are drawing outside the lines. There, by the edge. I mention it as a courtesy, before removing it. And you.']],
  'm15.outro': [
    ['La forêt est entière. Un peu nerveuse, un peu penchée, avec une feuille à l\'envers. Madame, j\'ai vu pire. Souvent. Chez des gens très bien.',
      'The forest is whole. A little nervous, a little tilted, with one leaf upside down. Madam, I have seen worse. Often. From very good families.'],
    ['Dans votre bouche, c\'est presque un compliment. Je le note, je le date, et je le garde. On ne sait jamais, il pourrait s\'effacer.',
      'From you, that is almost a compliment. I shall write it down, date it, and keep it. One never knows, it might fade.']],
  'm16.intro': [
    ['Nous sommes invités, Votre Splendeur : un grand bal, tenue blanche exigée. Deux colosses ouvriront la danse. Je crains que le parquet, ce soit nous.',
      'We are invited, Your Splendour: a grand ball, white attire required. Two colossi will open the dancing. I fear that the dance floor is us.']],
  'm16.warn1': [
    ['Entendez-vous ? On accorde quelque chose d\'énorme. Le premier colosse va s\'éveiller. Placez vos primes, et vos adieux à la vaisselle.',
      'Do you hear that? Something enormous is being tuned. The first colossus is about to wake. Place your bounties, and bid the crockery farewell.']],
  'm16.risen1': [
    ['Mesdames, messieurs, le premier danseur. Il ne connaît qu\'un seul pas, mais il le fait très fort. Dégagez la piste, je vous prie.',
      'Ladies and gentlemen, the first dancer. He knows only one step, but he does it very firmly. Clear the floor, if you please.']],
  'm16.risen2': [
    ['Voici le second. Deux colosses pour un seul bal, c\'est d\'un nouveau riche ! Votre Splendeur, faites en sorte que quelqu\'un leur marche sur les pieds.',
      'Here is the second. Two colossi for a single ball, how terribly nouveau riche! Your Splendour, do have someone step on their toes.']],
  'm16.outro': [
    ['Le bal est terminé. Deux danseurs à terre, aucun vase cassé, enfin, aucun à nous. C\'était presque une soirée réussie.',
      'The ball is over. Two dancers on the floor, not one vase broken, well, not one of ours. It was very nearly a successful evening.'],
    ['Je note : résistance, désordre, et un certain sens du rythme. Vous m\'obligez à sortir la grande boîte. Bonne nuit.',
      'I am noting: resistance, disorder, and a certain sense of rhythm. You oblige me to open the big box. Good night.']],
  'm17.intro': [
    ['Chef, on nous a piqué trois lettres ! L\'enseigne de la taverne, on dirait un éternuement ! Elles sont dans le désert, dans ses trois camps. On va les chercher.',
      'Chief, someone has pinched three letters! The tavern sign reads like a sneeze! They are in the desert, in his three camps. Let us go and get them.']],
  'm17.first': [
    ['Et une de rentrée ! D\'un coup, la moitié des panneaux veut de nouveau dire quelque chose. J\'ai pu commander à boire. J\'ai pleuré, chef.',
      'That is one back! Suddenly half the signs mean something again. I managed to order a drink. I wept, chief.']],
  'm17.dropped': [
    ['La lettre est par terre, chef ! En plein sable ! Que quelqu\'un la ramasse avant qu\'un scorpion se mette à écrire ses mémoires !',
      'The letter is on the ground, chief! Right in the sand! Somebody pick it up before a scorpion starts writing its memoirs!']],
  'm17.second': [
    ['Ces lettres étaient rangées. Par ordre de taille. Vous les avez remises dans des mots, avec des gens autour. Rapportez-les, s\'il vous plaît.',
      'Those letters were tidied away. In order of size. You have put them back into words, with people around them. Kindly return them.']],
  'm17.outro': [
    ['Les trois sont là, chef ! L\'alphabet est au complet, et la carte des bières aussi. Tiens, le petit notaire veut dire quelque chose.',
      'All three are here, chief! The alphabet is complete, and so is the beer list. Look, the little notary wants to say something.'],
    ['Je... je relis tout, à voix haute, depuis hier. Chaque mot est à sa place. Même « nonobstant ». Pardon, j\'ai quelque chose dans les lunettes.',
      'I... I have been reading it all aloud, since yesterday. Every word is in its place. Even “notwithstanding”. Forgive me, there is something in my glasses.']],
  'm18.intro': [
    ['Trois cols, une forge, et derrière elle, rien que nos maisons. On ne recule pas, chef. D\'abord parce qu\'on est fiers, ensuite parce qu\'il n\'y a pas la place.',
      'Three passes, one forge, and behind it nothing but our homes. We do not step back, chief. First out of pride, and then because there is no room.']],
  'm18.north': [
    ['Le col du nord a cédé, chef ! Il en vient de partout, bien rangées, bien propres. Ça me donne envie de renverser quelque chose.',
      'The north pass has given way, chief! They come from everywhere, nice and neat and clean. It makes me want to spill something.']],
  'm18.siege': [
    ['Cette forge fume, elle tache, elle chante faux. Nous allons l\'enlever. Vous ne sentirez rien. Ensuite, vous ne sentirez plus rien du tout.',
      'This forge smokes, it stains, it sings off key. We shall remove it. You will not feel a thing. Afterwards, you will feel nothing at all.']],
  'm18.last': [
    ['Encore deux minutes, chef ! Deux ! J\'ai connu des apprentis qui mettaient plus de temps à lacer leurs bottes. Tenez cette porte !',
      'Two more minutes, chief! Two! I have known apprentices take longer to lace their boots. Hold that gate!']],
  'm18.outro': [
    ['Elle fume toujours, chef ! Écoutez-la ronfler ! On a perdu trois murs et un chapeau, et on a gagné la plus belle soupe de ma vie.',
      'She is still smoking, chief! Listen to her snore! We lost three walls and one hat, and won the finest soup of my life.'],
    ['J\'ai suivi leurs miettes. Elles viennent toutes du même endroit. Il y a là-bas une gomme grande comme une ville. Elle dort. Plus pour longtemps.',
      'I followed their crumbs. They all come from one place. There is an eraser out there the size of a town. It sleeps. Not for much longer.']],
  'm19.intro': [
    ['Feue Majesté, le syndicat des défunts a voté. Plus de cimetière, plus de retour au travail. Qui tombe reste à terre. Nous avons droit à dix pertes, pas une de plus.',
      'Late Majesty, the union of the deceased has voted. No graveyard, no return to work. Whoever falls stays down. We may lose ten, and not one more.']],
  'm19.five': [
    ['Cinq pertes, Feue Majesté. La moitié du crédit. Je tiens les comptes à la craie, et l\'on m\'efface le tableau. Soyons avares de nos braves.',
      'Five losses, Late Majesty. Half of our credit. I keep the tally in chalk, and someone keeps wiping the board. Let us be thrifty with our heroes.']],
  'm19.one': [
    ['Un palais de moins. Les grévistes ont levé la tête, et l\'un d\'eux a applaudi. Du bout des phalanges, mais il a applaudi.',
      'One palace fewer. The strikers raised their heads, and one of them clapped. With his fingertips only, but he clapped.']],
  'm19.inspector': [
    ['Vous, au moins, devriez me comprendre. Je propose l\'oubli complet. Aucune tombe, aucune date, aucun regret. C\'est reposant, et c\'est gratuit.',
      'You, at least, should understand me. I offer complete oblivion. No grave, no date, no regrets. It is restful, and it is free.']],
  'm19.outro': [
    ['L\'oubli est refusé. Motif : nous tenons à nos dates. La réponse est écrite sur papier noir, à l\'encre noire. Bonne lecture, Inspecteur.',
      'Oblivion is refused. Reason: we are attached to our dates. The reply is written on black paper, in black ink. Enjoy your reading, Inspector.'],
    ['Je vois. Des morts qui se souviennent, des vivants qui bavardent. Il n\'y a donc plus qu\'une solution. Je vais la réveiller.',
      'I see. The dead remember, and the living chatter. There is only one solution left, then. I am going to wake her.']],
  'm20.intro': [
    ['Quatre colosses côte à côte, et pas un n\'a mis les patins ! Les Humains sont prêts. J\'ai signé pour le parquet, tant pis pour ma retraite.',
      'Four colossi side by side, and not one put on slippers! The Humans are ready. I have signed for the floor, and never mind my pension.'],
    ['Les Elfes seront là. On nous reproche d\'être un peu voyants. Ce matin, face à tout ce blanc, je prends cela pour une vocation.',
      'The Elves shall be there. People say that we are rather showy. This morning, facing all this white, I take it as a calling.'],
    ['Les Nains aussi ! On a graissé Père Piston, on a graissé les haches, et quelqu\'un a graissé mon siège. On s\'expliquera après la victoire !',
      'The Dwarves too! We greased Old Piston, we greased the axes, and somebody greased my chair. We shall talk about that after the victory!'],
    ['Les Morts-vivants contresignent. Nous avons déjà été effacés une fois, Feue Majesté. Cela ne nous a pas réussi, et nous sommes revenus.',
      'The Undead countersign. We have been erased once already, Late Majesty. It did not suit us, and we came back.']],
  'm20.boss': [
    ['Permettez que je vous présente la Grande Gomme. Elle a effacé des mers, des étoiles, et un oncle à moi. Elle est très douce. Ne bougez plus.',
      'Allow me to introduce the Great Eraser. She has erased seas, stars, and an uncle of mine. She is very gentle. Please hold still.']],
  'm20.phase2': [
    ['Elle se retire derrière ses Plumiers ! Tant qu\'ils sont ouverts, elle se refait à neuf. Refermez-les tous les trois, et tapez fort, elle s\'use !',
      'She is retreating behind her Pencil Cases! As long as they are open, she is good as new. Shut all three, and hit hard, she does wear down!']],
  'm20.phase3': [
    ['Ma main... Je ne vois plus ma main. Ce n\'était pas prévu. J\'étais pourtant propre. J\'ai toujours été propre.',
      'My hand... I can no longer see my hand. This was not planned. And yet I was clean. I have always been clean.'],
    ['Elle efface son maître. Continuez, vite ! Et vous, Inspecteur, tenez ma plume. Tenez-la fort, et pensez à quelque chose de sale.',
      'She is erasing her master. Keep going, quickly! And you, Inspector, hold my quill. Hold it tight, and think of something dirty.']],
  'm20.outro': [
    ['Il reste un nom, au bas d\'une page. Je crois que c\'est le mien. C\'est étrange. Il y a un pâté dessus, et je n\'ai pas envie de l\'enlever.',
      'There is one name left, at the bottom of a page. I believe it is mine. How strange. There is a blot on it, and I do not wish to remove it.'],
    ['Ne bougez pas, je vous refais un visage. Voilà. Le nez est de travers. C\'est exprès : ainsi, on saura toujours que c\'est vous.',
      'Hold still, I am drawing you a new face. There. The nose is crooked. That is on purpose: this way, we shall always know that it is you.']],
  'm20.epilogue': [
    ['Majesté, le boulanger a retrouvé son oreille, et le salon ses traces de doigts. J\'ai fait encadrer la plus belle. C\'est la vôtre, je crois.',
      'Majesty, the baker has his ear back, and the parlour its fingerprints. I have had the finest one framed. It is yours, I believe.'],
    ['La forêt penche, et je ne corrige plus rien. J\'ai même gardé la feuille à l\'envers. Elle a du caractère. Que cela ne sorte pas d\'ici.',
      'The forest leans, and I have stopped correcting it. I even kept the upside-down leaf. It has character. Not a word of this to anyone.'],
    ['La Grande Gomme, on l\'a débitée en cales ! Plus une table qui boite dans toute la montagne. Rien ne se perd, chef, tout se boit !',
      'We cut the Great Eraser into wedges! Not one wobbly table left in the whole mountain. Nothing goes to waste, chief, and everything gets drunk!'],
    ['Dossier « Page blanche » : classé, taché, signé par tous. Un monde sans tache n\'aurait gardé aucun souvenir de vous, Feue Majesté. Celui-ci, si.',
      'The “Blank Page” file: closed, stained, signed by all. A spotless world would have kept no memory of you, Late Majesty. This one will.']],
};
