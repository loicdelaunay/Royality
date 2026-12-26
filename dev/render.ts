/**
 * Banc d'essai du rendu, hors build. Paramètres d'URL :
 *   map=two_fords | random:<graine>:<ambiance>:<taille>:<joueurs>   races=human,elf   warp=<ticks>   fog=0
 *   scene=show (galerie) | fight | build | siege | units | zones | empty | relics (objets) | altar | chest | beasts  | ink | boss | titans | wonders (monuments au travail) | blanc | gomme (page du Blanc chargée)
 *   mission=m01..m20 : une mission de campagne (relic=<objet>)     legends=0 : sans la page des légendes        quality=low|medium|high|auto     zoom=0..1   x= y=   info=1   lang=en   colors=7,6 (index de PLAYER_COLORS)
 */
import '@fontsource/caveat-brush/latin.css';
import '@fontsource/alegreya-sans/latin-500.css';
import '@fontsource/alegreya-sans/latin-700.css';
import { resumeSolo } from '../src/game/session.ts';
import type { GameSession, GameView } from '../src/game/contracts.ts';
import { lang } from '../src/i18n/index.ts';
import { createGameView } from '../src/render/view.ts';
import type { RenderStats } from '../src/render/view.ts';
import { ABILITIES } from '../src/sim/content/index.ts';
import { scenarioMatch } from '../src/sim/scenario/index.ts';
import { createSim, createSimFromSnapshot } from '../src/sim/sim.ts';
import { BIOMES, RACES, type BiomeId, type MapSize, type MapSpec, type MatchConfig, type RaceId, type SimEvent } from '../src/sim/types.ts';
import { LEGEND_SCENES, stage, type SceneName } from '../tests/render/stage.ts';

const q = new URLSearchParams(location.search);
const num = (k: string, d: number): number => (q.has(k) ? Number(q.get(k)) : d);

function mapSpec(): MapSpec {
  const m = q.get('map') ?? 'two_fords';
  if (!m.startsWith('random')) return { kind: 'fixed', id: m };
  const [, seed = '7', biome = 'meadow', size = 'small', players = '2'] = m.split(':');
  return { kind: 'random', seed: Number(seed), biome: BIOMES.includes(biome as BiomeId) ? (biome as BiomeId) : 'meadow', size: size as MapSize, players: Number(players) };
}

