// Generate subtitles, then drag the timeline back to check them.
import { camera, ease, pointer, span, track } from '../stage/anim.js';
import { at, seekThumb } from '../stage/app.js';
import { CHECK_TIME, FILE, OPEN_FRAME, clipTime, cueAt, frameAt, squish, widen } from './shared.js';

const OPEN = 1.3, CONTINUE = 2.4, START = 2.55, DONE = 3.9, GRAB = 6.55, DROP = 7.8;
export default {
  id: 'generate', name: '02 Generate', seconds: 8.2,
  draw(t, views) {
    const working = t >= START && t < DONE;
    const seek = track(t, [[GRAB + .05, clipTime(OPEN_FRAME)], [DROP, CHECK_TIME, ease.drag]]);
    return {
      cam: camera(t, [[.05, views.wide], [1.5, views.work]]),
      film: frameAt(seek),
      app: {
        seek,
        dialog: span(t, OPEN + .04, OPEN + .36, ease.out) * (1 - span(t, CONTINUE + .05, CONTINUE + .25)),
        busy: working, progress: track(t, [[2.75, 0], [DONE - .08, 1, ease.soft]]),
        grow: span(t, START, START + .35) * (1 - span(t, DONE, DONE + .35)),
        generating: t >= START && t < DONE, squish: t < DONE ? squish(t, START) : squish(t, DONE),
        resize: ['burn', 'generating', widen(t, START) * (1 - widen(t, DONE))],
        subtitle: t >= DONE ? FILE : '',
        cue: t >= DONE ? cueAt(seek) : '',
        reveal: span(t, DONE + .05, DONE + .7, ease.linear),
        hover: t > .95 && t < OPEN + .1 ? 'generate' : t > CONTINUE - .02 && t < CONTINUE + .12 ? 'continue' : '',
      },
      cursor: {
        ...pointer(t, [820, 800], [
          { from: .05, to: 1.1, pos: at('generate') },
          { from: 1.55, to: 2.25, pos: at('continue') },
          { from: 3.2, to: 4.2, pos: () => seekThumb(seek) },
        ], [OPEN, CONTINUE, [GRAB, DROP + .05]]),
        alpha: span(t, .05, .3),
      },
    };
  },
};
