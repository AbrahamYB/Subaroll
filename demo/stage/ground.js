// The clear glass behind the window: a few large lenses that bend whatever is under them.
// Drawn once when the page loads, so it costs nothing per frame.
import { clamp } from './anim.js';

const W = 1920, H = 1080;
// Each lens is a group of circles [x, y, radius] melted together, drawn from back to front.
const lenses = [
  { rim: 120, circles: [[210, 930, 300], [560, 1120, 250], [-60, 640, 210]] },
  { rim: 120, circles: [[1700, 130, 310], [1390, -70, 230], [1990, 430, 210]] },
  { rim: 96, circles: [[150, 170, 200], [400, 20, 160]] },
  { rim: 104, circles: [[1800, 850, 215], [1540, 1050, 190]] },
];
const mix = (a, b, p) => a + (b - a) * p;
const melt = (a, b, k) => { const h = clamp(.5 + .5 * (b - a) / k); return mix(b, a, h) - k * h * (1 - h); };

// Neutral bands of light, like sun through a blind, so the lenses have something to bend.
const light = [250, 251, 252], shade = [225, 229, 234];
function backdrop(x, y) {
  const d = (x * .80 + y * .60) / 250, f = d - Math.floor(d);
  // Each band starts with a clear edge and fades out towards the next one.
  const p = clamp(f / .035) * (1 - clamp((f - .035) / .965)) ** 1.15;
  return light.map((v, c) => mix(v, shade[c], p));
}

export function drawGround(canvas, scale = 1.25) {
  const w = canvas.width = W * scale, h = canvas.height = H * scale;
  let base = new Float32Array(w * h * 3);
  for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i += 3) base.set(backdrop(x / scale, y / scale), i);

  const distance = (lens, x, y) => lens.circles.reduce((d, [cx, cy, r]) => { const c = Math.hypot(x - cx, y - cy) - r; return d === null ? c : melt(d, c, 130); }, null);
  for (const lens of lenses) {
    const next = base.slice();
    const pick = (x, y, c) => {
      const px = clamp(x * scale, 0, w - 1.001), py = clamp(y * scale, 0, h - 1.001), ix = px | 0, iy = py | 0, fx = px - ix, fy = py - iy;
      const o = (iy * w + ix) * 3 + c;
      return mix(mix(base[o], base[o + 3], fx), mix(base[o + w * 3], base[o + w * 3 + 3], fx), fy);
    };
    for (let j = 0, i = 0; j < h; j++) for (let k = 0; k < w; k++, i += 3) {
      const x = k / scale, y = j / scale, d = distance(lens, x, y);
      if (d > 70) continue;
      if (d > 0) {                                     // the light shadow a lens leaves around itself
        const shadow = 1 - .075 * (1 - d / 70) ** 2 * clamp(d + .5);
        for (let c = 0; c < 3; c++) next[i + c] = base[i + c] * shadow;
        continue;
      }
      const nx = distance(lens, x + 1, y) - d, ny = distance(lens, x, y + 1) - d, n = Math.hypot(nx, ny) || 1;
      // The middle of a lens is flat and fully clear. Only the rounded rim bends and catches light.
      const t = clamp(-d / lens.rim), round = 1 - Math.sqrt(1 - (1 - t) ** 2);
      const bend = round * lens.rim * 1.9;
      const lit = -(nx * .55 + ny * .83) / n;         // lit from above, with a weaker glint opposite
      const line = clamp(1 + d / 2.4) * clamp(-d + .5), sheen = (1 - t) ** 9;
      const glint = line * (.35 + .6 * Math.abs(lit)) + sheen * (lit > 0 ? .6 * lit : .28 * -lit);
      const dim = (1 - t) ** 4 * (.07 + .13 * Math.max(0, -lit));
      for (let c = 0; c < 3; c++) {
        const spread = 1 + (c - 1) * .035;              // blue bends slightly more than red
        const under = pick(x - nx / n * bend * spread, y - ny / n * bend * spread, c);
        next[i + c] = mix(under * (1 - dim), 255, clamp(glint));
      }
    }
    base = next;
  }
  const image = new ImageData(w, h);
  for (let i = 0, o = 0; i < base.length; i += 3, o += 4) {
    image.data[o] = base[i]; image.data[o + 1] = base[i + 1]; image.data[o + 2] = base[i + 2]; image.data[o + 3] = 255;
  }
  canvas.getContext('2d').putImageData(image, 0, 0);
}
