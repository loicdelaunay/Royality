# Équilibrage

Les royaumes IA jouent entre eux, sans affichage, avec les mêmes règles et la même simulation que le jeu. Une partie de 20 minutes se calcule en une seconde environ.

## Lancer un tournoi

```
npm run balance                                   # races entre elles, niveau Normal, 240 parties
npm run balance -- --mode level                   # chaque niveau contre le précédent (--level 3 : seulement Difficile contre Normal)
npm run balance -- --mode mood                    # tempéraments
npm run balance -- --mode heroes --race elf       # une seule classe de héros, ou toutes sauf une, contre l'armée variée
npm run balance -- --mode teams                   # 3 à 6 royaumes, en équipes ou chacun pour soi
npm run balance -- --mode gifts --what alone      # un objet légendaire offert à un seul des deux camps (ou : items, summits, choices)
npm run balance -- --mode watch --races human,elf --map oasis --seed 7   # une partie racontée minute par minute
```

Options : `--games N`, `--level 0..4`, `--jobs N` (fils en parallèle), `--seed N`, `--minutes N` (plafond), `--map id|small|medium|large`, `--json fichier`.

## Méthode

- Chaque affiche est jouée deux fois, départs échangés, sur la même carte et la même graine. 12 cartes de duel tournent : les fixes et des aléatoires petites et moyennes, dans les 4 ambiances.
- On règle avec des graines, puis on mesure avec d'autres (`--seed`) : un réglage qui ne tient que sur ses graines d'essai ne vaut rien.
- `±` est l'intervalle à 95 %. En dessous de 100 parties, un écart de 10 points ne prouve rien.
- Leviers : `src/sim/content/*.ts` pour les règles, `src/bot/profile.ts` pour l'écart entre niveaux et tempéraments, `src/bot/plans.ts` pour les ouvertures, `src/bot/weights.ts` pour les priorités d'intendance, `TRIM` dans `src/bot/edicts.ts` pour la popularité d'un édit, `SUITS` dans `src/bot/legends.ts` pour le porteur idéal d'un objet, `RULES.quest*` et `RULES.royal*` pour le nombre d'objets par partie. Les primes doivent rester des multiples de `RULES.flagStep`.

## Derniers chiffres (25/12/2026, or de départ 1500, monstres normaux, brouillard)

Niveau Normal : 540 duels sur graines neuves (57001 et 58001), avec édits et objets légendaires.

| Objectif | Mesure |
|---|---|
| Durée médiane en duel : 17 à 26 min | 19,8 min (80 % des parties entre 15,5 et 27,6) |
| Au moins 95 % de parties décidées avant la mort subite | 99,8 % |
| Chaque race entre 42 et 58 % (±6) | Humains 47, Elfes 50, Nains 51, Morts-vivants 53 |
| 2 à 4 objets légendaires par partie | 3,3 en moyenne ; 84 % des parties entre 2 et 4 |
| Aucun édit pris dans moins de 8 % ou plus de 85 % des cas où il est accessible | 7 % (`dwarf_war3`, 3 fois sur 44) à 81 % (`dwarf_wealth1`) |
| Le royaume qui a le premier objet gagne au plus 62 % | **67 %**, et 63 % à or comparable : non atteint, voir plus bas |
| Facile bat Paisible, Normal bat Facile (100 parties par ligne) | 93 % ±5, 88 % ±6 |
| Difficile bat Normal, Tyran bat Difficile | 74 % ±9, 76 % ±8 |

Un royaume Normal proclame 2,9 édits par partie : le premier vers 10 min, le rang 2 vers 15, le sommet vers 22. Paisible en proclame un au plus.

Grandes parties (42, de 3 à 6 royaumes, avant les dernières retouches) : médiane 23,4 min, toutes décidées par un siège, 6 objets par partie. Humains 23 %, Nains 35 %, Morts-vivants 42 %, Elfes 45 % (±13).

Les tempéraments n'ont pas été remesurés depuis l'arrivée des légendes.

## Un objet fait-il gagner, ou va-t-il au gagnant ?

Compter les victoires des détenteurs trompe : 65 à 76 % selon l'objet, mais les objets gagnés dans les trois dernières minutes le sont à plus de 90 % par le futur vainqueur, qui tient déjà le terrain. Ceux gagnés plus de 10 min avant la fin : 58 %. Pour isoler l'effet, `--mode gifts` offre l'objet à une minute fixe :

