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
npx tsx tests/scenario/arena.ts                                                   # 12 missions, joueurs Paisible à Difficile, réglage Normal
npx tsx tests/scenario/arena.ts --ids m05 --levels 2,3 --difficulty heroic --games 20
npx tsx tests/scenario/arena.ts --ids m02 --levels 2 --watch --seed 107           # raconte une partie
```

Le joueur automatique (`tests/scenario/play.ts`) est une IA d'escarmouche installée à l'emplacement du joueur, plus un conseiller qui pose les primes que demande l'objectif et retire celles qui envoient les héros mourir un par un. Il ne lit pas les dialogues, n'emporte pas de relique et n'escorte pas mieux qu'un débutant : un humain attentif fait mieux en réussite, et prend un peu plus de temps.

Derniers chiffres (25/12/2026, avec des IA qui se servent des édits ; 12 à 32 parties par case, soit ±15 à ±28 points) :

| Mission | Paisible | Facile | Normal | Difficile | Durée médiane | Conte (Facile) | Héroïque (Difficile) |
|---|---|---|---|---|---|---|---|
| m01 | 100 % | 100 % | 100 % | 100 % | 2 min | 100 % | 100 % |
| m02 | 33 % | 83 % | 94 % | 91 % | 6 min | 83 % | 92 % |
| m03 | 0 % | 58 % | 100 % | 100 % | 15 min | 100 % | 92 % |
| m04 | 25 % | 92 % | 92 % | 100 % | 10 min | 100 % | 83 % |
| m05 | 50 % | 75 % | 91 % | 72 % | 9 min | 92 % | 67 % |
| m06 | 42 % | 75 % | 83 % | 75 % | 11 min | 100 % | 67 % |
| m07 | 0 % | 100 % | 75 % | 75 % | 13 min | 100 % | 42 % |
| m08 | 17 % | 100 % | 83 % | 92 % | 15 min | 100 % | 17 % |
| m09 | 8 % | 92 % | 67 % | 100 % | 15 min | 100 % | 83 % |
| m10 | — | 45 % | 85 % | 90 % | 16 min | 100 % | 50 % |
| m11 | 8 % | 58 % | 60 % | 95 % | 15 min | 100 % | 25 % |
| m12 | 25 % | 83 % | 69 % | 72 % | 14 min | 100 % | 75 % |

À savoir :
- m10 et m11 ont été allégées (bandes plus petites, voisin elfe moins pressé) : depuis que les IA proclament des édits, le joueur automatique n'y gagnait plus qu'une fois sur deux.
- Paisible n'attaque presque jamais : m03 et m09 ne finissent pas avec lui, sans qu'il les perde vraiment.
- m07 est une mission d'épargne : le joueur Facile, qui dépense peu, y réussit mieux qu'en escarmouche.
- m09 se joue en un vol réussi (7 à 9 min) ou en une guerre longue (jusqu'à 40 min) si le premier essai échoue ; la cour se rendort après 45 s de calme.
- Leviers : tailles de bandes et horaires dans `missions/act*.ts`, `might` et `CRUST` pour l'encre des actes III et IV, `difficulty.ts` pour les réglages.

## Après l'ajout des maîtrises (0.3.0)

480 duels, niveau Normal, graine 9100 : médiane 19,1 min, tous finis par siège. Humains 56 %, Elfes 48 %, Nains 52 %, Morts-vivants 44 % (±6). Premier objet légendaire : 65 % de victoires, 61 % à or comparable. Les héros de soutien des IA restent peu nombreux et de bas niveau (1,4 à 1,9 en moyenne).

## Colosses (0.4.0)
- Force : quatre héros de niveau 5 équipés n'en viennent pas à bout, huit l'abattent le plus souvent en une demi-minute ; seul, il rase une guilde en 13 à 28 s (labo de 24 combats par colosse).
- Rareté : il exige un sommet, proclamé dans un quart des duels environ, souvent quand la partie est déjà gagnée. Entre IA : presque jamais en duel (0 sur 96 en Normal, 2 sur 72 en Difficile, vers 31 min), 17 % des parties à 3 royaumes et plus (24 parties), vers 24 min.

## À reprendre : les races en Difficile
Les races sont équilibrées au niveau Normal. En Difficile, non, et c'était déjà vrai en 0.3.3 : sur 144 duels neufs, morts-vivants 71 %, nains 57 %, humains 39 %, elfes 33 % (±11). Dix variantes de l'IA elfe ont été essayées ; la meilleure sur les premières parties (poids du niveau Normal, 35 % contre 19 %) a fait pire sur des parties neuves (21 % contre 33 %) : rien n'a été changé.
