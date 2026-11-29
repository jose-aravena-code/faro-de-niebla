import { CONFIG, UPGRADE_KINDS } from '../config';
import type { EnemyKind, UpgradeKind } from '../config';
import { random, randRange } from './rng';
import type { Action, Enemy, StepInput, Tower, World } from './types';

const C = CONFIG;
const dist2 = (a: { x: number; y: number }, b: { x: number; y: number }) => (a.x - b.x) ** 2 + (a.y - b.y) ** 2;

// ── Valores derivados de las mejoras ──
export const heroDamage = (w: World) => C.hero.attackDamage * (1 + C.upgrades.damage.step * w.upgrades.damage);
export const heroRange = (w: World) => C.hero.attackRange * (1 + C.upgrades.range.step * w.upgrades.range);
export const heroSpeed = (w: World) => C.hero.speed * (1 + C.upgrades.speed.step * w.upgrades.speed);
export const towerRateMult = (w: World) => 1 + C.upgrades.towerRate.step * w.upgrades.towerRate;
export const baseLightRadius = (w: World) => C.light.dayRadius * (1 + C.upgrades.lightRadius.step * w.upgrades.lightRadius);
export const minLightRadius = (w: World) => C.light.minNightRadius * (1 + C.upgrades.lightRadius.step * w.upgrades.lightRadius);
export const inLight = (w: World, p: { x: number; y: number }) => p.x * p.x + p.y * p.y < w.lightRadius * w.lightRadius;

/** Costo en madera de reparar una torre (cada 25 % de vida faltante, redondeado hacia arriba). */
export function repairCost(t: Tower): number {
  const missing = 1 - t.hp / t.maxHp;
  if (missing <= 0.001) return 0;
  return Math.ceil(missing / 0.25) * C.towers.repairCostPerQuarter;
}

/** Mejoras que todavía se pueden ofrecer (no han llegado a su máximo). */
export function availableUpgrades(w: World): UpgradeKind[] {
  return UPGRADE_KINDS.filter(k => w.upgrades[k] < C.upgrades[k].max && !(k === 'heal' && w.lighthouse.hp >= w.lighthouse.maxHp));
}

// ── Acciones del jugador ──
function applyAction(w: World, a: Action): void {
  if (a.type === 'choose') {
    if (!w.pendingChoice || !w.pendingChoice.includes(a.upgrade)) return;
    applyUpgrade(w, a.upgrade);
    w.pendingChoice = null;
    checkLevelUp(w); // puede haber más niveles acumulados
    return;
  }
  if (w.phase !== 'day') return; // construir y reparar solo de día
  const slot = w.slots.find(s => s.id === a.slot);
  if (!slot) return;
  if (a.type === 'build') {
    if (slot.tower) return;
    const spec = C.towers[a.kind];
    if (w.wood < spec.cost) return;
    w.wood -= spec.cost;
    const t: Tower = { id: w.nextId++, kind: a.kind, hp: spec.hp, maxHp: spec.hp, cd: 0, slotId: slot.id, x: slot.x, y: slot.y, lastFire: -10 };
    slot.tower = t; w.towers.push(t); w.stats.towersBuilt++;
  } else if (a.type === 'repair') {
    const t = slot.tower; if (!t) return;
    const cost = repairCost(t);
    if (cost <= 0 || w.wood < cost) return;
    w.wood -= cost; t.hp = t.maxHp;
  }
}

function applyUpgrade(w: World, k: UpgradeKind): void {
  w.upgrades[k]++;
  if (k === 'heal') w.lighthouse.hp = Math.min(w.lighthouse.maxHp, w.lighthouse.hp + w.lighthouse.maxHp * C.upgrades.heal.step);
}

