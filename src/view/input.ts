// Controles: teclado (WASD/flechas) y joystick virtual táctil o con el mouse.
// Un toque corto sobre el canvas se entrega como "tap" (para construir); arrastrar mueve a la heroína.

export interface Joystick { active: boolean; ox: number; oy: number; x: number; y: number }

export class Input {
  readonly keys = new Set<string>();
  readonly joy: Joystick = { active: false, ox: 0, oy: 0, x: 0, y: 0 };
  /** Se llama con coordenadas de pantalla (px CSS) al tocar sin arrastrar. */
  onTap: ((x: number, y: number) => boolean) | null = null;
  private pointerId: number | null = null;
  private readonly off: Array<() => void> = [];

  constructor(el: HTMLElement) {
    const on = <K extends keyof WindowEventMap>(target: EventTarget, type: K | string, fn: (e: any) => void, opts?: AddEventListenerOptions) => {
      target.addEventListener(type, fn, opts); this.off.push(() => target.removeEventListener(type, fn, opts));
    };
    on(window, 'keydown', (e: KeyboardEvent) => { if (this.isMoveKey(e.key)) { this.keys.add(e.key.toLowerCase()); e.preventDefault(); } });
    on(window, 'keyup', (e: KeyboardEvent) => this.keys.delete(e.key.toLowerCase()));
    on(el, 'pointerdown', (e: PointerEvent) => {
      if (this.pointerId !== null) return;
      e.preventDefault();
      // si el toque cae sobre un espacio de construcción, no se activa el joystick
      if (this.onTap && this.onTap(e.clientX, e.clientY)) return;
      this.pointerId = e.pointerId;
      el.setPointerCapture?.(e.pointerId);
      Object.assign(this.joy, { active: true, ox: e.clientX, oy: e.clientY, x: e.clientX, y: e.clientY });
    }, { passive: false });
    on(el, 'pointermove', (e: PointerEvent) => { if (e.pointerId === this.pointerId) { this.joy.x = e.clientX; this.joy.y = e.clientY; } });
    const end = (e: PointerEvent) => { if (e.pointerId === this.pointerId) this.release(); };
    on(el, 'pointerup', end); on(el, 'pointercancel', end);
    on(el, 'contextmenu', (e: Event) => e.preventDefault());
  }

  private isMoveKey(k: string) { return ['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k.toLowerCase()); }

  /** Suelta el joystick y las teclas (al pausar o perder el foco). */
  release(): void { this.pointerId = null; this.joy.active = false; this.keys.clear(); }

  /** Dirección de movimiento normalizada (-1..1). */
  move(): { mx: number; my: number } {
    let mx = 0, my = 0;
    const k = this.keys;
    if (k.has('a') || k.has('arrowleft')) mx -= 1;
    if (k.has('d') || k.has('arrowright')) mx += 1;
    if (k.has('w') || k.has('arrowup')) my -= 1;
    if (k.has('s') || k.has('arrowdown')) my += 1;
    if (this.joy.active) {
      const dx = this.joy.x - this.joy.ox, dy = this.joy.y - this.joy.oy, d = Math.hypot(dx, dy), max = 56;
      if (d > 8) { const f = Math.min(1, d / max); mx += (dx / d) * f; my += (dy / d) * f; }
    }
    const len = Math.hypot(mx, my);
    return len > 1 ? { mx: mx / len, my: my / len } : { mx, my };
  }

  dispose(): void { for (const f of this.off) f(); this.off.length = 0; }
}
