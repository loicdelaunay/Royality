/** Vue 3D d'une partie : assemble le sol, le décor, les marionnettes et les effets, et répond au contrat GameView. */
import {
  CanvasTexture, Color, LinearFilter, LinearMipmapLinearFilter, LinearSRGBColorSpace, NoColorSpace, Scene, Texture, Vector2, Vector3, WebGLRenderer, type IUniform,
} from 'three';
import { facesBlank } from '../assets/book.ts';
import { loadSprites } from '../assets/load.ts';
import type { PageImage, SpriteLibrary } from '../assets/library.ts';
import type { GameSession, GameView, Pick } from '../game/contracts.ts';
import type { ISim } from '../sim/api.ts';
import { BUILDINGS, PLAYER_COLORS } from '../sim/content/index.ts';
import type { EntityId, SimEvent } from '../sim/types.ts';
import { settings } from '../ui/store.ts';
import { Ambience } from './ambience.ts';
import { Buildings } from './buildings.ts';
import { CameraRig } from './camera.ts';
import type { Ctx } from './ctx.ts';
import { CutoutLayer, FOCUS_MAX } from './cutouts.ts';
import { DecorField } from './decor.ts';
import { handleEvent } from './events.ts';
import { FogField } from './fog.ts';
import { FxAtlas } from './fx/atlas.ts';
import { Bars } from './fx/bars.ts';
import { FxBatch } from './fx/batch.ts';
import { Decals } from './fx/decals.ts';
import { Effects } from './fx/effects.ts';
import { Markers } from './fx/markers.ts';
import { Objects } from './fx/objects.ts';
import { Particles } from './fx/particles.ts';
import { Quests } from './fx/quests.ts';
import { Relics } from './fx/relics.ts';
import { drawZones } from './fx/zones.ts';
import { Ground, noiseTexture } from './ground/ground.ts';
import { Labels } from './labels.ts';
import { ORDER } from './order.ts';
import { pickAt } from './pick.ts';
import { Pointer } from './pointer.ts';
import { adapts, Governor, guessLevel, LEVELS, resolve, smoothEdges, type Choice, type Level, type Quality } from './quality.ts';
import { readAlpha, Shapes } from './shapes.ts';
import { Speech } from './speech.ts';
import { Units } from './units.ts';
import { clamp, hexRgb } from './util.ts';

const pageTexture = (image: PageImage, anisotropy: number): Texture => {
  const t = image instanceof HTMLCanvasElement ? new CanvasTexture(image) : new Texture(image as HTMLImageElement);
  t.flipY = false; t.premultiplyAlpha = true; t.colorSpace = NoColorSpace;
  t.minFilter = LinearMipmapLinearFilter; t.magFilter = LinearFilter; t.generateMipmaps = true; t.anisotropy = anisotropy;
  t.needsUpdate = true;
  return t;
};

/** Délai laissé au navigateur pour rendre un contexte graphique perdu, en ms d'images affichées. */
const LOST_MS = 6000;
/** Laisse passer une image ; un onglet caché n'en a pas, le minuteur prend le relais. */
const nextFrame = (): Promise<void> => new Promise((ok) => { const id = setTimeout(ok, 120); requestAnimationFrame(() => { clearTimeout(id); ok(); }); });

export interface RenderStats { calls: number; decor: number; cards: number; particles: number; step: number; cpuMs: number }

