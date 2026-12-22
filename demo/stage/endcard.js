// The closing card: a glass capsule stretches out of the icon, the name pops in letter by letter,
// then a droplet rolls along the line below, uncovering it.
import { clamp, ease, lerp, span, track } from './anim.js';

const K = 2, W = 1920, H = 1080;                      // the card is drawn at twice the picture size
const ICON = 248, GAP = 58, PAD = 46;
const NAME = 'Subaroll', NAME_SIZE = 150, NAME_Y = 562, LINE_Y = 638;
const make = () => { const c = document.createElement('canvas'); c.width = W * K; c.height = H * K; return c.getContext('2d', { willReadFrequently: true }); };
let under, over, ink, ground, letters, words, width;

export function loadCard(groundCanvas) {
  ground = groundCanvas;
  const back = document.getElementById('capsule'), front = document.getElementById('card');
  for (const c of [back, front]) { c.width = W * K; c.height = H * K; }
  under = back.getContext('2d', { willReadFrequently: true }); over = front.getContext('2d', { willReadFrequently: true });
  ink = make();
}

function measure(line) {
  ink.font = `${NAME_SIZE}px "Trebuchet MS"`; ink.fontKerning = 'none';
  let x = 0;
  letters = [...NAME].map(ch => { const w = ink.measureText(ch).width, l = { ch, x: x + w / 2 }; x += w; return l; });
  letters.width = x;
  ink.font = '400 38px "IBM Plex Sans"';
  const space = ink.measureText(' ').width;
  x = 0;
  words = line.split(' ').map(word => { const w = ink.measureText(word).width, o = { word, x, w }; x += w + space; return o; });
  width = x - space;
}

const mix = (a, b, p) => a + (b - a) * p;
/** Bends the pixels in a box. shape(x, y) gives { d, u, v, look(c) } with d the distance to the rim. */
function bend(context, box, shape, tint) {
  const x0 = Math.max(0, Math.floor(box.x * K)), y0 = Math.max(0, Math.floor(box.y * K));
  const w = Math.min(W * K, Math.ceil((box.x + box.w) * K)) - x0, h = Math.min(H * K, Math.ceil((box.y + box.h) * K)) - y0;
  if (w <= 1 || h <= 1) return;
  const image = context.getImageData(x0, y0, w, h), from = image.data.slice(), to = image.data;
  for (let j = 0, i = 0; j < h; j++) for (let k = 0; k < w; k++, i += 4) {
    const x = (x0 + k) / K, y = (y0 + j) / K, s = shape(x, y);
    if (s.d > 34) continue;
    if (s.d > .5) {                                   // soft shadow around the glass
      const shadow = 1 - .10 * (1 - s.d / 34) ** 2;
      for (let c = 0; c < 3; c++) to[i + c] = from[i + c] * shadow;
      continue;
    }
    const inside = clamp(.5 - s.d * K), t = clamp(-s.d / s.rim);
    const lit = -(s.nx * .55 + s.ny * .83);           // lit from above, like the ground
    const line = clamp(1 + s.d / 2) * inside, sheen = (1 - t) ** 7;
    const glint = line * (.4 + .6 * Math.abs(lit)) + sheen * (lit > 0 ? .55 * lit : .25 * -lit);
    const dim = (1 - t) ** 4 * (.05 + .14 * Math.max(0, -lit));
    for (let c = 0; c < 3; c++) {
      const [sx, sy] = s.look(c - 1);
      const px = clamp(sx * K - x0, 0, w - 1.001), py = clamp(sy * K - y0, 0, h - 1.001), ix = px | 0, iy = py | 0, o = (iy * w + ix) * 4 + c;
      const pixel = mix(mix(from[o], from[o + 4], px - ix), mix(from[o + w * 4], from[o + w * 4 + 4], px - ix), py - iy);
      to[i + c] = mix(from[i + c], mix(mix(pixel, 255, tint) * (1 - dim), 255, clamp(glint)), inside);
    }
  }
  context.putImageData(image, x0, y0);
}

function capsule(x, y, w, h, r) {
  const cx = x + w / 2, cy = y + h / 2, rim = 74;
  const far = (px, py) => { const qx = Math.abs(px - cx) - w / 2 + r, qy = Math.abs(py - cy) - h / 2 + r; return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - r; };
  bend(under, { x: x - 36, y: y - 36, w: w + 72, h: h + 72 }, (px, py) => {
    const d = far(px, py);
    if (d > .5) return { d };
    let nx = far(px + 1, py) - d, ny = far(px, py + 1) - d; const n = Math.hypot(nx, ny) || 1; nx /= n; ny /= n;
    const t = clamp(-d / rim), push = (1 - Math.sqrt(1 - (1 - t) ** 2)) * rim * 1.7;
    return { d, rim, nx, ny, look: c => [px - nx * push * (1 + c * .04), py - ny * push * (1 + c * .04)] };
  }, .18);
}

