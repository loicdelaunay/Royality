#!/bin/bash
# Construit l'application Android avec les seuls outils du SDK : ni Gradle, ni bibliothèque.
#   bash android/build.sh SORTIE.apk      (ANDROID_HOME requis ; Java 17 ou plus récent)
# Signature : ANDROID_KEYSTORE_B64 et ANDROID_KEYSTORE_PASSWORD (voir android/README.md), sinon une clé jetable.
set -euo pipefail
out=$(realpath -m "${1:?fichier de sortie}")   # avant de changer de dossier
cd "$(dirname "$0")"
sdk=${ANDROID_HOME:?ANDROID_HOME n’est pas réglé}
tools=$sdk/build-tools/$(ls "$sdk/build-tools" | grep -E '^[0-9.]+$' | sort -V | tail -1)
platform=$sdk/platforms/$(ls "$sdk/platforms" | grep -E '^android-(3[5-9]|[4-9][0-9])$' | sort -V | head -1)
echo "Outils : $tools ; plateforme : $platform"
v=$(node -p "require('../package.json').version"); IFS=. read -r a b c <<< "$v"
tmp=$(mktemp -d); trap 'rm -rf "$tmp"' EXIT
cp -r res "$tmp/res"; mkdir -p "$tmp/res/drawable"; cp ../public/icons/icon-maskable-512.png "$tmp/res/drawable/icon_front.png"
mkdir -p "$tmp/gen" "$tmp/classes" "$tmp/dex" "$(dirname "$out")"
"$tools/aapt2" compile --dir "$tmp/res" -o "$tmp/res.zip"
"$tools/aapt2" link -o "$tmp/base.apk" -I "$platform/android.jar" --manifest AndroidManifest.xml --java "$tmp/gen" \
  --min-sdk-version 26 --target-sdk-version 35 --version-code $((a * 10000 + b * 100 + c)) --version-name "$v" "$tmp/res.zip"
javac -Xlint:-options -encoding UTF-8 --release 11 -cp "$platform/android.jar" -d "$tmp/classes" $(find src "$tmp/gen" -name '*.java')
"$tools/d8" --release --min-api 26 --lib "$platform/android.jar" --output "$tmp/dex" $(find "$tmp/classes" -name '*.class')
(cd "$tmp/dex" && zip -q "$tmp/base.apk" classes.dex)
"$tools/zipalign" -f 4 "$tmp/base.apk" "$tmp/aligned.apk"
if [[ -n ${ANDROID_KEYSTORE_B64:-} ]]; then
  base64 -d <<< "$ANDROID_KEYSTORE_B64" > "$tmp/key"; export KEY_PASS=${ANDROID_KEYSTORE_PASSWORD:?mot de passe de la clé manquant}
else
  echo 'ATTENTION : aucune clé de signature. Clé jetable : cette version ne pourra pas en remplacer une autre sans désinstaller.' >&2
  export KEY_PASS=jetable-jetable
  keytool -genkeypair -keystore "$tmp/key" -storetype PKCS12 -storepass:env KEY_PASS -alias royality -keyalg RSA -keysize 3072 -validity 10000 -dname CN=Royality 2> /dev/null
fi
"$tools/apksigner" sign --ks "$tmp/key" --ks-pass env:KEY_PASS --out "$out" "$tmp/aligned.apk"
"$tools/apksigner" verify --print-certs "$out" | grep -i 'SHA-256' | head -1
"$tools/aapt2" dump badging "$out" | head -1
ls -l "$out"
