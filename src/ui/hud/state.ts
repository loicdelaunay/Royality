/** État de l'écran de partie : sélection, outil, visée, tiroirs. Aucune règle de jeu ici, seulement ce que le joueur manipule. */
import { batch, computed, signal, type ReadonlySignal, type Signal } from '@preact/signals';
import { createContext } from 'preact';
import { useContext, useMemo } from 'preact/hooks';
import type { GameAudio } from '../../audio/core.ts';
import type { SfxName } from '../../audio/recipes.ts';
import type { GameSession, GameView, Tool } from '../../game/contracts.ts';
import type { ISim } from '../../sim/api.ts';
import { BUILDINGS, RULES, SPELLS, SPELLS_BY_RACE } from '../../sim/content/index.ts';
import type { Building, Command, Drop, EntityId, FlagKind, ItemId, Quest, RejectReason, Slot } from '../../sim/types.ts';
import { readStore, settings, writeStore } from '../store.ts';
import { AlertQueue, type Alert } from './alerts.ts';
import { ChatBox, type ChatPort } from './chat.ts';
import { Sightings } from './memory.ts';
import { evaluateAim, nearestSpot, nearestUnknown, rejectKey, snapBuild, targetFor, type AimResult } from './aim.ts';
import { questFlag, questSpot } from './goals.ts';
import { sanctumNeed } from './names.ts';
import { dropKnown } from './relics.ts';
import { Story } from './story.ts';
import { Treasury } from './treasury.ts';

export type Drawer = 'build' | 'spells' | 'flags' | 'heroes' | 'kingdoms' | 'edicts' | 'relics';
export interface Toast { id: number; key: string; vars?: Record<string, string | number>; tone: 'bad' | 'good' | 'info'; until: number }
/** Visée affichée dans la barre de placement ; n'est renouvelée que si le verdict change. */
export interface AimInfo { ok: boolean; reason: RejectReason | null; detail: string; target: EntityId; placed: boolean }
export type Dir = 'left' | 'right' | 'up' | 'down';

const PAN_SPEED = 900;            // px/s au clavier ou au bord
const EDGE = 6;
const NO_AIM: AimInfo = { ok: false, reason: null, detail: '', target: 0, placed: false };
/** Un demi-pas de tuile dans le sens de l'écran : la caméra regarde la carte de biais. */
const STEP: Record<Dir, readonly [number, number]> = { right: [0.5, -0.5], left: [-0.5, 0.5], up: [-0.5, -0.5], down: [0.5, 0.5] };
/** Marges (px) où l'on place une visée, pour qu'elle ne naisse pas sous une étiquette. */
const ROOM = { side: 60, top: 60, bottom: 90 };

export class HudState {
  readonly session: GameSession;
  readonly view = signal<GameView | null>(null);
  readonly compact: Signal<boolean> = signal(false);
  /** Le dernier pointeur utilisé est un doigt : boutons Valider/Annuler au lieu du clic direct. */
  readonly touch: Signal<boolean> = signal(false);
  readonly tool: Signal<Tool> = signal<Tool>({ k: 'select' });
  readonly aim: Signal<AimInfo> = signal<AimInfo>(NO_AIM);
  /** Outil choisi au clavier : les flèches déplacent la visée, Entrée valide. */
  readonly steering: Signal<boolean> = signal(false);
  readonly selection: Signal<EntityId | null> = signal<EntityId | null>(null);
  readonly drawer: Signal<Drawer | null> = signal<Drawer | null>(null);
  readonly follow: Signal<EntityId | null> = signal<EntityId | null>(null);
  readonly menu: Signal<boolean> = signal(false);
  /** Le joueur écrit dans la discussion (clavier virtuel ouvert au doigt). */
  readonly typing: Signal<boolean> = signal(false);
  /** Discussion d'une partie réseau ; null en solo. */
  readonly chat: ChatBox | null;
  readonly toasts: Signal<readonly Toast[]> = signal<readonly Toast[]>([]);
  readonly alerts: Signal<readonly Alert[]> = signal<readonly Alert[]>([]);
  readonly flagGold: Signal<number> = signal(readFlagGold());
  readonly pings: { x: number; y: number; slot: Slot; at: number }[] = [];
  readonly queue: AlertQueue;
  /** Répliques de campagne et objets légendaires gagnés. */
  readonly story: Story;
  readonly treasury = new Treasury();
  /** Outil actif = tout sauf la sélection. */
  readonly aiming: ReadonlySignal<boolean> = computed(() => this.tool.value.k !== 'select');

