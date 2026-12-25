#!/bin/bash
# Emballe le jeu construit, avec le programme Node qui le fait tourner : rien à installer sur le serveur.
#   npm run build && bash deploy/vps/paquet.sh DOSSIER     →  DOSSIER/royality.tar.gz et DOSSIER/version.txt
set -euo pipefail
cd "$(dirname "$0")/../.."
out=${1:?dossier de sortie}
[[ -f dist/index.html && -f dist-server/index.js ]] || { echo 'Construisez d’abord : npm run build' >&2; exit 1; }
v=$(node -p "require('./package.json').version")
tmp=$(mktemp -d); trap 'rm -rf "$tmp"' EXIT
mkdir -p "$out" "$tmp/royality"
cp -r dist dist-server package.json "$tmp/royality/"
install -m 755 "$(node -p process.execPath)" "$tmp/royality/node"
tar -C "$tmp" --owner=0 --group=0 --numeric-owner -czf "$out/royality.tar.gz" royality
# Une ligne : version, empreinte du paquet, machine.
printf '%s %s %s\n' "$v" "$(sha256sum < "$out/royality.tar.gz" | cut -d' ' -f1)" "$(uname -m)" > "$out/version.txt"
cat "$out/version.txt"
