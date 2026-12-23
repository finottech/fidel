// Which copy of Fidel the tests start. To test the standalone program, or the joined file:
//   FIDEL_TEST_PROGRAM=standalone/out/fidel node --test test/*.test.mjs
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const root = path.resolve(import.meta.dirname, '..');
export const fidel = path.resolve(root, process.env.FIDEL_TEST_PROGRAM ?? 'fidel');

export const windows = process.platform === 'win32';
// True if only the file's owner may read it.
export const onlyOwner = (file) => {
  if (!windows) return (fs.statSync(file).mode & 0o777) === 0o600;
  const rules = spawnSync('icacls', [file], { encoding: 'utf8' }).stdout.replaceAll(file, '').split('\n').map((l) => l.trim()).filter((l) => /:\(/.test(l));
  if (rules.length === 1 && /^OWNER RIGHTS:\(F\)$/.test(rules[0])) return true;
  console.error('rules on the file:', rules);
  return false;
};
