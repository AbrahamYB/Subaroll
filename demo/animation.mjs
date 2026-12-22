// Builds the README animation. Each frame redraws the rectangle that changed, compressed from the
// source, because FFmpeg's animated WebP encoder leaves trails and bands in dark areas.
import { spawn } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { cpus } from 'node:os';

const NOISE = 2;                         // smaller differences come from the scene files' compression
const u24 = n => Buffer.from([n & 255, (n >> 8) & 255, (n >> 16) & 255]);
function chunk(name, body) {
  const head = Buffer.alloc(8);
  head.write(name, 'latin1');
  head.writeUInt32LE(body.length, 4);
  return Buffer.concat([head, body, Buffer.alloc(body.length & 1)]);
}

function changed(frame, shown, width, height) {
  let left = width, right = -1, top = height, bottom = -1;
  for (let y = 0, i = 0; y < height; y++) for (let x = 0; x < width; x++, i += 3) {
    if (Math.abs(frame[i] - shown[i]) <= NOISE && Math.abs(frame[i + 1] - shown[i + 1]) <= NOISE && Math.abs(frame[i + 2] - shown[i + 2]) <= NOISE) continue;
    if (x < left) left = x;
    if (x > right) right = x;
    if (y < top) top = y;
    bottom = y;
  }
  if (right < 0) return null;
  left &= ~1; top &= ~1;                 // WebP stores offsets in steps of two pixels
  return { x: left, y: top, w: right - left + 1, h: bottom - top + 1 };
}

function compress(cwebp, pixels, { w, h }, quality) {
  return new Promise((resolve, reject) => {
    const child = spawn(cwebp, ['-quiet', '-m', '6', '-q', String(quality), '-o', '-', '--', '-'], { stdio: ['pipe', 'pipe', 'inherit'] });
    const parts = [];
    child.on('error', reject);
    child.stdout.on('data', part => parts.push(part));
    child.on('close', code => code ? reject(new Error('cwebp failed')) : resolve(Buffer.concat(parts).subarray(12)));
    child.stdin.end(Buffer.concat([Buffer.from(`P6\n${w} ${h}\n255\n`), pixels]));
  });
}

export async function writeAnimation({ ffmpeg, cwebp, input, output, width = 960, height = 540, fps = 30, moving = 70, still = 90 }) {
  const source = spawn(ffmpeg, ['-v', 'error', ...input, '-vf', `crop=1920:1080:0:0,fps=${fps},scale=${width}:${height}:flags=lanczos`, '-pix_fmt', 'rgb24', '-f', 'rawvideo', '-'], { stdio: ['ignore', 'pipe', 'inherit'] });
  const size = width * height * 3, frames = [], running = new Set();
  let shown = null, count = 0, rest = Buffer.alloc(0), waiting = null, moved = false;

  async function finish(quality) {
    if (!waiting) return;
    const { pixels, entry } = waiting;
    waiting = null;
    const { x, y, w, h } = entry;
    const crop = Buffer.alloc(w * h * 3);
    for (let row = 0; row < h; row++) pixels.copy(crop, row * w * 3, ((y + row) * width + x) * 3, ((y + row) * width + x + w) * 3);
    const job = compress(cwebp, crop, entry, w * h < width * height / 6 ? still : quality).then(data => { entry.data = data; running.delete(job); });
    running.add(job);
    if (running.size >= cpus().length) await Promise.race(running);
  }
  async function add(frame) {
    const area = shown ? changed(frame, shown, width, height) : { x: 0, y: 0, w: width, h: height };
    const index = count++;
    if (!area) {                         // the picture has stopped, so leave a clean copy on screen
      if (waiting && moved) { Object.assign(waiting.entry, { x: 0, y: 0, w: width, h: height }); waiting.pixels.copy(shown); moved = false; }
      return finish(still);
    }
    if (area.w * area.h > width * height / 4) moved = true;
    await finish(shown && frames.length > 1 ? moving : still);
    const entry = { ...area, index };
    frames.push(entry);
    waiting = { pixels: frame, entry };
    // Only the redrawn part counts as shown, so small differences outside it cannot add up.
    if (!shown) shown = Buffer.from(frame);
    else for (let y = area.y; y < area.y + area.h; y++) frame.copy(shown, (y * width + area.x) * 3, (y * width + area.x) * 3, (y * width + area.x + area.w) * 3);
  }
  for await (const part of source.stdout) {
    rest = Buffer.concat([rest, part]);
    while (rest.length >= size) { await add(Buffer.from(rest.subarray(0, size))); rest = rest.subarray(size); }
  }
  await finish(still);
  await Promise.all(running);

  const time = index => Math.round(index * 1000 / fps);
  const body = frames.map((f, i) => chunk('ANMF', Buffer.concat([
    u24(f.x / 2), u24(f.y / 2), u24(f.w - 1), u24(f.h - 1),
    u24(time(frames[i + 1]?.index ?? count) - time(f.index)), Buffer.from([2]), f.data,
  ])));
  const file = Buffer.concat([
    Buffer.from('WEBP'),
    chunk('VP8X', Buffer.concat([Buffer.from([2, 0, 0, 0]), u24(width - 1), u24(height - 1)])),
    chunk('ANIM', Buffer.alloc(6)),
    ...body,
  ]);
  const head = Buffer.alloc(8);
  head.write('RIFF');
  head.writeUInt32LE(file.length, 4);
  writeFileSync(output, Buffer.concat([head, file]));
  return { frames: frames.length, bytes: file.length + 8 };
}
