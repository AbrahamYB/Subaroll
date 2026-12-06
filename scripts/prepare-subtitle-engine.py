#!/usr/bin/env python3
"""Stage the pinned CPU-only Parakeet runtime for each supported desktop target."""
import hashlib
import os
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile
import urllib.request

ROOT = Path(__file__).resolve().parent.parent
DEST = ROOT / 'src-tauri' / 'binaries'
COMMIT = '01abde80dd018570f7590bf59fcb46a495e8c0c2'
MODEL_SHA = '574614b9a4d9f72ab202877a7ad6a1f4bf819dd1d27b9d42dfe8cd429fcebdd5'
MODEL_URL = 'https://huggingface.co/mudler/parakeet-cpp-gguf/resolve/68f808a5903a0bf12657bca3a2a669d573abfb58/redux-packed.gguf'

def prepare_model():
    dest = DEST / 'parakeet-redux.gguf'
    def valid(path):
        if not path.is_file() or path.stat().st_size != 213319296:
            return False
        digest = hashlib.sha256()
        with path.open('rb') as stream:
            for chunk in iter(lambda: stream.read(1024 * 1024), b''):
                digest.update(chunk)
        return digest.hexdigest() == MODEL_SHA
    if valid(dest):
        dest.chmod(0o644)
        print('Using the verified bundled subtitle model.')
        return
    cached = Path.home() / 'Library/Caches/local.subtitleburner.app/models/parakeet-redux-574614b9.gguf'
    with tempfile.NamedTemporaryFile(dir=DEST, prefix='model-', delete=False) as temp:
        partial = Path(temp.name)
    try:
        if valid(cached):
            shutil.copyfile(cached, partial)
        else:
            with urllib.request.urlopen(MODEL_URL, timeout=120) as response, partial.open('wb') as output:
                shutil.copyfileobj(response, output, 1024 * 1024)
        if not valid(partial):
            raise SystemExit('Subtitle model failed its size or SHA-256 check.')
        partial.chmod(0o644)
        os.replace(partial, dest)
    finally:
        partial.unlink(missing_ok=True)
    print('Prepared the verified subtitle model.')



def run(args, **kwargs):
    subprocess.run(args, check=True, **kwargs)


