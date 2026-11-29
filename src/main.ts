import './style.css';
import { CONFIG } from './config';
import type { TowerKind } from './config';
import { repairCost, step } from './sim/step';
import { createWorld } from './sim/world';
import type { Action, World } from './sim/types';
import { Input } from './view/input';
import { Renderer, drawJoystick } from './view/render';

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const C = CONFIG;

class Game {
  world: World = createWorld(this.newSeed());
  private readonly renderer: Renderer;
  private readonly input: Input;
  private started = false;
  private paused = false;
  private buildSlot: number | null = null;
  private acc = 0;
  private last = 0;
  private rafId = 0;
  private queued: Action[] = [];
  private hintUntil = 0;
  private hudT = 0;
  private lastPhase = '';

  constructor() {
    const canvas = $<HTMLCanvasElement>('game');
    this.renderer = new Renderer(canvas);
    this.input = new Input(canvas);
    this.input.onTap = (x, y) => this.tryTapSlot(x, y);
    this.renderer.resize();
    window.addEventListener('resize', () => this.renderer.resize());
    // pausa automática al cambiar de pestaña, minimizar o perder el foco
    document.addEventListener('visibilitychange', () => { if (document.hidden) this.autoPause(); });
    window.addEventListener('blur', () => this.autoPause());
    window.addEventListener('keydown', e => { if ((e.key === 'Escape' || e.key.toLowerCase() === 'p') && this.started && !this.isOver()) this.setPaused(!this.paused); });
    // los menús no deben activar el joystick ni la construcción
    for (const id of ['hud', 'buildMenu', 'choice', 'pauseMenu', 'endMenu', 'startMenu']) $(id).addEventListener('pointerdown', e => e.stopPropagation());

    $('btnStart').addEventListener('click', () => { this.started = true; $('startMenu').hidden = true; $('hud').hidden = false; this.showHint('De día: sal de la luz a buscar madera 🪵 y construye junto al faro (+).', 6); this.resetClock(); });
    $('btnPause').addEventListener('click', () => this.setPaused(true));
    $('btnResume').addEventListener('click', () => this.setPaused(false));
    $('btnRestart').addEventListener('click', () => this.restart());
    $('btnAgain').addEventListener('click', () => this.restart());
    $('buildCancel').addEventListener('click', () => this.closeBuild());
    this.rafId = requestAnimationFrame(t => this.frame(t));
  }

  private newSeed(): number { return (Math.random() * 2 ** 32) >>> 0; }
  private isOver(): boolean { return this.world.phase === 'won' || this.world.phase === 'lost'; }
  private running(): boolean { return this.started && !this.paused && this.buildSlot === null && !this.world.pendingChoice && !this.isOver(); }
  private resetClock(): void { this.acc = 0; this.last = performance.now(); }

  private autoPause(): void { if (this.started && !this.isOver()) this.setPaused(true); this.input.release(); }
  setPaused(p: boolean): void {
    this.paused = p; $('pauseMenu').hidden = !p; this.input.release();
    if (!p) this.resetClock(); // al volver no se acumulan pasos atrasados
  }

  restart(): void {
    this.world = createWorld(this.newSeed());
    this.renderer.reset(); this.input.release(); this.queued = [];
    this.paused = false; this.buildSlot = null; this.lastPhase = '';
    for (const id of ['pauseMenu', 'endMenu', 'buildMenu', 'choice']) $(id).hidden = true;
    this.started = true; $('startMenu').hidden = true; $('hud').hidden = false;
    this.resetClock();
  }

  // ── Construcción ──
  private tryTapSlot(sx: number, sy: number): boolean {
    if (!this.running() || this.world.phase !== 'day') return false;
    const p = this.renderer.toWorld(sx, sy), reach = Math.max(28, 22 / this.renderer.cam.scale);
    const slot = this.world.slots.find(s => (s.x - p.x) ** 2 + (s.y - p.y) ** 2 < reach * reach);
    if (!slot) return false;
    this.openBuild(slot.id);
    return true;
  }

  private openBuild(slotId: number): void {
    const w = this.world, slot = w.slots.find(s => s.id === slotId)!;
    this.buildSlot = slotId; this.renderer.selectedSlot = slotId; this.input.release();
    const box = $('buildButtons'); box.innerHTML = '';
    const add = (html: string, enabled: boolean, onClick: () => void) => {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'choice'; b.innerHTML = html; b.disabled = !enabled;
      b.addEventListener('click', onClick); box.appendChild(b);
    };
    if (!slot.tower) {
      $('buildTitle').textContent = 'Construir torre';
      for (const kind of ['brasero', 'ballesta'] as TowerKind[]) {
        const spec = C.towers[kind];
        const desc = kind === 'brasero' ? 'Quema a todo lo cercano' : 'Dispara lejos a un objetivo';
        add(`<b>${spec.name}</b>${desc}<br>🪵 ${spec.cost}`, w.wood >= spec.cost, () => { this.queued.push({ type: 'build', slot: slotId, kind }); this.closeBuild(); });
      }
    } else {
      const t = slot.tower, cost = repairCost(t);
      $('buildTitle').textContent = `${C.towers[t.kind].name} · ${Math.round((t.hp / t.maxHp) * 100)} % de vida`;
      add(cost ? `<b>Reparar</b>🪵 ${cost}` : '<b>Reparar</b>Está entera', cost > 0 && w.wood >= cost, () => { this.queued.push({ type: 'repair', slot: slotId }); this.closeBuild(); });
    }
    $('buildMenu').hidden = false;
  }

