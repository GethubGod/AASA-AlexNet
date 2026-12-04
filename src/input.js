// Keyboard and touch/mouse swipe input.
const KEYS = {
  ArrowLeft: 'left', KeyA: 'left',
  ArrowRight: 'right', KeyD: 'right',
  ArrowUp: 'jump', KeyW: 'jump', Space: 'jump',
  ArrowDown: 'roll', KeyS: 'roll',
  KeyE: 'scooter', ShiftLeft: 'scooter', ShiftRight: 'scooter',
  KeyP: 'pause', Escape: 'pause',
  Enter: 'confirm',
};

export class Input {
  constructor(surface, onAction) {
    this.on = onAction;
    this.start = null;
    this.lastTap = 0;

    window.addEventListener('keydown', (e) => {
      const a = KEYS[e.code];
      if (!a) return;
      if (e.target instanceof HTMLElement && e.target.closest('input, textarea')) return;
      if (a !== 'confirm' || !(e.target instanceof HTMLButtonElement)) e.preventDefault();
      if (e.repeat) return;
      this.on(a);
    });

    surface.addEventListener('pointerdown', (e) => {
      if (e.target instanceof Element && e.target.closest('button, .screen')) return;
      this.start = { x: e.clientX, y: e.clientY, t: performance.now(), id: e.pointerId, fired: false };
    });
    window.addEventListener('pointermove', (e) => {
      const st = this.start;
      if (!st || st.fired || e.pointerId !== st.id) return;
      const dx = e.clientX - st.x;
      const dy = e.clientY - st.y;
      if (Math.hypot(dx, dy) < 26) return;
      st.fired = true;
      if (Math.abs(dx) > Math.abs(dy)) this.on(dx < 0 ? 'left' : 'right');
      else this.on(dy < 0 ? 'jump' : 'roll');
    });
    const end = (e) => {
      const st = this.start;
      if (!st || e.pointerId !== st.id) return;
      this.start = null;
      if (st.fired || performance.now() - st.t > 260) return;
      const now = performance.now();
      if (now - this.lastTap < 320) {
        this.lastTap = 0;
        this.on('scooter');
      } else {
        this.lastTap = now;
      }
    };
    window.addEventListener('pointerup', end);
    window.addEventListener('pointercancel', () => {
      this.start = null;
    });
  }
}
