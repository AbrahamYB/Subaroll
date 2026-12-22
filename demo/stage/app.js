// Drives the real Subaroll interface. apply(state) sets everything for one frame.
import { clamp, lerp } from './anim.js';

export const APP = { width: 880, height: 764 };
const FILM = { width: 1920, height: 1080 };
let win, doc, $, canvas, context, cue, points = {}, picture;
const widths = {};

const FREEZE = `
  *, *::before, *::after { transition: none !important; animation: none !important; caret-color: transparent !important; }
  .ns.lock .th { box-shadow: none; }
  #exportButton { display: inline-flex; align-items: center; justify-content: center; overflow: hidden; }
  #demoFilm { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: contain; }
  #demoPicture { position: absolute; left: 50%; top: 50%; transform: translate(-50%, -50%); pointer-events: none; }
  #demoPicture svg { display: block; width: 100%; height: 100%; }
  #demoPicture text { font-family: "Trebuchet MS"; font-kerning: none; fill: #fff; stroke: #000; stroke-width: 4px; stroke-linejoin: round; paint-order: stroke; }
  #demoPicture .shade { fill: #000; }
  #generateDialog { position: fixed; inset: 0; margin: auto; height: fit-content; z-index: 20; }
  /* macOS draws these three with its own controls; matched to a WebKit capture. */
  .generate-actions button { height: 22px; padding: 0 8px; border: 1px solid rgba(0,0,0,.25); border-radius: 6px; background: #303031; color: #fff; line-height: 19px; }
  .generate-actions button.is-down { background: #4a4a4c; }
  .generate-dialog #generateAudio { appearance: none; height: 22px; padding: 0 8px; border-radius: 6px; line-height: 19px; background: #131417 url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='16' viewBox='0 0 12 16' fill='none' stroke='%23f4f4f4' stroke-width='1.6' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M3 6l3-3 3 3M3 10l3 3 3-3'/%3E%3C/svg%3E") no-repeat right 4px center; }
  #demoBackdrop { position: fixed; inset: 0; background: rgba(0,0,0,.55); z-index: 19; }
`;

export async function load(frame) {
  win = frame.contentWindow; doc = frame.contentDocument;
  $ = id => doc.getElementById(id);
  await doc.fonts.ready;
  await win.setVideo('/Movies/Sintel clip.mp4');
  await new Promise(done => setTimeout(done, 400));
  const style = doc.createElement('style');
  style.textContent = FREEZE;
  doc.head.append(style);
  doc.getAnimations().forEach(a => a.cancel());

  canvas = Object.assign(doc.createElement('canvas'), { id: 'demoFilm', ...FILM });
  context = canvas.getContext('2d');
  $('previewFrame').after(canvas);
  const layer = Object.assign(doc.createElement('div'), { id: 'demoPicture' });
  layer.innerHTML = '<svg viewBox="0 0 640 360"><text class="shade"/><text/></svg>';
  cue = [...layer.querySelectorAll('text')];
  canvas.after(layer);
  const backdrop = Object.assign(doc.createElement('div'), { id: 'demoBackdrop' });
  $('generateDialog').before(backdrop);
  $('generateAudio').add(new win.Option('Track 1 · English', '0'));

  measure();
}

const box = element => { const r = element.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height }; };
const middle = (element, fx = .5, fy = .55) => { const r = box(element); return [r.x + r.w * fx, r.y + r.h * fy]; };

function measure() {
  apply({ ...READY, dialog: 1 });
  points.continue = middle(doc.querySelector('#generateDialog .primary'));
  points.generate = middle($('generateSubtitleButton'));
  points.burn = middle($('exportButton'));
  points.compressMode = middle($('compressMode'));
  points.seek = box($('seek')); points.size = box($('scale')); points.position = box($('position'));
  const stage = box($('previewStage'));
  const w = Math.min(stage.w, stage.h * 16 / 9);
  picture = { x: stage.x + stage.w / 2, y: stage.y + stage.h / 2, w, h: w * 9 / 16 };
  apply({ ...READY, mode: 'compress' });
  points.target = box($('targetRange'));
  points.compress = middle($('exportButton'));
  for (const [name, state] of [['burn', {}], ['generating', { generating: true }], ['completed', { done: true }], ['compress', { mode: 'compress' }]]) {
    apply({ ...READY, ...state });
    widths[name] = $('exportButton').offsetWidth;
  }
  for (const [name, r] of Object.entries(points)) if (!Array.isArray(r) && !r.w) throw new Error(`${name} was hidden while it was measured`);
}
export const at = name => points[name];
export const pictureRect = () => picture;
/** Where the pointer sits when a slider shows this value. */
export function thumb(name, value, min, max) {
  const r = points[name], p = (value - min) / (max - min);
  return [r.x + p * r.w + 8 - 16 * p, r.y + r.h / 2 + 2];
}

