// Loads a program and every module it uses into memory, once. The bytes that are
// checked against the signature are exactly the bytes that run.
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { parse } from './parser.mjs';
import { FidelError, fold } from './languages.mjs';
import { FOLDER, MAIN, Project, isPackageName } from './packages.mjs';
import { specialName, windows } from './windows.mjs';

export function load(main) {
  const root = fs.realpathSync.native(path.dirname(path.resolve(main)));
  const files = new Map(), active = new Set();
  let project;
  // Which package a file belongs to; null for the program's own files.
  const owner = (id) => { const p = id.split('/'); return p.length > 1 && p[0].toLowerCase() === FOLDER ? p[1] : null; };

  const visit = (id, bytes) => {
    active.add(id);
    const pkg = owner(id), file = { bytes };
    files.set(id, file);
    try {
      if (pkg !== null) {
        project.checkFile(pkg, id.split('/').slice(2).join('/'), bytes);
        file.denied = project.get(pkg).denied;
      }
      file.ast = parse(bytes.toString());
      for (const s of file.ast) if (s.k === 'use') {
        s.target = resolve(id, pkg, s);
        if (active.has(s.target)) throw new FidelError('cycle', [s.path], s.line);
        if (!files.has(s.target)) visit(s.target, read(s));
      }
    } catch (e) { if (e instanceof FidelError) e.file ??= id; throw e; }
    active.delete(id);
  };

  const resolve = (from, pkg, s) => {
    if (isPackageName(s.path)) { // use "name": an installed package
      project ??= new Project(root);
      try {
        const { id, manifest } = project.get(s.path);
        project.checkRequires(manifest);
        if (pkg !== null && pkg !== id && !Object.keys(project.get(pkg).manifest.requires).some((n) => fold(n) === id))
          throw new FidelError('package', [`'${pkg}' does not list '${s.path}' under "requires"`, `'${pkg}' '${s.path}'ን በ "requires" ውስጥ አልዘረዘረም`]);
        return `${FOLDER}/${id}/${MAIN}`;
      } catch (e) { if (e instanceof FidelError) e.line ||= s.line; throw e; }
    }
    // Modules must be inside the main program's folder, even through links, and each package keeps to its own.
    let full;
    if (windows && specialName(s.path)) throw new FidelError('path', [s.path], s.line);
    try { full = fs.realpathSync.native(path.resolve(root, path.dirname(from), s.path)); }
    catch (e) { throw new FidelError('io', [s.path, e.code], s.line); }
    const rel = path.relative(root, full).split(path.sep).join('/');
    if (rel.startsWith('..') || path.isAbsolute(rel) || owner(rel) !== pkg) throw new FidelError('path', [s.path], s.line);
    return rel;
  };
  const read = (s) => {
    try { return fs.readFileSync(path.join(root, s.target)); } catch (e) { throw new FidelError('io', [s.path, e.code], s.line); }
  };
  const id = path.basename(main);
  visit(id, fs.readFileSync(main));
  return { id, files };
}

// What a program signature covers: the main file plus the name and SHA3-512 of every module.
export const manifest = ({ id, files }) => Buffer.from(JSON.stringify([
  id, ...[...files].map(([name, f]) => [name, createHash('sha3-512').update(f.bytes).digest('hex')]).sort((a, b) => (a[0] < b[0] ? -1 : 1)),
]));
