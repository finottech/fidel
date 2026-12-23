import { LOOKUP, fold, wordFor, FidelError } from './languages.mjs';

const START = /[A-Za-z_\u1200-\u135a\u1380-\u138f\u2d80-\u2dde\uab01-\uab2e]/;
const PART = /[A-Za-z0-9_\u1200-\u135a\u135d-\u135f\u1380-\u138f\u2d80-\u2dde\uab01-\uab2e]/;
const GEEZ = /[\u1369-\u137c]/;
// Invisible and right-to-left override characters can make code look different from what it does.
// A line break that only some editors show (a lone \r, U+2028, ...) can make a comment look like code.
const HIDDEN = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f-\u009f\u00ad\u034f\u061c\u115f\u1160\u17b4\u17b5\u180b-\u180e\u200b-\u200f\u2028-\u202e\u2060-\u206f\u3164\ufeff\uffa0\ufff0-\uffff]|\r(?!\n)|[\u{e0000}-\u{e0fff}]|\p{Cn}/u;
const QUOTES = { '"': '"', '“': '”', '«': '»' };
const PUNCT = { '፣': ',', '፥': ':', '፦': ':', '።': ';', '፤': ';' };
const OPS = ['==', '!=', '<=', '>=', '+=', '-=', ...'+-*/%<>=(){}[],:;.'];

export function parseGeez(s) {
  const section = /^(?:([፲-፺]?)([፩-፱]?)(፻))?([፲-፺]?)([፩-፱]?)$/;
  const two = (t, o) => (t ? (t.codePointAt(0) - 0x1371) * 10 : 0) + (o ? o.codePointAt(0) - 0x1368 : 0);
  let total = 0;
  const parts = s.split('፼');
  for (let i = 0; i < parts.length; i++) {
    const m = section.exec(parts[i]);
    if (!m) return NaN;
    let v = two(m[4], m[5]) + (m[3] ? (two(m[1], m[2]) || 1) * 100 : 0);
    if (i === 0 && v === 0) v = 1; // a leading ፼ means one ten-thousand
    total = total * 10000 + v;
  }
  return total;
}

export function toGeez(n) {
  const two = (v) => (v >= 10 ? String.fromCodePoint(0x1371 + Math.floor(v / 10)) : '') + (v % 10 ? String.fromCodePoint(0x1368 + (v % 10)) : '');
  const groups = [];
  for (; n > 0; n = Math.floor(n / 10000)) groups.unshift(n % 10000);
  return groups.map((g, i) => {
    const h = Math.floor(g / 100);
    if (g === 1 && i === 0 && groups.length > 1) return '';
    return (h ? (h > 1 ? two(h) : '') + '፻' : '') + two(g % 100);
  }).join('፼');
}

export function lex(src) {
  const toks = [];
  let i = src.charCodeAt(0) === 0xfeff ? 1 : 0, line = 1;
  const bad = HIDDEN.exec(src.slice(i));
  if (bad) {
    const at = i + bad.index;
    throw new FidelError('hidden', ['U+' + src.codePointAt(at).toString(16).toUpperCase().padStart(4, '0')], src.slice(0, at).split('\n').length);
  }
  const add = (type, value, start, extra) => toks.push({ type, value, start, end: i, line, ...extra });
  while (i < src.length) {
    const c = src[i], start = i;
    if (c === '\n') { i++; add('op', '\n', start); line++; continue; }
    if (/\s/.test(c) || c === '፡') { i++; continue; }
    if (c === '#' || src.startsWith('//', i)) { while (i < src.length && src[i] !== '\n') i++; continue; }
    if (START.test(c)) {
      while (i < src.length && PART.test(src[i])) i++;
      const raw = src.slice(start, i), hit = LOOKUP.get(fold(raw));
      // ዐ looks like O and ሀ like U, so one word may not mix alphabets. x_ዋጋ is fine: the _ keeps them apart.
      if (raw.split('_').some((part) => /[A-Za-z]/.test(part) && /[^\x00-\x7f]/.test(part))) throw new FidelError('mixed', [raw], line);
      if (hit) add(hit.kind, hit.canon, start, { raw });
      else add('name', fold(raw), start, { raw });
      continue;
    }
    if (/[0-9]/.test(c)) {
      const m = /^[0-9]+(\.[0-9]+)?/.exec(src.slice(i))[0];
      i += m.length;
      const v = Number(m);
      if (!m.includes('.') && !Number.isSafeInteger(v)) throw new FidelError('overflow', [], line);
      if (i < src.length && START.test(src[i])) throw new FidelError('numeral', [m + src[i]], line);
      add('num', v, start); continue;
    }
    if (GEEZ.test(c)) {
      while (i < src.length && GEEZ.test(src[i])) i++;
      const v = parseGeez(src.slice(start, i));
      if (!Number.isSafeInteger(v)) throw new FidelError('numeral', [src.slice(start, i)], line);
      add('num', v, start); continue;
    }
    if (QUOTES[c]) {
      const close = QUOTES[c];
      let s = ''; i++;
      for (;;) {
        if (i >= src.length || src[i] === '\n') throw new FidelError('string', [], line);
        if (src[i] === close) { i++; break; }
        if (src[i] === '\\') {
          const e = src[i + 1];
          if (e === 'n') s += '\n'; else if (e === 't') s += '\t';
          else if (e === '\\' || e === '"' || e === close) s += e;
          else throw new FidelError('escape', [e ?? ''], line);
          i += 2;
        } else s += src[i++];
      }
      add('str', s, start); continue;
    }
    if (PUNCT[c]) { i++; add('op', PUNCT[c], start); continue; }
    const op = OPS.find((o) => src.startsWith(o, i));
    if (!op) throw new FidelError('char', [String.fromCodePoint(src.codePointAt(i))], line);
    i += op.length; add('op', op, start);
  }
  // Words after "." or before ":" are map keys: plain data, spelled exactly as written.
  toks.forEach((t, k) => {
    if (t.raw === undefined) return;
    const isOp = (u, v) => u?.type === 'op' && u.value === v;
    if (isOp(toks[k - 1], '.') || isOp(toks[k + 1], ':')) { t.type = 'name'; t.value = t.raw; t.isKey = true; }
  });
  add('eof', 'end of program', i);
  return toks;
}

// Which language is a program mostly written in? Used to pick the language of messages.
export function detect(src) {
  const am = (src.match(/[\u1200-\u135a]+/g) || []).length;
  const words = (src.replace(/#.*|\/\/.*/g, '').match(/[A-Za-z_]+/g) || []).length;
  return am > words ? 'am' : 'en';
}

// Rewrites keywords and built-in names into the other language. Your own names, text and comments stay.
export function translate(src, lang) {
  let out = '', pos = 0;
  for (const t of lex(src)) {
    if (t.type !== 'kw' && t.type !== 'builtin') continue;
    out += src.slice(pos, t.start) + wordFor(t.type, t.value, lang);
    pos = t.end;
  }
  return out + src.slice(pos);
}