export function seekThumb(time) {
  const r = points.seek;
  return [r.x + time / 58 * (r.w - 13) + 6.5, r.y + r.h / 2 + 1];
}

export const READY = {
  mode: 'burn', pill: null, dock: 1, subtitle: '', size: 115, position: 90, seek: 34.2, target: 100,
  busy: false, progress: 0, grow: 0, status: '', done: false, generating: false, resize: null, squish: 1, dialog: 0, hover: '', cue: '', cueAlpha: 1, reveal: 1, settled: '',
};

const text = (element, value) => { if (element.textContent !== value) element.textContent = value; };
const clock = s => `00:${String(Math.round(s)).padStart(2, '0')}`;
function slider(input, value) { input.value = String(value); input.refreshSlider(); }

/** Same arithmetic as compression_plan() in media.rs, for the 58-second 24 fps clip. */
export function plan(mb) {
  const total = Math.trunc(Math.trunc(mb * 990000) * 8 / 58 * .96);
  const audio = total >= 1.5e6 ? 128000 : total >= 7e5 ? 96000 : 64000;
  const video = Math.min(total - audio, 30e6);
  const rate = video * 30 / 24;
  const height = rate >= 2e6 ? 1080 : rate >= 1.2e6 ? 900 : rate >= 6.5e5 ? 720 : rate >= 3.5e5 ? 540 : 480;
  return { height: `${height}p`, rate: video >= 1e6 ? `${(video / 1e6).toFixed(3)} Mbps` : `${Math.round(video / 1000)} kbps` };
}

export function apply(s, bitmap) {
  const compress = s.mode === 'compress', busy = s.busy;

  doc.querySelectorAll('.compress-only').forEach(e => { e.hidden = !compress; });
  doc.querySelectorAll('.subtitle-only').forEach(e => { e.hidden = compress; });
  $('subtitleMode').classList.toggle('active', !compress);
  $('compressMode').classList.toggle('active', compress);
  const pill = s.pill ?? (compress ? 1 : 0);
  let rule = $('demoPill');
  if (!rule) { rule = doc.createElement('style'); rule.id = 'demoPill'; doc.head.append(rule); }
  const ink = p => { const v = Math.round(lerp(181, 26, clamp(p * 1.6 - .3))); return `rgb(${v},${v},${v})`; };
  text(rule, `.mode-switch::after { transform: translateX(${pill * 100}%) !important; }
    #subtitleMode { color: ${ink(1 - pill)} !important; } #compressMode { color: ${ink(pill)} !important; }`);
  $('dock').style.opacity = lerp(.35, 1, s.dock);
  $('dock').style.transform = s.dock < 1 ? `translateY(${lerp(-5, 0, s.dock)}px)` : '';

  // Files and sliders
  text($('subtitleName'), s.subtitle || 'Choose subtitles…');
  $('generateSubtitleContainer').classList.toggle('is-visible', !compress);
  slider($('scale'), Math.round(s.size)); text($('scaleValue'), `${Math.round(s.size)}%`);
  slider($('position'), Math.round(s.position)); text($('positionValue'), `${Math.round(s.position)}% from top`);
  // The thumb follows the exact value; the app itself rounds only the label.
  place('scale', s.size, 50, 200); place('position', s.position, 0, 100);
  if (compress) {
    slider($('targetRange'), Math.round(s.target)); place('targetRange', s.target, 1, 750);
    $('targetSize').value = String(Math.round(s.target));
    const p = plan(Math.round(s.target));
    text($('estRes'), p.height); text($('estRate'), p.rate); text($('estFps'), '24 fps');
    win.declutterCaptions();
  }
  $('seek').value = String(s.seek); text($('seekCurrent'), clock(s.seek));

  // Export area
  const ready = compress || s.subtitle, off = busy || !ready;
  for (const id of ['exportButton', 'testButton']) $(id).disabled = off;
  for (const id of ['subtitleMode', 'compressMode', 'generateSubtitleButton']) $(id).disabled = busy;
  $('cancelButton').hidden = !busy;
  $('progressBar').style.width = `${s.progress * 100}%`;
  text($('progressValue'), `${Math.round(s.progress * 100)}%`);
  text($('status'), s.grow > 0 ? s.status : '');
  // The app shows these rows at once, which resizes the panel in one step. Here they ease open.
  $('progressWrap').hidden = s.grow <= 0;
  doc.querySelector('.export-commit').style.rowGap = `${5 * s.grow}px`;
  open($('progressWrap'), s.grow); open(doc.querySelector('.status-row'), s.status ? s.grow : 1);
  text($('exportButton'), s.done ? 'Completed' : s.generating ? 'Generating subtitles' : compress ? 'Compress video' : 'Burn subtitles');
  $('exportButton').classList.toggle('is-complete', s.done);
  $('exportButton').style.width = s.resize ? `${lerp(widths[s.resize[0]], widths[s.resize[1]], s.resize[2])}px` : '';
  $('exportButton').style.transform = s.squish !== 1 ? `scaleX(${s.squish})` : '';

  // Hover, as in app.css
  $('generateSubtitleButton').style.borderColor = s.hover === 'generate' ? 'var(--meter)' : '';
  $('exportButton').style.background = s.hover === 'export' && !s.done && !off ? '#fff' : '';

  // Generate dialog
  const dialog = $('generateDialog');
  dialog.toggleAttribute('open', s.dialog > 0);
  dialog.querySelector('.primary').classList.toggle('is-down', s.hover === 'continue');
  dialog.style.opacity = s.dialog;
  dialog.style.transform = `translateY(${lerp(10, 0, s.dialog)}px) scale(${lerp(.97, 1, s.dialog)})`;
  $('demoBackdrop').style.display = s.dialog > 0 ? '' : 'none';
  $('demoBackdrop').style.opacity = s.dialog;

  // Preview
  $('playPreview').hidden = !compress;
  if (bitmap) context.drawImage(bitmap, 0, 0, FILM.width, FILM.height);
  drawCue(s);
}

