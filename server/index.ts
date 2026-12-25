/** Serveur de Royality : fichiers du jeu, mise en relation des joueurs, relais de secours et STUN. */
import { startApp, type App } from './app.ts';
import { loadConfig, type ServerConfig } from './config.ts';
import { lanAddresses } from './ip.ts';

let cfg: ServerConfig;
let app: App;
try {
  cfg = loadConfig();
  app = await startApp(cfg);
} catch (e) {
  const err = e as NodeJS.ErrnoException;
  console.error(err.code === 'EADDRINUSE' ? `Le port ${process.env.PORT ?? 8787} est déjà pris. Choisissez-en un autre : PORT=8790 npm start` : `Démarrage impossible : ${err.message}`);
  process.exit(1);
}

console.log('Royality est prêt.');
if (cfg.publicUrl) console.log(`  Adresse publique : ${cfg.publicUrl}${cfg.basePath}/`);
else if (cfg.trustProxy) console.log(`  En attente derrière votre proxy, port HTTP ${app.port}. Conseil : renseignez PUBLIC_URL pour les liens d’invitation.`);
else {
  console.log(`  Sur cet ordinateur : http://localhost:${app.port}`);
  for (const ip of lanAddresses().slice(0, 3)) console.log(`  Sur le réseau local : http://${ip}:${app.port}`);
}
console.log(app.stunPort ? `  STUN : port UDP ${app.stunPort}` : '  STUN désactivé : la connexion directe se limite au réseau local, le relais prend le reste.');
(app.accounts.enabled || !cfg.accounts ? console.log : console.warn)(`  ${app.accounts.note}`);
if (cfg.trustProxy) console.log(`  Derrière ${cfg.trustProxy} proxy${cfg.trustProxy > 1 ? 's' : ''} : X-Forwarded-For est lu.`);

let stopping = false;
const stop = (): void => {
  if (stopping) process.exit(1);
  stopping = true;
  console.log('Arrêt du serveur…');
  app.close().then(() => process.exit(0), () => process.exit(1));
};
process.on('SIGTERM', stop);
process.on('SIGINT', stop);
