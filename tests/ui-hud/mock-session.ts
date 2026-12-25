/** Session et vue factices : la vraie boucle de l'écran de partie, sans WebGL ni simulation réelle. */
import { signal, type Signal } from '@preact/signals';
import type { GameSession, GameView, NetStatus, Pick } from '../../src/game/contracts.ts';
import type { ISim } from '../../src/sim/api.ts';
import { PLAYER_COLORS } from '../../src/sim/content/index.ts';
import type { Command, SimEvent, Slot } from '../../src/sim/types.ts';
import { MockSim } from './mock-sim.ts';

export interface MockSession extends GameSession { sim: ISim; readonly sent: Command[]; readonly net: Signal<NetStatus>; readonly spectating: Signal<boolean> }

export function mockSession(sim: MockSim = new MockSim(), localSlot: Slot = 0): MockSession {
  const subs = new Set<(e: readonly SimEvent[]) => void>();
  let pending: Command[] = [];
  let acc = 0, ui = 0;
  const s = {
    sim: sim as ISim, localSlot, sent: [] as Command[],
    spectating: signal(false), speed: signal(1), paused: signal(false), net: signal<NetStatus>('solo'), uiTick: signal(0),
    result: signal<null | { winner: number; won: boolean }>(null),
    send(cmd: Command): void { s.sent.push(cmd); pending.push(cmd); },
    onEvents(cb: (e: readonly SimEvent[]) => void): () => void { subs.add(cb); return () => { subs.delete(cb); }; },
    advance(dt: number): number {
      ui += dt;
      if (ui >= 200) { ui = 0; s.uiTick.value++; }
      if (s.paused.peek()) return 0;
      acc += Math.min(dt, 250) * s.speed.peek();
      while (acc >= 100) {
        acc -= 100;
        s.sim.step(pending.map((cmd) => ({ slot: localSlot, cmd })));
        pending = [];
        const ev = s.sim.drainEvents();
        if (ev.length) for (const cb of [...subs]) cb(ev);
        const st = s.sim.state;
        if (!st.players[localSlot]!.alive) s.spectating.value = true;
        if (st.winner !== -1 && !s.result.peek()) s.result.value = { winner: st.winner, won: st.winner === st.players[localSlot]!.team };
      }
      return acc / 100;
    },
    save(): string { return JSON.stringify({ v: 1, slot: localSlot, sim: s.sim.snapshot() }); },
    dispose(): void { subs.clear(); },
  };
  return s as MockSession;
}

const TERRAIN = ['#a9bf7c', '#c9a877', '#d8c294', '#7fa9b8', '#8f8778', '#6d8a52', '#c3b48c'];

