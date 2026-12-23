// Makes one program, standalone/out/<system>/fidel, with the Node.js engine inside. People who use it need nothing else.
//
//   node standalone/build.mjs <node-v…-darwin-arm64.tar.xz or node-v…-win-x64.zip>
//
// The Windows program can be made on a Mac too. This Node.js must then be the same version as the engine.
//
// Get the engine from https://nodejs.org/dist/ (the exact versions and their checksums are below). The
// Node.js from Homebrew does not work here, because it is spread over many separate library files.
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { execFileSync, spawnSync } from 'node:child_process';
import { bundle } from './bundle.mjs';

const ENGINES = {
  'node-v26.13.1-darwin-arm64.tar.xz': { sha256: 'af6202f5370a3a5209e85dc543758dfd9f44c8726626a236730cd603a67a8559', system: 'mac-apple-chip', node: 'bin/node', program: 'fidel' },
  'node-v26.13.1-win-x64.zip': { sha256: 'e2edda75bfb089654705cf65a13b58933bfd5f57148e8ebda916f58a2474f1f7', system: 'windows', node: 'node.exe', program: 'fidel.exe' },
};
const archive = process.argv[2], name = path.basename(archive ?? '');
const stop = (m) => { console.error(m); process.exit(1); };
if (!Object.hasOwn(ENGINES, name)) stop(`Usage: node standalone/build.mjs <${Object.keys(ENGINES).join(' or ')}>`);
if (createHash('sha256').update(fs.readFileSync(archive)).digest('hex') !== ENGINES[name].sha256) stop('REFUSED: this is not the official engine (wrong checksum)');

const { system, node, program: programName } = ENGINES[name], out = path.join(import.meta.dirname, 'out', `fidel-${system}`), work = path.join(out, 'work'), folder = name.replace(/\.(tar\.xz|zip)$/, '');
fs.rmSync(work, { recursive: true, force: true }); fs.mkdirSync(work, { recursive: true });
// Both systems come with a "tar" that also opens zip files.
const tar = process.platform === 'win32' ? path.join(process.env.SystemRoot, 'System32', 'tar.exe') : '/usr/bin/tar';
execFileSync(tar, ['-xf', path.resolve(archive), '-C', work, `${folder}/${node}`, `${folder}/LICENSE`]);
const engine = path.join(work, folder, node), program = path.join(out, programName);
// The engine builds its own program where it can run; for another system, this Node.js does it.
const runs = system === 'windows' ? process.platform === 'win32' : process.platform === 'darwin' && process.arch === 'arm64', builder = runs ? engine : process.execPath;
if (!runs && !folder.startsWith(`node-${process.version}-`)) stop(`Run this with the same Node.js version as ${folder}`);
if (!runs && !canBuild()) stop('This Node.js cannot build programs (Homebrew turns that off). Use the one from nodejs.org');
if (system === 'windows') unsign(engine);

function canBuild() { return !/disabled/.test(spawnSync(process.execPath, ['--build-sea', path.join(work, 'none.json')], { encoding: 'utf8' }).stderr); }

// Adding Fidel breaks the signature that says "made by Node.js", and it would no longer be true. So take it off.
function unsign(file) {
  const b = fs.readFileSync(file), pe = b.readUInt32LE(0x3c), optional = pe + 24, entry = optional + 112 + 4 * 8; // the "certificates" entry
  if (b.toString('latin1', pe, pe + 4) !== 'PE\0\0' || b.readUInt16LE(optional) !== 0x20b) stop('This is not a 64-bit Windows program');
  const at = b.readUInt32LE(entry), size = b.readUInt32LE(entry + 4);
  if (!size) return;
  if (at + size !== b.length) stop('The signature is not where it was expected');
  b.fill(0, entry, entry + 8); b.writeUInt32LE(0, optional + 64); // and the checksum, which Windows ignores for programs
  fs.writeFileSync(file, b.subarray(0, at));
}
fs.writeFileSync(path.join(work, 'fidel.cjs'), bundle());
fs.writeFileSync(path.join(work, 'sea.json'), JSON.stringify({
  main: 'fidel.cjs', // a short name, because it is stored in the program: a full path would show the builder's own folders
  output: program, executable: engine, disableExperimentalSEAWarning: true, useCodeCache: false, useSnapshot: false,
  execArgv: ['--stack-size=3900'], // room for deep recursion, as in the "fidel" script
  execArgvExtension: 'none', // NODE_OPTIONS from outside cannot change how the program runs
}));
fs.rmSync(program, { force: true });
execFileSync(builder, ['--build-sea', 'sea.json'], { cwd: work, stdio: ['ignore', 'ignore', 'inherit'] });
if (system !== 'windows') execFileSync('codesign', ['--force', '--sign', '-', program], { stdio: ['ignore', 'ignore', 'pipe'] });
if (fs.readFileSync(program).includes(import.meta.dirname)) { fs.rmSync(program); stop('The program contains the path of this folder'); }
fs.copyFileSync(path.join(work, folder, 'LICENSE'), path.join(out, 'ENGINE-LICENSE'));
for (const f of ['LICENSE', 'NOTICE']) fs.copyFileSync(path.join(import.meta.dirname, '..', f), path.join(out, f));
fs.rmSync(work, { recursive: true, force: true });
console.log(`${program}  (${Math.round(fs.statSync(program).size / 2 ** 20)} MB)`);
