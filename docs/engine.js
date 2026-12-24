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
// ---- src/compiler.mjs
const M_compiler = (() => {
// Turns a parsed Fidel program into JavaScript, which Node then optimizes.
//
// Safety rule: nothing the programmer wrote is ever copied into the generated code. Names become
// v0, v1, ...; every piece of text goes into the constant table K and is referred to by number.
// So the output is only fixed templates and numbers, and checkGenerated() refuses anything else.
const { ARITY, FidelError } = M_languages;

const LINES = 1e7; // a position is fileNumber * LINES + line
const HELPERS = ['F', 'Fn', 'cond', 'unset', 'neg', 'mkmap', 'index', 'setIndex', 'updateIndex', 'iter', 'int', 'add', 'sub', 'mul', 'div', 'mod',
  'eq', 'lt', 'gt', 'le', 'ge', 'c0', 'c1', 'c2', 'c3', 'cn', 'm0', 'm1', 'm2', 'mn', 'b0', 'b1', 'b2', 'bn', 'mkclass', 'field', 'caught', 'use', 'dbg', 'enter', 'leave', 'trying'];
const BIN = { '+': 'add', '-': 'sub', '*': 'mul', '/': 'div', '%': 'mod', '==': 'eq', '<': 'lt', '>': 'gt', '<=': 'le', '>=': 'ge' };
const TICK = 'if(--F.n<0)F.slow();'; // in every loop and function: lets limits stop the program

// "globals" (only for the interactive mode) keeps top-level names between inputs.
const compile = (ast, options) => new Function('H', 'K', 'G', `"use strict";const {${HELPERS}}=H;${generate(ast, options)}`);

function generate(ast, { file = 0, constants = [], builtin = (name) => name, globals = null, denied = null, debug = false, stops = [] } = {}) {
  let count = 0, statements = 0;
  const written = new Map(); // v0 -> the name as the programmer wrote it, for the debugger
  const consts = new Map();
  const K = (v) => {
    if (!consts.has(v)) { consts.set(v, constants.length); constants.push(v); }
    return `K[${consts.get(v)}]`;
  };
  // Package code may not even mention a built-in it has no permission for.
  const allowed = (n) => { if (denied?.has(n.name)) throw new FidelError('denied', [n.raw], n.line); return builtin(n.name); };
  const at = (line) => file * LINES + line;
  const fresh = () => 'v' + count++;

  // A scope knows which names are already declared (vars) and which come later (pending).
  // Later ones are visible only from inside functions, which may run after the declaration.
  const child = (parent, fn = parent.fn) => ({ vars: new Map(), pending: new Map(), parent, fn });
  const declare = (scope, name, raw, line) => {
    if (scope.vars.has(name)) throw new FidelError('redeclared', [raw], line);
    const js = scope.pending.get(name) ?? fresh();
    scope.vars.set(name, js); written.set(js, raw);
    return js;
  };
  const find = (scope, name) => {
    const fn = scope.fn;
    for (let s = scope; s; s = s.parent) {
      if (s.vars.has(name)) return { js: s.vars.get(name), check: false };
      if (s.pending.has(name) && s.fn !== fn) return { js: s.pending.get(name), check: true };
    }
    return null;
  };
  const lookup = (n, scope) => {
    const v = find(scope, n.name);
    if (!v) throw new FidelError('undefined', [n.raw], n.line);
    return v;
  };

  function body(stmts, scope) {
    const names = [];
    for (const s of stmts) if ((s.k === 'let' || s.k === 'use') && !scope.vars.has(s.name) && !scope.pending.has(s.name)) {
      const js = scope.slot ? scope.slot(s.name) : fresh();
      scope.pending.set(s.name, js); written.set(js, s.raw);
      if (!scope.slot) names.push(js);
    }
    return (names.length ? `let ${names};` : '') + (debug ? lookout(scope) : '') + stmts.map((s) => (debug ? pausePoint(s, scope) : '') + stmt(s, scope)).join('');
  }
  // Debugging only: a function that lists the names of this scope, linked to the scope around it.
  function lookout(scope) {
    const own = new Map([...scope.pending, ...scope.vars]), around = watcher(scope.parent);
    scope.watch = fresh();
    return `let ${scope.watch}=()=>[[${[...own.values()].filter((js) => written.has(js)).map((js) => `[${K(written.get(js))},${js}]`)}],${around}];`;
  }
  function watcher(scope) { for (let s = scope; s; s = s.parent) if (s.watch) return s.watch; return 'null'; }
  function pausePoint(s, scope) {
    if (s.k === 'let' && (s.value.k === 'fn' || s.value.k === 'class')) return ''; // nothing to see in a definition
    stops.push(s.line);
    return `dbg(${at(s.line)},${++statements},${watcher(scope)});`;
  }
  const block = (stmts, scope) => `{${body(stmts, scope)}}`;

  function stmt(s, scope) {
    switch (s.k) {
      case 'expr': return expr(s.value, scope) + ';';
      case 'use': return `${declare(scope, s.name, s.raw, s.line)}=use(${K(s.target)},${at(s.line)});`;
      case 'let': {
        // Functions and classes can mention themselves; other values cannot.
        if (s.value.k === 'fn' || s.value.k === 'class') { const js = declare(scope, s.name, s.raw, s.line); return `${js}=${expr(s.value, scope)};`; }
        if (scope.vars.has(s.name)) throw new FidelError('redeclared', [s.raw], s.line);
        const value = expr(s.value, scope);
        return `${declare(scope, s.name, s.raw, s.line)}=${value};`;
      }
      case 'assign': {
        const t = s.target, l = at(s.line);
        if (t.k === 'var') {
          const v = lookup(t, scope), value = expr(s.value, scope);
          const check = v.check ? `unset(${v.js},${K(t.raw)},${at(t.line)});` : '';
          return `${check}${v.js}=${s.op ? `${BIN[s.op]}(${v.js},${value},${l})` : value};`;
        }
        const args = `${expr(t.of, scope)},${expr(t.at, scope)},${expr(s.value, scope)}`;
        return s.op ? `updateIndex(${args},${BIN[s.op]},${l});` : `setIndex(${args},${l});`;
      }
      case 'if': return `if(${cond(s.cond, scope)})${block(s.then, child(scope))}${s.other ? `else${block(s.other, child(scope))}` : ''}`;
      case 'while': return `while(${cond(s.cond, scope)}){${TICK}${body(s.body, child(scope))}}`;
      case 'for': {
        const inner = child(scope), js = fresh();
        const l = s.list;
        let head, item = fresh();
        if (l.k === 'call' && l.fn.k === 'builtin' && l.fn.name === 'range' && (l.args.length === 1 || l.args.length === 2)) {
          // Count directly instead of building the whole list first.
          const [a, b] = l.args.length === 1 ? ['0', l.args[0]] : [`int(${expr(l.args[0], scope)},${at(s.line)})`, l.args[1]];
          const end = fresh();
          head = `for(let ${item}=${a},${end}=int(${expr(b, scope)},${at(s.line)});${item}<${end};${item}++)`;
        } else head = `for(const ${item} of iter(${expr(l, scope)},${at(s.line)}))`;
        inner.vars.set(s.name, js); written.set(js, s.raw);
        return `${head}{${TICK}let ${js}=${item};${body(s.body, inner)}}`;
      }
      case 'break': return 'break;';
      case 'continue': return 'continue;';
      case 'return': return `return ${s.value ? expr(s.value, scope) : 'null'};`;
      case 'try': {
        const inner = child(scope), js = fresh(), e = fresh();
        const tried = block(s.body, child(scope));
        inner.vars.set(s.name, js); written.set(js, s.raw);
        return `try${debug ? `{trying(1);try${tried}finally{trying(-1);}}` : tried}catch(${e}){let ${js}=caught(${e},${at(s.line)});${body(s.handler, inner)}}`;
      }
    }
  }

  const isBool = (n) => n.k === 'not' || (n.k === 'bin' && !'+-*/%'.includes(n.op)) || (n.k === 'lit' && typeof n.value === 'boolean');
  const cond = (n, scope) => (isBool(n) ? expr(n, scope) : `cond(${expr(n, scope)},${at(n.line ?? 0)})`);

  function func(n, scope, self) {
    const inner = child(scope, {});
    const first = self ? [fresh()] : [];
    if (self) { inner.vars.set('self', first[0]); written.set(first[0], 'self'); }
    const params = n.params.map((p) => { const js = fresh(); inner.vars.set(p.value, js); written.set(js, p.raw); return js; });
    const code = `${body(n.body, inner)}return null;`, depth = fresh();
    return `(${[...first, ...params]})=>{${TICK}${debug ? `let ${depth}=enter(${K(n.label)},${at(n.line)});try{${code}}finally{leave(${depth});}` : code}}`;
  }

  function expr(n, scope) {
    const l = at(n.line ?? 0), e = (x) => expr(x, scope);
    switch (n.k) {
      case 'lit': return typeof n.value === 'string' ? K(n.value) : String(n.value);
      case 'builtin': return K(allowed(n));
      case 'var': { const v = lookup(n, scope); return v.check ? `unset(${v.js},${K(n.raw)},${l})` : v.js; }
      case 'list': return `[${n.items.map(e)}]`;
      case 'map': return `mkmap([${n.pairs.map(([k, v]) => `[${K(k)},${e(v)}]`)}])`;
      case 'fn': return `new Fn(${func(n, scope)},${n.params.length},${K(n.label)})`;
      case 'neg': return `neg(${e(n.value)},${l})`;
      case 'not': return `(!${cond(n.value, scope)})`;
      case 'index': return `index(${e(n.of)},${e(n.at)},${l})`;
      case 'bin':
        if (n.op === 'and') return `(${cond(n.left, scope)}&&${cond(n.right, scope)})`;
        if (n.op === 'or') return `(${cond(n.left, scope)}||${cond(n.right, scope)})`;
        if (n.op === '!=') return `(!eq(${e(n.left)},${e(n.right)},${l}))`;
        return `${BIN[n.op]}(${e(n.left)},${e(n.right)},${l})`;
      case 'call': {
        const args = n.args.map(e), c = args.length;
        const pass = (kind, max, ...lead) => (c <= max ? `${kind}${c}(${[...lead, l, ...args]})` : `${kind}n(${[...lead, l]},[${args}])`);
        if (n.fn.k === 'builtin') {
          const [min, max] = ARITY[n.fn.name];
          if (c < min || c > max) throw new FidelError('args', [min === max ? min : `${min}-${max === Infinity ? '…' : max}`, c], n.line);
          return pass('b', 2, K(allowed(n.fn)));
        }
        if (n.fn.k === 'index' && n.fn.at.k === 'lit') return pass('m', 2, e(n.fn.of), K(n.fn.at.value));
        return pass('c', 3, e(n.fn));
      }
      case 'class': {
        const init = child(scope, {}), self = fresh();
        init.vars.set('self', self);
        const params = n.params.map((p) => { const js = fresh(); init.vars.set(p.value, js); return js; });
        const set = [...n.params.map((p, i) => `field(${self},${K(p.raw)},${params[i]});`), ...n.fields.map((f) => `field(${self},${K(f.name)},${expr(f.value, init)});`)];
        const methods = n.methods.map((m) => `[${K(m.name)},new Fn(${func(m.fn, scope, true)},${m.fn.params.length},${K(m.name)})]`);
        return `mkclass(${K(n.label)},${n.params.length},(${[self, ...params]})=>{${TICK}${set.join('')}},[${methods}])`;
      }
    }
  }

  const root = globals ?? { vars: new Map(), pending: new Map(), parent: null, fn: {} };
  let code, last = ast.at(-1);
  if (globals) {
    globals.pending.clear();
    code = body(last?.k === 'expr' ? ast.slice(0, -1) : ast, root) + (last?.k === 'expr' ? `return ${expr(last.value, root)};` : 'return null;');
  } else {
    code = body(ast, root);
    const raws = new Map(ast.filter((s) => s.k === 'let' || s.k === 'use').map((s) => [s.name, s.raw]));
    code += `return ()=>[${[...raws].map(([n, raw]) => `[${K(raw)},${root.vars.get(n)}]`)}];`;
  }
  checkGenerated(code);
  return code;
}

// Second line of defence: the code may contain only our own words, numbers and operators.
const WORDS = new Set([...HELPERS, 'K', 'G', 'n', 'slow', 'let', 'const', 'of', 'new', 'if', 'else', 'while', 'for', 'break', 'continue', 'return', 'try', 'catch', 'finally', 'true', 'false', 'null']);
function checkGenerated(code) {
  if (/[^A-Za-z0-9_{}()[\];,.=<>!&|+\- ]/.test(code)) throw new Error('compiler safety check failed');
  for (const [w] of code.matchAll(/[A-Za-z0-9_]+/g))
    if (!WORDS.has(w) && !/^(v[0-9]+|[0-9]+e?)$/.test(w)) throw new Error('compiler safety check failed: ' + w);
}

return { LINES, compile, generate, checkGenerated };
})();
// ---- src/interpreter.mjs
const M_interpreter = (() => {
const fs = { constants: {} };
const path = {};
const v8 = { getHeapStatistics: () => ({ used_heap_size: self.fidelMemory() }), setFlagsFromString() {} };
const vm = { runInNewContext: () => () => {} };
const { Worker } = {};
const { isatty } = { isatty: () => false };
const { randomInt } = { randomInt: (low, high) => self.fidelRandom(low, high) };
const { ARITY, FidelError, FIELDS, fieldName, plain, typeName, wordFor } = M_languages;
const { toGeez } = M_lexer;
const pqc = { Keys: class {} };
const { Network } = {};
const { compile, LINES } = M_compiler;
const { fromConsole, specialName, windows, windowsConsole } = { windows: false, windowsConsole: false };

const MAX_ITEMS = 2 ** 24, MAX_TEXT = 2 ** 26; // largest single list and text
const MAX = Number.MAX_SAFE_INTEGER;

class Secret { #v; constructor(v) { this.#v = v; } reveal() { return this.#v; } }
// A web request or response: a map whose fields answer to English and Amharic names.
class Message extends Map {
  get(k) { return super.get(fieldName(k)); }
  has(k) { return super.has(fieldName(k)); }
  set(k, v) { return super.set(fieldName(k), v); }
  delete(k) { return super.delete(fieldName(k)); }
}
// A compiled function: c is the JavaScript function, n how many arguments it takes.
class Fn { constructor(c, n, label) { this.c = c; this.n = n; this.label = label; } }
class Class { constructor(label, n, init, methods) { this.label = label; this.n = n; this.init = init; this.methods = new Map(methods); } }
class Instance { constructor(cls) { this.cls = cls; this.fields = new Map(); } }
class Builtin { constructor(name) { this.name = name; this.run = BUILTIN[name]; } }

function typeOf(v) {
  if (v === null) return 'null';
  if (typeof v === 'string') return 'text';
  if (typeof v === 'boolean') return 'bool';
  if (typeof v === 'number') return 'number';
  if (Array.isArray(v)) return 'list';
  if (v instanceof Map) return 'map';
  if (v instanceof Instance) return 'object';
  if (v instanceof Class) return 'class';
  if (v instanceof Secret) return 'secret';
  if (v instanceof pqc.Keys) return 'keys';
  return 'function';
}
const want = (v, t) => { if (typeOf(v) !== t) throw new FidelError('type', [t, typeOf(v)]); return v; };
const tooBig = () => { throw new FidelError('memory'); };
const safe = (n) => { if (!Number.isFinite(n) || (Number.isInteger(n) && !Number.isSafeInteger(n))) throw new FidelError('overflow'); return n; };

function readLine() {
  if (windowsConsole) return fromConsole('line').text;
  const bytes = [], b = Buffer.alloc(1);
  for (;;) {
    let n;
    try { n = fs.readSync(0, b, 0, 1, null); }
    catch (e) {
      if (e.code === 'EAGAIN') { Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 20); continue; }
      if (e.code === 'EOF') n = 0; else throw e;
    }
    if (n === 0) return bytes.length ? Buffer.from(bytes).toString() : null;
    if (b[0] === 10) return Buffer.from(bytes).toString().replace(/\r$/, '');
    bytes.push(b[0]);
  }
}

// Reads a line without showing it on screen.
function readSecret(prompt) {
  if (windowsConsole) {
    process.stderr.write(prompt);
    const { text, cancelled } = fromConsole('secret');
    process.stderr.write('\n');
    if (cancelled) process.exit(130);
    return text;
  }
  const { stdin, stderr } = process;
  if (!stdin.isTTY) { stderr.write(prompt); return readLine() ?? ''; }
  stdin.setRawMode(true);
  stderr.write(prompt);
  const bytes = [], b = Buffer.alloc(1);
  try {
    for (;;) {
      try { if (fs.readSync(0, b, 0, 1, null) === 0) break; }
      catch (e) { if (e.code !== 'EAGAIN') throw e; Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 20); continue; }
      const k = b[0];
      if (k === 13 || k === 10 || k === 4) break;
      if (k === 3) { stdin.setRawMode(false); stderr.write('\n'); process.exit(130); }
      if (k === 127 || k === 8) { while (bytes.length && (bytes.pop() & 0xc0) === 0x80); continue; }
      bytes.push(k);
    }
  } finally { stdin.setRawMode(false); }
  stderr.write('\n');
  return Buffer.from(bytes).toString();
}

const terminal = isatty(1);
// Writes everything before returning, so nothing is lost if the program stops right after.
function writeOut(s) {
  if (windows && terminal) { process.stdout.write(plain(s)); return; } // the only way that shows Amharic there; it does not return early
  let b = Buffer.from(terminal ? plain(s) : s); // files and pipes get exactly what was printed
  while (b.length) {
    try { b = b.subarray(fs.writeSync(1, b)); }
    catch (e) {
      if (e.code === 'EPIPE') process.exit(0); // the reader (such as "head") has seen enough
      if (e.code !== 'EAGAIN') throw e;
      Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 5);
    }
  }
}

