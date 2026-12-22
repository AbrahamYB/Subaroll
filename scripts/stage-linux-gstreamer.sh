#!/usr/bin/env bash
# Collects the GStreamer plugins that Compress playback needs, for the AppImage to bundle.
# Usage: stage-linux-gstreamer.sh <empty folder>
set -euo pipefail
source="/usr/lib/$(uname -m)-linux-gnu/gstreamer-1.0"
mkdir -p "$1"
for name in alsa app audioconvert audioparsers audioresample autodetect coreelements deinterlace isomp4 jpeg libav matroska playback pulseaudio typefindfunctions videoconvert videoscale volume; do
  test -f "$source/libgst$name.so" || { echo "Missing GStreamer plugin: $name"; exit 1; }
  cp "$source/libgst$name.so" "$1/"
done
