// Keyboard and mouse, read as the gardener's intent: a movement vector, one-shot
// actions, and clicks in the playfield's logical coordinates.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_END_DAY = 4;
export const ACTION_SELL = 8;
export const ACTION_MUTE = 16;
export const ACTION_CYCLE_SEED_NEXT = 32;
export const ACTION_CYCLE_SEED_PREV = 64;

/** Convert a client pixel on the canvas to the 1280x720 logical playfield. The renderer
 * letterboxes with the smaller scale, so clicks use that same scale and offset. */
export function toLogical(canvas, clientX, clientY, fieldW, fieldH) {
  const rect = canvas.getBoundingClientRect();
  const scale = Math.min(rect.width / fieldW, rect.height / fieldH);
  const shownW = fieldW * scale;
  const shownH = fieldH * scale;
  const offsetX = (rect.width - shownW) / 2;
  const offsetY = (rect.height - shownH) / 2;
  return {
    x: (clientX - rect.left - offsetX) / scale,
    y: (clientY - rect.top - offsetY) / scale,
  };
}

export function createInput(canvas, fieldW, fieldH) {
  const keys = new Set();
  let actions = 0;
  let toolKey = null;
  const clicks = [];
  const mouse = { x: fieldW / 2, y: fieldH / 2, inside: false };

  function keyName(e) {
    return e.key.length === 1 ? e.key.toLowerCase() : e.key;
  }

  window.addEventListener('keydown', (e) => {
    const k = keyName(e);
    if ([' ', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) e.preventDefault();
    if (e.repeat) return;
    keys.add(k);
    if (k === ' ' || k === 'enter') actions |= ACTION_CONFIRM;
    else if (k === 'p' || k === 'escape') actions |= ACTION_PAUSE;
    else if (k === 'n') actions |= ACTION_END_DAY;
    else if (k === 'x') actions |= ACTION_SELL;
    else if (k === 'm') actions |= ACTION_MUTE;
    else if (k === 'e') actions |= ACTION_CYCLE_SEED_NEXT;
    else if (k === 'q') actions |= ACTION_CYCLE_SEED_PREV;
    else if (k === '1' || k === '2' || k === '3' || k === '4') toolKey = k;
  });
  window.addEventListener('keyup', (e) => keys.delete(keyName(e)));
  window.addEventListener('blur', () => keys.clear());

  canvas.addEventListener('mousemove', (e) => {
    const p = toLogical(canvas, e.clientX, e.clientY, fieldW, fieldH);
    mouse.x = p.x;
    mouse.y = p.y;
    mouse.inside = true;
  });
  canvas.addEventListener('mouseleave', () => {
    mouse.inside = false;
  });
  canvas.addEventListener('mousedown', (e) => {
    const p = toLogical(canvas, e.clientX, e.clientY, fieldW, fieldH);
    clicks.push(p);
  });

  return {
    mouse,
    /** Movement vector from WASD / arrows, normalised. */
    direction() {
      let x = 0;
      let y = 0;
      if (keys.has('a') || keys.has('arrowleft')) x -= 1;
      if (keys.has('d') || keys.has('arrowright')) x += 1;
      if (keys.has('w') || keys.has('arrowup')) y -= 1;
      if (keys.has('s') || keys.has('arrowdown')) y += 1;
      if (x !== 0 && y !== 0) {
        x *= Math.SQRT1_2;
        y *= Math.SQRT1_2;
      }
      return { x, y };
    },
    /** One-shot actions since the last call, then cleared. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    /** The tool key (1-4) pressed since the last call, or null. */
    takeToolKey() {
      const taken = toolKey;
      toolKey = null;
      return taken;
    },
    /** Clicks since the last call, then cleared. */
    takeClicks() {
      return clicks.splice(0, clicks.length);
    },
  };
}
