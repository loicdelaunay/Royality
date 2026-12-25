/** Croquis à l'encre de la zone inexplorée : motif répétable dessiné une fois (canal rouge = encre). */
import { hash2, TAU } from '../util.ts';

type Ctx = CanvasRenderingContext2D;
const S = 1024;

function hill(c: Ctx, s: number): void {
  c.beginPath(); c.moveTo(-s, 0); c.quadraticCurveTo(-s * 0.4, -s * 1.1, 0, -s * 1.05); c.quadraticCurveTo(s * 0.5, -s * 0.9, s, 0); c.stroke();
  for (let i = 0; i < 4; i++) { c.beginPath(); c.moveTo(s * (0.15 + i * 0.17), -s * (0.85 - i * 0.2)); c.lineTo(s * (0.05 + i * 0.17), -s * (0.45 - i * 0.12)); c.stroke(); }
}
function peak(c: Ctx, s: number): void {
  c.beginPath(); c.moveTo(-s, 0); c.lineTo(-s * 0.25, -s * 1.25); c.lineTo(0, -s * 0.9); c.lineTo(s * 0.2, -s * 1.1); c.lineTo(s, 0); c.stroke();
  for (let i = 0; i < 5; i++) { c.beginPath(); c.moveTo(-s * 0.2 + i * s * 0.17, -s * (1.0 - i * 0.12)); c.lineTo(-s * 0.05 + i * s * 0.19, -s * (0.55 - i * 0.12)); c.stroke(); }
}
function tree(c: Ctx, s: number): void {
  c.beginPath(); c.moveTo(0, 0); c.lineTo(0, -s * 0.5); c.stroke();
  c.beginPath(); c.arc(0, -s * 0.85, s * 0.42, 0.4, TAU + 0.2); c.stroke();
  c.beginPath(); c.arc(-s * 0.05, -s * 0.8, s * 0.2, 0.2, 2); c.stroke();
}
function pine(c: Ctx, s: number): void {
  for (let i = 0; i < 3; i++) { c.beginPath(); c.moveTo(-s * (0.45 - i * 0.1), -s * (0.2 + i * 0.35)); c.lineTo(0, -s * (0.65 + i * 0.35)); c.lineTo(s * (0.45 - i * 0.1), -s * (0.2 + i * 0.35)); c.stroke(); }
  c.beginPath(); c.moveTo(0, 0); c.lineTo(0, -s * 0.2); c.stroke();
}
function waves(c: Ctx, s: number): void {
  for (let r = 0; r < 3; r++) { c.beginPath(); for (let i = 0; i < 3; i++) c.arc(-s * 0.7 + i * s * 0.5 + r * s * 0.15, r * s * 0.3, s * 0.25, Math.PI, 0); c.stroke(); }
}
function compass(c: Ctx, s: number): void {
  c.beginPath(); c.arc(0, 0, s, 0, TAU); c.stroke();
  c.beginPath(); c.arc(0, 0, s * 0.86, 0, TAU); c.stroke();
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU, l = i % 2 ? 0.62 : 1.25, w = i % 2 ? 0.1 : 0.17;
    const tip = [Math.sin(a) * s * l, -Math.cos(a) * s * l] as const, side = [Math.cos(a) * s * w, Math.sin(a) * s * w] as const;
    c.beginPath(); c.moveTo(tip[0], tip[1]); c.lineTo(side[0], side[1]); c.lineTo(0, 0); c.closePath(); c.fill();
    c.beginPath(); c.moveTo(tip[0], tip[1]); c.lineTo(-side[0], -side[1]); c.lineTo(0, 0); c.closePath(); c.stroke();
  }
}
function serpent(c: Ctx, s: number): void {
  for (let i = 0; i < 3; i++) {
    const r = s * (0.42 - i * 0.07), x = i * s * 0.85;
    c.beginPath(); c.arc(x, 0, r, Math.PI, 0); c.stroke();
    c.beginPath(); c.arc(x, 0, r * 0.62, Math.PI, 0); c.stroke();
  }
  c.beginPath(); c.moveTo(-s * 0.42, 0); c.quadraticCurveTo(-s * 0.5, -s * 0.8, -s * 0.95, -s * 0.75); c.quadraticCurveTo(-s * 1.3, -s * 0.6, -s * 1.2, -s * 0.45); c.lineTo(-s * 0.85, -s * 0.5); c.quadraticCurveTo(-s * 0.62, -s * 0.4, -s * 0.66, 0); c.stroke();
  c.beginPath(); c.arc(-s * 0.95, -s * 0.64, s * 0.05, 0, TAU); c.fill();
}
function cross(c: Ctx, s: number): void {
  c.setLineDash([s * 0.35, s * 0.3]);
  c.beginPath(); c.moveTo(-s * 3, s * 1.2); c.bezierCurveTo(-s * 2, -s, -s * 1, s * 1.5, -s * 0.5, s * 0.3); c.stroke();
  c.setLineDash([]);
  const w = c.lineWidth; c.lineWidth = w * 2.2;
  c.beginPath(); c.moveTo(-s * 0.35, -s * 0.35); c.lineTo(s * 0.35, s * 0.35); c.moveTo(s * 0.35, -s * 0.35); c.lineTo(-s * 0.35, s * 0.35); c.stroke();
  c.lineWidth = w;
}
function castle(c: Ctx, s: number): void {
  c.beginPath(); c.moveTo(-s * 0.7, 0); c.lineTo(-s * 0.7, -s * 0.8);
  for (let i = 0; i < 4; i++) { const x = -s * 0.7 + i * s * 0.4; c.lineTo(x, -s); c.lineTo(x + s * 0.2, -s); c.lineTo(x + s * 0.2, -s * 0.8); if (i < 3) c.lineTo(x + s * 0.4, -s * 0.8); }
  c.lineTo(s * 0.7, 0); c.closePath(); c.stroke();
  c.beginPath(); c.arc(0, -s * 0.22, s * 0.18, Math.PI, 0); c.lineTo(s * 0.18, 0); c.moveTo(-s * 0.18, -s * 0.22); c.lineTo(-s * 0.18, 0); c.stroke();
  c.beginPath(); c.moveTo(0, -s); c.lineTo(0, -s * 1.5); c.lineTo(s * 0.35, -s * 1.36); c.lineTo(0, -s * 1.24); c.stroke();
}

