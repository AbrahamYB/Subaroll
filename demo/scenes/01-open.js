// Full-screen film without subtitles, then pull back to show it inside Subaroll.
import { camera, ease, span } from '../stage/anim.js';
import { LINES, OPEN_FRAME, clipTime } from './shared.js';

const FIRST = 3316;
const TITLE = { size: 200, position: 86 };  // larger and higher than the app's starting values
const GONE = 1.9;                              // before the sliders come into view
export default {
  id: 'open', name: '01 Open', seconds: 3.4,
  draw: (t, views) => ({
    cam: camera(t, [[1.45, views.film], [3.2, views.wide]]),
    film: Math.min(OPEN_FRAME, FIRST + Math.floor(t * 24)),
    app: { seek: clipTime(OPEN_FRAME), ...(t < GONE ? { cue: LINES.open, ...TITLE } : {}), reveal: span(t, .45, 1), cueAlpha: 1 - span(t, 1.6, 1.88, ease.in) },
    shade: 1 - span(t, .05, .7),
  }),
};
