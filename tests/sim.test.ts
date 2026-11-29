import { describe, expect, it } from 'vitest';
import { CONFIG } from '../src/config';
import { availableUpgrades, repairCost, step, worldHash } from '../src/sim/step';
import { createWorld } from '../src/sim/world';
import type { StepInput, World } from '../src/sim/types';

const C = CONFIG;
const idle: StepInput = { mx: 0, my: 0 };
const secondsToTicks = (s: number) => Math.round(s / C.dt);

/** Elige siempre la primera mejora ofrecida para que la simulación no quede detenida. */
function autoChoose(w: World): StepInput['actions'] {
  return w.pendingChoice ? [{ type: 'choose', upgrade: w.pendingChoice[0] }] : undefined;
}

/** Entradas pseudoaleatorias reproducibles (independientes del generador del mundo). */
function scriptedInputs(n: number, seed: number): StepInput[] {
  let s = seed >>> 0;
  const r = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  const out: StepInput[] = [];
  let mx = 0, my = 0;
  for (let i = 0; i < n; i++) {
    if (i % 90 === 0) { mx = r() * 2 - 1; my = r() * 2 - 1; }
    const actions: StepInput['actions'] = [];
    if (i % 400 === 0) actions.push({ type: 'build', slot: i % C.slots.count, kind: r() < 0.5 ? 'brasero' : 'ballesta' });
    out.push({ mx, my, actions });
  }
  return out;
}

function runInputs(seed: number, inputs: StepInput[]): World {
  const w = createWorld(seed);
  for (const inp of inputs) step(w, { ...inp, actions: [...(inp.actions ?? []), ...(autoChoose(w) ?? [])] });
  return w;
}

describe('reproducibilidad', () => {
  it('misma semilla y mismas entradas producen el mismo resultado', () => {
    const inputs = scriptedInputs(secondsToTicks(200), 99);
    const a = runInputs(777, inputs), b = runInputs(777, inputs);
    expect(worldHash(a)).toBe(worldHash(b));
    expect(a.stats).toEqual(b.stats);
  });
  it('otra semilla genera otra isla', () => {
    const a = createWorld(1), b = createWorld(2);
    expect(a.trees.map(t => t.x)).not.toEqual(b.trees.map(t => t.x));
  });
});

describe('ciclo de día y noche', () => {
  it('recorre tres ciclos y gana al terminar la tercera noche', () => {
    const w = createWorld(5);
    const total = secondsToTicks(C.cycle.nights * (C.cycle.daySeconds + C.cycle.nightSeconds)) + 120;
    const seen = new Set<string>();
    for (let i = 0; i < total && w.phase !== 'won'; i++) {
      // modo de prueba: la heroína y el faro no pueden morir
      w.hero.hp = w.hero.maxHp; w.lighthouse.hp = w.lighthouse.maxHp;
      step(w, { ...idle, actions: autoChoose(w) });
      seen.add(`${w.phase}-${w.night}`);
    }
    expect(w.phase).toBe('won');
    for (const k of ['day-1', 'night-1', 'day-2', 'night-2', 'day-3', 'night-3']) expect(seen.has(k)).toBe(true);
  });

  it('la luz se achica de noche hasta su mínimo y se recupera al amanecer', () => {
    const w = createWorld(3);
    for (let i = 0; i < secondsToTicks(C.cycle.daySeconds + C.cycle.nightSeconds - 1); i++) { w.hero.hp = 999; w.lighthouse.hp = 999; step(w, { ...idle, actions: autoChoose(w) }); }
    expect(w.phase).toBe('night');
    expect(w.lightRadius).toBeLessThan(C.light.dayRadius);
    expect(w.lightRadius).toBeGreaterThanOrEqual(C.light.minNightRadius - 0.01);
    for (let i = 0; i < secondsToTicks(5); i++) { w.hero.hp = 999; w.lighthouse.hp = 999; step(w, { ...idle, actions: autoChoose(w) }); }
    expect(w.phase).toBe('day');
    expect(w.lightRadius).toBeCloseTo(C.light.dayRadius, 0);
  });

  it('pierde si se apaga el faro', () => {
    const w = createWorld(8);
    for (let i = 0; i < secondsToTicks(C.cycle.daySeconds + 1); i++) step(w, idle);
    w.lighthouse.hp = 1;
    for (let i = 0; i < secondsToTicks(80) && w.phase === 'night'; i++) { w.hero.hp = 999; step(w, { ...idle, actions: autoChoose(w) }); }
    expect(w.phase).toBe('lost');
    expect(w.lostReason).toBe('lighthouse');
  });

  it('pierde si muere la heroína', () => {
    const w = createWorld(9);
    for (let i = 0; i < secondsToTicks(C.cycle.daySeconds + 1); i++) step(w, idle);
    w.hero.hp = 1;
    for (let i = 0; i < secondsToTicks(85) && w.phase === 'night'; i++) {
      w.lighthouse.hp = 999;
      const e = w.enemies[0];
      const dx = e ? e.x - w.hero.x : 0, dy = e ? e.y - w.hero.y : 0;
      step(w, { mx: dx, my: dy, actions: autoChoose(w) }); // camina hacia las criaturas
    }
    expect(w.phase).toBe('lost');
    expect(w.lostReason).toBe('hero');
  });
});

