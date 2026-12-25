/** Caméra « table de jeu » : lacet fixe de 45°, petit champ, déplacement borné, zoom au point visé. */
import { PerspectiveCamera } from 'three';
import { clamp, clamp01, damp, lerp } from './util.ts';

const R = Math.SQRT1_2;
/** Droite de l'écran, en coordonnées de jeu. */
export const RIGHT = { x: R, y: -R } as const;
/** Direction au sol qui s'éloigne de la caméra (haut de l'écran). */
export const AWAY = { x: -R, y: -R } as const;

const FOV = 28;
const TAN = Math.tan((FOV * Math.PI) / 360);
const PITCH_FAR = (52 * Math.PI) / 180;
const PITCH_NEAR = (47 * Math.PI) / 180;
/** Inclinaison des découpes vers la caméra par rapport à la verticale. */
export const CARD_TILT = (24 * Math.PI) / 180;

export interface ScreenPoint { x: number; y: number }

export class CameraRig {
  readonly cam = new PerspectiveCamera(FOV, 1, 1, 400);
  /** Taille du conteneur en px CSS. */
  width = 1;
  height = 1;
  dist = 40;
  pitch = PITCH_FAR;
  /** Position de l'œil, coordonnées monde. */
  eyeX = 0; eyeY = 0; eyeZ = 0;
  /** Taille au sol d'un px CSS au point visé. */
  worldPerPx = 0.02;
  /** Étirement vertical qui garde à l'écran les proportions de l'image malgré l'inclinaison. */
  stretch = 1;
  upX = 0; upY = 1; upZ = 0;
  /** Bornes de ce qui est visible au sol, en axes écran u = x - y et v = x + y. */
  uMin = 0; uMax = 0; vMin = 0; vMax = 0;

  private tx: number;
  private ty: number;
  private readonly mapW: number;
  private readonly mapH: number;
  private targetDist = 40;
  private near = 16;
  private far = 70;
  private vx = 0;
  private vy = 0;
  private panned = false;
  private goal = false;
  private goalX = 0;
  private goalY = 0;
  private anchored = false;
  private aSx = 0; private aSy = 0; private aGx = 0; private aGy = 0;
  private shakeAmp = 0;
  private shakeT = 0;
  private readonly m = new Float64Array(16);
  /** Demi-largeur d'écran couverte par une tuile, avant division par la profondeur. */
  private sideK = 1;
  private readonly tmp: ScreenPoint = { x: 0, y: 0 };

  constructor(mapW: number, mapH: number, x: number, y: number, zoom: number) {
    this.mapW = mapW; this.mapH = mapH;
    this.tx = x; this.ty = y;
    this.limits();
    this.dist = this.targetDist = this.distFor(zoom);
    this.place();
  }

  get x(): number { return this.tx; }
  set x(v: number) { this.goal = false; this.tx = this.boundX(v); this.place(); }
  get y(): number { return this.ty; }
  set y(v: number) { this.goal = false; this.ty = this.boundY(v); this.place(); }
  get zoom(): number { return clamp01(Math.log(this.dist / this.far) / Math.log(this.near / this.far)); }
  set zoom(z: number) { this.anchored = false; this.targetDist = this.distFor(clamp01(z)); }

  resize(w: number, h: number): void {
    if (w === this.width && h === this.height) return;
    const k = Math.log(this.near / this.far), z = Math.log(this.dist / this.far) / k, goal = Math.log(this.targetDist / this.far) / k;
    this.width = Math.max(1, w); this.height = Math.max(1, h);
    this.limits();
    this.dist = this.distFor(z); this.targetDist = this.distFor(goal);
    this.place();
  }

  /** Fait glisser la carte de (dx, dy) px : le sol suit le doigt. */
  panPixels(dx: number, dy: number): void {
    this.goal = false;
    this.anchored = false;
    // Mesuré au centre de l'écran, perspective comprise ; les grands écarts passent par l'échelle moyenne.
    const cx = this.width / 2, cy = this.height / 2, q = Math.max(1, (Math.abs(dx) / cx + Math.abs(dy) / cy) * 2);
    const g = this.screenToGround(cx + dx / q, cy + dy / q, this.tmp), x0 = this.tx, y0 = this.ty;
    const mx = (x0 - g.x) * q, my = (y0 - g.y) * q;
    this.tx = this.boundX(this.tx + mx);
    this.ty = this.boundY(this.ty + my);
    this.stepX += mx; this.stepY += my;
    this.panned = true;
    this.place();
  }
  private stepX = 0;
  private stepY = 0;