function checkLevelUp(w: World): void {
  if (w.pendingChoice || w.xp < w.xpToNext) return;
  w.xp -= w.xpToNext; w.level++; w.xpToNext += C.levels.growth;
  const pool = availableUpgrades(w);
  if (!pool.length) { checkLevelUp(w); return; }
  const opts: UpgradeKind[] = [];
  while (opts.length < 3 && pool.length) opts.push(pool.splice(Math.floor(random(w) * pool.length), 1)[0]);
  w.pendingChoice = opts;
  w.events.push({ type: 'levelUp' });
}

// ── Oleadas ──
function spawnWave(w: World, angle: number, nieblin: number, cangrejo: number): void {
  const R = C.world.islandRadius - 20;
  const add = (kind: EnemyKind) => {
    const s = C.enemies[kind];
    const a = angle + randRange(w, -0.18, 0.18), r = R - randRange(w, 0, C.waves.spawnSpread);
    w.enemies.push({ id: w.nextId++, kind, x: Math.cos(a) * r, y: Math.sin(a) * r, hp: s.hp, maxHp: s.hp, speed: s.speed * randRange(w, 0.9, 1.1), radius: s.radius, attackCd: 0, dead: false, targetTowerId: null, hitT: -10 });
  };
  for (let i = 0; i < nieblin; i++) add('nieblin');
  for (let i = 0; i < cangrejo; i++) add('cangrejo');
}

function updateWaves(w: World): void {
  const cfg = C.waves.nights[Math.min(w.night, C.waves.nights.length) - 1];
  const nightEnd = C.cycle.nightSeconds;
  // anunciar la próxima oleada con anticipación (si queda tiempo de noche)
  if (w.phaseT >= w.nextWaveAt - C.waves.warningSeconds && !w.warnings.length && w.nextWaveAt < nightEnd - 6) {
    const base = random(w) * Math.PI * 2;
    for (let d = 0; d < cfg.directions; d++) {
      const angle = base + (d * Math.PI * 2) / cfg.directions + randRange(w, -0.4, 0.4);
      w.warnings.push({ angle, at: w.nextWaveAt, nieblin: Math.ceil(cfg.nieblin / cfg.directions), cangrejo: d < cfg.cangrejo ? Math.ceil(cfg.cangrejo / Math.max(1, cfg.directions)) : 0 });
    }
  }
  if (w.warnings.length && w.phaseT >= w.warnings[0].at) {
    for (const wr of w.warnings) spawnWave(w, wr.angle, wr.nieblin, wr.cangrejo);
    w.warnings = [];
    w.nextWaveAt += cfg.interval;
  }
}

// ── Transiciones de día y noche ──
function updatePhase(w: World): void {
  if (w.phase === 'day' && w.phaseT >= C.cycle.daySeconds) {
    w.phase = 'night'; w.phaseT = 0; w.nextWaveAt = 4; w.warnings = [];
    w.events.push({ type: 'dusk' });
  } else if (w.phase === 'night' && w.phaseT >= C.cycle.nightSeconds) {
    if (w.night >= C.cycle.nights) { w.phase = 'won'; return; }
    // amanecer: la niebla se retira con sus criaturas y los árboles vuelven a dar madera
    w.phase = 'day'; w.phaseT = 0; w.night++;
    w.enemies = []; w.bolts = []; w.warnings = []; w.embers = [];
    for (const t of w.trees) t.wood = Math.min(t.maxWood, t.wood + C.wood.regrowPerDawn);
    w.events.push({ type: 'dawn' });
  }
}

function updateLight(w: World, dt: number): void {
  const base = baseLightRadius(w);
  if (w.phase === 'night') {
    const f = Math.min(1, w.phaseT / C.cycle.nightSeconds);
    w.lightRadius = base - (base - minLightRadius(w)) * f;
  } else {
    // al amanecer el radio se recupera en unos segundos
    w.lightRadius = Math.min(base, w.lightRadius + (base - minLightRadius(w)) * dt / 3);
  }
}

