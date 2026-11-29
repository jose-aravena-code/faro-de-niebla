import { describe, expect, it } from 'vitest';
import { CONFIG } from '../src/config';
import { step } from '../src/sim/step';
import { createWorld } from '../src/sim/world';
import type { StepInput, World } from '../src/sim/types';

// Jugadores automáticos simples para detectar desequilibrios groseros.
// No demuestran diversión ni equilibrio fino: eso se evalúa jugando.

type Brain = (w: World) => StepInput;
const toward = (w: World, x: number, y: number): StepInput => ({ mx: x - w.hero.x, my: y - w.hero.y });

/** Pasivo: construye con lo que tiene y se queda junto al faro toda la partida. */
const passive: Brain = w => {
  const actions: StepInput['actions'] = [];
  if (w.pendingChoice) actions.push({ type: 'choose', upgrade: w.pendingChoice[0] });
  const free = w.slots.find(s => !s.tower && s.id % 2 === 0);
  if (w.phase === 'day' && free && w.wood >= CONFIG.towers.brasero.cost) actions.push({ type: 'build', slot: free.id, kind: 'brasero' });
  return { ...toward(w, 0, 60), actions };
};

/** Activo: de día junta madera y construye; de noche persigue brasas y vuelve si el faro sufre. */
const active: Brain = w => {
  const actions: StepInput['actions'] = [];
  if (w.pendingChoice) actions.push({ type: 'choose', upgrade: w.pendingChoice.includes('damage') ? 'damage' : w.pendingChoice[0] });
  if (w.phase === 'day') {
    const damaged = w.towers.find(t => t.hp < t.maxHp * 0.6);
    if (damaged) actions.push({ type: 'repair', slot: damaged.slotId });
    const free = w.slots.find(s => !s.tower);
    if (free) { const kind = w.towers.length % 2 ? 'brasero' : 'ballesta'; if (w.wood >= CONFIG.towers[kind].cost) actions.push({ type: 'build', slot: free.id, kind }); }
    if (w.phaseT > CONFIG.cycle.daySeconds - 6) return { ...toward(w, 0, 60), actions };
    let best = null, bd = Infinity;
    for (const t of w.trees) { if (t.wood <= 0) continue; const d = (t.x - w.hero.x) ** 2 + (t.y - w.hero.y) ** 2; if (d < bd) { bd = d; best = t; } }
    return best ? { ...toward(w, best.x, best.y), actions } : { ...toward(w, 0, 60), actions };
  }
  if (w.lighthouse.hp < w.lighthouse.maxHp * 0.5 || w.hero.hp < w.hero.maxHp * 0.35) return { ...toward(w, 0, 60), actions };
  let em = null, bd = 260 * 260;
  for (const e of w.embers) { const d = (e.x - w.hero.x) ** 2 + (e.y - w.hero.y) ** 2; if (d < bd) { bd = d; em = e; } }
  return em ? { ...toward(w, em.x, em.y), actions } : { ...toward(w, 0, 60), actions };
};

function play(seed: number, brain: Brain) {
  const w = createWorld(seed);
  const max = Math.round((CONFIG.cycle.nights * (CONFIG.cycle.daySeconds + CONFIG.cycle.nightSeconds) + 10) / CONFIG.dt);
  for (let i = 0; i < max && w.phase !== 'won' && w.phase !== 'lost'; i++) step(w, brain(w));
  return { phase: w.phase, night: w.night, level: w.level, kills: w.stats.kills, towers: w.towers.length, lighthouse: Math.round(w.lighthouse.hp), reason: w.lostReason };
}

describe('jugadores automáticos (informativo)', () => {
  it('juega partidas completas sin errores y reporta resultados', () => {
    const rows: string[] = [];
    let passiveWins = 0, activeWins = 0;
    for (const seed of [1, 2, 3, 4, 5, 6]) {
      const p = play(seed, passive), a = play(seed, active);
      if (p.phase === 'won') passiveWins++;
      if (a.phase === 'won') activeWins++;
      rows.push(`semilla ${seed}: pasivo ${p.phase} (noche ${p.night}, nivel ${p.level}) · activo ${a.phase} (noche ${a.night}, nivel ${a.level}, torres ${a.towers}, faro ${a.lighthouse})`);
    }
    console.log(rows.join('\n') + `\nvictorias: pasivo ${passiveWins}/6 · activo ${activeWins}/6`);
    expect(rows.length).toBe(6);
  });
});
