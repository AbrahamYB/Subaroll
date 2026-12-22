# Third-party notices

## DiscordCompressor credit

Subaroll's target-size compression feature is based on the workflow and
design of [vladaad's DiscordCompressor](https://github.com/vladaad/discordcompressor),
with full credit to vladaad for the original compression approach.
DiscordCompressor is licensed under the GNU Affero General Public License v3.0.
Subaroll does not bundle the DiscordCompressor executable or its Go
source code; its compression implementation is independently written in Rust.

## FFmpeg

The macOS release bundles a static Apple-silicon build of FFmpeg and FFprobe
from [aagedal/ffmpeg-apple-silicon v9.0.2-1](https://github.com/aagedal/ffmpeg-apple-silicon/releases/tag/v9.0.2-1),
archive `ffmpeg-9.0.2-full-macos-arm64.zip`, SHA-256
`004ed3719259c9ce973b82ae399ada187bba62b2eba0c09e7751524b15cbaec3`.
The corresponding GPL license accompanies the bundled tools.

The Windows release bundles `ffmpeg.exe` and `ffprobe.exe` from the pinned
[BtbN FFmpeg GPL build](https://github.com/BtbN/FFmpeg-Builds/releases/tag/autobuild-2026-11-28-13-45),
archive `ffmpeg-N-129349-g67240ca40f-win64-gpl.zip`, SHA-256
`4605086cec2e9007ee575ab16623fc8d324b915002d624973d1d6e7456217ea1`.

FFmpeg is a separate program distributed under the GNU General Public License.
Its source code is available from [FFmpeg](https://ffmpeg.org/download.html) and
the exact build scripts are available from
[BtbN/FFmpeg-Builds](https://github.com/BtbN/FFmpeg-Builds). Subaroll
invokes FFmpeg as a subprocess and does not modify FFmpeg.

## Demo footage

The images and video in [assets/readme](assets/readme) contain footage from *Sintel*,
© copyright Blender Foundation | [durian.blender.org](https://durian.blender.org),
licensed under [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/). The footage
was cropped to 16:9 and subtitled. It is not part of the application.

## GStreamer media framework (Linux AppImage)

The Linux AppImage bundles GStreamer 1.20 core libraries and plugins for Compress preview, licensed under LGPL-2.1-or-later. This includes gst-libav for H.264/AAC decoding, which links FFmpeg libavcodec (LGPL with GPL components in distribution builds), and Tauri's MIT-licensed [asset protocol plugin](https://github.com/tauri-apps/tauri-gstreamer-plugin). Source is available from [GStreamer](https://gstreamer.freedesktop.org/) and the distribution's source packages.

## Interface fonts

IBM Plex Sans and IBM Plex Mono are distributed under the SIL Open
Font License 1.1. The font files and license texts are bundled in
[renderer/fonts](renderer/fonts).

## Automatic subtitle generation

The bundled model is [Parakeet Redux](https://huggingface.co/moondream/parakeet-redux),
derived by Moondream from NVIDIA Parakeet TDT v3. The model is distributed under
[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The bundled
[parakeet.cpp](https://github.com/mudler/parakeet.cpp) runtime is MIT licensed;
its license accompanies the application. The GGUF model is a converted copy of
the original model, not a new training run.

## Linux FFmpeg builds

Linux builds bundle FFmpeg and FFprobe from [BtbN FFmpeg Builds](https://github.com/BtbN/FFmpeg-Builds/tree/autobuild-2026-12-06-12-40), GPL builds `ffmpeg-N-129609-g8538c65284-linux64-gpl.tar.xz` (SHA-256 `df9611503f16025cde5faca5dd262fa7e89757756925d50ba2a5980efe5ce639`) and `ffmpeg-N-129609-g8538c65284-linuxarm64-gpl.tar.xz` (SHA-256 `826049961304beb5ab61ee51b362f8dcf72ea9e783b81efcc051fa8330a6ed70`). FFmpeg is distributed as an unmodified separate program under its applicable GPL license.
