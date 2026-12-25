# Équilibrage

Les royaumes IA jouent entre eux, sans affichage, avec les mêmes règles et la même simulation que le jeu. Une partie de 20 minutes se calcule en une seconde environ.

## Lancer un tournoi

```
npm run balance                                   # races entre elles, niveau Normal, 240 parties
npm run balance -- --mode level                   # chaque niveau contre le précédent (--level 3 : seulement Difficile contre Normal)
npm run balance -- --mode mood                    # tempéraments
npm run balance -- --mode heroes --race elf       # une seule classe de héros, ou toutes sauf une, contre l'armée variée
npm run balance -- --mode teams                   # 3 à 6 royaumes, en équipes ou chacun pour soi
npm run balance -- --mode watch --races human,elf --map oasis --seed 7   # une partie racontée minute par minute
```

Options : `--games N`, `--level 0..4`, `--jobs N` (fils en parallèle), `--seed N`, `--minutes N` (plafond), `--map id|small|medium|large`, `--json fichier`.

## Méthode

- Chaque affiche est jouée deux fois, départs échangés, sur la même carte et la même graine. 12 cartes de duel tournent : les fixes et des aléatoires petites et moyennes, dans les 4 ambiances.
- On règle avec des graines, puis on mesure avec d'autres (`--seed`) : un réglage qui ne tient que sur ses graines d'essai ne vaut rien.
- `±` est l'intervalle à 95 %. En dessous de 100 parties, un écart de 10 points ne prouve rien.
- Leviers : `src/sim/content/*.ts` pour les règles, `src/bot/profile.ts` pour l'écart entre niveaux et tempéraments, `src/bot/plans.ts` pour les ouvertures, `src/bot/weights.ts` pour les priorités d'intendance. Les primes doivent rester des multiples de `RULES.flagStep`.

## Derniers chiffres (25/12/2026, graine 40001, or de départ 1500, monstres normaux, brouillard)

| Objectif | Mesure |
|---|---|
| Durée médiane en duel, niveau Normal : 18 à 30 min | 19,2 min (80 % des parties entre 14,7 et 27,3) |
| Plus de 90 % de parties décidées avant la mort subite, niveau Normal | 99 % |
| Chaque race entre 40 et 60 % (300 duels, ±8) | Humains 48, Elfes 47, Nains 48, Morts-vivants 57 |
| Facile bat Paisible (80 parties) | 94 % ±5 |
| Normal bat Facile | 78 % ±9 |
| Difficile bat Normal | 68 % ±10 |
| Tyran bat Difficile | 83 % ±8 |
| Tempéraments (180 duels, ±9) | agressif 54, équilibré 48, économe 48 |

Duels de races, niveau Normal (la ligne bat la colonne, 50 parties par case, ±14) :

| | Humains | Elfes | Nains | Morts-vivants |
|---|---|---|---|---|
| **Humains** | | 58 % | 50 % | 36 % |
| **Elfes** | 42 % | | 48 % | 52 % |
| **Nains** | 50 % | 52 % | | 42 % |
| **Morts-vivants** | 64 % | 48 % | 58 % | |

Tempéraments, par partie : l'agressif ne pose aucune tour et déclare sa première attaque vers 16 min, l'équilibré vers 18 min avec 2 comptoirs, l'économe vers 20 min avec 5 comptoirs et 2 tours.

Grandes parties (42, en équipes ou chacun pour soi) : médiane 23,8 min, 93 % décidées avant la mort subite.

## Points faibles connus

- **Quatrième guilde** (mage, barde, bombardier, banshee) : 1 à 7 % des recrues au niveau Normal, parce qu'elle arrive tard dans une partie de 20 min. S'en passer ne coûte rien de mesurable. Chaque race a en revanche deux classes capables de porter seules une armée : chevalier et rôdeur, lame et archer, briseur et arbalétrier, chevalier de la mort et goule.
- **Morts-vivants sans goules** : 6 % de victoires. Leur ouverture en dépend.
- **À plus de deux royaumes**, Humains (28 %) et Nains (25 %) gagnent moins que les Elfes (49 %) et les Morts-vivants (44 %). L'échantillon est petit (±13) et les places ne sont pas réparties également.
- **Quatre royaumes chacun pour soi sur l'Oasis** : 3 parties sur 6 sont allées à la mort subite.
- Entre niveaux élevés, les parties s'allongent : 12 % de mort subite sur l'ensemble des affiches entre niveaux.
