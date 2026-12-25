/**
 * m09, la Plume qui n'a jamais raturé. Objet de mission : il ne va ni au trésor ni dans la fiche d'un héros.
 * Exposée dans la cour elfe, portée par un voleur qui rentre droit au palais, ou tombée à terre ; un Elfe qui la retrouve la rapporte.
 */
import { SHOP } from '../../content/index.ts';
import { addEffect, healUnit } from '../../systems/effects.ts';
import { setActivity } from '../../systems/heroThink.ts';
import { bCx, bCy } from '../../systems/stats.ts';
import { dist, distToBuilding } from '../../systems/spatial.ts';
import type { Building, Drop, Unit } from '../../types.ts';
import { ME, SEC, type Stage } from '../stage.ts';

export const QUILL = 'quill';
const FOE = 1;
/** On la prend à bout de bras ; un pas de trop dans la cour, ou un coup sur un mur elfe, et l'alarme sonne. */
const REACH = 1.9, ALARM = 4, NOISE = 9;
const NEVER = 1e9;
/** Secondes de calme avant que la cour se rendorme, et distance à laquelle un rôdeur l'en empêche. */
const CALM = 45, FAR = 22;

const lying = (k: Stage): Drop | undefined => k.w.s.drops.find((d) => d.item === QUILL);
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
  const p = k.spot(QUILL), d = lying(k), h = k.w.palace(FOE);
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
  const thief = k.unit('thief'), d = lying(k);
  if (k.idOf('thief') !== 0 && !thief) {
    // Tombé en route : la Plume reste où il est mort.
    k.cast('thief', 0); k.add('losses');
    lay(k, k.get('quill.x'), k.get('quill.y'));
    return;
  }
  if (thief) { run(k, thief); return; }
  if (!d || k.tick - d.at < 5) return;
  // Personne ne la rendra à sa place : le délai des objets ordinaires ne la concerne pas.
  if (k.tick - d.at > 60 * SEC) d.at = k.tick - 5;
  let best: Unit | undefined, far = Infinity;
  for (const u of k.w.near(d.x, d.y, REACH, near)) if (u.hero && dist(u.x, u.y, d.x, d.y) < far) { far = dist(u.x, u.y, d.x, d.y); best = u; }
  if (!best || (best.owner === ME && k.w.near(d.x, d.y, 4.5, near).some((u) => u.type === 'sum_treant' && u.owner === FOE))) return;
  const p = k.spot(QUILL);
  if (best.owner === FOE) {
    if (dist(d.x, d.y, p.x, p.y) < 3) return;
    k.w.s.drops = k.w.s.drops.filter((o) => o !== d);
    k.w.emit({ t: 'itemReturned', slot: FOE, item: QUILL, x: d.x, y: d.y });
    lay(k, p.x, p.y);
    return;
  }
  k.w.s.drops = k.w.s.drops.filter((o) => o !== d);
  k.cast('thief', best.id); k.add('grabs'); k.done('grab');
  k.w.emit({ t: 'itemGiven', slot: ME, item: QUILL, hero: best.id });
  k.w.speak(best, 'item', 1, true);
}
/** Le voleur ne pense plus qu'à rentrer, potion comprise. Toute la cour elfe ne pense plus qu'à lui. */
function run(k: Stage, u: Unit): void {
  const h = k.w.palace(ME);
  if (!h) return;
  k.set('quill.x', u.x); k.set('quill.y', u.y);
  k.mark('bring', { x: u.x, y: u.y }, u.id);
  if (u.inside !== 0) k.w.leave(u);
  const at = k.w.door(h, 1), o = u.hero!;
  setActivity(k.w, u, 'travel', 0, at.x, at.y);
  u.thinkAt = k.tick + SEC;
  // Légère comme une plume : le dos du voleur ne sent rien, et ses bottes non plus.
  if (k.tick % 10 === 0) { addEffect(k.w, u, 'haste', 0.25, 15, ME); addEffect(k.w, u, 'shield', 0.35, 15, ME); }
  if (o.potions > 0 && u.hp < u.maxHp * 0.45) { o.potions--; healUnit(k.w, u, u.maxHp * SHOP.potionHeal); }
  if (k.tick % 20 === 0) k.bounty(FOE, 'attack', u.x, u.y, u.id, 250);
}
