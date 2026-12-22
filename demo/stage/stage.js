import * as app from './app.js';
import { drawCard, iconShift, loadCard } from './endcard.js';
import { drawGround } from './ground.js';
import { clamp, ease, lerp, span } from './anim.js';
import { scenes, FPS } from '../timeline.js';

const $ = id => document.getElementById(id);
const films = new Map();
async function film(n) {
  if (!films.has(n)) {
    films.set(n, fetch(`/film/${n}.jpg`).then(r => { if (!r.ok) throw new Error(`Missing film frame ${n}`); return r.blob(); }).then(createImageBitmap));
    if (films.size > 12) { const [old] = films.keys(); films.get(old).then(b => b.close()); films.delete(old); }
  }
  return films.get(n);
}

export const views = {};
function buildViews() {
  const pic = app.pictureRect();
  // Views are placed by the bottom edge of the window on screen.
  const seat = (s, bottom, x = 440) => ({ s, x, y: 764 - (bottom - 540) / s });
  Object.assign(views, {
    film: { s: 1920 / pic.w, x: pic.x, y: pic.y },
    wide: seat(1.12, 968),
    work: seat(1.62, 1010),
  });
}

function drawEnd(e) {
  const tile = $('tile');
  tile.style.display = e ? '' : 'none';
  $('window').style.clipPath = ''; $('world').style.opacity = 1; $('world').style.setProperty('--edge', 1);
  if (!e) return null;
  // The window shrinks into the app icon, then the card opens beside it (endcard.js).
  const p = e.morph, start = views[e.from];
  const grow = (a, b) => a * (b / a) ** p;
  const size = 248;
  const w = grow(880 * start.s, size), h = grow(764 * start.s, size);
  const cx = 960 - iconShift(e.slide, e.line), cy = lerp(540 + (382 - start.y) * start.s, 540, p);
  const r = lerp(16 * start.s, size * .272, clamp(p * 1.05));
  Object.assign(tile.style, { left: `${cx - w / 2}px`, top: `${cy - h / 2}px`, width: `${w}px`, height: `${h}px`, borderRadius: `${r}px` });
  const image = tile.firstElementChild;
  image.style.opacity = span(p, .45, .85);
  tile.style.visibility = p < .12 ? 'hidden' : '';  // it would show through the glass edge
  $('world').style.setProperty('--edge', 1 - span(p, 0, .12, ease.linear));
  $('world').style.opacity = 1 - span(p, .3, .8);
  const s = w / 880, cut = (764 - h / s) / 2;
  $('window').style.clipPath = `inset(${Math.max(0, cut)}px 0 round ${r / s}px)`;
  return { s, x: 440, y: 382 - (cy - 540) / s, icon: cx };
}

export function locate(frame) {
  let start = 0;
  for (const scene of scenes) {
    const count = Math.round(scene.seconds * FPS);
    if (frame < start + count) return { scene, t: (frame - start) / FPS };
    start += count;
  }
  throw new Error(`Frame ${frame} is past the end`);
}

async function draw(shot) {
  const s = { ...app.READY, ...shot.app };
  app.apply(s, shot.film ? await film(shot.film) : null);
  const cam = drawEnd(shot.end) || shot.cam;
  $('world').style.transform = `translate(${960 - cam.x * cam.s}px, ${540 - cam.y * cam.s}px) scale(${cam.s})`;
  // The ground follows the camera a little, which sets the window in front of it.
  const zoom = 1.1 + .05 * Math.log(cam.s);
  $('ground').style.transform = `scale(${zoom})`;
  drawCard(shot.end, zoom, cam.icon);
  const c = shot.cursor, cursor = $('cursor');
  cursor.style.display = c && (c.alpha ?? 1) > 0 ? '' : 'none';
  if (c) {
    const k = Math.sqrt(cam.s) * .82 * (1 - c.press * .14);
    cursor.style.opacity = c.alpha ?? 1;
    cursor.style.transform = `translate(${960 + (c.x - cam.x) * cam.s}px, ${540 + (c.y - cam.y) * cam.s}px) scale(${k})`;
  }
  $('shade').style.opacity = shot.shade ?? 0;
}

await Promise.all(['600 46px', '400 38px'].map(font => document.fonts.load(`${font} "IBM Plex Sans"`)));
const frame = $('app');
if (frame.contentDocument?.readyState !== 'complete' || frame.contentWindow.location.href === 'about:blank') await new Promise(r => { frame.onload = r; });
await app.load(frame);
drawGround($('ground'));
loadCard($('ground'));
buildViews();
await $('tile').firstElementChild.decode();

window.seek = async n => {
  const { scene, t } = locate(n);
  $('label').firstElementChild.textContent = scene.name;
  $('label').lastElementChild.textContent = `${t.toFixed(2)} s   ·   ${scene.id}:${Math.round(t * FPS)}`;
  await draw(scene.draw(t, views));
};
/** Still image of the window only, on a transparent background. */
window.still = async state => {
  $('screen').className = 'bare';
  const { film: n, ...rest } = state;
  await draw({ app: rest, film: n, cam: { s: 1, x: 960, y: 540 } });
};
window.ready = true;
