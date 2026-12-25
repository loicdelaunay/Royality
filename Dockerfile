# Royality : jeu + serveur de connexion dans une seule image.
# Construction : docker compose build     Lancement : docker compose up -d

FROM node:22-slim AS build
WORKDIR /app
# Les dépendances d'abord : cette couche ne change que si le verrou change.
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY . .
RUN npm run build

FROM node:22-alpine
ENV NODE_ENV=production PORT=8787 STUN_PORT=3478 DIST_DIR=/app/dist DATA_DIR=/data
WORKDIR /app
# Node a besoin de « "type": "module" » ; aucune dépendance à installer, tout est dans le fichier du serveur.
COPY package.json ./
COPY --from=build /app/dist-server ./dist-server
COPY --from=build /app/dist ./dist
# Comptes des joueurs. Un volume neuf monté ici reprend ce propriétaire et ces droits.
RUN mkdir -m 700 /data && chown node:node /data
USER node
EXPOSE 8787/tcp 3478/udp
HEALTHCHECK --interval=30s --timeout=4s --start-period=10s --retries=3 \
  CMD wget -q -O /dev/null "http://127.0.0.1:${PORT}/api/health" || exit 1
CMD ["node", "dist-server/index.js"]
