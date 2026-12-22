#!/usr/bin/env bash
# Runs an older AppImage, presses its update button, and checks that it replaces itself and restarts.
# Usage: test-linux-update.sh <new AppImage>
# Uses a throwaway signing key and a local update server; the release key is not needed.
set -euo pipefail
cd "$(dirname "$0")/.."
new=$(realpath "$1")
work=$(mktemp -d)
app="$work/Applications/Subaroll.AppImage"
version=$(node -p "require('./src-tauri/tauri.conf.json').version")
mkdir -p "$work/feed" "$work/Applications"
port=8765

npx tauri signer generate --ci -p '' -w "$work/key" > /dev/null
export TAURI_SIGNING_PRIVATE_KEY_PASSWORD=''
npx tauri signer sign -f "$work/key" -p '' "$new" > /dev/null
mv "$new.sig" "$work/feed/new.sig"
cp "$new" "$work/feed/new.AppImage"
new="$work/feed/new.AppImage"                       # building the old version empties the bundle folder
node - "$work" "$version" "$port" <<'JS'
const fs = require('node:fs');
const [work, version, port] = process.argv.slice(2);
const arch = { x64: 'x86_64', arm64: 'aarch64' }[process.arch];
const signature = fs.readFileSync(`${work}/feed/new.sig`, 'utf8').trim();
fs.writeFileSync(`${work}/feed/latest.json`, JSON.stringify({ version, notes: '', platforms: { [`linux-${arch}`]: { signature, url: `http://127.0.0.1:${port}/new.AppImage` } } }));
fs.writeFileSync(`${work}/old.json`, JSON.stringify({
  version: '1.0.0',
  bundle: { createUpdaterArtifacts: false },
  plugins: { updater: { pubkey: fs.readFileSync(`${work}/key.pub`, 'utf8').trim(), endpoints: [`http://127.0.0.1:${port}/latest.json`], dangerousInsecureTransportProtocol: true } },
}));
JS
node scripts/run-tauri.js build --bundles appimage --config src-tauri/tauri.release.linux.json --config "$work/old.json"
mv src-tauri/target/release/bundle/appimage/Subaroll_1.0.0_*.AppImage "$app"
chmod 755 "$app"
if cmp -s "$app" "$new"; then echo "The old and new AppImages are the same."; exit 1; fi

python3 -m http.server "$port" --bind 127.0.0.1 --directory "$work/feed" > "$work/server.log" 2>&1 &
server=$!
trap 'kill $server 2>/dev/null || true' EXIT

export app new work
export XDG_CACHE_HOME="$work/cache" WEBKIT_DISABLE_COMPOSITING_MODE=1
cat > "$work/test.sh" <<'TEST'
set -uo pipefail
# Prints the process running the given AppImage, wherever it is mounted.
running() {
  local entry
  for entry in /proc/[0-9]*; do
    [[ $(readlink "$entry/exe" 2>/dev/null) == */usr/bin/Subaroll ]] || continue
    tr '\0' '\n' < "$entry/environ" 2>/dev/null | grep -qx "APPIMAGE=$app" && echo "${entry#/proc/}"
  done
}
stop() { kill $(running) 2>/dev/null; }
fail() { echo "$1"; import -window root "${SCREENSHOT:-$work/screen.png}" 2>/dev/null; cat "$work/app.log" "$work/server.log"; stop; exit 1; }
"$app" > "$work/app.log" 2>&1 &
first=$!
window=
for _ in $(seq 40); do
  window=$(xdotool search --onlyvisible --name '^Subaroll$' 2>/dev/null | tail -1)
  [ -n "$window" ] && break
  sleep .5
done
[ -n "$window" ] || fail 'The old version did not open.'
for _ in $(seq 40); do grep -q 'latest.json' "$work/server.log" && break; sleep .5; done
grep -q 'latest.json' "$work/server.log" || fail 'The app did not look for an update.'
# The update button is at the top right. It ignores clicks while the app is still checking.
for _ in $(seq 60); do
  cmp -s "$app" "$new" && break
  eval "$(xdotool getwindowgeometry --shell "$window")"   # the app centres itself after opening
  if ! grep -q 'new.AppImage' "$work/server.log"; then
    xdotool mousemove $((X + WIDTH - 70)) $((Y + 27)) click 1
  fi
  sleep 1
done
cmp -s "$app" "$new" || fail 'The AppImage was not replaced.'
[ -x "$app" ] || fail 'The new AppImage is not executable.'
for _ in $(seq 40); do kill -0 "$first" 2>/dev/null || break; sleep .5; done
kill -0 "$first" 2>/dev/null && fail 'The old version is still running.'
sleep 8
[ -n "$(running)" ] || fail 'The new version did not start from the updated file.'
stop
echo 'The AppImage updated itself and restarted.'
TEST
xvfb-run -a -s '-screen 0 1920x1440x24' dbus-run-session -- bash "$work/test.sh"
