/** Tenue du salon et du chat par l'hôte. Toute demande d'un joueur passe ici ; les règles viennent de src/game/lobby.ts. */
import type { Signal } from '@preact/signals';
import { addHuman, createLobby, mapCapacity, moveHuman, patchSlot, removeHuman, setMap, setOptions, setSlotKind } from '../game/lobby.ts';
import { FIXED_MAPS } from '../sim/map/index.ts';
import type { BotConfig, MapSpec, MatchOptions } from '../sim/types.ts';
import type { ChatMsg, LobbyPatch, LobbyState, PeerId, RoomSummary, RoomVisibility } from './protocol.ts';

export interface DeskCtx {
  readonly me: PeerId;
  readonly lobby: Signal<LobbyState | null>;
  isHost(): boolean;
  sendAll(state: LobbyState): void;
  summary(s: Pick<RoomSummary, 'map' | 'maxHumans' | 'bots'>): void;
  kick(peer: PeerId): void;
}
export const defaultMap = (): MapSpec => ({ kind: 'fixed', id: (FIXED_MAPS.find((m) => m.players === 4) ?? FIXED_MAPS[0]!).id });

export function summarize(l: LobbyState): Pick<RoomSummary, 'map' | 'maxHumans' | 'bots'> {
  const on = l.slots.slice(0, mapCapacity(l.map));
  return {
    map: l.map.kind === 'fixed' ? l.map.id : 'random',
    maxHumans: on.filter((s) => s.kind === 'human' || s.kind === 'open').length,
    bots: on.filter((s) => s.kind === 'bot').length,
  };
}

const PUSH_EVERY_MS = 150;

export class LobbyDesk {
  private readonly c: DeskCtx;
  private queued = false;
  private pushedAt = 0;
  private lastSummary = '';
  constructor(c: DeskCtx) { this.c = c; }

  /** Installe un salon neuf, ou les réglages retrouvés après un rechargement. */
  openWith(name: string, visibility: RoomVisibility, saved: LobbyState | null, others: { peer: PeerId; name: string }[]): void {
    this.lastSummary = '';
    let l: LobbyState = saved ?? { ...createLobby(name, this.c.me, defaultMap(), false), visibility };
    l = { ...l, visibility, hostPeer: this.c.me };
    this.set(this.reconcile(l, name, others));
  }
  /** Reprend un salon dont l'hôte vient de partir. */
  adopt(name: string, visibility: RoomVisibility, others: { peer: PeerId; name: string }[]): void {
    this.openWith(name, visibility, this.c.lobby.peek(), others);
  }
  private reconcile(l: LobbyState, name: string, others: { peer: PeerId; name: string }[]): LobbyState {
    const here = new Set([this.c.me, ...others.map((o) => o.peer)]);
    for (const s of l.slots) if (s.kind === 'human' && s.peer && !here.has(s.peer)) l = removeHuman(l, s.peer);
    for (const o of [{ peer: this.c.me, name }, ...others]) if (!l.slots.some((s) => s.peer === o.peer)) l = addHuman(l, o.peer, o.name) ?? l;
    return { ...l, slots: l.slots.map((s) => (s.peer === this.c.me ? { ...s, ready: true } : s)) };
  }

  private set(next: LobbyState | null): void {
    if (!next || next === this.c.lobby.peek()) return;
    this.c.lobby.value = next;
    this.push();
  }
  /** Diffusion groupée : tout de suite, puis au plus une toutes les 150 ms, même si un joueur s'acharne sur ses réglages. */
  push(urgent = false): void {
    if (this.queued && !urgent) return;
    this.queued = true;
    const wait = urgent ? 0 : this.pushedAt + PUSH_EVERY_MS - Date.now();
    if (wait > 0) setTimeout(() => this.flush(), wait); else queueMicrotask(() => this.flush());
  }
  private flush(): void {
    this.queued = false;
    this.pushedAt = Date.now();
    const l = this.c.lobby.peek();
    if (!l || !this.c.isHost()) return;
    this.c.sendAll(l);
    const s = summarize(l), key = JSON.stringify(s);
    if (key !== this.lastSummary) { this.lastSummary = key; this.c.summary(s); }
  }
  private indexOf(peer: PeerId): number { return this.c.lobby.peek()?.slots.findIndex((s) => s.peer === peer) ?? -1; }

