/** Discussion en partie : ce que l'écran de jeu attend du réseau (rien en solo), et le compte des messages non lus. */
import { computed, signal, type ReadonlySignal } from '@preact/signals';
import type { ChatLine } from '../../net/api.ts';
import { has, t } from '../../i18n/index.ts';

export interface ChatPort {
  readonly lines: ReadonlySignal<readonly ChatLine[]>;
  /** Partie privée : texte libre. Sinon, phrases prédéfinies seulement. */
  readonly free: boolean;
  say(text: string, team: boolean): void;
  phrase(n: number, team: boolean): void;
}

/** Durée d'affichage d'un message reçu quand le panneau est fermé. */
const PEEK_MS = 7000;
const PEEK_MAX = 3;

export const PHRASES: readonly number[] = Array.from({ length: 40 }, (_, i) => i).filter((i) => has(`chat.phrase.${i}`));
/** Une phrase inconnue (jeu plus récent en face) ne doit pas afficher sa clé. */
export const lineText = (m: ChatLine): string => (m.phrase === undefined ? m.text ?? '' : has(`chat.phrase.${m.phrase}`) ? t(`chat.phrase.${m.phrase}`) : '…');

export class ChatBox {
  readonly port: ChatPort;
  readonly open = signal(false);
  /** Portée du prochain message : l'équipe, ou tout le monde. */
  readonly team = signal(false);
  readonly draft = signal('');
  /** Messages de cette partie : ceux du salon ont déjà été lus là-bas. */
  readonly lines: ReadonlySignal<readonly ChatLine[]>;
  readonly unread: ReadonlySignal<number>;
  /** Derniers messages reçus, montrés brièvement quand le panneau est fermé. */
  readonly peeks = signal<readonly ChatLine[]>([]);
  private readonly read = signal(0);
  private seen: number;
  private readonly until = new Map<number, number>();

  constructor(port: ChatPort) {
    this.port = port;
    const start = this.seen = port.lines.peek().at(-1)?.id ?? 0;
    this.read.value = start;
    this.lines = computed(() => port.lines.value.filter((m) => m.id > start));
    this.unread = computed(() => this.lines.value.reduce((n, m) => n + (m.id > this.read.value && !m.mine ? 1 : 0), 0));
  }
  /** À appeler quand la liste change, puis régulièrement. Rend les messages arrivés d'autrui depuis le dernier appel. */
  tick(now: number): readonly ChatLine[] {
    const all = this.lines.peek(), fresh = all.filter((m) => m.id > this.seen);
    this.seen = all.at(-1)?.id ?? this.seen;
    if (this.open.peek()) { this.read.value = this.seen; if (this.peeks.peek().length) { this.peeks.value = []; this.until.clear(); } return []; }
    const heard = fresh.filter((m) => !m.mine);
    for (const m of heard) this.until.set(m.id, now + PEEK_MS);
    const kept = [...this.peeks.peek(), ...heard].filter((m) => (this.until.get(m.id) ?? 0) > now).slice(-PEEK_MAX);
    if (heard.length || kept.length !== this.peeks.peek().length) this.peeks.value = kept;
    for (const [id, at] of this.until) if (at <= now) this.until.delete(id);
    return heard;
  }
  toggle(on = !this.open.peek()): void { this.open.value = on; this.tick(performance.now()); }
  send(): void {
    const s = this.draft.peek().trim();
    if (s && this.port.free) this.port.say(s, this.team.peek());
    this.draft.value = '';
  }
  phrase(n: number): void { this.port.phrase(n, this.team.peek()); }
}
