/** Réglages du joueur (persistés) et sauvegardes solo. Chaque réglage est un signal : `settings.music.value`. */
import { effect, signal, type ReadonlySignal, type Signal } from '@preact/signals';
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
export function readStore(key: string): unknown {
  try {
    const raw = localStorage.getItem(key);
    return raw === null ? null : JSON.parse(raw) as unknown;
  } catch { return null; }
}
export function writeStore(key: string, value: unknown): boolean {
  try { localStorage.setItem(key, JSON.stringify(value)); return true; } catch { return false; }
}
export function dropStore(key: string): void {
  try { localStorage.removeItem(key); } catch { /* rien à retirer */ }
}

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
/** Le réglage de mouvement n'est gardé que s'il s'écarte de celui du système : sinon il continue de le suivre. */
let systemMotion = media(REDUCE);
effect(() => {
  const s = settingsSnapshot();
  const { reducedMotion, ...rest } = s;
  writeStore(KEY, reducedMotion === systemMotion ? rest : s);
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

// ───────────────────────────── Sauvegardes solo ─────────────────────────────
export interface SoloSave {
  /** Chaîne rendue par GameSession.save(), à donner à resumeSolo. */
  data: string;
  /** Fiche affichée dans les menus. `mission` : partie de campagne. */
  info: { at: number; minutes: number; race: string; map: string; players: number; mission?: string };
}
const isSave = (v: unknown): v is SoloSave => {
  const s = v as Partial<SoloSave> | null;
  return s !== null && typeof s === 'object' && typeof s.data === 'string' && typeof s.info === 'object' && s.info !== null && typeof s.info.minutes === 'number'
    && (s.info.mission === undefined || typeof s.info.mission === 'string');
};
/** L'escarmouche et la campagne ont chacune leur place : lancer l'une n'efface pas l'autre. */
export type SaveKind = 'skirmish' | 'campaign';
const SAVE_KEYS: Record<SaveKind, string> = { skirmish: 'royality.save.v1', campaign: 'royality.save.campaign.v1' };
const kindOf = (s: SoloSave): SaveKind => (s.info.mission === undefined ? 'skirmish' : 'campaign');
const loadSave = (kind: SaveKind): Signal<SoloSave | null> => {
  const raw = readStore(SAVE_KEYS[kind]);
  return signal(isSave(raw) && kindOf(raw) === kind ? raw : null);
};
const saves: Record<SaveKind, Signal<SoloSave | null>> = { skirmish: loadSave('skirmish'), campaign: loadSave('campaign') };
export const soloSave: ReadonlySignal<SoloSave | null> = saves.skirmish;
export const campaignSave: ReadonlySignal<SoloSave | null> = saves.campaign;
/** Rend false si l'appareil n'a pas pu écrire (stockage plein ou interdit) ; la reprise reste possible tant que la page vit. */
export function storeSolo(save: SoloSave): boolean {
  const kind = kindOf(save);
  saves[kind].value = save;
  return writeStore(SAVE_KEYS[kind], save);
}
export function clearSolo(kind: SaveKind = 'skirmish'): void {
  saves[kind].value = null;
  dropStore(SAVE_KEYS[kind]);
}
/** Sauvegarde la partie solo en cours, escarmouche ou mission, à la bonne place. */
export function saveSession(session: Pick<GameSession, 'sim' | 'localSlot' | 'save'>): boolean {
  const { config, tick } = session.sim.state, { map, scenario, players } = config;
  return storeSolo({
    data: session.save(),
    info: {
      at: Date.now(), minutes: Math.floor(tick / TICKS_PER_SECOND / 60), players: players.length, map: map.kind === 'fixed' ? map.id : 'random',
      race: session.sim.player(session.localSlot).race, ...(scenario ? { mission: scenario.id } : {}),
    },
  });
}
