/**
 * Dialogues de campagne : file des répliques, une à la fois. Ceux d'ouverture et de fin tiennent la partie en pause ;
 * les autres passent tout seuls, sans jamais couvrir une réplique par la suivante. Aucun DOM ici.
 */
import { batch, computed, signal, type ReadonlySignal, type Signal } from '@preact/signals';
import type { GameSession } from '../../game/contracts.ts';
import { t } from '../../i18n/index.ts';
import { MISSION, type Speaker } from '../../sim/scenario/meta.ts';
import type { SimEvent } from '../../sim/types.ts';

export interface Line { key: string; who: Speaker; /** Rang et longueur du dialogue, pour savoir s'il en reste. */ at: number; of: number; hold: boolean; /** Mot de la fin : le rideau suit. */ last: boolean }

const HOLD: ReadonlySet<string> = new Set(['intro', 'outro', 'epilogue']);
/** Temps de lecture d'une réplique qui passe toute seule. */
export const readingTime = (text: string): number => Math.max(3600, 2200 + text.length * 62);

export class Story {
  /** Réplique affichée, puis celles qui attendent. */
  readonly lines: Signal<readonly Line[]> = signal<readonly Line[]>([]);
  readonly now: ReadonlySignal<Line | null> = computed(() => this.lines.value[0] ?? null);
  readonly talking: ReadonlySignal<boolean> = computed(() => this.lines.value.length > 0);
  /** Dit la réplique à voix haute ; branché par la scène quand le son est prêt. Rend sa durée en ms, 0 si elle reste muette. */
  speak: ((line: Line) => Promise<number>) | null = null;
  hush: (() => void) | null = null;
  private until = 0;
  /** C'est nous qui avons arrêté le temps : à nous de le relancer. */
  private held = false;
  private readonly session: GameSession;
  constructor(session: GameSession) { this.session = session; }

  events(list: readonly SimEvent[], now: number): void {
    for (const e of list) if (e.t === 'dialog') this.open(e.key, now);
  }
  /** `key` = « mission.dialogue ». Un dialogue inconnu est ignoré. */
  open(key: string, now: number): void {
    const cut = key.indexOf('.'), mission = key.slice(0, cut), id = key.slice(cut + 1);
    const d = MISSION[mission]?.dialogs.find((x) => x.id === id);
    if (!d) return;
    const hold = HOLD.has(id);
    const add = d.who.map((who, at): Line => ({ key: `campaign.${mission}.${id}.${at}`, who, at, of: d.who.length, hold, last: hold && id !== 'intro' }));
    const was = this.now.peek();
    // La fin de la mission n'attend pas les bavardages en cours.
    this.lines.value = hold && was && !was.hold ? add : [...this.lines.peek(), ...add];
    if (this.now.peek() !== was) this.start(now);
  }
  next(now: number): void {
    if (!this.lines.peek().length) return;
    this.lines.value = this.lines.peek().slice(1);
    this.start(now);
  }
  /** Passe le reste du dialogue en cours. */
  skip(now: number): void {
    const cur = this.now.peek();
    if (!cur) return;
    this.lines.value = this.lines.peek().slice(cur.of - cur.at);
    this.start(now);
  }
  private start(now: number): void {
    const line = this.now.peek();
    this.hold(line?.hold === true);
    if (!line) { this.hush?.(); return; }
    this.until = now + readingTime(t(line.key));
    this.say(line);
  }
  /** Une réplique de passage reste au moins le temps d'être dite. */
  private say(line: Line): void {
    void this.speak?.(line).then((ms) => { if (ms > 0 && this.now.peek() === line) this.until = Math.max(this.until, performance.now() + ms + 700); });
  }
  /** Le son vient d'arriver : la réplique déjà affichée se dit aussi. */
  voice(speak: (line: Line) => Promise<number>, hush: () => void): void {
    this.speak = speak; this.hush = hush;
    const line = this.now.peek();
    if (line) this.say(line);
  }
  /** Le temps ne s'arrête qu'en solo, et repart comme il était. */
  private hold(on: boolean): void {
    const { session } = this;
    if (on === this.held || session.net.peek() !== 'solo') return;
    batch(() => {
      if (on) { if (session.paused.peek()) return; session.paused.value = true; this.held = true; } else { session.paused.value = false; this.held = false; }
    });
  }
  /** Relevé périodique : les répliques de passage s'effacent d'elles-mêmes, sauf si la partie est arrêtée. */
  tick(now: number, frozen: boolean): void {
    const line = this.now.peek();
    if (!line || line.hold) return;
    if (frozen) { this.until += 200; return; }
    if (now >= this.until) this.next(now);
  }
}
