/** Brouillard de guerre par équipe. Seules les tuiles explorées sont sauvegardées ; le visible se recalcule depuis les sources. */

export interface SightSource { x: number; y: number; r: number }
interface TeamGrid { cells: Uint8Array; next: Uint8Array; revealed: boolean }
/** Bandes horizontales d'un disque : [dy, premier dx, longueur] par ligne. */
type Disc = Int16Array;

export class Vision {
  readonly w: number;
  readonly h: number;
  private readonly teams = new Map<number, TeamGrid>();
  private readonly discs = new Map<number, Disc>();
  private ver = 0;

  constructor(w: number, h: number, teams: readonly number[]) {
    this.w = w; this.h = h;
    for (const t of teams) {
      if (!this.teams.has(t)) this.teams.set(t, { cells: new Uint8Array(w * h), next: new Uint8Array(w * h), revealed: false });
    }
  }

  /** Incrémenté seulement quand une grille change vraiment. */
  get version(): number { return this.ver; }

  /** Grille de l'équipe : 0 inexploré, 1 exploré, 2 visible. À ne pas modifier ; relire après chaque `update`. */
  grid(team: number): Uint8Array { return this.team(team).cells; }

  /** Recalcule le visible à partir de zéro : ce qui n'est plus vu repasse de 2 à 1. */
  update(team: number, sources: readonly SightSource[]): void {
    const t = this.team(team);
    if (t.revealed) return;
    const { cells, next } = t, { w, h } = this;
    for (let i = 0; i < cells.length; i++) next[i] = cells[i] === 0 ? 0 : 1;
    for (const s of sources) {
      if (!(s.r > 0)) continue;
      // Position arrondie à la demi-tuile : centre d'unité ou centre d'un bâtiment de taille paire.
      const qx = Math.round(s.x * 2), qy = Math.round(s.y * 2);
      const disc = this.disc(s.r, qx & 1, qy & 1);
      const bx = qx >> 1, by = qy >> 1;
      for (let i = 0; i < disc.length; i += 3) {
        const y = by + disc[i]!;
        if (y < 0 || y >= h) continue;
        const x0 = Math.max(0, bx + disc[i + 1]!), x1 = Math.min(w, bx + disc[i + 1]! + disc[i + 2]!);
        for (let p = y * w + x0, end = y * w + x1; p < end; p++) next[p] = 2;
      }
    }
    let changed = false;
    for (let i = 0; i < cells.length; i++) if (cells[i] !== next[i]) { changed = true; break; }
    if (!changed) return;
    cells.set(next);
    this.ver++;
  }

  /** Carte entièrement visible, définitivement (brouillard désactivé, spectateur). */
  revealAll(team: number): void {
    const t = this.team(team);
    if (t.revealed) return;
    t.revealed = true;
    t.cells.fill(2);
    this.ver++;
  }

  /** Tuiles explorées ou visibles, en [valeur, longueur, ...]. */
  exploredRle(team: number): number[] {
    const { cells } = this.team(team);
    const out: number[] = [];
    let v = cells[0] === 0 ? 0 : 1, n = 0;
    for (let i = 0; i < cells.length; i++) {
      const c = cells[i] === 0 ? 0 : 1;
      if (c === v) { n++; continue; }
      out.push(v, n);
      v = c; n = 1;
    }
    out.push(v, n);
    return out;
  }

  /** Restaure l'exploré ; appeler ensuite `update` pour retrouver le visible. */
  loadExplored(team: number, rle: readonly number[]): void {
    const t = this.team(team);
    let p = 0;
    t.cells.fill(0);
    for (let i = 0; i + 1 < rle.length; i += 2) {
      const n = Math.max(0, rle[i + 1]!);
      if (rle[i] !== 0) t.cells.fill(1, p, Math.min(t.cells.length, p + n));
      p += n;
    }
    if (t.revealed) t.cells.fill(2);
    this.ver++;
  }

  private team(team: number): TeamGrid {
    const t = this.teams.get(team);
    if (!t) throw new Error(`équipe inconnue : ${team}`);
    return t;
  }

  /** Disque de rayon r centré au milieu d'une tuile (parité 1) ou sur un coin (parité 0) ; calculé une fois par rayon. */
  private disc(r: number, ox: number, oy: number): Disc {
    const q = Math.round(r * 8), key = q * 4 + ox * 2 + oy;
    let d = this.discs.get(key);
    if (d) return d;
    const rr = q / 8, r2 = rr * rr, m = Math.ceil(rr) + 1, rows: number[] = [];
    for (let dy = -m; dy <= m; dy++) {
      let first = 0, len = 0;
      for (let dx = -m; dx <= m; dx++) {
        const ex = dx + 0.5 - ox / 2, ey = dy + 0.5 - oy / 2;
        if (ex * ex + ey * ey > r2) continue;
        if (len === 0) first = dx;
        len++;
      }
      if (len > 0) rows.push(dy, first, len);
    }
    d = Int16Array.from(rows);
    this.discs.set(key, d);
    return d;
  }
}
