// Click Burn subtitles and let it finish.
import { ease, pointer, span, track } from '../stage/anim.js';
import { at, thumb } from '../stage/app.js';
import { ADJUSTED, CHECK_TIME, FILE, LINES, frameAt, squish, widen } from './shared.js';

const SWAP = .2, CLICK = .95, DONE = 2.35;
export default {
  id: 'burn', name: '04 Burn', seconds: 2.9,
  draw: (t, views) => ({
    cam: views.work,
    film: frameAt(CHECK_TIME),
    app: {
      seek: CHECK_TIME, subtitle: FILE, cue: t < SWAP ? LINES.adjust : LINES.burn, cueAlpha: t < SWAP ? 1 - span(t, .05, SWAP) : 1, reveal: t < SWAP ? 1 : span(t, SWAP, SWAP + .5, ease.linear),
      ...ADJUSTED,
      busy: t >= CLICK + .06 && t < DONE, progress: track(t, [[CLICK + .2, 0], [DONE - .05, 1, ease.soft]]),
      grow: span(t, CLICK + .06, CLICK + .4) * (1 - span(t, DONE, DONE + .35)),
      done: t >= DONE, squish: squish(t, DONE), resize: ['burn', 'completed', widen(t, DONE)], hover: t > .75 ? 'export' : '',
    },
    cursor: {
      ...pointer(t, thumb('position', ADJUSTED.position, 0, 100), [{ from: .05, to: .85, pos: at('burn') }], [CLICK]),
      alpha: 1 - span(t, 2.55, 2.85),
    },
  }),
};