  /** factor > 1 rapproche. Le point du sol sous (sx, sy) reste sous le curseur. */
  zoomAt(factor: number, sx: number, sy: number): void {
    this.goal = false;
    this.targetDist = clamp(this.targetDist / factor, this.near, this.far);
    const g = this.screenToGround(sx, sy, this.tmp);
    this.anchored = true;
    this.aSx = sx; this.aSy = sy; this.aGx = g.x; this.aGy = g.y;
  }

  centerOn(x: number, y: number, smooth = true): void {
    this.vx = this.vy = this.stepX = this.stepY = 0;
    this.panned = this.anchored = false;
    this.goalX = this.boundX(x); this.goalY = this.boundY(y);
    this.goal = true;
    if (!smooth) { this.tx = this.goalX; this.ty = this.goalY; this.goal = false; this.place(); }
  }

  /** Le joueur a demandé moins de mouvement : pas de secousses. */
  steady = false;
  shake(amp: number): void { if (this.steady) return; this.shakeAmp = Math.min(0.6, Math.max(this.shakeAmp, amp)); }

  update(dt: number): void {
    if (dt <= 0) return;
    if (this.panned) {
      // Vitesse lissée du doigt, gardée pour l'inertie après le relâchement.
      const k = damp(22, dt);
      this.vx = lerp(this.vx, this.stepX / dt, k);
      this.vy = lerp(this.vy, this.stepY / dt, k);
      this.stepX = this.stepY = 0;
      this.panned = false;
    } else if (this.vx !== 0 || this.vy !== 0) {
      this.tx = this.boundX(this.tx + this.vx * dt);
      this.ty = this.boundY(this.ty + this.vy * dt);
      const f = Math.exp(-7 * dt);
      this.vx *= f; this.vy *= f;
      if (Math.abs(this.vx) + Math.abs(this.vy) < 0.02) this.vx = this.vy = 0;
    }
    if (this.goal) {
      const k = damp(7, dt);
      this.tx = lerp(this.tx, this.goalX, k);
      this.ty = lerp(this.ty, this.goalY, k);
      if (Math.abs(this.goalX - this.tx) + Math.abs(this.goalY - this.ty) < 0.01) this.goal = false;
    }
    if (Math.abs(this.targetDist - this.dist) > 0.001 * this.dist) {
      this.dist *= Math.pow(this.targetDist / this.dist, damp(14, dt));
      this.place();
      if (this.anchored) {
        const g = this.screenToGround(this.aSx, this.aSy, this.tmp);
        this.tx = this.boundX(this.tx + this.aGx - g.x);
        this.ty = this.boundY(this.ty + this.aGy - g.y);
      }
    } else { this.dist = this.targetDist; this.anchored = false; }
    this.shakeT += dt;
    this.shakeAmp *= Math.exp(-4.5 * dt);
    if (this.shakeAmp < 0.003) this.shakeAmp = 0;
    this.place();
  }

  /** Sol (y = 0) sous un point de l'écran, en px CSS. */
  screenToGround(sx: number, sy: number, out: ScreenPoint = { x: 0, y: 0 }): ScreenPoint {
    const nx = (sx / this.width) * 2 - 1, ny = 1 - (sy / this.height) * 2;
    const aspect = this.width / this.height;
    const c = Math.cos(this.pitch), s = Math.sin(this.pitch);
    // Direction du rayon = avant + droite·nx + haut·ny.
    const f = nx * TAN * aspect, g = ny * TAN;
    const along = c + g * s;              // composante horizontale vers le fond
    const down = -s + g * c;              // toujours négative avec cette inclinaison
    const t = -this.eyeY / Math.min(down, -0.05);
    out.x = this.eyeX + t * (AWAY.x * along + RIGHT.x * f);
    out.y = this.eyeZ + t * (AWAY.y * along + RIGHT.y * f);
    return out;
  }

  /** Point (x, y) à la hauteur h → px CSS. */
  groundToScreen(x: number, y: number, h = 0, out: ScreenPoint = { x: 0, y: 0 }): ScreenPoint {
    const m = this.m;
    const w = m[3]! * x + m[7]! * h + m[11]! * y + m[15]!;
    out.x = (((m[0]! * x + m[4]! * h + m[8]! * y + m[12]!) / w) * 0.5 + 0.5) * this.width;
    out.y = (0.5 - ((m[1]! * x + m[5]! * h + m[9]! * y + m[13]!) / w) * 0.5) * this.height;
    return out;
  }
  /** Taille au sol d'un px CSS à la profondeur du point donné. */
  worldPerPxAt(x: number, y: number): number {
    const w = this.m[3]! * x + this.m[11]! * y + this.m[15]!;
    return (2 * w * TAN) / this.height;
  }