  /** Absent tant que le son n'est pas chargé, ou s'il a échoué : tout marche sans. */
  audio: GameAudio | null = null;
  /** Le conseiller a dit son mot de la fin. */
  farewell = false;
  /** Point visé, en tuiles ; hors signal car il bouge à chaque image. */
  aimAt: { x: number; y: number } | null = null;
  /** Le doigt tient la visée. */
  grabbing = false;
  /** Point demandé, avant aimantation, et centre de ce qui est affiché. */
  private cursor: { x: number; y: number } | null = null;
  private spot: { x: number; y: number } | null = null;
  /** La visée est passée à l'écran : si elle en sort, c'est que la carte a bougé sous elle. */
  private aimSeen = false;
  readonly keys = new Set<string>();
  readonly mouse = { x: -1, y: -1, inside: false };
  private readonly sightings = new Sightings();
  private toastId = 1;
  private hovered: EntityId | null = null;

  constructor(session: GameSession, chat: ChatPort | null = null) {
    this.session = session;
    this.chat = chat && new ChatBox(chat);
    this.story = new Story(session);
    if (this.sim.state.tick < 50) this.treasury.carry(this.sim.state.config.scenario?.relic, this.sim.player(this.slot).relics);
    this.queue = new AlertQueue(() => (this.compact.peek() ? 2 : 3));
  }

  get sim(): ISim { return this.session.sim; }
  get slot(): Slot { return this.session.localSlot; }
  get team(): number { return this.sim.player(this.slot).team; }
  send(cmd: Command): void { this.session.send(cmd); }

  // ───────────── Messages brefs ─────────────
  play(name: SfxName): void { this.audio?.sfx(name); }
  toast(key: string, tone: Toast['tone'] = 'info', vars?: Toast['vars'], silent = false): void {
    if (tone === 'bad' && !silent) this.play('ui.error');
    const until = performance.now() + 2600;
    const same = this.toasts.peek().find((x) => x.key === key);
    const next: Toast = { id: same?.id ?? this.toastId++, key, tone, until, ...(vars ? { vars } : {}) };
    this.toasts.value = [...this.toasts.peek().filter((x) => x !== same), next].slice(-2);
  }

  /** Ordre verrouillé que l'on touche quand même : on redit pourquoi. */
  refuse(l: { reason: RejectReason; text: string }): void {
    if (l.reason === 'gold') this.toast('hud.reject.gold', 'bad');
    else this.toast('hud.locked', 'bad', { why: l.text });
  }

