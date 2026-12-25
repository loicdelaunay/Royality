# Comptes et progression synchronisée

Décisions du propriétaire (25/12/2026) : créer un compte et s'y connecter grâce au serveur, pour retrouver sa progression d'un appareil à l'autre ; **pseudo + mot de passe + code de secours**, aucun e-mail ; ou **continuer sans compte**, avec un avertissement : ce que garde le navigateur n'est pas fiable.

Contrat HTTP, limites et règles de saisie : `src/net/accountApi.ts`.

## 1. Ce que voit le joueur
- **Premier lancement** : trois choix, *Créer un compte*, *Se connecter*, *Continuer sur cet appareil*. Le troisième porte l'avertissement. La question ne revient pas ensuite, et ne s'interpose jamais devant un lien d'invitation. Le jeu entier reste accessible sans compte, multijoueur compris.
- **Accueil** : une étiquette dit toujours où l'on en est : pseudo et état (synchronisé, en cours, hors ligne, à reconnecter), ou « Sur cet appareil seulement » avec un signe d'alerte. Elle ouvre l'écran *Compte*. L'écran de campagne porte aussi un rappel discret en mode local.
- **Avertissement local**, en clair : la progression peut disparaître si l'on vide le navigateur, en navigation privée, ou après quelques jours sans jouer sur iPhone (Safari efface le stockage des sites non visités depuis 7 jours, sauf jeu installé sur l'écran d'accueil). On demande quand même au navigateur de la garder (`navigator.storage.persist()`).
- **Création** : pseudo, mot de passe (visible à la demande), puis le **code de secours** en grand, à copier ou à enregistrer dans un fichier, avec une case « Je l'ai noté » avant de continuer. Sans lui ni le mot de passe, le compte est perdu.
- **Écran Compte** : changer de mot de passe (un nouveau code de secours s'affiche alors, l'ancien ne vaut plus rien), nouveau code, télécharger ses données, se déconnecter, supprimer le compte (mot de passe redemandé).
- En `http` hors de cet ordinateur (partie sur le réseau de la maison) : prévenir que la connexion n'est pas chiffrée et qu'il ne faut pas y mettre un mot de passe utilisé ailleurs.
- Version d'essai (`DEMO`) ou serveur sans comptes (`enabled: false`) : pas de compte proposé, l'avertissement local reste.

## 2. Ce qui est synchronisé
| Rangement | Contenu | Quand deux appareils ont avancé chacun de leur côté |
|---|---|---|
| `progress` | campagne : missions, étoiles, meilleurs temps, reliquaire ; nom de souverain | **fusion**, jamais de perte : meilleur temps, union des étoiles et des objets |
| `skirmish`, `campaign` | partie en cours, compressée | si les deux ont changé, **on demande** laquelle garder (date, minutes de jeu, race ou mission) |

Son, image, langue et taille d'interface restent propres à chaque appareil.

Une partie finie ou remplacée disparaît aussi des autres appareils, sauf si l'un d'eux y a joué plus loin depuis : celle-là reste.

- Le jeu écrit toujours d'abord sur l'appareil, puis envoie : on joue hors ligne, et tout repart au retour du réseau. Rien n'attend le serveur, et une panne n'interrompt jamais une partie.
- Chaque **profil** a son propre stockage sur l'appareil (le profil local, et un par compte). Se déconnecter ne mélange rien et ne laisse pas la progression d'un joueur au suivant.
- Créer un compte y **déplace** la progression de l'appareil. Se connecter à un compte existant alors que l'appareil a une progression locale : on **demande** s'il faut l'ajouter.
- Session expirée : on continue sur l'appareil, et l'étiquette propose de se reconnecter.

## 3. Serveur
- `node:sqlite` (Node ≥ 22.13, aucune dépendance), un fichier dans `DATA_DIR`. Base indisponible ou `ACCOUNTS=off` : le jeu démarre quand même, `enabled: false`.
- Mot de passe : scrypt (N=2^15, r=8, p=3, sel de 16 octets), paramètres rangés avec l'empreinte, calculs en file (2 à la fois, file bornée) pour ne pas étouffer un petit VPS. Code de secours et jetons de session : aléatoires, seule leur empreinte SHA-256 est gardée.
- Session : cookie `HttpOnly; SameSite=Strict; Path=/`, `Secure` et préfixe `__Host-` en https, 180 jours glissants, 20 sessions par compte au plus.
- Contre les autres sites : `Origin` vérifiée (même règle que le WebSocket) **et** `Content-Type: application/json` exigé sur toute écriture.
- Le cookie est commun à tous les onglets : chaque requête qui touche à un compte dit aussi lequel elle vise (`OWNER_HEADER`). S'il ne correspond pas au cookie, 401 `session`, et rien n'est lu ni écrit.
- Changer de mot de passe ferme les autres sessions **et remplace le code de secours** : c'est le geste qui expulse un intrus, même s'il s'est fait donner un code. Une requête déjà partie ne lui survit pas : session et mot de passe sont relus au moment d'agir.
- Contre les robots : débit par réseau (`networkOf`) et par compte visé, réponse et durée identiques que le pseudo existe ou non à la connexion et au secours, sans jamais permettre à un inconnu de bloquer le compte d'un autre.
- Mémoire bornée (`gate.ts`) : authentifications et rangements en cours sont comptés par réseau et en tout, de la lecture du corps à la fin de la réponse. Au-delà, `slowDown` ; le jeu, les salons et le relais n'en souffrent pas.
- Garde-fous : `MAX_ACCOUNTS`, `DATA_MAX_MB`, tailles de `ACCOUNT_LIMITS`. Compte sans visite depuis 24 mois : effacé.
- Aucune adresse IP ni mot de passe dans la base ou les journaux.
- Administration en ligne de commande (`dist-server/admin.js`) : lister, donner un nouveau code de secours à un joueur, supprimer, sauvegarder la base.
