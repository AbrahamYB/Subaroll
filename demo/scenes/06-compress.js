// Switch to Compress, choose 10 MB and export. The subtitle reads the slider's value.
import { camera, ease, pointer, span, track } from '../stage/anim.js';
import { at, thumb } from '../stage/app.js';
import { ADJUSTED, FILE, LINES, RESULT_FRAME, TARGET, clipTime, squish, widen } from './shared.js';

const SWITCH = .95, DRAG = [2.5, 4.1], CLICK = 5.15, DONE = 6.35;
export default {
  id: 'compress', name: '06 Compress', seconds: 7.0,
  draw(t, views) {
    const target = track(t, [[DRAG[0], TARGET.from], [DRAG[1] - .03, TARGET.to, ease.drag]]);
    const SWAP = SWITCH + .1, compress = t >= SWAP;     // the panel dims, swaps, then settles
    return {
      cam: camera(t, [[1.05, views.wide], [2.4, views.work]]),
      film: RESULT_FRAME,
      app: {
        mode: compress ? 'compress' : 'burn', pill: span(t, SWITCH, SWITCH + .4, ease.out),
        dock: compress ? span(t, SWAP, SWAP + .4, ease.out) : 1 - span(t, SWITCH, SWAP),
        subtitle: FILE, ...ADJUSTED, seek: clipTime(RESULT_FRAME), target,
        cue: t < 1.4 ? '' : LINES.compress(Math.round(target)), settled: LINES.compress(TARGET.to), reveal: span(t, 1.4, 2.05, ease.linear),
        busy: t >= CLICK + .06 && t < DONE, progress: track(t, [[CLICK + .2, 0], [DONE - .05, 1, ease.soft]]),
        grow: span(t, CLICK + .06, CLICK + .4) * (1 - span(t, DONE, DONE + .35)),
        done: compress ? t >= DONE : true, squish: squish(t, DONE), resize: compress ? ['compress', 'completed', widen(t, DONE)] : null, hover: t > 4.9 ? 'export' : '',
      },
      cursor: {
        ...pointer(t, [560, 330], [
          { from: 0, to: .85, pos: at('compressMode') },
          { from: 1.25, to: 2.35, pos: () => thumb('target', target, 1, 750) },
          { from: 4.25, to: 5.05, pos: at('compress') },
        ], [SWITCH, DRAG, CLICK]),
        alpha: span(t, 0, .25) * (1 - span(t, 6.6, 6.9)),
      },
    };
  },
};