  /** L'objet posé en (x, y), de demi-largeur r et de hauteur h, peut-il être à l'écran ? */
  sees(x: number, y: number, r: number, h: number): boolean {
    const m = this.m;
    const w = m[3]! * x + m[11]! * y + m[15]!;
    if (w <= 0.5) return false;
    const cx = m[0]! * x + m[8]! * y + m[12]!, cy = m[1]! * x + m[9]! * y + m[13]!;
    if (Math.abs(cx) > w + r * this.sideK) return false;
    const ky = m[5]!;
    return cy < w + r * ky && cy + (h + r) * ky > -w;
  }

  footprint(): [number, number][] {
    const out: [number, number][] = [];
    for (const [sx, sy] of [[0, 0], [this.width, 0], [this.width, this.height], [0, this.height]] as const) {
      const p = this.screenToGround(sx, sy, this.tmp);
      out.push([p.x, p.y]);
    }
    return out;
  }

  private limits(): void {
    // Sur un petit écran, on rapproche tout pour garder des héros lisibles.
    const k = Math.sqrt(clamp(this.height, 320, 1300) / 900);
    this.near = 15 * k;
    this.far = Math.min(66 * k, 30 + 0.55 * Math.max(this.mapW, this.mapH));
  }
  private distFor(z: number): number { return this.far * Math.pow(this.near / this.far, z); }
  private boundX(v: number): number { return clamp(v, 1, this.mapW - 1); }
  private boundY(v: number): number { return clamp(v, 1, this.mapH - 1); }

  private place(): void {
    const z = this.zoom;
    this.pitch = lerp(PITCH_FAR, PITCH_NEAR, z * z);
    const c = Math.cos(this.pitch), s = Math.sin(this.pitch);
    let ox = 0, oy = 0;
    if (this.shakeAmp > 0) {
      ox = Math.sin(this.shakeT * 61) * this.shakeAmp;
      oy = Math.sin(this.shakeT * 47 + 1.3) * this.shakeAmp;
    }
    const px = this.tx + RIGHT.x * ox + AWAY.x * oy, pz = this.ty + RIGHT.y * ox + AWAY.y * oy;
    this.eyeX = px - AWAY.x * c * this.dist;
    this.eyeY = s * this.dist;
    this.eyeZ = pz - AWAY.y * c * this.dist;
    const cam = this.cam;
    cam.aspect = this.width / this.height;
    cam.near = this.dist * 0.3; cam.far = this.dist * 3.2 + 20;
    cam.position.set(this.eyeX, this.eyeY, this.eyeZ);
    cam.lookAt(px, 0, pz);
    cam.updateProjectionMatrix();
    cam.updateMatrixWorld(true);
    const e = cam.matrixWorld.elements;
    this.upX = e[4]!; this.upY = e[5]!; this.upZ = e[6]!;
    this.multiply(cam.projectionMatrix.elements, cam.matrixWorldInverse.elements);
    this.sideK = Math.hypot(this.m[0]!, this.m[8]!);
    this.worldPerPx = (2 * this.dist * TAN) / this.height;
    this.stretch = 1 / Math.cos(this.pitch - CARD_TILT);
    this.uMin = this.vMin = Infinity; this.uMax = this.vMax = -Infinity;
    for (let i = 0; i < 4; i++) {
      const p = this.screenToGround(i & 1 ? this.width : 0, i & 2 ? this.height : 0, this.tmp);
      const u = p.x - p.y, v = p.x + p.y;
      if (u < this.uMin) this.uMin = u;
      if (u > this.uMax) this.uMax = u;
      if (v < this.vMin) this.vMin = v;
      if (v > this.vMax) this.vMax = v;
    }
  }
  private multiply(a: readonly number[], b: readonly number[]): void {
    for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) {
      this.m[c * 4 + r] = a[r]! * b[c * 4]! + a[r + 4]! * b[c * 4 + 1]! + a[r + 8]! * b[c * 4 + 2]! + a[r + 12]! * b[c * 4 + 3]!;
    }
  }
}