def main():
    DEST.mkdir(parents=True, exist_ok=True)
    prepare_model()
    if sys.platform == 'darwin':
        if os.uname().machine != 'arm64': raise SystemExit('Apple silicon is required.')
        out = DEST / 'subaroll-asr-aarch64-apple-darwin'
        stamp = DEST / 'subaroll-asr-macos.stamp'
        if out.is_file() and stamp.is_file():
            info = stamp.read_text().strip().split()
            if len(info) == 2 and info[0] == COMMIT and hashlib.sha256(out.read_bytes()).hexdigest() == info[1] and (DEST/'PARAKEET-LICENSE.txt').is_file():
                print('Using the previously built subtitle engine.')
                return
        cmake = shutil.which('cmake')
        if not cmake and Path('/tmp/subaroll-cmake/cmake/data/bin/cmake').is_file(): cmake = '/tmp/subaroll-cmake/cmake/data/bin/cmake'
        if not cmake: raise SystemExit('Install CMake to build the subtitle engine.')
        with tempfile.TemporaryDirectory(prefix='subaroll-engine-build-') as tmp:
            source, build = Path(tmp) / 'source', Path(tmp) / 'build'
            run(['git','clone','--no-checkout','https://github.com/mudler/parakeet.cpp.git',str(source)])
            run(['git','-C',str(source),'checkout','--detach',COMMIT])
            run(['git','-C',str(source),'submodule','update','--init','--depth','1','third_party/ggml'])
            env = dict(os.environ, MACOSX_DEPLOYMENT_TARGET='11.0')
            run([cmake,'-S',str(source),'-B',str(build),'-DCMAKE_BUILD_TYPE=Release','-DCMAKE_OSX_DEPLOYMENT_TARGET=11.0','-DBUILD_SHARED_LIBS=OFF','-DPARAKEET_WITH_CED=OFF','-DPARAKEET_WITH_VOICEDETECT=OFF','-DPARAKEET_BUILD_SERVER=OFF','-DPARAKEET_GGML_METAL=OFF','-DGGML_METAL=OFF','-DGGML_BLAS=OFF'],env=env)
            run([cmake,'--build',str(build),'--target','parakeet-cli','-j','4'],env=env)
            shutil.copy2(build/'examples'/'cli'/'parakeet-cli',out)
            shutil.copy2(source/'LICENSE',DEST/'PARAKEET-LICENSE.txt')
            stamp.write_text(COMMIT + ' ' + hashlib.sha256(out.read_bytes()).hexdigest() + '\n')
    elif sys.platform.startswith('linux'):
        import platform
        arch = {'x86_64': 'x86_64', 'aarch64': 'aarch64'}.get(platform.machine())
        if not arch: raise SystemExit('Linux builds support x86_64 and aarch64.')
        cmake = shutil.which('cmake')
        if not cmake: raise SystemExit('Install CMake and a C++ compiler.')
        out = DEST / f'subaroll-asr-{arch}-unknown-linux-gnu'
        with tempfile.TemporaryDirectory(prefix='subaroll-engine-build-') as tmp:
            source, build = Path(tmp) / 'source', Path(tmp) / 'build'
            run(['git','clone','--no-checkout','https://github.com/mudler/parakeet.cpp.git',str(source)])
            run(['git','-C',str(source),'checkout','--detach',COMMIT])
            run(['git','-C',str(source),'submodule','update','--init','--depth','1','third_party/ggml'])
            run([cmake,'-S',str(source),'-B',str(build),'-DCMAKE_BUILD_TYPE=Release','-DBUILD_SHARED_LIBS=OFF','-DPARAKEET_WITH_CED=OFF','-DPARAKEET_WITH_VOICEDETECT=OFF','-DPARAKEET_BUILD_SERVER=OFF','-DGGML_NATIVE=OFF','-DGGML_OPENMP=OFF','-DGGML_BLAS=OFF'])
            run([cmake,'--build',str(build),'--target','parakeet-cli','-j','4'])
            shutil.copy2(build/'examples'/'cli'/'parakeet-cli',out)
            shutil.copy2(source/'LICENSE',DEST/'PARAKEET-LICENSE.txt')
    elif sys.platform == 'win32':
        cmake = shutil.which('cmake')
        if not cmake: raise SystemExit('Install CMake and Visual Studio C++ tools to build the subtitle engine.')
        with tempfile.TemporaryDirectory(prefix='subaroll-engine-build-') as tmp:
            source, build = Path(tmp) / 'source', Path(tmp) / 'build'
            run(['git','clone','--no-checkout','https://github.com/mudler/parakeet.cpp.git',str(source)])
            run(['git','-C',str(source),'checkout','--detach',COMMIT])
            run(['git','-C',str(source),'submodule','update','--init','--depth','1','third_party/ggml'])
            run([cmake,'-S',str(source),'-B',str(build),'-A','x64','-DBUILD_SHARED_LIBS=OFF','-DCMAKE_MSVC_RUNTIME_LIBRARY=MultiThreaded','-DPARAKEET_WITH_CED=OFF','-DPARAKEET_WITH_VOICEDETECT=OFF','-DPARAKEET_BUILD_SERVER=OFF','-DGGML_OPENMP=OFF'])
            run([cmake,'--build',str(build),'--config','Release','--target','parakeet-cli','-j','4'])
            shutil.copy2(build/'examples'/'cli'/'Release'/'parakeet-cli.exe',DEST/'subaroll-asr-x86_64-pc-windows-msvc.exe')
            shutil.copy2(source/'LICENSE',DEST/'PARAKEET-LICENSE.txt')
    else: raise SystemExit('Unsupported build platform')
    print('Prepared the Parakeet subtitle engine.')

if __name__ == '__main__': main()
