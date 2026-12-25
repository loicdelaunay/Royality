# Objets légendaires, arbre de recherche, campagne

Complète [SPEC.md](SPEC.md) (déterminisme, style, règles générales : tout y reste valable). Décisions du propriétaire, 25/12/2026 :
objets rares obtenus par des objectifs et **confiés par le joueur à un héros**, avec une compétence spéciale ; un arbre de recherche **par race, avec des choix exclusifs** ; une campagne de **12 missions, une seule histoire en 4 actes**, à la difficulté croissante et aux vrais objectifs.

Données : `src/sim/content/{items,doctrines,mods}.ts`, `src/sim/scenario/meta.ts`, constantes `RULES.quest*`, `RULES.royal*`, `RULES.drop*`, `RULES.rebirth*`. Types : `src/sim/types.ts` (Drop, Quest, RoyalQuest, ScenarioState, Mod, DoctrineDef, ItemDef).

## 1. Édits (arbre de recherche)
- 12 par race, 3 branches (Richesse, Guerre, Savoir). Rang 1 → rang 2 « a » OU « b » (exclusifs) → sommet. Un seul sommet par partie, toutes branches confondues.
- Rang 1 dès le palais 1, rang 2 au palais 2, sommet au palais 3. Un édit à la fois, préparé au palais (`player.edict`), payé d'avance, annulable et remboursé. Si le palais tombe, tout s'arrête.
- Les recherches du marché et de la forge (ce que les héros peuvent acheter) ne changent pas : l'arbre s'y ajoute.
- Effet immédiat à la proclamation, pour les héros présents et futurs (PV max recalculés en gardant la proportion).

## 2. Objets légendaires
- 12 objets, chacun au plus une fois par partie (`itemsSeen`). Un héros en porte un seul. Capacité spéciale + petit bonus.
- Un objet gagné arrive au trésor (`relics`). Le joueur le confie à un héros vivant, où qu'il soit (`giveItem`) ; si ce héros en portait déjà un, l'ancien revient au trésor.
- Le porteur meurt : l'objet tombe à terre (`drops`). Tout héros qui passe à moins de `dropRadius` le prend : il l'équipe s'il n'en a pas, sinon l'objet part au trésor de son royaume. Les héros proches ont envie d'aller le ramasser (activité `loot`), d'autant plus qu'ils sont cupides. Sans preneur après `dropReturnTicks`, un pigeon le rend au dernier propriétaire encore en vie (sinon il disparaît).
- Plume du phénix : le porteur qui tombe se relève sur place à 60 % de ses PV, au plus une fois toutes les 4 minutes ; sinon il meurt normalement.
- Royaume éliminé : ses objets au trésor et ceux de ses héros tombent autour de son palais.

## 3. Comment les gagner en escarmouche (`options.legends`)
**Objectifs disputés**, visibles de tous sur la carte dès leur apparition, un seul à la fois, à égale distance des palais autant que possible, jamais collés à un bâtiment :
- *Autel* : occuper le cercle (`altarRadius`) avec au moins un héros sans héros ennemi dedans ; premier royaume à `altarTicks` cumulés. Le compteur ne redescend pas.
- *Bête légendaire* (`leg_boar`, `leg_owl`, `leg_knight`) : rôde autour de son point ; le royaume qui lui a infligé le plus de dégâts gagne à sa mort.
- *Coffre maudit* (`quest_chest`) : on le force en le frappant ; à 75, 50 et 25 % de ses PV il libère des gardiens ; le plus de dégâts gagne.
Non réussi à temps : il disparaît, le suivant viendra. Le joueur y envoie ses héros par les primes habituelles (attaque sur la bête ou le coffre, défense sur l'autel) ; les héros curieux ou courageux ont aussi une petite envie d'y aller d'eux-mêmes.

**Quête personnelle**, remise à chaque royaume (`royalQuest`) : tuer N monstres, raser N tanières, amener un héros au niveau N, gagner N or, tenir N comptoirs, verser N or de primes. Réussie : un objet. Deux au plus par partie.

Cible : 2 à 4 objets par partie de 20 minutes à deux royaumes.

## 4. Campagne
- 12 missions débloquées l'une après l'autre, 3 réglages (Conte, Normal, Héroïque) : ennemis ×0,75 / ×1 / ×1,3 en PV et dégâts, IA d'un niveau de moins ou de plus.
- Une étoile par mission réussie, une par objectif secondaire (3 au plus). Les objectifs principaux ratés font échouer la mission.
- Première réussite : l'objet `reward` entre au **reliquaire**. Avant chaque mission, on peut en emporter un (`scenario.relic`), confié ensuite au héros de son choix.
- Pas d'objectifs disputés ni de quêtes personnelles en campagne, sauf ceux de la mission. L'arbre de recherche y est disponible à partir de la mission 3.
- Les répliques sont des événements `dialog` ; en solo, la partie se met en pause pendant les dialogues d'ouverture et de fin, pas pendant les autres.
- Solo uniquement. La sauvegarde solo fonctionne en campagne.
