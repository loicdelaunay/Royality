/**
 * Prépare la version d'essai (dist-demo) pour un hébergement qui limite le nombre de fichiers :
 * les 54 répliques de chaque conseiller deviennent un seul fichier, et ce qui ne sert pas sans serveur disparaît.
 */
import { readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const root = path.resolve(process.argv[2] ?? 'dist-demo'), voice = path.join(root, 'assets/voice');
const index = JSON.parse(readFileSync(path.join(voice, 'index.json'), 'utf8'));
index.packs = {};
for (const race of readdirSync(voice).filter((n) => statSync(path.join(voice, n)).isDirectory())) {
  const parts = [], places = {};
  let from = 0;
  for (const f of readdirSync(path.join(voice, race)).sort()) {
    const b = readFileSync(path.join(voice, race, f));
    places[f.replace(/\.mp3$/, '')] = [from, b.length]; parts.push(b); from += b.length;
  }
  writeFileSync(path.join(voice, `${race}.mp3`), Buffer.concat(parts));
  index.packs[race] = places;
  rmSync(path.join(voice, race), { recursive: true });
}
writeFileSync(path.join(voice, 'index.json'), JSON.stringify(index));
for (const f of readdirSync(path.join(root, 'assets'))) if (f.endsWith('.woff')) rmSync(path.join(root, 'assets', f)); // les .woff2 suffisent
for (const f of ['sw.js', 'manifest.webmanifest']) rmSync(path.join(root, f), { force: true });
const html = path.join(root, 'index.html');
writeFileSync(html, readFileSync(html, 'utf8').replace(/\s*<link rel="manifest"[^>]*>/, '')
  .replace('</title>', `</title>\n    <meta name="claude:search" content="Royality, jeu de stratégie en papier découpé à jouer dans le navigateur, version d'essai en solo contre l'ordinateur. On bâtit un royaume, on recrute des héros autonomes et on pose des primes : on ne les commande jamais directement. Quatre peuples, six cartes et un générateur, sur ordinateur et téléphone en paysage. Autres noms : jeu de gestion, escarmouche, RTS à contrôle indirect.">`));
