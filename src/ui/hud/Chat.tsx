/** Discussion en partie réseau : bouton avec pastille, feuille de messages, aperçu des messages reçus. */
import type { JSX } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { t } from '../../i18n/index.ts';
import type { ChatLine } from '../../net/api.ts';
import { PLAYER_COLORS } from '../../sim/content/index.ts';
import { Button, Glyph } from '../kit/index.ts';
import { PHRASES, lineText, type ChatBox } from './chat.ts';
import { useHud, useSim } from './state.ts';
import './chat.css';

export function ChatTag({ box, label }: { box: ChatBox; label?: boolean }): JSX.Element {
  const hud = useHud();
  const n = box.unread.value, open = box.open.value;
  const name = n ? t('hud.chat.unread', { n }) : t('hud.chat.title');
  return (
    <button type="button" class={label ? 'k-btn h-chattag' : 'h-tag h-tag--menu h-chattag'} aria-label={name} title={label ? undefined : name} aria-expanded={open} data-testid="chat" onClick={() => hud.toggleChat()}>
      <Glyph name="chat" />{label && <span class="k-btn__label">{t('hud.chat.title')}</span>}
      {n > 0 && <span class="h-chattag__n num" aria-hidden="true">{n > 9 ? '9+' : n}</span>}
    </button>
  );
}

function Line({ m }: { m: ChatLine }): JSX.Element {
  return (
    <><i class="h-dot" style={{ background: PLAYER_COLORS[m.color ?? -1]?.hex ?? 'var(--ink-3)' }} /><b>{m.from}</b>
      {m.team && <small class="h-chat__team">{t('hud.chat.teamMark')}</small>} <span>{lineText(m)}</span></>
  );
}

/** Aperçu : les derniers messages reçus, le temps de les lire. Les toucher ouvre la discussion. */
export function ChatPeeks({ box }: { box: ChatBox }): JSX.Element | null {
  const hud = useHud();
  const list = box.peeks.value;
  return (
    <div class="h-peeks" role="log" aria-live="polite" aria-label={t('hud.chat.title')}>
      {!box.open.value && list.map((m) => <button key={m.id} type="button" class="h-peek tag" data-testid="chat-peek" onClick={() => hud.toggleChat(true)}><span><Line m={m} /></span></button>)}
    </div>
  );
}

const TYPING_MAX = 190;
/**
 * Place la feuille dans la partie de l'écran que le clavier virtuel laisse visible : iOS le pose par-dessus la page,
 * Android la rétrécit. Dans les deux cas `visualViewport` dit vrai.
 */
function useKeyboard(typing: boolean): { top: number; height: number } | null {
  const [area, setArea] = useState<{ top: number; height: number } | null>(null);
  useEffect(() => {
    const v = window.visualViewport;
    if (!typing || !v) { setArea(null); return; }
    const read = (): void => {
      // Posée contre le clavier, et jamais plus haute que nécessaire quand il est flottant ou physique.
      const height = Math.min(TYPING_MAX, Math.round(v.height));
      setArea({ top: Math.max(0, Math.round(v.offsetTop + v.height - height)), height });
    };
    read();
    v.addEventListener('resize', read);
    v.addEventListener('scroll', read);
    return () => { v.removeEventListener('resize', read); v.removeEventListener('scroll', read); };
  }, [typing]);
  return area;
}

