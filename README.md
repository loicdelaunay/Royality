# Royality

Escarmouches de royaumes en papier découpé, dans le navigateur, sur ordinateur et sur téléphone.
Vous bâtissez, vous recrutez, vous posez des primes et vous lancez des sorts. Vos héros, eux, font ce qu'ils veulent.

- **4 peuples** asymétriques (Humains, Elfes, Nains, Morts-vivants), 16 héros, 24 sorts, 11 monstres.
- **2 à 6 royaumes**, équipes libres, IA à 5 niveaux et 3 tempéraments, 6 cartes et un générateur.
- **Solo ou à plusieurs** : invitation par code ou QR code, parties de votre réseau local, liste publique. Connexion directe entre joueurs, relais de secours par le serveur.
- Français et anglais, sans compte, installable sur téléphone.

## Jouer en local

Il faut [Node.js](https://nodejs.org) 22 ou plus.

```bash
npm install
```

```bash
npm run build
```

```bash
npm start
```

Le terminal affiche l'adresse à ouvrir, et celle à donner aux autres appareils du même réseau Wi-Fi.

## Mettre en ligne

[docs/DEPLOIEMENT.md](docs/DEPLOIEMENT.md) : Docker derrière un Nginx, Traefik ou Caddy existant. Remplissez `public/legal.json` avant d'ouvrir le site au public.

## Développer

| Commande | Effet |
|---|---|
| `npm run dev` | jeu (port 5173) et serveur, avec rechargement à chaud |
| `npm test` | tests unitaires : simulation, IA, cartes, réseau, rendu, interface |
| `npm run e2e` | parties complètes dans un vrai navigateur, sur le build de production |
| `npm run balance` | tournois IA contre IA, sans affichage |
| `npm run build:demo` | version d'essai solo, sans serveur (`dist-demo/`) |

| Document | Sujet |
|---|---|
| [docs/SPEC.md](docs/SPEC.md) | règles du jeu, déterminisme, direction artistique |
| [docs/EQUILIBRAGE.md](docs/EQUILIBRAGE.md) | méthode et derniers chiffres |
| [docs/ASSETS.md](docs/ASSETS.md) | génération des images, musiques et voix |
| [tools/trailer/README.md](tools/trailer/README.md) | bande-annonce |

La simulation (`src/sim`, `src/bot`) est déterministe : chaque appareil joue la même partie à partir des mêmes ordres. N'y utilisez ni horloge, ni `Math.random`, ni fonctions trigonométriques.

Les images, musiques et voix ont été générées avec des modèles de Google (Nano Banana 3, Lyria 3 Pro, Gemini TTS).
