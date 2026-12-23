// Packages: signed bundles of Fidel code that other programs can use.
//
//  - The author signs a manifest that lists every file with its SHA3-512, so nothing can be changed.
//  - The first install pins the author's key. Later versions must be signed by that same key and be newer.
//  - Package code cannot use files, the network or the keyboard unless the manifest says so and you agree.
//  - Installed files are checked against the signed manifest every time a program runs.
import fs from 'node:fs';
import path from 'node:path';
import { randomBytes } from 'node:crypto';
import * as pqc from './pqc.mjs';
import { parse } from './parser.mjs';
import { generate } from './compiler.mjs';
import { FidelError, fold } from './languages.mjs';

export const FOLDER = 'packages';
export const MAIN = 'main.fidel';
const LOCK = 'fidel.lock', INFO = 'fidel.json';
const MAX_SIZE = 8 * 1024 * 1024, MAX_FILES = 500;
// What each permission in "needs" unlocks. Everything not listed here is harmless by itself.
export const NEEDS = {
  files: { words: ['read_file', 'write_file'], en: 'read and write files in the folder you allow', am: 'በፈቀዱት ማህደር ፋይሎችን ማንበብና መጻፍ' },
  network: { words: ['fetch', 'serve'], en: 'use the network addresses you allow', am: 'የፈቀዷቸውን የኔትወርክ አድራሻዎች መጠቀም' },
  input: { words: ['ask', 'ask_secret', 'arguments'], en: 'ask you questions and read passwords you type', am: 'ጥያቄ መጠየቅና የሚጽፉትን የይለፍ ቃል ማንበብ' },
};
export const deniedWords = (needs) => new Set(Object.entries(NEEDS).filter(([n]) => !needs.includes(n)).flatMap(([, v]) => v.words));

const fail = (en, am) => { throw new FidelError('package', [en, am]); };
const broken = (what) => fail(`this package is damaged or not a real Fidel package (${what})`, `ጥቅሉ ተበላሽቷል ወይም ትክክለኛ የፊደል ጥቅል አይደለም (${what})`);

// Names use one alphabet only, so a look-alike name cannot be made by mixing letters.
const UNASSIGNED = /\p{Cn}/u; // code points with no letter, which show as empty boxes
const AM = '\u1200-\u135a';
const NAME = new RegExp(`^(?:[a-z][a-z0-9-]{0,49}|[${AM}][${AM}_]{0,49})$`);
export const isPackageName = (s) => NAME.test(s) && !UNASSIGNED.test(s);
const FILE = new RegExp(`^(?:[A-Za-z0-9_${AM}-]{1,60}/){0,5}[A-Za-z0-9_${AM}-]{1,60}\\.(?:fidel|md)$`);
const CONTROL = /[\p{C}\u2028\u2029\u034f\u115f\u1160\u3164\uffa0]/u;

const version = (v) => { const m = /^(\d{1,6})\.(\d{1,6})\.(\d{1,6})$/.exec(v); return m && [Number(m[1]), Number(m[2]), Number(m[3])]; };
const compare = (a, b) => { const x = version(a), y = version(b); return x[0] - y[0] || x[1] - y[1] || x[2] - y[2]; };
export const fingerprint = (publicKey) => pqc.hash(publicKey).slice(0, 64).match(/.{4}/g).join('-');

const plainObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
// Checks the facts an author writes (fidel.json) or that arrive in a manifest. Unknown fields are refused.
function checkInfo(m, extra = []) {
  if (!plainObject(m)) broken('manifest');
  for (const k of Object.keys(m)) if (!['name', 'version', 'description', 'needs', 'requires', ...extra].includes(k)) broken(`unknown field ${JSON.stringify(k.slice(0, 40))}`);
  if (typeof m.name !== 'string' || !isPackageName(m.name)) broken('name');
  if (typeof m.version !== 'string' || !version(m.version)) broken('version, such as 1.0.0');
  if (typeof m.description !== 'string' || m.description.length > 200 || CONTROL.test(m.description)) broken('description');
  if (!Array.isArray(m.needs) || m.needs.some((n) => !Object.hasOwn(NEEDS, n)) || new Set(m.needs).size !== m.needs.length) broken('needs');
  if (!plainObject(m.requires)) broken('requires');
  for (const [n, r] of Object.entries(m.requires))
    if (!isPackageName(n) || !plainObject(r) || typeof r.version !== 'string' || !version(r.version) || typeof r.key !== 'string' || !/^([0-9a-f]{4}-){15}[0-9a-f]{4}$/.test(r.key)) broken('requires');
  return m;
}
function checkManifest(text) {
  let m;
  try { m = JSON.parse(text); } catch { broken('manifest'); }
  checkInfo(m, ['files']);
  if (!plainObject(m.files)) broken('files');
  const names = Object.keys(m.files);
  if (!Object.hasOwn(m.files, MAIN) || names.length > MAX_FILES) broken('files');
  if (new Set(names.map((n) => n.toLowerCase())).size !== names.length) broken('file names');
  for (const [n, h] of Object.entries(m.files)) if (!FILE.test(n) || UNASSIGNED.test(n) || !/^[0-9a-f]{128}$/.test(h)) broken('files');
  return m;
}
function checkCode(manifest, contents) {
  const denied = deniedWords(manifest.needs);
  for (const [n, bytes] of contents) if (n.endsWith('.fidel')) {
    try { generate(parse(bytes.toString()), { denied }); }
    catch (e) { if (e instanceof FidelError) e.file ??= n; throw e; }
  }
}

// ---- Making a package ----

export function create(folder, name) {
  if (!isPackageName(name)) fail('use only small English letters, digits and -, or only Amharic letters, in a package name', 'ለጥቅል ስም የአማርኛ ፊደላት ብቻ ወይም ትንንሽ የእንግሊዝኛ ፊደላት፣ ቁጥሮችና - ብቻ ይጠቀሙ');
  if (fs.existsSync(folder)) fail(`${folder} already exists`, `${folder} አስቀድሞ አለ`);
  fs.mkdirSync(folder, { recursive: true });
  fs.writeFileSync(path.join(folder, INFO), JSON.stringify({ name, version: '1.0.0', description: '', needs: [], requires: {} }, null, 2) + '\n');
  const am = !/^[a-z]/.test(name);
  fs.writeFileSync(path.join(folder, MAIN), am ? 'ተግባር ሰላምታ(ስም) {\n    መልስ "ሰላም " + ስም\n}\n' : 'fn greet(name) {\n    return "Hello " + name\n}\n');
}

export function pack(folder, keys) {
  let info;
  try { info = JSON.parse(fs.readFileSync(path.join(folder, INFO), 'utf8')); }
  catch (e) { fail(`cannot read ${path.join(folder, INFO)} (${e.code ?? 'not valid JSON'})`, `${path.join(folder, INFO)} ማንበብ አልተቻለም (${e.code ?? 'JSON'})`); }
  checkInfo(info);
  const contents = new Map(), skipped = [];
  const visit = (dir) => {
    for (const e of fs.readdirSync(path.join(folder, dir), { withFileTypes: true }).sort((a, b) => (a.name < b.name ? -1 : 1))) {
      const rel = dir ? `${dir}/${e.name}` : e.name;
      if (rel === INFO) continue;
      if (e.isDirectory() && !e.name.startsWith('.') && rel !== FOLDER) visit(rel);
      else if (e.isFile() && FILE.test(rel) && !UNASSIGNED.test(rel)) contents.set(rel, fs.readFileSync(path.join(folder, rel)));
      else skipped.push(rel);
    }
  };
  visit('');
  if (!contents.has(MAIN)) fail(`the package needs a file called ${MAIN}`, `ጥቅሉ ${MAIN} የሚባል ፋይል ያስፈልገዋል`);
  for (const [n, b] of contents) if (!Buffer.from(b.toString()).equals(b)) fail(`${n} is not UTF-8 text`, `${n} የ UTF-8 ጽሑፍ አይደለም`);
  const manifest = JSON.stringify({ ...info, files: Object.fromEntries([...contents].map(([n, b]) => [n, pqc.hash(b)])) });
  checkCode(checkManifest(manifest), contents);
  const text = JSON.stringify({
    format: 'fidel-package-1', manifest, publicKey: keys.publicText, signature: pqc.sign(Buffer.from(manifest), keys, 'package'),
    files: Object.fromEntries([...contents].map(([n, b]) => [n, b.toString()])),
  }) + '\n';
  if (Buffer.byteLength(text) > MAX_SIZE) fail('the package is larger than 8 MB', 'ጥቅሉ ከ 8 ሜባ ይበልጣል');
  return { info, text, files: [...contents.keys()], skipped };
}

