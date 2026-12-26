/**
 * Un sujet visuel précis pour CHAQUE image du catalogue, plus les consignes communes.
 *   npx tsx tools/assets/prompts.ts [--only motif]   → affiche les consignes complètes
 */
import { CATALOG, type SpriteSpec } from '../../src/assets/catalog.ts';
import { DOCTRINES, UNITS } from '../../src/sim/content/index.ts';
import { RACES, type BiomeId, type RaceId } from '../../src/sim/types.ts';
import { isMain, matcher, parseArgs } from './config.ts';
import { BUILDING_SUBJECTS } from './prompts/buildings.ts';
import { BLANK, CAMPAIGN_MAP, CAMPAIGN_MAP_2, CAST_SUBJECTS, EDICT_ICONS, edictGround, INK, ITEM_ICONS, MISSION_SCENES } from './prompts/legends.ts';
import { ADVISOR_SUBJECTS, COMMON_SUBJECTS, DECOR_SUBJECTS, EMBLEM_SUBJECTS, groundSubject, PAPER_SUBJECT, PARCHMENT_SUBJECT, RESEARCH_ICONS, SCENE_SUBJECTS, SPELL_ICONS, SYMBOL_ICONS } from './prompts/scenery.ts';
import { BEAST_VIEW, BIOME_STYLE, BUILDING_VIEW, CRAFT, CUTOUT, FULL_FRAME, NO_TEAM, PROP_VIEW, RACE_STYLE, TEAM, UNIT_VIEW } from './prompts/style.ts';
import { UNIT_SUBJECTS } from './prompts/units.ts';

/** Les 14 proportions acceptées par le modèle. */
const ASPECTS = { '1:1': 1, '3:2': 1.5, '2:3': 2 / 3, '3:4': 0.75, '4:3': 4 / 3, '4:5': 0.8, '5:4': 1.25, '9:16': 9 / 16, '16:9': 16 / 9, '21:9': 21 / 9, '1:4': 0.25, '4:1': 4, '1:8': 0.125, '8:1': 8 } as const;
export type Aspect = keyof typeof ASPECTS;
export const nearestAspect = (a: number): Aspect =>
  (Object.keys(ASPECTS) as Aspect[]).reduce((x, y) => (Math.abs(Math.log(ASPECTS[y] / a)) < Math.abs(Math.log(ASPECTS[x] / a)) ? y : x));

export interface ImagePrompt {
  id: string;
  text: string;
  aspect: Aspect;
  background: 'TRANSPARENT' | 'OPAQUE';
  race: RaceId | null;
  /** Image à fournir en modèle (même bâtiment au niveau inférieur, même personnage au repos). */
  ref: string | null;
}

const missing = (id: string): never => { throw new Error(`Pas de sujet pour ${id} : à écrire dans tools/assets/prompts/`); };
const join = (...p: (string | null | false | undefined)[]): string => p.filter(Boolean).join('\n');

type Body = Pick<ImagePrompt, 'text' | 'ref'>;
const bare = (t: string): string => t.replace(/\.$/, '');
const SAME = 'Keep exactly the same design, camera angle, paper colours, proportions and level of simplicity';

