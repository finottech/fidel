// Tidies the layout of a program: indentation, spaces and blank lines. It never changes a word,
// a sign or a comment, and it checks its own result before giving it back.
import { lex } from './lexer.mjs';
import { parse } from './parser.mjs';

const VALUES = new Set(['self', 'true', 'false', 'null']); // keywords that stand for a value
const OPERATORS = new Set(['=', '+=', '-=', '==', '!=', '<', '>', '<=', '>=', '+', '-', '*', '/', '%']);
const isOp = (t, ...v) => t?.type === 'op' && v.includes(t.value);
const isWordOp = (t) => t?.type === 'kw' && ['and', 'or', 'not', 'in'].includes(t.value);
const endsValue = (t) => t && (isOp(t, ')', ']', '}') || (t.type === 'kw' ? VALUES.has(t.value) : t.type !== 'op'));

// Tokens with their exact text, comments included, each knowing how many line breaks come before it.
function pieces(src) {
  const out = []; let pos = 0, breaks = 0;
  for (const t of lex(src)) {
    const gap = src.slice(pos, t.start), c = gap.search(/#|\/\//);
    if (c >= 0) { out.push({ type: 'comment', text: gap.slice(c).trimEnd(), breaks }); breaks = 0; }
    pos = t.end;
    if (t.type === 'eof') break;
    if (isOp(t, '\n')) { breaks++; continue; }
    out.push({ type: t.type, value: t.value, text: src.slice(t.start, t.end), breaks });
    breaks = 0;
  }
  return out;
}

// Decides which braces hold statements (blocks) and which hold data (maps), and pairs brackets.
function pair(list) {
  const open = [];
  let prev = null;
  for (const t of list) {
    if (t.type === 'comment') continue;
    if (isOp(t, '-')) t.unary = !endsValue(prev) || (t.breaks > 0 && (!open.length || open.at(-1).block));
    if (isOp(t, '(', '[', '{')) {
      const newStatement = t.breaks > 0 && (!open.length || open.at(-1).block);
      t.block = isOp(t, '{') && !newStatement && (endsValue(prev) || (prev?.type === 'kw' && ['else', 'try'].includes(prev.value)));
      open.push(t);
    } else if (isOp(t, ')', ']', '}')) { t.open = open.pop(); t.open.close = t; }
    prev = t;
  }
}

function spaceBetween(a, b) {
  if (b.type === 'comment') return '  ';
  if (isOp(a, '(', '[', '.') || a.unary) return '';
  if (isOp(b, ')', ']', ',', ':', ';', '.')) return '';
  if (isOp(a, '{')) return a.block ? ' ' : '';
  if (isOp(b, '}')) return b.open.block ? ' ' : '';
  if (isOp(b, '(')) return endsValue(a) || (a.type === 'kw' && a.value === 'fn') ? '' : ' ';
  if (isOp(b, '[')) return endsValue(a) ? '' : ' ';
  return ' ';
}

function layout(list) {
  pair(list);
  // A block that does not fit on one line gets its braces on lines of their own.
  list.forEach((t, i) => {
    if (!isOp(t, '{') || !t.block) return;
    const end = list.indexOf(t.close, i);
    const inside = list.slice(i + 1, end + 1);
    if (!inside.some((x) => x.breaks > 0)) return;
    const first = inside.find((x) => x.type !== 'comment' || x.breaks > 0);
    if (!first.breaks) first.breaks = 1;
    if (!t.close.breaks) t.close.breaks = 1;
  });
  let out = '', prev = null, prevCode = null, indent = 0;
  const open = []; // the indentation of the line each open bracket is on
  list.forEach((t, i) => {
    const closes = isOp(t, ')', ']', '}');
    if (!prev || t.breaks > 0) {
      const blank = prev && t.breaks > 1 && !isOp(prev, '(', '[', '{') && !closes;
      if (prev) out += blank ? '\n\n' : '\n';
      if (closes) {
        // A line like "})" lines up with the line that opened the outermost of them.
        let n = 0;
        while (isOp(list[i + n], ')', ']', '}') && (n === 0 || !list[i + n].breaks)) n++;
        indent = open.at(-n);
      } else {
        const continues = prevCode && !prevCode.unary && (isWordOp(prevCode) || (prevCode.type === 'op' && OPERATORS.has(prevCode.value)));
        indent = (open.length ? open.at(-1) + 1 : 0) + (continues ? 1 : 0);
      }
      out += '    '.repeat(indent);
    } else out += spaceBetween(prev, t);
    out += t.text;
    if (isOp(t, '(', '[', '{')) open.push(indent);
    else if (closes) open.pop();
    prev = t;
    if (t.type !== 'comment') prevCode = t;
  });
  return out ? out + '\n' : '';
}

export function format(src) {
  const meaning = (s) => JSON.stringify(parse(s), (k, v) => (k === 'line' ? undefined : v));
  const words = (s) => JSON.stringify(pieces(s).map((t) => t.text));
  const before = meaning(src), out = layout(pieces(src));
  if (meaning(out) !== before || words(out) !== words(src)) throw new Error('The formatter would have changed this program, so it left it alone.');
  return out;
}
