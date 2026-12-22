// Timing helpers. Everything is a pure function of time, so any frame can be drawn on its own.
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, p) => a + (b - a) * p;

export function bezier(x1, y1, x2, y2) {
  const c = (a, b, t) => ((1 - 3 * b + 3 * a) * t + (3 * b - 6 * a)) * t * t + 3 * a * t;
  return x => {
    if (x <= 0) return 0;
    if (x >= 1) return 1;
    let lo = 0, hi = 1, t = x;
    for (let i = 0; i < 40; i++) {
      const v = c(x1, x2, t);
      if (Math.abs(v - x) < 1e-7) break;
      if (v < x) lo = t; else hi = t;
      t = (lo + hi) / 2;
    }
    return c(y1, y2, t);
  };
}
export const ease = {
  camera: bezier(.62, 0, .16, 1),   // slow start, long settle
  cursor: bezier(.5, 0, .18, 1),
  drag: bezier(.45, 0, .25, 1),
  out: bezier(.16, 1, .3, 1),
  in: bezier(.6, 0, .9, .4),
  soft: bezier(.4, 0, .2, 1),
  linear: x => clamp(x),
};

/** 0 to 1 between two times. */
export const span = (t, from, to, e = ease.soft) => e(clamp((t - from) / (to - from)));

/** Value track: [[time, value], [time, value, ease], ...] */
export function track(t, keys) {
  if (t <= keys[0][0]) return keys[0][1];
  for (let i = 1; i < keys.length; i++) {
    const [at, value, e = ease.camera] = keys[i];
    if (t < at) return lerp(keys[i - 1][1], value, e(clamp((t - keys[i - 1][0]) / (at - keys[i - 1][0]))));
  }
  return keys.at(-1)[1];
}

/** Camera move that zooms evenly and keeps the point between both views steady. */
export function mixCamera(a, b, p) {
  if (p <= 0) return a;
  if (p >= 1) return b;
  const s = a.s * (b.s / a.s) ** p;
  const w = Math.abs(b.s / a.s - 1) < .02 ? p : (1 / a.s - 1 / s) / (1 / a.s - 1 / b.s);
  return { s, x: lerp(a.x, b.x, w), y: lerp(a.y, b.y, w) };
}
export function camera(t, keys) {
  if (t <= keys[0][0]) return keys[0][1];
  for (let i = 1; i < keys.length; i++) {
    const [at, view] = keys[i], [from, last] = keys[i - 1];
    if (t < at) return mixCamera(last, view, ease.camera(clamp((t - from) / (at - from))));
  }
  return keys.at(-1)[1];
}

/** Pointer path. Each move is { from, to, pos } with pos a point or a function of time (for drags). */
export function pointer(t, start, moves, clicks = []) {
  const at = (p, time) => typeof p === 'function' ? p(time) : p;
  let point = at(start, t);
  for (const move of moves) {
    if (t < move.from) break;
    const target = at(move.pos, t);
    const p = ease.cursor(clamp((t - move.from) / (move.to - move.from)));
    const dx = target[0] - point[0], dy = target[1] - point[1];
    const bend = Math.sin(Math.PI * p) * .07;
    point = [point[0] + dx * p - dy * bend, point[1] + dy * p + dx * bend];
  }
  let press = 0;
  for (const c of clicks) {
    const [down, up] = Array.isArray(c) ? c : [c, c + .1];
    press = Math.max(press, span(t, down - .09, down) * (1 - span(t, up, up + .16)));
  }
  return { x: point[0], y: point[1], press };
}
