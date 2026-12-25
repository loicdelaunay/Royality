/** Mise en forme des nombres et durées de l'écran de partie. */
import { lang } from '../../i18n/index.ts';
import { TICKS_PER_SECOND } from '../../sim/types.ts';

const pad = (n: number): string => (n < 10 ? `0${n}` : String(n));

/** 12 345 en français (espace fine insécable), 12,345 en anglais. */
export function num(n: number): string {
  const sep = lang.value === 'fr' ? '\u202f' : ',';
  return String(Math.floor(n)).replace(/\B(?=(\d{3})+(?!\d))/g, sep);
}
export function clock(ticks: number): string {
  const s = Math.floor(ticks / TICKS_PER_SECOND);
  const h = Math.floor(s / 3600);
  const m = Math.floor(s / 60) % 60;
  return h > 0 ? `${h}:${pad(m)}:${pad(s % 60)}` : `${m}:${pad(s % 60)}`;
}
/** Durée courte d'une attente : « 8 s », « 1 min 20 ». */
export function wait(ticks: number): string {
  const s = Math.max(1, Math.ceil(ticks / TICKS_PER_SECOND));
  if (s < 60) return `${s}\u00a0s`;
  const m = Math.floor(s / 60);
  return s % 60 ? `${m}\u00a0min\u00a0${pad(s % 60)}` : `${m}\u00a0min`;
}
export const percent = (a: number, b: number): number => Math.round(ratio(a, b) * 100);
export const ratio = (a: number, b: number): number => (b > 0 ? Math.min(1, Math.max(0, a / b)) : 0);
