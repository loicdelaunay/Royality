/** Ordre de dessin. Le sol n'écrit pas la profondeur : tout ce qui est à plat passe avant les découpes debout. */
export const ORDER = {
  ground: 0,
  decals: 1,
  shadows: 2,
  decor: 3,
  buildings: 4,
  units: 5,
  behind: 6,
  fx: 7,
  bars: 9,
  overFx: 10,
} as const;
