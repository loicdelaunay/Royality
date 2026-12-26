/** Petits services des écrans de compte : textes des refus, dates, fichier à enregistrer, clavier du téléphone. */
import type { RefObject } from 'preact';
import { useEffect } from 'preact/hooks';
import type { Trouble } from '../../../account/api.ts';
import type { Gain } from '../../../account/account.ts';
import { has, lang, t } from '../../../i18n/index.ts';

export const errorText = (e: Trouble, retry = 0): string => {
  const d = Math.max(1, retry), key = `account.error.${e}`;
  return e === 'slowDown' ? t(key, { d: d > 90 ? t('account.minutes', { n: Math.ceil(d / 60) }) : t('account.seconds', { n: d }) }) : t(has(key) ? key : 'account.error.server');
};
export const gainText = (key: 'account.moves' | 'offer.text' | 'account.apart' | 'account.leave.text', g: Gain): string => t(key, { m: g.missions, s: g.stars, g: g.saves.length });
export const when = (ms: number): string => new Intl.DateTimeFormat(lang.value, { weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' }).format(ms);

/** Page servie sans chiffrement à un autre appareil que celui du serveur. */
export const isExposed = (l: Pick<Location, 'protocol' | 'hostname'> = location): boolean => l.protocol === 'http:' && !/^(localhost|(.+\.)?localhost|127(\.\d+){3}|\[::1\])$/.test(l.hostname);

/** Pont de l'application Android (android/), absent d'un navigateur : sans lui, elle ne saurait pas enregistrer un fichier. */
interface AndroidApp { save(name: string, type: string, base64: string): void }
export function saveFile(content: Blob | string, name: string): void {
  const blob = typeof content === 'string' ? new Blob([content], { type: 'text/plain;charset=utf-8' }) : content, app = (globalThis as { RoyalityApp?: AndroidApp }).RoyalityApp;
  if (app) {
    const r = new FileReader();
    r.onload = () => app.save(name, blob.type.split(';')[0] || 'application/octet-stream', String(r.result).split(',')[1] ?? '');
    r.readAsDataURL(blob);
    return;
  }
  const url = URL.createObjectURL(blob), a = document.createElement('a');
  a.href = url; a.download = name;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

/**
 * Clavier du téléphone : sa hauteur devient une marge (`--kb`) au bas de la page, puis le bouton et le champ en cours sont ramenés
 * au-dessus de lui. Le champ passe en dernier : si les deux ne tiennent pas, c'est lui que l'on voit.
 */
export function useKeyboard(box: RefObject<HTMLElement | null>): void {
  useEffect(() => {
    const vv = window.visualViewport;
    if (!vv) return;
    const fit = (): void => {
      const el = box.current, field = document.activeElement;
      if (!el) return;
      const kb = Math.max(0, Math.round(innerHeight - vv.height - vv.offsetTop));
      el.style.setProperty('--kb', `${kb > 80 ? kb : 0}px`);
      el.toggleAttribute('data-kb', kb > 80);
      if (!(field instanceof HTMLInputElement) || !el.contains(field) || (field.type !== 'text' && field.type !== 'password')) return;
      const zone = el.getBoundingClientRect(), low = Math.min(zone.bottom, vv.offsetTop + vv.height) - 6;
      const button = field.form?.querySelector('[type=submit]')?.getBoundingClientRect(), own = field.getBoundingClientRect();
      const down = Math.max(0, own.bottom - low, (button?.bottom ?? 0) - low);
      // Jamais au point de pousser le champ hors de l'écran, ni d'en laisser un au-dessus du bord.
      el.scrollTop += Math.min(down, own.top - zone.top - 6);
    };
    // La page glisse encore en place, ou le clavier monte : on mesure tout de suite, puis de nouveau quand tout est posé.
    let late = 0;
    const soon = (): void => { requestAnimationFrame(fit); clearTimeout(late); late = window.setTimeout(fit, 450); };
    vv.addEventListener('resize', soon);
    // Le clavier était peut-être déjà ouvert, sur la page d'avant.
    soon();
    const el = box.current;
    el?.addEventListener('focusin', soon);
    return () => { clearTimeout(late); vv.removeEventListener('resize', soon); el?.removeEventListener('focusin', soon); };
  }, []);
}