  // ───────────── Outils ─────────────
  setTool(tool: Tool): void {
    if (this.session.spectating.peek() && tool.k !== 'select' && tool.k !== 'ping') return;
    if (tool.k === 'spell') {
      const v = this.sim.canCast(this.slot, tool.spell);
      if (!v.ok) {
        if (v.reason === 'requirement') this.toast('hud.locked', 'bad', { why: sanctumNeed(this.sim.player(this.slot).race, SPELLS[tool.spell]?.sanctum ?? 1) });
        else this.toast(`hud.reject.${v.reason}`, 'bad');
        return;
      }
      if (SPELLS[tool.spell]?.aim === 'none') {
        const p = this.view.peek()?.camera;
        this.send({ t: 'cast', spell: tool.spell, x: p?.x ?? 0, y: p?.y ?? 0, target: 0 });
        return;
      }
    }
    // Lu avant de refermer le tiroir : le bouton actionné au clavier disparaît avec lui.
    const byKeys = tool.k !== 'select' && !this.touch.peek() && (!this.mouse.inside || (typeof document !== 'undefined' && document.activeElement?.matches(':focus-visible') === true));
    batch(() => {
      this.tool.value = tool;
      this.aim.value = NO_AIM;
      this.steering.value = byKeys;
      this.aimAt = this.cursor = this.spot = null;
      this.aimSeen = this.grabbing = false;
      if (tool.k !== 'select' && this.compact.peek()) this.chat?.toggle(false);
      if (tool.k !== 'select') { this.follow.value = null; this.drawer.value = null; } // la carte doit être dégagée pour viser
    });
    const view = this.view.peek();
    view?.setGhost(null);
    view?.setAim(null);
    if (tool.k !== 'select' && view) {
      // Au doigt, la visée apparaît tout de suite au centre de l'écran, prête à être déplacée.
      if (!this.touch.peek() && !byKeys) this.aimScreen(this.mouse.x, this.mouse.y, false);
      else {
        const at = this.startPoint(tool);
        if (!this.onScreen(at, ROOM.side, ROOM.top, ROOM.bottom)) this.center(at.x, at.y);
        this.moveAim(at);
      }
    }
  }
  private startPoint(tool: Tool): { x: number; y: number } {
    const view = this.view.peek()!;
    if (tool.k === 'build') {
      const spot = nearestSpot(this.sim, this.slot, tool.type, view.camera);
      if (spot) return spot;
    }
    if (tool.k === 'flag' && tool.flag === 'explore') {
      const unknown = nearestUnknown(this.sim, this.slot, view.camera);
      if (unknown) return unknown;
    }
    if (tool.k === 'flag') {
      const id = this.selection.peek();
      const at = id === null ? null : this.locate(id);
      if (at) return at;
    }
    return { x: view.camera.x, y: view.camera.y };
  }
  private onScreen(p: { x: number; y: number }, side: number, top = side, bottom = side): boolean {
    const s = this.view.peek()?.groundToScreen(p.x, p.y);
    return s !== undefined && s.x >= side && s.y >= top && s.x <= innerWidth - side && s.y <= innerHeight - bottom;
  }
  /** Au doigt et au clavier, la visée reste sous les yeux : sinon « Valider » agirait à un endroit que l'on ne voit pas. */
  private holdAim(): void {
    const view = this.view.peek();
    if (!view || !this.spot || this.grabbing || !(this.touch.peek() || this.steering.peek())) return;
    if (this.onScreen(this.spot, 8)) this.aimSeen = true;
    else if (this.aimSeen) this.moveAim({ x: view.camera.x, y: view.camera.y });
  }
  /** Flèches du clavier : un demi-pas dans le sens de l'écran, et la carte suit. */
  stepAim(dir: Dir): void {
    const from = this.cursor, [dx, dy] = STEP[dir];
    if (!from) return;
    const { w, h } = this.sim.map;
    this.moveAim({ x: Math.min(w, Math.max(0, from.x + dx)), y: Math.min(h, Math.max(0, from.y + dy)) });
    if (this.spot && !this.onScreen(this.spot, ROOM.side, ROOM.top, ROOM.bottom)) { this.aimSeen = false; this.center(this.spot.x, this.spot.y); }
  }
  /** Mini-carte : on y va, et l'outil en main suit. */
  jump(at: { x: number; y: number }): void {
    this.center(at.x, at.y, false);
    if (this.tool.peek().k !== 'select') this.moveAim(at);
  }

  aimScreen(sx: number, sy: number, touch: boolean): void {
    const view = this.view.peek();
    if (view) this.moveAim(view.screenToGround(sx, sy), view.pick(sx, sy, touch));
  }

  /** Déplace la visée. Sans `picked`, on interroge ce qui se trouve à cet endroit de l'écran. */
  moveAim(at: { x: number; y: number }, picked?: ReturnType<GameView['pick']>): void {
    const view = this.view.peek();
    const tool = this.tool.peek();
    if (!view || tool.k === 'select') return;
    let p = at;
    if (tool.k === 'build') p = snapBuild(this.sim, tool.type, at);
    let hit = picked;
    if (!hit && tool.k !== 'build') {
      const s = view.groundToScreen(at.x, at.y);
      hit = view.pick(s.x, s.y, true);
    }
    const target = hit ? targetFor(this.sim, this.slot, tool, hit) : 0;
    this.cursor = at;
    this.aimAt = p;
    this.applyAim(evaluateAim(this.sim, this.slot, tool, p, target));
  }

  /** L'or, le brouillard et les cibles bougent : la visée est réévaluée à chaque relevé de l'UI. */
  refreshAim(): void {
    const tool = this.tool.peek();
    if (tool.k === 'select' || !this.aimAt) return;
    this.applyAim(evaluateAim(this.sim, this.slot, tool, this.aimAt, this.aim.peek().target));
  }

