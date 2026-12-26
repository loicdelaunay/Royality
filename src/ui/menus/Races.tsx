/** Galerie des races : héros, bâtiments, sorts et particularités, lus dans les données du jeu. */
import type { JSX } from 'preact';
import { useState } from 'preact/hooks';
import { t } from '../../i18n/index.ts';
import { ABILITIES, BUILD_MENU, BUILDINGS, HEROES_BY_RACE, ITEM_IDS, MASTERIES, MASTERY_LEVEL, SPELLS, SPELLS_BY_RACE, TITANS, UNITS } from '../../sim/content/index.ts';
import { RACES, TICKS_PER_SECOND, type RaceId } from '../../sim/types.ts';
import { Button, Icon, Panel, SpriteImg, TabPanel, Tabs } from '../kit/index.ts';
import { readStore, writeStore } from '../store.ts';
import { EdictGallery } from './EdictGallery.tsx';
import { RelicCard } from './gear.tsx';
import { go } from './route.ts';
import { Screen } from './Screen.tsx';

const SECTIONS = ['heroes', 'buildings', 'spells', 'edicts'] as const;
type Section = (typeof SECTIONS)[number];
const TRAITS = ['courage', 'loyalty', 'greed', 'curiosity'] as const;
export const RACE_HEX: Record<RaceId, string> = { human: '#2f6fd1', elf: '#3f9b46', dwarf: '#e5762a', undead: '#23a7a0' };

const Cost = ({ n }: { n: number }): JSX.Element => <span class="cost"><Icon name="gold" size={1.15} />{n > 0 ? t('races.cost', { n }) : t('races.free')}</span>;

function HeroCard({ id }: { id: string }): JSX.Element {
  const u = UNITS[id]!, a = u.attack;
  return (
    <li class="gcard">
      <SpriteImg id={`p/${id}`} class="gcard__face" />
      <div class="gcard__main">
        <h3>{t(`unit.${id}.name`)}</h3><Cost n={u.cost ?? 0} />
        <p>{t(`unit.${id}.desc`)}</p>
        <p class="gcard__facts">
          <span>{t('races.hp')} <b>{u.hp}</b></span>
          {a && <span>{t('races.damage')} <b>{a.min}–{a.max}</b></span>}
          {a && <span>{a.range > 2 ? <>{t('races.range')} <b>{a.range}</b></> : <b>{t('races.melee')}</b>}</span>}
        </p>
        <dl class="temper" aria-label={t('races.temper')}>
          {TRAITS.map((k) => { const v = u.traits?.[k] ?? 0; return <div key={k}><dt>{t(`races.${k}`)}</dt><dd aria-label={`${v} / 100`}><i style={{ width: `${v}%` }} /></dd></div>; })}
        </dl>
        <ul class="gcard__skills">{u.abilities.map((k) => <li key={k}><b>{t(`ability.${k}.name`)}</b>{ABILITIES[k]!.minLevel > 1 && <small> ({t('races.level', { n: ABILITIES[k]!.minLevel })})</small>}{t('menu.colon')}{t(`ability.${k}.desc`)}</li>)}
          {MASTERIES[id] && <li><b>{t('races.mastery', { n: MASTERY_LEVEL })}</b><ul>{MASTERIES[id].map((k) => <li key={k}><b>{t(`ability.${k}.name`)}</b>{t('menu.colon')}{t(`ability.${k}.desc`)}</li>)}</ul></li>}</ul>
      </div>
    </li>
  );
}
function BuildingCard({ id }: { id: string }): JSX.Element {
  const b = BUILDINGS[id]!;
  return (
    <li class="gcard">
      <SpriteImg id={`b/${id}_1`} team={RACE_HEX[b.race ?? 'human']} class="gcard__face gcard__face--cut" />
      <div class="gcard__main">
        <h3>{t(`building.${id}.name`)}</h3><Cost n={b.cost} />
        <p>{t(`building.${id}.desc`)}</p>
        <p class="gcard__facts">{b.palace > 0 && <span>{t('races.palaceNeed', { n: b.palace })}</span>}<span>{t('races.hp')} <b>{b.hp[0]}</b></span></p>
      </div>
    </li>
  );
}
function SpellCard({ id }: { id: string }): JSX.Element {
  const s = SPELLS[id]!;
  return (
    <li class="gcard">
      <SpriteImg id={`i/spell_${id}`} class="gcard__face" />
      <div class="gcard__main">
        <h3>{t(`spell.${id}.name`)}</h3><Cost n={s.cost} />
        <p>{t(`spell.${id}.desc`)}</p>
        <p class="gcard__facts"><span>{s.sanctum === 0 ? t('races.sanctum0') : t('races.sanctum', { name: t(`building.${s.race}_sanctum.name`), n: s.sanctum })}</span><span>{t('races.cooldown', { n: s.cooldown / TICKS_PER_SECOND })}</span></p>
      </div>
    </li>
  );
}

