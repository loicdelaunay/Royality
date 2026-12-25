# Chaîne d'assets : images, musiques, voix

Le jeu marche sans aucun fichier généré : images dessinées en code, effets sonores synthétisés, petite musique de secours, conseillers muets.
Cette chaîne remplace peu à peu ces replis par des fichiers définitifs dans `public/assets/`, versionnés avec le dépôt.

Tout tourne sur Vertex AI (« Gemini platform »), projet `galaxyvoyager`, point d'accès `global`, bucket `galaxyvoyager-royality`.
**Plafond : 60 $.** Le registre `tools/assets/ledger.json` (versionné) refuse toute dépense qui le dépasserait.

## Commandes, dans l'ordre

```bash
# 0. Voir sans payer (n'envoie rien)
npx tsx tools/assets/batch.ts plan          # images : nombre, coût ; écrit les demandes complètes dans work/dry-run.jsonl
npx tsx tools/assets/music.ts plan
npx tsx tools/assets/voices.ts plan
npx tsx tools/assets/ledger.ts              # dépenses engagées

# 1. Images de base, puis images dérivées (attaques, niveaux 2-3, portraits), qui prennent les premières pour modèle
npx tsx tools/assets/batch.ts run           # vague 1 (la 2 attend ses modèles)
npx tsx tools/assets/process.ts             # relire tools/assets/work/sheets/*.png AVANT la suite
npx tsx tools/assets/batch.ts run           # vague 2
npx tsx tools/assets/process.ts

# 2. Son
npx tsx tools/assets/music.ts run
npx tsx tools/assets/voices.ts run
```

Les ajouts « légendes et campagne » seuls : `batch.ts run --only 'i/item_*,i/edict_*,u/ink_*,u/leg_*,u/npc_*,u/sum_whelp*,p/rature,p/notary,b/quest_*,b/lair_inkwell*,s/campaign,s/m*'` (86 images, puis 9 en vague 2), `music.ts run --only 'campaign,boss'`, `voices.ts run`.

Tout est **reprenable** : relancer la même commande ne redemande que ce qui manque. Si un lot est coupé en route : `batch.ts resume`.
Conseil : commencer petit, par exemple `batch.ts run --only 'b/human_*_1,u/human_*'`, relire la planche, puis lancer le reste.

