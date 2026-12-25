import type { JSX } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { t } from '../../i18n/index.ts';
import { readStore, writeStore } from '../store.ts';
import { Button } from '../kit/index.ts';
import { objectiveSpot, questSpot } from './goals.ts';
import { MinimapPainter, type Mark } from './minimap.ts';
import { dropKnown } from './relics.ts';
import { useHud, useSim, type HudState } from './state.ts';

const KEY = 'royality.minimap';

function marksOf(hud: HudState): Mark[] {
  const { sim, slot } = hud, out: Mark[] = [];
  for (const o of sim.state.scenario?.objectives ?? []) { const at = o.status === 'active' ? objectiveSpot(sim, o) : null; if (at) out.push({ ...at, k: o.main ? 'goal' : 'bonus' }); }
  for (const q of sim.state.quests) out.push({ ...questSpot(sim, slot, q), k: 'quest' });
  for (const d of sim.state.drops) if (dropKnown(sim, slot, d, hud.allSeeing)) out.push({ x: d.x, y: d.y, k: 'drop' });
  return out;
}

export function Minimap(): JSX.Element {
  const hud = useHud();
  const canvas = useRef<HTMLCanvasElement>(null);
  const [open, setOpen] = useState(() => readStore(KEY) !== false);
  const allies = useSim((sim, h) => sim.state.players.some((p) => p.slot !== h.slot && p.alive && sim.isAlly(h.slot, p.slot)));
  const toggle = (): void => { setOpen(!open); writeStore(KEY, !open); };

  useEffect(() => {
    const cv = canvas.current;
    if (!cv) return;
    const painter = new MinimapPainter(cv);
    let raf = 0, last = 0, key = '';
    const size = (): void => { const r = cv.getBoundingClientRect(); painter.resize(r.width, r.height, devicePixelRatio); key = ''; };
    size();
    const watch = new ResizeObserver(size);
    watch.observe(cv);
    // Le cadre suit la caméra à ~20 i/s ; le reste ne change qu'au rythme de uiTick.
    const loop = (now: number): void => {
      raf = requestAnimationFrame(loop);
      if (now - last < 50) return;
      const view = hud.view.peek();
      const foot = view?.camera.footprint() ?? null;
      const next = `${hud.session.uiTick.peek()}|${foot ? foot.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(';') : ''}|${hud.pings.length ? now : ''}|${hud.selection.peek()}`;
      if (next === key) return;
      key = next; last = now;
      const sim = hud.sim;
      painter.paint({
        sim, team: hud.team, reveal: hud.session.spectating.peek() || !sim.state.config.options.fog, now, footprint: foot, selection: hud.selection.peek(), pings: hud.pings, marks: marksOf(hud),
      });
    };
    raf = requestAnimationFrame(loop);
    const go = (e: PointerEvent): void => {
      const r = cv.getBoundingClientRect();
      const g = painter.toGround(e.clientX - r.left, e.clientY - r.top);
      if (hud.tool.peek().k === 'ping' && e.type === 'pointerdown') { hud.moveAim(g, { k: 'ground', ...g }); hud.confirm(); return; }
      hud.jump(g);
    };
    const down = (e: PointerEvent): void => {
      if (e.button !== 0) return;
      e.preventDefault();
      cv.setPointerCapture(e.pointerId);
      go(e);
    };
    const move = (e: PointerEvent): void => { if (cv.hasPointerCapture(e.pointerId)) go(e); };
    cv.addEventListener('pointerdown', down);
    cv.addEventListener('pointermove', move);
    return () => { cancelAnimationFrame(raf); watch.disconnect(); cv.removeEventListener('pointerdown', down); cv.removeEventListener('pointermove', move); };
  }, [hud, open]);

  return (
    <div class={`h-map${open ? '' : ' h-map--folded'}`}>
      {open && <canvas ref={canvas} class="h-map__canvas" aria-label={t('hud.map.label')} role="img" data-testid="minimap" />}
      <div class="h-map__tools">
        {open && allies && !hud.session.spectating.value && (
          <Button size="s" iconOnly icon="signal" label={t('hud.map.ping')} pressed={hud.tool.value.k === 'ping'}
            onClick={() => hud.setTool(hud.tool.peek().k === 'ping' ? { k: 'select' } : { k: 'ping' })} />
        )}
        <Button size="s" iconOnly icon={open ? 'shrink' : 'map'} label={t(open ? 'hud.map.hide' : 'hud.map.show')} expanded={open} onClick={toggle} />
      </div>
    </div>
  );
}