function building(s: SpriteSpec): Body {
  const m = /^b\/(.+)_(\d)$/.exec(s.id) ?? missing(s.id), type = m[1]!, level = Number(m[2]);
  const levels = BUILDING_SUBJECTS[type] ?? missing(s.id);
  if (level > levels.length) missing(s.id);
  // Tous les niveaux partent de l'image du niveau 1 : deux vagues suffisent, et l'air de famille est garanti.
  const subject = level === 1 ? `Subject: ${levels[0]}`
    : `Subject: the larger upgraded version of the building in the first reference image (${bare(levels[0])}). ${SAME} so that both clearly read as the same building, and add: ${levels.slice(1, level).join('; ')}.`;
  return { ref: level === 1 ? null : `b/${type}_1`, text: join(CRAFT, subject, s.race && RACE_STYLE[s.race], BUILDING_VIEW, s.team ? TEAM : NO_TEAM, CUTOUT) };
}
function unit(s: SpriteSpec): Body {
  const atk = s.id.endsWith('_atk'), type = s.id.slice(2).replace(/_atk$/, ''), subject = UNIT_SUBJECTS[type] ?? missing(s.id);
  if (atk && !subject[1]) missing(s.id);
  const line = atk
    ? `Subject: the very same character as in the first reference image (${bare(subject[0])}), now attacking: ${subject[1]}. ${SAME}, same size, still facing right, feet on the same level.`
    : `Subject: ${subject[0]} Relaxed standing pose.`;
  const base = UNITS[type]?.role === 'monster' || type === 'sum_whelp' ? BEAST_VIEW : UNIT_VIEW;
  const view = subject[0].includes('no eyes') ? base.replace(' dot eyes,', '') : base;
  // Rature a été peinte en buste d'abord : la voici en pied.
  if (type === 'npc_rature') return { ref: 'p/rature', text: join(CRAFT, `Subject: the very same character as in the first reference image, now shown full body: ${bare(subject[0])}. Same face, same costume, same paper colours.`, INK, view, NO_TEAM, CUTOUT) };
  return { ref: atk ? `u/${type}` : null, text: join(CRAFT, line, s.race && RACE_STYLE[s.race], view, s.team ? TEAM : NO_TEAM, CUTOUT) };
}
/** Le portrait d'un personnage déjà dessiné en pied part de cette image, comme ceux des héros. */
const castRef = (name: string): string | null => (name !== 'rature' && UNIT_SUBJECTS[`npc_${name}`] ? `u/npc_${name}` : null);
function other(s: SpriteSpec): string {
  const [zone, name] = s.id.split('/') as [string, string];
  const [, b, part] = /^(meadow|snow|desert|swamp)_(\w+)$/.exec(name) ?? [], biome = b as BiomeId | undefined;
  if (s.kind === 'decor') {
    const subject = COMMON_SUBJECTS[s.id] ?? (biome ? DECOR_SUBJECTS[biome][part as keyof (typeof DECOR_SUBJECTS)['meadow']] : undefined) ?? missing(s.id);
    return join(CRAFT, `Subject: ${subject}.`, biome && BIOME_STYLE[biome], PROP_VIEW, s.team ? TEAM : NO_TEAM, CUTOUT);
  }
  if (s.kind === 'texture') {
    const subject = name === 'paper' ? PAPER_SUBJECT : name === 'parchment' ? PARCHMENT_SUBJECT : biome ? groundSubject(biome, part as Parameters<typeof groundSubject>[1]) : missing(s.id);
    return join(`Seamless tileable flat ground texture for a cut-paper board game, seen exactly from above: ${subject}.`, 'Real coloured construction paper, crisp scissor-cut edges, tiny hard shadows, subtle grain. Very low contrast, very calm, mostly empty, uniform density over the whole square so that repetition is not noticeable, flat even lighting without vignette, no large or unique feature, no object, no drawn outline.', NO_TEAM, FULL_FRAME);
  }
  if (s.kind === 'icon') {
    const edict = name.startsWith('edict_') ? DOCTRINES[name.slice(6)] : undefined;
    if (edict) {
      const motif = EDICT_ICONS[edict.id] ?? missing(s.id);
      // Fond décrit à part et mot pour mot : les 48 icônes doivent se lire comme un seul jeu de cartes.
      return join(CRAFT, `Subject: square game icon. In the centre, ${motif}. One bold simple motif of 2 to 5 pieces, big, centred on the disc and standing out strongly against it, instantly recognisable at 48 pixels.`, edictGround(edict.race, edict.branch, edict.row === 3), NO_TEAM, FULL_FRAME);
    }
    const subject = (name.startsWith('item_') ? ITEM_ICONS[name.slice(5)] : name.startsWith('spell_') ? SPELL_ICONS[name.slice(6)] : name.startsWith('research_') ? RESEARCH_ICONS[name.slice(9)] : SYMBOL_ICONS[name]) ?? missing(s.id);
    const race = RACES.find((r) => name.startsWith(`spell_${r}_`));
    return s.cutout
      ? join(CRAFT, `Subject: game icon of ${subject}. One bold simple object, instantly recognisable at 32 pixels.`, NO_TEAM, CUTOUT)
      : join(CRAFT, `Subject: square game icon of ${subject}. One bold simple motif of 2 to 4 pieces in the central circle, instantly recognisable at 48 pixels, on one plain sheet of paper in a single muted dark colour that fills the whole square.`, race && RACE_STYLE[race], NO_TEAM, FULL_FRAME);
  }
  if (s.kind === 'portrait') {
    const cast = CAST_SUBJECTS[name];
    if (cast) return join(CRAFT, castRef(name) ? `Subject: the very same character as in the first reference image, closer: ${cast}. Same face, same costume, same paper colours. Facing slightly left, theatrical and comical, dot eyes.` : `Subject: ${cast}. Facing slightly left, theatrical and comical, dot eyes.`, name === 'rature' && INK, name === 'inspector' && BLANK, NO_TEAM, CUTOUT);
    const race = s.race ?? missing(s.id);
    if (name.endsWith('_advisor')) return join(CRAFT, `Subject: ${ADVISOR_SUBJECTS[race]}. Facing slightly left, theatrical and comical, dot eyes.`, RACE_STYLE[race], NO_TEAM, CUTOUT);
    const subject = (UNIT_SUBJECTS[name]?.[0] ?? missing(s.id)).replace(/ in magenta fabric/g, '');
    // Les portraits ne sont pas teintés : la couleur de royaume devient un rouge sceau neutre.
    return join(CRAFT, `Subject: head-and-shoulders portrait of the character in the first reference image (${bare(subject)}). Same face, same costume, same paper colours, looking slightly right, very expressive, on one plain sheet of paper in a muted tone of the kingdom that fills the whole square. Every fabric that is magenta in the reference image becomes dark seal red (#b3372b).`, RACE_STYLE[race], NO_TEAM, FULL_FRAME);
  }
  if (name === 'campaign') return join(CRAFT, `Subject: ${CAMPAIGN_MAP}.`, INK, NO_TEAM, FULL_FRAME);
  if (name === 'campaign2') return join(CRAFT, `Subject: ${CAMPAIGN_MAP_2}.`, BLANK, NO_TEAM, FULL_FRAME);
  const mission = MISSION_SCENES[name];
  if (mission) return join(CRAFT, `Wide scene: ${mission}. A few big overlapping paper layers give depth, large calm empty areas.`, s.race && RACE_STYLE[s.race], /\bink\b/.test(mission) && INK, /\beraser/.test(mission) && BLANK, NO_TEAM, FULL_FRAME);
  if (s.kind === 'scene') return join(CRAFT, `Wide scene: ${SCENE_SUBJECTS[name] ?? missing(s.id)}. A few big overlapping paper layers give depth, large calm empty areas.`, s.race && RACE_STYLE[s.race], NO_TEAM, FULL_FRAME);
  if (zone === 'ui' && name === 'logo') return join(CRAFT, 'Subject: a wide title ornament without any lettering: one big blank cream ribbon banner with folded ends and one simple gold paper crown on top. The ribbon stays perfectly empty.', NO_TEAM, CUTOUT);
  const r = RACES.find((x) => name === `emblem_${x}`) ?? missing(s.id);
  return join(CRAFT, `Subject: ${EMBLEM_SUBJECTS[r]}. Perfectly symmetrical front view.`, RACE_STYLE[r], TEAM, CUTOUT);
}

export function promptFor(s: SpriteSpec): ImagePrompt {
  const body = s.kind === 'building' ? building(s) : s.kind === 'unit' ? unit(s)
    : { text: other(s), ref: s.kind !== 'portrait' ? null : s.cutout ? castRef(s.id.slice(2)) : `u/${s.id.slice(2)}` };
  return { id: s.id, aspect: nearestAspect(s.aspect), background: s.cutout ? 'TRANSPARENT' : 'OPAQUE', race: s.race ?? null, ...body };
}
export const PROMPTS: readonly ImagePrompt[] = CATALOG.map(promptFor);

if (isMain(import.meta.url)) {
  const ok = matcher(parseArgs(process.argv.slice(2)).opt('only'));
  for (const p of PROMPTS) if (ok(p.id)) console.log(`── ${p.id}  [${p.aspect}, ${p.background}${p.ref ? `, modèle : ${p.ref}` : ''}]\n${p.text}\n`);
}
