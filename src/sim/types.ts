import type { EnemyKind, TowerKind, UpgradeKind } from '../config';

export interface Vec { x: number; y: number }

export interface Hero extends Vec {
  hp: number;
  maxHp: number;
  attackCd: number;
  hurtCd: number;
  gatherT: number;
  /** Último objetivo del destello, para dibujarlo. */
  lastShot: { x: number; y: number; t: number } | null;
  facing: number;
}

export interface Tree extends Vec { id: number; wood: number; maxWood: number }

export interface Slot extends Vec { id: number; tower: Tower | null }

export interface Tower extends Vec {
  id: number;
  kind: TowerKind;
  hp: number;
  maxHp: number;
  cd: number;
  slotId: number;
  /** Tiempo del último disparo, para el destello visual. */
  lastFire: number;
}

export interface Enemy extends Vec {
  id: number;
  kind: EnemyKind;
  hp: number;
  maxHp: number;
  speed: number;
  radius: number;
  attackCd: number;
  dead: boolean;
  /** Torre que persigue un cangrejo (por id), o null. */
  targetTowerId: number | null;
  hitT: number;
}

export interface Bolt extends Vec { id: number; targetId: number; damage: number; speed: number; dead: boolean }

export interface Ember extends Vec { id: number; value: number; age: number; dead: boolean }

export interface WaveWarning { angle: number; at: number; nieblin: number; cangrejo: number }

export type Phase = 'day' | 'night' | 'won' | 'lost';

export interface Upgrades { damage: number; range: number; speed: number; towerRate: number; lightRadius: number; heal: number }

export interface World {
  seed: number;
  rng: number;
  tick: number;
  /** Tiempo de juego en segundos (solo avanza cuando la simulación corre). */
  time: number;
  phase: Phase;
  night: number;
  phaseT: number;
  hero: Hero;
  lighthouse: { hp: number; maxHp: number; hitT: number };
  lightRadius: number;
  trees: Tree[];
  slots: Slot[];
  towers: Tower[];
  enemies: Enemy[];
  bolts: Bolt[];
  embers: Ember[];
  warnings: WaveWarning[];
  nextWaveAt: number;
  wood: number;
  xp: number;
  level: number;
  xpToNext: number;
  upgrades: Upgrades;
  /** Opciones de mejora pendientes: mientras existan, la simulación no avanza. */
  pendingChoice: UpgradeKind[] | null;
  lostReason: 'hero' | 'lighthouse' | null;
  nextId: number;
  stats: { kills: number; embersCollected: number; woodCollected: number; towersBuilt: number; towersLost: number };
  /** Eventos del último paso para efectos visuales (se vacía en cada paso). */
  events: GameEvent[];
}

export type GameEvent =
  | { type: 'heroHit'; x: number; y: number }
  | { type: 'lighthouseHit' }
  | { type: 'enemyHit'; x: number; y: number }
  | { type: 'enemyDied'; x: number; y: number; kind: EnemyKind }
  | { type: 'towerDestroyed'; x: number; y: number }
  | { type: 'levelUp' }
  | { type: 'dawn' }
  | { type: 'dusk' }
  | { type: 'gathered'; x: number; y: number }
  | { type: 'ember'; x: number; y: number };

/** Acciones discretas del jugador; se aplican al inicio del paso en que llegan. */
export type Action =
  | { type: 'build'; slot: number; kind: TowerKind }
  | { type: 'repair'; slot: number }
  | { type: 'choose'; upgrade: UpgradeKind };

/** Entrada de un paso: dirección de movimiento (se normaliza) y acciones. */
export interface StepInput { mx: number; my: number; actions?: Action[] }