// Opens a package file and believes nothing in it until the signature and every file are checked.
export function open(text) {
  if (Buffer.byteLength(text) > MAX_SIZE) broken('size');
  let p;
  try { p = JSON.parse(text); } catch { broken('format'); }
  if (!plainObject(p) || p.format !== 'fidel-package-1' || !plainObject(p.files) || [p.manifest, p.publicKey, p.signature].some((x) => typeof x !== 'string')) broken('format');
  verifyManifest(p);
  const manifest = checkManifest(p.manifest);
  const names = Object.keys(p.files);
  if (names.length !== Object.keys(manifest.files).length) broken('files');
  const contents = new Map(names.map((n) => {
    const bytes = Buffer.from(typeof p.files[n] === 'string' ? p.files[n] : broken('files'));
    if (!Object.hasOwn(manifest.files, n) || manifest.files[n] !== pqc.hash(bytes)) broken(n.slice(0, 80).replace(/[^\w./-]/g, '?'));
    return [n, bytes];
  }));
  checkCode(manifest, contents);
  return { manifest, contents, entry: { manifest: p.manifest, signature: p.signature, publicKey: p.publicKey } };
}
function verifyManifest(p) {
  let ok = false;
  try { ok = pqc.verify(Buffer.from(p.manifest), p.signature, p.publicKey, 'package'); } catch { /* an unreadable key is a bad signature */ }
  if (!ok) fail('REFUSED: the signature on this package is not valid', 'ተከልክሏል፦ የጥቅሉ ፊርማ ትክክል አይደለም');
}

// ---- A project and its installed packages ----

export class Project {
  constructor(root) {
    this.root = root;
    this.installed = new Map(); // folded name -> { manifest, signature, publicKey }
    this.verified = new Map();
    let lock;
    try { lock = JSON.parse(fs.readFileSync(path.join(root, LOCK), 'utf8')); }
    catch (e) { if (e.code === 'ENOENT') return; fail(`cannot read ${LOCK}`, `${LOCK} ማንበብ አልተቻለም`); }
    if (!plainObject(lock) || !plainObject(lock.packages)) fail(`cannot read ${LOCK}`, `${LOCK} ማንበብ አልተቻለም`);
    for (const [n, e] of Object.entries(lock.packages)) {
      if (!isPackageName(n) || !plainObject(e) || [e.manifest, e.signature, e.publicKey].some((x) => typeof x !== 'string')) fail(`cannot read ${LOCK}`, `${LOCK} ማንበብ አልተቻለም`);
      this.installed.set(fold(n), e);
    }
  }
  save() {
    const file = path.join(this.root, LOCK), temp = `${file}.${randomBytes(6).toString('hex')}`;
    const packages = Object.fromEntries([...this.installed].sort((a, b) => (a[0] < b[0] ? -1 : 1)));
    fs.writeFileSync(temp, JSON.stringify({ note: 'Written by fidel. Do not edit.', packages }, null, 2) + '\n', { flag: 'wx' });
    fs.renameSync(temp, file);
  }
  dir(id) { return path.join(this.root, FOLDER, id); }

