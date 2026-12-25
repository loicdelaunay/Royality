/** Trésor des objets légendaires, côté écran : les arrivées à annoncer une par une, et l'objet que l'on regarde. */
import { signal, type Signal } from '@preact/signals';
import type { EntityId, ItemId, SimEvent, Slot } from '../../sim/types.ts';

export class Treasury {
  /** Objets gagnés, pas encore vus par le joueur. */
  readonly arrivals: Signal<readonly ItemId[]> = signal<readonly ItemId[]>([]);
  /** Objet ouvert dans le tiroir, et héros choisi pour le recevoir. */
  readonly open: Signal<ItemId | null> = signal<ItemId | null>(null);
  readonly chosen: Signal<EntityId | null> = signal<EntityId | null>(null);

  /** Dernier objet confié par le joueur : son arrivée en main n'est pas une nouvelle. */
  sent: ItemId | null = null;

  /** Objet du reliquaire emporté dans la mission : il est déjà là au lever de rideau, sans événement. */
  carry(item: ItemId | null | undefined, inChest: readonly ItemId[]): void { if (item && inChest.includes(item)) this.arrivals.value = [item]; }
  events(list: readonly SimEvent[], me: Slot): void {
    for (const e of list) if (e.t === 'itemGained' && e.slot === me && !this.arrivals.peek().includes(e.item)) this.arrivals.value = [...this.arrivals.peek(), e.item];
  }
  dismiss(): void { this.arrivals.value = this.arrivals.peek().slice(1); }
  look(item: ItemId | null, hero: EntityId | null = null): void { this.open.value = item; this.chosen.value = hero; }
}