/** Vue 2D isométrique très simple, avec la même orientation que le rendu (écran = x - y, x + y). */
export function mockView(container: HTMLElement, session: GameSession): GameView {
  const cv = document.createElement('canvas');
  cv.style.cssText = 'position:absolute;inset:0;width:100%;height:100%';
  container.append(cv);
  const g = cv.getContext('2d')!;
  let w = 1, h = 1;
  let ghost: Parameters<GameView['setGhost']>[0] = null, aim: Parameters<GameView['setAim']>[0] = null, sel: number | null = null;
  const start = session.sim.map.starts[session.localSlot] ?? { x: 10, y: 10 };
  const cam = { x: start.x, y: start.y, zoom: 0.5 };
  const scale = (): number => 14 + cam.zoom * 34;
  const toScreen = (x: number, y: number, hgt = 0): { x: number; y: number } => {
    const k = scale(), dx = x - cam.x, dy = y - cam.y;
    return { x: w / 2 + (dx - dy) * k * 0.707, y: h / 2 + (dx + dy) * k * 0.707 * 0.6 - hgt * k };
  };
  const toGround = (sx: number, sy: number): { x: number; y: number } => {
    const k = scale() * 0.707, a = (sx - w / 2) / k, b = (sy - h / 2) / (k * 0.6);
    return { x: cam.x + (a + b) / 2, y: cam.y + (b - a) / 2 };
  };
  const pick = (sx: number, sy: number, touch: boolean): Pick => {
    const p = toGround(sx, sy);
    const r = touch ? 1.2 : 0.7;
    const near = <T extends { x: number; y: number }>(list: readonly T[]): T | undefined => list.find((e) => Math.hypot(e.x - p.x, e.y - p.y) < r);
    const f = near(session.sim.state.flags);
    if (f) return { k: 'flag', id: f.id };
    const u = near(session.sim.state.units.filter((o) => !o.inside));
    if (u) return { k: 'unit', id: u.id };
    const b = session.sim.buildingAt(Math.floor(p.x), Math.floor(p.y));
    return b ? { k: 'building', id: b.id } : { k: 'ground', ...p };
  };
  const quad = (x: number, y: number, s: number, fill: string, lift = 0): void => {
    const pts = [toScreen(x, y, lift), toScreen(x + s, y, lift), toScreen(x + s, y + s, lift), toScreen(x, y + s, lift)];
    g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y))); g.closePath();
    g.fillStyle = fill; g.fill();
  };
  const view: GameView & { drawn: number } = {
    drawn: 0, fps: 60,
    frame() {
      const { sim } = session;
      view.drawn++;
      g.fillStyle = '#cdbb95'; g.fillRect(0, 0, w, h);
      const vis = sim.visibility(0);
      const c = [toGround(0, 0), toGround(w, 0), toGround(w, h), toGround(0, h)];
      const x0 = Math.max(0, Math.floor(Math.min(...c.map((p) => p.x)))), x1 = Math.min(sim.map.w, Math.ceil(Math.max(...c.map((p) => p.x))));
      const y0 = Math.max(0, Math.floor(Math.min(...c.map((p) => p.y)))), y1 = Math.min(sim.map.h, Math.ceil(Math.max(...c.map((p) => p.y))));
      for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
        const v = vis[y * sim.map.w + x]!;
        if (v) quad(x, y, 1.03, TERRAIN[sim.map.terrain[y * sim.map.w + x]!]!);
      }
      for (const b of sim.state.buildings) {
        const s = sim.buildingDef(b).size;
        const col = b.owner < 0 ? '#5a4a38' : PLAYER_COLORS[sim.player(b.owner).color]!.hex;
        quad(b.x, b.y, s, '#2b2118'); quad(b.x + 0.15, b.y + 0.15, s - 0.3, b.id === sel ? '#fffaf0' : col, 0.2 + b.progress);
      }
      for (const u of sim.state.units) { const p = toScreen(u.x, u.y, 0.3); g.beginPath(); g.arc(p.x, p.y, 7, 0, 7); g.fillStyle = u.owner < 0 ? '#5a4a38' : PLAYER_COLORS[sim.player(u.owner).color]!.hex; g.fill(); g.strokeStyle = u.id === sel ? '#fff' : '#2b2118'; g.lineWidth = 2; g.stroke(); }
      for (const f of sim.state.flags) { const p = toScreen(f.x, f.y); g.fillStyle = '#b3372b'; g.fillRect(p.x, p.y - 34, 18, 12); g.fillRect(p.x, p.y - 34, 2, 34); }
      if (ghost) quad(ghost.x, ghost.y, 3, ghost.ok ? 'rgba(111,143,78,.7)' : 'rgba(179,55,43,.7)', 0.4);
      if (aim) { const p = toScreen(aim.x, aim.y); g.beginPath(); g.ellipse(p.x, p.y, aim.radius * scale() * 0.8, aim.radius * scale() * 0.5, 0, 0, 7); g.strokeStyle = aim.ok ? '#f6efdf' : '#b3372b'; g.lineWidth = 4; g.stroke(); }
    },
    resize() { const r = container.getBoundingClientRect(); w = r.width; h = r.height; cv.width = w; cv.height = h; },
    screenToGround: toGround, groundToScreen: toScreen, pick,
    camera: {
      get x() { return cam.x; }, get y() { return cam.y; }, get zoom() { return cam.zoom; },
      panPixels(dx: number, dy: number) { const a = toGround(0, 0), b = toGround(dx, dy); cam.x -= b.x - a.x; cam.y -= b.y - a.y; },
      zoomAt(f: number, sx: number, sy: number) { const a = toGround(sx, sy); cam.zoom = Math.min(1, Math.max(0, cam.zoom + Math.log(f) * 0.6)); const b = toGround(sx, sy); cam.x += a.x - b.x; cam.y += a.y - b.y; },
      centerOn(x: number, y: number) { cam.x = x; cam.y = y; },
      footprint() { return [toGround(0, 0), toGround(w, 0), toGround(w, h), toGround(0, h)].map((p): [number, number] => [p.x, p.y]); },
    },
    setGhost(v) { ghost = v; }, setAim(v) { aim = v; }, setSelection(id) { sel = id; }, setHover() { /* sans effet ici */ }, setQuality() { /* sans effet ici */ }, setResolution() { /* sans effet ici */ }, pixels: { w: 1280, h: 720 },
    dispose() { cv.remove(); },
  };
  view.resize();
  return view;
}
