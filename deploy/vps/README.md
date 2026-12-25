# Royality sur un serveur, à jour tout seul

Pour un serveur Linux x86_64 avec systemd. Rien d'autre à installer : le paquet contient son propre Node.

## Installer

```bash
curl -fsSLO https://raw.githubusercontent.com/loicdelaunay/Royality/main/deploy/vps/royality.sh
```

```bash
sudo bash royality.sh install --url https://exemple.fr/royality
```

Le jeu écoute sur `127.0.0.1:8791`. Incluez ensuite [`nginx.conf`](nginx.conf) dans le bloc `server` en https du site, puis `nginx -t && systemctl reload nginx`. Ouvrez enfin le port UDP 3478 : sans lui, les parties privées à distance passent par le serveur, ce qui marche aussi.

## Publier une nouvelle version

1. Changer le numéro `version` dans `package.json` (et `package-lock.json`), ajouter ses nouveautés en tête de `src/ui/menus/changelog.ts`, puis envoyer sur GitHub.
2. GitHub lance tous les essais, construit le paquet et publie la version (`.github/workflows/publier.yml`). Un essai qui échoue ne publie rien.
3. Le serveur regarde toutes les deux minutes et installe la nouveauté **quand personne n'est relié**. Si elle ne démarre pas, l'ancienne revient, et le paquet fautif n'est réessayé qu'un jour plus tard.

Envoyer du travail sans changer le numéro ne touche pas au site. Qui peut écrire dans ce dépôt peut donc changer le site : protégez le compte GitHub par une double authentification.

## Au quotidien

| Commande | Effet |
|---|---|
| `royality status` | version et état |
| `royality update --now` | met à jour sans attendre la fin des parties |
| `royality admin list` | joueurs inscrits |
| `royality admin reset "Pseudo"` | nouveau code de secours pour un joueur |
| `royality uninstall` | retire tout, sauf les comptes |
| `journalctl -u royality -f` | journal du jeu (`royality-maj` : celui des mises à jour) |

- Réglages : `/etc/royality.env`, puis `systemctl restart royality`.
- Comptes : `/var/lib/royality`. Une copie part chaque nuit, et avant chaque mise à jour, dans `/var/lib/royality-sauvegardes`, gardée 7 jours. **Ajoutez ce dossier à la sauvegarde du serveur** : une copie sur la même machine ne protège pas d'une panne de disque.
- L'outil installé (`/usr/local/sbin/royality`) ne se met pas à jour tout seul : relancez `install` avec le nouveau `royality.sh`.