  private applyAim(r: AimResult): void {
    const view = this.view.peek();
    const tool = this.tool.peek();
    const cur = this.aim.peek();
    const half = tool.k === 'build' ? this.sizeOf(tool.type) / 2 : 0;
    this.spot = { x: r.x + half, y: r.y + half };
    if (cur.ok !== r.ok || cur.reason !== r.reason || cur.detail !== r.detail || cur.target !== r.target || !cur.placed) {
      this.aim.value = { ok: r.ok, reason: r.reason, detail: r.detail, target: r.target, placed: true };
    }
    if (tool.k === 'build') view?.setGhost({ type: tool.type, x: r.x, y: r.y, ok: r.ok });
    else if (tool.k === 'spell') view?.setAim({ x: r.x, y: r.y, radius: r.radius, ok: r.ok, kind: 'spell' });
    else if (tool.k === 'flag') view?.setAim({ x: r.x, y: r.y, radius: r.radius, ok: r.ok, kind: tool.flag });
    else if (tool.k === 'ping') view?.setAim({ x: r.x, y: r.y, radius: r.radius, ok: true, kind: 'ping' });
  }

  /** Exécute l'outil à l'endroit visé. `keep` (Maj) garde l'outil pour enchaîner. */
  confirm(keep = false): boolean {
    const tool = this.tool.peek();
    if (tool.k === 'select' || !this.aimAt) return false;
    const r = evaluateAim(this.sim, this.slot, tool, this.aimAt, this.aim.peek().target);
    if (!r.ok) { this.toast(rejectKey(r), 'bad'); return false; }
    if (tool.k === 'build') this.send({ t: 'build', type: tool.type, x: r.x, y: r.y });
    else if (tool.k === 'spell') this.send({ t: 'cast', spell: tool.spell, x: r.x, y: r.y, target: r.target });
    else if (tool.k === 'flag') this.send({ t: 'flag', kind: tool.flag, x: r.x, y: r.y, target: r.target, gold: tool.gold });
    else this.send({ t: 'ping', x: r.x, y: r.y });
    if (keep && tool.k !== 'spell') this.refreshAim(); else this.setTool({ k: 'select' });
    return true;
  }

  /** Échap, clic droit, bouton Annuler : referme la chose la plus récente. Rend false s'il n'y avait rien à fermer. */
  cancel(): boolean {
    if (this.chat?.open.peek()) { this.chat.toggle(false); return true; }
    if (this.tool.peek().k !== 'select') { this.setTool({ k: 'select' }); return true; }
    if (this.drawer.peek()) { this.drawer.value = null; return true; }
    if (this.follow.peek() !== null) { this.follow.value = null; return true; }
    if (this.selection.peek() !== null) { this.select(null); return true; }
    return false;
  }

  // ───────────── Sélection et caméra ─────────────
  tap(sx: number, sy: number, touch: boolean, keep: boolean): void {
    const view = this.view.peek();
    if (!view) return;
    if (this.tool.peek().k !== 'select') {
      this.aimScreen(sx, sy, touch);
      if (!touch) this.confirm(keep);
      return;
    }
    const hit = view.pick(sx, sy, touch), drop = hit.k === 'unit' ? 0 : this.dropAt(sx, sy, touch);
    if (drop) { this.select(drop); return; }
    if (hit.k === 'ground') {
      if (this.drawer.peek() && this.selection.peek() === null) this.drawer.value = null;
      this.select(null);
    } else this.select(hit.id);
  }

  select(id: EntityId | null): void {
    batch(() => {
      this.selection.value = id;
      if (id !== null && this.compact.peek()) { this.drawer.value = null; this.chat?.toggle(false); }
      if (id === null || (this.follow.peek() !== null && this.follow.peek() !== id)) this.follow.value = null;
    });
    this.view.peek()?.setSelection(id);
  }

  openDrawer(d: Drawer | null): void {
    batch(() => {
      if (this.tool.peek().k !== 'select') this.setTool({ k: 'select' });
      this.drawer.value = this.drawer.peek() === d ? null : d;
      this.play(this.drawer.peek() ? 'ui.open' : 'ui.close');
      // Sur téléphone, une seule feuille à la fois : la carte doit rester visible.
      if (this.drawer.peek() && this.compact.peek()) this.select(null);
      if (this.drawer.peek() && (this.compact.peek() || d === 'kingdoms')) this.chat?.toggle(false);
    });
  }