class View implements GameView {
  readonly camera: CameraRig;
  private readonly session: GameSession;
  private readonly container: HTMLElement;
  private readonly renderer: WebGLRenderer;
  private readonly scene = new Scene();
  private readonly c: Ctx;
  private readonly ground: Ground;
  private readonly decorLayer: CutoutLayer;
  private readonly units: Units;
  private readonly buildings: Buildings;
  private readonly objects: Objects;
  private readonly fx = new Effects();
  private readonly relics = new Relics();
  private readonly quests = new Quests();
  private readonly markers = new Markers();
  private readonly speech = new Speech();
  private readonly pointer = new Pointer();
  private readonly ambience = new Ambience();
  private readonly textures: Texture[];
  private readonly shared;
  private readonly offEvents: () => void;
  private readonly observer: ResizeObserver;
  private readonly governor = new Governor();
  private readonly choice: Choice;
  private level: Level;
  private fpsAvg = 60;
  private cpu = 0;
  private lost = false;
  private lostFor = 0;
  /** La partie solo a été mise en pause par la perte de l'image. */
  private held = false;
  private dead = false;
  private lastSim: ISim;

  constructor(container: HTMLElement, session: GameSession, lib: SpriteLibrary, quality: Quality, level: Level) {
    this.container = container; this.session = session; this.level = level;
    this.choice = { quality, autoRes: settings.autoRes.peek(), resolution: settings.resolution.peek() };
    const sim = this.lastSim = session.sim, map = sim.map, me = sim.state.players[session.localSlot]!;
    const smooth = smoothEdges(level);
    const r = this.renderer = new WebGLRenderer({ antialias: smooth, alpha: false, stencil: true, powerPreference: 'high-performance' });
    r.outputColorSpace = LinearSRGBColorSpace;      // on compose directement en couleurs d'image
    r.autoClear = false;
    r.setClearColor(new Color(0.12, 0.08, 0.05), 1);
    r.info.autoReset = false;
    const canvas = r.domElement;
    canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block;touch-action:none';
    if (getComputedStyle(container).position === 'static') container.style.position = 'relative';
    container.append(canvas);
    canvas.addEventListener('webglcontextlost', this.onLost);
    canvas.addEventListener('webglcontextrestored', this.onRestored);
    const aniso = Math.min(level === 'high' ? 8 : level === 'medium' ? 4 : 1, r.capabilities.getMaxAnisotropy());

    const start = map.starts[sim.state.config.players[session.localSlot]?.start ?? 0] ?? { x: map.w / 2, y: map.h / 2 };
    const cam = this.camera = new CameraRig(map.w, map.h, start.x, start.y, 0.5);
    const fog = new FogField(map.w, map.h), noise = noiseTexture();
    const atlas = new FxAtlas(lib.pages.length, map.biome, level === 'low' ? 64 : level === 'medium' ? 96 : 128);
    const pages = lib.pages.map((p) => pageTexture(p, aniso));
    this.textures = [noise, ...pages];
    const cards = [...pages, atlas.texture];
    const shared = this.shared = {
      uTime: { value: 0 }, uFog: { value: fog.texture } as IUniform<Texture>, uNoise: { value: noise } as IUniform<Texture>,
      uMapSize: { value: new Vector2(map.w, map.h) }, uStretch: { value: 1 },
      uFocus: { value: new Float32Array(FOCUS_MAX * 4) }, uUp: { value: new Vector3(0, 1, 0) }, uFxPage: { value: atlas.texture } as IUniform<Texture>,
    };
    const fine = LEVELS[level].fine, scene = this.scene;
    scene.matrixWorldAutoUpdate = false;
    this.ground = new Ground(map, lib, noise, shared, level === 'low' ? 256 : 512, aniso, fine);
    scene.add(this.ground.mesh);
    const decals = new Decals(scene, shared);
    this.decorLayer = new CutoutLayer(scene, cards, shared, { order: ORDER.decor, shadows: true, behind: false, stencil: 2, capacity: 1024, focus: true }, smooth, fine);
    const stand = new CutoutLayer(scene, cards, shared, { order: ORDER.buildings, shadows: true, behind: false, stencil: 2, capacity: 128, focus: false }, smooth, fine);
    const people = new CutoutLayer(scene, pages, shared, { order: ORDER.units, shadows: true, behind: true, stencil: 0, capacity: 256, focus: false }, smooth, fine);
    const world = new FxBatch(scene, shared, ORDER.fx, 1800, true, smooth), over = new FxBatch(scene, shared, ORDER.overFx, 700, false, smooth);
    const bars = new Bars(scene, shared.uFxPage, atlas);
    const decor = new DecorField(map, { w: this.ground.masks.w, forest: this.ground.masks.forest, rock: this.ground.masks.rock, water: this.ground.masks.water }, lib, atlas.details, this.decorLayer);
    this.c = {
      sim, map, slot: session.localSlot, team: me.team, reveal: session.spectating.peek(), lib, shapes: new Shapes(lib.pages.map(readAlpha)), atlas, cam, fog, decor, stand, people, world, over, decals,
      parts: new Particles(atlas, 1500), bars, labels: new Labels(container), colors: sim.state.players.map((p) => hexRgb(PLAYER_COLORS[p.color]?.hex ?? '#888888')),
      dt: 0, time: 0, alpha: 1, now: sim.state.tick, unitScale: 1, selection: 0, hover: 0,
    };
    this.units = new Units(this.c, this.relics); this.buildings = new Buildings(this.c); this.objects = new Objects(this.c);
    this.shared.uFocus.value = this.units.focus;
    this.offEvents = session.onEvents(this.onEvents);
    this.observer = new ResizeObserver(() => this.resize());
    this.observer.observe(container);
    this.applySettings();
  }

