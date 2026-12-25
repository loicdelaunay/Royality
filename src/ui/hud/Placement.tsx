/** Barre de visée : ce que l'on place, pourquoi c'est refusé, et au doigt les boutons Valider / Annuler. */
import type { JSX } from 'preact';
import { t } from '../../i18n/index.ts';
import type { Tool } from '../../game/contracts.ts';
import { BUILDINGS, SPELLS } from '../../sim/content/index.ts';
import { Button, Glyph, Icon, SpriteImg } from '../kit/index.ts';
import { rejectKey } from './aim.ts';
import { Cost } from './bits.tsx';
import { GoldStepper } from './Bounty.tsx';
import { buildingName, entityLabel, spellName, teamHex } from './names.ts';
import { useHud, useSim } from './state.ts';

const CONFIRM: Record<Exclude<Tool['k'], 'select'>, string> = { build: 'hud.aim.build', spell: 'hud.aim.spell', flag: 'hud.aim.flag', ping: 'hud.aim.ping' };

export function PlacementBar(): JSX.Element | null {
  const hud = useHud();
  const tool = hud.tool.value;
  const aim = hud.aim.value;
  const touch = hud.touch.value;
  const hex = useSim((sim, h) => teamHex(sim, h.slot));
  const target = useSim((sim) => (aim.target ? entityLabel(sim, aim.target) : ''), [aim.target]);
  if (tool.k === 'select') return null;
  const name = tool.k === 'build' ? buildingName(tool.type) : tool.k === 'spell' ? spellName(tool.spell) : tool.k === 'flag' ? t(`hud.flags.${tool.flag}`) : t('hud.aim.ping');
  const cost = tool.k === 'build' ? BUILDINGS[tool.type]?.cost ?? 0 : tool.k === 'spell' ? SPELLS[tool.spell]?.cost ?? 0 : null;
  const hint = (): string => {
    if (aim.placed && !aim.ok) return t(tool.k === 'flag' && tool.flag === 'attack' && aim.reason === 'target' ? 'hud.aim.enemy' : rejectKey(aim));
    if (target) return t('hud.aim.target', { name: target });
    if (touch) return t('hud.aim.drag');
    return t(tool.k === 'build' && BUILDINGS[tool.type]?.role === 'post' ? 'hud.aim.post' : tool.k === 'spell' ? 'hud.aim.clickSpell' : 'hud.aim.click');
  };
  return (
    <div class={`h-aim sheet${aim.placed && !aim.ok ? ' h-aim--bad' : ''}`} role="group" aria-label={name} data-testid="aim">
      <Button iconOnly icon="close" label={t('hud.aim.cancel')} onClick={() => hud.setTool({ k: 'select' })} class="h-aim__no" />
      <span class="h-aim__pic">{tool.k === 'build' ? <SpriteImg id={`b/${tool.type}_1`} team={hex} /> : tool.k === 'spell' ? <SpriteImg id={`i/spell_${tool.spell}`} /> : tool.k === 'flag' ? <Icon name={tool.flag} size={2.4} /> : <Glyph name="signal" />}</span>
      <span class="h-aim__text"><strong>{name}{cost !== null && <Cost gold={cost} lack={aim.reason === 'gold'} />}</strong><small role="status">{hint()}</small></span>
      {tool.k === 'flag' && <GoldStepper />}
      {touch && <button type="button" class="k-btn k-btn--gold h-aim__ok" aria-disabled={aim.ok ? undefined : 'true'} onClick={() => hud.confirm()} data-testid="aim-ok"><Glyph name="check" /><span>{t(CONFIRM[tool.k])}</span></button>}
    </div>
  );
}

export function Toasts(): JSX.Element {
  const hud = useHud();
  return (
    <div class="h-toasts" role="status" aria-live="assertive">
      {hud.toasts.value.map((x) => <div key={x.id} class={`h-toast tag tag-${x.tone === 'bad' ? 'seal' : x.tone === 'good' ? 'moss' : 'night'}`} data-key={x.key}>{t(x.key, x.vars)}</div>)}
    </div>
  );
}
