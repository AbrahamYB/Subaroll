// The running order. Change a scene in scenes/, then run: node demo/render.mjs
import open from './scenes/01-open.js';
import generate from './scenes/02-generate.js';
import adjust from './scenes/03-adjust.js';
import burn from './scenes/04-burn.js';
import result from './scenes/05-result.js';
import compress from './scenes/06-compress.js';
import end from './scenes/07-end.js';

export const FPS = 60;
export const scenes = [open, generate, adjust, burn, result, compress, end];
