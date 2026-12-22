# README demo

The video and images in `assets/readme` are drawn from the real interface files in `renderer/`, so
they follow the app when its design changes. Each frame is calculated from its time, which means a
scene can be redrawn alone and still meet its neighbours exactly.

## Change something

1. Find the scene and time in the strip under the review video, for example `adjust:141`.
2. Edit that file in `scenes/`. Shared values such as the final target size are in `scenes/shared.js`.
3. Run `node demo/render.mjs`. Only scenes whose files changed are drawn again.

| Command | Result |
| --- | --- |
| `node demo/fetch-film.mjs` | Downloads the film frames, once |
| `node demo/render.mjs` | Everything in `assets/readme`, and `demo/.cache/review.mp4` with the strip |
| `node demo/render.mjs --frame adjust:141` | One frame as a PNG, in about a second |
| `node demo/render.mjs --images` | Only the images |

Colors and type are in `stage/stage.css`, the glass background in `stage/ground.js` and the end card in
`stage/endcard.js`. Image contents are in `images.js`. Changes in
`stage/`, `scenes/shared.js` or `renderer/` redraw every scene.

`demo.webp` is the animation shown in the main README. `demo.mp4` is the full-quality version it links to.

Needs Node 22 or newer, Chromium (`CHROME`), FFmpeg with WebP support (`FFMPEG`) and `cwebp` (`CWEBP`).

## What is staged

- The subtitles in the film are the video's own text (`LINES` in `scenes/shared.js`), not what is said.
  Their style and the bitrate figures match the app. Compress shows one too, which the app
  does not do.
- Progress bars are shortened, and the save dialog after **Continue** is skipped.
- The export panel eases open. In the app it changes height in one step.
