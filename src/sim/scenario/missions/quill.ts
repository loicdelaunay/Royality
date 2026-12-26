/**
 * m09, la Plume qui n'a jamais raturé : objet de mission (carry.ts), exposé dans une cour elfe qui dort d'un œil.
 * Un voleur la porte droit au palais ; tombée à terre, un Elfe qui la retrouve la remet sous vitrine.
 */
import { setActivity } from '../../systems/heroThink.ts';
import { bCx, bCy } from '../../systems/stats.ts';
import { dist, distToBuilding } from '../../systems/spatial.ts';
import type { Building, Unit } from '../../types.ts';
import { ME, SEC, type Stage } from '../stage.ts';
import { homeward, lying, pickUp, spilt, take, taker } from './carry.ts';

export const QUILL = 'quill';
const FOE = 1;
/** Un pas de trop dans la cour, ou un coup sur un mur elfe, et l'alarme sonne. */
const ALARM = 4, NOISE = 9;
const NEVER = 1e9;
/** Secondes de calme avant que la cour se rendorme, et distance à laquelle un rôdeur l'en empêche. */
const CALM = 45, FAR = 22;

function lay(k: Stage, x: number, y: number): void {
  const d = k.drop(QUILL, { x, y });
  k.mark('grab', d); k.mark('bring', d);
}
/** Installe la vitrine et endort la cour. */
export function layQuill(k: Stage): void {
  const p = k.spot(QUILL);
  lay(k, p.x, p.y);
  k.reveal(p, 5);
  // La vitrine ne dort que d'un œil : une tour, et deux sylvains en faction. Tant qu'ils y sont, on ne touche à rien.
  const t = k.raise(FOE, 'tower', p.x + 3.5, p.y - 2);
  for (const side of [-2, 2]) {
    const f = k.w.grid.nearestFree(p.x + side, p.y + 3) ?? p, u = k.w.addUnit('sum_treant', FOE, f.x + 0.5, f.y + 0.5, t.id);
    u.activity = 'idle';
  }
  for (const u of k.enroll(FOE, [['guild1', 3, 3], ['guild2', 2, 3]])) tuck(k, u);
  k.rouse(FOE, false);
}
/** La sieste : à l'intérieur de sa guilde, jusqu'à nouvel ordre. */
function tuck(k: Stage, u: Unit): void {
  const b = k.w.buildings.get(u.home) ?? k.w.palace(FOE);
  if (!b) return;
  k.w.placeAt(u, bCx(b), bCy(b));
  u.inside = b.id; u.activity = 'goHome'; u.target = 0; u.thinkAt = NEVER;
}
function ring(k: Stage): void {
  k.set('alarm', k.tick); k.add('alarms'); k.set('calm', 0);
  k.rouse(FOE, true);
  k.w.player(FOE).gold = Math.min(k.w.player(FOE).gold, 600);
  for (const [i, u] of k.heroes(FOE).entries()) if (u.thinkAt >= NEVER) u.thinkAt = k.tick + SEC * (3 + (i * 5) % 17);
}
/** La Plume est rentrée et personne ne rôde : la cour se rendort. Un second essai reste possible. */
function lull(k: Stage): void {
  const p = k.spot(QUILL), d = lying(k, QUILL), h = k.w.palace(FOE);
  if (!h) return;
  if (k.get('alarm') > 0) {
    const home = d !== undefined && dist(d.x, d.y, p.x, p.y) < 3, prowl = k.w.own(ME).some((u) => u.hero && u.hp > 0 && (dist(u.x, u.y, p.x, p.y) < FAR || distToBuilding(u.x, u.y, h) < FAR));
    if (k.add('calm', home && !prowl ? 1 : -k.get('calm')) < CALM) return;
    k.set('alarm', 0); k.rouse(FOE, false);
  }
  // Heure du coucher : chacun rentre, et s'endort sitôt la porte passée.
  for (const u of k.heroes(FOE)) {
    if (u.inside !== 0) { if (u.thinkAt < NEVER) tuck(k, u); } else if (k.w.buildings.has(u.home) && k.tick - u.hurtAt > 50) { setActivity(k.w, u, 'goHome', u.home); u.thinkAt = k.tick + 2 * SEC; }
  }
}

const near: Unit[] = [];
function alarmed(k: Stage): boolean {
  const p = k.spot(QUILL), prowlers = k.w.own(ME).filter((u) => u.hero && u.inside === 0 && u.hp > 0);
  // Un raid de monstres ne réveille personne : les Elfes ont l'habitude.
  return prowlers.some((u) => dist(u.x, u.y, p.x, p.y) < ALARM)
    || k.w.ownBuildings(FOE).some((b: Building) => k.tick - b.hurtAt < 5 && prowlers.some((u) => u.target === b.id && distToBuilding(u.x, u.y, b) < NOISE));
}
export function carry(k: Stage): void {
  if (k.get('alarm') === 0 && k.tick % 5 === 0 && alarmed(k)) ring(k);
  if (k.tick % SEC === 0) lull(k);
  const thief = k.unit('thief'), fallen = spilt(k, QUILL, 'thief');
  if (fallen) { k.add('losses'); k.mark('grab', fallen); k.mark('bring', fallen); return; }
  if (thief) { run(k, thief); return; }
  const d = lying(k, QUILL), best = d && taker(k, d);
  if (!d || !best || (best.owner === ME && k.w.near(d.x, d.y, 4.5, near).some((u) => u.type === 'sum_treant' && u.owner === FOE))) return;
  const p = k.spot(QUILL);
  if (best.owner === FOE) {
    if (dist(d.x, d.y, p.x, p.y) < 3) return;
    pickUp(k, d);
    k.w.emit({ t: 'itemReturned', slot: FOE, item: QUILL, x: d.x, y: d.y });
    lay(k, p.x, p.y);
    return;
  }
  take(k, d, best, 'thief');
  k.add('grabs'); k.done('grab');
}
/** Le voleur file, et toute la cour elfe ne pense plus qu'à lui. */
function run(k: Stage, u: Unit): void {
  homeward(k, u, QUILL);
  k.mark('bring', { x: u.x, y: u.y }, u.id);
  if (k.tick % 20 === 0) k.bounty(FOE, 'attack', u.x, u.y, u.id, 250);
}
