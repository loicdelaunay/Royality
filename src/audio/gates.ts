/** Règles de dosage, sans WebAudio : qui a le droit de sonner, quand bascule la musique, quand parle le conseiller. */

interface Live { prio: number; until: number; id: number }

/** Limite de voix, espacement par type et priorité : une grande bataille ne doit pas devenir du bruit. */
export class SfxGate {
  private readonly last = new Map<string, number>();
  private live: Live[] = [];
  private nextId = 1;
  max: number;
  constructor(max: number) { this.max = max; }
  /** `now` et `dur` en ms. Rend l'autorisation, et éventuellement le son à couper pour faire de la place. */
  ask(name: string, prio: number, gap: number, dur: number, now: number): { ok: false } | { ok: true; id: number; cut: number | null } {
    const before = this.last.get(name);
    if (before !== undefined && now - before < gap && now >= before) return { ok: false };
    this.live = this.live.filter((l) => l.until > now);
    let cut: number | null = null;
    if (this.live.length >= this.max) {
      const weakest = this.live.reduce((a, b) => (b.prio < a.prio || (b.prio === a.prio && b.until < a.until) ? b : a));
      if (weakest.prio >= prio) return { ok: false };
      cut = weakest.id;
      this.live = this.live.filter((l) => l !== weakest);
    }
    const id = this.nextId++;
    this.live.push({ prio, until: now + dur, id });
    this.last.set(name, now);
    return { ok: true, id, cut };
  }
  get active(): number { return this.live.length; }
}

export const BATTLE = { halfLifeMs: 4000, high: 11, low: 4, enterMs: 1500, leaveMs: 6000, dwellMs: 20000 } as const;

/** Chaleur des combats entendus par le joueur, avec hystérésis : la musique ne papillonne pas entre calme et bataille. */
export class BattleMeter {
  heat = 0;
  battle = false;
  private at = 0;
  private since = -1;
  private changedAt = -1e9;
  add(weight: number, now: number): void { this.cool(now); this.heat = Math.min(60, this.heat + weight); }
  private cool(now: number): void {
    if (now > this.at) this.heat *= Math.pow(0.5, (now - this.at) / BATTLE.halfLifeMs);
    this.at = now;
  }
  /** À appeler quelques fois par seconde. Rend l'état courant. */
  update(now: number): boolean {
    this.cool(now);
    const wants = this.battle ? this.heat < BATTLE.low : this.heat > BATTLE.high;
    if (!wants) { this.since = -1; return this.battle; }
    if (this.since < 0) this.since = now;
    const held = now - this.since, long = this.battle ? BATTLE.leaveMs : BATTLE.enterMs;
    if (held >= long && (!this.battle || now - this.changedAt >= BATTLE.dwellMs)) {
      this.battle = !this.battle; this.changedAt = now; this.since = -1;
    }
    return this.battle;
  }
}

export const BOSS = { enterMs: 500, leaveMs: 9000 } as const;
/** Un colosse se bat à l'écran : sa musique prend le dessus vite, et ne s'en va pas dès qu'il souffle ou sort du cadre. */
export class BossMeter {
  boss = false;
  private since = -1;
  update(fighting: boolean, now: number): boolean {
    if (fighting === this.boss) { this.since = -1; return this.boss; }
    if (this.since < 0) this.since = now;
    if (now - this.since >= (this.boss ? BOSS.leaveMs : BOSS.enterMs)) { this.boss = !this.boss; this.since = -1; }
    return this.boss;
  }
}

export const VOICE_GAP_MS = 6000;
/** 0 = réplique ordinaire ; 1 = alerte du palais ; 2 = mot de la fin, dit une seule fois. */
export type VoiceRank = 0 | 1 | 2;
/** Une seule voix à la fois, au plus une toutes les 6 s ; une réplique plus importante, elle, coupe la parole. */
export class VoiceGate {
  private endsAt = -1e9;
  private startedAt = -1e9;
  private rank: VoiceRank = 0;
  ask(rank: VoiceRank, now: number): boolean {
    if (rank > this.rank) return true;
    return rank > 0 ? now >= this.endsAt && now - this.startedAt > VOICE_GAP_MS : now - this.endsAt >= VOICE_GAP_MS;
  }
  started(rank: VoiceRank, durMs: number, now: number): void { this.rank = rank; this.startedAt = now; this.endsAt = now + durMs; }
}

/** Place un son du monde dans l'oreille du joueur. (hx, hy) = demi-largeur et demi-hauteur visibles, en tuiles écran. */
export function hear(dx: number, dy: number, hx: number, hy: number, zoom: number): { gain: number; pan: number } {
  const sx = (dx - dy) * Math.SQRT1_2, sy = (dx + dy) * Math.SQRT1_2;
  const d = Math.hypot(sx / Math.max(1, hx), sy / Math.max(1, hy));
  const near = d <= 0.7 ? 1 : Math.max(0, 1 - (d - 0.7) / 1.1);
  return { gain: near * near * (0.6 + 0.4 * Math.min(1, Math.max(0, zoom))), pan: Math.max(-0.8, Math.min(0.8, (sx / Math.max(1, hx)) * 0.7)) };
}
