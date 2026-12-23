// Runs every example in the Amharic beginner's guide and compares the result with what the guide shows.
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fidel } from './program.mjs';

const guide = fs.readFileSync(path.resolve(import.meta.dirname, '../docs/guide.am.md'), 'utf8');
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'fidel-guide-')); after(() => fs.rmSync(dir, { recursive: true }));

// The screen as a person sees it, except for what they typed: messages and questions in one file, in order.
function screen(args, input) {
  const file = path.join(dir, 'screen'), fd = fs.openSync(file, 'w');
  try { spawnSync(fidel, args, { cwd: dir, input, stdio: ['pipe', fd, fd], timeout: 30000 }); } finally { fs.closeSync(fd); }
  return fs.readFileSync(file, 'utf8');
}
const today = (s) => s.replace(/\d{4}\/\d+\/\d+/g, 'DATE');

const examples = [...guide.matchAll(/(?:<!-- (project; )?input: (.*) -->\n)?```fidel\n([\s\S]*?)```\n([\s\S]*?)```text\n([\s\S]*?)```/g)];
test('every example in the guide is checked', () => {
  assert.equal(examples.length, guide.split('```fidel').length - 1);
  assert.ok(examples.every((e) => !e[4].includes('```fidel')));
});
for (const [i, [, project, typed, code, , shown]] of examples.entries()) test(`guide example ${i + 1}: ${code.split('\n')[0]}`, () => {
  fs.writeFileSync(path.join(dir, 'e.fidel'), code);
  const lines = typed?.split(' | ') ?? [], hidden = code.includes('ምስጢር_ጠይቅ');
  let want = shown, from = 0;
  if (!hidden) for (const t of lines) { const at = want.indexOf(`${t}\n`, from); assert.ok(at >= 0, `the guide does not show "${t}" being typed`); want = want.slice(0, at) + want.slice(at + t.length + 1); from = at; }
  const got = screen([...(project ? ['--allow-files', '.'] : []), 'e.fidel'], lines.map((l) => l + '\n').join(''));
  assert.equal(today(hidden ? got.replace(/: (?=\S)/g, ': \n').replace('ቃሉ: \n', 'ቃሉ: ') : got), today(want));
  if (project) assert.match(screen(['--allow-files', '.', 'e.fidel'], '2\n'), /ታክሲ 150 ብር[^]*ጠቅላላ: 370 ብር/); // remembered the next day
});
test('links inside the guide work', () => {
  const heads = [...guide.matchAll(/^## (.+)$/gm)].map(([, h]) => '#' + h.toLowerCase().replace(/[^\p{L}\p{M}\p{N}_ -]/gu, '').replaceAll(' ', '-'));
  for (const [, to] of guide.matchAll(/\]\((#[^)]+)\)/g)) assert.ok(heads.includes(to), to);
  for (const [, to] of guide.matchAll(/\]\((\.\.\/[^)#]+)/g)) assert.ok(fs.existsSync(path.resolve(import.meta.dirname, '../docs', to)), to);
});
