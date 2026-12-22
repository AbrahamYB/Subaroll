const fs = require('node:fs');

// Every platform the app is released for must be able to find its update.
const expected = ['windows-x86_64', 'darwin-aarch64', 'linux-x86_64', 'linux-aarch64'];
const { version, platforms } = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
const built = JSON.parse(fs.readFileSync('src-tauri/tauri.conf.json', 'utf8')).version;
if (version !== built) throw new Error(`The update file says ${version}, but this build is ${built}.`);
const missing = expected.filter(name => !platforms[name]?.url || !platforms[name]?.signature);
if (missing.length) throw new Error(`No update for: ${missing.join(', ')}. Run the failed or missing build again.`);
console.log(`Update ${version} is available for ${expected.join(', ')}.`);