  /** La discussion prend la même place que les tiroirs : elle les replie en s'ouvrant. */
  toggleChat(on = !this.chat?.open.peek()): void {
    if (!this.chat) return;
    batch(() => {
      this.chat!.toggle(on);
      if (!on) return;
      if (this.tool.peek().k !== 'select') this.setTool({ k: 'select' });
      if (this.compact.peek()) { this.drawer.value = null; this.select(null); } else if (this.drawer.peek() === 'kingdoms') this.drawer.value = null;
    });
  }

  hover(sx: number, sy: number): void {
    const view = this.view.peek();
    if (!view) return;
    if (this.tool.peek().k !== 'select') { this.steering.value = false; this.aimScreen(sx, sy, false); return; }
    const hit = view.pick(sx, sy, false);
    const id = hit.k === 'ground' ? this.dropAt(sx, sy, false) || null : hit.id;
    if (id !== this.hovered) { this.hovered = id; view.setHover(id); }
  }
  get overEntity(): boolean { return this.hovered !== null; }
  /** Objet à terre sous le pointeur : petit et posé au sol, il a sa propre tolérance. */
  private dropAt(sx: number, sy: number, touch: boolean): EntityId {
    const view = this.view.peek();
    let best = 0, near = touch ? 38 : 26;
    if (view) for (const d of this.sim.state.drops) {
      if (!dropKnown(this.sim, this.slot, d, this.allSeeing)) continue;
      const p = view.groundToScreen(d.x, d.y, 0.3), far = Math.hypot(p.x - sx, p.y - sy);
      if (far < near) { near = far; best = d.id; }
    }
    return best;
  }
  drop(id: EntityId): Drop | undefined { return this.sim.state.drops.find((d) => d.id === id); }

  get allSeeing(): boolean { return this.session.spectating.peek() || !this.sim.state.config.options.fog; }
  /** Bâtiment d'un autre, hors de vue : tel qu'on l'a vu pour la dernière fois. */
  lastKnown(id: EntityId): Building | undefined { return this.sightings.stale(this.sim, this.slot, id, this.allSeeing); }

  locate(id: EntityId): { x: number; y: number } | null {
    const sim = this.sim;
    const u = sim.unit(id);
    if (u) {
      const home = u.inside ? sim.building(u.inside) : undefined;
      if (home) { const s = sim.buildingDef(home).size / 2; return { x: home.x + s, y: home.y + s }; }
      return { x: u.x, y: u.y };
    }
    const b = sim.building(id) ?? this.lastKnown(id);
    if (b) { const s = sim.buildingDef(b).size / 2; return { x: b.x + s, y: b.y + s }; }
    const f = sim.flag(id) ?? this.drop(id);
    return f ? { x: f.x, y: f.y } : null;
  }
  center(x: number, y: number, smooth = true): void {
    this.follow.value = null;
    this.view.peek()?.camera.centerOn(x, y, smooth && !settings.reducedMotion.peek());
  }
  /** Va voir une entité et la sélectionne. */
  show(id: EntityId): void {
    const at = this.locate(id);
    if (!at) return;
    const o = this.sheetOffset();
    this.center(at.x + o.x, at.y + o.y);
    this.select(id);
  }
  /** Sur téléphone la fiche couvre la droite : on vise un peu à côté pour que l'entité tombe au milieu de ce qui reste visible. */
  private sheetOffset(): { x: number; y: number } {
    const view = this.view.peek();
    if (!view || !this.compact.peek()) return { x: 0, y: 0 };
    const w = innerWidth, h = innerHeight;
    const mid = view.screenToGround(w / 2, h / 2), free = view.screenToGround(w * 0.27, h * 0.55);
    return { x: mid.x - free.x, y: mid.y - free.y };
  }
  followUnit(id: EntityId | null): void {
    if (id !== null) this.show(id);
    this.follow.value = id;
  }
  lastAlert(): void {
    if (this.queue.last) this.center(this.queue.last.x, this.queue.last.y);
  }

  pan(dx: number, dy: number): void {
    this.follow.value = null;
    this.aimSeen = this.spot !== null;
    this.view.peek()?.camera.panPixels(dx, dy);
  }
  /** Un doigt posé arrête net l'élan de la caméra. */
  catchCamera(): void {
    const c = this.view.peek()?.camera;
    c?.centerOn(c.x, c.y, false);
  }