let gc;
function collectGarbage() {
  if (!gc) { v8.setFlagsFromString('--expose-gc'); gc = vm.runInNewContext('gc'); }
  gc();
}

// Stops the whole program from another thread, in case one long operation never reaches a check.
function watchdog(seconds, message) {
  new Worker(`const { workerData: w } = require('node:worker_threads');
    setTimeout(() => { require('node:fs').writeSync(2, w.message + '\\n'); process.kill(process.pid, 'SIGKILL'); }, w.ms);`,
  { eval: true, workerData: { ms: Math.min(seconds * 1000 + 1000, 2 ** 31 - 1), message } }).unref();
}

// The small functions that compiled programs are made of. Common cases first, the rest in the slow path.
function makeHelpers(R) {
  const F = R.fuel;
  const guard = (l, f) => { try { return f(); } catch (e) { throw R.wrap(e, l); } };
  const slow = (op, a, b, l) => guard(l, () => R.binary(op, a, b));
  const num = (r) => r <= MAX && r >= -MAX;
  const H = {
    F, Fn,
    dbg: (pos, id, names) => R.debug.statement(pos, id, names), enter: (label, pos) => R.debug.enter(label, pos), leave: (depth) => R.debug.leave(depth), trying: (n) => R.debug.trying(n),
    cond: (v, l) => { if (v === true) return true; if (v === false) return false; throw R.wrap(new FidelError('type', ['bool', typeOf(v)]), l); },
    unset: (v, name, l) => { if (v === undefined) throw R.wrap(new FidelError('undefined', [name]), l); return v; },
    neg: (v, l) => { if (typeof v === 'number') return -v; throw R.wrap(new FidelError('type', ['number', typeOf(v)]), l); },
    int: (v, l) => { if (Number.isSafeInteger(v)) return v; return guard(l, () => whole(v)); },
    mkmap: (pairs) => new Map(pairs),
    add: (a, b, l) => {
      if (typeof a === 'number' && typeof b === 'number') { const r = a + b; if (num(r)) return r; }
      else if (typeof a === 'string' && typeof b === 'string') { const r = a.length + b.length; if (r <= MAX_TEXT && (F.n -= r >> 6) >= 0) return a + b; }
      return slow('+', a, b, l);
    },
    sub: (a, b, l) => { if (typeof a === 'number' && typeof b === 'number') { const r = a - b; if (num(r)) return r; } return slow('-', a, b, l); },
    mul: (a, b, l) => { if (typeof a === 'number' && typeof b === 'number') { const r = a * b; if (num(r)) return r; } return slow('*', a, b, l); },
    div: (a, b, l) => { if (typeof a === 'number' && typeof b === 'number' && b !== 0) { const r = a / b; if (num(r)) return r; } return slow('/', a, b, l); },
    mod: (a, b, l) => { if (typeof a === 'number' && typeof b === 'number' && b !== 0) return a % b; return slow('%', a, b, l); },
    lt: (a, b, l) => (typeof a === 'number' && typeof b === 'number' ? a < b : slow('<', a, b, l)),
    gt: (a, b, l) => (typeof a === 'number' && typeof b === 'number' ? a > b : slow('>', a, b, l)),
    le: (a, b, l) => (typeof a === 'number' && typeof b === 'number' ? a <= b : slow('<=', a, b, l)),
    ge: (a, b, l) => (typeof a === 'number' && typeof b === 'number' ? a >= b : slow('>=', a, b, l)),
    eq: (a, b, l) => {
      const t = typeof a;
      if (t === typeof b && (t === 'number' || t === 'string' || t === 'boolean')) return a === b;
      return guard(l, () => R.equal(a, b));
    },
    index: (o, i, l) => {
      if (typeof i === 'number' && Array.isArray(o)) { const v = o[i]; if (v !== undefined) return v; }
      return guard(l, () => R.index(o, i));
    },
    setIndex: (o, i, v, l) => {
      if (Array.isArray(o) && Number.isInteger(i) && i >= 0 && i < o.length) { o[i] = v; return; }
      guard(l, () => {
        if (o instanceof Instance) { if (!o.fields.has(i)) throw new FidelError('key', [R.show(i)]); o.fields.set(i, v); }
        else if (o instanceof Map) o.set(want(i, 'text'), v);
        else { want(o, 'list'); R.index(o, i); }
      });
    },
    updateIndex: (o, i, v, op, l) => H.setIndex(o, i, op(H.index(o, i, l), v, l), l),
    iter: (v, l) => guard(l, () => {
      if (typeof v === 'string') return R.chars(v);
      const list = v instanceof Map ? v.keys() : want(v, 'list');
      R.alloc(v.size ?? v.length);
      return [...list]; // a copy, so the loop may change the original
    }),
    mkclass: (label, n, init, methods) => new Class(label, n, init, methods),
    field: (o, k, v) => { o.fields.set(k, v); },
    use: (id, l) => guard(l, () => R.module(id)),
    // The program may handle its own mistakes, but never the limits set by the person running it.
    caught: (e0, l) => { if (e0 instanceof FidelError) e0.shown = true; const e = R.wrap(e0, l); if (!(e instanceof FidelError) || e.fatal) throw e; return e.text(R.lang); },

    c0: (f, l) => { try { return f instanceof Fn && f.n === 0 ? f.c() : R.call(f, []); } catch (e) { throw R.wrap(e, l); } },
    c1: (f, l, a) => { try { return f instanceof Fn && f.n === 1 ? f.c(a) : R.call(f, [a]); } catch (e) { throw R.wrap(e, l); } },
    c2: (f, l, a, b) => { try { return f instanceof Fn && f.n === 2 ? f.c(a, b) : R.call(f, [a, b]); } catch (e) { throw R.wrap(e, l); } },
    c3: (f, l, a, b, c) => { try { return f instanceof Fn && f.n === 3 ? f.c(a, b, c) : R.call(f, [a, b, c]); } catch (e) { throw R.wrap(e, l); } },
    cn: (f, l, args) => { try { return R.call(f, args); } catch (e) { throw R.wrap(e, l); } },
    m0: (o, k, l) => { const m = method(o, k, 0); return m ? guarded0(m, o, l) : H.c0(H.index(o, k, l), l); },
    m1: (o, k, l, a) => { const m = method(o, k, 1); if (!m) return H.c1(H.index(o, k, l), l, a); try { return m.c(o, a); } catch (e) { throw R.wrap(e, l); } },
    m2: (o, k, l, a, b) => { const m = method(o, k, 2); if (!m) return H.c2(H.index(o, k, l), l, a, b); try { return m.c(o, a, b); } catch (e) { throw R.wrap(e, l); } },
    mn: (o, k, l, args) => H.cn(H.index(o, k, l), l, args),
    b0: (f, l) => { try { return f.run(R) ?? null; } catch (e) { throw R.wrap(e, l); } },
    b1: (f, l, a) => { try { return f.run(R, a) ?? null; } catch (e) { throw R.wrap(e, l); } },
    b2: (f, l, a, b) => { try { return f.run(R, a, b) ?? null; } catch (e) { throw R.wrap(e, l); } },
    bn: (f, l, args) => { try { return f.run(R, ...args) ?? null; } catch (e) { throw R.wrap(e, l); } },
  };
  // A method called directly on an object, without making a separate function value first.
  const method = (o, k, n) => { if (!(o instanceof Instance) || o.fields.has(k)) return null; const m = o.cls.methods.get(k); return m?.n === n ? m : null; };
  const guarded0 = (m, o, l) => { try { return m.c(o); } catch (e) { throw R.wrap(e, l); } };
  return H;
}

