/** Parcours de grille utilisés pendant la génération : Dijkstra à 8 directions sans coupe de coin, zones reliées. */

export interface Flood { cost: Int32Array; from: Int32Array }

/** File à seaux circulaire : tous les pas coûtent moins de SLOTS, donc un seau par coût modulo SLOTS suffit. */
const SLOTS = 256;

/**
 * Coût minimal depuis les tuiles `starts`. `enter(i)` = coût orthogonal d'entrée (1 à 180), <= 0 si interdite ; le bord
 * de la carte est toujours interdit. -1 = jamais atteinte. `until` : s'arrêter une fois cette tuile atteinte.
 */
export function flood(size: number, starts: readonly number[], enter: (i: number) => number, until = -1): Flood {
  const n = size * size, cost = new Int32Array(n).fill(-1), from = new Int32Array(n).fill(-1), done = new Uint8Array(n);
  const step = new Uint8Array(n), diag = new Uint8Array(n);
  for (let y = 1; y < size - 1; y++) {
    for (let i = y * size + 1, end = i + size - 2; i < end; i++) {
      const s = enter(i);
      if (s > 0) { step[i] = s; diag[i] = Math.round(s * 1.4); }
    }
  }
  const head = new Int32Array(SLOTS).fill(-1);
  let node = new Int32Array(n * 2), next = new Int32Array(n * 2), used = 0, waiting = 0;
  const put = (i: number, c: number): void => {
    if (used === node.length) {
      const a = new Int32Array(used * 2), b = new Int32Array(used * 2);
      a.set(node); b.set(next); node = a; next = b;
    }
    node[used] = i; next[used] = head[c & 255]!; head[c & 255] = used++;
    waiting++;
  };
  const relax = (i: number, j: number, c: number): void => {
    if (cost[j] === -1 || c < cost[j]!) { cost[j] = c; from[j] = i; put(j, c); }
  };
  for (const i of starts) { cost[i] = 0; put(i, 0); }
  for (let c = 0; waiting > 0; c++) {
    for (let e = head[c & 255]!; e >= 0; e = head[c & 255]!) {
      head[c & 255] = next[e]!;
      waiting--;
      const i = node[e]!;
      if (done[i]) continue;
      if (i === until) return { cost, from };
      done[i] = 1;
      const r = step[i + 1]!, l = step[i - 1]!, d = step[i + size]!, u = step[i - size]!;
      if (r) relax(i, i + 1, c + r);
      if (l) relax(i, i - 1, c + l);
      if (d) relax(i, i + size, c + d);
      if (u) relax(i, i - size, c + u);
      if (d && r && step[i + size + 1]) relax(i, i + size + 1, c + diag[i + size + 1]!);
      if (d && l && step[i + size - 1]) relax(i, i + size - 1, c + diag[i + size - 1]!);
      if (u && r && step[i - size + 1]) relax(i, i - size + 1, c + diag[i - size + 1]!);
      if (u && l && step[i - size - 1]) relax(i, i - size - 1, c + diag[i - size - 1]!);
    }
  }
  return { cost, from };
}

/** Zones reliées (4 voisins) de tuiles de même clé ; clé 0 = hors sujet. Étiquette par tuile et taille par étiquette. */
export function areas(size: number, keyOf: (i: number) => number): { label: Int32Array; sizes: number[] } {
  const n = size * size, label = new Int32Array(n), queue = new Int32Array(n), key = new Uint8Array(n), sizes = [0];
  for (let i = 0; i < n; i++) key[i] = keyOf(i);
  for (let i = 0; i < n; i++) {
    const k = key[i]!;
    if (k === 0 || label[i] !== 0) continue;
    const id = sizes.length;
    let head = 0, tail = 1;
    label[i] = id; queue[0] = i;
    while (head < tail) {
      const p = queue[head++]!, x = p % size;
      if (x > 0 && label[p - 1] === 0 && key[p - 1] === k) { label[p - 1] = id; queue[tail++] = p - 1; }
      if (x < size - 1 && label[p + 1] === 0 && key[p + 1] === k) { label[p + 1] = id; queue[tail++] = p + 1; }
      if (p >= size && label[p - size] === 0 && key[p - size] === k) { label[p - size] = id; queue[tail++] = p - size; }
      if (p < n - size && label[p + size] === 0 && key[p + size] === k) { label[p + size] = id; queue[tail++] = p + size; }
    }
    sizes.push(tail);
  }
  return { label, sizes };
}
