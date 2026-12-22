// Move into the finished video and play it full screen, then come back to the app.
import { camera, clamp } from '../stage/anim.js';
import { ADJUSTED, CHECK_TIME, FILE, RESULT_FRAME, burnedCueAt, clipTime, frameAt } from './shared.js';

const PLAY = .95;
export default {
  id: 'result', name: '05 Result', seconds: 6.0,
  draw(t, views) {
    const film = clamp(frameAt(CHECK_TIME) + Math.floor((t - PLAY) * 24), frameAt(CHECK_TIME), RESULT_FRAME);
    return {
      cam: camera(t, [[0, views.work], [1.4, views.film], [4.3, views.film], [5.95, views.wide]]),
      film,
      app: { seek: clipTime(film), subtitle: FILE, cue: burnedCueAt(clipTime(film)), ...ADJUSTED, done: true },
    };
  },
};