  private closeBuild(): void {
    $('buildMenu').hidden = true; this.buildSlot = null; this.renderer.selectedSlot = null;
    // aplicar la acción enseguida (el reloj está detenido mientras el menú está abierto)
    if (this.queued.length) { step(this.world, { mx: 0, my: 0, actions: this.queued.splice(0) }); }
    this.resetClock();
  }

  // ── Mejoras ──
  private showChoice(): void {
    const w = this.world, box = $('choiceButtons');
    if (!$('choice').hidden) return;
    box.innerHTML = '';
    for (const k of w.pendingChoice ?? []) {
      const u = C.upgrades[k], lvl = w.upgrades[k];
      const b = document.createElement('button'); b.type = 'button'; b.className = 'choice';
      b.innerHTML = `<b>${u.label} ${lvl ? `(${lvl + 1}/${u.max})` : ''}</b>${u.desc}`;
      b.addEventListener('click', () => {
        step(this.world, { mx: 0, my: 0, actions: [{ type: 'choose', upgrade: k }] });
        $('choice').hidden = true; this.resetClock();
      });
      box.appendChild(b);
    }
    $('choice').hidden = false; this.input.release();
  }

  private showHint(text: string, seconds: number): void { const h = $('hint'); h.textContent = text; h.hidden = false; this.hintUntil = performance.now() + seconds * 1000; }

  // ── Bucle principal: simulación con paso fijo, dibujo a la tasa de la pantalla ──
  private frame(now: number): void {
    this.rafId = requestAnimationFrame(t => this.frame(t));
    const realDt = Math.min(0.1, Math.max(0, (now - this.last) / 1000));
    this.last = now;
    if (this.running()) {
      this.acc += realDt;
      let steps = 0;
      while (this.acc >= C.dt && steps < C.maxStepsPerFrame) {
        const mv = this.input.move();
        step(this.world, { mx: mv.mx, my: mv.my, actions: this.queued.splice(0) });
        this.renderer.addEffects(this.world.events);
        this.acc -= C.dt; steps++;
        if (!this.running()) break;
      }
      if (steps >= C.maxStepsPerFrame) this.acc = 0; // si el equipo va lento, no se intenta "alcanzar" el tiempo perdido
    }
    if (this.world.pendingChoice) this.showChoice();
    this.renderer.draw(this.world, realDt);
    if (this.running()) drawJoystick(this.renderer, this.input.joy);
    this.updateHud(now);
  }

  private updateHud(now: number): void {
    const w = this.world;
    if (this.hintUntil && now > this.hintUntil) { $('hint').hidden = true; this.hintUntil = 0; }
    const phaseKey = `${w.phase}-${w.night}`;
    if (phaseKey !== this.lastPhase && this.started) {
      this.lastPhase = phaseKey;
      if (w.phase === 'night') this.showHint('¡Cae la noche! Defiende el faro y sal a recoger las brasas 🔥 antes de que se apaguen.', 5);
      else if (w.phase === 'day' && w.night > 1) this.showHint('Amanece: repara tus torres y junta más madera.', 4);
      if (this.isOver()) this.showEnd();
    }
    if (now - this.hudT < 100) return;
    this.hudT = now;
    const total = w.phase === 'night' ? C.cycle.nightSeconds : C.cycle.daySeconds;
    $('phaseIcon').textContent = w.phase === 'night' ? '🌙' : '☀️';
    $('phaseLabel').textContent = `${w.phase === 'night' ? 'Noche' : 'Día'} ${w.night}/${C.cycle.nights}`;
    $('phaseTime').textContent = `${Math.max(0, Math.ceil(total - w.phaseT))} s`;
    $('barLighthouse').style.width = `${(w.lighthouse.hp / w.lighthouse.maxHp) * 100}%`;
    $('barHero').style.width = `${(w.hero.hp / w.hero.maxHp) * 100}%`;
    $('barXp').style.width = `${Math.min(100, (w.xp / w.xpToNext) * 100)}%`;
    $('lvl').textContent = String(w.level);
    $('wood').textContent = String(w.wood);
  }

  private showEnd(): void {
    const w = this.world, s = w.stats;
    $('endTitle').textContent = w.phase === 'won' ? '¡El faro sigue encendido!' : w.lostReason === 'hero' ? 'La farera cayó' : 'El faro se apagó';
    $('endText').textContent = `${w.phase === 'won' ? 'Sobreviviste las 3 noches.' : `Llegaste a la noche ${w.night}.`} Criaturas derrotadas: ${s.kills} · brasas: ${s.embersCollected} · madera: ${s.woodCollected} · torres construidas: ${s.towersBuilt} (perdidas: ${s.towersLost}).`;
    $('endMenu').hidden = false; $('hint').hidden = true; this.input.release();
  }

  dispose(): void { cancelAnimationFrame(this.rafId); this.input.dispose(); }
}

const game = new Game();
// acceso para pruebas automáticas en el navegador
(window as unknown as { __game: Game }).__game = game;
