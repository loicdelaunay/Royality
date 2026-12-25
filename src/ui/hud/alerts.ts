/**
 * File d'alertes du conseiller. Une bataille produit des dizaines d'événements : on regroupe ce qui se répète au même
 * endroit, et on espace les annonces pour qu'elles restent lisibles. Pur (l'heure est fournie), donc testable.
 */
import type { AlertKind } from '../../sim/types.ts';

/** Deux lignes ne viennent pas d'une alerte de la sim : le mot d'accueil, et la perte d'un bâtiment. */
export type LineKind = AlertKind | 'welcome' | 'buildingLost';
export interface Alert {
  id: number;
  kind: LineKind;
  x: number; y: number;
  /** Sujets regroupés (nom du héros, type du bâtiment…), du plus ancien au plus récent. */
  refs: string[];
  /** Nombre d'événements regroupés. */
  count: number;
  /** Tirage de la réplique, stable pendant la vie de l'annonce. */
  variant: number;
  at: number;
  until: number;
  urgent: boolean;
  /** La voix a déjà dit cette ligne. */
  spoken: boolean;
}

const URGENT: ReadonlySet<LineKind> = new Set<LineKind>(['palaceAttacked', 'buildingAttacked', 'buildingLost', 'monsterRaid', 'allyAttacked', 'itemDropped']);
/** Annonces de routine : elles cèdent la place dès qu'il y a la queue. */
const MINOR: ReadonlySet<LineKind> = new Set<LineKind>(['recruitDone', 'buildDone', 'flagDone', 'enemySighted', 'notEnoughGold', 'upgradeDone']);

export const ALERT_RULES = {
  /** Même nature et proche : on ajoute au compteur au lieu d'empiler. */
  groupMs: 14000, groupDist: 12,
  gapMs: 1100, urgentGapMs: 250,
  lifeMs: 7000, urgentLifeMs: 9000,
  waitingMax: 6, staleMs: 12000,
} as const;

const near = (a: { x: number; y: number }, b: { x: number; y: number }): boolean =>
  Math.abs(a.x - b.x) <= ALERT_RULES.groupDist && Math.abs(a.y - b.y) <= ALERT_RULES.groupDist;

export class AlertQueue {
  shown: Alert[] = [];
  /** Dernière annonce localisée, pour la touche Espace. */
  last: { x: number; y: number } | null = null;
  private waiting: Alert[] = [];
  /** Annonces récemment retirées : une attaque qui continue ne doit pas repartir de zéro toutes les 9 s. */
  private recent: Alert[] = [];
  private nextId = 1;
  private lastShownAt = -1e9;
  private readonly max: () => number;
  constructor(max: () => number) { this.max = max; }

  push(e: { kind: LineKind; x: number; y: number; ref: string }, now: number): void {
    if (e.x > 0 || e.y > 0) this.last = { x: e.x, y: e.y };
    const same = (a: Alert): boolean => a.kind === e.kind && now - a.at < ALERT_RULES.groupMs && near(a, e);
    const live = this.shown.find(same) ?? this.waiting.find(same);
    if (live) {
      live.count++; live.x = e.x; live.y = e.y; live.at = now;
      if (!live.refs.includes(e.ref)) live.refs = [...live.refs, e.ref].slice(-6);
      if (this.shown.includes(live)) live.until = Math.max(live.until, now + 3500);
      return;
    }
    const old = this.recent.find(same);
    if (old) { old.at = now; old.count++; if (URGENT.has(e.kind)) return; }
    const urgent = URGENT.has(e.kind);
    const a: Alert = { id: this.nextId++, kind: e.kind, x: e.x, y: e.y, refs: [e.ref], count: 1, variant: this.nextId * 7 + Math.floor(now) % 5, at: now, until: 0, urgent, spoken: false };
    if (urgent) this.waiting.unshift(a); else this.waiting.push(a);
    if (this.waiting.length > ALERT_RULES.waitingMax) {
      const drop = this.waiting.findIndex((w) => MINOR.has(w.kind));
      this.waiting.splice(drop >= 0 ? drop : this.waiting.length - 1, 1);
    }
  }

  /** Fait vivre la file. Rend true si l'affichage a changé. */
  update(now: number): boolean {
    let changed = false;
    const gone = this.shown.filter((a) => a.until <= now);
    if (gone.length) { this.retire(gone); changed = true; }
    this.waiting = this.waiting.filter((a) => a.urgent || now - a.at < ALERT_RULES.staleMs);
    this.recent = this.recent.filter((a) => now - a.at < ALERT_RULES.groupMs);
    const next = this.waiting[0];
    if (!next || now - this.lastShownAt < (next.urgent ? ALERT_RULES.urgentGapMs : ALERT_RULES.gapMs)) return changed;
    if (this.shown.length >= this.max()) {
      // Une urgence chasse la plus ancienne annonce de routine.
      const i = next.urgent ? this.shown.findIndex((a) => !a.urgent) : -1;
      if (i < 0) return changed;
      this.retire([this.shown[i]!]);
    }
    this.waiting.shift();
    next.at = now;
    next.until = now + (next.urgent ? ALERT_RULES.urgentLifeMs : ALERT_RULES.lifeMs);
    this.lastShownAt = now;
    this.shown = [...this.shown, next];
    return true;
  }

  dismiss(id: number): void { this.retire(this.shown.filter((a) => a.id === id)); }
  clear(): void { this.shown = []; this.waiting = []; this.recent = []; }

  private retire(list: readonly Alert[]): void {
    this.recent.push(...list);
    this.shown = this.shown.filter((a) => !list.includes(a));
  }
}