| Besoin | Commande |
|---|---|
| Refaire une image | `batch.ts direct --only u/mon_wolf --force` (immédiat, tarif double) ou `run … --force` (par lot) |
| Comparer des essais | `batch.ts run --only u/mon_wolf --takes 3 --force`, puis `batch.ts pick u/mon_wolf 2` |
| Changer une consigne | `tools/assets/prompts/*.ts`, relire avec `prompts.ts --only u/mon_wolf` |
| Imposer un modèle de style | déposer `tools/assets/refs/<race>_<building\|unit\|prop>.webp` (ou `any_…`) |
| Corriger un cadrage | `tools/assets/overrides.json` : `{ "u/human_knight_atk": { "scale": 1.08, "ax": 0.45, "ay": 0.96 } }` |
| Inscrire une dépense faite à la main | `ledger.ts add image "essais de style" 8 0.35` |
| Refaire la finition audio | `music.ts finish`, `voices.ts finish` (rien n'est racheté) |

`--only` accepte plusieurs motifs séparés par des virgules, avec `*`.

## Coûts

Tarifs publics relevés le 25/12/2026 ; l'estimation est remplacée par le coût réel dès que la réponse donne ses jetons.

| Poste | Quantité | Unité | Estimation |
|---|---|---|---|
| Images vague 1, par lot, 1K | 325 | ~0,021 $ | ~6,90 $ |
| Images vague 2, par lot, 1K | 107 | ~0,022 $ | ~2,40 $ |
| Musiques, Lyria 3 Pro | 14 | 0,08 $ | 1,12 $ |
| Voix, Gemini 3.8 Flash TTS | 361 | ~0,003 $ | ~1,10 $ |
| **Une passe complète** | | | **~11,50 $** |

Le coût des voix suppose 25 jetons par seconde d'audio : la doc ne le dit pas, `usageMetadata` tranchera.

## Accès

- Les scripts envoient `Authorization: Bearer proxy-injected` : dans l'environnement cloud, un proxy y met le vrai jeton. Ailleurs : `export GOOGLE_TOKEN_CMD="gcloud auth print-access-token"` (jeton renouvelé à chaque appel).
- Le compte appelant a besoin de `roles/aiplatform.user` sur le projet et d'écrire/lire dans le bucket (`roles/storage.objectAdmin`).
- Le lot, lui, lit et écrit le bucket avec l'agent de service `service-<n° projet>@gcp-sa-aiplatform.iam.gserviceaccount.com`. S'il répond 403, lui donner `roles/storage.objectAdmin` sur le bucket.
- Google déconseille la suppression réversible (« soft delete ») sur un bucket de lots : elle fait payer le stockage de fichiers effacés.

Variables : `ROYALITY_PROJECT`, `ROYALITY_BUCKET`, `ROYALITY_WORK` (brouillons), `ROYALITY_OUT` (sortie), `ROYALITY_LEDGER`.

## Images

Style validé : [docs/style/STYLE.md](style/STYLE.md) (papier découpé minimaliste, sans contour). Le préambule de `prompts/style.ts` en est la copie exacte.
Chaque demande porte la consigne, l'image modèle éventuelle, puis une image de référence de style.

`process.ts` lit `tools/assets/work/raw/<id>.png` et, pour chaque découpe :
détoure si le fond n'est pas transparent, retire les poussières, ajoute le liseré crème s'il manque, remet la clé magenta d'aplomb (rouge = bleu, sinon la teinte laisse un reflet rose), calcule la ligne de sol, puis range en atlas.

Les personnages gardent **la même échelle et la même largeur de cadre** au repos et à l'attaque : le rendu donne à chaque image la même largeur au sol, donc un simple rognage les ferait rapetisser dès qu'ils tendent leur épée.

| Sortie | Contenu |
|---|---|
| `atlas.json` | format `AtlasFile` de `src/assets/catalog.ts` ; pages de 2048 au plus |
| `atlas-4096.json` | même rangement, coordonnées doublées, pages `…@2x.webp` |
| `atlas/race_<race>.webp`, `neutral.webp`, `decor_<biome>.webp` | au plus 6 pages pour une partie |
| `tex/`, `scene/`, `portrait/`, `icon/`, `ui/` | fichiers seuls, listés dans `files` |
| `work/sheets/*.png` | planches de relecture : teinte bleue, ancrage en croix rouge, avertissements |
| `work/report.json` | avertissements par image |

### Légendes et campagne (`prompts/legends.ts`)

- **Encre** : la phrase `INK` accompagne toute image où il y en a (papier noir bleuté `#1d2230`, bords ronds, un seul reflet clair, jamais violet).
- **Édits** : 48 icônes d'un seul jeu de cartes. La feuille du fond dit la race (bleu nuit, vert feuille, gris granit, ardoise), le disque dit la branche (paille = richesse, rouge brique = guerre, bleu poudré = savoir), un anneau d'or marque les sommets. Le motif doit trancher sur son disque : pas de rouge en guerre, pas de paille en richesse.
- **Portrait du notaire** : dessiné d'après `u/npc_notary` (vague 2), comme les portraits de héros.
- **`s/campaign`** : le chemin suit `PLACES` (`src/ui/menus/campaign/places.ts`), car l'interface pose les étapes par-dessus. Changer l'un oblige à revoir l'autre.
- Le modèle refuse parfois une consigne pour un mot : rester sur « small round black ball », « clerk », « tool » plutôt que sur un vocabulaire guerrier.

Avertissements à traiter : *presque pas de magenta*, *violet parasite*, *sujet coupé*, *fond opaque et non uni*, *raccord visible*.
Une image manquante n'est pas une erreur : le jeu la dessine en code. Par prudence, `process.ts` refuse de publier moins d'images qu'il n'y en a déjà (sauf `--force`), car les images brutes ne sont pas versionnées.

## Musiques et voix

- `assets/music/<MusicId>.mp3` : coupées au dernier passage soutenu (pas de fin qui s'éteint), −18 LUFS, 112 kb/s. La boucle est un fondu de 3 s fait par le jeu entre deux lecteurs, donc sans trou.
- `assets/voice/<race>/<clé>_<n>.mp3` et `assets/voice/index.json` : −16 LUFS, mono, 64 kb/s. Les textes viennent de `src/i18n/content/advisors.ts` ; après avoir changé une réplique, la refaire avec `voices.ts run --only race/clé_n --force`.
- `assets/voice/campaign/<mission>.<dialogue>.<rang>.mp3` : les 85 répliques de campagne, listées dans `campaign` de l'index. Textes : `src/i18n/content/dialogs.ts` ; ton de chacune : `tools/assets/moods.ts` ; le jeu les joue par `audio.line('campaign.m01.intro.0')`.
- Distribution (`CAST` de `voices.ts`) : chambellan Sadaltager, intendante Gacrux, nain Algenib, notaire des défunts Enceladus, Dame Rature Kore, maître Paraphe Puck.
- `tools/demo-pack.mjs` met les voix bout à bout pour la version d'essai : un fichier par conseiller, un par mission (`campaign-m01.mp3`).
- Les voix ne se jouent que si l'interface est en français : sinon, la voix contredirait la bulle.

## Sources

Formats lus le 25/12/2026 sur docs.cloud.google.com/gemini/platform/models : `multimodal/batch-prediction-from-cloud-storage`, `multimodal/image-generation`, `capabilities/transparent-images`, `gemini/nano-banana-3`, `music/generate-music`, `music/music-gen-prompt-guide`, `text-to-speech`, `gemini/3-8-flash-tts`. Tarifs : cloud.google.com/model-garden/pricing.
Points à surveiller : le lot est limité au 1K ; le modèle refuse `temperature`, `topP`, `topK` et `seed` (erreur 400) ; Lyria 3 n'accepte pas de consigne négative séparée ; le TTS n'existe pas en lot.
