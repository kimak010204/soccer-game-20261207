'use strict';

/* input.js — keyboard and mouse. WASD or arrows move, Space shoots,
   X or P passes, Shift sprints, R restarts after full time, M mutes.
   A mouse click shoots toward the cursor; the cursor position is
   tracked in canvas coordinates for the aim indicator. */

function createInput(canvas) {
  const keys = {};
  const mouse = { x: 0, y: 0, clicked: false, down: false, moved: false };

  function canvasPoint(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: (clientX - rect.left) * (canvas.width / rect.width),
      y: (clientY - rect.top) * (canvas.height / rect.height),
    };
  }

  const state = {
    keys,
    mouse,
    // Movement vector from held keys, normalised.
    moveVector() {
      let x = 0;
      let y = 0;
      if (keys['arrowleft'] || keys['a']) x -= 1;
      if (keys['arrowright'] || keys['d']) x += 1;
      if (keys['arrowup'] || keys['w']) y -= 1;
      if (keys['arrowdown'] || keys['s']) y += 1;
      const len = Math.hypot(x, y);
      if (len > 0) {
        x /= len;
        y /= len;
      }
      return { x, y };
    },
    sprinting() {
      return !!(keys['shift']);
    },
    shootPressed() {
      return !!keys[' '];
    },
    passPressed() {
      return !!(keys['x'] || keys['p']);
    },
    consumeShoot() {
      const v = !!keys[' '];
      keys[' '] = false;
      return v;
    },
    consumePass() {
      const v = !!(keys['x'] || keys['p']);
      keys['x'] = false;
      keys['p'] = false;
      return v;
    },
    consumeClick() {
      const v = mouse.clicked;
      mouse.clicked = false;
      return v;
    },
    consumeRestart() {
      const v = !!keys['r'];
      keys['r'] = false;
      return v;
    },
    consumeMute() {
      const v = !!keys['m'];
      keys['m'] = false;
      return v;
    },
  };

  window.addEventListener('keydown', (e) => {
    const k = e.key.toLowerCase();
    if ([' ', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) {
      e.preventDefault();
    }
    keys[k] = true;
  });
  window.addEventListener('keyup', (e) => {
    keys[e.key.toLowerCase()] = false;
  });
  canvas.addEventListener('mousemove', (e) => {
    const pt = canvasPoint(e.clientX, e.clientY);
    mouse.x = pt.x;
    mouse.y = pt.y;
    mouse.moved = true;
  });
  canvas.addEventListener('mousedown', (e) => {
    const pt = canvasPoint(e.clientX, e.clientY);
    mouse.x = pt.x;
    mouse.y = pt.y;
    mouse.moved = true;
    mouse.down = true;
    mouse.clicked = true;
  });
  window.addEventListener('mouseup', () => {
    mouse.down = false;
  });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());

  return state;
}
