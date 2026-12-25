/** Plans d'animation en papier découpé : titre, peuples, multijoueur, final. */
import { h, render } from 'preact';
import { spriteUrl } from '../../src/assets/url.ts';
import { PLAYER_COLORS } from '../../src/sim/content/colors.ts';
import { Logo } from '../../src/ui/theme/Logo.tsx';
import lobbyShot from './stills/lobby.png';
import phoneShot from './stills/phone.png';
import { back, clamp, el, hills, image, inOut, k, label, lerp, out, type MakeShot } from './kit.ts';

const color = (i: number): string => PLAYER_COLORS[i]!.hex;

/** Rideau de papier : deux pans plissés qui s'écartent. */
function curtain(film: HTMLElement): (open: number) => void {
  const side = (left: boolean): HTMLDivElement => {
    const folds = Array.from({ length: 7 }, (_, i) => `<polygon points="${i * 160 - 8},-20 ${i * 160 + 92},-20 ${i * 160 + 84 + (i % 2) * 14},1120 ${i * 160 - 4 + (i % 3) * 8},1120" fill="${i % 2 ? '#8f2a20' : '#a23227'}"/>`).join('');
    return el(film, 'shade', `<svg width="1060" height="1100" viewBox="0 0 1060 1100" style="overflow:visible"><path d="M-40-20H1010Q1052 540 1018 1120H-40Z" fill="#b3372b"/>${folds}<path d="M996-20Q1040 540 1004 1120H1022Q1058 540 1014-20Z" fill="#e4ab30"/></svg>`, { top: '0', left: left ? '-40px' : 'auto', right: left ? 'auto' : '-40px', transformOrigin: left ? '0 0' : '100% 0', zIndex: '30' });
  };
  const l = side(true), r = side(false);
  r.firstElementChild!.setAttribute('transform', 'scale(-1 1)'); (r.firstElementChild as SVGElement).style.transform = 'scaleX(-1)';
  return (open) => { const e = inOut(open); l.style.transform = `translateX(${-e * 1080}px) skewX(${Math.sin(open * Math.PI) * 5}deg)`; r.style.transform = `translateX(${e * 1080}px) skewX(${-Math.sin(open * Math.PI) * 5}deg)`; };
}
function logo(film: HTMLElement, css: Partial<CSSStyleDeclaration>): HTMLDivElement {
  const box = el(film, 'logo-box', '', { zIndex: '15', ...css });
  render(h(Logo, {}), box);
  const svg = box.querySelector('svg')!; svg.style.width = '100%'; svg.style.height = 'auto'; svg.style.overflow = 'visible';
  return box;
}

export const intro: MakeShot = async (film) => {
  const bg = await image(film, '/assets/scene/title.webp', 'fill', { transformOrigin: '75% 60%', objectFit: 'cover' });
  const open = curtain(film), title = logo(film, { left: '90px', top: '250px', width: '880px' });
  const tag = label(film, 'Régnez. Payez. Laissez faire les héros.', { x: 535, y: 690, at: 7.35, tilt: -1.5, small: true });
  return { frame: (t) => {
    bg.style.transform = `scale(${lerp(1.16, 1.02, out(k(t, 3.6, 8.8)))})`;
    open(k(t, 4.0, 6.0));
    const a = k(t, 6.35, 6.85), sway = Math.sin((t - 6.85) * 7) * Math.exp(-(t - 6.85) * 2.4) * 3;
    title.style.transform = `translateY(${lerp(-760, 0, back(a))}px) rotate(${a >= 1 ? sway : -3}deg)`;
    title.style.visibility = a > 0 ? 'visible' : 'hidden';
    tag(t);
  } };
};