  joined(peer: PeerId, name: string): void {
    const l = this.c.lobby.peek();
    if (!l) return;
    // Un arrivant ne doit pas attendre devant un écran vide.
    if (this.indexOf(peer) >= 0) return this.push(true);
    const next = addHuman(l, peer, name);
    if (!next) return this.c.kick(peer);
    this.c.lobby.value = next;
    this.push(true);
  }
  gone(peer: PeerId): void { const l = this.c.lobby.peek(); if (l) this.set(removeHuman(l, peer)); }
  /** Coupé : il garde sa place, mais on ne peut pas commencer sans lui. */
  lost(peer: PeerId): void { this.want(peer, { ready: false }); }

  want(peer: PeerId, patch: LobbyPatch): void {
    const l = this.c.lobby.peek(), i = this.indexOf(peer);
    if (!l || i < 0) return;
    // En public le pseudo reste celui que le serveur a contrôlé.
    const p = l.visibility === 'public' ? { ...patch, name: undefined } : patch;
    if (p.name === undefined) delete p.name;
    if (peer === this.c.me) delete p.ready;
    this.set(patchSlot(l, i, p));
  }
  takeSlot(peer: PeerId, index: number): void { const l = this.c.lobby.peek(); if (l) this.set(moveHuman(l, peer, index)); }
  setMap(map: MapSpec): void { const l = this.c.lobby.peek(); if (l) this.set(setMap(l, map)); }
  setOptions(o: Partial<MatchOptions>): void { const l = this.c.lobby.peek(); if (l) this.set(setOptions(l, o)); }
  setSlotKind(i: number, kind: 'open' | 'closed' | 'bot', bot?: BotConfig): void {
    const l = this.c.lobby.peek(), peer = l?.slots[i]?.peer;
    if (!l || peer === this.c.me) return;
    // Fermer la place d'un joueur, c'est l'expulser : sinon il resterait au salon sans siège.
    if (peer) this.c.kick(peer);
    this.set(bot ? setSlotKind(l, i, kind, bot) : setSlotKind(l, i, kind));
  }
  setSlot(i: number, patch: LobbyPatch & { bot?: BotConfig }): void {
    const l = this.c.lobby.peek(), s = l?.slots[i];
    if (!l || !s) return;
    // L'hôte règle les IA et lui-même ; pour un joueur, seulement équipe et départ.
    if (s.kind === 'human' && s.peer !== this.c.me) this.set(patchSlot(l, i, { ...(patch.team === undefined ? {} : { team: patch.team }), ...(patch.start === undefined ? {} : { start: patch.start }) }));
    else this.set(patchSlot(l, i, patch));
  }
  /** Partie terminée : chacun devra se redire prêt. */
  unready(): void {
    const l = this.c.lobby.peek();
    if (l) this.set({ ...l, slots: l.slots.map((s) => (s.kind === 'human' && s.peer !== this.c.me ? { ...s, ready: false } : s)) });
  }
  pings(of: (peer: PeerId) => number): void {
    const l = this.c.lobby.peek();
    if (!l) return;
    let moved = false;
    const slots = l.slots.map((s) => {
      if (s.kind !== 'human' || !s.peer || s.peer === this.c.me) return s;
      const ping = Math.round(of(s.peer));
      if (Math.abs(ping - s.ping) < Math.max(10, s.ping * 0.25)) return s;
      moved = true;
      return { ...s, ping };
    });
    if (moved) this.set({ ...l, slots });
  }
}

/** Chat : l'hôte contrôle, signe et redistribue. */
export class ChatDesk {
  private readonly budget = new Map<PeerId, { n: number; at: number }>();
  /** Rend le message signé par l'hôte, ou null s'il est refusé. */
  sign(from: PeerId, msg: ChatMsg, who: { name: string; slot: number; color: number }, visibility: RoomVisibility, now = Date.now()): ChatMsg | null {
    const b = this.budget.get(from) ?? { n: 6, at: now };
    b.n = Math.min(6, b.n + (now - b.at) / 1500); b.at = now;
    this.budget.set(from, b);
    if (b.n < 1) return null;
    b.n--;
    const base = { from: who.name, slot: who.slot, team: msg.team, color: who.color };
    if (msg.phrase !== undefined) return { ...base, phrase: msg.phrase };
    return visibility === 'private' && msg.text ? { ...base, text: msg.text } : null;
  }
}
