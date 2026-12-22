#!/usr/bin/env node
// Renders the README demo and images. No packages needed: Node 22+, Chromium, FFmpeg and cwebp.
//
//   node demo/render.mjs                re-render scenes whose files changed, then join everything
//   node demo/render.mjs adjust burn    re-render these scenes, then join everything
//   node demo/render.mjs --frame adjust:141   save one frame, named as in the review copy
//   node demo/render.mjs --images       only the still images
import { spawn, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { homedir, tmpdir } from 'node:os';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { FPS, scenes } from './timeline.js';
import { images } from './images.js';
import { writeAnimation } from './animation.mjs';

const demo = fileURLToPath(new URL('.', import.meta.url)), root = join(demo, '..');
const cache = join(demo, '.cache'), out = join(root, 'assets', 'readme');
const args = process.argv.slice(2);
const option = name => { const i = args.indexOf(name); return i < 0 ? null : args.splice(i, 2)[1]; };
const flag = name => { const i = args.indexOf(name); return i >= 0 && !!args.splice(i, 1); };
const oneFrame = option('--frame'), imagesOnly = flag('--images'), WORKERS = Number(option('--workers')) || 5;
mkdirSync(join(cache, 'scenes'), { recursive: true }); mkdirSync(out, { recursive: true });

function find(name, candidates) {
  const hit = [process.env[name], ...candidates].find(path => path && existsSync(path));
  if (!hit) throw new Error(name === 'FFMPEG' ? 'Set FFMPEG to an FFmpeg build with WebP support (Homebrew: ffmpeg-full).' : `Set ${name} to its path.`);
  return hit;
}
const playwright = join(homedir(), 'Library/Caches/ms-playwright');
const chromium = find('CHROME', [
  ...(existsSync(playwright) ? readdirSync(playwright).filter(d => d.startsWith('chromium_headless_shell')).map(d => join(playwright, d, 'chrome-headless-shell-mac-arm64/chrome-headless-shell')) : []),
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/usr/bin/chromium', '/usr/bin/google-chrome',
]);
const webp = path => spawnSync(path, ['-hide_banner', '-encoders']).stdout?.includes('libwebp');
const ffmpeg = find('FFMPEG', [join(root, 'src-tauri/binaries/ffmpeg-aarch64-apple-darwin'), '/opt/homebrew/opt/ffmpeg-full/bin/ffmpeg', '/opt/homebrew/bin/ffmpeg', '/usr/bin/ffmpeg'].filter(webp));
const cwebp = find('CWEBP', ['/opt/homebrew/bin/cwebp', '/usr/local/bin/cwebp', '/usr/bin/cwebp']);

// ---- Local file server. /app.html is the real interface with a stand-in backend.
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.jpg': 'image/jpeg', '.woff2': 'font/woff2', '.svg': 'image/svg+xml' };
const server = createServer((request, response) => {
  const path = normalize(decodeURIComponent(new URL(request.url, 'http://x').pathname));
  try {
    let body;
    if (path === '/app.html') {
      body = readFileSync(join(root, 'renderer/index.html'), 'utf8')
        .replace('<head>', '<head><base href="/renderer/">')
        .replace('<script src="tauri-api.js">', '<script src="/demo/stage/app-mock.js"></script><script src="tauri-api.js">');
    } else body = readFileSync(path.startsWith('/film/') ? join(cache, path) : join(root, path));
    response.writeHead(200, { 'content-type': types[extname(path)] || 'application/octet-stream', 'cache-control': 'no-store' });
    response.end(body);
  } catch { response.writeHead(404).end(); }
});
await new Promise(done => server.listen(0, '127.0.0.1', done));
const base = `http://127.0.0.1:${server.address().port}`;

async function openStage(scale) {
  const profile = mkdtempSync(join(tmpdir(), 'subaroll-demo-'));
  const child = spawn(chromium, ['--headless', '--remote-debugging-port=0', `--user-data-dir=${profile}`, '--hide-scrollbars', '--mute-audio', '--font-render-hinting=none', '--force-color-profile=srgb', '--no-first-run', 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });
  const address = await new Promise((done, fail) => {
    let log = '';
    child.stderr.on('data', data => { log += data; const m = log.match(/ws:\/\/\S+/); if (m) done(m[0]); });
    child.on('exit', () => fail(new Error(`Chromium stopped: ${log}`)));
  });
  const targets = await (await fetch(`http://${new URL(address).host}/json`)).json();
  const socket = new WebSocket(targets.find(t => t.type === 'page').webSocketDebuggerUrl);
  await new Promise(done => { socket.onopen = done; });
  let id = 0; const waiting = new Map();
  socket.onmessage = ({ data }) => {
    const message = JSON.parse(data);
    if (message.method === 'Runtime.exceptionThrown') console.error(message.params.exceptionDetails.exception?.description);
    const job = waiting.get(message.id);
    if (job) { waiting.delete(message.id); message.error ? job.fail(new Error(message.error.message)) : job.done(message.result); }
  };
  const call = (method, params = {}) => new Promise((done, fail) => { waiting.set(++id, { done, fail }); socket.send(JSON.stringify({ id, method, params })); });
  const run = async expression => {
    const r = await call('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
    return r.result.value;
  };
  await call('Runtime.enable');
  await call('Emulation.setDeviceMetricsOverride', { width: 1920, height: 1128, deviceScaleFactor: scale, mobile: false });
  await call('Emulation.setDefaultBackgroundColorOverride', { color: { r: 0, g: 0, b: 0, a: 0 } });
  await call('Page.navigate', { url: `${base}/demo/stage/index.html` });
  for (let i = 0; !(await run('window.ready === true').catch(() => false)); i++) {
    if (i > 200) throw new Error('The stage did not load.');
    await new Promise(done => setTimeout(done, 50));
  }
  return {
    run,
    async shot(clip) {
      const { data } = await call('Page.captureScreenshot', { format: 'png', optimizeForSpeed: true, ...(clip && { clip: { ...clip, scale: 1 } }) });
      return Buffer.from(data, 'base64');
    },
    close() { socket.close(); child.kill(); child.on('exit', () => rmSync(profile, { recursive: true, force: true })); },
  };
}

function encoder(file, parameters) {
  const child = spawn(ffmpeg, ['-v', 'error', '-y', ...parameters, file], { stdio: ['pipe', 'inherit', 'inherit'] });
  const finished = new Promise((done, fail) => child.on('exit', code => code ? fail(new Error(`FFmpeg failed on ${file}`)) : done()));
  return { write: data => child.stdin.write(data) || new Promise(done => child.stdin.once('drain', done)), end: () => { child.stdin.end(); return finished; } };
}
const ff = (...parameters) => new Promise((resolve, reject) => {
  const child = spawn(ffmpeg, ['-v', 'error', '-y', ...parameters], { stdio: 'inherit' });
  child.on('error', reject);
  child.on('close', code => code ? reject(new Error('FFmpeg failed')) : resolve());
});

// ---- What changed? A scene depends on its own file, the files it shares, and the interface.
const read = path => readFileSync(join(root, path));
const files = readdirSync(join(demo, 'scenes')).sort();
const common = ['demo/stage/anim.js', 'demo/stage/app.js', 'demo/stage/app-mock.js', 'demo/stage/ground.js', 'demo/stage/index.html', 'demo/stage/stage.css', 'demo/stage/stage.js', 'demo/scenes/shared.js', 'renderer/index.html', 'renderer/app.css', 'renderer/renderer.js'];
const print = scene => {
  const hash = createHash('sha1');
  for (const path of [...common, ...(scene.id === 'end' ? ['demo/stage/endcard.js'] : []), `demo/scenes/${files.find(f => f.endsWith(`-${scene.id}.js`))}`]) hash.update(read(path));
  return hash.digest('hex');
};
const count = scene => Math.round(scene.seconds * FPS);
const start = scene => scenes.slice(0, scenes.indexOf(scene)).reduce((sum, s) => sum + count(s), 0);
const segment = scene => join(cache, 'scenes', `${scene.id}.mkv`);
const stamp = scene => join(cache, 'scenes', `${scene.id}.sha1`);

async function renderScene(scene) {
  const began = Date.now(), first = start(scene), total = count(scene), ready = new Map();
  const video = encoder(segment(scene), ['-f', 'image2pipe', '-c:v', 'png', '-framerate', String(FPS), '-i', '-', '-vf', 'scale=1920:1128:flags=area:out_color_matrix=bt709:out_range=tv,format=yuv444p', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '6']);
  let next = 0, written = 0, wake = [];
  await Promise.all(stages.map(async stage => {
    while (next < total) {
      const n = next++;
      while (n - written > 60) await new Promise(done => wake.push(done));
      await stage.run(`seek(${first + n})`);
      ready.set(n, await stage.shot());
      while (ready.has(written)) { const data = ready.get(written); ready.delete(written++); await video.write(data); }
      wake.splice(0).forEach(done => done());
    }
  }));
  await video.end();
  writeFileSync(stamp(scene), print(scene));
  console.log(`${scene.name}: ${total} frames in ${((Date.now() - began) / 1000).toFixed(0)} s`);
}

async function renderImages() {
  const stage = await openStage(2);
  for (const [name, state] of Object.entries(images)) {
    await stage.run(`still(${JSON.stringify(state)})`);
    const still = encoder(join(out, `${name}.webp`), ['-f', 'image2pipe', '-c:v', 'png', '-i', '-', '-c:v', 'libwebp', '-quality', '92', '-frames:v', '1']);
    await still.write(await stage.shot({ x: 0, y: 0, width: 880, height: 764 })); await still.end();
    console.log(`Image: assets/readme/${name}.webp`);
  }
  stage.close();
}

let stages = [];
if (oneFrame !== null) {
  const stage = await openStage(1);
  for (const n of oneFrame.split(',')) {
    const [id, local] = n.split(':'), scene = scenes.find(s => s.id === id), file = join(cache, `frame-${n.replace(':', '-')}.png`);
    await stage.run(`seek(${scene ? start(scene) + Number(local) : Number(n)})`);
    writeFileSync(file, await stage.shot({ x: 0, y: 0, width: 1920, height: 1080 }));
    console.log(file);
  }
  stage.close();
} else {
  if (!imagesOnly) {
    const unknown = args.filter(id => !scenes.some(s => s.id === id));
    if (unknown.length) throw new Error(`Unknown scene: ${unknown.join(', ')}. Use ${scenes.map(s => s.id).join(', ')}.`);
    const stale = scenes.filter(s => args.includes(s.id) || !existsSync(segment(s)) || !existsSync(stamp(s)) || readFileSync(stamp(s), 'utf8') !== print(s));
    if (stale.length) {
      stages = await Promise.all(Array.from({ length: WORKERS }, () => openStage(2)));
      for (const scene of stale) await renderScene(scene);
      stages.forEach(stage => stage.close());
    }
    console.log(`Reused: ${scenes.filter(s => !stale.includes(s)).map(s => s.id).join(', ') || 'none'}`);
    const list = join(cache, 'scenes.txt');
    writeFileSync(list, scenes.map(s => `file '${segment(s)}'`).join('\n'));
    const input = ['-f', 'concat', '-safe', '0', '-i', list];
    const h264 = ['-c:v', 'libx264', '-preset', 'slow', '-pix_fmt', 'yuv420p', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-movflags', '+faststart'];
    // The review copy keeps the strip with the scene name and time under the picture.
    await Promise.all([
      ff(...input, '-vf', 'crop=1920:1080:0:0', ...h264, '-crf', '18', join(out, 'demo.mp4')),
      ff(...input, ...h264, '-crf', '20', join(cache, 'review.mp4')),
      writeAnimation({ ffmpeg, cwebp, input, output: join(out, 'demo.webp') }),
    ]);
  }
  if (!args.length) await renderImages();
}
server.close();