interface People { name: string; line: string; race: string; team: number; sky: string; hills: string[]; units: [string, string][]; palace: string; prop: string; ink?: string }
const people = (p: People, dur: number): MakeShot => async (film) => {
  el(film, 'fill', '', { background: p.sky });
  const sun = el(film, 'cut', '', { width: '420px', height: '420px', borderRadius: '50%', background: p.ink ?? '#f3dda4', left: '1180px', top: '60px' });
  const slide = hills(film, p.hills, p.race.length), hex = color(p.team);
  const pal = await image(film, await spriteUrl(p.palace, hex), 'cut', { width: '760px', left: '1080px', bottom: '215px', transformOrigin: '50% 100%' });
  const prop = await image(film, await spriteUrl(p.prop, hex), 'cut', { width: '330px', left: '800px', bottom: '300px', transformOrigin: '50% 100%' });
  const crew = await Promise.all(p.units.map(async ([idle, act], i) => {
    const css = { width: '350px', left: `${150 + i * 290}px`, bottom: `${70 + (i % 2) * 34}px`, transformOrigin: '50% 96%', zIndex: String(5 + (i % 2 ? 0 : 1)) };
    return { a: await image(film, await spriteUrl(idle, hex), 'cut', css), b: await image(film, await spriteUrl(act, hex), 'cut', { ...css }) };
  }));
  const name = label(film, p.name, { x: 520, y: 210, at: 0.2, tilt: -3 }), line = label(film, p.line, { x: 520, y: 350, at: 0.75, tilt: 1.5, small: true, kind: 'night' });
  return { frame: (t) => {
    slide(-t * 14); sun.style.transform = `translateY(${lerp(180, 0, out(k(t, 0, 1.2)))}px)`;
    const up = (e: HTMLElement, at: number): void => { const a = k(t, at, at + 0.5); e.style.transform = `scale(${lerp(0.9, 1, back(a))}, ${Math.max(0.001, back(a))}) rotate(${Math.sin(t * 1.6 + at) * 0.6}deg)`; e.style.opacity = a > 0 ? '1' : '0'; };
    up(pal, 0.1); up(prop, 0.45);
    crew.forEach(({ a, b }, i) => {
      const at = 0.55 + i * 0.22, m = k(t, at, at + 0.75), hop = m < 1 ? Math.abs(Math.sin(m * Math.PI * 3)) * 60 : Math.abs(Math.sin((t - at) * 3.4 + i)) * 7, x = lerp(-900, 0, out(m));
      // Chacun frappe à son tour, puis se remet en pose.
      const act = 1.9 + i * 0.55, hit = t > act && t < act + 0.42 && t < dur - 0.2, lean = hit ? 9 * Math.sin(((t - act) / 0.42) * Math.PI) : Math.sin(t * 5 + i * 2) * (m < 1 ? 7 : 1.4);
      a.style.visibility = hit ? 'hidden' : 'visible'; b.style.visibility = hit ? 'visible' : 'hidden';
      a.style.transform = b.style.transform = `translate(${x + (hit ? 26 : 0)}px, ${-hop}px) rotate(${lean}deg)`;
    });
    name(t); line(t);
  } };
};
const pair = (u: string): [string, string] => [`u/${u}`, `u/${u}_atk`];
export const human = people({ name: 'Les Humains', line: 'De l’honneur, et beaucoup de formulaires', race: 'human', team: 1, sky: '#bcdbe6', hills: ['#efe3c4', '#a9c47c', '#7fa35a', '#638a49'], units: ['human_knight', 'human_ranger', 'human_cleric', 'human_mage'].map(pair), palace: 'b/human_palace_3', prop: 'b/human_guild4_2' }, 5);
export const elf = people({ name: 'Les Elfes', line: 'Élégants, contrairement aux autres', race: 'elf_', team: 2, sky: '#f1e6c3', hills: ['#c9d9a4', '#9dbd77', '#6f9a57', '#4f7c4a'], units: ['elf_blade', 'elf_archer', 'elf_druid', 'elf_bard'].map(pair), palace: 'b/elf_palace_3', prop: 'b/elf_guild1_2', ink: '#f7c96a' }, 5.2);
export const dwarf = people({ name: 'Les Nains', line: 'Des murs épais, et des canons', race: 'dwarf_', team: 4, sky: '#dfa877', hills: ['#c4865b', '#8d8a86', '#6b6a6c', '#4e4e54'], units: ['dwarf_breaker', 'dwarf_crossbow', 'dwarf_priest', 'dwarf_bombardier'].map(pair), palace: 'b/dwarf_palace_3', prop: 'b/dwarf_unique_2', ink: '#f6d08a' }, 4.6);
export const undead = people({ name: 'Les Morts-vivants', line: 'Toujours à l’heure', race: 'undead', team: 5, sky: '#24344a', hills: ['#33475f', '#3f5a63', '#2f474f', '#22343c'], units: ['undead_deathknight', 'undead_ghoul', 'undead_necromancer', 'undead_banshee'].map(pair), palace: 'b/undead_palace_3', prop: 'b/undead_unique_2', ink: '#9fe3b8' }, 6.6);