class Interpreter {
  constructor({ lang = 'en', out = writeOut, filesDir = null, args = [], files = new Map(), allowNet = [], server = null, trust = null,
    maxTime = Infinity, maxMemory = 512, requestTime = 10, io = {} } = {}) {
    this.io = { readLine, readSecret, report: console.error, ...io }; this.debug = null; this.typeOf = typeOf;
    Object.assign(this, { lang, args, files, allowNet, server, trust, maxTime, maxMemory, requestTime });
    this.write = out; this.pending = '';
    this.filesDir = filesDir && fs.realpathSync(filesDir);
    this.modules = new Map(); this.fileNames = [null];
    this.constants = []; this.builtins = new Map();
    this.deadline = this.runDeadline = Infinity;
    this.fuel = { n: 0, slow: () => this.checkLimits() };
    this.helpers = makeHelpers(this);
    this.slots = [];
    this.globals = { vars: new Map(), pending: new Map(), parent: null, fn: {}, slot: () => `G[${this.slots.push(undefined) - 1}]` };
  }
  builtin = (name) => { if (!this.builtins.has(name)) this.builtins.set(name, new Builtin(name)); return this.builtins.get(name); };

  start() {
    this.runDeadline = this.deadline = this.maxTime === Infinity ? Infinity : Date.now() + this.maxTime * 1000;
    this.fuel.n = 0;
  }
  // Runs a whole program.
  run(ast) {
    this.start();
    try { compile(ast, { constants: this.constants, builtin: this.builtin, debug: this.debug !== null })(this.helpers, this.constants, this.slots); }
    catch (e) { throw this.wrap(e); }
    finally { this.flush(); }
  }
  // Runs one input of the interactive mode and returns its value.
  runLine(ast) {
    this.start();
    try { return compile(ast, { constants: this.constants, builtin: this.builtin, globals: this.globals })(this.helpers, this.constants, this.slots); }
    catch (e) { throw this.wrap(e); }
    finally {
      this.flush();
      // Forget names whose value was never computed because of an error.
      for (const [name, js] of this.globals.vars) if (this.slots[js.slice(2, -1)] === undefined) this.globals.vars.delete(name);
    }
  }
  // A module runs once; each importer gets its own table of the module's top-level names.
  module(id) {
    if (!this.modules.has(id)) {
      const file = this.fileNames.push(id) - 1;
      const depth = this.debug?.enter(id, file * LINES + 1);
      try { this.modules.set(id, compile(this.files.get(id).ast, { file, denied: this.files.get(id).denied, constants: this.constants, builtin: this.builtin, debug: this.debug !== null })(this.helpers, this.constants, this.slots)); }
      catch (e) { if (e instanceof FidelError) e.file ??= id; throw e; }
      finally { this.debug?.leave(depth); }
    }
    return new Map(this.modules.get(id)());
  }

