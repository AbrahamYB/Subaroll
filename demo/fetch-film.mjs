#!/usr/bin/env node
// Downloads the Sintel frames the demo uses (4K masters, about 400 MB) and crops them to 1080p.
// © copyright Blender Foundation | durian.blender.org, CC BY 3.0
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const folder = fileURLToPath(new URL('./.cache/film/', import.meta.url));
const ffmpeg = process.env.FFMPEG || 'ffmpeg';
const frames = [3120, ...Array.from({ length: 3412 - 3300 + 1 }, (_, i) => 3300 + i)].filter(n => !existsSync(`${folder}${n}.jpg`));
mkdirSync(folder, { recursive: true });

async function worker() {
  for (let n = frames.shift(); n; n = frames.shift()) {
    const response = await fetch(`https://media.xiph.org/sintel/sintel-4k-png/${String(n).padStart(8, '0')}.png`);
    if (!response.ok) throw new Error(`Frame ${n}: ${response.status}`);
    const source = `${folder}${n}.png`;
    writeFileSync(source, Buffer.from(await response.arrayBuffer()));
    const result = spawnSync(ffmpeg, ['-v', 'error', '-y', '-i', source, '-vf', 'crop=3100:1744,scale=1920:1080:flags=lanczos', '-q:v', '2', `${folder}${n}.jpg`], { stdio: 'inherit' });
    rmSync(source);
    if (result.status) throw new Error(`FFmpeg failed on frame ${n}`);
  }
}
await Promise.all(Array.from({ length: 12 }, worker));
console.log('Film frames are ready.');
