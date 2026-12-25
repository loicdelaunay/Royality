/** Comment jouer : une suite de petits tableaux de papier. */
import type { ComponentChildren, JSX } from 'preact';
import { useState } from 'preact/hooks';
import { t } from '../../i18n/index.ts';
import { PLAYER_COLORS } from '../../sim/content/colors.ts';
import { Button, Icon, Panel, SpriteImg } from '../kit/index.ts';
import { go } from './route.ts';
import { Screen } from './Screen.tsx';

const BLUE = PLAYER_COLORS[1]!.hex, RED = PLAYER_COLORS[0]!.hex;

/** Une découpe plantée sur la scène : x = centre, y = pied, h = hauteur, le tout en % du cadre. */
function P({ id, x, y, h, team = BLUE, flip, children }: { id: string; x: number; y: number; h: number; team?: string; flip?: boolean; children?: ComponentChildren }): JSX.Element {
  return <span class={`pop${flip ? ' pop--flip' : ''}`} style={{ left: `${x}%`, bottom: `${y}%`, height: `${h}%` }}><SpriteImg id={id} team={team} />{children}</span>;
}
const Bubble = ({ x, y, k, left }: { x: number; y: number; k: string; left?: boolean }): JSX.Element => <span class={`bubble${left ? ' bubble--left' : ''}`} style={{ left: `${x}%`, bottom: `${y}%` }}>{t(k)}</span>;
const Tag = ({ x, y, children }: { x: number; y: number; children: ComponentChildren }): JSX.Element => <span class="stagetag" style={{ left: `${x}%`, bottom: `${y}%` }}>{children}</span>;

const Edict = ({ id, x, y, big }: { id: string; x: number; y: number; big?: boolean }): JSX.Element => <span class={`pop pop--edict${big ? ' pop--big' : ''}`} style={{ left: `${x}%`, bottom: `${y}%` }}><SpriteImg id={`i/edict_${id}`} /></span>;

const LOOP: readonly { id: string; k: string; x: number; y: number; h: number }[] = [
  { id: 'u/mon_goblin', k: 'help.3.monster', x: 14, y: 50, h: 34 }, { id: 'u/human_knight', k: 'help.3.hero', x: 42, y: 58, h: 36 }, { id: 'b/human_market_1', k: 'help.3.shop', x: 78, y: 52, h: 42 },
  { id: 'u/human_collector', k: 'help.3.collector', x: 66, y: 10, h: 32 }, { id: 'b/human_palace_1', k: 'help.3.palace', x: 28, y: 8, h: 42 },
];
const SCENES: readonly ((() => JSX.Element) | undefined)[] = [
  () => <>
    <P id="b/human_palace_1" x={50} y={34} h={62} />
    <P id="u/human_ranger" x={18} y={12} h={42} /><P id="u/human_mage" x={82} y={14} h={42} flip /><P id="u/human_cleric" x={50} y={6} h={38} />
    <Bubble x={3} y={62} k="help.1.a" left /><Bubble x={58} y={64} k="help.1.b" />
  </>,
  () => <>
    {(['attack', 'explore', 'defend'] as const).map((f, i) => <P key={f} id={`d/flag_${f}`} x={18 + i * 32} y={36 - (i % 2) * 6} h={46} />)}
    {(['attack', 'explore', 'defend'] as const).map((f, i) => <Tag key={f} x={18 + i * 32} y={84 - (i % 2) * 6}>{t(`help.2.${f}`)}</Tag>)}
    {[150, 100, 300].map((g, i) => <Tag key={g} x={18 + i * 32} y={24 - (i % 2) * 6}><Icon name="gold" size={1.2} /> {g}</Tag>)}
    <P id="u/dwarf_breaker" x={76} y={2} h={30} flip /><P id="u/elf_archer" x={34} y={2} h={30} /><P id="u/undead_ghoul" x={54} y={0} h={28} />
  </>,
  () => <>
    <svg class="loop" viewBox="0 0 100 60" preserveAspectRatio="none"><path d="M20 24C28 14 34 14 40 16M50 15C58 12 66 14 72 20M80 34C80 42 76 46 72 48M58 52C50 54 44 53 38 50M22 44C16 40 14 36 14 32" /></svg>
    {LOOP.map((n) => <P key={n.k} id={n.id} x={n.x} y={n.y} h={n.h} />)}
    {LOOP.map((n) => <Tag key={n.k} x={n.x} y={n.y - 6}>{t(n.k)}</Tag>)}
  </>,
  () => <>
    <P id="b/elf_palace_2" x={50} y={34} h={60} /><P id="b/elf_guild1_1" x={17} y={26} h={42} /><P id="b/elf_market_1" x={83} y={26} h={42} />
    <P id="b/elf_forge_1" x={33} y={4} h={38} /><P id="b/elf_inn_1" x={66} y={4} h={38} /><P id="b/elf_tower_1" x={5} y={4} h={40} /><P id="b/elf_tower_1" x={95} y={4} h={40} />
  </>,
  () => <>
    <P id="u/mon_troll" x={34} y={8} h={52} /><P id="u/mon_orc" x={58} y={6} h={40} /><P id="u/human_knight" x={82} y={8} h={38} flip />
    <span class="spellrow">{['human_heal', 'human_eye', 'human_bless', 'human_lightning', 'human_recall', 'human_judgement'].map((s) => <SpriteImg key={s} id={`i/spell_${s}`} />)}</span>
    <svg class="bolt" viewBox="0 0 40 60"><path d="M22 2 6 32h11L10 58 34 24H22L32 2Z" /></svg>
  </>,
  () => <>
    <P id="b/undead_palace_2" x={62} y={30} h={64} team={RED} /><P id="d/rubble" x={86} y={10} h={30} /><P id="u/dwarf_bombardier" x={16} y={16} h={36} /><P id="u/human_knight" x={32} y={6} h={40} /><P id="u/elf_blade" x={46} y={2} h={36} />
    <P id="u/undead_guard" x={76} y={4} h={34} team={RED} flip />
  </>,
  // L'arbre d'une branche : un édit, un choix, un sommet.
  () => <>
    <svg class="loop loop--tree" viewBox="0 0 100 68" preserveAspectRatio="none"><path d="M20 38 48 17M20 38 48 55M52 17 80 34M52 55 80 34" /></svg>
    <Edict id="human_war1" x={18} y={33} /><Edict id="human_war2a" x={50} y={60} /><Edict id="human_war2b" x={50} y={6} /><Edict id="human_war3" x={82} y={33} big />
    <Tag x={50} y={46}>{t('help.7.or')}</Tag><Tag x={82} y={80}>{t('help.7.top')}</Tag>
  </>,
  () => <>
    <svg class="loop loop--tree" viewBox="0 0 100 68" preserveAspectRatio="none"><path d="M24 34H76" /></svg>
    <P id="u/leg_boar" x={20} y={28} h={38} /><P id="i/item_crown_storm" x={52} y={36} h={30} /><P id="u/human_mage" x={83} y={26} h={42} flip />
    <Tag x={19} y={12}>{t('help.8.goal')}</Tag><Tag x={52} y={12}>{t('help.8.item')}</Tag><Tag x={83} y={12}>{t('help.8.hero')}</Tag>
  </>,
];