/** Ouvre le salon solo avec cette race déjà choisie. */
function playAs(race: RaceId): void {
  const l = readStore('royality.lobby.v1') as { slots?: { kind?: string; race?: string }[] } | null;
  const mine = Array.isArray(l?.slots) ? l.slots.find((s) => s?.kind === 'human') : undefined;
  if (l && mine) { mine.race = race; writeStore('royality.lobby.v1', l); }
  go('solo', mine ? '' : race);
}

const WAYS = [['b/quest_altar_1', 'altar'], ['u/leg_owl', 'beast'], ['b/quest_chest_1', 'chest'], ['ui/emblem_human', 'royal'], ['i/skull', 'campaign']] as const;
/** Page des objets légendaires : comment on les gagne, et ce que fait chacun. */
function Legends(): JSX.Element {
  return (
    <>
      <Panel tight tone="kraft" class="gallery__realm gallery__realm--items scroll">
        <h2>{t('races.items')}</h2>
        <p>{t('races.itemsText')}</p>
        <h3>{t('races.itemsWays')}</h3>
        <ul class="ways">{WAYS.map(([img, k]) => <li key={k}><SpriteImg id={img} team={RACE_HEX.human} /><span>{t(`races.way.${k}`)}</span></li>)}</ul>
      </Panel>
      <Panel tight class="scroll gallery__cards"><ul>{ITEM_IDS.map((id) => <RelicCard key={id} id={id} />)}</ul></Panel>
    </>
  );
}

/** Quatre races, puis les objets, qui n'appartiennent à aucune. */
type Leaf = RaceId | 'items';
const LEAVES: readonly Leaf[] = [...RACES, 'items'];
export function Races({ race: arg }: { race: string }): JSX.Element {
  const leaf: Leaf = LEAVES.find((r) => r === arg) ?? 'human';
  return (
    <Screen title={t('races.title')} onBack={() => go('title')} class="screen--races"
      middle={<Tabs<Leaf> idBase="race" label={t('races.title')} value={leaf} onChange={(r) => go('races', r, { replace: true })} tabs={LEAVES.map((r) => ({ id: r, label: t(r === 'items' ? 'races.itemsTab' : `race.${r}.name`) }))} />}>
      <TabPanel idBase="race" value={leaf} class="gallery">{leaf === 'items' ? <Legends /> : <Realm race={leaf} />}</TabPanel>
    </Screen>
  );
}
function Realm({ race }: { race: RaceId }): JSX.Element {
  const [section, setSection] = useState<Section>('heroes');
  return (
    <>
      <Panel tight tone="kraft" class={`gallery__realm gallery__realm--${race} scroll`} key={race}>
        <SpriteImg id={`s/${race}`} class="gallery__scene" />
        <SpriteImg id={`p/${race}_advisor`} class="gallery__advisor" />
        <h2>{t(`race.${race}.name`)}</h2>
        <p>{t(`race.${race}.desc`)}</p>
        <h3>{t('races.trait')}</h3>
        <p>{t(`race.${race}.trait`)}</p>
        <Button tone="gold" icon="play" onClick={() => playAs(race)}>{t('races.play')}</Button>
      </Panel>
      <div class="tabbed gallery__list">
        <Tabs<Section> idBase="sec" label={t('races.sections')} value={section} onChange={setSection} tabs={SECTIONS.map((s) => ({ id: s, label: t(`races.tab.${s}`) }))} />
        <TabPanel idBase="sec" value={section} class="tabbed__body">
          <Panel tight class="scroll gallery__cards" key={`${race}${section}`}>
            {section === 'edicts' ? <EdictGallery race={race} /> : <ul>
              {section === 'heroes' && [...HEROES_BY_RACE[race], TITANS[race]].map((id) => <HeroCard key={id} id={id} />)}
              {section === 'buildings' && ['palace' as const, ...BUILD_MENU].map((r) => <BuildingCard key={r} id={`${race}_${r}`} />)}
              {section === 'spells' && SPELLS_BY_RACE[race].map((id) => <SpellCard key={id} id={id} />)}
            </ul>}
          </Panel>
        </TabPanel>
      </div>
    </>
  );
}
