// Which copy of Fidel the tests start. To test the standalone program, or the joined file:
//   FIDEL_TEST_PROGRAM=standalone/out/fidel node --test test/*.test.mjs
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
export const fidel = path.resolve(root, process.env.FIDEL_TEST_PROGRAM ?? 'fidel');
