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
shot() { "$adb" exec-out screencap -p > "$out/$1.png"; }
"$adb" shell am start -W -n $app/.MainActivity
sleep 35; shot 1-accueil
"$adb" shell dumpsys package com.google.android.webview | grep -m1 versionName || true
# Lien d'invitation périmé : l'application doit le recevoir et rester debout.
"$adb" shell am start -W -a android.intent.action.VIEW -d 'https://loicdelaunay.com/royality/' $app
sleep 8; shot 2-lien
"$adb" shell input keyevent HOME; sleep 2
"$adb" shell am start -W -n $app/.MainActivity; sleep 6; shot 3-retour
"$adb" logcat -d > "$out/journal.txt"
grep -E 'chromium|AndroidRuntime' "$out/journal.txt" | tail -30 || true
if grep -q "FATAL EXCEPTION" "$out/journal.txt"; then echo 'L’application s’est arrêtée.' >&2; exit 1; fi
"$adb" shell pidof $app
