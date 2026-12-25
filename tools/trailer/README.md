# Bande-annonce

Les plans sont rejoués image par image par le moteur du jeu : `dev/trailer/` (plateau, plans de jeu, cartons animés, découpage `cut.json`).

```bash
node tools/trailer/record.mjs --out <dossier>                       # tourne toutes les images (1920 x 1080, 30 i/s)
node tools/trailer/record.mjs --out <dossier> --shots bounty --at 1,3   # images de contrôle d'un plan
npx tsx tools/trailer/mix.ts <dossier>                               # bande-son, avec les voix dans <dossier>/vo/*.wav
```

Assembler ensuite les images dans l'ordre de `cut.json` avec ffmpeg. Le commentaire (12 répliques) vient de la même synthèse vocale que le jeu ; ses fichiers ne sont pas versionnés.