- à un seul camp, à 8 min (480 parties) : ce camp gagne 51 % (±4). L'avance n'est pas écrasante ; on peut même trouver les objets sages ;
- aux deux camps, un objet différent (528 parties, ±10) : de 40 % (plume du phénix) à 64 % (œuf de dragon) ;
- les sommets, à 14 min, entre royaumes de même race (480 parties, ±11, avant les derniers réglages) : 39 à 64 %.

Les objectifs disputés vont au plus fort (74 à 90 % de victoires finales), les quêtes personnelles presque à n'importe qui (53 à 75 %) : la première quête personnelle est donc remise à 2 min 30 et le premier objectif disputé attend 7 min 30.

## Points faibles connus

- **Premier objet : 67 %** au lieu de 62. C'est un signe de bonne santé du royaume plus qu'une cause ; le réduire davantage demanderait d'aider le perdant.
- **Sommets** : ils arrivent dans une partie sur quatre environ au niveau Normal, qui se termine souvent avant. Peu de cas par sommet : leur popularité reste à ±10 points.
- **Difficile et Tyran** recrutent peu (6 à 8 héros par partie) et misent sur leurs anciens ; un tiers des Difficile tombe sans avoir proclamé d'édit.
- **Quatrième guilde** (mage, barde, bombardier, banshee) : rare au niveau Normal, sauf quand un édit la favorise.
- **À plus de deux royaumes**, les Humains gagnent moins que les autres.

# Équilibrage de la campagne

```
npx tsx tests/scenario/arena.ts                                                   # 20 missions, joueurs Paisible à Difficile, réglage Normal
npx tsx tests/scenario/arena.ts --ids m05 --levels 2,3 --difficulty heroic --games 20
npx tsx tests/scenario/arena.ts --ids m02 --levels 2 --watch --seed 107           # raconte une partie
```

Le joueur automatique (`tests/scenario/play.ts`) est une IA d'escarmouche installée à l'emplacement du joueur, plus un conseiller qui pose les primes que demande l'objectif et retire celles qui envoient les héros mourir un par un. Il ne lit pas les dialogues, n'emporte pas de relique et n'escorte pas mieux qu'un débutant : un humain attentif devrait faire mieux en réussite, et prendre un peu plus de temps. Au niveau Difficile, ce conseiller a quelques réflexes de plus (seconde garde pour Rature en m15, or du sommet mis de côté en m16, tours en m18, pas de recrue fragile en m19) : une part de l'écart avec le niveau Normal vient de là.

Derniers chiffres (26/12/2026, leçons de guilde comprises ; 12 parties par case, 24 pour m12 en Normal, 8 en Conte, donc ±15 à ±28 points) :

| Mission | Paisible | Normal | Difficile | Durée médiane (Difficile) | Conte (Normal) | Héroïque (Difficile) |
|---|---|---|---|---|---|---|
| m01 | 100 % | 100 % | 100 % | 2 min | 100 % | 100 % |
| m02 | 42 % | 75 % | 100 % | 6 min | 100 % | 100 % |
| m03 | 0 % | 92 % | 100 % | 13 min | 100 % | 67 % |
| m04 | 33 % | 83 % | 67 % | 10 min | 100 % | 67 % |
| m05 | 33 % | 100 % | 67 % | 8 min | 100 % | 42 % |
| m06 | 50 % | 100 % | 83 % | 11 min | 100 % | 50 % |
| m07 | 0 % | 58 % | 92 % | 12 min | 100 % | 67 % |
| m08 | 8 % | 75 % | 75 % | 12 min | 100 % | 17 % |
| m09 | 25 % | 75 % | 100 % | 13 min | 100 % | 100 % |
| m10 | 0 % | 58 % | 83 % | 16 min | 100 % | 42 % |
| m11 | 33 % | 67 % | 92 % | 12 min | 100 % | 33 % |
| m12 | 4 % | 71 % | 83 % | 14 min | 100 % | 50 % |
| m13 | 0 % | 42 % | 67 % | 8 min | 100 % | 8 % |
| m14 | 0 % | 75 % | 75 % | 14 min | 100 % | 25 % |
| m15 | 0 % | 33 % | 75 % | 13 min | 88 % | 33 % |
| m16 | 0 % | 75 % | 50 % | 17 min | 100 % | 58 % |
| m17 | 0 % | 8 % | 50 % | 12 min | 88 % | 25 % |
| m18 | 0 % | 8 % | 67 % | 15 min | 100 % | 17 % |
| m19 | 0 % | 0 % | 67 % | 13 min | 100 % | 33 % |
| m20 | 8 % | 8 % | 58 % | 19 min | 100 % | 58 % |

