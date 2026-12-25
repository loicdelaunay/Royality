/** Ce que l'écran de partie reçoit du réseau et du brouillard : discussion, dernier état connu. */
import { signal } from '@preact/signals';
import { beforeEach, describe, expect, it } from 'vitest';
import { has, lang } from '../../src/i18n/index.ts';
import type { ChatLine } from '../../src/net/api.ts';
import { ChatBox, lineText, PHRASES, type ChatPort } from '../../src/ui/hud/chat.ts';
import { selectionVM, type BuildingVM } from '../../src/ui/hud/derive.ts';
import { HudState } from '../../src/ui/hud/state.ts';
import { mockSession } from './mock-session.ts';
import { MockSim } from './mock-sim.ts';

beforeEach(() => { lang.value = 'fr'; });

function chatPort(free = true): ChatPort & { lines: ReturnType<typeof signal<readonly ChatLine[]>>; sent: unknown[]; hear: (o: Partial<ChatLine>) => void } {
  const lines = signal<readonly ChatLine[]>([]);
  const sent: unknown[] = [];
  let id = 0;
  return {
    lines, free, sent, say: (text, team) => { sent.push({ text, team }); }, phrase: (n, team) => { sent.push({ n, team }); },
    hear: (o) => { lines.value = [...lines.value.slice(-99), { from: 'Bob', slot: 1, team: false, text: 'salut', mine: false, ...o, id: ++id }]; },
  };
}

describe('discussion', () => {
  it('compte les non-lus, sans les siens ni ceux du salon', () => {
    const port = chatPort();
    port.hear({ text: 'au salon' });
    const box = new ChatBox(port);
    expect(box.lines.value).toHaveLength(0);
    port.hear({}); port.hear({ mine: true }); port.hear({});
    expect(box.unread.value).toBe(2);
    expect(box.tick(0)).toHaveLength(2);
    box.toggle(true);
    expect(box.unread.value).toBe(0);
    port.hear({});
    expect(box.tick(10), 'panneau ouvert : pas de bruit').toHaveLength(0);
    expect(box.unread.value).toBe(0);
  });
  it('compte juste même quand l\'historique est plein', () => {
    const port = chatPort(), box = new ChatBox(port);
    for (let i = 0; i < 150; i++) port.hear({});
    box.toggle(true); box.toggle(false);
    port.hear({}); port.hear({});
    expect(box.unread.value).toBe(2);
  });
  it('montre un aperçu qui s\'efface de lui-même', () => {
    const port = chatPort(), box = new ChatBox(port);
    for (let i = 0; i < 5; i++) port.hear({ text: `n${i}` });
    box.tick(0);
    expect(box.peeks.value.map((m) => m.text)).toEqual(['n2', 'n3', 'n4']);
    box.tick(6000);
    expect(box.peeks.value).toHaveLength(3);
    box.tick(8000);
    expect(box.peeks.value).toHaveLength(0);
  });
  it('n\'envoie de texte libre qu\'en privé, à la bonne portée', () => {
    const port = chatPort(), box = new ChatBox(port);
    box.draft.value = '  à l\'aide  '; box.team.value = true; box.send(); box.send();
    expect(port.sent).toEqual([{ text: 'à l\'aide', team: true }]);
    const open = chatPort(false), pub = new ChatBox(open);
    pub.draft.value = 'coucou'; pub.send(); pub.phrase(3);
    expect(open.sent).toEqual([{ n: 3, team: false }]);
  });
  it('a un texte pour chaque phrase, et tolère une phrase inconnue', () => {
    expect(PHRASES.length).toBeGreaterThan(8);
    for (const n of PHRASES) expect(has(`chat.phrase.${n}`)).toBe(true);
    expect(lineText({ id: 1, from: 'x', slot: 0, team: false, mine: false, phrase: 98 })).toBe('…');
  });
  it('se replie quand une fiche prend sa place sur téléphone', () => {
    const hud = new HudState(mockSession(), chatPort());
    hud.compact.value = true;
    hud.toggleChat(true);
    expect(hud.chat!.open.value).toBe(true);
    hud.openDrawer('build');
    expect(hud.chat!.open.value).toBe(false);
    hud.toggleChat(true);
    expect(hud.drawer.value).toBeNull();
    expect(hud.cancel()).toBe(true);
    expect(hud.chat!.open.value).toBe(false);
  });
});

describe('dernier état connu', () => {
  const setup = (): { sim: MockSim; hud: HudState; lair: number; look: (v: number) => void; card: () => BuildingVM | null } => {
    const sim = new MockSim(), hud = new HudState(mockSession(sim)), b = sim.state.buildings.find((x) => x.owner < 0)!, n = sim.buildingDef(b).size;
    const look = (v: number): void => { for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) sim.visibility()[(b.y + y) * sim.map.w + b.x + x] = v; hud.tick(0); };
    return { sim, hud, lair: b.id, look, card: () => { const vm = selectionVM(sim, 0, hud.selection.peek(), false, hud.lastKnown(b.id)); return vm?.k === 'building' ? vm : null; } };
  };
  it('fige la fiche d\'un bâtiment qu\'on ne voit plus', () => {
    const { sim, hud, lair, look, card } = setup();
    look(2);
    hud.select(lair);
    const hp = card()!.hp;
    expect(card()!.stale).toBe(false);
    look(1);
    sim.building(lair)!.hp = hp - 50;
    hud.tick(1);
    expect(card()).toMatchObject({ stale: true, hp });
    look(2);
    expect(card()).toMatchObject({ stale: false, hp: hp - 50 });
  });
  it('garde la fiche d\'un bâtiment rasé hors de vue, puis l\'oublie en revoyant l\'endroit', () => {
    const { sim, hud, lair, look, card } = setup();
    look(2); look(1);
    hud.select(lair);
    sim.state.buildings = sim.state.buildings.filter((b) => b.id !== lair);
    Object.defineProperty(sim, 'building', { value: (id: number) => sim.state.buildings.find((b) => b.id === id) });
    hud.tick(1);
    expect(hud.selection.peek()).toBe(lair);
    expect(card()!.stale).toBe(true);
    hud.quickFlag('attack', lair);
    expect(hud.toasts.value.at(-1)!.key).toBe('hud.target.gone');
    look(2);
    expect(hud.selection.peek()).toBeNull();
  });
});
