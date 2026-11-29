import type { World } from './types';

/** Generador mulberry32 con el estado guardado en el mundo: misma semilla y mismas entradas, mismo resultado. */
export function random(w: World): number {
  w.rng = (w.rng + 0x6d2b79f5) | 0;
  let t = Math.imul(w.rng ^ (w.rng >>> 15), 1 | w.rng);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

export const randRange = (w: World, a: number, b: number) => a + random(w) * (b - a);