  // ───────────── Image ─────────────
  /** Envoie images et programmes à la carte graphique derrière l'écran de chargement : sinon la partie se fige au premier ennemi aperçu. */
  async prime(step: (part: number) => void): Promise<void> {
    const r = this.renderer, all = [...this.textures, ...this.ground.textures];
    for (const [i, t] of all.entries()) {
      await nextFrame();
      if (this.dead || this.lost) return;
      r.initTexture(t);
      step((i + 1) / (all.length + 1));
    }
    // Certains pilotes n'annoncent jamais la fin : on n'attend pas au-delà.
    await Promise.race([r.compileAsync(this.scene, this.camera.cam), new Promise((ok) => setTimeout(ok, 4000))]);
    await nextFrame();
    // La première image est la plus longue : décor, silhouettes, tampons.
    this.frame(0, 1);
  }

  frame(dtMs: number, alpha: number): void {
    if (this.dead) return;
    if (this.lost) {
      // L'écran d'erreur propose de quitter en sauvegardant : mieux qu'un fond vide pour toujours.
      this.lostFor += Math.min(dtMs, 250);
      if (this.lostFor > LOST_MS) throw new Error('contexte graphique perdu');
      return;
    }
    const t0 = performance.now(), c = this.c;
    if (dtMs > 0 && dtMs < 1000) this.fpsAvg += (1000 / dtMs - this.fpsAvg) * 0.05;
    if (dtMs > 0 && adapts(this.choice) && this.governor.tick(dtMs)) this.applySettings();
    const dt = clamp(dtMs, 0, 100) / 1000;
    c.dt = dt; c.time += dt; c.alpha = alpha;
    if (this.session.sim !== this.lastSim) this.onNewSim();
    c.sim = this.session.sim;
    c.now = c.sim.state.tick - 1 + alpha;
    c.reveal = this.session.spectating.peek() || !c.sim.state.config.options.fog;
    const cam = c.cam, calm = settings.reducedMotion.peek();
    cam.steady = calm;
    this.speech.muted = !settings.bubbles.peek();
    cam.update(dt);
    c.unitScale = 1.5 - 0.35 * cam.zoom;
    c.parts.scale = 1.45 - 0.45 * cam.zoom;
    c.fog.update(c.sim, c.team, c.reveal, dt);

    c.stand.begin(); c.people.begin(); c.world.begin(); c.over.begin(); c.decals.begin(); c.labels.begin();
    c.bars.begin(cam.width, cam.height, this.renderer.getPixelRatio());
    this.buildings.sync(c);
    this.objects.showDeposits = this.pointer.ghost?.type.endsWith('_post') ?? false;
    // L'ordre des appels est l'ordre des papiers au sol.
    this.buildings.draw(c);
    this.objects.draw(c, this.fx);
    this.units.ink.draw(c);
    this.units.blank.draw(c);
    this.quests.draw(c, this.fx);
    this.relics.draw(c, this.fx);
    drawZones(c, this.fx);
    this.fx.draw(c);
    this.pointer.draw(c, this.units, this.buildings);
    this.units.draw(c);
    if (!calm) this.ambience.update(c);
    c.parts.update(dt, c.world, c.over);
    this.speech.draw(c, this.units, this.buildings);
    this.markers.draw(c, this.units, this.buildings);
    c.stand.end(); c.people.end(); c.world.end(); c.over.end(); c.decals.end(); c.bars.end(); c.labels.end();
    c.decor.update(cam);

    const u = this.shared;
    // Mouvements réduits : l'eau et les arbres se figent, le jeu continue.
    if (!calm) u.uTime.value = c.time % 3600;
    u.uStretch.value = cam.stretch;
    u.uUp.value.set(cam.upX, cam.upY, cam.upZ);
    this.cpu += (performance.now() - t0 - this.cpu) * 0.05;
    this.renderer.info.reset();
    this.renderer.clear();
    this.renderer.render(this.scene, cam.cam);
  }

