/** Aiguillage : un identifiant du catalogue → un dessin dans le rectangle demandé. */
import { SPRITES, type SpriteSpec } from '../catalog.ts';
import { CREAM, RACE_CLOTH, SEAL, TEAM } from './color.ts';
import { biomeDecor, objects } from './decor.ts';
import { dwarfBuildings } from './dwarf.ts';
import { elfBuildings } from './elf.ts';
import { cutout } from './finish.ts';
import { drawTexture } from './groundTex.ts';
import { humanBuildings } from './human.ts';
import { emblem, iconArt } from './icons.ts';
import { lairs } from './lairs.ts';
import { logo } from './logo.ts';
import { Pen, type Ctx } from './pen.ts';
import { advisorPortrait, guestPortrait, heroPortrait } from './portraits.ts';
import { drawScene } from './scenes.ts';
import { sites } from './sites.ts';
import { undeadBuildings } from './undead.ts';
import { unitArt } from './units.ts';

type Paint = (p: Pen, g: Ctx, k: number) => void;
const RACE_BUILDINGS: Record<string, Record<string, (p: Pen, lv: number) => void>> = { human: humanBuildings, elf: elfBuildings, dwarf: dwarfBuildings, undead: undeadBuildings };

/**
 * Cadrage d'une unité : centre horizontal et échelle. Repos et attaque ont toujours la même échelle, mais à l'attaque
 * le corps recule pour laisser la place à l'arme.
 */
const FRAMES: Record<string, readonly [rest: number, attack: number, scale: number]> = {
  mon_rat: [94, 92, 0.9], mon_wolf: [95, 92, 0.86], mon_slime: [100, 97, 0.92], mon_spider: [100, 98, 0.94], mon_troll: [100, 94, 0.83], mon_golem: [100, 100, 0.87],
  mon_dragon: [95, 93, 0.86], mon_orc: [98, 74, 0.88], sum_golem: [100, 100, 0.87], sum_treant: [100, 100, 0.93], undead_banshee: [100, 100, 0.94], undead_deathknight: [97, 76, 0.91], elf_blade: [97, 72, 0.92], dwarf_breaker: [97, 74, 0.9],
  human_titan: [99, 91, 0.84], elf_titan: [98, 98, 0.88], dwarf_titan: [100, 90, 0.88], undead_titan: [102, 98, 0.8],
  blank_crumb: [104, 100, 0.92], blank_brush: [100, 82, 0.92], blank_eraser: [98, 96, 0.92], blank_boss: [100, 98, 0.95], npc_rature: [103, 96, 0.86],
  ink_blot: [100, 100, 0.92], ink_quill: [104, 82, 0.9], ink_scribe: [97, 74, 0.9], ink_boss: [100, 100, 0.93], leg_boar: [100, 104, 0.88], leg_owl: [100, 100, 0.86], leg_knight: [98, 70, 0.84], sum_whelp: [96, 94, 0.82],
};
function framing(type: string, atk: boolean): readonly [number, number] {
  if (type.endsWith('_caravan')) return [100, 0.94];
  const f = FRAMES[type] ?? [97, 78, 0.94];
  return [atk ? f[1] : f[0], f[2]];
}

const shrink = (p: Pen, s: SpriteSpec, fn: () => void): void => { const cx = 100 * s.aspect; p.at(cx, 187, 0.955, 0, () => p.at(-cx, -186, 1, 0, fn)); };

function painter(spec: SpriteSpec): Paint | null {
  const cut = spec.id.indexOf('/'), kind = spec.id.slice(0, cut), name = spec.id.slice(cut + 1), i = name.indexOf('_');
  switch (kind) {
    case 'b': {
      const lv = Number(name.slice(-1)), type = name.slice(0, -2);
      const f = type.startsWith('quest_') || type === 'lair_inkwell' ? sites[type.split('_')[1]!] : type.startsWith('lair_') ? lairs[type.slice(5)] : RACE_BUILDINGS[type.slice(0, i)]?.[type.slice(i + 1)];
      // Un peu de marge pour que le liseré ne soit jamais coupé par le cadre.
      return f ? (p) => shrink(p, spec, () => f(p, lv)) : null;
    }
    case 'u': {
      const atk = name.endsWith('_atk'), type = atk ? name.slice(0, -4) : name, f = unitArt[type], [cx, k] = framing(type, atk);
      return f ? (p) => p.at(cx, 188, k, 0, () => p.at(-100, -188, 1, 0, () => f(p, atk))) : null;
    }
    case 'd': { const f = objects[name] ?? biomeDecor[name.slice(0, i)]?.[name.slice(i + 1)]; return f ? (p) => shrink(p, spec, () => f(p)) : null; }
    case 'i': return iconArt(name);
    case 'p': { const race = spec.race; if (!race) return (p) => guestPortrait(p, name); return name.endsWith('_advisor') ? (p) => advisorPortrait(p, race) : (p) => heroPortrait(p, name, race); }
    case 'ui': { const race = spec.race; return name === 'logo' ? logo : race ? (p) => emblem(p, race) : null; }
    default: return null;
  }
}
/** Image inconnue : une étiquette de papier vierge, jamais un trou. */
const blank: Paint = (p) => { p.poly([30, 40, 170, 34, 174, 164, 26, 168], CREAM, { light: 0.8 }); p.ell(100, 100, 30, 30, SEAL); };

const INK: Record<SpriteSpec['kind'], number> = { building: 2.1, unit: 2.6, decor: 2.4, icon: 3, portrait: 1.9, texture: 0, scene: 0, ui: 2.4 };
const BORDER: Record<SpriteSpec['kind'], number> = { building: 5.4, unit: 5.6, decor: 5, icon: 6.5, portrait: 5, texture: 0, scene: 0, ui: 5.5 };

/** Dessine l'image `id` dans le rectangle (x, y, w, h) en pixels. Toujours le même résultat pour un même id et une même taille. */
export function drawSprite(out: Ctx, id: string, x: number, y: number, w: number, h: number, fine = false): void {
  const spec = SPRITES[id];
  if (spec?.kind === 'texture') { drawTexture(out, id, w); return; }
  if (spec?.kind === 'scene' && drawScene(out, id, w)) return;
  const fn = (spec && painter(spec)) ?? blank, kind = spec?.kind ?? 'icon', k = h / 200;
  // Pastilles et cartons portent déjà leur bord de papier.
  const border = spec && !spec.cutout ? 0.9 : BORDER[kind];
  const cloth = spec && !spec.team && spec.race ? RACE_CLOTH[spec.race] : spec?.team === false ? SEAL : TEAM;
  cutout(out, x, y, w, h, { border: border * k, seed: id, fine }, (g) => { g.setTransform(k, 0, 0, k, 0, 0); fn(new Pen(g, id, { ink: INK[kind], cloth }), g, k); });
}
