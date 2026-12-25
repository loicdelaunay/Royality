/** Tous les liens d'un salon. Un objet par entrée dans un salon ; il survit aux coupures du serveur. */
import type { ClientMsg, PeerId, PeerMsg, RoomVisibility } from './protocol.ts';
import { broadcastFrame, PeerLink, type LinkState, type Volatile } from './link.ts';
import type { RtcSignal } from './rtc.ts';
import type { NetTimings } from './timings.ts';

export interface MeshEvents {
  message(from: PeerId, msg: PeerMsg): void;
  /** La page de ce pair a été rechargée. */
  fresh(peer: PeerId): void;
  /** L'état d'un lien a changé (affichage). */
  changed(): void;
}
export interface MeshOptions {
  me: PeerId;
  visibility: RoomVisibility;
  ice: RTCIceServer[];
  webrtc: boolean;
  timings: NetTimings;
  /** Rend false si le serveur est injoignable. */
  toServer(msg: ClientMsg): boolean;
}

export class Mesh {
  readonly me: PeerId;
  readonly links = new Map<PeerId, PeerLink>();
  /** Connecté au serveur ET reconnu membre du salon. */
  serverUp = true;
  /** Le serveur ne connaît plus ce salon (il a redémarré) : seuls les liens directs restent. */
  orphan = false;
  private readonly o: MeshOptions;
  private readonly on: MeshEvents;
  private readonly inc = Math.floor(Math.random() * 2 ** 40).toString(36) + Date.now().toString(36).slice(-4);
  private visibility: RoomVisibility;

  constructor(o: MeshOptions, on: MeshEvents) {
    this.o = o; this.on = on; this.me = o.me; this.visibility = o.visibility;
  }

  add(peer: PeerId, name: string, lost = false): PeerLink {
    let l = this.links.get(peer);
    if (!l) {
      l = new PeerLink(peer, name, this.inc, {
        canRelay: (p) => this.canRelay(p),
        relay: (to, raw) => { this.o.toServer({ t: 'relay', to, data: raw }); },
        signal: (to, data: RtcSignal) => { this.o.toServer({ t: 'signal', to, data }); },
        deliver: (from, msg) => this.on.message(from, msg),
        fresh: (p) => this.on.fresh(p),
        changed: () => this.on.changed(),
      }, this.o.timings);
      this.links.set(peer, l);
      if (this.visibility === 'private' && this.o.webrtc) l.enableRtc(this.me < peer, this.o.ice);
    }
    l.name = name; l.lost = lost;
    return l;
  }
  remove(peer: PeerId): void {
    this.links.get(peer)?.dispose();
    if (this.links.delete(peer)) this.on.changed();
  }
  private canRelay(peer: PeerId): boolean {
    return this.serverUp && !this.orphan && this.links.get(peer)?.lost === false;
  }

  setVisibility(v: RoomVisibility): void {
    if (v === this.visibility) return;
    this.visibility = v;
    for (const l of this.links.values()) if (v === 'public') l.disableRtc(); else if (this.o.webrtc) l.enableRtc(this.me < l.peer, this.o.ice);
  }
  setServer(up: boolean): void {
    if (up === this.serverUp) return;
    this.serverUp = up;
    if (up) for (const l of this.links.values()) l.relayUp(); else this.on.changed();
  }
  setLost(peer: PeerId, lost: boolean): void {
    const l = this.links.get(peer);
    if (!l || l.lost === lost) return;
    l.lost = lost;
    if (!lost) l.relayUp(); else this.on.changed();
  }

  onRelay(from: PeerId, raw: string): void { this.links.get(from)?.receive(raw); }
  onSignal(from: PeerId, data: unknown): void { if (this.visibility === 'private') this.links.get(from)?.onSignal(data); }

  send(to: PeerId, msg: PeerMsg): void { this.links.get(to)?.send(msg); }
  sendVolatile(to: PeerId, msg: Volatile): void { this.links.get(to)?.sendVolatile(msg); }
  sendAll(msg: PeerMsg): void { for (const l of this.links.values()) l.send(msg); }
  /** Au plus un envoi par le serveur, qui le recopie à chacun ; les liens directs reçoivent le leur. */
  broadcast(msg: Volatile): void {
    const relayed = [...this.links.values()].filter((l) => l.relayed);
    if (relayed.length > 1 && relayed.length === this.links.size) { this.o.toServer({ t: 'relay', to: '*', data: broadcastFrame(this.inc, msg) }); return; }
    for (const l of this.links.values()) l.sendVolatile(msg);
  }

  up(peer: PeerId): boolean { return this.links.get(peer)?.up === true; }
  heardAt(peer: PeerId): number { return this.links.get(peer)?.heardAt ?? 0; }
  state(peer: PeerId): LinkState { return this.links.get(peer)?.state ?? 'lost'; }
  name(peer: PeerId): string { return this.links.get(peer)?.name ?? ''; }

  tick(now: number): void { for (const l of this.links.values()) l.tick(now); }
  dispose(): void { for (const l of this.links.values()) l.dispose(); this.links.clear(); }
}
