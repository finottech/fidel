// The two spoken languages of Fidel. Every row is: canonical name -> [English, Amharic, ...extra Amharic spellings].
// Both languages are always active, so one program can even mix them.
export const KEYWORDS = {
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

export const BUILTINS = {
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
export const ARITY = {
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
export const FIELDS = {
  method: ['method', 'ዘዴ'], path: ['path', 'መንገድ'], query: ['query', 'መጠይቅ'], headers: ['headers', 'ራስጌዎች'],
  body: ['body', 'ይዘት'], status: ['status', 'ሁኔታ'], type: ['type', 'ዓይነት'], timeout: ['timeout', 'የጊዜ_ገደብ'],
};

// Amharic has letters that sound the same (ሀ/ሐ/ኀ, ሰ/ሠ, አ/ዐ, ጸ/ፀ), and people spell the same word
// with any of them. Names are compared after folding these together, which also stops
// two look-alike or sound-alike names from meaning different things.
const SERIES = { 0x1210: 0x1200, 0x1280: 0x1200, 0x1220: 0x1230, 0x12d0: 0x12a0, 0x1340: 0x1338 };
export function fold(name) {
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

export const LOOKUP = new Map();
for (const [kind, table] of [['kw', KEYWORDS], ['builtin', BUILTINS]])
  for (const [canon, words] of Object.entries(table))
    for (const w of words) {
      const k = fold(w);
      if (LOOKUP.has(k)) throw new Error(`duplicate word in language table: ${w}`);
      LOOKUP.set(k, { kind, canon });
    }

const FIELD_LOOKUP = new Map(Object.entries(FIELDS).flatMap(([k, ws]) => ws.map((w) => [fold(w), k])));
export const fieldName = (w) => FIELD_LOOKUP.get(fold(w)) ?? w;

export const wordFor = (kind, canon, lang) =>
  (kind === 'kw' ? KEYWORDS : BUILTINS)[canon][lang === 'am' ? 1 : 0];

const TYPES = {
  number: 'ቁጥር', text: 'ጽሑፍ', bool: 'እውነት/ሐሰት', null: 'ባዶ', list: 'ዝርዝር',
  map: 'መዝገብ', function: 'ተግባር', secret: 'ምስጢር', keys: 'ቁልፎች', object: 'ነገር', class: 'ክፍል',
};
export const typeName = (t, lang) => (lang === 'am' ? TYPES[t] : t);

const T = (x, l) => typeName(x, l);
// What the parser names in "expected … but found …": a phrase, or a word of the language in quotes.
const PHRASES = { 'end of line': 'የመስመር መጨረሻ', 'end of program': 'የፕሮግራሙ መጨረሻ', 'a name': 'ስም', 'a value': 'ዋጋ', 'a key': 'መለያ', 'a file name in quotes': 'በጥቅስ ውስጥ ያለ የፋይል ስም' };
const inAmharic = (s) => PHRASES[s] ?? s.replace(/^'(\w+)'$/, (all, w) => (Object.hasOwn(KEYWORDS, w) ? `'${KEYWORDS[w][1]}'` : all));
const REASONS = { ENOENT: ['not found', 'አልተገኘም'], EACCES: ['no permission', 'ፈቃድ የለም'], EPERM: ['no permission', 'ፈቃድ የለም'], EISDIR: ['it is a folder', 'ማህደር ነው'] };
export const reason = (code, lang) => REASONS[code]?.[lang === 'am' ? 1 : 0] ?? code;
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
export const plain = (s) => s.replace(CONTROLS, (c) => '\\u' + c.charCodeAt(0).toString(16).padStart(4, '0'));

export class FidelError extends Error {
  constructor(code, args = [], line = 0) { super(code); this.code = code; this.args = args; this.line = line; }
  get fatal() { return this.code === 'time' || this.code === 'memory'; }
  text(lang) { return MESSAGES[this.code][lang === 'am' ? 1 : 0](...this.args); }
  format(lang) {
    const where = this.line ? (lang === 'am' ? ` (መስመር ${this.line})` : ` (line ${this.line})`) : '';
    return plain(`${lang === 'am' ? 'ስህተት' : 'Error'}${where}: ${this.text(lang)}`).replace(/\n/g, '\\n'); // always one line
  }
}
