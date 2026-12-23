// The debugger in the terminal.
import { FidelError } from './languages.mjs';

const COMMANDS = [
  ['next', ['next', 'n', 'ቀጣይ'], 'go to the next line', 'ወደ ቀጣዩ መስመር ሂድ'],
  ['step', ['step', 's', 'ግባ'], 'go into the function being called', 'ወደሚጠራው ተግባር ግባ'],
  ['out', ['out', 'o', 'ውጣ'], 'finish this function', 'ከዚህ ተግባር ውጣ'],
  ['continue', ['continue', 'c', 'ቀጥል'], 'run until the next breakpoint', 'እስከ ቀጣዩ ማቆሚያ ቀጥል'],
  ['break', ['break', 'b', 'ማቆሚያ'], 'pause at a line: b 12, b file.fidel:12, b 12 if x > 3', 'በመስመር ላይ አቁም፦ b 12 ወይም b 12 ከሆነ x > 3'],
  ['delete', ['delete', 'd', 'ሰርዝ'], 'remove a breakpoint: d 12', 'ማቆሚያ ሰርዝ፦ d 12'],
  ['vars', ['vars', 'v', 'ዋጋዎች'], 'show every value here', 'እዚህ ያሉትን ዋጋዎች አሳይ'],
  ['where', ['where', 'w', 'የት'], 'show which functions are running', 'የትኞቹ ተግባራት እየሠሩ እንደሆነ አሳይ'],
  ['list', ['list', 'l', 'ኮድ'], 'show the code around here', 'በዙሪያው ያለውን ኮድ አሳይ'],
  ['print', ['print', 'p', 'አሳይ'], 'work out anything: p x + 1 (or just type it)', 'ማንኛውንም አስላ፦ p x + 1'],
  ['quit', ['quit', 'q', 'ጨርስ'], 'stop the program', 'ፕሮግራሙን አቁም'],
  ['help', ['help', 'h', 'እርዳታ'], 'show this list', 'ይህን ዝርዝር አሳይ'],
];
const LOOKUP = new Map(COMMANDS.flatMap(([id, words]) => words.map((w) => [w, id])));

export class TerminalUI {
  constructor({ lang, write, readLine }) { Object.assign(this, { lang, write, readLine }); this.repeat = 'next'; }
  say(en, am) { return this.lang === 'am' ? am : en; }
  poll() {}

  stopped(reason, error) {
    const D = this.debugger, top = D.frames.at(-1);
    if (error) this.write(`${reason === 'condition' ? this.say('The breakpoint condition failed. ', 'የማቆሚያው ሁኔታ አልሠራም። ') : ''}${error.format(this.lang)}\n`);
    this.place(top);
    for (;;) {
      this.write(this.say('debug> ', 'ፍተሻ> '));
      const typed = this.readLine();
      if (typed === null) { this.write('\n'); process.exit(0); }
      const text = typed.trim(), [first] = text.split(/\s/, 1), rest = text.slice(first.length).trim();
      let id = text === '' ? this.repeat : LOOKUP.get(first);
      // "s + 1" is about a variable called s, not the step command.
      if (rest && !['break', 'delete', 'print'].includes(id)) id = undefined;
      try {
        switch (id) {
          case 'next': case 'step': case 'out': this.repeat = id === 'out' ? 'next' : id; return D.resume(id);
          case 'continue': return D.resume('run');
          case 'quit': process.exit(0);
          case 'break': this.breakpoint(rest, top); break;
          case 'delete': {
            const [file, line] = this.position(rest, top);
            const gone = D.breakpoints.get(file)?.delete(line);
            this.write(gone ? this.say(`Removed ${file}:${line}\n`, `${file}:${line} ተሰርዟል\n`) : this.say('There is no breakpoint there.\n', 'እዚያ ማቆሚያ የለም።\n')); break;
          }
          case 'vars': {
            const all = D.scopes(top).reverse().flat(); // the nearest names come last, next to the prompt
            for (const [n, v] of all) if (!['function', 'class'].includes(D.R.typeOf(v))) this.write(`  ${n} = ${D.brief(v)}\n`);
            break;
          }
          case 'where':
            [...D.frames].reverse().slice(0, 30).forEach((f) => this.write(`  ${f.label === null ? this.say('main program', 'ዋና ፕሮግራም') : f.label || this.say('(function)', '(ተግባር)')}  ${D.file(f.pos)}:${f.pos % 1e7}\n`));
            if (D.frames.length > 30) this.write(`  … (${D.frames.length})\n`);
            break;
          case 'list': this.code(top, 5); break;
          case 'help':
            for (const [, words, en, am] of COMMANDS) this.write(`  ${words.join(', ').padEnd(24)} ${this.say(en, am)}\n`);
            this.write(this.say('  Enter repeats the last step.\n', '  Enter የመጨረሻውን እርምጃ ይደግማል።\n')); break;
          default: {
            const v = D.evaluate(id === 'print' ? rest : text, top);
            D.R.flush();
            this.write(D.brief(v) + '\n');
          }
        }
      } catch (e) {
        if (!(e instanceof FidelError)) throw e;
        e.line = 0; this.write(e.format(this.lang) + '\n');
      }
    }
  }
  place(f) { this.write(`${this.debugger.file(f.pos)}:${f.pos % 1e7}\n`); this.code(f, 1); }
  code(f, around) {
    const D = this.debugger, file = D.file(f.pos), line = f.pos % 1e7, count = D.program.files.get(file).bytes.toString().split('\n').length;
    for (let l = Math.max(1, line - around); l <= Math.min(count, line + around); l++)
      this.write(`${l === line ? '→' : ' '}${D.breakpoints.get(file)?.has(l) ? '●' : ' '}${String(l).padStart(4)}  ${D.source(file, l)}\n`);
  }
  position(text, top) {
    const m = /^(?:(.+):)?(\d+)$/.exec(text.trim());
    if (!m) throw new FidelError('usage', ['b 12']);
    const file = m[1] ?? this.debugger.file(top.pos);
    if (!this.debugger.program.files.has(file)) throw new FidelError('io', [file, 'not part of this program']);
    return [file, Number(m[2])];
  }
  breakpoint(text, top) {
    const D = this.debugger;
    if (!text) {
      for (const [file, lines] of D.breakpoints) for (const [l, c] of lines) this.write(`  ${file}:${l}${c === null ? '' : `  ${this.say('if', 'ከሆነ')} ${c}`}\n`);
      return;
    }
    const m = /^(\S+)(?:\s+(?:if|ከሆነ)\s+(.+))?$/.exec(text);
    if (!m) throw new FidelError('usage', ['b 12 if x > 3']);
    const [file, line] = this.position(m[1], top), at = D.setBreakpoint(file, line, m[2] ?? null);
    this.write(at === null ? this.say('Nothing happens after that line.\n', 'ከዚያ መስመር በኋላ ምንም የለም።\n') : this.say(`Will pause at ${file}:${at}\n`, `${file}:${at} ላይ ይቆማል\n`));
  }
}