  // Called regularly from every loop and function call of the program.
  checkLimits() {
    this.fuel.n = 50000;
    this.debug?.poll();
    const now = Date.now();
    if (this.pending && now - this.lastFlush > 50) this.flush();
    if (now > this.deadline) throw new FidelError('time');
    const limit = this.maxMemory * 2 ** 20;
    if (v8.getHeapStatistics().used_heap_size > limit) {
      collectGarbage(); // count only what the program still uses
      if (v8.getHeapStatistics().used_heap_size > limit * 0.9) throw new FidelError('memory');
    }
  }
  // Every operation that can make something big says how big first.
  alloc(items) {
    if (items > MAX_ITEMS) tooBig();
    if ((this.fuel.n -= items >> 3) < 0) this.checkLimits();
  }
  sized(s) {
    if (s.length > MAX_TEXT) tooBig();
    if ((this.fuel.n -= s.length >> 6) < 0) this.checkLimits();
    return s;
  }
  tick() { if (--this.fuel.n < 0) this.checkLimits(); }
  // indexOf, but never slow: JavaScript's own can take minutes on texts made to be hard to search,
  // and nothing can interrupt it. Large searches use the Knuth-Morris-Pratt method instead.
  find(s, what, from) {
    if (what.length < 32 || what.length * (s.length - from) < 1e7) return s.indexOf(what, from);
    if (this.tableOf !== what) {
      this.alloc(what.length);
      const table = new Int32Array(what.length);
      for (let i = 1, k = 0; i < what.length; i++) {
        this.tick();
        while (k && what.charCodeAt(i) !== what.charCodeAt(k)) k = table[k - 1];
        if (what.charCodeAt(i) === what.charCodeAt(k)) k++;
        table[i] = k;
      }
      this.table = table; this.tableOf = what;
    }
    for (let i = from, k = 0; i < s.length; i++) {
      this.tick();
      while (k && s.charCodeAt(i) !== what.charCodeAt(k)) k = this.table[k - 1];
      if (s.charCodeAt(i) === what.charCodeAt(k)) k++;
      if (k === what.length) return i - k + 1;
    }
    return -1;
  }

