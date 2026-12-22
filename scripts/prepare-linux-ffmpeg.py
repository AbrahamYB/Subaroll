#!/usr/bin/env python3
"""Stage pinned GPL FFmpeg and FFprobe for portable Linux builds."""
import hashlib
import platform
import shutil
import subprocess
import sys
import tarfile
import tempfile
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DEST = ROOT / 'src-tauri' / 'binaries'
TAG = 'autobuild-2026-12-06-12-40'
BUILDS = {
    'x86_64': ('linux64', 'df9611503f16025cde5faca5dd262fa7e89757756925d50ba2a5980efe5ce639'),
    'aarch64': ('linuxarm64', '826049961304beb5ab61ee51b362f8dcf72ea9e783b81efcc051fa8330a6ed70'),
}
if not sys.platform.startswith('linux') or platform.machine() not in BUILDS:
    raise SystemExit('This build requires x86_64 or aarch64 Linux.')
arch = platform.machine()
variant, expected = BUILDS[arch]
name = f'ffmpeg-N-129609-g8538c65284-{variant}-gpl.tar.xz'
url = f'https://github.com/FFmpeg-Builds/FFmpeg-Builds/releases/download/{TAG}/{name}'
DEST.mkdir(parents=True, exist_ok=True)
with tempfile.TemporaryDirectory(prefix='subaroll-ffmpeg-') as temporary:
    archive = Path(temporary) / name
    print(f'Downloading pinned FFmpeg for {arch}...', flush=True)
    with urllib.request.urlopen(url, timeout=180) as response, archive.open('wb') as output:
        shutil.copyfileobj(response, output, 1024 * 1024)
    digest = hashlib.sha256()
    with archive.open('rb') as stream:
        for chunk in iter(lambda: stream.read(1024 * 1024), b''):
            digest.update(chunk)
    if digest.hexdigest() != expected:
        raise SystemExit('FFmpeg archive SHA-256 mismatch.')
    with tarfile.open(archive, 'r:xz') as tar:
        licenses = [m for m in tar.getmembers() if m.isfile() and m.name.endswith('/LICENSE.txt')]
        if len(licenses) != 1: raise SystemExit('FFmpeg archive license is missing.')
        with tar.extractfile(licenses[0]) as source, (DEST / 'FFMPEG-LICENSE.txt').open('wb') as output:
            shutil.copyfileobj(source, output)
        for tool in ('ffmpeg', 'ffprobe'):
            matches = [m for m in tar.getmembers() if m.isfile() and m.name.endswith('/bin/' + tool)]
            if len(matches) != 1: raise SystemExit(f'Expected one {tool} in archive.')
            dest = DEST / f'{tool}-{arch}-unknown-linux-gnu'
            with tar.extractfile(matches[0]) as source, dest.open('wb') as output:
                shutil.copyfileobj(source, output)
            dest.chmod(0o755)
ffmpeg = DEST / f'ffmpeg-{arch}-unknown-linux-gnu'
ffprobe = DEST / f'ffprobe-{arch}-unknown-linux-gnu'
filters = subprocess.check_output([ffmpeg, '-hide_banner', '-filters'], text=True)
if 'subtitles' not in filters: raise SystemExit('FFmpeg is missing libass subtitles.')
subprocess.run([ffprobe, '-version'], stdout=subprocess.DEVNULL, check=True)
print('Verified bundled FFmpeg and FFprobe.')