  resize(): void {
    if (this.dead) return;
    const w = Math.max(1, this.container.clientWidth), h = Math.max(1, this.container.clientHeight);
    // Relu à chaque fois : la fenêtre a pu changer d'écran, ou de zoom.
    const { ratio } = resolve(this.level, this.governor, this.choice);
    if (ratio !== this.renderer.getPixelRatio()) this.renderer.setPixelRatio(ratio);
    this.renderer.setSize(w, h, false);
    this.camera.resize(w, h);
  }

  // ───────────── Interrogation ─────────────
  screenToGround(sx: number, sy: number): { x: number; y: number } { return this.camera.screenToGround(sx, sy); }
  groundToScreen(x: number, y: number, height = 0): { x: number; y: number } { return this.camera.groundToScreen(x, y, height); }
  pick(sx: number, sy: number, touch: boolean): Pick { return pickAt(this.c, this.units, this.objects, this.buildings, sx, sy, touch); }

  setGhost(g: Parameters<GameView['setGhost']>[0]): void { this.pointer.ghost = g && BUILDINGS[g.type] ? g : null; }
  setAim(a: Parameters<GameView['setAim']>[0]): void { this.pointer.aim = a; }
  setSelection(id: EntityId | null): void { this.c.selection = id ?? 0; }
  setHover(id: EntityId | null): void { this.c.hover = id ?? 0; }
  setQuality(q: Quality): void {
    this.choice.quality = q;
    this.level = q === 'auto' ? guessLevel() : q;
    this.governor.reset();
    this.applySettings();
  }
  setResolution(auto: boolean, share: number): void {
    if (auto !== this.choice.autoRes) this.governor.reset();
    this.choice.autoRes = auto; this.choice.resolution = share;
    this.applySettings();
  }
  get pixels(): { w: number; h: number } { const { width, height } = this.renderer.domElement; return { w: width, h: height }; }
  get fps(): number { return Math.round(this.fpsAvg); }
  get stats(): RenderStats {
    return { calls: this.renderer.info.render.calls, decor: this.decorLayer.instances, cards: this.c.people.instances + this.c.stand.instances, particles: this.c.parts.count, step: this.governor.step, cpuMs: this.cpu };
  }

