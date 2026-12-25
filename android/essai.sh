#!/bin/bash
# Installe l'APK sur un téléphone émulé, ouvre le jeu, prend des captures et échoue si l'application s'arrête.
#   bash android/essai.sh FICHIER.apk DOSSIER
set -euo pipefail
apk=$(realpath "$1"); out=$(realpath -m "$2"); mkdir -p "$out"
sdk=$ANDROID_HOME; image='system-images;android-35;google_apis;x86_64'; app=com.loicdelaunay.royality
bin=$(ls -d "$sdk"/cmdline-tools/*/bin | tail -1); adb=$sdk/platform-tools/adb
export ANDROID_AVD_HOME=$HOME/.android/avd; mkdir -p "$ANDROID_AVD_HOME"
(yes || true) | "$bin/sdkmanager" --install emulator "$image" > /dev/null
echo no | "$bin/avdmanager" create avd -n essai -k "$image" -d pixel_6 --force > /dev/null
"$sdk/emulator/emulator" -avd essai -no-window -no-audio -no-boot-anim -no-snapshot -gpu swiftshader_indirect -memory 4096 > "$out/emulateur.txt" 2>&1 &
trap '"$adb" emu kill > /dev/null 2>&1 || true' EXIT
timeout 300 "$adb" wait-for-device shell 'while [ "$(getprop sys.boot_completed)" != 1 ]; do sleep 2; done'
"$adb" shell input keyevent 82
"$adb" install "$apk"
"$adb" logcat -c
# Une miniature part aussi dans le journal, lisible sans télécharger les fichiers.
shot() {
  "$adb" exec-out screencap -p > "$out/$1.png"
  echo "MINIATURE $1 $(convert "$out/$1.png" -resize 760x -quality 62 jpg:- | base64 -w0)"
}
# Appuie sur le premier élément de la page dont le texte commence par $1, comme le ferait un lecteur d'écran.
press() {
  local n xy
  for n in 1 2 3 4 5 6; do
    "$adb" shell uiautomator dump /sdcard/ecran.xml > /dev/null 2>&1 || true
    xy=$("$adb" exec-out cat /sdcard/ecran.xml | python3 -c '
import re, sys, xml.etree.ElementTree as t
try: root = t.fromstring(sys.stdin.buffer.read())
except t.ParseError: sys.exit()
for e in root.iter("node"):
    if (e.get("text") or e.get("content-desc") or "").strip().startswith(sys.argv[1]):
        a, b, c, d = map(int, re.findall(r"-?\d+", e.get("bounds")))
        if c > a and d > b: print((a + c) // 2, (b + d) // 2); break
' "$1")
    if [[ -n $xy ]]; then echo "Appui sur « $1 » : $xy"; "$adb" shell input tap $xy; return 0; fi
    sleep 4
  done
  echo "Introuvable : « $1 »" >&2; return 1
}
"$adb" shell am start -W -n $app/.MainActivity
sleep 5; press 'Got it' || true   # message d'Android au premier plein écran
sleep 15; shot 1-accueil
"$adb" shell dumpsys package com.google.android.webview | grep -m1 versionName || true
press 'Continue on this device' || press 'Continuer sur cet appareil'
sleep 3; press 'Skirmish'; sleep 5; shot 2-salon
press 'Start the game'
sleep 45; shot 3-partie
# Mise de côté puis retour : la partie doit être là.
"$adb" shell input keyevent HOME; sleep 3
"$adb" shell am start -W -n $app/.MainActivity; sleep 8; shot 4-retour
"$adb" logcat -d > "$out/journal.txt"
grep -E 'chromium|AndroidRuntime|Royality' "$out/journal.txt" | grep -v StrictMode | tail -12 || true
grep -A2 'FATAL EXCEPTION' "$out/journal.txt" || true   # tout programme du téléphone, pour information
if grep -A2 'FATAL EXCEPTION' "$out/journal.txt" | grep -q "Process: $app"; then echo 'L’application s’est arrêtée.' >&2; exit 1; fi
"$adb" shell pidof $app
