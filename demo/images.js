// Still images of the app window. Each entry is one state of the interface.
import { FILE, clipTime } from './scenes/shared.js';

const ready = { subtitle: FILE, size: 130, position: 95 };
export const images = {
  burn: { ...ready, film: 3372, seek: clipTime(3372), cue: 'A kindred spirit?' },
  generate: { film: 3372, seek: clipTime(3372), dialog: 1 },
  compress: { mode: 'compress', film: 3120, seek: clipTime(3120), target: 10 },
};
