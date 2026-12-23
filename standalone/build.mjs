// Makes one program, standalone/out/fidel, with the Node.js engine inside. People who use it need nothing else.
//
//   node standalone/build.mjs <node-v…-darwin-arm64.tar.xz>
//
// Get the engine from https://nodejs.org/dist/ (the exact versions and their checksums are below). The
// Node.js from Homebrew does not work here, because it is spread over many separate library files.
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { bundle } from './bundle.mjs';

const ENGINES = { 'node-v26.13.1-darwin-arm64.tar.xz': 'af6202f5370a3a5209e85dc543758dfd9f44c8726626a236730cd603a67a8559' };
const archive = process.argv[2], name = path.basename(archive ?? '');
const stop = (m) => { console.error(m); process.exit(1); };
if (!Object.hasOwn(ENGINES, name)) stop(`Usage: node standalone/build.mjs <${Object.keys(ENGINES).join(' or ')}>`);
if (createHash('sha256').update(fs.readFileSync(archive)).digest('hex') !== ENGINES[name]) stop('REFUSED: this is not the official engine (wrong checksum)');

const out = path.join(import.meta.dirname, 'out'), work = path.join(out, 'work'), folder = name.replace(/\.tar\.xz$/, '');
fs.rmSync(work, { recursive: true, force: true }); fs.mkdirSync(work, { recursive: true });
execFileSync('tar', ['-xJf', path.resolve(archive), '-C', work, `${folder}/bin/node`, `${folder}/LICENSE`]);
const engine = path.join(work, folder, 'bin', 'node'), program = path.join(out, 'fidel');
fs.writeFileSync(path.join(work, 'fidel.cjs'), bundle());
fs.writeFileSync(path.join(work, 'sea.json'), JSON.stringify({
  main: path.join(work, 'fidel.cjs'), output: program, executable: engine, disableExperimentalSEAWarning: true, useCodeCache: false, useSnapshot: false,
  execArgv: ['--stack-size=3900'], // room for deep recursion, as in the "fidel" script
  execArgvExtension: 'none', // NODE_OPTIONS from outside cannot change how the program runs
}));
fs.rmSync(program, { force: true });
execFileSync(engine, ['--build-sea', path.join(work, 'sea.json')], { stdio: ['ignore', 'ignore', 'inherit'] });
if (process.platform === 'darwin') execFileSync('codesign', ['--force', '--sign', '-', program], { stdio: ['ignore', 'ignore', 'pipe'] });
fs.copyFileSync(path.join(work, folder, 'LICENSE'), path.join(out, 'ENGINE-LICENSE'));
for (const f of ['LICENSE', 'NOTICE']) fs.copyFileSync(path.join(import.meta.dirname, '..', f), path.join(out, f));
fs.rmSync(work, { recursive: true, force: true });
console.log(`${program}  (${Math.round(fs.statSync(program).size / 2 ** 20)} MB)`);
