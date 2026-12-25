/** Toile factice : enregistre les appels de dessin, pour tester les dessins sans navigateur. */
export interface FakeStats { calls: number; hash: number; bad: string[] }
export function installFakeCanvas(): FakeStats {
  const st: FakeStats = { calls: 0, hash: 0, bad: [] };
  const mixin = (v: unknown): void => {
    if (typeof v === 'number') { if (!Number.isFinite(v)) st.bad.push('nombre invalide'); st.hash = (Math.imul(st.hash, 31) + Math.round(v * 100)) | 0; }
    else if (typeof v === 'string') for (let i = 0; i < v.length; i++) st.hash = (Math.imul(st.hash, 31) + v.charCodeAt(i)) | 0;
  };
  const makeContext = (canvas: { width: number; height: number }): object => new Proxy({} as Record<string, unknown>, {
    get(t, k: string) {
      if (k === 'canvas') return canvas;
      if (k in t) return t[k];
      if (k === 'createImageData' || k === 'getImageData') return (...a: number[]) => { const [w, h] = a.length > 2 ? [a[2]!, a[3]!] : [a[0]!, a[1]!]; return { width: w, height: h, data: new Uint8ClampedArray(w * h * 4) }; };
      if (k === 'createRadialGradient' || k === 'createLinearGradient') return () => ({ addColorStop: (_: number, c: string) => mixin(c) });
      if (k === 'createPattern') return () => ({});
      if (k === 'measureText') return () => ({ width: 400 });
      return (...a: unknown[]) => { st.calls++; mixin(k); a.forEach(mixin); };
    },
    set(t, k: string, v) { t[k] = v; mixin(v); return true; },
  });
  class FakeOffscreen {
    width: number; height: number; private readonly ctx: object;
    constructor(w: number, h: number) { this.width = w; this.height = h; this.ctx = makeContext(this); }
    getContext(): object { return this.ctx; }
  }
  Object.assign(globalThis, { OffscreenCanvas: FakeOffscreen });
  return st;
}
