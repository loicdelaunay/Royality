/** Textes du monde : étiquettes de noms et bulles de répliques, en DOM, dans un petit nombre d'éléments réutilisés. */
import type { CameraRig } from './camera.ts';

const POOL = 14;
const CSS = `
.rw-labels{position:absolute;inset:0;overflow:hidden;pointer-events:none;contain:strict;user-select:none}
.rw-label{position:absolute;left:0;top:0;will-change:transform;display:none;white-space:nowrap;transform-origin:50% 100%;color:#2b2118}
.rw-name{font:600 14px/1.15 "Alegreya Sans",sans-serif;padding:2px 9px 3px;background:#f6efdf;border:1.5px solid #2b2118;border-radius:3px 7px 4px 8px;box-shadow:2px 2px 0 rgba(43,33,24,.28);text-align:center}
.rw-name small{display:block;font-weight:500;font-size:12px;opacity:.78}
.rw-say{font:400 16px/1.14 "Caveat Brush","Comic Sans MS",cursive;white-space:normal;width:max-content;max-width:210px;padding:6px 12px 7px;background:#fffaf0;border:2px solid #2b2118;border-radius:16px 14px 18px 13px;box-shadow:3px 3px 0 rgba(43,33,24,.25);text-align:center;text-wrap:balance}
.rw-say::after{content:"";position:absolute;left:calc(50% - 9px);bottom:-10px;width:14px;height:10px;background:#fffaf0;clip-path:polygon(0 0,100% 0,28% 100%)}
.rw-say::before{content:"";position:absolute;left:calc(50% - 12px);bottom:-14px;width:20px;height:14px;background:#2b2118;clip-path:polygon(0 0,100% 0,26% 100%)}
@media (max-height:480px){.rw-say{font-size:14px;max-width:170px;padding:4px 9px 5px}.rw-name{font-size:12.5px}.rw-name small{font-size:11px}}
`;

interface Label { el: HTMLDivElement; used: number; kind: 'name' | 'say'; key: string; sx: number; sy: number; scale: number }

export class Labels {
  private readonly root: HTMLDivElement;
  private readonly pool: Label[] = [];
  private readonly style: HTMLStyleElement;
  private frame = 1;
  private readonly p = { x: 0, y: 0 };

  constructor(container: HTMLElement) {
    this.style = document.createElement('style');
    this.style.textContent = CSS;
    this.root = document.createElement('div');
    this.root.className = 'rw-labels';
    this.root.setAttribute('aria-hidden', 'true');
    for (let i = 0; i < POOL; i++) {
      const el = document.createElement('div');
      this.root.append(el);
      this.pool.push({ el, used: 0, kind: 'name', key: '', sx: -1, sy: -1, scale: 1 });
    }
    container.append(this.style, this.root);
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
      slot.el.textContent = text;
      if (sub) { const s = document.createElement('small'); s.textContent = sub; slot.el.append(s); }
      slot.el.style.display = 'block';
    }
    slot.used = this.frame;
    const p = cam.groundToScreen(x, y, h, this.p);
    const sx = Math.round(p.x * 2) / 2, sy = Math.round((p.y + dy) * 2) / 2;
    if (sx === slot.sx && sy === slot.sy && scale === slot.scale) return;
    slot.sx = sx; slot.sy = sy; slot.scale = scale;
    slot.el.style.transform = `translate(${sx}px,${sy}px) translate(-50%,-100%) scale(${scale.toFixed(3)})`;
  }
  end(): void {
    for (const l of this.pool) if (l.used === this.frame - 1 && l.key) { l.el.style.display = 'none'; l.key = ''; }
  }
  dispose(): void { this.root.remove(); this.style.remove(); this.pool.length = 0; }
}
