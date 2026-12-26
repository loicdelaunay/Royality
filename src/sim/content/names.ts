/**
 * Noms propres des héros, par classe. Données pures, sans dépendance : la simulation y pioche avec son propre tirage.
 * Ne pas réordonner à la légère : l'indice tiré doit donner le même nom sur tous les appareils d'une partie.
 */
import type { UnitTypeId } from '../types.ts';

export const HERO_NAMES: Record<UnitTypeId, readonly string[]> = {
  // ── Humains : noblesse de province et diplômes douteux
  human_knight: [
    'Gontran l’Hésitant', 'Sire Bérenger Sans-Monture', 'Aldebert le Presque-Brave', 'Dame Hildegarde Coup-de-Boule',
    'Foulques l’Encombrant', 'Enguerrand Tôle-Froissée', 'Dame Ermengarde la Ponctuelle', 'Thibault Première-Ligne',
    'Sire Eudes du Mauvais-Virage', 'Adalbert l’Astiqué', 'Dame Clothilde Charge-d’Abord', 'Guibert le Bien-Assuré',
    'Sire Anselme de Trop-Loin', 'Landry Demi-Tour', 'Dame Yolande Porte-Fermée', 'Roderic le Cabossé',
  ],
  human_ranger: [
    'Perrin Trois-Raccourcis', 'Maude l’Égarée', 'Colin Sent-la-Fougère', 'Aliénor Pas-Vu-Pas-Prise',
    'Josselin Carte-à-l’Envers', 'Robine Courant-d’Air', 'Gaspard la Brindille', 'Ysoline Œil-de-Faucon-Myope',
    'Hugolin Feu-de-Camp', 'Berthe Longue-Vue', 'Amaury le Crotté', 'Sidonie Part-Devant',
    'Tiphaine C’est-Tout-Droit', 'Firmin Bottes-Trouées', 'Odilon Qui-Va-Là', 'Garin l’Introuvable',
  ],
  human_cleric: [
    'Sœur Pétronille la Pansue', 'Frère Anselme Amen-Vite', 'Sœur Bertille du Sparadrap', 'Frère Onésime l’Indulgent',
    'Mère Scholastique Ça-Pique-Un-Peu', 'Frère Basile Double-Dîme', 'Sœur Philomène la Sonore', 'Frère Célestin Goupillon',
    'Sœur Radegonde Respirez-Fort', 'Frère Évariste le Bénin', 'Abbé Théodule Trois-Messes', 'Sœur Euphrasie Tisane',
    'Frère Hilarion du Bon-Vin', 'Sœur Apolline la Miséricorde', 'Frère Pacôme Tape-Doucement', 'Mère Gudule la Patiente',
  ],
  human_mage: [
    'Maître Ignace Sourcils-Brûlés', 'Philibert l’Inflammable', 'Dame Mélisande Mauvais-Dosage', 'Archibald Presque-Diplômé',
    'Maître Zénon l’Approximatif', 'Dame Ursule Trois-Fois-Boum', 'Barnabé Livre-à-l’Envers', 'Maître Agrippin Recule-Un-Peu',
    'Dame Hermeline Chapeau-Fumant', 'Cornelius Redoublant', 'Maître Balthazar Note-de-Bas-de-Page', 'Dame Isolde Ça-Va-Chauffer',
    'Prosper la Mauvaise-Formule', 'Dame Viviane Oups', 'Maître Honoré du Grand-Trou', 'Théophraste l’Incompris',
  ],
  // ── Elfes : lyrisme, dédain et pollen
  elf_blade: [
    'Sylvandre Mèche-Parfaite', 'Aëlline Pas-Une-Égratignure', 'Faëndil le Trop-Souple', 'Vélisande Double-Pirouette',
    'Ézorïn Soupir-Tranchant', 'Zéphyrane Vent-dans-les-Cheveux', 'Calandrel l’Insaisissable', 'Ismëlle Entrechat',
    'Flaviel Profil-Gauche', 'Amarëlle la Condescendante', 'Aurélion Trois-Siècles-d’Escrime', 'Cristalyn Lame-de-Rosée',
    'Vaëlis Coup-de-Grâce', 'Ondaël Sans-Transpirer', 'Fanduel le Chorégraphe', 'Ilÿana Taille-Fine',
  ],
  elf_archer: [
    'Eldorin J’avais-Visé-l’Autre', 'Sylfaë Mille-Pas', 'Lorindel Œil-au-Ciel', 'Nessaë Flèche-Facturée',
    'Aramël Vise-la-Pomme', 'Tindaline Corde-Sensible', 'Garandel Sans-Pitié-pour-les-Cibles', 'Elwynn Plume-au-Vent',
    'Aldirin Deux-d’un-Coup', 'Maëwen la Lointaine', 'Roméril Dans-le-Mille-ou-Presque', 'Faënise Carquois-Vide',
    'Lindoriel Souffle-Court', 'Bélouan Tir-à-Blanc', 'Oriane Haute-Branche', 'Sarëlos l’Embusqué',
  ],
  elf_druid: [
    'Moussebert Barbe-Fleurie', 'Fougèrine la Paisible', 'Chênebran Racine-Profonde', 'Ombeline Parle-aux-Orties',
    'Gui-d’Automne le Compostable', 'Bruyère l’Ancienne', 'Sorbiel Ami-des-Limaces', 'Églantine Pique-Quand-Même',
    'Lierrobin le Collant', 'Saulenne Pleure-Souvent', 'Bouleaudan Peau-Blanche', 'Mandragorine Crie-Fort',
    'Tilleul le Somnolent', 'Campanule Trois-Pollens', 'Houxelin l’Épineux', 'Pervenche Pieds-Nus',
  ],
  elf_bard: [
    'Mélodias Encore-Un-Couplet', 'Cythara la Désaccordée', 'Rondelin Faux-Bourdon', 'Sérénade d’Au-Dessous-du-Balcon',
    'Allegrio Payé-au-Vers', 'Lyriane Contre-Ut', 'Fabliel le Long-Refrain', 'Madrigaline Rappel',
    'Trilluin Rime-Pauvre', 'Harpiel des Tavernes', 'Cantiline Tout-en-Mineur', 'Vibratiël l’Interminable',
    'Odelin Mon-Public', 'Ballandine Sans-Tomates', 'Luthiel Trois-Accords', 'Arpégine la Diva',
  ],
  // ── Nains : barbes, dettes et charpente
  dwarf_breaker: [
    'Brogni Casse-d’Abord', 'Hilda Poing-d’Enclume', 'Thorgrumm Porte-ou-Mur', 'Borda la Démolition',
    'Gundrak Sans-Plan', 'Ragna Barbe-Tressée', 'Durbold Tête-de-Bélier', 'Magni Pioche-Bénie',
    'Skaldi le Mur-Porteur', 'Frida Toc-Toc', 'Grimbur Devis-Gratuit', 'Olga Gravats',
    'Balgrim le Discret (non)', 'Torvald Un-Coup-Suffit', 'Dagna Front-de-Granit', 'Krom Petit-Mais-Large',
  ],
  dwarf_crossbow: [
    'Norrik Carreau-Compté', 'Sigrun Double-Verrou', 'Bifrik l’Économe', 'Astrid Tir-Remboursé',
    'Dolgrin Œil-de-Taupe', 'Helga Manivelle', 'Vestri Recharge-Lentement', 'Thyra Pleine-Poire',
    'Oïn-Oïn le Geignard', 'Gerda la Mécanique', 'Farli Cran-de-Sûreté', 'Runa Grosse-Pointe',
    'Bombrik Lunettes-Épaisses', 'Ingrid la Tatillonne', 'Snorri Garde-les-Carreaux', 'Ulfa Deux-Sous-le-Tir',
  ],
  dwarf_priest: [
    'Père Bardin Sainte-Pinte', 'Mère Gudrun Rune-Lisible', 'Odrik Marteau-Pieux', 'Sigga la Grande-Barbe',
    'Père Hroald Tape-et-Bénis', 'Mère Brunhilde du Tonneau', 'Eitri Psaume-de-Forge', 'Père Magnar l’Orthographe',
    'Mère Yrsa Encens-de-Houille', 'Orm le Dévot-Pesant', 'Père Skafti Runes-à-Crédit', 'Mère Hallbera Soupe-Chaude',
    'Père Ketil Genou-qui-Craque', 'Alvis Prière-Courte', 'Mère Thora l’Inusable', 'Père Gimbrun Avant-Dernier-Verre',
  ],
  dwarf_bombardier: [
    'Pyrrik Mèche-Courte', 'Dynna la Déflagration', 'Bruni Neuf-Doigts', 'Boumdur l’Assourdi',
    'Greta Hein-Quoi', 'Fulmo Sans-Barbe', 'Etna Poudre-aux-Yeux', 'Tromblik Éloignez-les-Enfants',
    'Salpêtra la Distraite', 'Grizzold Oups-Ma-Mèche', 'Kaboumir le Retraitable', 'Brünna Double-Dose',
    'Tonnerik Compte-Jusqu’à-Deux', 'Ragnild Cratère', 'Obuss le Rondouillard', 'Vulka Ça-Fume-Encore',
  ],
  // ── Morts-vivants : administration de l'au-delà
  undead_deathknight: [
    'Mortimer l’Encore-Debout', 'Dame Sépulchra Froide-Poigne', 'Sire Ossian Vide-Heaume', 'Baron Trépas-Prématuré',
    'Dame Nécrophie de Bas-Tombeau', 'Sire Macchab d’Outre-Loge', 'Gauvain le Regretté', 'Dame Lugubrie Trois-Glas',
    'Comte Rigor de Mortis', 'Sire Crépin des Crêpes-Noirs', 'Dame Cinéraria l’Incinérée-Deux-Fois', 'Sire Funeste le Ponctuel',
    'Baron Caveau-Humide', 'Dame Épitaphe la Brève', 'Sire Requiem l’Essoufflé', 'Vicomte Poussière',
  ],
  undead_ghoul: [
    'Grignote', 'Rogne-Tibia', 'Mâchouille l’Affamée', 'Croque-Reste',
    'Gloup Deux-Mâchoires', 'Lèche-Dalle', 'Rotule', 'Bave-Beaucoup',
    'Tante Suzette', 'Finis-ton-Assiette', 'Gratte-Cercueil', 'Miette',
    'Encore-Faim', 'Vertèbre le Dodu', 'Renifle-Mollet', 'Petit-Creux',
  ],
  undead_necromancer: [
    'Docteur Exhumé Fossoyard', 'Maître Morbide Réveille-Voisins', 'Dame Ossuaria Puzzle', 'Professeur Lazare Encore-Vous',
    'Maître Crâne-Pensant', 'Dame Mortelune Pelle-Neuve', 'Docteur Putride Garanti-Un-An', 'Maître Suaire le Repasseur',
    'Dame Thanatie Heures-Supplémentaires', 'Professeur Os-Court', 'Maître Vermoulu Certifié-Conforme', 'Dame Calavéra Cheville-Manquante',
    'Docteur Glas l’Exproprié', 'Maître Fétide de Bonne-Famille', 'Dame Catacombe Au-Fond-à-Gauche', 'Professeur Tibia Emprunté',
  ],
  undead_banshee: [
    'Hurlevine la Discrète', 'Stridelle Contre-Nuit', 'Dame Lamentine', 'Ululie Casse-Vitraux',
    'Gémissande Trois-Octaves', 'Plaintive des Couloirs', 'Morgane Voix-de-Tête', 'Sanglotte l’Inconsolable',
    'Aïe-Aïe-Aïe de Montcrypte', 'Éplorine Mouchoir', 'Criarde Avant-l’Aube', 'Mélancolie d’Outre-Tombe',
    'Funérelle Fausse-Note', 'Opaline Traverse-Murs', 'Larmoyante Sans-Raison', 'Sirène d’Alarme',
  ],
  human_titan: ['Godefroy le Fondateur'],
  elf_titan: ['Vieille-Ramure'],
  dwarf_titan: ['Père Piston'],
  undead_titan: ['Grand-Oncle Fémur'],
};
