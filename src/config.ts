// Todos los números del juego en un solo lugar. Ajustar aquí después de jugar.
// Unidades: distancias en píxeles del mundo, tiempos en segundos, velocidades en px/s.

export const CONFIG = {
  /** Paso fijo de la simulación (60 por segundo). */
  dt: 1 / 60,
  /** Máximo de pasos que se simulan por cuadro, para no acumular tras una pausa larga. */
  maxStepsPerFrame: 5,

  world: {
    islandRadius: 760,
    /** Semilla por defecto; cada partida nueva usa una semilla al azar si no se indica. */
    defaultSeed: 1234,
  },

  cycle: {
    nights: 3,
    daySeconds: 45,
    nightSeconds: 90,
  },

  hero: {
    hp: 100,
    speed: 175,
    radius: 13,
    attackRange: 175,
    attackDamage: 12,
    attacksPerSecond: 2.4,
    /** Recuperación de vida por segundo dentro de la luz durante el día. */
    dayRegenInLight: 6,
    /** Tiempo de invulnerabilidad tras recibir un golpe. */
    hurtCooldown: 0.5,
    gatherSeconds: 0.8,
    gatherRange: 34,
    pickupMagnet: 60,
  },

  lighthouse: {
    hp: 300,
    radius: 28,
  },

  light: {
    dayRadius: 330,
    minNightRadius: 190,
    /** Multiplicador de velocidad de los enemigos dentro de la luz. */
    enemySlow: 0.6,
    /** Multiplicador de cadencia de las torres dentro de la luz. */
    towerRateBonus: 1.35,
  },

  wood: {
    trees: 18,
    woodPerTree: 3,
    /** Madera que recupera cada árbol al amanecer. */
    regrowPerDawn: 1,
    /** Los árboles aparecen fuera de la luz, entre estas distancias del faro. */
    minDistance: 380,
    maxDistance: 680,
  },

  slots: {
    count: 8,
    distance: 150,
  },

  towers: {
    brasero: { name: 'Brasero', cost: 8, hp: 130, range: 95, damage: 6, interval: 0.6, radius: 18 },
    ballesta: { name: 'Ballesta', cost: 13, hp: 110, range: 280, damage: 19, interval: 1.0, radius: 18, boltSpeed: 620 },
    /** Madera por cada 25 % de vida reparada (se redondea hacia arriba). */
    repairCostPerQuarter: 1,
  },

  enemies: {
    nieblin: { name: 'Nieblín', hp: 22, speed: 88, radius: 10, damage: 7, attackInterval: 1.0, emberChance: 0.65, embers: 1 },
    cangrejo: { name: 'Cangrejo de sal', hp: 95, speed: 40, radius: 17, damage: 16, attackInterval: 1.0, emberChance: 1, embers: 3 },
  },

  waves: {
    /** Aviso visual antes de que llegue una oleada. */
    warningSeconds: 3,
    /** Por noche: cada cuánto llega una oleada, cuántas direcciones y qué trae cada una. */
    nights: [
      { interval: 14, directions: 1, nieblin: 8, cangrejo: 0 },
      { interval: 11, directions: 2, nieblin: 15, cangrejo: 2 },
      { interval: 10, directions: 3, nieblin: 19, cangrejo: 4 },
    ],
    spawnSpread: 70,
  },

  embers: {
    /** Segundos antes de que una brasa en el suelo se apague. */
    lifetime: 22,
    radius: 7,
  },

  levels: {
    /** Brasas necesarias para el primer nivel y cuánto crece cada nivel. */
    first: 5,
    growth: 4,
  },

  upgrades: {
    damage: { label: 'Destello más fuerte', desc: '+20 % de daño de la heroína', step: 0.2, max: 4 },
    range: { label: 'Farol más grande', desc: '+15 % de alcance de ataque', step: 0.15, max: 4 },
    speed: { label: 'Pasos ligeros', desc: '+12 % de velocidad de movimiento', step: 0.12, max: 4 },
    towerRate: { label: 'Mecanismos aceitados', desc: '+15 % de cadencia de las torres', step: 0.15, max: 4 },
    lightRadius: { label: 'Lente pulida', desc: '+12 % de radio de luz', step: 0.12, max: 4 },
    heal: { label: 'Aceite fresco', desc: 'El faro recupera 30 % de su vida', step: 0.3, max: 3 },
  },
} as const;

export type TowerKind = 'brasero' | 'ballesta';
export type EnemyKind = 'nieblin' | 'cangrejo';
export type UpgradeKind = keyof typeof CONFIG.upgrades;
export const UPGRADE_KINDS = Object.keys(CONFIG.upgrades) as UpgradeKind[];
