# Application Android

Une coquille légère qui ouvre https://loicdelaunay.com/royality/ en plein écran et en paysage : le jeu y est donc toujours à jour, et l'APK n'a presque jamais besoin d'être réinstallé. La première ouverture demande internet ; ensuite, le solo marche hors ligne. Comptes, multijoueur et enregistrement de fichiers compris. Android 8 ou plus récent.

- **Télécharger la dernière** : https://github.com/loicdelaunay/Royality/releases/latest/download/royality.apk
- **Construite par GitHub** à chaque version (`publier.yml`) et essayée sur un téléphone émulé quand ce dossier change (`android.yml`).
- `build.sh` n'utilise que les outils du SDK Android : ni Gradle, ni bibliothèque.

## La clé de signature

Android n'accepte de remplacer une application que si la nouvelle est signée par la même clé. Sans clé enregistrée, chaque APK reçoit une clé jetable : il faut désinstaller l'ancien avant d'installer le nouveau, ce qui efface la progression gardée sans compte.

Pour une clé durable, une seule fois :

```bash
keytool -genkeypair -keystore royality.p12 -storetype PKCS12 -alias royality -keyalg RSA -keysize 3072 -validity 10000 -dname CN=Royality
```

Puis, dans GitHub, *Settings → Secrets and variables → Actions*, deux secrets :

- `ANDROID_KEYSTORE_B64` : ce qu'affiche `base64 < royality.p12 | tr -d '\n'`
- `ANDROID_KEYSTORE_PASSWORD` : le mot de passe choisi

Gardez `royality.p12` et son mot de passe en lieu sûr, jamais dans le dépôt : perdus, plus aucune mise à jour n'est possible.