function open(row, amount) {
  row.style.height = row.style.opacity = row.style.overflow = row.style.paddingTop = '';
  if (amount >= 1 || row.hidden) return;
  const full = row.offsetHeight, padding = parseFloat(win.getComputedStyle(row).paddingTop);
  Object.assign(row.style, { height: `${full * amount}px`, paddingTop: `${padding * amount}px`, opacity: amount, overflow: 'hidden' });
}

function place(id, value, min, max) {
  const ns = $(id).parentElement, p = (value - min) / (max - min) * 100;
  const left = `calc(${p}% + ${8 - .16 * p}px)`;
  ns.querySelector('.th').style.left = left;
  ns.querySelector('.fl').style.width = left;
}

/** Plain-text preset and placement from transform_ass() in media.rs (640x360 script space). */
function drawCue(s) {
  const layer = $('demoPicture');
  layer.style.display = s.cue ? '' : 'none';
  if (!s.cue) return;
  const stage = $('previewStage');
  const h = Math.min(stage.clientHeight, stage.clientWidth * 9 / 16);
  layer.style.width = `${h * 16 / 9}px`; layer.style.height = `${h}px`; layer.style.opacity = s.cueAlpha;
  const scale = s.size / 100, top = Math.min(108, 4 + 30 * scale);
  const y = top + (356 - top) * s.position / 100, em = 24 * scale / 1.1611;
  cue.forEach((line, i) => {
    const shift = i === 0 ? 1 : 0;                     // the preset's 1-unit shadow
    line.style.fontSize = `${em}px`;
    // A line with a changing number is placed by its final wording, so the words never shift.
    text(line, s.settled || s.cue);
    const left = 320 - line.getComputedTextLength() / 2;
    const words = s.cue.split(' ');
    line.replaceChildren(...words.map((word, n) => {
      const span = doc.createElementNS('http://www.w3.org/2000/svg', 'tspan');
      span.textContent = n < words.length - 1 ? `${word} ` : word;
      const shown = clamp(s.reveal * (words.length + 1.5) / 2.5 - n / 2.5);
      span.setAttribute('fill-opacity', shown); span.setAttribute('stroke-opacity', shown);
      return span;
    }));
    line.setAttribute('x', left + shift);
    line.setAttribute('y', y - em * .239 + shift);    // baseline above the font's descent
  });
}
