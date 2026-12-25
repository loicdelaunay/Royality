/** Arbre de recherche d'une race, en lecture seule : une ligne par branche, un rang par colonne, comme en partie. */
import type { JSX } from 'preact';
import { t } from '../../i18n/index.ts';
import { BRANCHES, DOCTRINES_BY_RACE } from '../../sim/content/index.ts';
import { TICKS_PER_SECOND, type DoctrineDef, type RaceId } from '../../sim/types.ts';
import { Icon, SpriteImg } from '../kit/index.ts';

const Card = ({ d }: { d: DoctrineDef }): JSX.Element => (
  <div class="edict"><SpriteImg id={`i/edict_${d.id}`} class="edict__img" /><div><h4>{t(`edict.${d.id}.name`)}</h4><p>{t(`edict.${d.id}.desc`)}</p><p class="edict__mood">{t(`edict.${d.id}.lore`)}</p></div></div>
);

export function EdictGallery({ race }: { race: RaceId }): JSX.Element {
  const all = DOCTRINES_BY_RACE[race], first = ([1, 2, 3] as const).map((row) => all.find((d) => d.row === row)!);
  return (
    <div class="edicts">
      <header><h2>{t(`edict.tree.${race}`)}</h2><p class="edicts__how">{t('races.edictsHow')}</p></header>
      <div class="edicts__ranks">
        {first.map((d) => <p key={d.row}><b>{t('races.palaceNeed', { n: d.palace })}</b><span><Icon name="gold" size={1.1} />{d.cost}</span><span><Icon name="clock" size={1.1} />{t('races.seconds', { n: d.ticks / TICKS_PER_SECOND })}</span></p>)}
      </div>
      {BRANCHES.map((b) => {
        const of = all.filter((d) => d.branch === b), [root, one, two, top] = of;
        if (!root || !one || !two || !top) return null;
        return (
          <section key={b} class={`edicts__branch edicts__branch--${b}`}>
            <h3>{t(`edict.branch.${race}.${b}`)}<small>{t(`races.branch.${b}`)}</small></h3>
            <Card d={root} />
            <div class="edicts__pair"><Card d={one} /><span class="edicts__or">{t('help.7.or')}</span><Card d={two} /></div>
            <div class="edicts__top"><Card d={top} /></div>
          </section>
        );
      })}
    </div>
  );
}