const LAST = SCENES.length; // le dernier panneau, sans image, est celui des gestes
/** Les panneaux seuls : aussi montrés en pleine partie, dans le menu Entracte. */
export function HelpPanels({ onLast }: { onLast?: (last: boolean) => void }): JSX.Element {
  const [i, set] = useState(0), last = LAST;
  const setI = (n: number): void => { set(n); onLast?.(n === last); };
  const touch = matchMedia('(pointer: coarse)').matches;
  const move = (e: KeyboardEvent): void => { if (e.key === 'ArrowRight' && i < last) setI(i + 1); if (e.key === 'ArrowLeft' && i > 0) setI(i - 1); };
  const Scene = SCENES[i];
  return (
    <div class="help" onKeyDown={move}>
      <Panel class={`help__card${Scene ? '' : ' help__card--wide'}`}>
        {Scene && <div class="help__stage" aria-hidden="true" key={i}><Scene /></div>}
        <div class="help__text" aria-live="polite">
          <h2>{t(`help.${i + 1}.title`)}</h2>
          <p>{t(`help.${i + 1}.text`)}</p>
          {!Scene && <dl class="help__keys">{['pan', 'zoom', 'pick', 'place'].map((k) => <div key={k}><dt>{t(`help.9.${k}`)}</dt><dd>{t(`help.9.${k}${touch ? 'Touch' : 'How'}`)}</dd></div>)}</dl>}
        </div>
      </Panel>
      <nav class="help__nav" aria-label={t('help.nav')}>
        <Button icon="back" iconOnly label={t('help.prev')} disabled={i === 0} onClick={() => setI(i - 1)} />
        <ol>{Array.from({ length: last + 1 }, (_, k) => (
          <li key={k}><button type="button" class="pip" aria-current={k === i ? 'step' : undefined} aria-label={`${t('help.of', { n: k + 1, max: last + 1 })}${t('menu.colon')}${t(`help.${k + 1}.title`)}`} onClick={() => setI(k)}><span /></button></li>
        ))}</ol>
        <Button icon="back" class="flipx" iconOnly tone="gold" label={t('help.next')} disabled={i === last} onClick={() => setI(i + 1)} />
      </nav>
    </div>
  );
}
export function Help(): JSX.Element {
  const [done, setDone] = useState(false);
  return (
    <Screen title={t('help.title')} onBack={() => go('title')} tools={<Button tone={done ? 'gold' : 'kraft'} icon="play" onClick={() => go('campaign')}>{t('help.play')}</Button>}>
      <HelpPanels onLast={setDone} />
    </Screen>
  );
}