  // The signed facts about an installed package. The signature is checked once per run.
  get(name) {
    const id = fold(name);
    if (!this.verified.has(id)) {
      const e = this.installed.get(id);
      if (!e) fail(`package '${name}' is not installed`, `ጥቅል '${name}' አልተጫነም`);
      verifyManifest(e);
      const manifest = checkManifest(e.manifest);
      if (fold(manifest.name) !== id) broken('name');
      this.verified.set(id, { id, manifest, key: fingerprint(e.publicKey), denied: deniedWords(manifest.needs) });
    }
    return this.verified.get(id);
  }
  // Checks the bytes of one installed file just before it is used.
  checkFile(name, file, bytes) {
    const { manifest } = this.get(name);
    if (!Object.hasOwn(manifest.files, file) || manifest.files[file] !== pqc.hash(bytes))
      fail(`REFUSED: ${FOLDER}/${fold(name)}/${file} was changed after it was installed`, `ተከልክሏል፦ ${FOLDER}/${fold(name)}/${file} ከተጫነ በኋላ ተቀይሯል`);
  }
  checkRequires(manifest) {
    for (const [n, r] of Object.entries(manifest.requires)) {
      if (!this.installed.has(fold(n))) fail(`'${manifest.name}' needs the package '${n}' ${r.version} or newer. Add that first. Its author's key: ${r.key}`, `'${manifest.name}' ጥቅል '${n}' ${r.version} ወይም አዲስ ይፈልጋል። መጀመሪያ እሱን ይጨምሩ። የደራሲው ቁልፍ፦ ${r.key}`);
      const have = this.get(n);
      if (have.key !== r.key) fail(`'${manifest.name}' needs '${n}' from a different author than the one installed`, `'${manifest.name}' የሚፈልገው '${n}' ከተጫነው የተለየ ደራሲ ነው`);
      if (compare(have.manifest.version, r.version) < 0) fail(`'${manifest.name}' needs '${n}' ${r.version} or newer, but ${have.manifest.version} is installed`, `'${manifest.name}' '${n}' ${r.version} ወይም አዲስ ይፈልጋል፤ የተጫነው ${have.manifest.version} ነው`);
    }
  }
  // True if the installed folder holds exactly the signed files, so replacing it loses nothing of yours.
  intact(id) {
    const dir = this.dir(id), { manifest } = this.get(id), left = new Set(Object.keys(manifest.files));
    const visit = (rel) => fs.readdirSync(path.join(dir, rel), { withFileTypes: true }).every((e) => {
      const f = rel ? `${rel}/${e.name}` : e.name;
      if (e.isDirectory()) return visit(f);
      return e.isFile() && left.delete(f) && manifest.files[f] === pqc.hash(fs.readFileSync(path.join(dir, f)));
    });
    return !fs.existsSync(dir) || visit('');
  }
  protect(id) {
    if (!this.intact(id)) fail(`files in ${FOLDER}/${id} were changed by hand. Move your changes somewhere else first, then delete that folder`, `በ ${FOLDER}/${id} ውስጥ ያሉ ፋይሎች በእጅ ተቀይረዋል። መጀመሪያ ለውጦችዎን ወደ ሌላ ቦታ ያዛውሩ፣ ከዚያ ማህደሩን ይሰርዙ`);
  }