  // Printing is collected and written in larger pieces, which is much faster.
  out(s) {
    if (!this.pending) this.lastFlush = Date.now();
    this.pending += s;
    if (this.pending.length > 65536) this.flush();
  }
  flush() { const s = this.pending; this.pending = ''; if (s) this.write(s); }

  // Gives an error its position, and turns JavaScript's own limits into Fidel errors.
  wrap(e, position = 0) {
    if (!(e instanceof FidelError) && typeof e?.message === 'string') {
      if (e.message.includes('Maximum call stack')) e = new FidelError('depth');
      else if (e instanceof RangeError && (e.message.includes('Invalid') || e.message.includes('maximum size'))) e = new FidelError('memory');
    }
    if (e instanceof FidelError && !e.line && position) {
      e.line = position % LINES;
      e.file = this.fileNames[Math.floor(position / LINES)] ?? undefined;
    }
    if (this.debug && e instanceof FidelError) this.debug.failed(e);
    return e;
  }

  index(o, i) {
    if (o instanceof Instance) {
      if (o.fields.has(i)) return o.fields.get(i);
      const m = o.cls.methods.get(i);
      if (!m) throw new FidelError('key', [this.show(i)]);
      return new Fn((...a) => m.c(o, ...a), m.n, m.label);
    }
    if (o instanceof Map) { want(i, 'text'); if (!o.has(i)) throw new FidelError('key', [i]); return o.get(i); }
    const arr = typeof o === 'string' ? this.chars(o) : want(o, 'list');
    want(i, 'number');
    if (!Number.isInteger(i) || i < 0 || i >= arr.length) throw new FidelError('index', [i]);
    return arr[i];
  }
  // The letters of a text. The last one is remembered, so reading it letter by letter is fast.
  chars(s) {
    if (this.charsOf !== s) { this.alloc(s.length); this.charList = [...s]; this.charsOf = s; }
    return this.charList;
  }

  binary(op, a, b) {
    const ta = typeOf(a), tb = typeOf(b);
    if (ta === 'secret' || tb === 'secret' || ta === 'keys' || tb === 'keys') throw new FidelError('secret');
    if (op === '+' && (ta === 'text' || tb === 'text')) return this.sized(this.show(a) + this.show(b));
    if (op === '+' && ta === 'list' && tb === 'list') { this.alloc(a.length + b.length); return a.concat(b); }
    const ordered = '<><=>='.includes(op);
    if (ta !== tb || !(ta === 'number' || (ordered && ta === 'text'))) throw new FidelError('operator', [op, ta, tb]);
    switch (op) {
      case '<': return a < b; case '>': return a > b; case '<=': return a <= b; case '>=': return a >= b;
      case '+': return safe(a + b); case '-': return safe(a - b); case '*': return safe(a * b);
      default: if (b === 0) throw new FidelError('zero'); return safe(op === '/' ? a / b : a % b);
    }
  }
  equal(a, b) {
    this.tick();
    const t = typeOf(a), u = typeOf(b);
    if (t === 'secret' || t === 'keys' || u === 'secret' || u === 'keys') throw new FidelError('secret');
    if (t !== u) return false;
    if (t === 'list') return a.length === b.length && a.every((x, i) => this.equal(x, b[i]));
    if (t === 'map') return a.size === b.size && [...a].every(([k, v]) => b.has(k) && this.equal(v, b.get(k)));
    return a === b;
  }

  show(v, nested = false) {
    const am = this.lang === 'am';
    const items = (start, list, each, end) => {
      let s = start, first = true;
      for (const x of list) { this.tick(); s += (first ? '' : ', ') + each(x); first = false; if (s.length > MAX_TEXT) tooBig(); }
      return s + end;
    };
    switch (typeOf(v)) {
      case 'null': return wordFor('kw', 'null', this.lang);
      case 'bool': return wordFor('kw', String(v), this.lang);
      case 'text': return nested ? JSON.stringify(v) : v;
      case 'number': return String(v === 0 ? 0 : v);
      case 'list': return items('[', v, (x) => this.show(x, true), ']');
      case 'map': return items('{', v, ([k, x]) => `${JSON.stringify(v instanceof Message && am ? FIELDS[k]?.[1] ?? k : k)}: ${this.show(x, true)}`, '}');
      case 'class': return `<${v.label}>`;
      case 'object': return items(v.cls.label + '{', v.fields, ([k, x]) => `${k}: ${this.show(x, true)}`, '}');
      case 'function': return v instanceof Builtin ? `<${wordFor('builtin', v.name, this.lang)}>` : `<${v.label || (am ? 'ተግባር' : 'fn')}>`;
      default: return `<${typeName(typeOf(v), this.lang)} ••••••>`; // never prints the contents
    }
  }

  call(f, args) {
    if (f instanceof Fn) {
      if (args.length !== f.n) throw new FidelError('args', [f.n, args.length]);
      return f.c(...args);
    }
    if (f instanceof Builtin) {
      const [min, max] = ARITY[f.name];
      if (args.length < min || args.length > max) throw new FidelError('args', [min === max ? min : `${min}-${max === Infinity ? '…' : max}`, args.length]);
      return f.run(this, ...args) ?? null;
    }
    if (!(f instanceof Class)) want(f, 'function');
    if (args.length !== f.n) throw new FidelError('args', [f.n, args.length]);
    const o = new Instance(f);
    f.init(o, ...args);
    return o;
  }

  fetch(address, options = new Map()) {
    want(address, 'text');
    let url;
    try { url = new URL(address); } catch { throw new FidelError('https'); }
    if (url.protocol !== 'https:' || url.username || url.password) throw new FidelError('https');
    const port = url.port || '443', host = url.hostname;
    if (!this.allowNet.some((a) => a === `${host}:${port}` || (port === '443' && a === host))) throw new FidelError('net', [port === '443' ? host : url.host]);
    const o = new Message(want(options, 'map')), headers = headerList(o.get('headers'));
    const { body, type } = content(this, o.get('body') ?? null);
    if (body !== null && !headers.some(([k]) => k === 'content-type')) headers.push(['content-type', type]);
    if (body !== null) headers.push(['content-length', String(Buffer.byteLength(body))]);
    const seconds = o.has('timeout') ? want(o.get('timeout'), 'number') : 30;
    if (!(seconds > 0 && seconds <= 600)) throw new FidelError('numeral', [seconds]);
    const method = o.has('method') ? want(o.get('method'), 'text').toUpperCase() : body === null ? 'GET' : 'POST';
    this.network ??= new Network();
    this.network.send({ do: 'fetchUrl', url: url.href, method, headers, body, trust: this.trust, timeout: Math.max(1, Math.min(seconds * 1000, this.deadline - Date.now())) });
    this.flush();
    const { response, error } = this.network.wait(Infinity, 'response', 'error');
    if (Date.now() >= this.deadline) throw new FidelError('time');
    if (error) throw error === 'NOT_POST_QUANTUM' ? new FidelError('notpq', [url.host]) : new FidelError('connect', [url.host, error]);
    return new Message([['status', response.status], ['headers', headerMap(response.headers)], ['body', response.body]]);
  }

