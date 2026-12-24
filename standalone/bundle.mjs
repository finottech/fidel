// Joins fidel.mjs and everything in src/ into one file, so it can go inside a single program.
// It understands only the simple import and export forms this project uses, and stops at any other.
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const id = (file) => 'M_' + path.basename(file, '.mjs').replace(/\W/g, '_');

// "swap" gives JavaScript to use in place of an imported module. The browser version uses it for what browsers do not have.
export function join(entry, swap = null) {
  const done = new Map(), active = new Set(), out = [];
  const add = (file) => {
    if (done.has(file)) return;
    if (active.has(file)) throw new Error(`modules import each other in a circle: ${file}`);
    active.add(file);
    const exported = [];
    let src = fs.readFileSync(file, 'utf8').replace(/^#!.*/, '');
    if (src.includes('\r') || /^import\s*\(|\bawait import\b/m.test(src)) throw new Error(`cannot join ${file}`);
    src = src.replace(/^import (.+?) from '([^']+)';/gm, (all, what, from) => {
      const names = what.replace(/^\{(.*)\}$/, (_, n) => `{${n.replace(/(\w+) as (\w+)/g, '$1: $2')}}`).replace(/^\* as /, '');
      if (swap && Object.hasOwn(swap, from)) return `const ${names} = ${swap[from]};`;
      if (swap && from.startsWith('node:')) throw new Error(`${path.basename(file)} needs ${from}, which browsers do not have`);
      if (from.startsWith('node:')) return `const ${names} = require('${from}');`;
      const target = path.resolve(path.dirname(file), from); add(target);
      // A name that is used but not exported would silently be undefined, so stop instead.
      const wanted = what.startsWith('{') ? what.slice(1, -1).split(',').map((n) => n.trim().split(' as ')[0]) : [...src.matchAll(new RegExp(`(?<![\\w./'])${names}\\.(\\w+)`, 'g'))].map((m) => m[1]);
      for (const n of wanted) if (!done.get(target).includes(n)) throw new Error(`${path.basename(file)} needs ${n}, but ${path.basename(target)} does not export it where this tool can see it`);
      return `const ${names} = ${id(target)};`;
    });
    src = src.replace(/^export (const|let|function|class) (\w+)/gm, (_, kind, name) => { exported.push(name); return `${kind} ${name}`; });
    // Threads start from text inside this same file instead of from a separate file.
    src = src.replace(/new Worker\(new URL\('\.\/([\w-]+\.mjs)', import\.meta\.url\), \{/g, (_, name) => `new Worker(${JSON.stringify(join(path.join(root, 'src', name)))}, { eval: true,`);
    if (/^(import|export)\b/m.test(src) || src.includes('import.meta')) throw new Error(`an import or export in ${file} was not understood`);
    active.delete(file); done.set(file, exported);
    out.push(`// ---- ${path.relative(root, file).split(path.sep).join('/')}\nconst ${id(file)} = (() => {\n${src}\nreturn { ${exported.join(', ')} };\n})();\n`);
  };
  add(entry);
  return `'use strict';\n${out.join('')}`;
}
export const bundle = () => join(path.join(root, 'fidel.mjs'));
if (process.argv[1] === import.meta.filename) {
  const to = path.join(root, 'standalone', 'fidel.cjs');
  fs.writeFileSync(to, bundle()); console.log(to);
}
