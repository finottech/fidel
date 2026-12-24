'use strict';
// ---- src/languages.mjs
const M_languages = (() => {
// The two spoken languages of Fidel. Every row is: canonical name -> [English, Amharic, ...extra Amharic spellings].
// Both languages are always active, so one program can even mix them.
const KEYWORDS = {
  let: ['let', 'ይሁን'],
  fn: ['fn', 'ተግባር'],
  return: ['return', 'መልስ'],
  if: ['if', 'ከሆነ'],
  else: ['else', 'ካልሆነ'],
  while: ['while', 'እስካለ'],
  for: ['for', 'ለእያንዳንዱ'],
  in: ['in', 'ውስጥ'],
  break: ['break', 'አቁም'],
  continue: ['continue', 'ቀጥል'],
  and: ['and', 'እና'],
  or: ['or', 'ወይም'],
  not: ['not', 'አይደለም'],
  true: ['true', 'እውነት'],
  false: ['false', 'ሐሰት', 'ውሸት'],
  null: ['null', 'ባዶ'],
  try: ['try', 'ሞክር'],
  catch: ['catch', 'ያዝ'],
  class: ['class', 'ክፍል'],
  self: ['self', 'ራስ'],
  use: ['use', 'ተጠቀም'],
  as: ['as', 'እንደ'],
};

const BUILTINS = {
  print: ['print', 'አሳይ'],
  ask: ['ask', 'ጠይቅ'],
  length: ['length', 'ርዝመት'],
  range: ['range', 'ክልል'],
  push: ['push', 'ጨምር'],
  remove: ['remove', 'አስወግድ'],
  has: ['has', 'አለው'],
  map_keys: ['map_keys', 'መለያዎች'],
  split: ['split', 'ክፈል'],
  join: ['join', 'አጣምር'],
  number: ['number', 'ቁጥር'],
  text: ['text', 'ጽሑፍ'],
  type: ['type', 'ዓይነት'],
  round: ['round', 'አጠጋጋ'],
  floor: ['floor', 'ወደታች'],
  random: ['random', 'ዕጣ'],
  geez: ['geez', 'ግዕዝ'],
  error: ['error', 'ስህተት'],
  map: ['map', 'ለውጥ'],
  filter: ['filter', 'አጣራ'],
  reduce: ['reduce', 'አዋህድ'],
  sort: ['sort', 'ደርድር'],
  reverse: ['reverse', 'ገልብጥ'],
  slice: ['slice', 'ቁረጥ'],
  position: ['position', 'ቦታ'],
  replace: ['replace', 'ተካ'],
  trim: ['trim', 'ከርክም'],
  upper: ['upper', 'ትልቅ_ፊደል'],
  lower: ['lower', 'ትንሽ_ፊደል'],
  sqrt: ['sqrt', 'ስኩዌር_ሩት'],
  power: ['power', 'ኃይል'],
  abs: ['abs', 'ፍጹም_ዋጋ'],
  to_json: ['to_json', 'ወደ_ጄሰን'],
  from_json: ['from_json', 'ከጄሰን'],
  now: ['now', 'አሁን'],
  ethiopian_date: ['ethiopian_date', 'የኢትዮጵያ_ቀን'],
  arguments: ['arguments', 'ግብዓቶች'],
  // security
  ask_secret: ['ask_secret', 'ምስጢር_ጠይቅ'],
  hash: ['hash', 'አሻራ'],
  new_keys: ['new_keys', 'አዲስ_ቁልፎች'],
  public_key: ['public_key', 'ይፋዊ_ቁልፍ'],
  encrypt: ['encrypt', 'መስጥር'],
  decrypt: ['decrypt', 'ፍታ'],
  sign: ['sign', 'ፈርም'],
  verify: ['verify', 'አረጋግጥ'],
  lock: ['lock', 'ቆልፍ'],
  unlock: ['unlock', 'ክፈት'],
  secret: ['secret', 'ምስጢር'],
  reveal: ['reveal', 'ግለጥ'],
  save_keys: ['save_keys', 'ቁልፎች_አስቀምጥ'],
  load_keys: ['load_keys', 'ቁልፎች_ጫን'],
  read_file: ['read_file', 'ፋይል_አንብብ'],
  write_file: ['write_file', 'ፋይል_ጻፍ'],
  // network
  serve: ['serve', 'አገልግል'],
  reply: ['reply', 'ምላሽ'],
  fetch: ['fetch', 'አምጣ'],
  parse_form: ['parse_form', 'ቅጽ_አንብብ'],
  escape_html: ['escape_html', 'ኤችቲኤምኤል_ጠብቅ'],
};

// Fewest and most arguments each built-in takes.
const ARITY = {
  print: [0, Infinity], ask: [0, 1], length: [1, 1], range: [1, 2], push: [2, 2], remove: [2, 2], has: [2, 2],
  map_keys: [1, 1], split: [2, 2], join: [1, 2], number: [1, 1], text: [1, 1], type: [1, 1], round: [1, 1],
  floor: [1, 1], random: [2, 2], geez: [1, 1], error: [1, 1], map: [2, 2], filter: [2, 2], reduce: [3, 3],
  sort: [1, 2], reverse: [1, 1], slice: [2, 3], position: [2, 2], replace: [3, 3], trim: [1, 1], upper: [1,
  1], lower: [1, 1], sqrt: [1, 1], power: [2, 2], abs: [1, 1], to_json: [1, 1], from_json: [1, 1], now: [0,
  0], ethiopian_date: [0, 1], arguments: [0, 0], ask_secret: [0, 1], hash: [1, 1], new_keys: [0, 0],
  public_key: [1, 1], encrypt: [2, 2], decrypt: [2, 2], sign: [2, 2], verify: [3, 3], lock: [2, 2], unlock:
  [2, 2], secret: [1, 1], reveal: [1, 1], save_keys: [2, 2], load_keys: [2, 2], read_file: [1, 1], serve: [2,
  2], reply: [1, 3], fetch: [1, 2], parse_form: [1, 1], escape_html: [1, 1], write_file: [2, 2],
};

// Fields of web requests, responses and fetch options. Either language reaches the same field.
const FIELDS = {
  method: ['method', 'ዘዴ'], path: ['path', 'መንገድ'], query: ['query', 'መጠይቅ'], headers: ['headers', 'ራስጌዎች'],
  body: ['body', 'ይዘት'], status: ['status', 'ሁኔታ'], type: ['type', 'ዓይነት'], timeout: ['timeout', 'የጊዜ_ገደብ'],
};

// Amharic has letters that sound the same (ሀ/ሐ/ኀ, ሰ/ሠ, አ/ዐ, ጸ/ፀ), and people spell the same word
// with any of them. Names are compared after folding these together, which also stops
// two look-alike or sound-alike names from meaning different things.
const SERIES = { 0x1210: 0x1200, 0x1280: 0x1200, 0x1220: 0x1230, 0x12d0: 0x12a0, 0x1340: 0x1338 };
function fold(name) {
  let out = '';
  for (const ch of name) {
    let c = ch.codePointAt(0);
    const base = c & ~7, order = c & 7;
    if (order < 7 && SERIES[base]) c = SERIES[base] + order;
    if (c === 0x1203) c = 0x1200; // ሃ -> ሀ
    if (c === 0x12a3) c = 0x12a0; // ኣ -> አ
    out += String.fromCodePoint(c);
  }
  return out;
}

const LOOKUP = new Map();
for (const [kind, table] of [['kw', KEYWORDS], ['builtin', BUILTINS]])
  for (const [canon, words] of Object.entries(table))
    for (const w of words) {
      const k = fold(w);
      if (LOOKUP.has(k)) throw new Error(`duplicate word in language table: ${w}`);
      LOOKUP.set(k, { kind, canon });
    }

const FIELD_LOOKUP = new Map(Object.entries(FIELDS).flatMap(([k, ws]) => ws.map((w) => [fold(w), k])));
const fieldName = (w) => FIELD_LOOKUP.get(fold(w)) ?? w;

const wordFor = (kind, canon, lang) =>
  (kind === 'kw' ? KEYWORDS : BUILTINS)[canon][lang === 'am' ? 1 : 0];

const TYPES = {
  number: 'ቁጥር', text: 'ጽሑፍ', bool: 'እውነት/ሐሰት', null: 'ባዶ', list: 'ዝርዝር',
  map: 'መዝገብ', function: 'ተግባር', secret: 'ምስጢር', keys: 'ቁልፎች', object: 'ነገር', class: 'ክፍል',
};
const typeName = (t, lang) => (lang === 'am' ? TYPES[t] : t);

const T = (x, l) => typeName(x, l);
// What the parser names in "expected … but found …": a phrase, or a word of the language in quotes.
const PHRASES = { 'end of line': 'የመስመር መጨረሻ', 'end of program': 'የፕሮግራሙ መጨረሻ', 'a name': 'ስም', 'a value': 'ዋጋ', 'a key': 'መለያ', 'a file name in quotes': 'በጥቅስ ውስጥ ያለ የፋይል ስም' };
const inAmharic = (s) => PHRASES[s] ?? s.replace(/^'(\w+)'$/, (all, w) => (Object.hasOwn(KEYWORDS, w) ? `'${KEYWORDS[w][1]}'` : all));
const REASONS = { ENOENT: ['not found', 'አልተገኘም'], EACCES: ['no permission', 'ፈቃድ የለም'], EPERM: ['no permission', 'ፈቃድ የለም'], EISDIR: ['it is a folder', 'ማህደር ነው'] };
const reason = (code, lang) => REASONS[code]?.[lang === 'am' ? 1 : 0] ?? code;
const MESSAGES = {
  char: [(c) => `unexpected character ${c}`, (c) => `ያልተጠበቀ ምልክት ${c}`],
  hidden: [(c) => `hidden or direction-changing character ${c} is not allowed in source code`, (c) => `ድብቅ ምልክት ${c} በኮድ ውስጥ አይፈቀድም`],
  mixed: [(n) => `'${n}' mixes Amharic and English letters in one word; separate them with _`, (n) => `'${n}' በአንድ ቃል ውስጥ የአማርኛና የእንግሊዝኛ ፊደላትን ይቀላቅላል፤ በ _ ይለያዩዋቸው`],
  string: [() => `text is missing its closing quote`, () => `ጽሑፉ የመዝጊያ ጥቅስ የለውም`],
  escape: [(c) => `unknown escape \\${c}`, (c) => `ያልታወቀ ምልክት \\${c}`],
  numeral: [(n) => `invalid number ${n}`, (n) => `ትክክል ያልሆነ ቁጥር ${n}`],
  expected: [(a, b) => `expected ${a} but found ${b}`, (a, b) => `${inAmharic(a)} ይጠበቅ ነበር፣ የተገኘው ${b.startsWith("'") ? b : inAmharic(b)} ነው`],
  reserved: [(n) => `'${n}' is a built-in name and cannot be redefined`, (n) => `'${n}' የቋንቋው ቃል ስለሆነ እንደገና ሊሰየም አይችልም`],
  outside: [(n) => `'${n}' cannot be used here`, (n) => `'${n}' እዚህ ቦታ መጠቀም አይቻልም`],
  assign: [() => `cannot assign to this`, () => `ለዚህ ዋጋ መስጠት አይቻልም`],
  undefined: [(n) => `'${n}' is not defined`, (n) => `'${n}' አልተሰየመም`],
  redeclared: [(n) => `'${n}' is already defined here`, (n) => `'${n}' እዚህ አስቀድሞ ተሰይሟል`],
  type: [(w, g) => `expected ${T(w, 'en')} but got ${T(g, 'en')}`, (w, g) => `${T(w, 'am')} ይጠበቅ ነበር፣ የተሰጠው ${T(g, 'am')} ነው`],
  operator: [(o, a, b) => `cannot use ${o} with ${T(a, 'en')} and ${T(b, 'en')}`, (o, a, b) => `${o} ለ${T(a, 'am')} እና ${T(b, 'am')} አይሠራም`],
  secret: [() => `a secret cannot be shown, joined or compared; use reveal first`, () => `ምስጢር ሊታይ፣ ሊጣመር ወይም ሊነጻጸር አይችልም፤ መጀመሪያ ግለጥ ይጠቀሙ`],
  zero: [() => `division by zero`, () => `በዜሮ ማካፈል አይቻልም`],
  overflow: [() => `the number is too large to be exact`, () => `ቁጥሩ በጣም ትልቅ ነው`],
  index: [(i) => `position ${i} does not exist`, (i) => `ቦታ ${i} የለም`],
  key: [(k) => `key '${k}' does not exist`, (k) => `መለያ '${k}' የለም`],
  args: [(w, g) => `expected ${w} argument(s) but got ${g}`, (w, g) => `${w} ግብዓት ይጠበቅ ነበር፣ የተሰጠው ${g} ነው`],
  expression: [() => `type an expression, such as a name or a sum`, () => `ስም ወይም ስሌት ይጻፉ`],
  usage: [(u) => `write it like this: ${u}`, (u) => `እንዲህ ይጻፉ፦ ${u}`],
  hiddeninput: [() => `ask_secret does not work in the editor's debugger, because your typing would be visible; use "fidel debug" in the terminal`, () => `ምስጢር_ጠይቅ በኤዲተሩ ፍተሻ ውስጥ አይሠራም፣ የሚጽፉት ስለሚታይ፤ በተርሚናል ውስጥ "fidel debug" ይጠቀሙ`],
  package: [(en) => en, (en, am) => am],
  denied: [(w) => `this package has no permission to use '${w}'`, (w) => `ይህ ጥቅል '${w}'ን ለመጠቀም ፈቃድ የለውም`],
  time: [() => `stopped: the time limit was reached`, () => `ቆሟል፦ የጊዜ ገደቡ አልቋል`],
  memory: [() => `stopped: too much memory was used`, () => `ቆሟል፦ የማስታወሻ ገደቡ አልፏል`],
  depth: [() => `too many nested calls`, () => `ተግባራት ከመጠን በላይ ተጠራርተዋል`],
  net: [(h) => `network access to ${h} is not allowed; run with --allow-net ${h}`, (h) => `ከ${h} ጋር መገናኘት አልተፈቀደም፤ በ --allow-net ${h} ያሂዱ`],
  serve: [(p) => `serving on port ${p} is not allowed; run with --allow-serve ${p} --cert <file.crt>`, (p) => `በወደብ ${p} ማገልገል አልተፈቀደም፤ በ --allow-serve ${p} --cert <ፋይል.crt> ያሂዱ`],
  header: [(h) => `the header '${h}' is set automatically`, (h) => `ራስጌ '${h}' በራሱ ይሞላል`],
  https: [() => `only plain https:// addresses can be used`, () => `በ https:// የሚጀምር አድራሻ ብቻ ይፈቀዳል`],
  notpq: [(h) => `refused: ${h} does not support post-quantum encryption`, (h) => `ተከልክሏል፦ ${h} ከኳንተም የሚከላከል ምስጠራ አይደግፍም`],
  connect: [(h, c) => `could not connect to ${h} (${c})`, (h, c) => `ከ${h} ጋር መገናኘት አልተቻለም (${c})`],
  listen: [(p, c) => `could not serve on port ${p} (${c})`, (p, c) => `በወደብ ${p} ማገልገል አልተቻለም (${c})`],
  json: [() => `invalid JSON`, () => `ትክክል ያልሆነ JSON`],
  cycle: [(p) => `module '${p}' imports itself in a circle`, (p) => `ሞጁል '${p}' ራሱን በዙሪያ ይጠራል`],
  user: [(m) => m, (m) => m],
  decrypt: [() => `cannot decrypt: wrong key or the data was changed`, () => `መፍታት አልተቻለም፤ ቁልፉ የተሳሳተ ነው ወይም መረጃው ተቀይሯል`],
  badkey: [() => `invalid key`, () => `ትክክል ያልሆነ ቁልፍ`],
  password: [() => `the password cannot be empty`, () => `የይለፍ ቃሉ ባዶ መሆን አይችልም`],
  files: [() => `file access is off; run with --allow-files <folder>`, () => `ፋይል መጠቀም አልተፈቀደም፤ በ --allow-files <ማህደር> ያሂዱ`],
  path: [(p) => `'${p}' is outside the allowed folder`, (p) => `'${p}' ከተፈቀደው ማህደር ውጭ ነው`],
  io: [(p, c) => `cannot access file '${p}' (${reason(c, 'en')})`, (p, c) => `ፋይል '${p}' መጠቀም አልተቻለም (${reason(c, 'am')})`],
  signature: [() => `REFUSED: this program is not validly signed by the trusted key`, () => `ተከልክሏል፦ ይህ ፕሮግራም በታመነው ቁልፍ በትክክል አልተፈረመም`],
};

// Control codes can rewrite a terminal or fake a line in a log, so they are shown as \u001b instead of sent.
const CONTROLS = /[\u0000-\u0008\u000b-\u001f\u007f-\u009f\u2028-\u202e\u2066-\u2069]/g;
const plain = (s) => s.replace(CONTROLS, (c) => '\\u' + c.charCodeAt(0).toString(16).padStart(4, '0'));

class FidelError extends Error {
  constructor(code, args = [], line = 0) { super(code); this.code = code; this.args = args; this.line = line; }
  get fatal() { return this.code === 'time' || this.code === 'memory'; }
  text(lang) { return MESSAGES[this.code][lang === 'am' ? 1 : 0](...this.args); }
  format(lang) {
    const where = this.line ? (lang === 'am' ? ` (መስመር ${this.line})` : ` (line ${this.line})`) : '';
    return plain(`${lang === 'am' ? 'ስህተት' : 'Error'}${where}: ${this.text(lang)}`).replace(/\n/g, '\\n'); // always one line
  }
}

return { KEYWORDS, BUILTINS, ARITY, FIELDS, fold, LOOKUP, fieldName, wordFor, typeName, reason, plain, FidelError };
})();
// ---- src/lexer.mjs
const M_lexer = (() => {
const { LOOKUP, fold, wordFor, FidelError } = M_languages;

const START = /[A-Za-z_\u1200-\u135a\u1380-\u138f\u2d80-\u2dde\uab01-\uab2e]/;
const PART = /[A-Za-z0-9_\u1200-\u135a\u135d-\u135f\u1380-\u138f\u2d80-\u2dde\uab01-\uab2e]/;
const GEEZ = /[\u1369-\u137c]/;
// Invisible and right-to-left override characters can make code look different from what it does.
// A line break that only some editors show (a lone \r, U+2028, ...) can make a comment look like code.
const HIDDEN = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f-\u009f\u00ad\u034f\u061c\u115f\u1160\u17b4\u17b5\u180b-\u180e\u200b-\u200f\u2028-\u202e\u2060-\u206f\u3164\ufeff\uffa0\ufff0-\uffff]|\r(?!\n)|[\u{e0000}-\u{e0fff}]|\p{Cn}/u;
const QUOTES = { '"': '"', '“': '”', '«': '»' };
const PUNCT = { '፣': ',', '፥': ':', '፦': ':', '።': ';', '፤': ';' };
const OPS = ['==', '!=', '<=', '>=', '+=', '-=', ...'+-*/%<>=(){}[],:;.'];

function parseGeez(s) {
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

function toGeez(n) {
  const two = (v) => (v >= 10 ? String.fromCodePoint(0x1371 + Math.floor(v / 10)) : '') + (v % 10 ? String.fromCodePoint(0x1368 + (v % 10)) : '');
  const groups = [];
  for (; n > 0; n = Math.floor(n / 10000)) groups.unshift(n % 10000);
  return groups.map((g, i) => {
    const h = Math.floor(g / 100);
    if (g === 1 && i === 0 && groups.length > 1) return '';
    return (h ? (h > 1 ? two(h) : '') + '፻' : '') + two(g % 100);
  }).join('፼');
}

function lex(src) {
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
function detect(src) {
  const am = (src.match(/[\u1200-\u135a]+/g) || []).length;
  const words = (src.replace(/#.*|\/\/.*/g, '').match(/[A-Za-z_]+/g) || []).length;
  return am > words ? 'am' : 'en';
}

// Rewrites keywords and built-in names into the other language. Your own names, text and comments stay.
function translate(src, lang) {
  let out = '', pos = 0;
  for (const t of lex(src)) {
    if (t.type !== 'kw' && t.type !== 'builtin') continue;
    out += src.slice(pos, t.start) + wordFor(t.type, t.value, lang);
    pos = t.end;
  }
  return out + src.slice(pos);
}

return { parseGeez, toGeez, lex, detect, translate };
})();
// ---- src/parser.mjs
const M_parser = (() => {
const { lex } = M_lexer;
const { FidelError } = M_languages;

const LEVELS = [['or'], ['and'], ['==', '!='], ['<', '>', '<=', '>='], ['+', '-'], ['*', '/', '%']];

// { self: true } allows "self" anywhere, for expressions typed into the debugger.
function parse(src, { self = false } = {}) {
  const toks = lex(src);
  let p = 0, skipNL = 0, inLoop = false, inFn = false, inClass = self, blocks = 0;

  const peek = () => { if (skipNL) while (toks[p].value === '\n' && toks[p].type === 'op') p++; return toks[p]; };
  const is = (v, type = 'op') => { const t = peek(); return t.type === type && t.value === v; };
  const take = () => { const t = peek(); if (t.type !== 'eof') p++; return t; };
  const eat = (v, type) => (is(v, type) ? take() : null);
  const show = (t) => (t.value === '\n' ? 'end of line' : t.type === 'eof' ? 'end of program' : `'${t.raw ?? t.value}'`);
  const fail = (want) => { const t = peek(); const e = new FidelError('expected', [want, show(t)], t.line); e.incomplete = t.type === 'eof'; throw e; };
  const need = (v, type) => eat(v, type) || fail(`'${v}'`);
  const lines = () => { while (is('\n') || is(';')) p++; };
  const newlines = () => { while (is('\n')) p++; };
  const name = () => {
    const t = peek();
    if (t.type === 'kw' || t.type === 'builtin') throw new FidelError('reserved', [t.raw], t.line);
    return t.type === 'name' ? take() : fail('a name');
  };
  // Run f with newline skipping on (inside brackets) or off (inside a block).
  const within = (n, f) => { const old = skipNL; skipNL = n; const r = f(); skipNL = old; return r; };

  function block() {
    need('{'); blocks++;
    const body = within(0, () => { const b = statements('}'); if (!is('}')) fail(`'}'`); return b; });
    take(); blocks--;
    return body;
  }
  function statements(end) {
    const out = [];
    for (lines(); peek().type !== 'eof' && !(end && is(end)); lines()) {
      out.push(statement());
      if (!is('\n') && !is(';') && peek().type !== 'eof' && !(end && is(end))) fail('end of line');
    }
    return out;
  }
  const loopBody = () => { const old = inLoop; inLoop = true; const b = block(); inLoop = old; return b; };
  // Allow "else"/"catch" on the line after "}" without swallowing the newline otherwise.
  const follows = (kw) => { const save = p; newlines(); if (eat(kw, 'kw')) return true; p = save; return false; };

  function statement() {
    const t = peek(), line = t.line;
    if (t.type === 'kw') {
      switch (t.value) {
        case 'let': { take(); const n = name(); need('='); newlines(); return { k: 'let', name: n.value, raw: n.raw, value: expr(), line }; }
        case 'fn': {
          if (toks[p + 1].type === 'op' && toks[p + 1].value === '(') break;
          take(); const n = name(); return { k: 'let', name: n.value, raw: n.raw, value: fnRest(n.raw, line), line };
        }
        case 'return': {
          if (!inFn) throw new FidelError('outside', [t.raw], line);
          take();
          const none = is('\n') || is(';') || is('}') || peek().type === 'eof';
          return { k: 'return', value: none ? null : expr(), line };
        }
        case 'if': {
          take(); const cond = expr(), then = block();
          let other = null;
          if (follows('else')) other = is('if', 'kw') ? [statement()] : block();
          return { k: 'if', cond, then, other, line };
        }
        case 'while': take(); return { k: 'while', cond: expr(), body: loopBody(), line };
        case 'for': { take(); const n = name(); need('in', 'kw'); return { k: 'for', name: n.value, raw: n.raw, list: expr(), body: loopBody(), line }; }
        case 'break': case 'continue':
          if (!inLoop) throw new FidelError('outside', [t.raw], line);
          take(); return { k: t.value, line };
        case 'use': {
          if (blocks || inFn) throw new FidelError('outside', [t.raw], line);
          take(); const f = peek(); if (f.type !== 'str') fail('a file name in quotes'); take();
          need('as', 'kw'); const n = name();
          return { k: 'use', path: f.value, name: n.value, raw: n.raw, line };
        }
        case 'class': return classDef();
        case 'try': {
          take(); const body = block();
          if (!follows('catch')) fail(`'catch'`);
          const n = name(); return { k: 'try', body, name: n.value, raw: n.raw, handler: block(), line };
        }
      }
    }
    const e = expr();
    for (const op of ['=', '+=', '-=']) if (eat(op)) {
      if (e.k !== 'var' && e.k !== 'index') throw new FidelError('assign', [], line);
      newlines();
      return { k: 'assign', target: e, op: op[0] === '=' ? null : op[0], value: expr(), line };
    }
    return { k: 'expr', value: e, line };
  }

  function classDef() {
    const line = take().line, n = name(), params = paramList();
    const fields = [], methods = [], seen = new Set(params.map((q) => q.raw));
    const save = inClass; inClass = true; blocks++;
    need('{');
    within(0, () => {
      for (lines(); !is('}'); lines()) {
        const isLet = is('let', 'kw');
        if (!isLet && !is('fn', 'kw')) fail("'let' or 'fn'");
        const l = take().line, m = name();
        if (seen.has(m.raw)) throw new FidelError('redeclared', [m.raw], l);
        seen.add(m.raw);
        if (isLet) { need('='); newlines(); fields.push({ name: m.raw, value: expr() }); }
        else methods.push({ name: m.raw, fn: fnRest(m.raw, l) });
      }
    });
    take(); inClass = save; blocks--;
    return { k: 'let', name: n.value, raw: n.raw, line, value: { k: 'class', label: n.raw, params, fields, methods, line } };
  }
  function paramList() {
    need('(');
    return within(1, () => {
      const ps = [];
      while (!is(')')) {
        const n = name();
        if (ps.some((q) => q.value === n.value)) throw new FidelError('redeclared', [n.raw], n.line);
        ps.push({ value: n.value, raw: n.raw });
        if (!eat(',')) break;
      }
      need(')'); return ps;
    });
  }
  function fnRest(label, line) {
    const params = paramList();
    const save = [inLoop, inFn]; inLoop = false; inFn = true;
    const body = block();
    [inLoop, inFn] = save;
    return { k: 'fn', label, params, body, line };
  }

  function expr(level = 0) {
    if (level === LEVELS.length) return unary();
    let left = expr(level + 1);
    for (;;) {
      const t = peek();
      if (!(t.type === 'op' || t.type === 'kw') || !LEVELS[level].includes(t.value)) return left;
      take(); newlines();
      left = { k: 'bin', op: t.value, left, right: expr(level + 1), line: t.line };
    }
  }
  function unary() {
    const t = peek();
    if (eat('-')) return { k: 'neg', value: unary(), line: t.line };
    if (eat('not', 'kw')) return { k: 'not', value: expr(2), line: t.line };
    return postfix();
  }
  const listOf = (end) => within(1, () => {
    const out = [];
    while (!is(end)) { out.push(expr()); if (!eat(',')) break; }
    need(end); return out;
  });
  function postfix() {
    let e = primary();
    for (;;) {
      const line = peek().line;
      if (eat('(')) e = { k: 'call', fn: e, args: listOf(')'), line };
      else if (eat('[')) e = { k: 'index', of: e, at: within(1, () => { const a = expr(); need(']'); return a; }), line };
      else if (eat('.')) { const t = peek(); if (t.type !== 'name') fail('a name'); take(); e = { k: 'index', of: e, at: { k: 'lit', value: t.raw }, line }; }
      else return e;
    }
  }
  function primary() {
    const t = peek(), line = t.line;
    if (t.type === 'num' || t.type === 'str') { take(); return { k: 'lit', value: t.value }; }
    if (t.type === 'builtin') { take(); return { k: 'builtin', name: t.value, raw: t.raw, line }; }
    if (t.type === 'name') { take(); return { k: 'var', name: t.value, raw: t.raw, line }; }
    if (t.type === 'kw') {
      if (t.value === 'true' || t.value === 'false') { take(); return { k: 'lit', value: t.value === 'true' }; }
      if (t.value === 'self') {
        if (!inClass) throw new FidelError('outside', [t.raw], line);
        take(); return { k: 'var', name: 'self', raw: t.raw, line };
      }
      if (t.value === 'null') { take(); return { k: 'lit', value: null }; }
      if (t.value === 'fn') { take(); return fnRest('', line); }
    }
    if (eat('(')) return within(1, () => { const e = expr(); need(')'); return e; });
    if (eat('[')) return { k: 'list', items: listOf(']'), line };
    if (eat('{')) return within(1, () => {
      const pairs = [];
      while (!is('}')) {
        const k = peek();
        if (k.type !== 'str' && k.type !== 'name') fail('a key');
        take();
        need(':');
        pairs.push([k.type === 'str' ? k.value : k.raw, expr()]);
        if (!eat(',')) break;
      }
      need('}'); return { k: 'map', pairs, line };
    });
    return fail('a value');
  }
  try { return statements(null); }
  catch (e) { throw e instanceof RangeError ? new FidelError('depth', [], toks[p].line) : e; }
}

return { parse };
})();
// ---- src/formatter.mjs
const M_formatter = (() => {
// Tidies the layout of a program: indentation, spaces and blank lines. It never changes a word,
// a sign or a comment, and it checks its own result before giving it back.
const { lex } = M_lexer;
const { parse } = M_parser;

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

function format(src) {
  const meaning = (s) => JSON.stringify(parse(s), (k, v) => (k === 'line' ? undefined : v));
  const words = (s) => JSON.stringify(pieces(s).map((t) => t.text));
  const before = meaning(src), out = layout(pieces(src));
  if (meaning(out) !== before || words(out) !== words(src)) throw new Error('The formatter would have changed this program, so it left it alone.');
  return out;
}

return { format };
})();
// ---- web/app.mjs
const M_app = (() => {
// The page around the engine: editor, word buttons, lessons and results. Programs run in engine.js, on another thread.
const { LOOKUP, fold, wordFor } = M_languages;
const { detect, translate } = M_lexer;
const { format } = M_formatter;

const $ = (id) => document.getElementById(id);
const source = $('source'), paint = $('paint'), output = $('output'), typed = $('typed');
const memory = { get: (k) => { try { return localStorage.getItem('fidel.' + k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem('fidel.' + k, v); return true; } catch { return false; } } };
const wide = matchMedia('(min-width: 821px)');
const HELLO = '# ይህ የመጀመሪያ ፕሮግራምዎ ነው። "አስኪድ" ይጫኑ።\nይሁን ስም = ጠይቅ("ስምዎ ማን ነው? ")\nአሳይ("ሰላም " + ስም + "!")\n';

let am = (memory.get('language') ?? 'am') === 'am';
const say = (a, e) => (am ? a : e);

// ---- Words on the page
function label() {
  document.documentElement.lang = am ? 'am' : 'en';
  for (const e of document.querySelectorAll('[data-am]')) e.textContent = am ? e.dataset.am : e.dataset.en;
  for (const e of document.querySelectorAll('[data-am-label]')) e.setAttribute('aria-label', am ? e.dataset.amLabel : e.dataset.enLabel);
  $('language').textContent = say('English', 'አማርኛ'); $('language').lang = say('en', 'am');
  if (worker && job.busy) $('run').textContent = say('አቁም', 'Stop');
  offerTranslation();
}
const offerTranslation = () => { $('translate').textContent = detect(source.value) === 'am' ? say('ወደ እንግሊዝኛ', 'Show in English') : say('ወደ አማርኛ', 'Show in Amharic'); };
$('language').onclick = () => { am = !am; memory.set('language', am ? 'am' : 'en'); label(); };

function show(tab) {
  document.body.dataset.tab = tab;
  for (const b of document.querySelectorAll('[role="tab"]')) b.setAttribute('aria-selected', String(b.dataset.tab === tab));
}
for (const b of document.querySelectorAll('[role="tab"]')) b.onclick = () => show(b.dataset.tab);

// ---- Editor
const PIECES = /(#[^\n]*)|("(?:\\.|[^"\\\n])*"?|“[^”\n]*”?|«[^»\n]*»?)|([0-9]+(?:\.[0-9]+)?|[\u1369-\u137c]+)|([A-Za-z_\u1200-\u135a\u1380-\u138f\u2d80-\u2dde\uab01-\uab2e][A-Za-z0-9_\u1200-\u135a\u135d-\u135f\u1380-\u138f\u2d80-\u2dde\uab01-\uab2e]*)|(\n)|([^#"“«0-9A-Za-z_\u1200-\u135a\u1369-\u137c\n]+|.)/gu;
let wrongLine = 0;
function repaint() {
  const lines = []; let line;
  const add = () => { line = document.createElement('div'); line.className = 'l' + (lines.length + 1 === wrongLine ? ' wrong' : ''); lines.push(line); };
  add();
  for (const [text, note, string, number, word, end] of source.value.matchAll(PIECES)) {
    if (end) { add(); continue; }
    const found = word && LOOKUP.get(fold(word)), kind = note ? 'c' : string ? 's' : number ? 'n' : found ? (found.kind === 'kw' ? 'k' : 'b') : '';
    if (!kind) { line.append(text); continue; }
    const span = document.createElement('span'); span.className = kind; span.textContent = text; line.append(span);
  }
  paint.replaceChildren(...lines);
}
let later;
function changed() { wrongLine = 0; repaint(); clearTimeout(later); later = setTimeout(() => { memory.set('code', source.value); offerTranslation(); }, 300); }
source.addEventListener('input', changed);

// Typing through the browser keeps its own undo working.
function insert(text) {
  source.focus();
  if (!document.execCommand('insertText', false, text)) { source.setRangeText(text, source.selectionStart, source.selectionEnd, 'end'); changed(); }
}
source.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); start(); return; }
  if (e.key !== 'Enter' || e.isComposing || e.shiftKey) return;
  const before = source.value.slice(0, source.selectionStart), line = before.slice(before.lastIndexOf('\n') + 1);
  const indent = /^ */.exec(line)[0], opens = /[{[(]\s*$/.test(line), closes = /^[}\])]/.test(source.value.slice(source.selectionEnd));
  if (!indent && !opens) return;
  e.preventDefault();
  insert('\n' + indent + (opens ? '    ' : '') + (opens && closes ? '\n' + indent : ''));
  if (opens && closes) source.selectionStart = source.selectionEnd -= indent.length + 1;
});

// "|" is where typing continues.
const kw = (name) => wordFor('kw', name, 'am'), fn = (name) => wordFor('builtin', name, 'am');
const WORDS = [[fn('print'), `${fn('print')}("|")`], [kw('let'), `${kw('let')} | = `], [fn('ask'), `${fn('ask')}("|")`], [fn('number'), `${fn('number')}(|)`],
  [kw('if'), `${kw('if')} | {\n    \n}`], [kw('else'), `${kw('else')} {\n    |\n}`], [kw('for'), `${kw('for')} ቁ ${kw('in')} ${fn('range')}(1፣ |) {\n    \n}`], [kw('while'), `${kw('while')} | {\n    \n}`],
  [kw('fn'), `${kw('fn')} |() {\n    \n}`], [kw('return'), `${kw('return')} |`], ...['"|"', '(|)', '{|}', '[|]'].map((s) => [s.replace('|', ' '), s]), ...['=', '==', '+', '-', '*', '/', '<', '>', '፣', '_', '#'].map((s) => [s, s])];
for (const [name, text] of WORDS) {
  const b = document.createElement('button'); b.type = 'button'; b.textContent = name; b.lang = 'am';
  b.onpointerdown = (e) => e.preventDefault(); // keeps the phone's keyboard open
  b.onclick = () => {
    const at = source.selectionStart, line = source.value.slice(0, at), indent = /^ */.exec(line.slice(line.lastIndexOf('\n') + 1))[0];
    const whole = text.replaceAll('\n', '\n' + indent), cursor = whole.indexOf('|');
    insert(whole.replace('|', ''));
    if (cursor >= 0) source.selectionStart = source.selectionEnd = at + cursor;
  };
  $('words').append(b);
}

let undo = null, hide;
function toast(text, back = null) {
  $('toast').firstElementChild.textContent = text; $('toast').lastElementChild.hidden = !back; $('toast').hidden = false;
  undo = back; clearTimeout(hide); hide = setTimeout(() => { $('toast').hidden = true; }, 7000);
}
$('toast').lastElementChild.onclick = () => { $('toast').hidden = true; undo?.(); };
const put = (code) => { source.value = code; changed(); source.selectionStart = source.selectionEnd = 0; $('code').querySelector('.editor').scrollTop = 0; };
function replaceCode(code, message) {
  const old = source.value;
  if (old === code) return;
  put(code);
  if (old.trim()) toast(message, () => put(old));
}

// ---- Running
let worker = null, job = { id: 0, busy: false }, shown = 0;
const files = () => { try { const f = JSON.parse(memory.get('files') ?? '[]'); return Array.isArray(f) ? f.filter((x) => Array.isArray(x) && x.length === 2 && x.every((s) => typeof s === 'string')) : []; } catch { return []; } };
const bottom = () => { $('screen').scrollTop = $('screen').scrollHeight; };
let waiting = '', drawing = false;
function write(text) {
  waiting += text;
  if (!drawing) { drawing = true; setTimeout(draw, 16); }
}
function draw() { drawing = false; if (waiting) { output.append(waiting); waiting = ''; bottom(); } }
function finish(message) {
  job.busy = false; draw(); $('answer').hidden = true; $('state').textContent = message;
  $('run').textContent = say('አስኪድ', 'Run'); $('run').classList.remove('busy'); bottom();
}
function stop() { worker?.terminate(); worker = null; }
function start() {
  if (job.busy) { stop(); finish(say('ቆሟል', 'Stopped')); return; }
  $('more').open = false; $('toast').hidden = true;
  worker ??= listen(new Worker('engine.js'));
  wrongLine = 0; repaint(); output.replaceChildren(); waiting = '';
  job = { id: job.id + 1, busy: true };
  $('state').textContent = say('እየሠራ ነው…', 'Running…'); $('run').textContent = say('አቁም', 'Stop'); $('run').classList.add('busy');
  if (!wide.matches) { source.blur(); show('result'); }
  worker.postMessage({ run: { id: job.id, code: source.value, files: files() } });
}
$('run').onclick = start;
function goTo(line) {
  show('code');
  const at = source.value.split('\n').slice(0, line - 1).join('\n').length + (line > 1 ? 1 : 0);
  source.focus(); source.selectionStart = source.selectionEnd = at;
  paint.children[line - 1]?.scrollIntoView({ block: 'center' });
}
function listen(w) {
  w.onmessage = ({ data: m }) => {
    if (w !== worker || m.job !== job.id || !job.busy) return;
    if (m.out !== undefined) write(m.out);
    else if (m.save) {
      const all = new Map(files()); all.set(...m.save);
      if (!memory.set('files', JSON.stringify([...all]))) toast(say('ፋይሉ በዚህ አሳሽ ውስጥ ሊቀመጥ አልቻለም', 'This browser could not keep the file'));
    } else if (m.ask) {
      draw(); $('state').textContent = ''; typed.value = ''; typed.type = m.secret ? 'password' : 'text'; $('answer').hidden = false; bottom(); typed.focus();
    } else if (m.done) finish(output.textContent || waiting ? say('ፕሮግራሙ አልቋል', 'Finished') : say('ፕሮግራሙ አልቋል፤ ምንም አላሳየም። አሳይ("…") ይሞክሩ', 'Finished without showing anything. Try print("…")'));
    else if (m.error) {
      draw();
      if (output.textContent && !output.textContent.endsWith('\n')) output.append('\n');
      const e = document.createElement(m.line ? 'button' : 'span'); e.className = 'error'; e.textContent = m.error;
      if (m.line) { e.type = 'button'; e.onclick = () => goTo(m.line); wrongLine = m.line; repaint(); if (wide.matches) paint.children[m.line - 1]?.scrollIntoView({ block: 'nearest' }); }
      output.append(e); finish(m.line && !wide.matches ? say('መስመሩን ለማየት ስህተቱን ይጫኑ', 'Tap the error to see the line') : '');
    }
  };
  // The thread itself failed, for example because the device ran out of memory.
  w.onerror = (e) => { e.preventDefault(); if (w === worker) { stop(); if (job.busy) finish(say('ፕሮግራሙ በድንገት ቆሟል', 'The program stopped unexpectedly')); } };
  return w;
}
$('answer').onsubmit = (e) => {
  e.preventDefault();
  if (!job.busy || $('answer').hidden) return;
  $('answer').hidden = true; $('state').textContent = say('እየሠራ ነው…', 'Running…');
  worker.postMessage({ answer: typed.value });
  typed.value = '';
};

// ---- Menu
const item = (id, act) => { $(id).onclick = () => { $('more').open = false; act(); }; };
document.addEventListener('click', (e) => { if (!$('more').contains(e.target)) $('more').open = false; });
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') $('more').open = false; });
const needsFixing = () => toast(say('መጀመሪያ በኮዱ ውስጥ ያለውን ስህተት ያስተካክሉ', 'Fix the mistake in the code first'));
item('translate', () => { let t; try { t = translate(source.value, detect(source.value) === 'am' ? 'en' : 'am'); } catch { return needsFixing(); } replaceCode(t, say('ተተርጉሟል', 'Translated')); });
item('tidy', () => { let t; try { t = format(source.value); } catch { return needsFixing(); } if (t === source.value) toast(say('ኮዱ ቀድሞውኑ የተስተካከለ ነው', 'Already tidy')); else replaceCode(t, say('ተስተካክሏል', 'Tidied')); });
item('fresh', () => replaceCode('', say('አዲስ ፕሮግራም', 'New program')));
item('forget', () => { const old = memory.get('files'); if (!files().length) return toast(say('የተቀመጠ ፋይል የለም', 'There are no saved files')); memory.set('files', '[]'); toast(say('ፋይሎቹ ተሰርዘዋል', 'Files deleted'), () => memory.set('files', old)); });
item('save', () => {
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([source.value], { type: 'text/plain' })); a.download = 'program.fidel'; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
});

// A shared link carries the code after "#", which browsers never send to the website.
const LONGEST = 100000;
const through = async (bytes, stream) => {
  const w = stream.writable.getWriter(); w.write(bytes).catch(() => {}); w.close().catch(() => {});
  const parts = []; let size = 0;
  for (const r = stream.readable.getReader(); ;) { const { done, value } = await r.read(); if (done) break; size += value.length; if (size > LONGEST * 3) { r.cancel(); throw new Error('too long'); } parts.push(value); }
  return new Uint8Array(await new Blob(parts).arrayBuffer());
};
item('share', async () => {
  try {
    if (source.value.length > LONGEST) throw new Error('too long');
    const bytes = await through(new TextEncoder().encode(source.value), new CompressionStream('deflate-raw'));
    const link = location.href.split('#')[0] + '#c=' + btoa(Array.from(bytes, (b) => String.fromCharCode(b)).join('')).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '');
    await navigator.clipboard.writeText(link);
    toast(say('ሊንኩ ተቀድቷል', 'Link copied'));
  } catch { toast(say('ሊንኩን መቅዳት አልተቻለም', 'Could not copy the link')); }
});
async function openLink() {
  if (!location.hash.startsWith('#c=')) return;
  const packed = location.hash.slice(3);
  history.replaceState(null, '', location.pathname + location.search);
  try {
    const bytes = Uint8Array.from(atob(packed.replaceAll('-', '+').replaceAll('_', '/')), (c) => c.charCodeAt(0));
    const code = new TextDecoder('utf-8', { fatal: true }).decode(await through(bytes, new DecompressionStream('deflate-raw')));
    if (job.busy) start();
    show('code'); replaceCode(code, say('የተጋራ ኮድ ተከፍቷል', 'Opened shared code')); // it runs only when the person presses Run
  } catch { toast(say('ሊንኩ ተበላሽቷል', 'The link is damaged')); }
}
addEventListener('hashchange', openLink);

// ---- Lessons
const lessons = [...document.querySelectorAll('.lesson')], pick = $('lesson');
lessons.forEach((l, i) => pick.append(new Option(`${i + 1}. ${l.dataset.title}`, String(i))));
function openLesson(i, scroll = true) {
  i = Math.max(0, Math.min(lessons.length - 1, Number.isInteger(i) ? i : 0));
  lessons.forEach((l, n) => { l.hidden = n !== i; });
  pick.value = String(i); $('previous').disabled = i === 0; $('next').disabled = i === lessons.length - 1; memory.set('lesson', String(i));
  if (scroll) $('learn').scrollTop = 0;
}
pick.onchange = () => openLesson(Number(pick.value));
$('previous').onclick = () => openLesson(Number(pick.value) - 1);
$('next').onclick = () => openLesson(Number(pick.value) + 1);
$('learn').addEventListener('click', (e) => {
  if (!e.target.classList.contains('try')) return;
  if (job.busy) start();
  replaceCode(e.target.parentElement.querySelector('code').textContent + '\n', say('ምሳሌው ገብቷል', 'Example loaded')); show('code');
});

// Phones cover the page with the keyboard; keep the word buttons above it.
if (window.visualViewport) visualViewport.addEventListener('resize', () => { if (visualViewport.scale === 1) { document.body.style.setProperty('--height', visualViewport.height + 'px'); scrollTo(0, 0); } });

source.value = memory.get('code') ?? HELLO;
label(); show('code'); repaint(); openLesson(Number(memory.get('lesson') ?? 0)); openLink();

return {  };
})();
