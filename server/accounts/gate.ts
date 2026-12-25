/**
 * Mémoire bornée : ce que les requêtes en cours retiennent, par réseau et en tout. Le débit (guard.ts) ne suffit pas, car une requête
 * peut durer : des centaines de corps envoyés au compte-gouttes, ou de réponses jamais lues, étoufferaient le jeu avec les comptes.
 */
import { ApiError } from './http.ts';
import type { Room } from './tuning.ts';

export class Gate {
  private readonly held = new Map<string, number>();
  private readonly room: Room;
  private sum = 0;
  constructor(room: Room) { this.room = room; }
  /**
   * Prend une place et rend de quoi la libérer. Une fois le total atteint, un réseau qui n'a rien en cours passe encore, jusqu'au double :
   * quelques bavards ne ferment pas la porte aux autres.
   */
  take(net: string, weight: number): () => void {
    const mine = this.held.get(net) ?? 0, all = this.sum + weight;
    if (mine > 0 && mine + weight > this.room.perNet) throw new ApiError('slowDown', 429, 3);
    if (all > this.room.total * (mine > 0 ? 1 : 2)) throw new ApiError('slowDown', 503, 5);
    this.held.set(net, mine + weight);
    this.sum = all;
    let done = false;
    return () => {
      if (done) return;
      done = true;
      this.sum -= weight;
      const left = (this.held.get(net) ?? 0) - weight;
      if (left > 0) this.held.set(net, left); else this.held.delete(net);
    };
  }
}
