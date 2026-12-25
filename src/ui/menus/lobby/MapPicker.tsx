/** Choix de la carte : les cartes dessinées en vignettes, ou une carte tirée au sort que l'on règle. */
import type { JSX } from 'preact';
import { useState } from 'preact/hooks';
import { fitMap, SMALL_MAX } from '../../../game/lobby.ts';
import { FIXED_MAPS } from '../../../sim/map/index.ts';
import { BIOMES, type BiomeId, type MapSize, type MapSpec } from '../../../sim/types.ts';
import { has, t } from '../../../i18n/index.ts';
import { Button, Modal, Select, TextField, toast } from '../../kit/index.ts';
import { newSeed } from '../flow.ts';
import { MapPreview } from './MapPreview.tsx';
import { copyText } from './side.tsx';
import { fixedMapName, mapInfo } from './useMap.ts';

type RandomSpec = Extract<MapSpec, { kind: 'random' }>;
const SIZES: readonly MapSize[] = ['small', 'medium', 'large'];
/** Court à dicter : 6 chiffres suffisent à rendre deux cartes différentes. */
const freshSeed = (): number => newSeed() % 1_000_000;

export function RandomFields({ map, onChange, disabled }: { map: RandomSpec; onChange: (m: MapSpec) => void; disabled?: boolean }): JSX.Element {
  const [draft, setDraft] = useState<string | null>(null);
  const setSeed = (s: string): void => {
    const digits = s.replace(/\D/g, '').slice(0, 9);
    setDraft(digits);
    if (digits) onChange({ ...map, seed: Number(digits) });
  };
  const copy = async (): Promise<void> => { if (await copyText(String(map.seed))) toast(t('lobby.seedCopied'), { tone: 'moss', key: 'copy' }); };
  return (
    <div class="rnd">
      <div class="rnd__cell"><span class="rnd__label">{t('lobby.biome')}</span>
        <Select<BiomeId> label={t('lobby.biome')} value={map.biome} disabled={disabled} options={BIOMES.map((b) => ({ value: b, label: t(`biome.${b}.name`) }))} onChange={(biome) => onChange({ ...map, biome })} /></div>
      <div class="rnd__cell"><span class="rnd__label">{t('lobby.size')}</span>
        <Select<MapSize> label={t('lobby.size')} value={map.size} disabled={disabled} options={SIZES.map((s) => { const tight = s === 'small' && map.players > SMALL_MAX; return { value: s, label: t(`lobby.size.${s}`), disabled: tight, ...(tight ? { hint: t('lobby.sizeTight', { n: SMALL_MAX }) } : {}) }; })} onChange={(size) => onChange({ ...map, size })} /></div>
      <div class="rnd__cell"><span class="rnd__label">{t('lobby.players')}</span>
        <Select<number> label={t('lobby.players')} value={map.players} disabled={disabled} options={[2, 3, 4, 5, 6].map((n) => ({ value: n, label: String(n) }))} onChange={(players) => onChange(fitMap({ ...map, players }))} /></div>
      <div class="rnd__cell rnd__seed">
        <TextField label={t('lobby.seed')} value={draft ?? String(map.seed)} onInput={setSeed} maxLength={9} enterKeyHint="done" />
        <Button icon="copy" iconOnly label={t('lobby.seedCopy')} onClick={() => void copy()} />
        {!disabled && <Button icon="refresh" iconOnly tone="gold" label={t('lobby.seedNew')} onClick={() => { setDraft(null); onChange({ ...map, seed: freshSeed() }); }} />}
      </div>
    </div>
  );
}

export function MapPicker({ value, players, onPick, onClose }: { value: MapSpec; players: number; onPick: (m: MapSpec) => void; onClose: () => void }): JSX.Element {
  const [sel, setSel] = useState<MapSpec>(value);
  const random: RandomSpec = sel.kind === 'random' ? sel : value.kind === 'random' ? value : { kind: 'random', seed: 271828, biome: 'meadow', size: 'medium', players: Math.min(6, Math.max(2, players)) };
  const desc = sel.kind === 'fixed' && has(`map.${sel.id}.desc`) ? t(`map.${sel.id}.desc`) : sel.kind === 'random' ? t('lobby.mapRandomHint') : '';
  return (
    <Modal title={t('lobby.mapPick')} size="l" onClose={onClose}
      actions={<><Button onClick={onClose}>{t('menu.cancel')}</Button><Button tone="gold" onClick={() => { onPick(sel); onClose(); }}>{t('lobby.mapUse')}</Button></>}>
      <div class="mpick">
        <div class="mpick__list" role="group" aria-label={t('lobby.mapPick')}>
          {FIXED_MAPS.map((m) => (
            <Card key={m.id} on={sel.kind === 'fixed' && sel.id === m.id} spec={{ kind: 'fixed', id: m.id }} name={fixedMapName(m.id)} n={m.players} onPick={setSel} />
          ))}
          <Card on={sel.kind === 'random'} spec={random} name={t('lobby.mapRandom')} n={random.players} onPick={setSel} />
        </div>
        <div class="mpick__big">
          <MapPreview map={sel} />
          <p class="mpick__info"><b>{mapInfo(sel)}</b>{desc && <span>{desc}</span>}</p>
          {sel.kind === 'random' && <RandomFields map={sel} onChange={setSel} />}
        </div>
      </div>
    </Modal>
  );
}
function Card({ on, spec, name, n, onPick }: { on: boolean; spec: MapSpec; name: string; n: number; onPick: (m: MapSpec) => void }): JSX.Element {
  return (
    <button type="button" aria-pressed={on} class={`mcard${on ? ' mcard--on' : ''}`} aria-label={`${name}, ${mapInfo(spec)}`} data-autofocus={on ? '' : undefined} onClick={() => onPick(spec)}>
      <MapPreview map={spec} class="mappv--thumb" />
      <span class="mcard__name">{name}</span><span class="mcard__n">{n}</span>
    </button>
  );
}
