import { CONFIG } from '../config';
import { random, randRange } from './rng';
import type { World } from './types';

/** Crea una partida nueva. Todo lo aleatorio sale de la semilla. */
export function createWorld(seed: number = CONFIG.world.defaultSeed): World {
  const w: World = {
    seed: seed >>> 0,
    rng: seed >>> 0,
    tick: 0,
    time: 0,
    phase: 'day',
    night: 1,
    phaseT: 0,
    hero: { x: 0, y: 70, hp: CONFIG.hero.hp, maxHp: CONFIG.hero.hp, attackCd: 0, hurtCd: 0, gatherT: 0, lastShot: null, facing: 0 },
    lighthouse: { hp: CONFIG.lighthouse.hp, maxHp: CONFIG.lighthouse.hp, hitT: -10 },
    lightRadius: CONFIG.light.dayRadius,
    trees: [],
    slots: [],
    towers: [],
    enemies: [],
    bolts: [],
    embers: [],
    warnings: [],
    nextWaveAt: 0,
    wood: 4,
    xp: 0,
    level: 1,
    xpToNext: CONFIG.levels.first,
    upgrades: { damage: 0, range: 0, speed: 0, towerRate: 0, lightRadius: 0, heal: 0 },
    pendingChoice: null,
    lostReason: null,
    nextId: 1,
    stats: { kills: 0, embersCollected: 0, woodCollected: 0, towersBuilt: 0, towersLost: 0 },
    events: [],
  };

  // Espacios de construcción: un anillo interior (siempre iluminado) y uno exterior (queda a oscuras de noche).
  const n = CONFIG.slots.count;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + Math.PI / n;
    const d = i % 2 === 0 ? CONFIG.slots.distance - 10 : CONFIG.slots.distance + 100;
    w.slots.push({ id: i, x: Math.cos(a) * d, y: Math.sin(a) * d, tower: null });
  }

  // Árboles fuera de la luz, repartidos en sectores para que haya madera en todas las direcciones.
  const T = CONFIG.wood.trees;
  for (let i = 0; i < T; i++) {
    for (let tries = 0; tries < 30; tries++) {
      const a = ((i + random(w) * 0.8) / T) * Math.PI * 2;
      const d = randRange(w, CONFIG.wood.minDistance, CONFIG.wood.maxDistance);
      const x = Math.cos(a) * d, y = Math.sin(a) * d;
      if (w.trees.some(t => (t.x - x) ** 2 + (t.y - y) ** 2 < 60 * 60)) continue;
      w.trees.push({ id: w.nextId++, x, y, wood: CONFIG.wood.woodPerTree, maxWood: CONFIG.wood.woodPerTree });
      break;
    }
  }
  return w;
}