async function main(): Promise<void> {
  if (q.get('lang') === 'en') lang.value = 'en';
  const races = (q.get('races') ?? 'human,undead').split(',').filter((r): r is RaceId => (RACES as readonly string[]).includes(r));
  const colors = (q.get('colors') ?? '1,0,3,2,5,4').split(',').map(Number);
  const mission = q.get('mission');
  const config: MatchConfig = mission ? scenarioMatch({ id: mission, difficulty: 'normal', relic: (q.get('relic') ?? null) }, 'Joueur', num('seed', 5)) : {
    seed: num('seed', 5), map: mapSpec(), options: { startGold: 3000, monsters: 'normal', fog: q.get('fog') !== '0', legends: q.get('legends') !== '0' },
    players: races.map((race, slot) => ({ slot, name: `Joueur ${slot + 1}`, race, color: colors[slot % colors.length]!, team: slot, start: slot, bot: { level: 2, temperament: 'balanced' } })),
  };
  let sim = createSim(config);
  for (let i = 0; i < num('warp', 0); i++) sim.step([]);
  sim.drainEvents();
  const scene = q.get('scene') as SceneName | null;
  if (scene) sim = createSimFromSnapshot(stage(sim.snapshot(), sim.map, scene));
  const session: GameSession = resumeSolo(JSON.stringify({ v: 1, slot: 0, sim: sim.snapshot() }));
  const box = document.getElementById('stage')!, info = document.getElementById('info')!;
  const view: GameView = await createGameView(box, session, { quality: (q.get('quality') as 'high' | null) ?? 'high' });
  if (q.has('zoom')) view.camera.zoom = num('zoom', 0.5);
  if (scene && LEGEND_SCENES.includes(scene)) { const s0 = sim.map.starts[0]!; view.camera.centerOn(s0.x + 6.5, s0.y + 6.5, false); }
  if (q.has('x')) view.camera.centerOn(num('x', 0), num('y', 0), false);

  // Pilotage minimal à la souris et au doigt.
  const pts = new Map<number, { x: number; y: number }>();
  box.addEventListener('pointerdown', (e) => { box.setPointerCapture(e.pointerId); pts.set(e.pointerId, { x: e.offsetX, y: e.offsetY }); });
  box.addEventListener('pointermove', (e) => {
    const p = pts.get(e.pointerId);
    if (!p) { const h = view.pick(e.offsetX, e.offsetY, false); view.setHover(h.k === 'ground' ? null : h.id); return; }
    view.camera.panPixels(e.offsetX - p.x, e.offsetY - p.y); p.x = e.offsetX; p.y = e.offsetY;
  });
  box.addEventListener('pointerup', (e) => { pts.delete(e.pointerId); const h = view.pick(e.offsetX, e.offsetY, e.pointerType !== 'mouse'); view.setSelection(h.k === 'ground' ? null : h.id); });
  box.addEventListener('wheel', (e) => { e.preventDefault(); view.camera.zoomAt(Math.exp(-e.deltaY * 0.0016), e.offsetX, e.offsetY); }, { passive: false });

  let last = performance.now(), run = q.get('pause') !== '1' && scene !== 'blanc' && scene !== 'gomme'; // ces deux tableaux n'ont pas de vraie mission à faire tourner
  const step = (dt: number): void => view.frame(dt, run ? session.advance(dt) : 1);
  const loop = (now: number): void => {
    if (!bench.manual) { step(now - last); if (q.has('info')) { const s = (view as GameView & { stats: RenderStats }).stats; info.textContent = `${view.fps} i/s  js ${s.cpuMs.toFixed(2)} ms  appels ${s.calls}\ndécor ${s.decor}  cartes ${s.cards}  bouts ${s.particles}  palier ${s.step}`; } }
    last = now;
    requestAnimationFrame(loop);
  };
  /** Pour les captures : avance à pas fixes, sans dépendre de la vitesse de la machine. */
  const bench = {
    view, session, manual: q.get('manual') === '1',
    advance(ms: number, dt = 33): void { for (let t = 0; t < ms; t += dt) step(dt); },
    /** Remplace la sim comme après une resynchronisation réseau. */
    resync(): void { (session as { sim: typeof sim }).sim = createSimFromSnapshot(session.sim.snapshot()); },
    /** Avance la partie sans dessiner. */
    skip(ms: number): void { for (let t = 0; t < ms; t += 100) session.advance(100); },
    play(on: boolean): void { run = on; },
    /** Montre des événements comme si la sim venait de les émettre. */
    fire(...events: SimEvent[]): void { (view as unknown as { onEvents(e: readonly SimEvent[]): void }).onEvents(events); },
    /** Lance un pouvoir depuis une unité (la première sans précision), à quelques pas d'elle. */
    power(ability: string, src?: number, dx = 2, dy = 0): void {
      const u = session.sim.state.units.find((o) => (src ? o.id === src : o.hero !== null)), a = ABILITIES[ability], r = a && 'radius' in a.effect ? a.effect.radius : 0;
      if (u) bench.fire({ t: 'ability', src: u.id, ability, x: u.x + dx, y: u.y + dy, radius: r });
    },
    /** Ouvre puis ferme une autre vue sur la même partie : sert à chercher les fuites. */
    async twin(): Promise<void> {
      const el = document.createElement('div');
      el.style.cssText = 'position:absolute;inset:0;visibility:hidden';
      document.body.append(el);
      const v = await createGameView(el, session, { quality: 'low' });
      v.frame(16, 1); v.dispose(); el.remove();
    },
  };
  Object.assign(window, { bench });
  requestAnimationFrame(loop);
  document.documentElement.dataset['ready'] = '1';
}
void main().catch((e: unknown) => { document.getElementById('info')!.textContent = String(e instanceof Error ? e.stack : e); throw e; });
