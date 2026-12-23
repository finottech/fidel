// Makes the coloring rules (a TextMate grammar) from the language's own word list.
import { KEYWORDS, BUILTINS, fold } from '../src/languages.mjs';

const LETTER = 'A-Za-z_\u1200-\u135a\u1380-\u138f\u2d80-\u2dde\uab01-\uab2e', PART = LETTER + '0-9\u135d-\u135f';
const same = new Map(); // letters that count as the same letter
for (let c = 0x1200; c < 0x135b; c++) { const ch = String.fromCodePoint(c), f = fold(ch); same.set(f, (same.get(f) ?? '') + ch); }
const spell = (w) => [...fold(w)].map((ch) => (same.get(ch)?.length > 1 ? `[${same.get(ch)}]` : ch)).join('');
const anyOf = (table, names) => names.flatMap((n) => table[n]).map(spell).sort((a, b) => b.length - a.length).join('|');
const word = (alternatives) => `(?<![${PART}])(?:${alternatives})(?![${PART}])`;
const NAME = `[${LETTER}][${PART}]*`;
const kw = (...n) => word(anyOf(KEYWORDS, n));

export const grammar = {
  name: 'Fidel', scopeName: 'source.fidel',
  patterns: [
    { name: 'comment.line.fidel', match: '(?:#|//).*$' },
    ...[['"', '"'], ['“', '”'], ['«', '»']].map(([begin, end]) => ({
      name: 'string.quoted.double.fidel', begin, end: `${end}|$`, patterns: [{ name: 'constant.character.escape.fidel', match: '\\\\.' }],
    })),
    { match: `(\\.)\\s*(${NAME})`, captures: { 1: { name: 'punctuation.accessor.fidel' }, 2: { name: 'variable.other.property.fidel' } } },
    { name: 'variable.other.property.fidel', match: `${NAME}(?=\\s*[:፥፦])` },
    { match: `(${kw('fn')})\\s+(${NAME})`, captures: { 1: { name: 'storage.type.function.fidel' }, 2: { name: 'entity.name.function.fidel' } } },
    { match: `(${kw('class')})\\s+(${NAME})`, captures: { 1: { name: 'storage.type.class.fidel' }, 2: { name: 'entity.name.type.class.fidel' } } },
    { name: 'storage.type.fidel', match: kw('let', 'fn', 'class') },
    { name: 'constant.language.fidel', match: kw('true', 'false', 'null') },
    { name: 'variable.language.self.fidel', match: kw('self') },
    { name: 'keyword.operator.word.fidel', match: kw('and', 'or', 'not') },
    { name: 'keyword.control.fidel', match: kw(...Object.keys(KEYWORDS).filter((k) => !['let', 'fn', 'class', 'true', 'false', 'null', 'self', 'and', 'or', 'not'].includes(k))) },
    { name: 'support.function.builtin.fidel', match: word(anyOf(BUILTINS, Object.keys(BUILTINS))) },
    { name: 'constant.numeric.fidel', match: `(?<![${PART}])[0-9]+(?:\\.[0-9]+)?|[\u1369-\u137c]+` },
    { name: 'entity.name.function.call.fidel', match: `${NAME}(?=\\()` },
    { name: 'variable.other.fidel', match: NAME },
    { name: 'keyword.operator.fidel', match: '[=!<>]=|[+-]=|[-+*/%<>=]' },
  ],
};