  // Runs until the program is stopped. A mistake while answering one visitor never stops the server.
  serve(port, handler) {
    whole(port); want(handler, 'function');
    const s = this.server;
    if (!s || s.port !== port) throw new FidelError('serve', [port]);
    this.network ??= new Network();
    this.network.send({ do: 'serve', host: s.host, portNumber: port, cert: s.cert, key: s.key });
    const { error } = this.network.wait(Infinity, 'listening', 'error');
    if (error) throw new FidelError('listen', [port, error]);
    this.out(`https://${s.host === '127.0.0.1' ? 'localhost' : s.host.includes(':') ? `[${s.host}]` : s.host}:${port}\n`);
    for (;;) {
      this.flush();
      const { request: q } = this.network.wait(this.debug ? Math.min(this.runDeadline, Date.now() + 100) : this.runDeadline, 'request');
      if (!q) { if (Date.now() >= this.runDeadline) throw new FidelError('time'); this.debug?.poll(); continue; }
      this.deadline = Math.min(this.runDeadline, Date.now() + this.requestTime * 1000);
      this.fuel.n = 0;
      let answer;
      try {
        const m = new Message([['method', q.method], ['path', q.path], ['query', new Map(q.query)], ['headers', headerMap(q.headers)], ['body', q.body]]);
        answer = this.answer(this.call(handler, [m]));
      } catch (e0) {
        const e = this.wrap(e0);
        if (Date.now() > this.runDeadline) throw e;
        this.io.report(e instanceof FidelError ? e.format(this.lang) : e); // details stay here, not with the visitor
        answer = { status: 500, headers: [['content-type', 'text/plain; charset=utf-8']], body: 'Error 500\n' };
      }
      this.deadline = this.runDeadline;
      this.network.send({ do: 'respond', id: q.id, ...answer });
    }
  }
  answer(v) {
    const m = v instanceof Message ? v : makeReply(v === null ? 204 : 200, v);
    const { body, type } = content(this, m.get('body') ?? null), headers = headerList(m.get('headers'));
    const status = whole(m.get('status'));
    if (status < 200 || status > 599) throw new FidelError('numeral', [status]);
    if (body !== null && !headers.some(([k]) => k === 'content-type')) headers.unshift(['content-type', m.has('type') ? (Object.hasOwn(MIME, want(m.get('type'), 'text')) ? MIME[m.get('type')] : m.get('type')) : type]);
    return { status, headers, body };
  }

  // Files are off by default, and limited to one folder (symlinks resolved) when allowed.
  file(name, use) {
    want(name, 'text');
    if (!this.filesDir) throw new FidelError('files');
    if (windows && specialName(name)) throw new FidelError('path', [name]);
    try {
      let full = path.resolve(this.filesDir, name);
      full = path.join(fs.realpathSync(path.dirname(full)), path.basename(full));
      if (fs.lstatSync(full, { throwIfNoEntry: false })?.isSymbolicLink()) throw new FidelError('path', [name]);
      const rel = path.relative(this.filesDir, full);
      if (!rel || rel === '..' || rel.startsWith('..' + path.sep) || path.isAbsolute(rel)) throw new FidelError('path', [name]);
      return use(full);
    } catch (e) { throw e instanceof FidelError ? e : new FidelError('io', [name, e.code ?? '?']); }
  }
}

const bytes = (v) => Buffer.from(v instanceof Secret ? v.reveal() : want(v, 'text'));
const text = (v) => want(v, 'text');
const whole = (v) => { want(v, 'number'); if (!Number.isSafeInteger(v)) throw new FidelError('numeral', [v]); return v; };

const MIME = { html: 'text/html; charset=utf-8', text: 'text/plain; charset=utf-8', json: 'application/json', css: 'text/css; charset=utf-8', js: 'text/javascript; charset=utf-8', svg: 'image/svg+xml' };
// Opens an ordinary file only. O_NOFOLLOW closes the gap in which a file could be swapped for a link after
// the check, and O_NONBLOCK with the type check keeps a pipe or device from hanging the program.
function withFile(p, flags, use) {
  const fd = fs.openSync(p, flags | fs.constants.O_NOFOLLOW | fs.constants.O_NONBLOCK, 0o666);
  try { if (!fs.fstatSync(fd).isFile()) throw new FidelError('path', [path.basename(p)]); return use(fd); } finally { fs.closeSync(fd); }
}
const headerMap = (list) => new Map(list.map(([k, v]) => [k, v]));
// Headers that decide where a message ends or goes are Fidel's job; a wrong one could smuggle requests.
const FRAMING = /^(host|connection|content-length|transfer-encoding|upgrade|expect|te|trailer)$/;
const headerList = (m) => (m == null ? [] : [...want(m, 'map')].map(([k, v]) => {
  if (FRAMING.test(k.toLowerCase())) throw new FidelError('header', [k]);
  return [k.toLowerCase(), Array.isArray(v) ? v.map(text) : String(typeof v === 'number' ? v : text(v))];
}));
// Text is sent as it is; lists, maps and objects become JSON.
const content = (r, v) => (v === null ? { body: null } : typeof v === 'string' ? { body: v, type: MIME.text } : { body: toJson(r, v), type: MIME.json });
const makeReply = (status, body = null, type) => new Message([['status', status], ['body', body], ['headers', new Map()], ...(type === undefined ? [] : [['type', type]])]);

const compare = (r, a, b) => (r.binary('<', a, b) ? -1 : r.binary('<', b, a) ? 1 : 0);
function toJson(r, v) {
  r.tick();
  const t = typeOf(v);
  if (t === 'secret' || t === 'keys') throw new FidelError('secret');
  if (t === 'function' || t === 'class') throw new FidelError('type', ['text', t]);
  if (t === 'object') return toJson(r, v.fields);
  if (t !== 'list' && t !== 'map') return JSON.stringify(v);
  let s = '';
  for (const x of v) {
    s += (s ? ',' : '') + (t === 'list' ? toJson(r, x) : JSON.stringify(x[0]) + ':' + toJson(r, x[1]));
    if (s.length > MAX_TEXT) tooBig();
  }
  return t === 'list' ? `[${s}]` : `{${s}}`;
}
// JSON.parse cannot be interrupted, so work out roughly how much memory the result needs first.
function roomForJson(r, s) {
  let bytes = s.length * 2;
  for (let i = 0; i < s.length; i++) {
    if ((i & 1023) === 0) r.tick();
    const c = s.charCodeAt(i);
    if (c === 0x7b) bytes += 300; else if (c === 0x5b) bytes += 80; else if (c === 0x2c) bytes += 24; else if (c === 0x3a) bytes += 60;
  }
  if (bytes > r.maxMemory * 2 ** 20) tooBig();
}
function fromJson(r, v) {
  r.tick();
  if (Array.isArray(v)) return v.map((x) => fromJson(r, x));
  if (v && typeof v === 'object') return new Map(Object.entries(v).map(([k, x]) => [k, fromJson(r, x)]));
  return typeof v === 'number' ? safe(v) : v;
}
// Seconds since 1970 -> [year, month, day] in the Ethiopian calendar, using Addis Ababa time (UTC+3).
function ethiopianDate(seconds) {
  const days = Math.floor((seconds + 3 * 3600) / 86400) + 2440588 - 1724221; // days since 1 Meskerem, year 1
  const cycle = Math.floor(days / 1461), r = days - cycle * 1461;
  const y = Math.min(Math.floor(r / 365), 3), d = r - y * 365;
  // Leap years are those where year % 4 == 3, the third of each cycle.
  const fix = y === 3 && d === 0 ? [2, 365] : y === 3 ? [3, d - 1] : [y, d];
  return [cycle * 4 + fix[0] + 1, Math.floor(fix[1] / 30) + 1, (fix[1] % 30) + 1];
}

