/** Seaux à jetons. Le solde peut devenir négatif : l'appelant décide alors de ralentir ou de couper. */
export class Bucket {
  private tokens: number;
  private at: number;
  private readonly rate: number;
  private readonly burst: number;
  constructor(ratePerSecond: number, burst: number, now = Date.now()) {
    this.rate = ratePerSecond; this.burst = burst; this.tokens = burst; this.at = now;
  }
  private refill(now: number): void {
    this.tokens = Math.min(this.burst, this.tokens + Math.max(0, now - this.at) / 1000 * this.rate);
    this.at = now;
  }
  /** Retire `n` jetons quoi qu'il arrive et rend le solde. */
  spend(n = 1, now = Date.now()): number {
    this.refill(now);
    this.tokens -= n;
    return this.tokens;
  }
  /** Retire `n` jetons seulement s'ils y sont. */
  allow(n = 1, now = Date.now()): boolean {
    this.refill(now);
    if (this.tokens < n) return false;
    this.tokens -= n;
    return true;
  }
  /** Millisecondes avant que le solde redevienne positif. */
  waitMs(): number { return this.tokens >= 0 ? 0 : Math.ceil(-this.tokens / this.rate * 1000); }
  /** Millisecondes avant de pouvoir retirer un jeton ; 0 si c'est possible tout de suite. Ne consomme rien. */
  readyMs(now = Date.now()): number { this.refill(now); return this.tokens >= 1 ? 0 : Math.ceil((1 - this.tokens) / this.rate * 1000); }
  /** Rend un jeton pris pour rien. */
  refund(): void { this.tokens = Math.min(this.burst, this.tokens + 1); }
  full(now = Date.now()): boolean { this.refill(now); return this.tokens >= this.burst; }
}

/** Un seau par clé (IP), oublié dès qu'il est de nouveau plein : aucune adresse n'est conservée plus que nécessaire. */
export class KeyedBuckets {
  private readonly map = new Map<string, Bucket>();
  private readonly rate: number;
  private readonly burst: number;
  constructor(ratePerSecond: number, burst: number) { this.rate = ratePerSecond; this.burst = burst; }
  get(key: string): Bucket {
    let b = this.map.get(key);
    if (!b) this.map.set(key, b = new Bucket(this.rate, this.burst));
    return b;
  }
  sweep(): void { for (const [k, b] of this.map) if (b.full()) this.map.delete(k); }
  get size(): number { return this.map.size; }
}