describe('construcción y reparación', () => {
  it('cobra una sola vez, no permite recursos negativos ni torres duplicadas', () => {
    const w = createWorld(4);
    w.wood = C.towers.brasero.cost;
    step(w, { ...idle, actions: [{ type: 'build', slot: 0, kind: 'brasero' }, { type: 'build', slot: 0, kind: 'brasero' }] });
    expect(w.towers.length).toBe(1);
    expect(w.wood).toBe(0);
    step(w, { ...idle, actions: [{ type: 'build', slot: 1, kind: 'ballesta' }] });
    expect(w.towers.length).toBe(1);
    expect(w.wood).toBe(0);
  });
  it('solo se construye de día', () => {
    const w = createWorld(4);
    for (let i = 0; i < secondsToTicks(C.cycle.daySeconds + 1); i++) step(w, idle);
    expect(w.phase).toBe('night');
    w.wood = 50;
    step(w, { ...idle, actions: [{ type: 'build', slot: 2, kind: 'brasero' }] });
    expect(w.towers.length).toBe(0);
    expect(w.wood).toBe(50);
  });
  it('reparar cuesta madera según el daño y deja la torre a tope', () => {
    const w = createWorld(4);
    w.wood = 20;
    step(w, { ...idle, actions: [{ type: 'build', slot: 3, kind: 'ballesta' }] });
    const t = w.towers[0];
    t.hp = t.maxHp * 0.4;
    const cost = repairCost(t);
    expect(cost).toBe(3);
    const before = w.wood;
    step(w, { ...idle, actions: [{ type: 'repair', slot: 3 }, { type: 'repair', slot: 3 }] });
    expect(t.hp).toBe(t.maxHp);
    expect(w.wood).toBe(before - cost);
  });
});

describe('entidades', () => {
  it('los enemigos muertos se retiran y los virotes sin objetivo desaparecen sin errores', () => {
    const w = createWorld(6);
    w.wood = 30;
    step(w, { ...idle, actions: [{ type: 'build', slot: 0, kind: 'ballesta' }, { type: 'build', slot: 2, kind: 'brasero' }] });
    let maxBolts = 0;
    for (let i = 0; i < secondsToTicks(C.cycle.daySeconds + 60); i++) {
      w.hero.hp = 999; w.lighthouse.hp = 999;
      step(w, { ...idle, actions: autoChoose(w) });
      maxBolts = Math.max(maxBolts, w.bolts.length);
      expect(w.enemies.every(e => !e.dead && e.hp > 0)).toBe(true);
      for (const b of w.bolts) expect(w.enemies.some(e => e.id === b.targetId) || b.dead).toBe(true);
    }
    expect(w.stats.kills).toBeGreaterThan(0);
    expect(maxBolts).toBeGreaterThan(0);
  });

  it('las mejoras ofrecidas son distintas y no superan su máximo', () => {
    const w = createWorld(10);
    w.upgrades.damage = C.upgrades.damage.max;
    w.xp = 100;
    step(w, idle);
    expect(w.pendingChoice).not.toBeNull();
    const opts = w.pendingChoice!;
    expect(new Set(opts).size).toBe(opts.length);
    expect(opts).not.toContain('damage');
    expect(opts).not.toContain('heal'); // el faro está entero
    expect(availableUpgrades(w)).not.toContain('damage');
    const tickBefore = w.tick;
    step(w, idle); // con elección pendiente la simulación no avanza
    expect(w.tick).toBe(tickBefore);
  });

  it('reiniciar crea un mundo limpio sin restos del anterior', () => {
    const a = createWorld(11);
    for (let i = 0; i < secondsToTicks(C.cycle.daySeconds + 30); i++) { a.hero.hp = 999; a.lighthouse.hp = 999; step(a, { ...idle, actions: autoChoose(a) }); }
    const b = createWorld(11);
    expect(b.enemies.length).toBe(0);
    expect(b.tick).toBe(0);
    expect(worldHash(b)).toBe(worldHash(createWorld(11)));
  });
});