  dispose(): void {
    if (this.dead) return;
    this.dead = true;
    this.offEvents();
    this.observer.disconnect();
    const c = this.c, canvas = this.renderer.domElement;
    canvas.removeEventListener('webglcontextlost', this.onLost);
    canvas.removeEventListener('webglcontextrestored', this.onRestored);
    this.fx.clear(); this.speech.clear();
    c.labels.dispose(); c.bars.dispose(); c.decals.dispose(); c.world.dispose(); c.over.dispose();
    c.stand.dispose(); c.people.dispose(); this.decorLayer.dispose();
    this.ground.dispose(); c.fog.dispose(); c.atlas.dispose();
    for (const t of this.textures) t.dispose();
    c.lib.dispose();
    this.scene.clear();
    this.renderer.dispose();
    // Les navigateurs n'autorisent qu'une poignée de contextes : on rend celui-ci tout de suite.
    this.renderer.forceContextLoss();
    canvas.remove();
  }

  /** À appeler quand la police des bulles est prête : chiffres et onomatopées sont redessinés. */
  fontsReady(): void { if (!this.dead) this.c.atlas.refreshText(); }

  // ───────────── Interne ─────────────
  private readonly onEvents = (events: readonly SimEvent[]): void => {
    if (this.dead) return;
    this.c.sim = this.session.sim;
    const sys = { units: this.units, buildings: this.buildings, objects: this.objects, fx: this.fx, speech: this.speech, relics: this.relics, quests: this.quests };
    for (const e of events) handleEvent(this.c, sys, e);
  };
  /** La session a rechargé un instantané : les entités ont pu sauter, on n'anime pas l'écart. */
  private onNewSim(): void {
    this.lastSim = this.session.sim;
    this.c.sim = this.lastSim;
    this.units.resync();
    this.fx.clear(); this.speech.clear(); this.relics.clear(); this.c.parts.clear();
  }
  /** Carte graphique reprise par le système (veille, mémoire) : le navigateur la rend presque toujours. En solo, le temps s'arrête. */
  private readonly onLost = (e: Event): void => {
    e.preventDefault();
    const { net, paused } = this.session;
    this.lost = true; this.lostFor = 0;
    this.renderer.domElement.style.visibility = 'hidden'; // sinon le navigateur montre une image cassée
    this.held = net.peek() === 'solo' && !paused.peek();
    if (this.held) paused.value = true;
  };
  private readonly onRestored = (): void => {
    this.lost = false;
    this.renderer.domElement.style.visibility = '';
    this.c.decor.invalidate();
    if (this.held) this.session.paused.value = false;
    this.held = false;
  };

  private applySettings(): void {
    const s = resolve(this.level, this.governor, this.choice);
    this.c.decor.setDensity(s.density);
    this.c.parts.density = s.particles;
    this.ground.setFine(s.fine);
    this.resize();
  }
}

export interface ViewOptions { quality: Quality; onProgress?: (p: number) => void }

export async function createGameView(container: HTMLElement, session: GameSession, opts: ViewOptions): Promise<GameView> {
  const level = opts.quality === 'auto' ? guessLevel() : opts.quality, sim = session.sim;
  const font = document.fonts.load('48px "Caveat Brush"', '0123456789 ÀÉÊÇ').catch(() => []);
  const { scenario, options } = sim.state.config;
  const lib = await loadSprites({ races: [...new Set(sim.state.players.map((p) => p.race))], biome: sim.map.biome, quality: level, legends: scenario !== undefined || options.legends !== false, blank: facesBlank((scenario ?? sim.state.scenario)?.id), onProgress: (p) => opts.onProgress?.(p * 0.92) });
  // La police arrive presque toujours pendant le chargement des images ; sinon on n'attend pas.
  await Promise.race([font, new Promise((r) => setTimeout(r, 400))]);
  let view: View;
  try { view = new View(container, session, lib, opts.quality, level); } catch (e) { lib.dispose(); throw e; }
  try { await view.prime((part) => opts.onProgress?.(0.92 + part * 0.08)); } catch (e) { view.dispose(); throw e; }
  opts.onProgress?.(1);
  void font.then(() => view.fontsReady());
  return view;
}
