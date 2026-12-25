# Mettre Royality en ligne

Un seul conteneur fait tout : il sert le jeu, met les joueurs en relation, relaie les parties publiques et répond au protocole STUN.
Aucune base de données, aucun compte, aucun service tiers. Il se contente de 100 Mo de mémoire.

- [Sur un VPS qui a déjà un reverse proxy](#sur-un-vps-qui-a-déjà-un-reverse-proxy)
- [Sans VPS, sur un PC du réseau local](#jouer-sans-vps-sur-un-pc-du-réseau-local)
- [Dépannage](#dépannage) · [Tous les réglages](#tous-les-réglages) · [Ce qui circule et ce qui est gardé](#ce-qui-circule-et-ce-qui-est-gardé)

## Sur un VPS qui a déjà un reverse proxy

Il faut : Docker avec Compose 2.24.4 ou plus récent, un **sous-domaine à lui** (`jeu.exemple.fr`, pas `exemple.fr/jeu`) et le droit d’ouvrir un port UDP.

### 1. Le nom de domaine

Créez un enregistrement DNS `A` : `jeu.exemple.fr` → l’adresse IPv4 du VPS. Ajoutez un `AAAA` si votre proxy répond en IPv6.

### 2. Récupérer et régler

```bash
git clone <adresse-du-dépôt> royality && cd royality
cp .env.example .env
nano .env            # au minimum : PUBLIC_URL=https://jeu.exemple.fr
```

### 3. Remplir les mentions légales

Le site est ouvert au public : la loi française demande d'y indiquer l'éditeur et l'hébergeur. Complétez `public/legal.json` **avant** de construire l'image (ou `dist/legal.json` si le jeu est déjà construit) :

| Champ | Contenu |
|---|---|
| `editor` | votre nom ou pseudonyme, directeur de la publication, adresse, courriel. Un particulier qui ne vend rien peut ne publier que l’hébergeur, à condition de lui avoir donné sa véritable identité ; un courriel de contact reste utile. |
| `host` | nom, adresse, téléphone et site du fournisseur du VPS |
| `logs` | durée de conservation des journaux de votre reverse proxy, par exemple « 30 jours » |

Les champs vides sont signalés comme manquants dans la page « Crédits et mentions légales ».

### 4. Lancer

Choisissez selon l’endroit où tourne **votre proxy**.

| Votre proxy | Commande de lancement | À faire dans le proxy |
|---|---|---|
| **Nginx installé sur la machine** | `docker compose up -d --build` | Copier [`deploy/nginx.conf`](../deploy/nginx.conf) (le mode d’emploi est en tête du fichier), puis `certbot --nginx -d jeu.exemple.fr` |
| **Caddy installé sur la machine** | `docker compose up -d --build` | Ajouter le bloc de [`deploy/Caddyfile`](../deploy/Caddyfile) |
| **Traefik en conteneur** | `docker compose -f docker-compose.yml -f deploy/docker-compose.traefik.yml up -d --build` | Rien : les étiquettes suffisent. Remplir avant dans `.env` les quatre variables citées en tête du [fichier](../deploy/docker-compose.traefik.yml) |
| **Nginx Proxy Manager, Caddy ou Nginx en conteneur** | `docker compose -f docker-compose.yml -f deploy/docker-compose.reseau.yml up -d --build` | Viser `http://royality:8787`. Dans Nginx Proxy Manager, cocher **Websockets Support** et **Force SSL** |

Dans les deux premiers cas, le jeu n’écoute qu’en local, sur `127.0.0.1:8787`. Port déjà pris ? Changez `HTTP_PORT` dans `.env`, puis le même numéro dans le proxy.

**Autre proxy, ou configuration maison ?** Les quotas, les bannissements et « mon réseau » reposent sur l’adresse lue dans `X-Forwarded-For`. Deux règles :

- le proxy **ajoute** à cet en-tête l’adresse qu’il voit, ou l’**écrase** avec elle. Il ne recopie jamais tel quel celui du visiteur : chacun choisirait alors son adresse. Avec Nginx, c’est `$proxy_add_x_forwarded_for` ou `$remote_addr`, jamais `$http_x_forwarded_for` ;
- `TRUST_PROXY` est le nombre **exact** de proxys traversés. Trop grand, il croit une adresse écrite par le visiteur ; trop petit, il confond les joueurs entre eux. Le journal du jeu le signale quand l’en-tête est trop court.

Ne publiez pas non plus le port 8787 sur Internet : il doit rester réservé au proxy, comme dans les fichiers fournis.

**Cloudflare (nuage orange) devant votre proxy ?** Mettez `TRUST_PROXY=2` et `STUN_HOST=<IP du VPS>` : Cloudflare ne transmet pas l’UDP.
Caddy et Traefik jettent d’office le `X-Forwarded-For` reçu : déclarez-leur en plus les [adresses de Cloudflare](https://www.cloudflare.com/ips/) comme sûres (`trusted_proxies static …` pour Caddy, `forwardedHeaders.trustedIPs` du point d’entrée pour Traefik), sinon le jeu ne verra que Cloudflare.

### 5. Ouvrir le port STUN

Il permet aux joueurs d’une partie privée de se relier directement. Sans lui, tout marche aussi, mais à distance les parties passent par votre VPS.

- Docker publie le port lui-même, y compris si `ufw` est actif.
- Votre hébergeur a peut-être **son propre pare-feu** (OVH, Hetzner, Oracle, AWS…) : autorisez-y **3478 en UDP**.
- Port déjà pris (Coturn, Nextcloud Talk…) ? Mettez par exemple `STUN_PORT=3479` dans `.env` et ouvrez celui-là.

### 6. Vérifier

```bash
docker compose ps                                  # « healthy » après une trentaine de secondes
curl https://jeu.exemple.fr/api/health             # {"ok":true,"protocol":1,…}
```

Puis, avec un PC et un téléphone **en 4G/5G** (pas sur le même Wi-Fi) : créez un salon privé, ouvrez le lien d’invitation sur le téléphone, et regardez
l’état de la connexion dans le salon. « Directe » : tout est parfait. « Relais » : la partie marche, mais le port UDP n’est pas joignable, ou l’opérateur mobile interdit les liens directs (fréquent, et sans gravité).

### 7. Mettre à jour

```bash
git pull
docker compose up -d --build        # avec les mêmes « -f … » qu’au lancement
```

Un redémarrage **ferme les salons et interrompt les parties publiques** ; les parties privées en liaison directe continuent sans lui.
Le nombre de joueurs présents est dans `/api/health` (`players`) : attendez `0` si vous le pouvez.

### Sans Docker

Avec Node 22 ou plus récent :

```bash
npm ci && npm run build
```

Copiez ensuite `dist/`, `dist-server/` et `package.json` dans `/opt/royality`, puis suivez l’en-tête de [`deploy/royality.service`](../deploy/royality.service). Ouvrez 3478/udp vous-même : `sudo ufw allow 3478/udp`.

## Jouer sans VPS, sur un PC du réseau local

N’importe quel ordinateur de la maison peut servir le jeu, même sans Internet. Il faut seulement [Node](https://nodejs.org) 22 ou plus récent.

```bash
npm ci               # la première fois
npm run build        # la première fois, et après chaque mise à jour
npm start
```

Le serveur affiche alors les adresses à ouvrir :

```
Royality est prêt.
  Sur cet ordinateur : http://localhost:8787
  Sur le réseau local : http://192.168.1.23:8787
```

Les autres appareils du Wi-Fi ouvrent la seconde adresse. Les salons créés à la maison apparaissent dans la liste « mon réseau », ou se rejoignent par code et QR code.

- `http` suffit pour jouer. Seule l’installation sur l’écran d’accueil du téléphone réclame `https`, donc un VPS.
- **Personne n’arrive à ouvrir la page ?** C’est presque toujours le pare-feu du PC : sous Windows, acceptez la demande d’autorisation de Node pour les réseaux **privés**. Vérifiez aussi que le téléphone n’est pas sur le Wi-Fi « invité ».
- Gardez cet ordinateur allumé et la fenêtre ouverte. Port pris ? `PORT=8790 npm start` (PowerShell : `$env:PORT=8790; npm start`).

## Dépannage

| Symptôme | Cause et remède |
|---|---|
| La page s’affiche, mais la connexion au serveur échoue | Le proxy ne laisse pas passer le WebSocket : lignes `Upgrade` et `Connection` manquantes (Nginx), ou « Websockets Support » décoché (Nginx Proxy Manager). |
| Idem, et le navigateur indique « 403 » sur `/ws` | L’adresse de la page et celle que reçoit le jeu diffèrent. Transmettez l’en-tête `Host` (`proxy_set_header Host $host;`) ou renseignez `PUBLIC_URL`. |
| Des inconnus apparaissent dans « mon réseau », ou erreur « trop de demandes » pour tout le monde | Le jeu voit tous les joueurs avec l’adresse du proxy. Mettez `TRUST_PROXY=1` et vérifiez que le proxy envoie `X-Forwarded-For` (avec Cloudflare, voir la [fin de l’étape 4](#4-lancer)). Si le proxy est sur une autre machine, mettez son IP dans `TRUSTED_PROXIES`. |
| Le lien d’invitation ou le QR code mène à une mauvaise adresse | Renseignez `PUBLIC_URL`. |
| Les parties privées restent en « relais » | Port 3478/udp fermé chez l’hébergeur, `STUN_HOST` manquant derrière Cloudflare, ou réseau d’un joueur trop strict. |
| « 502 Bad Gateway » | Conteneur arrêté ou mauvais port : `docker compose ps`, puis `docker compose logs royality`. |
| `yaml: unknown tag !override` | Compose trop ancien : il faut la version 2.24.4 ou plus récente (`docker compose version`). |

## Tous les réglages

Ils vont dans `.env` (Docker) ou dans l’environnement (`npm start`). Une valeur invalide empêche le démarrage, avec un message clair.

| Variable | Défaut | Rôle |
|---|---|---|
| `PUBLIC_URL` | déduite de la page | Adresse du jeu, pour les liens d’invitation |
| `TRUST_PROXY` | `1` avec Docker, `0` sinon | Nombre exact de proxys devant le jeu. À `0`, `X-Forwarded-For` n’est **jamais** cru |
| `TRUSTED_PROXIES` | vide | IP publiques de proxys situés sur d’autres machines |
| `ALLOWED_ORIGINS` | le site lui-même | Sites autorisés à ouvrir une connexion de jeu |
| `HTTP_PORT` | `8787` | Port local publié par Docker |
| `STUN` | `on` | `off` coupe le serveur STUN |
| `STUN_PORT` | `3478` | Port UDP |
| `STUN_HOST` | le nom du jeu | Nom ou IP annoncés aux joueurs pour STUN |
| `MAX_CONNECTIONS` / `MAX_CONNECTIONS_PER_IP` | `2000` / `24` | Connexions simultanées |
| `MAX_ROOMS` / `MAX_ROOMS_PER_IP` | `500` / `6` | Salons ouverts |
| `PORT`, `HOST`, `DIST_DIR` | `8787`, toutes les interfaces, `dist` | Sans Docker seulement |

Beaucoup de joueurs derrière une même adresse (école, LAN party avec un VPS) ? Montez `MAX_CONNECTIONS_PER_IP`.

Ordre de grandeur mesuré : 400 parties relayées de 4 joueurs demandent environ un cinquième d’un cœur et 100 Mo de mémoire, pour 1,5 Mo/s en sortie (hors HTTPS, à la charge du proxy).

## Ce qui circule et ce qui est gardé

- **Partie privée** : les appareils se parlent directement, chiffrés par WebRTC. Les participants peuvent donc connaître l’adresse IP des autres. Si le lien direct est impossible, le VPS relaie.
- **Partie publique** : tout passe par le VPS. Les joueurs ne voient jamais l’adresse des autres, et le chat se limite à des phrases toutes faites.
- **Liste « mon réseau »** : montre les salons privés ouverts depuis la même adresse publique. Sur un réseau mobile ou d’entreprise, des inconnus peuvent partager cette adresse et voir le salon.
- **Journaux** : le serveur n’écrit ni pseudo, ni adresse, ni message. Votre reverse proxy, lui, tient sans doute son propre journal d’accès.
- **Mémoire** : pseudos et adresses restent en mémoire vive le temps de la connexion (au plus 20 minutes après une coupure en pleine partie), et disparaissent au redémarrage.