// ── Heroína ──
function updateHero(w: World, input: StepInput, dt: number): void {
  const h = w.hero;
  let mx = Number.isFinite(input.mx) ? input.mx : 0, my = Number.isFinite(input.my) ? input.my : 0;
  const len = Math.hypot(mx, my);
  if (len > 1) { mx /= len; my /= len; }
  if (len > 0.05) h.facing = Math.atan2(my, mx);
  const sp = heroSpeed(w);
  h.x += mx * sp * dt; h.y += my * sp * dt;
  // dentro de la isla y fuera del faro
  const R = C.world.islandRadius - C.hero.radius, d = Math.hypot(h.x, h.y);
  if (d > R) { h.x *= R / d; h.y *= R / d; }
  const minD = C.lighthouse.radius + C.hero.radius;
  if (d < minD) { const k = minD / Math.max(d, 0.001); h.x = d > 0.001 ? h.x * k : minD; h.y = d > 0.001 ? h.y * k : 0; }

  if (h.hurtCd > 0) h.hurtCd -= dt;
  if (w.phase === 'day' && inLight(w, h)) h.hp = Math.min(h.maxHp, h.hp + C.hero.dayRegenInLight * dt);

  // recolectar: quedarse cerca de un árbol con madera
  let tree = null, best = C.hero.gatherRange ** 2;
  for (const t of w.trees) { if (t.wood <= 0) continue; const dd = dist2(t, h); if (dd < best) { best = dd; tree = t; } }
  if (tree) {
    h.gatherT += dt;
    if (h.gatherT >= C.hero.gatherSeconds) { h.gatherT = 0; tree.wood--; w.wood++; w.stats.woodCollected++; w.events.push({ type: 'gathered', x: tree.x, y: tree.y }); }
  } else h.gatherT = 0;

  // atacar al enemigo vivo más cercano dentro del alcance
  h.attackCd -= dt;
  if (h.attackCd <= 0) {
    const r2 = heroRange(w) ** 2;
    let target: Enemy | null = null, bd = r2;
    for (const e of w.enemies) { if (e.dead) continue; const dd = dist2(e, h); if (dd < bd) { bd = dd; target = e; } }
    if (target) {
      damageEnemy(w, target, heroDamage(w));
      h.lastShot = { x: target.x, y: target.y, t: w.time };
      h.attackCd = 1 / C.hero.attacksPerSecond;
    }
  }

  // brasas: se atraen al acercarse y suben la experiencia
  const mag2 = C.hero.pickupMagnet ** 2, take2 = (C.hero.radius + C.embers.radius) ** 2;
  for (const em of w.embers) {
    if (em.dead) continue;
    em.age += dt;
    if (em.age > C.embers.lifetime) { em.dead = true; continue; }
    const dd = dist2(em, h);
    if (dd < mag2) { const dl = Math.sqrt(dd) || 1, pull = Math.min(dl, 320 * dt); em.x += ((h.x - em.x) / dl) * pull; em.y += ((h.y - em.y) / dl) * pull; }
    if (dist2(em, h) < take2) { em.dead = true; w.xp += em.value; w.stats.embersCollected += em.value; w.events.push({ type: 'ember', x: em.x, y: em.y }); }
  }
}

function hurtHero(w: World, dmg: number): void {
  const h = w.hero;
  if (h.hurtCd > 0) return;
  h.hp -= dmg; h.hurtCd = C.hero.hurtCooldown;
  w.events.push({ type: 'heroHit', x: h.x, y: h.y });
}

function damageEnemy(w: World, e: Enemy, dmg: number): void {
  if (e.dead) return;
  e.hp -= dmg; e.hitT = w.time;
  w.events.push({ type: 'enemyHit', x: e.x, y: e.y });
  if (e.hp <= 0) {
    e.dead = true; w.stats.kills++;
    const s = C.enemies[e.kind];
    if (random(w) < s.emberChance) w.embers.push({ id: w.nextId++, x: e.x, y: e.y, value: s.embers, age: 0, dead: false });
    w.events.push({ type: 'enemyDied', x: e.x, y: e.y, kind: e.kind });
  }
}

