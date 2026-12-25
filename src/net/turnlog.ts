/** Journal des tours reçus et tampon anti-gigue. Une source unique (l'hôte) numérote les tours ; ici on les remet en ordre. */
import type { PlayerCommand, Turn } from '../sim/types.ts';

const MAX_AHEAD = 5000;
const NONE: readonly PlayerCommand[] = [];

export class TurnLog {
  private base: number;
  private cmds: (readonly PlayerCommand[])[] = [];
  private readonly ahead = new Map<number, readonly PlayerCommand[]>();
  /** Prochain tour à remettre à la session. */
  private cursor: number;
  private starvedAt: number;
  private arrivedAt = 0;
  private jitter = 0;
  private readonly turnMs: number;

  constructor(first: number, turnMs: number) {
    this.base = this.cursor = first; this.turnMs = turnMs; this.starvedAt = 0;
  }
  /** Dernier tour connu sans trou ; `first - 1` si aucun. */
  get last(): number { return this.base + this.cmds.length - 1; }
  get first(): number { return this.base; }
  get waiting(): number { return this.last - this.cursor + 1; }
  /** Un tour plus loin est arrivé alors qu'il en manque avant. */
  get gap(): boolean { return this.ahead.size > 0; }
  /** Tours gardés d'avance avant de repartir après un manque : 1 sur un bon réseau, 3 au pire. */
  get target(): number { return Math.min(3, Math.max(1, Math.ceil(this.jitter / this.turnMs))); }
  get starvedSince(): number { return this.waiting > 0 ? 0 : this.starvedAt; }

  reset(first: number): void {
    this.base = this.cursor = first;
    this.cmds = [];
    for (const n of [...this.ahead.keys()]) if (n < first) this.ahead.delete(n);
    this.absorb();
  }
  /** Rend les tours devenus consécutifs grâce à celui-ci (vide si doublon ou trou). */
  push(t: Turn): Turn[] {
    const next = this.last + 1;
    if (t.n < next) return [];
    if (t.n > next) { if (this.ahead.size < MAX_AHEAD) this.ahead.set(t.n, t.cmds); return []; }
    this.cmds.push(t.cmds.length ? t.cmds : NONE);
    return [t, ...this.absorb()];
  }
  private absorb(): Turn[] {
    const out: Turn[] = [];
    for (let n = this.last + 1, c = this.ahead.get(n); c; c = this.ahead.get(++n)) {
      this.ahead.delete(n);
      this.cmds.push(c.length ? c : NONE);
      out.push({ n, cmds: c as PlayerCommand[] });
    }
    return out;
  }
  dropAhead(): void { this.ahead.clear(); }

  /** Mesure l'irrégularité des arrivées, pour les seuls tours diffusés en direct. */
  arrival(now: number, stepMs: number): void {
    if (this.arrivedAt) {
      const late = Math.min(3 * this.turnMs, Math.max(0, now - this.arrivedAt - stepMs));
      this.jitter = Math.max(this.jitter * 0.985, late);
    }
    this.arrivedAt = now;
  }
  /** Après une pause, l'écart avec le tour précédent ne dit rien du réseau. */
  calm(): void { this.arrivedAt = 0; }

  /** `flush` : plus rien n'arrivera pour l'instant (pause), inutile de garder une avance. */
  next(now: number, flush: boolean): Turn | null {
    const n = this.waiting;
    if (n <= 0) { this.starvedAt ||= now; return null; }
    if (this.starvedAt) {
      if (n < this.target && !flush && now - this.starvedAt < this.target * this.turnMs * 2) return null;
      this.starvedAt = 0;
    }
    const c = this.cmds[this.cursor - this.base]!;
    // Copie : la sim peut ranger un ordre dans son état, le journal doit rester intact pour les autres.
    return { n: this.cursor++, cmds: c.length ? structuredClone(c) as PlayerCommand[] : [] };
  }
  /** Retard à résorber : 1 = allure normale, au-delà la session accélère. */
  backlog(): number { return Math.max(0, this.waiting - this.target + 1); }

  /** Tours à partir de `from`, ou null si le journal commence plus tard. */
  slice(from: number, max: number): Turn[] | null {
    if (from < this.base) return null;
    const out: Turn[] = [];
    for (let n = from; n <= this.last && out.length < max; n++) out.push({ n, cmds: this.cmds[n - this.base] as PlayerCommand[] });
    return out;
  }
}
