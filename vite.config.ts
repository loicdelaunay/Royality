import { defineConfig } from 'vitest/config';
import preact from '@preact/preset-vite';

// En développement, le serveur de connexion (server/index.ts) écoute sur 8787 ; Vite relaie /ws et /api.
export default defineConfig(({ command }) => ({
  // Adresses relatives : le même jeu construit marche à la racine d'un site ou dans un sous-dossier (voir PUBLIC_URL).
  base: command === 'build' ? './' : '/',
  plugins: [preact()],
  server: {
    host: true,
    port: 5173,
    proxy: {
      '/ws': { target: 'ws://127.0.0.1:8787', ws: true },
      '/api': { target: 'http://127.0.0.1:8787' },
    },
  },
  build: { target: 'es2022', chunkSizeWarningLimit: 1200 },
  test: { include: ['tests/**/*.test.ts', 'src/**/*.test.ts', 'server/**/*.test.ts'], testTimeout: 60000 },
}));
