# Royality : spécification

Escarmouche de royaumes en papier découpé, dans le navigateur (PC et téléphone). Le joueur est un souverain : il bâtit,
recrute, pose des primes et lance des sorts, mais **ne commande jamais directement ses héros**. Inspiré du genre
« contrôle indirect » ; noms, textes et visuels sont originaux (ne reprendre aucun nom, texte ou image d'un jeu existant).

Contrats à respecter, dans l'ordre d'autorité : `src/sim/types.ts`, `src/sim/api.ts`, `src/sim/content/*`,
`src/game/contracts.ts`, `src/net/protocol.ts`, `src/assets/catalog.ts`, puis ce document.

## 1. Décisions prises avec le propriétaire du projet
- Contrôle 100 % indirect. 4 races asymétriques : Humains, Elfes, Nains, Morts-vivants.
- 2 à 6 royaumes, équipes libres. Salon type « Alerte Rouge » : par emplacement ouvert / fermé / IA, race, couleur, équipe, départ (choisi sur l'aperçu de carte).
- Palais détruit = éliminé. Dernière équipe debout = victoire. Partie visée : 20 à 30 min.
- IA : Paisible, Facile, Normal, Difficile, Tyran. Seul Tyran triche (bonus d'or, annoncé dans le salon). Tempérament : agressif, équilibré, économe.
- 6 cartes fixes + générateur (taille, ambiance, graine). 4 ambiances : prairie, neige, désert, marais maudit.
- Papier découpé : illustrations plates à bord blanc et trait encré, plantées sur un sol de papier ; animations de marionnette.
- Humour ; conseiller royal par race (voix française) ; répliques de héros en bulles de BD. Textes FR (défaut) et EN.
- Multijoueur P2P (WebRTC) mis en relation par un serveur sur VPS derrière un reverse proxy existant ; relais de secours.
  Rejoindre par code, QR code, liste « mon réseau », ou liste publique mondiale. Les parties publiques passent TOUJOURS par le relais (IP cachées).
- Joueur déconnecté : l'IA prend le relais après ~15 s ; il récupère sa place en revenant. Hôte perdu : un autre devient hôte.
- Téléphone en paysage. Un pseudo suffit ; compte facultatif pour garder sa progression ([COMPTES.md](COMPTES.md)). Chat libre en privé, phrases prédéfinies en public.

## 2. Déterminisme (NON NÉGOCIABLE pour src/sim et src/bot)
Chaque appareil exécute la même simulation. Donc, dans `src/sim/**` et `src/bot/**` :
- Interdits : `Math.random`, `Date`, `performance`, `Math.sin/cos/tan/atan/atan2/exp/log/pow/hypot/cbrt`, l'opérateur `**` avec exposant non entier, `Intl`, `localeCompare`,
  tout tri sans départage par `id`, toute itération dont l'ordre dépend d'autre chose que l'insertion ou l'id.
- Permis : `+ - * /`, `Math.sqrt/floor/ceil/round/abs/min/max/imul/trunc/sign`, `src/sim/rng.ts` (via `state.rng` seulement).
- `SimState` est du JSON pur. Les index, grilles et caches vivent hors de l'état et doivent pouvoir être reconstruits à l'identique depuis un instantané :
  `createSimFromSnapshot(s.snapshot())` puis N ticks == N ticks sur l'original (testé). Conséquence : aucun cache ne doit influencer un résultat.
- Les bots tournent DANS la simulation, sur chaque appareil, et leur mémoire est dans `player.botMemory`.

## 3. Règles de jeu
### Économie
Une seule ressource : l'or. Boucle : monstres et primes → bourse des héros → achats (marché, forge, auberge) et impôt de guilde → caisse des bâtiments
→ collecteurs qui sortent du palais, vident les caisses pleines et rapportent l'or. **L'or n'entre au trésor qu'à l'arrivée du collecteur**
(sauf le revenu du palais lui-même, direct). Un collecteur ou une caravane tué lâche son or : le tueur (héros ennemi ou monstre → perdu) l'empoche.
`income` d'un bâtiment = or par minute versé dans SA caisse. Les maisons apparaissent seules près du palais ; elles paient l'impôt.
Comptoirs : constructibles uniquement sur un gisement libre (`map.deposits`), n'importe où d'exploré, sans limite de distance.
- **Humains** : l'or récolté par les collecteurs est multiplié par `humanTaxBonus`. Caravansérail : envoie une caravane vers chaque comptoir/marché à soi ou allié à tour de rôle ; au retour, or = distance × `caravanGoldPerTile`.
- **Elfes** : revenu des tuiles de forêt proches de leurs bâtiments (plafonné, chaque tuile comptée une fois, versé au palais) ; bâtiments qui se régénèrent et montent seuls de niveau (gratuit, lent). Arbre-Mère : soin de zone et compte double pour ses forêts.
- **Nains** : comptoirs ×2, bâtiments plus solides mais plus longs à bâtir, Grand Canon.
- **Morts-vivants** : chaque mort (ami ou ennemi) près de leurs héros/bâtiments rapporte des âmes = or direct ; un ennemi tué peut se relever en squelette ; vol de vie en mêlée ; ils n'achètent pas de nuit à l'auberge (leur auberge est une « Taverne sans joie » : seulement un revenu).

### Constructions
Le placement crée un chantier (`progress` 0) ; des bâtisseurs du palais viennent le monter. Les réparations sont automatiques et gratuites, chantiers d'abord.
Distance max `buildRange` d'un bâtiment **achevé** à soi. Un chantier annulé est remboursé, moins la part que l'ennemi en a abattue ; laissé 60 s sans ouvrier sur un gisement, il cède la place à un rival. Laisser au moins 1 tuile de passage autour de chaque bâtiment. Sol requis : Grass, Dirt, Road, exploré, libre (les unités s'écartent).
Le cimetière apparaît seul à la première mort d'un héros. Les gardes du palais défendent ses abords et réapparaissent.

### Héros
Autonomes. Décision toutes les ~8 ticks (décalée selon l'id) par **score d'utilité** : pour chaque option, un score selon traits, santé, distance, danger, or, + un léger bruit tiré de `state.rng`.
Options : fuir / se soigner (sous un seuil de PV dépendant du courage), boire une potion, acheter (potion, arme, armure, amulette si recherché et assez d'or), se reposer (guilde ou auberge),
suivre une prime (attrait = or × cupidité ÷ distance, pondéré par le danger et la loyauté ; une prime trop faible est REFUSÉE, parfois avec une bulle moqueuse), défendre un bâtiment allié attaqué (loyauté),
chasser les monstres (courage), explorer (curiosité), piller l'ennemi (cupidité + courage, plus tard dans la partie et si en groupe), flâner près de la guilde.
Rester stable : ne changer d'activité que si le nouveau score dépasse nettement l'actuel. Les héros forts sont plus hardis ; ils évitent d'attaquer seuls un palais défendu.
Primes : *attaque* payée à la mort de la cible, partagée selon les dégâts (retirée avant : chacun garde la part déjà gagnée) ; *exploration*, refusée en terrain déjà exploré, aux 3 premiers héros arrivés à moins de `exploreRadius` ; *défense* versée goutte à goutte aux héros présents dans `defendRadius`.
XP partagée entre participants. À la mort : `dead[]`, résurrection payante au cimetière (ordre du joueur, via la file du palais ou du cimetière), niveau et équipement conservés, bourse perdue.
Ils ripostent, soutiennent un allié proche et n'ignorent jamais un ennemi qui les frappe (sauf fuite).

### Combat
dégâts = tirage × (1 + growth × (niveau-1)) × (1 + arme × weaponBonus) × effets, puis réduction 100 / (100 + 6 × armure) (résistance si 'magic'), au moins 1.
Contre bâtiment : × `vsBuilding` (défaut 0.5). Dégâts à distance appliqués à l'impact du projectile. Pas de tir ami.
Effets : stun (rien), root (ne bouge pas), slow/haste (vitesse × (1∓mag)), shield (dégâts subis × (1-mag)), regen/dot (PV/s), bless (dégâts +mag et 10 % de soin des soins), curse (dégâts infligés -mag, subis +mag/2), rage (dégâts +mag, cadence +mag/2), fear (fuit), cloak (non ciblable à plus de 2 tuiles).

### Monstres
Les tanières produisent jusqu'à `max` monstres (× option) qui rôdent autour (rayon ~7) et attaquent ce qui approche. À partir de `raidFirstTick`, une tanière envoie régulièrement son groupe vers le bâtiment le plus proche.
Tanière détruite : or (`reward`) partagé entre ses attaquants, plus d'apparitions. La force croît doucement avec le temps (+4 % PV/dégâts par minute après 5 min, plafonné à +100 %).

### Fin
Palais détruit → le royaume est éliminé : ses bâtiments s'écroulent, ses unités disparaissent, ses primes sont rendues au néant. Abandon = même effet. Ferveur de siège : après 13 min (`RULES.siegeFrom`), les bâtiments des royaumes subissent des dégâts croissants des autres royaumes et se réparent de moins en moins vite, pour que toute partie se décide. Mort subite selon `RULES` en dernier recours : dégâts croissants à tous les palais, que plus rien ne répare.

## 4. Direction artistique (validée par le propriétaire le 25/12/2026 : « papier découpé et minimaliste, sans contour »)
Références validées : `docs/style/ref_*.webp`. **À regarder avant de dessiner quoi que ce soit.**
« Théâtre de papier » : chaque chose est un collage de vrais morceaux de papier de couleur, posé debout sur une table-carte.
- **Minimaliste** : le moins de formes possible, grandes pièces géométriques simples, grands aplats vides. Ni briques, ni rivets, ni textures détaillées, ni dégradés.
- **Pas de contour dessiné.** Les pièces se lisent par leur couleur et par une petite ombre nette (un seul ton plus sombre) que chaque couche projette sur celle du dessous : 3-4 couches visibles. Quelques traits d'encre (#2b2118) seulement pour les yeux et un détail clé.
- Bords coupés aux ciseaux, grain de papier très discret, bord de papier blanc cassé (#f6efdf) d'environ 4 % autour de la silhouette.
- Bon contraste de valeur entre pièces voisines et avec le sol, pour rester lisible à 80 px.
- Personnages trapus (3 têtes de haut), yeux en points, mains simplifiées.
Ombre portée au sol nette et décalée, qui a la forme de la découpe. Le sol est un empilement de feuilles unies : bords d'herbe / terre / eau découpés avec liseré clair et ombre, grain léger.
Zone inexplorée : feuille de papier crème vierge, bord découpé ; explorée mais non visible : papier délavé.
Animations de marionnette : les unités sautillent et basculent en marchant, se penchent pour frapper, tombent à plat en mourant ; les bâtiments se déplient comme un livre pop-up et s'écroulent en se couchant.
Effets : étoiles et onomatopées de BD, confettis, pièces découpées, fumée en volutes de papier.
Palette générale chaude et un peu éteinte ; encre #2b2118, papier #f6efdf, or #e0a526, rouge sceau #b3372b, vert mousse #6f8f4e, bleu nuit #2d4057. Races : humains bleu roi/or/pierre claire, elfes vert tendre/bois clair, nains granit/cuivre, morts-vivants vert spectral/os/gris-bleu (PAS de violet : réservé à la clé magenta).
UI : même matière et même sobriété (feuilles de papier uni superposées, ombres nettes, pas de contours noirs épais, peu d'ornements), très lisible, cibles tactiles ≥ 44 px, police titres « Grenze Gotisch », texte « Alegreya Sans », bulles « Caveat Brush ».

## 5. Cibles techniques
- Tick de sim : < 3 ms en moyenne sur PC à 6 royaumes et ~200 unités ; pics < 12 ms. 60 i/s sur PC, ≥ 30 i/s sur téléphone milieu de gamme.
- Rendu : Three.js WebGL2, InstancedMesh + atlas, ombres = silhouettes projetées à plat (pas de shadow map), DPR plafonné à 2.
- Aucune ressource externe au moment de l'exécution : polices, images, sons servis par nous.
- Conseils de code : TypeScript strict, pas de `any`, fichiers < 600 lignes, commentaires en français, peu nombreux et utiles.
- Textes visibles : uniquement via `src/i18n` (`t('clé')`), jamais en dur. Apostrophes françaises typographiques.
