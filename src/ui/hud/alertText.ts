/** Qui, quoi : la ligne sobre sous la réplique du conseiller, tirée du sujet de l'alerte (`ref`). */
import { t } from '../../i18n/index.ts';
import type { ISim } from '../../sim/api.ts';
import type { Slot } from '../../sim/types.ts';
import type { LineKind } from './alerts.ts';
import { buildingName, edictName, itemName, researchName, unitName } from './names.ts';

function subject(sim: ISim, slot: Slot, kind: LineKind, ref: string): string {
  switch (kind) {
    case 'heroDied': {
      const d = sim.player(slot).dead.find((x) => x.hero.name === ref);
      return d ? t('hud.alert.hero', { name: ref, n: d.hero.level }) : ref;
    }
    case 'resurrectDone': return ref;
    case 'buildDone': case 'upgradeDone': case 'buildingAttacked': case 'buildingLost': case 'allyAttacked': case 'monsterRaid': return buildingName(ref);
    case 'recruitDone': case 'enemySighted': return unitName(ref);
    case 'researchDone': return researchName(ref);
    case 'flagDone': return t(`hud.flags.${ref}`);
    case 'edictDone': return edictName(ref);
    case 'itemGained': case 'itemDropped': return itemName(ref);
    case 'questStarted': case 'questLost': return t(`hud.quest.${ref}`);
    case 'gift': return sim.state.players[Number(ref)]?.name ?? '';
    // Le palais, le percepteur, le trésor : la réplique dit déjà tout.
    default: return '';
  }
}
/** Au plus trois sujets : au-delà, une bataille ferait un paragraphe. */
export function alertDetail(sim: ISim, slot: Slot, a: { kind: LineKind; refs: readonly string[] }): string {
  const names = [...new Set(a.refs.map((r) => (r ? subject(sim, slot, a.kind, r) : '')).filter(Boolean))];
  return names.slice(-3).join(', ') + (names.length > 3 ? '…' : '');
}
