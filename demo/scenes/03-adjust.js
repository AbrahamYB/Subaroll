// Drag Size, then Position. The subtitle follows in the preview.
import { ease, pointer, track } from '../stage/anim.js';
import { seekThumb, thumb } from '../stage/app.js';
import { ADJUSTED, CHECK_TIME, FILE, cueAt, frameAt } from './shared.js';

const SIZE = [.85, 1.75], MOVE = [2.55, 3.95];
export default {
  id: 'adjust', name: '03 Adjust', seconds: 4.3,
  draw(t, views) {
    const size = track(t, [[SIZE[0], 115], [SIZE[1], ADJUSTED.size, ease.drag]]);
    const position = track(t, [[MOVE[0], 90], [3.2, 58, ease.drag], [MOVE[1] - .05, ADJUSTED.position, ease.drag]]);
    return {
      cam: views.work,
      film: frameAt(CHECK_TIME),
      app: { seek: CHECK_TIME, subtitle: FILE, cue: cueAt(CHECK_TIME), size, position },
      cursor: pointer(t, seekThumb(CHECK_TIME), [
        { from: .05, to: .75, pos: () => thumb('size', size, 50, 200) },
        { from: 1.85, to: 2.45, pos: () => thumb('position', position, 0, 100) },
      ], [[SIZE[0], SIZE[1] + .02], MOVE]),
    };
  },
};
