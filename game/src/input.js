// input.js — keyboard and mouse, translated into intentions.
// The game asks "which way?", "interact pressed?", "where was the click?"
// and never touches raw events itself.

export class Input {
  constructor(canvas) {
    this.keys = new Set();
    this.pressed = new Set(); // keys that went down since last frame
    this.click = null;        // {x, y} in canvas pixels, consumed by main
    this.wheel = 0;
    this.pointer = { x: 0, y: 0 };

    window.addEventListener('keydown', (event) => {
      const key = event.key.toLowerCase();
      if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(key)) {
        event.preventDefault();
      }
      if (!event.repeat) this.pressed.add(key);
      this.keys.add(key);
    });
    window.addEventListener('keyup', (event) => {
      this.keys.delete(event.key.toLowerCase());
    });
    window.addEventListener('blur', () => this.keys.clear());

    canvas.addEventListener('pointermove', (event) => {
      const rect = canvas.getBoundingClientRect();
      this.pointer.x = ((event.clientX - rect.left) / rect.width) * canvas.width;
      this.pointer.y = ((event.clientY - rect.top) / rect.height) * canvas.height;
    });
    canvas.addEventListener('pointerdown', (event) => {
      const rect = canvas.getBoundingClientRect();
      this.click = {
        x: ((event.clientX - rect.left) / rect.width) * canvas.width,
        y: ((event.clientY - rect.top) / rect.height) * canvas.height,
        button: event.button,
      };
    });
    canvas.addEventListener('wheel', (event) => {
      event.preventDefault();
      this.wheel += Math.sign(event.deltaY);
    }, { passive: false });
  }

  // Movement intention as a unit vector; diagonals are not faster.
  direction() {
    let x = 0, y = 0;
    if (this.keys.has('a') || this.keys.has('arrowleft')) x -= 1;
    if (this.keys.has('d') || this.keys.has('arrowright')) x += 1;
    if (this.keys.has('w') || this.keys.has('arrowup')) y -= 1;
    if (this.keys.has('s') || this.keys.has('arrowdown')) y += 1;
    const len = Math.hypot(x, y);
    return len > 0 ? { x: x / len, y: y / len } : { x: 0, y: 0 };
  }

  get sprinting() {
    return this.keys.has('shift');
  }

  // Any fresh key this frame? (Used to wake the audio on first touch.)
  anyPressed() {
    return this.pressed.size > 0;
  }

  // True once per physical press, then the press is spent.
  wasPressed(key) {
    if (!this.pressed.has(key)) return false;
    this.pressed.delete(key);
    return true;
  }

  takeClick() {
    const click = this.click;
    this.click = null;
    return click;
  }

  takeWheel() {
    const wheel = this.wheel;
    this.wheel = 0;
    return wheel;
  }

  // Called at the end of every frame so stale presses never linger.
  endFrame() {
    this.pressed.clear();
  }
}