// ── Enemigos ──
function updateEnemies(w: World, dt: number): void {
  const h = w.hero, LR = C.lighthouse.radius;
  for (const e of w.enemies) {
    if (e.dead) continue;
    const s = C.enemies[e.kind];
    const slow = inLight(w, e) ? C.light.enemySlow : 1;
    let tx = 0, ty = 0, reach = LR + e.radius, targetTower: Tower | null = null, targetHero = false;

    if (e.kind === 'cangrejo') {
      // los cangrejos priorizan una torre cercana; si no hay, van al faro
      if (e.targetTowerId !== null) targetTower = w.towers.find(t => t.id === e.targetTowerId && t.hp > 0) ?? null;
      if (!targetTower) {
        e.targetTowerId = null; let bd = 260 * 260;
        for (const t of w.towers) { if (t.hp <= 0) continue; const dd = dist2(t, e); if (dd < bd) { bd = dd; targetTower = t; } }
        if (targetTower) e.targetTowerId = targetTower.id;
      }
      if (targetTower) { tx = targetTower.x; ty = targetTower.y; reach = C.towers[targetTower.kind].radius + e.radius; }
    } else if (dist2(e, h) < 70 * 70) {
      // los nieblines se desvían a morder a la heroína si pasa cerca
      tx = h.x; ty = h.y; reach = C.hero.radius + e.radius; targetHero = true;
    }

    const dx = tx - e.x, dy = ty - e.y, d = Math.hypot(dx, dy) || 0.001;
    if (d > reach) {
      const step = Math.min(d - reach, e.speed * slow * dt);
      e.x += (dx / d) * step; e.y += (dy / d) * step;
    }
    e.attackCd -= dt;
    if (d <= reach + 2 && e.attackCd <= 0) {
      e.attackCd = s.attackInterval;
      if (targetTower) {
        targetTower.hp -= s.damage;
        if (targetTower.hp <= 0) destroyTower(w, targetTower);
      } else if (targetHero) hurtHero(w, s.damage);
      else { w.lighthouse.hp -= s.damage; w.lighthouse.hitT = w.time; w.events.push({ type: 'lighthouseHit' }); }
    }
    // contacto con la heroína: cualquier criatura que la toque la daña
    if (!targetHero && dist2(e, h) < (C.hero.radius + e.radius) ** 2) hurtHero(w, s.damage * 0.5);
  }
  // separación suave para que no se apilen en un punto
  const list = w.enemies;
  if (w.tick % 2 === 0) for (let i = 0; i < list.length; i++) {
    const a = list[i]; if (a.dead) continue;
    for (let j = i + 1; j < list.length; j++) {
      const b = list[j]; if (b.dead) continue;
      const rr = a.radius + b.radius, dx = b.x - a.x, dy = b.y - a.y;
      if (Math.abs(dx) > rr || Math.abs(dy) > rr) continue;
      const dd = Math.hypot(dx, dy);
      if (dd > 0.001 && dd < rr) { const push = (rr - dd) * 0.25; a.x -= (dx / dd) * push; a.y -= (dy / dd) * push; b.x += (dx / dd) * push; b.y += (dy / dd) * push; }
    }
  }
}

function destroyTower(w: World, t: Tower): void {
  if (t.hp > 0 && w.towers.includes(t)) return;
  t.hp = 0;
  const slot = w.slots.find(s => s.id === t.slotId);
  if (slot && slot.tower === t) slot.tower = null;
  if (w.towers.includes(t)) { w.towers = w.towers.filter(x => x !== t); w.stats.towersLost++; w.events.push({ type: 'towerDestroyed', x: t.x, y: t.y }); }
}