function droplet(cx, cy, rx, ry) {
  const size = Math.min(rx, ry);
  bend(over, { x: cx - rx - 36, y: cy - ry - 36, w: rx * 2 + 72, h: ry * 2 + 72 }, (px, py) => {
    const u = (px - cx) / rx, v = (py - cy) / ry, r = Math.hypot(u, v), d = (r - 1) * size;
    if (d > .5) return { d };
    // A drop of water magnifies its middle and squeezes everything else into the rim.
    const zoom = .66 + .34 * r ** 4;
    return { d, rim: size * .55, nx: u / (r || 1), ny: v / (r || 1), look: c => { const z = zoom * (1 - c * .022 * r * r); return [cx + u * rx * z, cy + v * ry * z]; } };
  }, .03);
}

const pop = p => p <= 0 ? 0 : p >= 1 ? 1 : 1 - Math.cos(p * Math.PI * 2.4) * Math.exp(-5.2 * p) * (1 - p);

/** Returns where the icon sits. e: { t, line, slide }; zoom is the ground's current scale. */
export function iconShift(slide, line) {
  if (!words) measure(line);
  return (GAP + width) / 2 * slide;
}

export function drawCard(e, zoom, iconX) {
  const visible = e && e.settled > 0;
  for (const id of ['capsule', 'card']) document.getElementById(id).style.display = visible ? '' : 'none';
  if (!visible) return;
  const { t } = e, left = iconX + ICON / 2 + GAP, middle = left + width / 2;

  // Glass capsule, growing out from behind the icon
  under.setTransform(1, 0, 0, 1, 0, 0);
  under.clearRect(0, 0, W * K, H * K);
  const grow = e.settled, pad = PAD * grow, right = lerp(iconX + ICON / 2, left + width + 26, e.slide);
  const x = iconX - ICON / 2 - pad, w = right + pad - x, h = ICON + pad * 2, y = 540 - h / 2;
  const area = [Math.max(0, (x - 40) * K), (y - 40) * K, (w + 80) * K, (h + 80) * K];
  under.save(); under.beginPath(); under.rect(...area); under.clip();
  under.setTransform(zoom, 0, 0, zoom, W * K / 2 * (1 - zoom), H * K / 2 * (1 - zoom));
  under.drawImage(ground, 0, 0, W * K, H * K);
  under.restore();
  capsule(x, y, w, h, ICON * .272 + pad);

  // Name: every outline first, then every letter, as the subtitle renderer does
  ink.setTransform(K, 0, 0, K, 0, 0);
  ink.clearRect(0, 0, W, H);
  ink.font = `${NAME_SIZE}px "Trebuchet MS"`; ink.fontKerning = 'none'; ink.textAlign = 'center'; ink.lineJoin = 'round';
  ink.lineWidth = NAME_SIZE * .145; ink.strokeStyle = '#000'; ink.fillStyle = '#fff';
  for (const pass of ['strokeText', 'fillText']) letters.forEach((l, i) => {
    const p = (t - 1.3 - i * .06) / .75, s = pop(p);
    if (p <= 0) return;
    ink.save();
    ink.globalAlpha = clamp(p * 9);
    ink.translate(middle - letters.width / 2 + l.x, NAME_Y + (1 - s) * 70);
    ink.scale(lerp(.55, 1, s) * (1 + (1 - s) * .12), lerp(.35, 1, s));
    ink[pass](l.ch, 0, 0);
    ink.restore();
  });
  over.setTransform(1, 0, 0, 1, 0, 0);
  over.clearRect(0, 0, W * K, H * K);

  // A small droplet forms at the start of the line below the name, rolls along it and disappears.
  const at = time => ({ x: track(time, [[2.4, left + 44], [3.95, left + width - 22, ease.soft]]), y: 626 });
  const radius = 43 * pop((t - 2.15) / .6) * (1 - span(t, 3.85, 4.1, ease.in));
  const drop = at(t), next = at(t + 1 / 60), vx = (next.x - drop.x) / 60, vy = (next.y - drop.y) / 60;
  const active = radius > 3, sx = Math.min(.22, Math.abs(vx)), sy = Math.min(.22, Math.abs(vy));
  const rx = radius * (1 + sx - sy * .5), ry = radius * (1 + sy - sx * .5);     // it stretches with its speed
  if (active) {                                       // it needs the picture underneath to bend
    over.save(); over.beginPath(); over.ellipse(drop.x * K, drop.y * K, (rx + 35) * K, (ry + 35) * K, 0, 0, Math.PI * 2); over.clip();
    over.setTransform(zoom, 0, 0, zoom, W * K / 2 * (1 - zoom), H * K / 2 * (1 - zoom)); over.drawImage(ground, 0, 0, W * K, H * K);
    over.setTransform(1, 0, 0, 1, 0, 0); over.drawImage(under.canvas, 0, 0);
    over.restore();
  }
  over.filter = `drop-shadow(0 ${5 * K}px ${9 * K}px rgba(0,0,0,.32))`;
  over.drawImage(ink.canvas, 0, 0);
  over.filter = 'none';
  over.setTransform(K, 0, 0, K, 0, 0);
  over.font = '400 38px "IBM Plex Sans"'; over.fillStyle = '#50535b';
  words.forEach((o, i) => {
    const p = span(t, 2.15, 2.4) * clamp((drop.x + 34 - left - o.x) / 70);     // each word shows as the droplet reaches it
    over.globalAlpha = p; over.fillText(o.word, left + o.x, LINE_Y + (1 - ease.out(p)) * 16);
  });
  over.globalAlpha = 1;
  if (active) droplet(drop.x, drop.y, rx, ry);
}