/** Grille de DOODLE_CELLS × DOODLE_CELLS croquis, chacun tenant dans sa case : le shader les pioche au hasard. */
export const DOODLE_CELLS = 5;
export function drawDoodles(seed: number): HTMLCanvasElement {
  const cv = document.createElement('canvas');
  cv.width = cv.height = S;
  const c = cv.getContext('2d')!;
  c.fillStyle = '#000'; c.fillRect(0, 0, S, S);
  c.strokeStyle = c.fillStyle = '#fff'; c.lineCap = c.lineJoin = 'round';
  const kinds = [hill, tree, peak, pine, waves, hill, pine, tree, peak, castle, cross, serpent];
  const N = DOODLE_CELLS, cell = S / N;
  for (let gy = 0; gy < N; gy++) for (let gx = 0; gx < N; gx++) {
    const id = gy * N + gx;
    if (hash2(id, 9, seed) < 0.12) continue;
    const special = id === 12 ? compass : id === 21 ? serpent : id === 4 ? castle : null;
    const f = special ?? kinds[Math.floor(hash2(id, 1, seed) * 9)]!;
    const big = f === compass || f === serpent || f === castle;
    const n = big ? 1 : 1 + Math.floor(hash2(id, 2, seed) * 1.9);
    for (let k = 0; k < n; k++) {
      const s = (big ? 46 : 34) * (0.85 + hash2(id, 20 + k, seed) * 0.4);
      const x = (gx + 0.5 + (hash2(id, 3 + k, seed) - 0.5) * 0.16) * cell + (k - (n - 1) / 2) * s * 1.7;
      const y = (gy + 0.55 + (hash2(id, 30 + k, seed) - 0.5) * 0.22) * cell;
      {
        c.save(); c.translate(x, y); c.lineWidth = 3; c.rotate((hash2(id, 40 + k, seed) - 0.5) * 0.12);
        f(c, s); c.restore();
      }
    }
  }
  return cv;
}
