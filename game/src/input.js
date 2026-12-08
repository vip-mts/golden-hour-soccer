// Golden Hour Soccer — keyboard and mouse, the only two ways to play.
// Tracks held keys, edge-triggered presses, and the pointer in canvas space.

export class Input {
  constructor(canvas) {
    this.canvas = canvas;
    this.keys = new Set();
    this.pressed = new Set(); // keys pressed since the last consume
    this.pointer = { x: 0, y: 0, inside: false };
    this.pointerPressed = false; // a click since the last consume
    this.pointerDown = false;
    this.anyGesture = false;

    window.addEventListener('keydown', (event) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(event.key)) {
        event.preventDefault();
      }
      if (!event.repeat) this.pressed.add(event.key.toLowerCase());
      this.keys.add(event.key.toLowerCase());
      this.anyGesture = true;
    });
    window.addEventListener('keyup', (event) => {
      this.keys.delete(event.key.toLowerCase());
    });
    window.addEventListener('blur', () => {
      this.keys.clear();
      this.pointerDown = false;
    });

    canvas.addEventListener('pointermove', (event) => {
      const rect = canvas.getBoundingClientRect();
      this.pointer.x = ((event.clientX - rect.left) / rect.width) * canvas.width;
      this.pointer.y = ((event.clientY - rect.top) / rect.height) * canvas.height;
      this.pointer.inside = true;
    });
    canvas.addEventListener('pointerdown', (event) => {
      event.preventDefault();
      this.pointerDown = true;
      this.pointerPressed = true;
      this.anyGesture = true;
      const rect = canvas.getBoundingClientRect();
      this.pointer.x = ((event.clientX - rect.left) / rect.width) * canvas.width;
      this.pointer.y = ((event.clientY - rect.top) / rect.height) * canvas.height;
      this.pointer.inside = true;
    });
    window.addEventListener('pointerup', () => {
      this.pointerDown = false;
    });
    canvas.addEventListener('contextmenu', (event) => event.preventDefault());
  }

  held(...names) {
    return names.some((name) => this.keys.has(name));
  }

  // True once per physical press; callers consume it so a menu tap is not
  // also read as a pass on the next frame.
  wasPressed(...names) {
    return names.some((name) => this.pressed.has(name));
  }

  consumePressed(...names) {
    const hit = this.wasPressed(...names);
    for (const name of names) this.pressed.delete(name);
    return hit;
  }

  consumeClick() {
    const hit = this.pointerPressed;
    this.pointerPressed = false;
    return hit;
  }

  // WASD or arrows, as a unit vector; zero when nothing is held.
  moveVector() {
    let x = 0;
    let y = 0;
    if (this.held('a', 'arrowleft')) x -= 1;
    if (this.held('d', 'arrowright')) x += 1;
    if (this.held('w', 'arrowup')) y -= 1;
    if (this.held('s', 'arrowdown')) y += 1;
    const length = Math.hypot(x, y);
    if (length === 0) return { x: 0, y: 0 };
    return { x: x / length, y: y / length };
  }

  endFrame() {
    this.pressed.clear();
    this.pointerPressed = false;
  }
}
