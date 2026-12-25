/** Réglages de l'appareil, nom et parties du profil en service. Chaque réglage est un signal : `settings.music.value`. */
import { effect, signal, type ReadonlySignal, type Signal } from '@preact/signals';
import { disk, readJson, writeJson } from '../account/disk.ts';
import type { Stamped } from '../account/merge.ts';
import { keyOf, LOCAL, noteChange, noteEnded, profile, shelfOf } from '../account/profile.ts';
import type { GameSession } from '../game/contracts.ts';
import { lang, type Lang } from '../i18n/index.ts';
import { TICKS_PER_SECOND } from '../sim/types.ts';

export type Quality = 'auto' | 'low' | 'medium' | 'high';
export interface SettingsValues {
  name: string;
  lang: Lang;
  /** Volumes 0..1. */
  music: number; sfx: number; voice: number;
  /** Détails : décor, effets, textures. */
  quality: Quality;
  /** Baisse la résolution quand le jeu peine. Sinon elle reste à `resolution`, part (0,5..1) des points de l'écran. */
  autoRes: boolean; resolution: number;
  /** Répliques des héros en bulles. */
  bubbles: boolean;
  reducedMotion: boolean;
  /** Défilement en poussant la souris contre le bord. */
  edgeScroll: boolean;
  /** Taille de l'interface, 0.8..1.3. */
  uiScale: number;
}
export type Settings = { readonly [K in keyof SettingsValues]: Signal<SettingsValues[K]> };

const KEY = 'royality.settings.v1';

/** localStorage peut être absent (navigation privée, stockage plein) : le jeu doit marcher quand même. */
export const readStore: (key: string) => unknown = readJson;
/** Rend false si la valeur ne vivra que le temps de la page. */
export const writeStore: (key: string, value: unknown) => boolean = writeJson;
export const dropStore = (key: string): void => disk.drop(key);

const media = (q: string): boolean => typeof matchMedia === 'function' && matchMedia(q).matches;
const browserLang = (): Lang => (typeof navigator !== 'undefined' && !/^fr/i.test(navigator.language ?? 'fr') ? 'en' : 'fr');

const REDUCE = '(prefers-reduced-motion: reduce)';
const DEFAULTS: SettingsValues = {
  name: '', lang: browserLang(), music: 0.6, sfx: 0.8, voice: 0.9, quality: 'auto', autoRes: true, resolution: 1,
  bubbles: true, reducedMotion: media(REDUCE), edgeScroll: true, uiScale: 1,
};

const unit = (v: unknown, d: number): number => (typeof v === 'number' && Number.isFinite(v) ? Math.min(1, Math.max(0, v)) : d);
const flag = (v: unknown, d: boolean): boolean => (typeof v === 'boolean' ? v : d);

