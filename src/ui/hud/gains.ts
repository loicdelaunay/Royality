/** Ce qu'apporte une amélioration, en clair. Tout est lu dans les données du jeu : rien à tenir à jour quand l'équilibrage change. */
import { t } from '../../i18n/index.ts';
import { BUILD_MENU, BUILDINGS, DOCTRINES_BY_RACE, RESEARCH, RULES, SPELLS, SPELLS_BY_RACE, buildingId } from '../../sim/content/index.ts';
import type { ISim } from '../../sim/api.ts';
import type { BuildingTypeId, Slot } from '../../sim/types.ts';
import { edictsOpen } from './edicts.ts';
import { buildingName, researchName, spellName } from './names.ts';

/** Revenu réel par minute : les comptoirs nains rapportent davantage que la valeur de base. */
export function incomeOf(type: BuildingTypeId, level: number): number {
  const d = BUILDINGS[type], v = d?.income?.[level - 1] ?? 0;
  return d?.role === 'post' && d.race === 'dwarf' ? v * RULES.dwarfPostMultiplier : v;
}

/** Passer ce bâtiment au niveau `to` : ce qui se débloque, puis ce qui grandit, édits compris. */
export function upgradeGains(sim: ISim, slot: Slot, type: BuildingTypeId, to: number): string {
  const { race } = sim.player(slot), d = BUILDINGS[type];
  if (!d) return '';
  const opens: string[] = [], grows: string[] = [];
  if (d.role === 'palace') {
    const menu = BUILD_MENU.map((r) => BUILDINGS[buildingId(race, r)]!);
    opens.push(...menu.filter((b) => b.palace === to).map((b) => buildingName(b.id)));
    // Les paliers d'amélioration que ce palais autorise : presque toujours le même niveau, on les compte.
    const tiers = menu.flatMap((b) => b.upgrades.flatMap((u, i) => (u.palace === to ? [i + 2] : [])));
    const crowned = DOCTRINES_BY_RACE[race].some((e) => e.palace === to);
    if (crowned && edictsOpen(sim, slot)) opens.push(t('hud.gain.edicts', { n: to }));
    for (const n of new Set(tiers)) opens.push(t('hud.gain.next', { n, k: tiers.filter((x) => x === n).length }));
  } else if (d.role === 'sanctum') opens.push(...SPELLS_BY_RACE[race].filter((s) => SPELLS[s]!.sanctum === to).map(spellName));
  opens.push(...(d.research ?? []).filter((r) => RESEARCH[r]!.level === to).map(researchName));

  const room = d.capacity?.[to - 1], from = d.capacity?.[to - 2];
  const beds = d.recruits && !d.summit ? sim.realmMod(slot, 'capacity', d.recruits) : 0;
  if (room && from) grows.push(t('hud.gain.room', { n: room + beds, from: from + beds }));
  const more = Math.round((incomeOf(type, to) - incomeOf(type, to - 1)) * sim.realmMod(slot, 'income', d.role));
  if (more > 0) grows.push(t('hud.gain.income', { n: more }));
  const atk = d.attack?.[to - 1];
  const k = sim.realmMod(slot, 'towerDmg', d.role);
  if (atk) grows.push(t('hud.gain.damage', { v: `${Math.round(atk.min * k)}\u2013${Math.round(atk.max * k)}` }));
  if ((d.hp[to - 1] ?? 0) > (d.hp[to - 2] ?? 0)) grows.push(t('hud.gain.walls'));
  const list = grows.join(', ');
  return [opens.length ? `${t('hud.gain.unlocks', { list: opens.join(', ') })}.` : '', list ? `${list[0]!.toUpperCase()}${list.slice(1)}.` : ''].filter(Boolean).join(' ');
}
