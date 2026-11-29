import { CONFIG } from '../config';
import type { EnemyKind } from '../config';
import { heroRange } from '../sim/step';
import type { GameEvent, World } from '../sim/types';

const C = CONFIG;
const TAU = Math.PI * 2;

export interface Camera { x: number; y: number; scale: number; w: number; h: number; dpr: number; shake: number }

interface Particle { x: number; y: number; vx: number; vy: number; life: number; max: number; size: number; color: string; text?: string }

const COL = {
  sea: '#16314a', seaNight: '#0b1328', sand: '#d8c48f', grass: '#6f9b4b', grassNight: '#2c3d3a',
  outline: '#151022', gold: '#f4c25a', ember: '#ff8a3d', mist: '#8f86b8',
};

/** Dibujo del mundo: no modifica la simulación. */
export class Renderer {
  private readonly ctx: CanvasRenderingContext2D;
  private readonly dark = document.createElement('canvas');
  private readonly dctx: CanvasRenderingContext2D;
  private particles: Particle[] = [];
  private islandSeed = -1;
  private island: { x: number; y: number }[] = [];
  readonly cam: Camera = { x: 0, y: 0, scale: 1, w: 1, h: 1, dpr: 1, shake: 0 };
  selectedSlot: number | null = null;

  constructor(private readonly canvas: HTMLCanvasElement) {
    this.ctx = canvas.getContext('2d')!;
    this.dctx = this.dark.getContext('2d')!;
  }

  resize(): void {
    const dpr = Math.min(2, window.devicePixelRatio || 1), w = window.innerWidth, h = window.innerHeight;
    this.canvas.width = Math.round(w * dpr); this.canvas.height = Math.round(h * dpr);
    this.dark.width = this.canvas.width; this.dark.height = this.canvas.height;
    Object.assign(this.cam, { w, h, dpr, scale: Math.min(w, h) / 760 });
  }

  /** Coordenadas de pantalla (px CSS) a mundo. */
  toWorld(sx: number, sy: number) { const c = this.cam; return { x: (sx - c.w / 2) / c.scale + c.x, y: (sy - c.h / 2) / c.scale + c.y }; }

  reset(): void { this.particles = []; this.cam.shake = 0; this.selectedSlot = null; }

  /** Convierte los eventos de la simulación en efectos visuales. */
  addEffects(events: GameEvent[]): void {
    for (const e of events) {
      if (e.type === 'enemyDied') this.burst(e.x, e.y, e.kind === 'cangrejo' ? '#e9e4d8' : COL.mist, e.kind === 'cangrejo' ? 14 : 8);
      else if (e.type === 'enemyHit') this.burst(e.x, e.y, '#ffffff', 2);
      else if (e.type === 'heroHit') { this.burst(e.x, e.y, '#e2616b', 6); this.cam.shake = Math.max(this.cam.shake, 5); }
      else if (e.type === 'lighthouseHit') this.cam.shake = Math.max(this.cam.shake, 3);
      else if (e.type === 'towerDestroyed') { this.burst(e.x, e.y, '#8a6a45', 18); this.cam.shake = 8; }
      else if (e.type === 'gathered') this.text(e.x, e.y - 20, '+1 🪵', '#f4efe2');
      else if (e.type === 'ember') this.burst(e.x, e.y, COL.ember, 5);
    }
    if (this.particles.length > 500) this.particles.splice(0, this.particles.length - 500);
  }

