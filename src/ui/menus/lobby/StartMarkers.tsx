/** Aperçu interactif : un fanion par position de départ. */
import { createPortal } from 'preact/compat';
import type { JSX } from 'preact';
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { mapCapacity } from '../../../game/lobby.ts';
import type { LobbySlot } from '../../../net/protocol.ts';
import { PLAYER_COLORS } from '../../../sim/content/colors.ts';
import type { BotLevel } from '../../../sim/types.ts';
import { t } from '../../../i18n/index.ts';
import { placeNear } from '../../kit/index.ts';
import type { LobbyControl } from './controller.ts';
import { MapPreview } from './MapPreview.tsx';

const seated = (s: LobbySlot): boolean => s.kind === 'human' || s.kind === 'bot';
/** Encre lisible sur la couleur d'un royaume. */
export const inkOn = (hex: string): string => {
  const n = parseInt(hex.slice(1), 16), lum = 0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255);
  return lum > 140 ? '#2b2118' : '#fffaf0';
};
/** Le Tyran triche : le salon l'annonce partout où il est nommé. */
export const botLabel = (level: BotLevel): string => t(level === 4 ? 'lobby.tyrant' : 'lobby.bot', { level: t(`bot.level.${level}.name`) });
export function slotLabel(s: LobbySlot): string {
  return s.kind === 'bot' ? botLabel(s.bot?.level ?? 2) : s.name || t('options.namePlaceholder');
}

/** Fanion découpé : hampe, étoffe à la couleur du royaume, bord de papier. Libre, il reste en carton. */
function Pennant({ color, label }: { color: string | null; label: string }): JSX.Element {
  const cloth = 'M12 5l28 2.5-6.5 8.5 6.5 8.5-28 1.5z', pole = 'M10 4h4v41h-4z';
  return (
    <svg viewBox="0 0 44 48" width="44" height="48" aria-hidden="true" stroke-linejoin="round">
      <g fill="#23170a" fill-opacity=".3" transform="translate(2 3)"><path d={pole} /><path d={cloth} /></g>
      <g fill="#fbf5e8" stroke="#fbf5e8" stroke-width="4.5"><path d={pole} /><path d={cloth} /></g>
      <path d={pole} fill="#6d4a33" /><path d={cloth} fill={color ?? '#e8d6ae'} />
      <text x="22" y="21" text-anchor="middle" font-size="14" font-weight="800" fill={color ? inkOn(color) : '#5c4a35'}>{label}</text>
    </svg>
  );
}

export function StartMarkers({ ctl, highlight }: { ctl: LobbyControl; highlight: number }): JSX.Element | null {
  const l = ctl.lobby.value;
  const host = ctl.isHost.value, me = ctl.mine.value;
  const [menu, setMenu] = useState<{ start: number; from: HTMLElement } | null>(null);
  const [pos, setPos] = useState<{ left: number; top: number } | null>(null);
  const pop = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    if (!menu || !pop.current) return;
    const r = pop.current.getBoundingClientRect();
    setPos(placeNear(menu.from.getBoundingClientRect(), r.width, r.height, innerWidth, innerHeight, 'center'));
  }, [menu]);
  useEffect(() => {
    if (!menu) return;
    pop.current?.querySelector('button')?.focus();
    const out = (e: Event): void => { if (e.target instanceof Node && !pop.current?.contains(e.target)) setMenu(null); };
    const esc = (e: KeyboardEvent): void => { if (e.key === 'Escape') { e.stopPropagation(); menu.from.focus(); setMenu(null); } };
    addEventListener('pointerdown', out, true);
    addEventListener('keydown', esc, true);
    return () => { removeEventListener('pointerdown', out, true); removeEventListener('keydown', esc, true); };
  }, [menu]);
  if (!l) return null;
  const cap = mapCapacity(l.map);
  const slots = l.slots.slice(0, cap);
  const at = (start: number): number => slots.findIndex((s) => seated(s) && s.start === start);

  const tap = (start: number, from: HTMLElement): void => {
    const who = at(start);
    if (who < 0) { if (me >= 0) ctl.patch(me, { start }); return; }
    if (host) { setPos(null); setMenu({ start, from }); }
    else if (who === me) ctl.patch(me, { start: -1 });
  };
  const assign = (i: number, start: number): void => {
    const now = at(start);
    // La place doit se libérer avant d'être donnée : les règles refusent un départ déjà pris.
    if (now >= 0 && now !== i) ctl.patch(now, { start: -1 });
    if (i >= 0) ctl.patch(i, { start });
    setMenu(null);
  };
  const holder = menu ? at(menu.start) : -1;
  return (<>
    <MapPreview map={l.map} class="mappv--live" marker={(start, x, y) => {
      const i = at(start), s = i >= 0 ? slots[i]! : null;
      const can = host || i < 0 || i === me;
      return (
        <div key={start} class="mark-wrap" style={{ left: `${x}px`, top: `${y}px` }}>
          <button type="button" class={`mark${highlight === start ? ' mark--on' : ''}${s ? '' : ' mark--free'}`} disabled={!can}
            aria-label={s ? t('lobby.startUsedAria', { n: start + 1, name: slotLabel(s) }) : t('lobby.startFreeAria', { n: start + 1 })}
            aria-haspopup={host && s ? 'dialog' : undefined} onClick={(e) => tap(start, e.currentTarget)}>
            <Pennant color={s ? PLAYER_COLORS[s.color]?.hex ?? null : null} label={String(start + 1)} />
          </button>
          {s && <span class="mark__name" aria-hidden="true">{s.kind === 'bot' ? t(`bot.level.${s.bot?.level ?? 2}.name`) : slotLabel(s)}</span>}
        </div>
      );
    }} />
    {menu && createPortal(
      <div class="k-pop sheet scroll mark-menu" role="dialog" aria-label={t('lobby.startMenu')} ref={pop} style={pos ? { left: `${pos.left}px`, top: `${pos.top}px` } : { opacity: 0, left: 0, top: 0 }}>
        <p class="k-pop__group">{t('lobby.startMenu')}</p>
        {slots.map((o, k) => (seated(o) && (o.kind === 'bot' || k === me) ? (
          <button key={k} type="button" class="k-pop__item" aria-pressed={k === holder} onClick={() => assign(k, menu.start)}>
            <span class="dot" style={{ background: PLAYER_COLORS[o.color]?.hex }} /><span>{k === me ? t('lobby.startMe') : slotLabel(o)}</span>
          </button>
        ) : null))}
        <button type="button" class="k-pop__item" onClick={() => assign(-1, menu.start)}><span>{t('lobby.startFree')}</span></button>
      </div>, document.body)}
  </>);
}