À savoir :
- Cibles, atteintes : en réglage Normal, un joueur automatique Difficile réussit 65 à 100 % de chaque mission du livre I et 45 à 85 % de chaque mission du livre II ; Paisible échoue presque toujours au livre II.
- Le niveau Normal devait faire moins bien que Difficile au livre II : c'est net en m13, m15 et de m17 à m20, pas en m14 (égalité) ni en m16, où il fait mieux (75 % contre 50 %) sans doute parce qu'il réveille plus souvent son propre colosse.
- m17 à m20 sont très sélectives : le niveau Normal n'y gagne qu'une partie sur douze, aucune en m19. En Conte il les gagne.
- Paisible n'attaque presque jamais : m03 et m09 ne finissent pas avec lui, sans qu'il les perde vraiment.
- m07 est une mission d'épargne : tout se joue au temps qu'il reste pour réunir l'or, d'où une bourse de départ de 2 100.
- m09 se joue en un vol réussi (7 à 9 min) ou en une guerre longue (jusqu'à 40 min) si le premier essai échoue ; la cour se rendort après 45 s de calme.
- m17 : aucun joueur automatique n'a rasé les trois camps ; l'étoile n'est prouvée que par la visite forcée des tests.
- m12 : les héros alliés frappent moins fort (-25 %), sinon Paisible gagnait près d'une fois sur trois. `might` y est très sensible : 0,20 donne 96 % à Difficile, 0,25 en donne 63.
- m18 a un seuil raide : un cran de marée en plus en Héroïque fait passer de 75 % à 0 %.
- m20 : les héros alliés frappent moins fort (-55 %), sinon ils usent la Gomme sans le joueur et Paisible gagne une fois sur deux.
- Leviers : tailles de bandes et horaires dans `missions/act*.ts`, `might` et `crust` (`missions/boss.ts`, plafonné à 0,9 par le combat) pour les colosses de fin, `difficulty.ts` pour les réglages.

## Après l'ajout des maîtrises (0.3.0)

480 duels, niveau Normal, graine 9100 : médiane 19,1 min, tous finis par siège. Humains 56 %, Elfes 48 %, Nains 52 %, Morts-vivants 44 % (±6). Premier objet légendaire : 65 % de victoires, 61 % à or comparable. Les héros de soutien des IA restent peu nombreux et de bas niveau (1,4 à 1,9 en moyenne).

## Leçons de guilde (0.4.0)

320 duels, niveau Normal, après les dernières retouches de capacités : humains 47 %, elfes 47 %, nains 56 %, morts-vivants 51 % ; médiane 19 à 20 min. Leçons suivies par royaume et par partie : palier 1, 2,3 (vers 8 min) ; palier 2, 1,1 (vers 11 min) ; palier 3, 0,2 (vers 17 min).

## Colosses (0.4.0)
- Force : quatre héros de niveau 5 équipés n'en viennent pas à bout, huit l'abattent le plus souvent en une demi-minute ; seul, il rase une guilde en 13 à 28 s (labo de 24 combats par colosse).
- Rareté : il exige un sommet, proclamé dans un quart des duels environ, souvent quand la partie est déjà gagnée. Entre IA : presque jamais en duel (0 sur 96 en Normal, 2 sur 72 en Difficile, vers 31 min), 17 % des parties à 3 royaumes et plus (24 parties), vers 24 min.

## À reprendre : les races en Difficile
Les races sont équilibrées au niveau Normal. En Difficile, non, et c'était déjà vrai en 0.3.3 : sur 144 duels neufs, morts-vivants 71 %, nains 57 %, humains 39 %, elfes 33 % (±11). Dix variantes de l'IA elfe ont été essayées ; la meilleure sur les premières parties (poids du niveau Normal, 35 % contre 19 %) a fait pire sur des parties neuves (21 % contre 33 %) : rien n'a été changé.