// ── Torres y proyectiles ──
function updateTowers(w: World, dt: number): void {
  const rate = towerRateMult(w);
  for (const t of w.towers) {
    if (t.hp <= 0) continue;
    const spec = C.towers[t.kind];
    t.cd -= dt * rate * (inLight(w, t) ? C.light.towerRateBonus : 1);
    if (t.cd > 0) continue;
    const r2 = spec.range ** 2;
    if (t.kind === 'brasero') {
      let hit = false;
      for (const e of w.enemies) if (!e.dead && dist2(e, t) < r2) { damageEnemy(w, e, spec.damage); hit = true; }
      if (hit) { t.cd = spec.interval; t.lastFire = w.time; }
    } else {
      // la ballesta apunta al enemigo más cercano al faro dentro de su alcance
      let target: Enemy | null = null, bd = Infinity;
      for (const e of w.enemies) { if (e.dead || dist2(e, t) > r2) continue; const dd = e.x * e.x + e.y * e.y; if (dd < bd) { bd = dd; target = e; } }
      if (target) {
        w.bolts.push({ id: w.nextId++, x: t.x, y: t.y, targetId: target.id, damage: spec.damage, speed: C.towers.ballesta.boltSpeed, dead: false });
        t.cd = spec.interval; t.lastFire = w.time;
      }
    }
  }
}

function updateBolts(w: World, dt: number): void {
  for (const b of w.bolts) {
    if (b.dead) continue;
    const e = w.enemies.find(x => x.id === b.targetId);
    if (!e || e.dead) { b.dead = true; continue; } // el objetivo murió: el virote se retira
    const dx = e.x - b.x, dy = e.y - b.y, d = Math.hypot(dx, dy), stepLen = b.speed * dt;
    if (d <= stepLen + e.radius) { damageEnemy(w, e, b.damage); b.dead = true; continue; }
    b.x += (dx / d) * stepLen; b.y += (dy / d) * stepLen;
  }
}

const isOver = (w: World) => w.phase === 'won' || w.phase === 'lost';

/** Avanza la simulación un paso fijo. Si hay una elección de mejora pendiente, solo procesa acciones. */
export function step(w: World, input: StepInput): void {
  w.events = [];
  if (w.phase === 'won' || w.phase === 'lost') return;
  for (const a of input.actions ?? []) applyAction(w, a);
  if (w.pendingChoice) return;

  const dt = C.dt;
  w.tick++; w.time += dt; w.phaseT += dt;
  updatePhase(w);
  if (isOver(w)) return;
  updateLight(w, dt);
  if (w.phase === 'night') updateWaves(w);
  updateHero(w, input, dt);
  updateTowers(w, dt);
  updateBolts(w, dt);
  updateEnemies(w, dt);

  // limpieza explícita: muertos, proyectiles resueltos y brasas apagadas
  w.enemies = w.enemies.filter(e => !e.dead);
  w.bolts = w.bolts.filter(b => !b.dead);
  w.embers = w.embers.filter(e => !e.dead);
  checkLevelUp(w);

  if (w.hero.hp <= 0) { w.hero.hp = 0; w.phase = 'lost'; w.lostReason = 'hero'; }
  else if (w.lighthouse.hp <= 0) { w.lighthouse.hp = 0; w.phase = 'lost'; w.lostReason = 'lighthouse'; }
}

/** Huella del estado para comprobar que la simulación es reproducible. */
export function worldHash(w: World): string {
  const r = (n: number) => Math.round(n * 1000);
  const parts = [w.tick, w.phase, w.night, r(w.hero.x), r(w.hero.y), r(w.hero.hp), r(w.lighthouse.hp), w.wood, w.xp, w.level, w.enemies.length, w.towers.length, w.stats.kills, w.rng];
  for (const e of w.enemies) parts.push(r(e.x), r(e.y), r(e.hp));
  for (const t of w.towers) parts.push(t.slotId, r(t.hp));
  return parts.join(',');
}
