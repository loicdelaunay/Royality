/**
 * Modificateurs : l'unique langage des édits, des objets légendaires et des réglages de campagne.
 * Les clés multiplicatives s'expriment en écart : +0.2 = +20 %, -0.15 = -15 % ; plusieurs se multiplient entre elles.
 */
import type { ModKey } from '../types.ts';

/** Clés dont les valeurs s'additionnent au lieu de se multiplier. */
export const ADDITIVE_MODS: ReadonlySet<ModKey> = new Set<ModKey>([
  'houses', 'collectors', 'guards', 'capacity', 'armor', 'resist', 'range', 'lifesteal', 'regen', 'towerRange', 'spellRadius', 'raise', 'startLevel', 'goldPerMinute',
]);
/*
 * tax            or rapporté par les collecteurs               income        revenu des bâtiments (who = rôles)
 * caravan        or des caravanes                              forest        revenu des forêts (elfes)
 * soul           or des âmes (morts-vivants)                   shopPrice     prix payés par les héros
 * heroGold       butin des monstres                            goldPerMinute or versé au trésor tant que le porteur vit (objet)
 * buildCost, buildTime, recruitCost, recruitTime               coût et durée (who = rôles, ou classes pour le recrutement)
 * houses, collectors, guards, capacity                         +n (capacity : places par guilde, who = classes)
 * grow           vitesse de croissance spontanée (elfes)
 * hp, dmg, armor, resist, speed, haste, range, lifesteal       héros (who = classes) ; haste = cadence d'attaque
 * vsBuilding     dégâts aux bâtiments                          regen         PV par seconde
 * xp, startLevel expérience gagnée, niveau à l'embauche (+n)    flagPull      attrait des primes : on accourt pour moins cher
 * ability        capacité apprise par `who`
 * towerDmg, towerRange, buildingHp, repair                     bâtiments (who = rôles)
 * spellCost, spellCooldown, spellPower, spellRadius            sorts du souverain ; spellPower = dégâts, soins, zones, réparations
 * summonTime     durée des invocations                         raise         chance de relever un ennemi tué
 * resCost, resTime                                             résurrection
 */
