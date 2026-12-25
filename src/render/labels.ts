/** Textes du monde : étiquettes de noms et bulles de répliques, en DOM, dans un petit nombre d'éléments réutilisés. */
import './labels.css';
import type { CameraRig } from './camera.ts';
import { clamp } from './util.ts';

const POOL = 14;
/** Hauteur gardée libre en haut de l'écran : l'interface y pose ses étiquettes (or, héros, horloge). */
export const TOP = 62;

interface Label { el: HTMLDivElement; used: number; kind: 'name' | 'say'; key: string; sx: number; sy: number; scale: number; w: number; h: number }

export class Labels {
  private readonly root: HTMLDivElement;
  private readonly pool: Label[] = [];
  private frame = 1;
  private readonly p = { x: 0, y: 0 };

  constructor(container: HTMLElement) {
    this.root = document.createElement('div');
    this.root.className = 'rw-labels';
    this.root.setAttribute('aria-hidden', 'true');
    for (let i = 0; i < POOL; i++) {
      const el = document.createElement('div');
      this.root.append(el);
      this.pool.push({ el, used: 0, kind: 'name', key: '', sx: -1, sy: -1, scale: 1, w: 0, h: 0 });
    }
    container.append(this.root);
  }
  begin(): void { this.frame++; }

  /** Affiche un texte au-dessus d'un point du monde pour cette image. `key` identifie l'étiquette d'une image à l'autre. */
  put(kind: 'name' | 'say', key: string, text: string, sub: string, cam: CameraRig, x: number, y: number, h: number, dy: number, scale: number): void {
    let slot: Label | null = null;
    for (const l of this.pool) if (l.key === key && l.used >= this.frame - 1) { slot = l; break; }
    if (!slot) {
      for (const l of this.pool) if (l.used < this.frame - 1) { slot = l; break; }
      if (!slot) return;
      slot.key = key; slot.kind = kind; slot.sx = slot.sy = -1;
      slot.el.className = `rw-label ${kind === 'say' ? 'rw-say' : 'rw-name'}`;
      const el = slot.el, words = document.createElement('span');
      words.textContent = text;
      el.replaceChildren(words);
      if (sub) { const s = document.createElement('small'); s.textContent = sub; el.append(s); }
      el.style.width = ''; el.style.display = 'block';
      // Mesuré une fois, à la pose du texte. Une bulle sur deux lignes se resserre autour de ses mots.
      if (kind === 'say') el.style.width = `${words.offsetWidth + 1}px`;
      slot.w = el.offsetWidth; slot.h = el.offsetHeight;
    }
    slot.used = this.frame;
    const p = cam.groundToScreen(x, y, h, this.p);
    // Une languette près du bord reste entière à l'écran.
    const mx = slot.w / 2 + 6, sx = Math.round(clamp(p.x, mx, cam.width - mx) * 2) / 2, sy = Math.round(clamp(p.y + dy, slot.h + TOP, cam.height - 6) * 2) / 2;
    if (sx === slot.sx && sy === slot.sy && scale === slot.scale) return;
    slot.sx = sx; slot.sy = sy; slot.scale = scale;
    slot.el.style.transform = `translate(${sx}px,${sy}px) translate(-50%,-100%) scale(${scale.toFixed(3)})`;
  }
  end(): void {
    for (const l of this.pool) if (l.used === this.frame - 1 && l.key) { l.el.style.display = 'none'; l.key = ''; }
  }
  dispose(): void { this.root.remove(); this.pool.length = 0; }
}