  /** Une image : défilement au clavier et aux bords, suivi d'un héros. */
  frame(dtMs: number, alpha: number, width: number, height: number): void {
    const view = this.view.peek();
    if (!view) return;
    const dt = Math.min(dtMs, 60) / 1000;
    let vx = 0, vy = 0;
    if (this.keys.has('left')) vx += 1;
    if (this.keys.has('right')) vx -= 1;
    if (this.keys.has('up')) vy += 1;
    if (this.keys.has('down')) vy -= 1;
    if (!vx && !vy && this.mouse.inside && settings.edgeScroll.peek() && !this.touch.peek() && !this.menu.peek() && document.hasFocus()) {
      const { x, y } = this.mouse;
      if (x <= EDGE) vx += 1; else if (x >= width - EDGE) vx -= 1;
      if (y <= EDGE) vy += 1; else if (y >= height - EDGE) vy -= 1;
    }
    if (vx || vy) {
      const k = (PAN_SPEED * dt) / (vx && vy ? Math.SQRT2 : 1);
      this.pan(vx * k, vy * k);
      if (this.tool.peek().k !== 'select' && !this.touch.peek() && !this.steering.peek()) this.aimScreen(this.mouse.x, this.mouse.y, false);
    }
    const id = this.follow.peek();
    if (id !== null) {
      const u = this.sim.unit(id);
      const at = this.locate(id);
      if (!u || !at) this.follow.value = null;
      else {
        const o = this.selection.peek() === null ? { x: 0, y: 0 } : this.sheetOffset();
        if (u.inside) view.camera.centerOn(at.x + o.x, at.y + o.y, true);
        else view.camera.centerOn(u.px + (u.x - u.px) * alpha + o.x, u.py + (u.y - u.py) * alpha + o.y, false);
      }
    }
    this.holdAim();
  }

  /** Relevé périodique : retire les sélections mortes ou disparues dans le brouillard, les messages expirés. */
  tick(now: number): void {
    this.sightings.update(this.sim, this.slot, this.allSeeing);
    const id = this.selection.peek();
    if (id !== null && !this.stillSelectable(id)) this.select(null);
    this.refreshAim();
    if (this.toasts.peek().some((x) => x.until <= now)) this.toasts.value = this.toasts.peek().filter((x) => x.until > now);
    if (this.queue.update(now)) {
      this.alerts.value = this.queue.shown;
      // La voix dit la réplique affichée, pas une autre tirée de son côté.
      for (const a of this.queue.shown) if (!a.spoken) { a.spoken = true; if (a.kind !== 'buildingLost') this.audio?.voice(this.sim.player(this.slot).race, a.kind, a.variant); }
    }
    this.story.tick(now, this.menu.peek() || this.session.paused.peek());
    if (this.chat?.tick(now).length) this.play('bubble');
    while (this.pings[0] && now - this.pings[0].at > 6000) this.pings.shift();
  }
  private stillSelectable(id: EntityId): boolean {
    const sim = this.sim;
    if (sim.building(id) || sim.flag(id) || this.lastKnown(id)) return true;
    const d = this.drop(id);
    if (d) return dropKnown(sim, this.slot, d, this.allSeeing);
    const u = sim.unit(id);
    if (!u) return false;
    return u.owner === this.slot || this.session.spectating.peek() || sim.isAlly(u.owner, this.slot) || sim.isVisible(this.team, u.x, u.y);
  }

  /** Le chantier que l'on vient de poser : sélectionné sur grand écran, pour voir où il en est. */
  placed(id: EntityId): void {
    if (!this.compact.peek() && this.tool.peek().k === 'select' && this.selection.peek() === null && this.drawer.peek() === null) this.select(id);
  }