export function ChatPanel({ box }: { box: ChatBox }): JSX.Element | null {
  const hud = useHud();
  const open = box.open.value;
  const lines = box.lines.value;
  const log = useRef<HTMLOListElement>(null);
  const field = useRef<HTMLInputElement>(null);
  const [phrases, setPhrases] = useState(false);
  const { free } = box.port;
  const compact = hud.compact.value;
  /** Choisir entre équipe et tous n'a de sens que s'il y a des humains dans les deux camps. */
  const sides = useSim((sim, h) => {
    const others = sim.state.config.players.filter((p) => p.bot === null && p.slot !== h.slot);
    return { ally: others.some((p) => sim.isAlly(h.slot, p.slot)), foe: others.some((p) => !sim.isAlly(h.slot, p.slot)) };
  });
  const scoped = sides.ally && sides.foe;
  // Au doigt, le clavier virtuel couvre la moitié de l'écran : la feuille se réduit à l'essentiel tant qu'on écrit.
  const typing = hud.typing.value && compact && hud.touch.value;
  const area = useKeyboard(typing);
  useEffect(() => { log.current?.scrollTo({ top: log.current.scrollHeight }); }, [lines.length, open, typing, area?.height]);
  useEffect(() => {
    // Sur ordinateur on écrit tout de suite ; au doigt, ouvrir ne doit pas faire surgir le clavier.
    if (open && free && !hud.touch.peek()) field.current?.focus();
    return () => { hud.typing.value = false; };
  }, [open]);
  if (!open) return null;
  const close = (): void => { field.current?.blur(); box.toggle(false); };
  const send = (): void => { if (box.draft.peek().trim()) box.send(); else if (!compact) close(); };
  const scope = scoped && (
    <button type="button" class="k-btn k-btn--s h-chat__scope" aria-pressed={box.team.value} title={t('hud.chat.scope')} data-testid="chat-scope" onPointerDown={(e) => e.preventDefault()} onClick={() => { box.team.value = !box.team.peek(); }}>
      {t(box.team.value ? 'hud.chat.toTeam' : 'hud.chat.toAll')}</button>
  );
  const list = (
    <div class="h-chat__phrases scroll" role="group" aria-label={t('hud.chat.phrases')}>
      {PHRASES.map((n) => <button key={n} type="button" class="h-chat__phrase" data-testid={`phrase-${n}`} onClick={() => { box.phrase(n); setPhrases(false); }}>{t(`chat.phrase.${n}`)}</button>)}
    </div>
  );
  return (
    <section class={`h-chat sheet${typing ? ' h-chat--typing' : ''}`} aria-label={t('hud.chat.title')} data-testid="chat-panel"
      style={area ? { top: `${area.top}px`, height: `${area.height}px` } : undefined}
      onKeyDown={(e) => { if (e.key === 'Escape') { e.stopPropagation(); close(); } }}>
      <header class="h-chat__head"><h2>{t('hud.chat.title')}</h2>{!free && scope}
        <Button tone="bare" iconOnly icon="close" label={t('hud.close')} onClick={close} /></header>
      <ol class="h-chat__log scroll" ref={log} tabIndex={0} aria-label={t('hud.chat.title')}>
        {lines.length === 0 && <li class="h-empty">{t(free ? 'hud.chat.empty' : 'hud.chat.public')}</li>}
        {lines.map((m) => <li key={m.id} data-testid="chat-line"><Line m={m} /></li>)}
      </ol>
      {(!free || phrases) && !typing && list}
      {free && (
        <form class="h-chat__bar" onSubmit={(e) => { e.preventDefault(); send(); }}>
          {scope}
          <input ref={field} class="k-input" type="text" value={box.draft.value} maxLength={200} autoComplete="off" enterKeyHint="send" placeholder={t('hud.chat.short')} aria-label={t('hud.chat.write')} data-testid="chat-input"
            onInput={(e) => { box.draft.value = e.currentTarget.value; }} onFocus={() => { hud.typing.value = true; }} onBlur={() => { hud.typing.value = false; }} />
          {!typing && <Button iconOnly icon="dots" label={t('hud.chat.phrases')} expanded={phrases} onClick={() => setPhrases(!phrases)} />}
          {/* Toucher « Envoyer » ne doit pas replier le clavier : on enchaîne souvent plusieurs messages. */}
          <button type="submit" class="k-btn k-btn--night k-btn--icon" aria-label={t('hud.chat.send')} title={t('hud.chat.send')} aria-disabled={box.draft.value.trim() ? undefined : 'true'} onPointerDown={(e) => e.preventDefault()} data-testid="chat-send"><Glyph name="send" /></button>
        </form>
      )}
    </section>
  );
}