  private burst(x: number, y: number, color: string, n: number): void {
    for (let i = 0; i < n; i++) { const a = Math.random() * TAU, s = 40 + Math.random() * 120; this.particles.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: 0, max: 0.35 + Math.random() * 0.3, size: 2 + Math.random() * 3, color }); }
  }
  private text(x: number, y: number, text: string, color: string): void { this.particles.push({ x, y, vx: 0, vy: -40, life: 0, max: 0.9, size: 14, color, text }); }

  draw(w: World, realDt: number): void {
    const { ctx, cam } = this;
    // la cámara sigue a la heroína con suavidad
    const k = Math.min(1, realDt * 6);
    cam.x += (w.hero.x - cam.x) * k; cam.y += (w.hero.y - cam.y) * k;
    cam.shake = Math.max(0, cam.shake - realDt * 20);
    const sx = (Math.random() - 0.5) * cam.shake, sy = (Math.random() - 0.5) * cam.shake;
    const night = w.phase === 'night' ? 1 : 0;
    const dusk = w.phase === 'day' ? Math.max(0, (w.phaseT - (C.cycle.daySeconds - 8)) / 8) : w.phase === 'night' ? 1 : 0;

    ctx.setTransform(cam.dpr, 0, 0, cam.dpr, 0, 0);
    ctx.fillStyle = mix(COL.sea, COL.seaNight, dusk);
    ctx.fillRect(0, 0, cam.w, cam.h);
    ctx.setTransform(cam.dpr * cam.scale, 0, 0, cam.dpr * cam.scale, cam.dpr * (cam.w / 2 - cam.x * cam.scale + sx), cam.dpr * (cam.h / 2 - cam.y * cam.scale + sy));

    this.drawIsland(w, dusk);
    this.drawLightEdge(w);
    this.drawSlots(w);
    for (const t of w.trees) this.drawTree(t.x, t.y, t.wood, t.maxWood);
    for (const em of w.embers) this.drawEmber(em.x, em.y, em.age, w.time);
    for (const t of w.towers) this.drawTower(w, t);
    this.drawLighthouse(w);
    for (const e of w.enemies) this.drawEnemy(e.kind, e.x, e.y, e.radius, e.hp / e.maxHp, w.time - e.hitT < 0.1, w.time);
    for (const b of w.bolts) { ctx.strokeStyle = '#f4efe2'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(b.x, b.y); ctx.lineTo(b.x - 8, b.y - 2); ctx.stroke(); }
    this.drawHero(w);
    this.drawParticles(realDt);

    // oscuridad de la noche con la luz del faro y del farol recortadas
    if (dusk > 0) this.drawDarkness(w, dusk);
    this.drawWarnings(w);
    if (night) this.drawMist(w);
  }

  private islandShape(w: World): { x: number; y: number }[] {
    if (this.islandSeed !== w.seed) {
      this.islandSeed = w.seed;
      const p1 = (w.seed % 97) / 15, p2 = (w.seed % 89) / 11, R = C.world.islandRadius;
      this.island = Array.from({ length: 72 }, (_, i) => { const a = (i / 72) * TAU, r = R + 22 * Math.sin(a * 3 + p1) + 14 * Math.sin(a * 7 + p2); return { x: Math.cos(a) * r, y: Math.sin(a) * r }; });
    }
    return this.island;
  }

  private drawIsland(w: World, dusk: number): void {
    const ctx = this.ctx, pts = this.islandShape(w);
    const path = (grow: number) => { ctx.beginPath(); pts.forEach((p, i) => { const k = 1 + grow / C.world.islandRadius; i ? ctx.lineTo(p.x * k, p.y * k) : ctx.moveTo(p.x * k, p.y * k); }); ctx.closePath(); };
    ctx.fillStyle = mix(COL.sand, '#55506b', dusk); path(26); ctx.fill();
    ctx.fillStyle = mix(COL.grass, COL.grassNight, dusk); path(0); ctx.fill();
    // manchas de pasto para dar textura
    ctx.fillStyle = mix('#5f8a3e', '#26352f', dusk);
    for (let i = 0; i < 40; i++) { const a = i * 2.39996, r = 120 + ((i * 97) % 560); ctx.beginPath(); ctx.ellipse(Math.cos(a) * r, Math.sin(a) * r, 34, 20, a, 0, TAU); ctx.fill(); }
  }

  private drawLightEdge(w: World): void {
    const ctx = this.ctx;
    ctx.save(); ctx.setLineDash([14, 10]); ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(244,194,90,0.75)';
    ctx.beginPath(); ctx.arc(0, 0, w.lightRadius, 0, TAU); ctx.stroke(); ctx.restore();
  }

  private drawSlots(w: World): void {
    const ctx = this.ctx;
    for (const s of w.slots) {
      if (s.tower) continue;
      const sel = this.selectedSlot === s.id;
      ctx.save(); ctx.setLineDash([5, 5]); ctx.lineWidth = sel ? 3 : 2;
      ctx.strokeStyle = w.phase === 'day' ? (sel ? '#ffffff' : 'rgba(255,255,255,0.7)') : 'rgba(255,255,255,0.2)';
      ctx.beginPath(); ctx.arc(s.x, s.y, 20, 0, TAU); ctx.stroke(); ctx.restore();
      if (w.phase === 'day') { ctx.fillStyle = 'rgba(255,255,255,0.85)'; ctx.font = 'bold 22px system-ui'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('+', s.x, s.y + 1); }
    }
  }

  private drawTree(x: number, y: number, wood: number, max: number): void {
    const ctx = this.ctx;
    if (wood <= 0) { ctx.fillStyle = '#6b4b2f'; outline(ctx, () => { ctx.beginPath(); ctx.arc(x, y, 8, 0, TAU); }); return; }
    ctx.fillStyle = 'rgba(0,0,0,0.22)'; ctx.beginPath(); ctx.ellipse(x + 5, y + 8, 26, 16, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = '#2f6b2c'; outline(ctx, () => { ctx.beginPath(); ctx.arc(x, y, 24, 0, TAU); });
    ctx.fillStyle = '#4b8b3c'; ctx.beginPath(); ctx.arc(x - 6, y - 7, 13, 0, TAU); ctx.fill();
    for (let i = 0; i < max; i++) { ctx.fillStyle = i < wood ? '#c99a5b' : 'rgba(0,0,0,0.35)'; ctx.beginPath(); ctx.arc(x - (max - 1) * 5 + i * 10, y + 32, 3.5, 0, TAU); ctx.fill(); }
  }

  private drawEmber(x: number, y: number, age: number, time: number): void {
    const ctx = this.ctx, fade = age > C.embers.lifetime - 5 ? (Math.sin(time * 20) > 0 ? 0.35 : 1) : 1;
    ctx.globalAlpha = fade;
    const g = ctx.createRadialGradient(x, y, 0, x, y, 16); g.addColorStop(0, 'rgba(255,170,80,0.9)'); g.addColorStop(1, 'rgba(255,120,40,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, 16, 0, TAU); ctx.fill();
    ctx.fillStyle = COL.ember; ctx.beginPath(); ctx.arc(x, y, C.embers.radius * (0.9 + 0.15 * Math.sin(time * 8 + x)), 0, TAU); ctx.fill();
    ctx.globalAlpha = 1;
  }

  private drawTower(w: World, t: World['towers'][number]): void {
    const ctx = this.ctx, spec = C.towers[t.kind], firing = w.time - t.lastFire < 0.12;
    if (this.selectedSlot === t.slotId) { ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(t.x, t.y, spec.range, 0, TAU); ctx.stroke(); }
    ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.beginPath(); ctx.ellipse(t.x + 4, t.y + 6, 20, 13, 0, 0, TAU); ctx.fill();
    if (t.kind === 'brasero') {
      ctx.fillStyle = '#7d7a72'; outline(ctx, () => { ctx.beginPath(); ctx.arc(t.x, t.y, 17, 0, TAU); });
      ctx.fillStyle = '#3a3530'; ctx.beginPath(); ctx.arc(t.x, t.y, 11, 0, TAU); ctx.fill();
      const fl = 1 + 0.15 * Math.sin(w.time * 18 + t.id);
      ctx.fillStyle = firing ? '#fff2b0' : '#ff9a30'; ctx.beginPath(); ctx.arc(t.x, t.y, 8 * fl, 0, TAU); ctx.fill();
      if (firing) { ctx.strokeStyle = 'rgba(255,150,50,0.55)'; ctx.lineWidth = 6; ctx.beginPath(); ctx.arc(t.x, t.y, spec.range * 0.95, 0, TAU); ctx.stroke(); }
    } else {
      ctx.fillStyle = '#7a5636'; outline(ctx, () => { ctx.beginPath(); ctx.rect(t.x - 14, t.y - 14, 28, 28); });
      ctx.save(); ctx.translate(t.x, t.y); ctx.rotate(-Math.PI / 4 + (firing ? 0.1 : 0));
      ctx.strokeStyle = '#3b2a1c'; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(0, 4, 15, Math.PI * 1.15, Math.PI * 1.85); ctx.stroke();
      ctx.strokeStyle = '#d9cdb5'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(0, 14); ctx.lineTo(0, -16); ctx.stroke();
      ctx.restore();
    }
    hpBar(ctx, t.x, t.y - 28, 34, t.hp / t.maxHp, '#7bc96f');
  }

  private drawLighthouse(w: World): void {
    const ctx = this.ctx, R = C.lighthouse.radius, hit = w.time - w.lighthouse.hitT < 0.12;
    ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.beginPath(); ctx.ellipse(6, 9, R + 6, R - 4, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = hit ? '#ffd0d0' : '#f2ede2'; outline(ctx, () => { ctx.beginPath(); ctx.arc(0, 0, R, 0, TAU); });
    ctx.strokeStyle = '#c0392b'; ctx.lineWidth = 6; ctx.beginPath(); ctx.arc(0, 0, R - 8, 0, TAU); ctx.stroke();
    ctx.fillStyle = '#3a3530'; ctx.beginPath(); ctx.arc(0, 0, 11, 0, TAU); ctx.fill();
    ctx.fillStyle = COL.gold; ctx.beginPath(); ctx.arc(0, 0, 7 + Math.sin(w.time * 3), 0, TAU); ctx.fill();
    // haz giratorio
    if (w.phase !== 'day' || w.phaseT > C.cycle.daySeconds - 10) {
      const a = w.time * 0.9;
      const g = ctx.createRadialGradient(0, 0, 10, 0, 0, w.lightRadius * 1.6);
      g.addColorStop(0, 'rgba(255,230,150,0.35)'); g.addColorStop(1, 'rgba(255,230,150,0)');
      ctx.fillStyle = g;
      for (const off of [0, Math.PI]) { ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, w.lightRadius * 1.6, a + off - 0.18, a + off + 0.18); ctx.closePath(); ctx.fill(); }
    }
    hpBar(ctx, 0, -R - 16, 70, w.lighthouse.hp / w.lighthouse.maxHp, COL.gold);
  }

  private drawEnemy(kind: EnemyKind, x: number, y: number, r: number, hpF: number, hit: boolean, time: number): void {
    const ctx = this.ctx;
    ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.beginPath(); ctx.ellipse(x + 3, y + 5, r, r * 0.6, 0, 0, TAU); ctx.fill();
    if (kind === 'nieblin') {
      const wob = Math.sin(time * 9 + x * 0.1) * 1.5;
      ctx.fillStyle = hit ? '#ffffff' : '#9a8fc4';
      outline(ctx, () => { ctx.beginPath(); for (let i = 0; i <= 10; i++) { const a = (i / 10) * TAU, rr = r + (i % 2 ? 2.5 + wob * 0.5 : 0); i ? ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr) : ctx.moveTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); } ctx.closePath(); });
      ctx.fillStyle = '#ffe066'; ctx.beginPath(); ctx.arc(x - 3.5, y - 2, 2.2, 0, TAU); ctx.arc(x + 3.5, y - 2, 2.2, 0, TAU); ctx.fill();
    } else {
      ctx.fillStyle = hit ? '#ffffff' : '#ece6d6';
      outline(ctx, () => { ctx.beginPath(); ctx.ellipse(x, y, r, r * 0.75, 0, 0, TAU); });
      ctx.fillStyle = '#c9bfa8';
      for (const sd of [-1, 1]) outline(ctx, () => { ctx.beginPath(); ctx.ellipse(x + sd * (r + 4), y - r * 0.5, 6, 4.5, sd * 0.5, 0, TAU); });
      ctx.fillStyle = '#1b140f'; ctx.beginPath(); ctx.arc(x - 4, y - r * 0.45, 2, 0, TAU); ctx.arc(x + 4, y - r * 0.45, 2, 0, TAU); ctx.fill();
      if (hpF < 1) hpBar(ctx, x, y - r - 9, 28, hpF, '#e2616b');
    }
  }

  private drawHero(w: World): void {
    const ctx = this.ctx, h = w.hero, r = C.hero.radius, hurt = h.hurtCd > C.hero.hurtCooldown - 0.15;
    if (h.lastShot && w.time - h.lastShot.t < 0.08) { ctx.strokeStyle = 'rgba(255,230,140,0.95)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(h.x, h.y); ctx.lineTo(h.lastShot.x, h.lastShot.y); ctx.stroke(); }
    if (w.phase === 'night') { ctx.strokeStyle = 'rgba(244,194,90,0.18)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(h.x, h.y, heroRange(w), 0, TAU); ctx.stroke(); }
    ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.beginPath(); ctx.ellipse(h.x + 3, h.y + 5, r, r * 0.65, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = hurt ? '#ffb0b0' : '#2e4a7a'; outline(ctx, () => { ctx.beginPath(); ctx.arc(h.x, h.y, r, 0, TAU); });
    ctx.fillStyle = '#e8c9a0'; ctx.beginPath(); ctx.arc(h.x + Math.cos(h.facing) * 3, h.y + Math.sin(h.facing) * 3, 6.5, 0, TAU); ctx.fill();
    // farol
    const lx = h.x + Math.cos(h.facing + 0.9) * (r + 3), ly = h.y + Math.sin(h.facing + 0.9) * (r + 3);
    ctx.fillStyle = COL.gold; outline(ctx, () => { ctx.beginPath(); ctx.arc(lx, ly, 5, 0, TAU); });
    if (h.gatherT > 0) { ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(h.x, h.y, r + 7, -Math.PI / 2, -Math.PI / 2 + TAU * (h.gatherT / C.hero.gatherSeconds)); ctx.stroke(); }
  }

  private drawParticles(dt: number): void {
    const ctx = this.ctx;
    for (const p of this.particles) {
      p.life += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 0.92; p.vy *= 0.92;
      const a = 1 - p.life / p.max; if (a <= 0) continue;
      ctx.globalAlpha = a;
      if (p.text) { ctx.fillStyle = p.color; ctx.font = `bold ${p.size}px system-ui`; ctx.textAlign = 'center'; ctx.fillText(p.text, p.x, p.y); }
      else { ctx.fillStyle = p.color; ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, TAU); ctx.fill(); }
    }
    ctx.globalAlpha = 1;
    this.particles = this.particles.filter(p => p.life < p.max);
  }

  private drawDarkness(w: World, dusk: number): void {
    const { dctx, cam, ctx } = this, D = this.dark;
    dctx.setTransform(1, 0, 0, 1, 0, 0); dctx.globalCompositeOperation = 'source-over'; dctx.clearRect(0, 0, D.width, D.height);
    dctx.fillStyle = `rgba(14,10,40,${0.78 * dusk})`; dctx.fillRect(0, 0, D.width, D.height);
    dctx.setTransform(cam.dpr * cam.scale, 0, 0, cam.dpr * cam.scale, cam.dpr * (cam.w / 2 - cam.x * cam.scale), cam.dpr * (cam.h / 2 - cam.y * cam.scale));
    dctx.globalCompositeOperation = 'destination-out';
    const hole = (x: number, y: number, r: number, soft: number) => { const g = dctx.createRadialGradient(x, y, r * soft, x, y, r); g.addColorStop(0, 'rgba(0,0,0,1)'); g.addColorStop(1, 'rgba(0,0,0,0)'); dctx.fillStyle = g; dctx.beginPath(); dctx.arc(x, y, r, 0, TAU); dctx.fill(); };
    hole(0, 0, w.lightRadius * 1.06, 0.88);
    hole(w.hero.x, w.hero.y, 95, 0.3);
    for (const em of w.embers) hole(em.x, em.y, 26, 0.2);
    for (const t of w.towers) if (t.kind === 'brasero') hole(t.x, t.y, 60, 0.3);
    ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(D, 0, 0); ctx.restore();
    // tinte cálido dentro de la luz
    ctx.fillStyle = `rgba(255,200,110,${0.06 * dusk})`; ctx.beginPath(); ctx.arc(0, 0, w.lightRadius, 0, TAU); ctx.fill();
  }

  private drawMist(w: World): void {
    const ctx = this.ctx, R = C.world.islandRadius;
    for (let i = 0; i < 26; i++) {
      const a = i * 0.2418 * TAU + w.time * 0.03, r = R - 40 + 50 * Math.sin(w.time * 0.4 + i);
      ctx.fillStyle = 'rgba(170,160,210,0.10)'; ctx.beginPath(); ctx.arc(Math.cos(a) * r, Math.sin(a) * r, 90, 0, TAU); ctx.fill();
    }
  }

  private drawWarnings(w: World): void {
    const ctx = this.ctx, cam = this.cam;
    for (const wr of w.warnings) {
      const left = Math.max(0, wr.at - w.phaseT), pulse = 0.6 + 0.4 * Math.sin(w.time * 10);
      const R = C.world.islandRadius - 40, x = Math.cos(wr.angle) * R, y = Math.sin(wr.angle) * R;
      ctx.fillStyle = `rgba(226,97,107,${0.25 * pulse})`; ctx.beginPath(); ctx.arc(x, y, 70, 0, TAU); ctx.fill();
      ctx.save(); ctx.translate(x, y); ctx.rotate(wr.angle + Math.PI);
      ctx.fillStyle = `rgba(255,120,120,${pulse})`; ctx.beginPath(); ctx.moveTo(26, 0); ctx.lineTo(-10, -16); ctx.lineTo(-10, 16); ctx.closePath(); ctx.fill(); ctx.restore();
      ctx.fillStyle = '#ffffff'; ctx.font = 'bold 20px system-ui'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(String(Math.ceil(left)), x, y - 44);
      // flecha en el borde de la pantalla si la oleada viene de fuera de la vista
      const sxp = (x - cam.x) * cam.scale + cam.w / 2, syp = (y - cam.y) * cam.scale + cam.h / 2;
      if (sxp < 0 || sxp > cam.w || syp < 0 || syp > cam.h) {
        ctx.save(); ctx.setTransform(cam.dpr, 0, 0, cam.dpr, 0, 0);
        const ang = Math.atan2(syp - cam.h / 2, sxp - cam.w / 2), m = 34;
        const ex = cam.w / 2 + Math.cos(ang) * (cam.w / 2 - m), ey = cam.h / 2 + Math.sin(ang) * (cam.h / 2 - m);
        const cx = Math.max(m, Math.min(cam.w - m, ex)), cy = Math.max(m + 70, Math.min(cam.h - m, ey));
        ctx.translate(cx, cy); ctx.rotate(ang);
        ctx.fillStyle = `rgba(255,110,110,${pulse})`; ctx.beginPath(); ctx.moveTo(18, 0); ctx.lineTo(-10, -13); ctx.lineTo(-10, 13); ctx.closePath(); ctx.fill();
        ctx.restore();
      }
    }
  }
}

/** Joystick virtual dibujado en coordenadas de pantalla. */
export function drawJoystick(r: Renderer, joy: { active: boolean; ox: number; oy: number; x: number; y: number }): void {
  if (!joy.active) return;
  const ctx = (r as unknown as { ctx: CanvasRenderingContext2D }).ctx, c = r.cam;
  ctx.save(); ctx.setTransform(c.dpr, 0, 0, c.dpr, 0, 0);
  const dx = joy.x - joy.ox, dy = joy.y - joy.oy, d = Math.hypot(dx, dy), m = Math.min(d, 56), k = d > 0 ? m / d : 0;
  ctx.fillStyle = 'rgba(255,255,255,0.12)'; ctx.strokeStyle = 'rgba(255,255,255,0.4)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(joy.ox, joy.oy, 56, 0, TAU); ctx.fill(); ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.55)'; ctx.beginPath(); ctx.arc(joy.ox + dx * k, joy.oy + dy * k, 24, 0, TAU); ctx.fill();
  ctx.restore();
}

function outline(ctx: CanvasRenderingContext2D, path: () => void): void {
  path(); ctx.fill(); ctx.lineWidth = 2.2; ctx.strokeStyle = COL.outline; ctx.stroke();
}
function hpBar(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, f: number, color: string): void {
  ctx.fillStyle = 'rgba(0,0,0,0.55)'; ctx.fillRect(x - w / 2 - 1, y - 1, w + 2, 7);
  ctx.fillStyle = color; ctx.fillRect(x - w / 2, y, w * Math.max(0, Math.min(1, f)), 5);
}
function mix(a: string, b: string, t: number): string {
  const p = (h: string) => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  const [r1, g1, b1] = p(a), [r2, g2, b2] = p(b), k = Math.max(0, Math.min(1, t));
  return `rgb(${Math.round(r1 + (r2 - r1) * k)},${Math.round(g1 + (g2 - g1) * k)},${Math.round(b1 + (b2 - b1) * k)})`;
}
