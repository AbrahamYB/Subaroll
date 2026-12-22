import { ease, span, track } from '../stage/anim.js';

// Moments that two scenes share, so a scene always starts where the previous one ended.
export const FILM_FPS = 24;
export const CLIP_START = 104;                       // the clip begins 1:44 into Sintel
export const clipTime = frame => frame / FILM_FPS - CLIP_START;
export const frameAt = time => Math.round((time + CLIP_START) * FILM_FPS);

// The film's subtitles carry the video's own text. Times are in the clip.
export const LINES = {
  open: 'No subtitles?',
  generate: 'Generated on your own computer.',
  adjust: 'Adjust the size and position.',
  burn: 'Burn them into the video.',
  result: 'Now they show in every player.',
  compress: size => `Or shrink it to under ${size} MB.`,
};
/** While scrubbing back, the line under the playhead introduces the next scene. */
export const cueAt = time => time < 34.82 ? LINES.adjust : time >= 35.54 ? LINES.generate : '';
export const burnedCueAt = time => time < 34.75 ? LINES.burn : time >= 34.9 && time < 37.02 ? LINES.result : '';

export const OPEN_FRAME = 3372;                      // the still shown when the app first appears
export const CHECK_TIME = 33.5;                      // where the timeline is left after scrubbing
export const RESULT_FRAME = 3412;                    // the still shown after the result has played
export const FILE = 'Sintel clip.srt';
export const ADJUSTED = { size: 140, position: 94 };
export const TARGET = { from: 100, to: 10 };

/** The button's squeeze when its label changes, as in animateCompletion() in renderer.js. */
export const squish = (t, from) => track(t, [[from, 1], [from + .15, .87, ease.soft], [from + .4, 1, ease.soft]]);
/** How far the button has moved to its new width. It gets there first, so the label is not cut off. */
export const widen = (t, from) => span(t, from, from + .18, ease.out);