/** Six royaumes, amis ou IA, PC et téléphone. Les écrans sont de vraies captures (dev/trailer/stills). */
export const multi: MakeShot = async (film) => {
  el(film, 'fill', '', { background: '#2d4057' });
  const slide = hills(film, ['#34506a', '#3d5f78', '#28405a', '#1f3247'], 3);
  const banners = Array.from({ length: 6 }, (_, i) => el(film, 'shade', `<svg width="236" height="560" viewBox="0 0 190 330" preserveAspectRatio="none"><path d="M6 0H184L180 324 95 262 10 324Z" fill="${color([1, 0, 2, 3, 4, 5][i]!)}"/><path d="M95 78l14 30 33 4-24 23 6 33-29-16-29 16 6-33-24-23 33-4Z" fill="#fbf5e8"/></svg>`, { left: `${120 + i * 290}px`, top: '-20px' }));
  const pc = el(film, 'shade', '', { left: '190px', top: '330px', width: '1000px', zIndex: '4' }), tel = el(film, 'shade', '', { left: '1130px', top: '560px', width: '690px', zIndex: '6' });
  pc.innerHTML = '<div style="background:#fbf5e8;padding:18px;clip-path:polygon(0 1%,100% 0,99.6% 100%,.4% 99%)"><img style="width:100%"></div><div style="background:#cdb98d;height:26px;margin:0 -50px;clip-path:polygon(0 0,100% 0,97% 100%,3% 100%)"></div>';
  tel.innerHTML = '<div style="background:#2b2118;padding:16px 34px;border-radius:44px"><img style="width:100%;border-radius:14px"></div>';
  const a = pc.querySelector('img')!, b = tel.querySelector('img')!;
  a.src = lobbyShot; b.src = phoneShot; await Promise.all([a.decode(), b.decode()]);
  const words = [label(film, 'Jusqu’à six royaumes', { x: 960, y: 760, at: 0.4, off: 1.75 }), label(film, 'Contre l’ordinateur, ou entre amis', { x: 960, y: 215, at: 2.15, off: 4.6, tilt: 1.5, kind: 'gold' }), label(film, 'Sur ordinateur et téléphone', { x: 960, y: 215, at: 4.75, tilt: -1.5 })];
  return { frame: (t) => {
    slide(-t * 12);
    banners.forEach((n, i) => { const d = k(t, 0.15 + i * 0.13, 0.65 + i * 0.13), up = k(t, 1.7, 2.2); n.style.transform = `translateY(${lerp(-620, 0, back(d)) - out(up) * 480}px) rotate(${Math.sin(t * 2 + i) * 1.6}deg)`; });
    const p = k(t, 1.9, 2.6), q = k(t, 4.7, 5.3);
    pc.style.transform = `translateY(${lerp(900, 0, out(p))}px) rotate(${lerp(6, -1.6, out(p))}deg)`;
    tel.style.transform = `translateY(${lerp(700, 0, back(q))}px) rotate(${lerp(-14, 3, out(q))}deg)`;
    for (const w of words) w(t);
  } };
};

export const outro: MakeShot = async (film) => {
  const bg = await image(film, '/assets/scene/title.webp', 'fill', { transformOrigin: '50% 40%', objectFit: 'cover' });
  const title = logo(film, { left: '90px', top: '170px', width: '930px' });
  const words = [label(film, 'Régnez.', { x: 265, y: 590, at: 1.95, tilt: -2, kind: 'night' }), label(film, 'Payez.', { x: 640, y: 600, at: 2.95, tilt: 2, kind: 'gold' }), label(film, 'Laissez faire les héros.', { x: 545, y: 750, at: 3.85, tilt: -1.5 }), label(film, 'Dans votre navigateur, seul ou à plusieurs. Sans compte.', { x: 560, y: 905, at: 5.1, tilt: 0.6, small: true })];
  const bits = Array.from({ length: 90 }, (_, i) => { const e = el(film, '', '', { width: `${14 + (i * 7) % 16}px`, height: `${10 + (i * 5) % 14}px`, background: color([0, 1, 2, 3, 4, 5][i % 6]!), zIndex: '25', borderRadius: i % 3 ? '1px' : '50%' }); return { e, x: (i * 211) % 1920, d: ((i * 73) % 100) / 60, v: 210 + ((i * 47) % 130), w: 30 + (i % 5) * 14 }; });
  const dip = el(film, 'dip', '', { zIndex: '40' });
  return { frame: (t) => {
    bg.style.transform = `scale(${lerp(1.02, 1.09, t / 7.7)})`;
    const a = k(t, 0.25, 0.75); title.style.transform = `scale(${lerp(1.7, 1, back(a))}) rotate(${lerp(-7, 0, out(a))}deg)`; title.style.opacity = String(clamp(a * 4));
    for (const w of words) w(t);
    for (const { e, x, d, v, w } of bits) { const n = t - d - 0.3; e.style.transform = `translate(${x + Math.sin(n * 2.4 + x) * w}px, ${-40 + Math.max(0, n) * v}px) rotate(${n * 240 + x}deg) scaleY(${Math.cos(n * 6 + x)})`; e.style.visibility = n > 0 ? 'visible' : 'hidden'; }
    dip.style.opacity = String(k(t, 7.1, 7.7));
  } };
};