/** Remet d'aplomb des réglages lus sur disque, quel que soit leur état. */
export function sanitizeSettings(raw: unknown, d: SettingsValues = DEFAULTS): SettingsValues {
  const r = (raw !== null && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  return {
    name: typeof r.name === 'string' ? cleanName(r.name) : d.name,
    lang: r.lang === 'fr' || r.lang === 'en' ? r.lang : d.lang,
    music: unit(r.music, d.music), sfx: unit(r.sfx, d.sfx), voice: unit(r.voice, d.voice),
    quality: r.quality === 'auto' || r.quality === 'low' || r.quality === 'medium' || r.quality === 'high' ? r.quality : d.quality,
    autoRes: flag(r.autoRes, d.autoRes),
    resolution: typeof r.resolution === 'number' && Number.isFinite(r.resolution) ? Math.min(1, Math.max(0.5, r.resolution)) : d.resolution,
    bubbles: flag(r.bubbles, d.bubbles), reducedMotion: flag(r.reducedMotion, d.reducedMotion), edgeScroll: flag(r.edgeScroll, d.edgeScroll),
    uiScale: typeof r.uiScale === 'number' && Number.isFinite(r.uiScale) ? Math.min(1.3, Math.max(0.8, r.uiScale)) : d.uiScale,
  };
}
/** Même règle que le serveur : 20 caractères visibles au plus, sans retour à la ligne. */
export function cleanName(s: string): string {
  return s.replace(/[\p{C}\p{Zl}\p{Zp}]/gu, '').replace(/\s+/g, ' ').trimStart().slice(0, 20);
}

const init = sanitizeSettings(readStore(KEY));
export const settings: Settings = {
  name: signal(init.name), lang: signal(init.lang),
  music: signal(init.music), sfx: signal(init.sfx), voice: signal(init.voice),
  quality: signal(init.quality), autoRes: signal(init.autoRes), resolution: signal(init.resolution), bubbles: signal(init.bubbles), reducedMotion: signal(init.reducedMotion),
  edgeScroll: signal(init.edgeScroll), uiScale: signal(init.uiScale),
};
export function settingsSnapshot(): SettingsValues {
  return {
    name: settings.name.value, lang: settings.lang.value, music: settings.music.value, sfx: settings.sfx.value, voice: settings.voice.value,
    quality: settings.quality.value, autoRes: settings.autoRes.value, resolution: settings.resolution.value, bubbles: settings.bubbles.value, reducedMotion: settings.reducedMotion.value,
    edgeScroll: settings.edgeScroll.value, uiScale: settings.uiScale.value,
  };
}
export function resetSettings(): void {
  const keep = { name: settings.name.peek(), lang: settings.lang.peek() };
  settings.music.value = DEFAULTS.music; settings.sfx.value = DEFAULTS.sfx; settings.voice.value = DEFAULTS.voice;
  settings.quality.value = DEFAULTS.quality; settings.autoRes.value = DEFAULTS.autoRes; settings.resolution.value = DEFAULTS.resolution; settings.bubbles.value = DEFAULTS.bubbles;
  settings.reducedMotion.value = media(REDUCE); settings.edgeScroll.value = DEFAULTS.edgeScroll;
  settings.uiScale.value = DEFAULTS.uiScale; settings.name.value = keep.name; settings.lang.value = keep.lang;
}

// Immédiat : tout composant déjà monté lit la bonne langue dès le premier rendu.
effect(() => { lang.value = settings.lang.value; });
/** Nom de souverain du profil local, seul rangé avec les réglages de l'appareil : celui d'un compte le suit d'un appareil à l'autre. */
let localName = init.name;
/** Le réglage de mouvement n'est gardé que s'il s'écarte de celui du système : sinon il continue de le suivre. */
let systemMotion = media(REDUCE);
effect(() => {
  const { reducedMotion, ...rest } = settingsSnapshot();
  if (profile.peek().id === LOCAL) localName = rest.name;
  writeStore(KEY, { ...rest, name: localName, ...(reducedMotion === systemMotion ? {} : { reducedMotion }) });
});
if (typeof matchMedia === 'function') {
  matchMedia(REDUCE).addEventListener?.('change', (e) => {
    const followed = settings.reducedMotion.peek() === systemMotion;
    systemMotion = e.matches;
    if (followed) settings.reducedMotion.value = e.matches;
  });
}
if (typeof document !== 'undefined') {
  effect(() => {
    const root = document.documentElement;
    root.lang = settings.lang.value;
    root.dataset.motion = settings.reducedMotion.value ? 'reduced' : 'full';
    root.style.setProperty('--ui-scale', String(settings.uiScale.value));
  });
}

// ───────────────────────────── Nom du compte ─────────────────────────────
/** À défaut, le pseudo du compte ; daté de 0, il cède devant tout nom choisi. */
function loadName(): Stamped<string> {
  const p = profile.peek(), r = p.id === LOCAL ? null : readStore(keyOf('name')) as Partial<Stamped<unknown>> | null;
  if (p.id === LOCAL) return { value: localName, at: 0 };
  return typeof r?.value === 'string' && typeof r.at === 'number' ? { value: cleanName(r.value), at: r.at } : { value: cleanName(p.account?.name ?? ''), at: 0 };
}
let named = loadName();
export const playerName = (): Stamped<string> => named;
function showName(n: Stamped<string>): void {
  named = n;
  settings.name.value = n.value;
}
/** Nom choisi sur un autre appareil. */
export function adoptName(n: Stamped<string>): void {
  if (n.at === named.at && n.value === named.value) return;
  writeStore(keyOf('name'), n);
  showName(n);
}
effect(() => { void profile.value; showName(loadName()); });
effect(() => {
  const value = settings.name.value;
  if (profile.peek().id === LOCAL || value === named.value) return;
  named = { value, at: Math.max(Date.now(), named.at + 1) };
  writeStore(keyOf('name'), named);
  noteChange('progress');
});

// ───────────────────────────── Parties en cours ─────────────────────────────
export interface SoloSave {
  /** Chaîne rendue par GameSession.save(), à donner à resumeSolo. */
  data: string;
  /** Fiche affichée dans les menus. `mission` : partie de campagne. `game` : la même d'une sauvegarde à l'autre, pour reconnaître une partie finie ailleurs. */
  info: { at: number; minutes: number; race: string; map: string; players: number; mission?: string; game?: string };
}
const isSave = (v: unknown): v is SoloSave => {
  const s = v as Partial<SoloSave> | null, i = s !== null && typeof s === 'object' ? s.info : null;
  return i !== null && typeof i === 'object' && typeof s?.data === 'string' && typeof i.minutes === 'number' && typeof i.at === 'number' && typeof i.race === 'string'
    && (i.mission === undefined || typeof i.mission === 'string') && (i.game === undefined || typeof i.game === 'string');
};
/** L'escarmouche et la campagne ont chacune leur place : lancer l'une n'efface pas l'autre. */
export type SaveKind = 'skirmish' | 'campaign';
export const SAVE_KINDS: readonly SaveKind[] = ['skirmish', 'campaign'];
export const saveKey = (kind: SaveKind, id?: string): string => keyOf(shelfOf(kind), id);
const kindOf = (s: SoloSave): SaveKind => (s.info.mission === undefined ? 'skirmish' : 'campaign');
/** Relit une partie rangée sur le disque ou dans le compte ; null si elle est abîmée ou n'est pas à sa place. */
export function readSave(raw: string | null, kind: SaveKind): SoloSave | null {
  try {
    const v = JSON.parse(raw ?? 'null') as unknown;
    return isSave(v) && kindOf(v) === kind ? v : null;
  } catch { return null; }
}
/** Le texte rangé, sans l'écrire une seconde fois : une longue partie pèse lourd. */
export const rawSave = (kind: SaveKind): string | null => (saves[kind].peek() ? disk.get(saveKey(kind)) ?? JSON.stringify(saves[kind].peek()) : null);
const loadSave = (kind: SaveKind): SoloSave | null => readSave(disk.get(saveKey(kind)), kind);
const saves: Record<SaveKind, Signal<SoloSave | null>> = { skirmish: signal(loadSave('skirmish')), campaign: signal(loadSave('campaign')) };
export const soloSave: ReadonlySignal<SoloSave | null> = saves.skirmish;
export const campaignSave: ReadonlySignal<SoloSave | null> = saves.campaign;
let shown = profile.peek();
effect(() => {
  if (profile.value === shown) return;
  shown = profile.value;
  for (const k of SAVE_KINDS) saves[k].value = loadSave(k);
});
if (typeof addEventListener === 'function') addEventListener('storage', (e) => {
  for (const k of SAVE_KINDS) if (e.key === saveKey(k)) saves[k].value = loadSave(k);
  if (profile.peek().id !== LOCAL && e.key === keyOf('name')) showName(loadName());
});

/** Partie venue du compte (null : finie ailleurs) : à garder, pas à renvoyer. */
export function putSave(kind: SaveKind, raw: string | null): boolean {
  saves[kind].value = readSave(raw, kind);
  if (raw !== null && saves[kind].peek()) return disk.set(saveKey(kind), raw);
  dropStore(saveKey(kind));
  return true;
}
/** Rend false si l'appareil n'a pas pu écrire (stockage plein ou interdit) ; la reprise reste possible tant que la page vit. */
export function storeSolo(save: SoloSave): boolean {
  const kind = kindOf(save), same = saves[kind].peek()?.data === save.data;
  saves[kind].value = save;
  const ok = writeStore(saveKey(kind), save);
  if (!same) noteChange(kind);
  return ok;
}
/** La partie qui s'arrête, et où elle en est. */
export type Gone = Pick<SoloSave['info'], 'at' | 'minutes'> & { game?: string | undefined };
/**
 * Partie finie ou remplacée : `gone` la désigne, par défaut celle qui est rangée. Une autre partie arrivée entre-temps à cette place
 * (autre onglet, compte) n'est ni retirée ni déclarée finie.
 */
export function clearSolo(kind: SaveKind = 'skirmish', gone: Gone | null = saves[kind].peek()?.info ?? null): void {
  const now = saves[kind].peek()?.info;
  if (!gone) return;
  if (now && (now.game === undefined || now.game === gone.game)) {
    saves[kind].value = null;
    dropStore(saveKey(kind));
    noteChange(kind);
  }
  if (gone.game !== undefined) noteEnded(gone.game, { at: gone.at, min: gone.minutes });
}
type Live = Pick<GameSession, 'sim' | 'localSlot' | 'save'>;
/** La partie ouverte, à cet instant. */
export function goneOf({ sim: { state: { config, tick } } }: Pick<Live, 'sim'>): Gone & { game: string } {
  return { at: Date.now(), minutes: Math.floor(tick / TICKS_PER_SECOND / 60), game: `${config.scenario?.id ?? 'solo'}-${config.seed.toString(36)}` };
}
/** Sauvegarde la partie solo en cours, escarmouche ou mission, à la bonne place. */
export function saveSession(session: Live): boolean {
  const { map, scenario, players } = session.sim.state.config;
  return storeSolo({
    data: session.save(),
    info: {
      ...goneOf(session), players: players.length, map: map.kind === 'fixed' ? map.id : 'random',
      race: session.sim.player(session.localSlot).race, ...(scenario ? { mission: scenario.id } : {}),
    },
  });
}