// What each built-in does. The first argument is always the running interpreter.
const BUILTIN = {
  print: (r, ...a) => r.out(a.map((x) => r.show(x)).join(' ') + '\n'),
  ask: (r, q = '') => { r.out(r.show(q)); r.flush(); return r.io.readLine(); },
  length: (r, v) => (v instanceof Map ? v.size : typeof v === 'string' ? r.chars(v).length : want(v, 'list').length),
  range: (r, a, b) => {
    const [lo, hi] = b === undefined ? [0, whole(a)] : [whole(a), whole(b)];
    r.alloc(hi - lo);
    return Array.from({ length: Math.max(0, hi - lo) }, (_, i) => lo + i);
  },
  push: (r, l, v) => { if (want(l, 'list').length >= MAX_ITEMS) tooBig(); l.push(v); return l; },
  remove: (r, o, k) => { const v = r.index(typeof o === 'string' ? want(o, 'list') : o, k); if (o instanceof Map) o.delete(k); else o.splice(k, 1); return v; },
  has: (r, o, k) => (o instanceof Map ? o.has(text(k)) : typeof o === 'string' ? r.find(o, text(k), 0) >= 0 : want(o, 'list').some((x) => r.equal(x, k))),
  map_keys: (r, m) => { r.alloc(want(m, 'map').size); return [...m.keys()]; },
  split: (r, s, by) => { r.alloc(text(s).length); if (text(by) === '') return [...s];
    const out = []; let from = 0;
    for (let at; (at = r.find(s, by, from)) >= 0; from = at + by.length) { r.tick(); out.push(s.slice(from, at)); }
    out.push(s.slice(from));
    return out;
  },
  join: (r, l, by = '') => {
    let s = ''; text(by);
    want(l, 'list').forEach((x, i) => {
      if (x instanceof Secret || x instanceof pqc.Keys) throw new FidelError('secret');
      s += (i ? by : '') + r.show(x);
      r.tick(); if (s.length > MAX_TEXT) tooBig();
    });
    return s;
  },
  number: (r, v) => {
    if (typeof v === 'number') return v;
    const s = text(v).trim();
    if (!/^-?[0-9]+(\.[0-9]+)?$/.test(s)) throw new FidelError('numeral', [s]);
    return safe(Number(s));
  },
  text: (r, v) => r.show(v),
  type: (r, v) => typeName(typeOf(v), r.lang),
  round: (r, v) => Math.round(want(v, 'number')),
  floor: (r, v) => Math.floor(want(v, 'number')),
  random: (r, a, b) => { if (whole(b) < whole(a) || b === MAX || b - a >= 2 ** 48 - 1) throw new FidelError('numeral', [b]); return randomInt(a, b + 1); },
  geez: (r, v) => { if (whole(v) < 1) throw new FidelError('numeral', [v]); return toGeez(v); },
  error: (r, m) => { throw new FidelError('user', [r.show(m)]); },
  map: (r, l, f) => { r.alloc(want(l, 'list').length); return [...l].map((x) => r.call(f, [x])); },
  filter: (r, l, f) => { r.alloc(want(l, 'list').length); return [...l].filter((x) => want(r.call(f, [x]), 'bool')); },
  reduce: (r, l, start, f) => { r.alloc(want(l, 'list').length); return [...l].reduce((a, x) => r.call(f, [a, x]), start); },
  sort: (r, l, f) => { r.alloc(want(l, 'list').length * 4); return [...l].map((x) => [f === undefined ? x : r.call(f, [x]), x]).sort((a, b) => { r.tick(); return compare(r, a[0], b[0]); }).map((p) => p[1]); },
  reverse: (r, v) => { r.alloc(v?.length ?? 0); return (typeof v === 'string' ? [...v].reverse().join('') : [...want(v, 'list')].reverse()); },
  slice: (r, v, a, b) => { whole(a); if (b !== undefined) whole(b); r.alloc(v?.length ?? 0); return typeof v === 'string' ? [...v].slice(a, b).join('') : want(v, 'list').slice(a, b); },
  position: (r, v, x) => { const i = typeof v === 'string' ? r.find(v, text(x), 0) : want(v, 'list').findIndex((y) => r.equal(y, x)); return i < 0 ? null : typeof v === 'string' ? [...v.slice(0, i)].length : i; },
  replace: (r, s, a, b) => {
    text(b);
    let times = 0;
    if (text(a) === '') times = text(s).length + 1;
    else for (let at = 0; (at = r.find(text(s), a, at)) >= 0; at += a.length) { r.tick(); times++; }
    if (times === 0) return s;
    r.alloc(times);
    if (s.length + times * (b.length - a.length) > MAX_TEXT) tooBig(); // known before doing the work
    if (a.length < 32) return r.sized(s.replaceAll(a, () => b)); // too short to be slow
    const out = []; let from = 0;
    for (let at; (at = r.find(s, a, from)) >= 0; from = at + a.length) { r.tick(); out.push(s.slice(from, at)); }
    out.push(s.slice(from));
    return r.sized(out.join(b));
  },
  trim: (r, s) => text(s).trim(),
  upper: (r, s) => text(s).toUpperCase(),
  lower: (r, s) => text(s).toLowerCase(),
  sqrt: (r, n) => { if (want(n, 'number') < 0) throw new FidelError('numeral', [n]); return Math.sqrt(n); },
  power: (r, a, b) => safe(want(a, 'number') ** want(b, 'number')),
  abs: (r, n) => Math.abs(want(n, 'number')),
  to_json: (r, v) => toJson(r, v),
  from_json: (r, s) => { roomForJson(r, text(s)); let v; try { v = JSON.parse(s); } catch (e) { if (e instanceof SyntaxError) throw new FidelError('json'); throw e; } return fromJson(r, v); },
  now: () => Math.floor(Date.now() / 1000),
  ethiopian_date: (r, t) => ethiopianDate(t === undefined ? Date.now() / 1000 : want(t, 'number')),
  arguments: (r) => [...r.args],
  ask_secret: (r, q = '') => { r.flush(); return new Secret(r.io.readSecret(text(q))); },
  hash: (r, v) => pqc.hash(bytes(v)),
  new_keys: () => pqc.newKeys(),
  public_key: (r, k) => want(k, 'keys').publicText,
  encrypt: (r, v, pub) => pqc.encrypt(bytes(v), text(pub)),
  decrypt: (r, v, k) => pqc.decrypt(text(v), want(k, 'keys')).toString(),
  sign: (r, v, k) => pqc.sign(bytes(v), want(k, 'keys')),
  verify: (r, v, sig, pub) => pqc.verify(bytes(v), text(sig), text(pub)),
  lock: (r, v, pw) => pqc.lock(bytes(v), bytes(pw)),
  unlock: (r, v, pw) => pqc.unlock(text(v), bytes(pw)).toString(),
  secret: (r, v) => new Secret(text(v)),
  reveal: (r, v) => want(v, 'secret').reveal(),
  save_keys: (r, k, pw) => pqc.lock(want(k, 'keys').export(), bytes(pw), 'keys'),
  load_keys: (r, v, pw) => { const raw = pqc.unlock(text(v), bytes(pw), 'keys'); try { return pqc.importKeys(raw); } finally { raw.fill(0); } },
  read_file: (r, f) => r.file(f, (p) => withFile(p, fs.constants.O_RDONLY, (fd) => { if (fs.fstatSync(fd).size > MAX_TEXT) tooBig(); return r.sized(fs.readFileSync(fd, 'utf8')); })),
  serve: (r, port, f) => r.serve(port, f),
  reply: (r, status, body, type) => makeReply(whole(status), body, type),
  fetch: (r, url, o) => r.fetch(url, o),
  parse_form: (r, s) => new Map(new URLSearchParams(text(s))),
  escape_html: (r, v) => r.sized(r.show(v).replace(/[&<>"']/g, (ch) => `&#${ch.charCodeAt(0)};`)),
  write_file: (r, f, v) => r.file(f, (p) => { text(v); withFile(p, fs.constants.O_WRONLY | fs.constants.O_CREAT, (fd) => { fs.ftruncateSync(fd); fs.writeFileSync(fd, v); }); }),
};

return { typeOf, readLine, readSecret, writeOut, watchdog, Interpreter, ethiopianDate, BUILTIN };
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
// ---- web/engine.mjs
const M_engine = (() => {
// Runs Fidel programs in a browser, on a separate thread, with the same engine as the downloaded version.
//
// A browser cannot pause a program while someone types. So when a program asks a question, it is stopped, and
// once the answer is known it runs again from the start with the same answers, random numbers and time.
// What was already shown or saved is not repeated, so the person only sees it continue.
const { BUILTIN, Interpreter } = M_interpreter;
const { FidelError, wordFor } = M_languages;
const { detect } = M_lexer;
const { parse } = M_parser;

const MOST_OUTPUT = 300000, MOST_PUSHED = 2e6, MOST_SAVED = 1e6;
const send = (m) => self.postMessage(m);

// Programs cannot reach these anyway: this is a second line of defence.
for (const name of ['fetch', 'XMLHttpRequest', 'WebSocket', 'WebSocketStream', 'WebTransport', 'EventSource', 'importScripts', 'indexedDB', 'caches', 'BroadcastChannel', 'Worker'])
  if (name in self) Object.defineProperty(self, name, { value: undefined, configurable: false, writable: false });

class Question { constructor(secret) { this.secret = secret; } }
const stop = (en, am) => Object.defineProperty(new FidelError('package', [en, am]), 'fatal', { value: true }); // cannot be caught by the program

let job = null, turn = null; // the program, and this run of it
// The nth random number or time is the same in every run.
const same = (list, n, make) => { if (n === list.length) list.push(make()); return list[n]; };
self.fidelRandom = (low, high) => same(job.randoms, turn.random++, () => {
  const span = high - low, most = 2 ** 53 - (2 ** 53 % span), two = new Uint32Array(2);
  for (;;) { crypto.getRandomValues(two); const n = (two[0] & 0x1fffff) * 2 ** 32 + two[1]; if (n < most) return low + (n % span); }
});
const now = () => same(job.times, turn.time++, () => Date.now() / 1000);
self.fidelMemory = () => (turn.pushed > MOST_PUSHED ? Infinity : self.performance?.memory?.usedJSHeapSize ?? 0);

BUILTIN.now = () => Math.floor(now());
const date = BUILTIN.ethiopian_date;
BUILTIN.ethiopian_date = (r, t) => date(r, t === undefined ? now() : t);
const push = BUILTIN.push;
BUILTIN.push = (r, l, v) => { if (++turn.pushed > MOST_PUSHED) throw new FidelError('memory'); return push(r, l, v); };

// Files live in this browser only. The page keeps them.
const named = (name) => { if (typeof name !== 'string') throw new FidelError('type', ['text', 'number']); if (!name.trim() || name.length > 200) throw new FidelError('path', [name.slice(0, 200)]); return name; };
BUILTIN.read_file = (r, name) => { if (!turn.files.has(named(name))) throw new FidelError('io', [name, 'ENOENT']); return r.sized(turn.files.get(name)); };
BUILTIN.write_file = (r, name, text) => {
  named(name); if (typeof text !== 'string') throw new FidelError('type', ['text', r.typeOf(text)]);
  turn.files.set(name, text);
  let size = 0; for (const [n, t] of turn.files) size += n.length + t.length;
  if (size > MOST_SAVED) throw new FidelError('package', ['the files are too big to keep in the browser', 'ፋይሎቹ በአሳሹ ውስጥ ለማስቀመጥ በጣም ትልቅ ናቸው']);
  if (++turn.written > job.written) { job.written = turn.written; send({ job: job.id, save: [name, text] }); }
};
const absent = (en, am) => new FidelError('package', [`${en} works only in the downloaded version of Fidel`, `${am} የሚሠራው በወረደው ፊደል ብቻ ነው`]);
const DOWNLOAD_ONLY = ['hash', 'new_keys', 'public_key', 'encrypt', 'decrypt', 'sign', 'verify', 'lock', 'unlock', 'save_keys', 'load_keys', 'serve', 'fetch'];
for (const name of DOWNLOAD_ONLY) BUILTIN[name] = () => { throw absent(`'${wordFor('builtin', name, 'en')}'`, `'${wordFor('builtin', name, 'am')}'`); };

class WebInterpreter extends Interpreter {
  module() { throw absent("'use'", "'ተጠቀም'"); }
}

function run() {
  turn = { random: 0, time: 0, answer: 0, shown: 0, written: 0, pushed: 0, files: new Map(job.files) };
  const { id, lang } = job;
  const out = (s) => {
    const from = turn.shown; turn.shown += s.length;
    if (turn.shown > job.shown) { send({ job: id, out: s.slice(Math.max(0, job.shown - from)) }); job.shown = turn.shown; }
    if (turn.shown > MOST_OUTPUT) throw stop('stopped: the program showed too much', 'ቆሟል፦ ፕሮግራሙ ከመጠን በላይ ብዙ ነገር አሳይቷል');
  };
  const ask = (secret) => { if (turn.answer === job.answers.length) throw new Question(secret); return job.answers[turn.answer++]; };
  const io = {
    readLine: () => { const a = ask(false); echo(a ?? ''); return a; },
    readSecret: (question) => { out(question); const a = ask(true); echo(a === null ? '' : '••••••'); return a ?? ''; },
  };
  const echo = (s) => { out(s + '\n'); };
  try {
    const it = new WebInterpreter({ lang, out, io });
    it.run(parse(job.code));
    send({ job: id, done: true });
  } catch (e) {
    if (e instanceof Question) return send({ job: id, ask: true, secret: e.secret });
    if (!(e instanceof FidelError)) {
      const text = String(e?.message);
      if (/recursion|call stack/i.test(text)) e = new FidelError('depth');
      else if (/memory|allocation|invalid (array|string) length/i.test(text)) e = new FidelError('memory');
      else { console.error(e); e = new FidelError('package', ['Fidel itself had a problem; please report it', 'የፊደል የራሱ ችግር ነው፤ እባክዎ ያሳውቁን']); }
    }
    send({ job: id, error: e.format(lang), line: e.line || 0 });
  }
}

self.onmessage = ({ data }) => {
  if (data.run) {
    let lang = 'am';
    try { lang = detect(data.run.code); } catch { /* the mistake is reported when it runs */ }
    job = { ...data.run, lang, answers: [], randoms: [], times: [], shown: 0, written: 0 };
  } else job.answers.push(data.answer);
  run();
};

return {  };
})();