  // agree(question) is asked about a new author or new permissions. "expected" is a public key you already trust.
  add(text, { agree, expected = null }) {
    const { manifest, contents, entry } = open(text), id = fold(manifest.name), key = fingerprint(entry.publicKey);
    const old = this.installed.has(id) ? this.get(id) : null;
    if (expected !== null && entry.publicKey !== expected) fail('REFUSED: this package was signed by a different key than the one you gave', 'ተከልክሏል፦ ጥቅሉ የተፈረመው ከሰጡት ቁልፍ በተለየ ቁልፍ ነው');
    if (old) {
      if (old.key !== key) fail(`REFUSED: '${manifest.name}' is already installed from a different author`, `ተከልክሏል፦ '${manifest.name}' ከሌላ ደራሲ አስቀድሞ ተጭኗል`);
      const c = compare(manifest.version, old.manifest.version);
      if (c < 0) fail(`REFUSED: version ${manifest.version} is older than the installed ${old.manifest.version}`, `ተከልክሏል፦ ስሪት ${manifest.version} ከተጫነው ${old.manifest.version} ያረጀ ነው`);
      if (c === 0 && entry.manifest !== this.installed.get(id).manifest) fail(`REFUSED: this is a different package with the same version, ${manifest.version}`, `ተከልክሏል፦ ይህ ተመሳሳይ ስሪት ${manifest.version} ያለው የተለየ ጥቅል ነው`);
      if (c === 0 && fs.existsSync(this.dir(id)) && this.intact(id)) return { manifest, key, status: 'same' };
    }
    this.checkRequires(manifest);
    for (const other of this.installed.keys()) { // an update must not break the packages that use it
      const r = Object.entries(this.get(other).manifest.requires).find(([n]) => fold(n) === id)?.[1];
      if (r && r.key !== key) fail(`'${other}' needs this package from a different author`, `'${other}' ይህን ጥቅል ከሌላ ደራሲ ይፈልጋል`);
    }
    const known = expected !== null || old || [...this.installed.values()].some((e) => e.publicKey === entry.publicKey);
    const newNeeds = manifest.needs.filter((n) => !old?.manifest.needs.includes(n));
    if ((!known || newNeeds.length) && !agree({ manifest, key, known: Boolean(known), newNeeds })) return { manifest, key, status: 'declined' };

    if (old) this.protect(id);
    else if (fs.existsSync(this.dir(id))) fail(`${FOLDER}/${id} already exists but was not installed by fidel`, `${FOLDER}/${id} አስቀድሞ አለ፣ ግን በፊደል አልተጫነም`);
    const base = path.join(this.root, FOLDER), tag = randomBytes(6).toString('hex'), fresh = path.join(base, `.new-${tag}`), gone = path.join(base, `.old-${tag}`);
    fs.mkdirSync(base, { recursive: true });
    if (fs.lstatSync(base).isSymbolicLink()) fail(`${FOLDER} must be a real folder, not a link`, `${FOLDER} እውነተኛ ማህደር መሆን አለበት`);
    try {
      for (const [n, bytes] of contents) { fs.mkdirSync(path.dirname(path.join(fresh, n)), { recursive: true }); fs.writeFileSync(path.join(fresh, n), bytes, { flag: 'wx' }); }
      if (fs.existsSync(this.dir(id))) fs.renameSync(this.dir(id), gone);
      fs.renameSync(fresh, this.dir(id));
      this.installed.set(id, entry); this.verified.delete(id);
      this.save();
    } finally { fs.rmSync(fresh, { recursive: true, force: true }); }
    fs.rmSync(gone, { recursive: true, force: true });
    return { manifest, key, status: old ? 'updated' : 'added', from: old?.manifest.version };
  }

  remove(name) {
    const { id } = this.get(name);
    for (const other of this.installed.keys()) if (other !== id && Object.keys(this.get(other).manifest.requires).some((n) => fold(n) === id)) fail(`'${other}' still needs '${name}'`, `'${other}' ገና '${name}' ይፈልጋል`);
    this.protect(id);
    fs.rmSync(this.dir(id), { recursive: true, force: true });
    this.installed.delete(id); this.verified.delete(id);
    this.save();
  }
}
