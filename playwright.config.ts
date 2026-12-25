/**
 * Essais de bout en bout : « npm run e2e ». Ils jouent le build de production, servi par le vrai serveur (voir tests/e2e/setup.mjs).
 * Un seul navigateur à la fois : le rendu 3D logiciel occupe déjà tous les cœurs.
 * E2E_CHROMIUM : exécutable à utiliser si le Chromium attendu par @playwright/test n'est pas installé.
 */
const executablePath = process.env.E2E_CHROMIUM;

export default {
  testDir: 'tests/e2e',
  testMatch: '**/*.spec.mjs',
  globalSetup: './tests/e2e/setup.mjs',
  outputDir: 'test-results',
  reporter: 'list',
  workers: 1,
  fullyParallel: false,
  retries: 0,
  timeout: 240_000,
  expect: { timeout: 15_000 },
  use: {
    locale: 'fr-FR', trace: 'off', video: 'off', screenshot: 'only-on-failure', actionTimeout: 20_000,
    launchOptions: { args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--mute-audio'], ...(executablePath ? { executablePath } : {}) },
  },
};