  setFlagGold(gold: number): void {
    const v = clampFlag(gold);
    this.flagGold.value = v;
    writeStore('royality.flagGold', v);
    const tool = this.tool.peek();
    if (tool.k === 'flag') { this.tool.value = { ...tool, gold: v }; this.refreshAim(); }
  }
  /** Raccourci « mettre sa tête à prix » / « défendre ici ». */
  quickFlag(kind: FlagKind, target: EntityId): void {
    const at = this.locate(target);
    if (!at) return;
    // Rasé loin de nos yeux : la sim refuserait, mais le joueur ne peut pas le savoir.
    if (!this.sim.unit(target) && !this.sim.building(target)) { this.toast('hud.target.gone', 'bad'); return; }
    const r = evaluateAim(this.sim, this.slot, { k: 'flag', flag: kind, gold: this.flagGold.peek() }, at, target);
    if (!r.ok) { this.toast(rejectKey(r), 'bad'); return; }
    this.send({ t: 'flag', kind, x: at.x, y: at.y, target, gold: this.flagGold.peek() });
  }
  /** Prime qui sert un objectif disputé : attaque sur la bête ou le coffre, défense de l'autel. Hors de vue, on envoie d'abord des éclaireurs. */
  questOrder(q: Quest): Extract<Command, { t: 'flag' }> {
    const kind = questFlag(q), at = questSpot(this.sim, this.slot, q), gold = this.flagGold.peek();
    const best: Extract<Command, { t: 'flag' }> = { t: 'flag', kind, x: at.x, y: at.y, target: kind === 'attack' ? q.target : 0, gold };
    const v = this.sim.canFlag(this.slot, best);
    if (v.ok || v.reason !== 'fog') return best;
    const scout: typeof best = { ...best, kind: 'explore', target: 0 };
    if (this.sim.canFlag(this.slot, scout).ok) return scout;
    const watch: typeof best = { ...best, kind: 'defend', target: 0 };
    return this.sim.canFlag(this.slot, watch).ok ? watch : best;
  }
  flagQuest(q: Quest): void {
    const order = this.questOrder(q), v = this.sim.canFlag(this.slot, order);
    if (!v.ok) { this.toast(rejectKey({ reason: v.reason, detail: v.detail ?? '' }), 'bad'); return; }
    this.send(order);
  }

  // ───────────── Objets légendaires ─────────────
  /** Ouvre le trésor sur un objet, prêt à être confié. */
  openRelic(item: ItemId | null, hero: EntityId | null = null): void {
    this.treasury.look(item, hero);
    if (this.drawer.peek() !== 'relics') this.openDrawer('relics');
  }
  give(item: ItemId, hero: EntityId): boolean {
    const v = this.sim.canGive(this.slot, item, hero);
    if (!v.ok) { this.toast(`hud.reject.${v.reason}`, 'bad'); return false; }
    this.send({ t: 'giveItem', item, hero });
    this.play('levelup');
    this.treasury.sent = item;
    this.treasury.look(null);
    return true;
  }

  spellByIndex(i: number): void {
    const id = SPELLS_BY_RACE[this.sim.player(this.slot).race][i];
    if (!id) return;
    const cur = this.tool.peek();
    this.setTool(cur.k === 'spell' && cur.spell === id ? { k: 'select' } : { k: 'spell', spell: id });
  }
  sizeOf(type: string): number { return BUILDINGS[type]?.size ?? 1; }
}

export const clampFlag = (g: number): number =>
  Math.max(RULES.flagMin, Math.min(RULES.flagMax, Math.round(g / RULES.flagStep) * RULES.flagStep));
function readFlagGold(): number {
  const v = readStore('royality.flagGold');
  return typeof v === 'number' && Number.isFinite(v) ? clampFlag(v) : 100;
}

export const HudContext = createContext<HudState | null>(null);
export function useHud(): HudState {
  const h = useContext(HudContext);
  if (!h) throw new Error('HudContext absent');
  return h;
}

/** Égalité de structure pour des fiches d'affichage (JSON simple) : évite un re-rendu quand rien n'a bougé. */
export function same(a: unknown, b: unknown): boolean {
  if (Object.is(a, b)) return true;
  if (typeof a !== 'object' || typeof b !== 'object' || a === null || b === null) return false;
  if (Array.isArray(a) !== Array.isArray(b)) return false;
  const ka = Object.keys(a), kb = Object.keys(b);
  if (ka.length !== kb.length) return false;
  return ka.every((k) => same((a as Record<string, unknown>)[k], (b as Record<string, unknown>)[k]));
}

/**
 * Lit la simulation à la cadence de `uiTick` (5/s) et ne redessine le composant que si le résultat change.
 * `read` doit rendre une fiche neuve (jamais un objet de l'état, qui est modifié sur place).
 */
export function useSim<T>(read: (sim: ISim, hud: HudState) => T, deps: readonly unknown[] = []): T {
  const hud = useHud();
  const view = useMemo(() => {
    let prev: T | undefined;
    return computed(() => {
      void hud.session.uiTick.value;
      const next = read(hud.session.sim, hud);
      if (prev !== undefined && same(prev, next)) return prev;
      prev = next;
      return next;
    });
  }, [hud, ...deps]);
  return view.value;
}
