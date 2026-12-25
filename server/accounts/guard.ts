/**
 * Freins contre les robots, en mémoire vive seulement. Tout se compte par réseau (networkOf) ; le compte visé ne sert qu'à durcir
 * ces compteurs, jamais à refuser tout le monde : un inconnu ne peut pas interdire à un joueur l'accès à son propre compte.
 */
import { KeyedBuckets, type Bucket } from '../limits.ts';
import { ApiError } from './http.ts';
import type { Rate, Tuning } from './tuning.ts';

const make = (r: Rate): KeyedBuckets => new KeyedBuckets(r.rate, r.burst);
/** Prend un jeton dans chaque seau, ou dans aucun. Rend de quoi les rendre. */
function take(buckets: readonly Bucket[]): () => void {
  const wait = Math.max(...buckets.map((b) => b.readyMs()));
  if (wait > 0) throw new ApiError('slowDown', 429, Math.ceil(wait / 1000));
  for (const b of buckets) b.allow();
  return () => { for (const b of buckets) b.refund(); };
}

export class Guard {
  private readonly calls; private readonly works; private readonly fails; private readonly pairs; private readonly pairsHot;
  private readonly aimed; private readonly births; private readonly writes;
  constructor(t: Tuning) {
    this.calls = make(t.calls); this.works = make(t.work); this.fails = make(t.fails); this.pairs = make(t.pair); this.pairsHot = make(t.pairHot);
    this.aimed = make(t.aimed); this.births = make(t.births); this.writes = make(t.writes);
  }
  call(net: string): void { take([this.calls.get(net)]); }
  work(net: string): void { take([this.works.get(net)]); }
  birth(net: string): () => void { return take([this.births.get(net)]); }
  write(account: number): void { take([this.writes.get(String(account))]); }
  /** Pseudo déjà pris : compté comme un essai raté, sinon la création dirait qui a un compte, à la chaîne. */
  probe(net: string): void { take([this.fails.get(net)]); }
  /**
   * Essai de mot de passe ou de code. Le jeton est pris AVANT le calcul (des essais simultanés ne se glissent pas dessous) et rendu par
   * la fonction renvoyée si l'essai était bon. `target` : pseudo visé, qu'il existe ou non, pour que la réponse soit la même.
   */
  attempt(net: string, target: string): () => void {
    const pair = `${target}|${net}`, aimed = this.aimed.get(target), hot = this.pairsHot.get(pair);
    const strict = aimed.readyMs() > 0;
    const back = take([this.fails.get(net), this.pairs.get(pair), ...(strict ? [hot] : [])]);
    const extra = [aimed, ...(strict ? [] : [hot])].filter((b) => b.allow());
    return () => { back(); for (const b of extra) b.refund(); };
  }
  sweep(): void { for (const k of [this.calls, this.works, this.fails, this.pairs, this.pairsHot, this.aimed, this.births, this.writes]) k.sweep(); }
}
