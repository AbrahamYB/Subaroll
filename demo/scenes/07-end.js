// The window shrinks into the icon and the card opens beside it.
import { ease, span } from '../stage/anim.js';
import { ADJUSTED, FILE, LINES, RESULT_FRAME, TARGET, clipTime } from './shared.js';

export default {
  id: 'end', name: '07 End', seconds: 6.2,
  draw: t => ({
    film: RESULT_FRAME,
    app: { mode: 'compress', subtitle: FILE, ...ADJUSTED, seek: clipTime(RESULT_FRAME), target: TARGET.to, cue: LINES.compress(TARGET.to), done: true },
    end: {
      from: 'work',
      morph: span(t, 0, 1.45, ease.camera),
      settled: span(t, 1.15, 1.75, ease.out),
      slide: span(t, .95, 1.95, ease.camera),
      t,
      line: 'Free for macOS, Windows and Linux',
    },
    shade: span(t, 5.65, 6.15),
  }),
};
