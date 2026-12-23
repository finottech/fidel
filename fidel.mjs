#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import v8 from 'node:v8';
import { isSea } from 'node:sea';
import { parse } from './src/parser.mjs';
import { format } from './src/formatter.mjs';
import { generate } from './src/compiler.mjs';
import { detect, translate } from './src/lexer.mjs';
import { NEEDS, Project, create, fingerprint, isPackageName, pack } from './src/packages.mjs';
import { load, manifest } from './src/loader.mjs';
import { Interpreter, readLine, readSecret, watchdog, writeOut } from './src/interpreter.mjs';
import { FidelError, plain, reason } from './src/languages.mjs';
import { Debugger } from './src/debugger.mjs';
import { TerminalUI } from './src/debug-terminal.mjs';
import { EditorUI } from './src/debug-editor.mjs';
import { selfSigned } from './src/certificate.mjs';
import * as pqc from './src/pqc.mjs';
import { onlyOwner, windows } from './src/windows.mjs';

const HELP = `ፊደል · Fidel: code in Amharic or English, with post-quantum security

  fidel <file.fidel> [arguments]      run a program             (አሂድ)
      --trust <name.pub>              only run it if that key signed it
      --allow-files <folder>          let it read and write files in one folder
      --allow-net <host,host:port>    let it connect to these sites
      --allow-serve <port>            let it be a web server on this computer only
                                      (0.0.0.0:<port> lets other computers connect)
      --cert <file.crt>               the server's certificate; its key is <file.crt>.key
      --trust-cert <file.crt>         also accept this certificate when connecting
      --max-time <seconds>            stop the program after this long (default: no limit)
      --max-memory <MB>               stop it if it uses more memory (default: 512)
      --request-time <seconds>        most time for answering one web visitor (default: 10)
      --lang am|en                    language for messages
  fidel repl                          try code line by line     (ሞክር)
  fidel translate am|en <file>        switch a program's language (ተርጉም)
  fidel debug <file> [arguments]      pause and look inside     (ፈትሽ)
      --break <line>                  run to this line first
  fidel check <files>                 find mistakes without running (መርምር)
  fidel format <files>                tidy up the layout           (አስተካክል)
      --check                         only say which files need it
  fidel keygen <name>                 make name.key (password-locked) and name.pub
  fidel cert <name> <host>            make a post-quantum server certificate
      --browser                       make one that web browsers can read
  fidel sign <file> --key <name.key>  sign a program and all its modules

  Packages: signed code to share. These work on the current folder, or on --project <folder>.
  fidel add <file or https link>      install a package        (ጨምር)
      --from <author.pub>             accept only this author's signature
      --yes                           agree to the author and permissions without asking
  fidel remove <name>                 uninstall a package      (አስወግድ)
  fidel packages                      list what is installed   (ጥቅሎች)
  fidel new <folder> <name>           start your own package   (አዲስ)
  fidel pack <folder> --key <name.key>  sign it into one file  (አሽግ)
  fidel fingerprint <name.pub>        the short form of a key, to compare by phone or in person

  Options go before the file name. FIDEL_PASSWORD can supply the key password in scripts.
`;
const RUN = ['run', 'አሂድ'], COMMANDS = [...RUN, 'repl', 'ሞክር', 'translate', 'ተርጉም', 'debug', 'ፈትሽ', 'check', 'መርምር', 'format', 'አስተካክል', 'new', 'አዲስ', 'pack', 'አሽግ', 'add', 'ጨምር', 'remove', 'አስወግድ', 'packages', 'ጥቅሎች', 'fingerprint', 'keygen', 'cert', 'sign', 'help', '--help'];
const opts = {}, args = [];
let lang = 'en';
const quit = (msg) => { console.error(plain(String(msg))); process.exit(1); };

// The one-file program is built for the usual 8 MB stack. With less, deep recursion would crash instead of
// giving an error, and this cannot be changed once it runs. (The "fidel" script adapts by itself.)
if (isSea()) {
  process.report.excludeNetwork = true;
  if (process.report.getReport().userLimits?.stack_size_bytes?.soft < 8e6) quit('The stack limit here is too small for Fidel. Run this first: ulimit -s 8176\nእዚህ ያለው የ stack ገደብ ለፊደል በጣም ትንሽ ነው። መጀመሪያ ይህን ያስኬዱ፦ ulimit -s 8176');
}

try {
  const argv = process.argv.slice(2);
  for (let i = 0; i < argv.length; i++) {
    const isProgram = args.length > 0 && !COMMANDS.includes(args[0]) || args.length > 1 && [...RUN, 'debug', 'ፈትሽ'].includes(args[0]);
    if (isProgram || !argv[i].startsWith('--') || argv[i] === '--help') { args.push(argv[i]); continue; }
    if (['--browser', '--check', '--yes', '--editor'].includes(argv[i])) { opts[argv[i].slice(2)] = true; continue; }
    if (!['--trust', '--allow-files', '--allow-net', '--allow-serve', '--cert', '--trust-cert', '--from', '--project', '--break', '--max-time', '--max-memory', '--request-time', '--lang', '--key'].includes(argv[i])) quit(`Unknown option ${argv[i]}\n\n${HELP}`);
    if (argv[i + 1] === undefined) quit(`${argv[i]} needs a value`);
    opts[argv[i].slice(2)] = argv[++i];
  }
  if (opts.lang && !['am', 'en'].includes(opts.lang)) quit('--lang must be am or en');
  if (RUN.includes(args[0])) args.shift();
  const [cmd, a, b] = args;
  lang = opts.lang ?? (/^[\u1200-\u137f]/.test(cmd ?? '') ? 'am' : 'en'); // an Amharic command answers in Amharic

  if (!cmd || cmd === '--help' || cmd === 'help') console.log(HELP);
  else if (cmd === 'repl' || cmd === 'ሞክር') repl();
  else if (cmd === 'translate' || cmd === 'ተርጉም') {
    if (!['am', 'en'].includes(a) || !b) quit(HELP);
    process.stdout.write(translate(fs.readFileSync(b, 'utf8'), a));
  } else if (cmd === 'check' || cmd === 'መርምር') {
    if (!a) quit(HELP);
    forEachFile((f) => { for (const [id, m] of load(f).files) try { generate(m.ast, { denied: m.denied }); } catch (e) { e.file ??= id; throw e; } });
  } else if (cmd === 'format' || cmd === 'አስተካክል') {
    if (!a) quit(HELP);
    if (a === '-') writeOut(format(fs.readFileSync(0, 'utf8')));
    else forEachFile((f) => {
      const src = fs.readFileSync(f, 'utf8'), tidy = format(src);
      if (tidy === src) return;
      writeOut(f + '\n');
      if (opts.check) { process.exitCode = 1; return; }
      fs.writeFileSync(f, tidy);
      if (fs.existsSync(`${f}.sig`)) console.error(`${f}.sig no longer matches; sign the program again`);
    });
  } else if (cmd === 'debug' || cmd === 'ፈትሽ') {
    if (opts.editor) debugInEditor();
    else if (!a) quit(HELP);
    else debugInTerminal(a, args.slice(2));
  } else if (cmd === 'new' || cmd === 'አዲስ') {
    if (!a || !b) quit(HELP);
    create(a, b);
    writeOut(`${path.join(a, 'main.fidel')}\n${path.join(a, 'fidel.json')}\n`);
  } else if (cmd === 'pack' || cmd === 'አሽግ') {
    if (!a || !opts.key) quit(HELP);
    const { info, text, files, skipped } = pack(a, unlockKeys());
    const out = `${info.name}-${info.version}.fidelpkg`;
    fs.writeFileSync(out, text, { flag: 'wx' });
    writeOut(`${out}\n  ${say('files', 'ፋይሎች')}: ${files.join(', ')}\n${skipped.length ? `  ${say('left out', 'ያልተካተቱ')}: ${skipped.join(', ')}\n` : ''}`);
  } else if (cmd === 'add' || cmd === 'ጨምር') {
    if (!a) quit(HELP);
    const project = openProject(), text = /^https?:/i.test(a) ? download(a) : fs.readFileSync(a, 'utf8');
    const r = project.add(text, { agree, expected: opts.from ? fs.readFileSync(opts.from, 'utf8').trim() : null });
    const { name, version } = r.manifest;
    if (r.status === 'declined') quit(say('Nothing was installed.', 'ምንም አልተጫነም።'));
    writeOut({ same: say(`${name} ${version} is already installed`, `${name} ${version} አስቀድሞ ተጭኗል`), updated: say(`Updated ${name}: ${r.from} → ${version}`, `${name} ታድሷል፦ ${r.from} → ${version}`),
      added: say(`Added ${name} ${version}. To use it: use "${name}" as …`, `${name} ${version} ተጭኗል። ለመጠቀም፦ ተጠቀም "${name}" እንደ …`) }[r.status] + '\n');
  } else if (cmd === 'remove' || cmd === 'አስወግድ') {
    if (!a || !isPackageName(a)) quit(HELP);
    openProject().remove(a);
    writeOut(say(`Removed ${a}`, `${a} ተወግዷል`) + '\n');
  } else if (cmd === 'packages' || cmd === 'ጥቅሎች') {
    const project = openProject();
    for (const id of project.installed.keys()) {
      const { manifest: m, key } = project.get(id);
      writeOut(`${m.name} ${m.version}${m.description ? `  ${m.description}` : ''}\n  ${say('permissions', 'ፈቃዶች')}: ${m.needs.join(', ') || say('none', 'የለም')}\n  ${say('author', 'ደራሲ')}: ${key}\n${project.intact(id) ? '' : `  ${say('CHANGED since it was installed', 'ከተጫነ በኋላ ተቀይሯል')}\n`}`);
    }
  } else if (cmd === 'fingerprint') {
    if (!a) quit(HELP);
    writeOut(fingerprint(fs.readFileSync(a, 'utf8').trim()) + '\n');
  } else if (cmd === 'keygen') {
    if (!a) quit(HELP);
    const pw = newPassword([`${a}.key`, `${a}.pub`]), keys = pqc.newKeys();
    // "wx": never overwrite an existing key
    fs.writeFileSync(`${a}.key`, pqc.lock(keys.export(), Buffer.from(pw), 'keys') + '\n', { mode: 0o600, flag: 'wx' });
    onlyOwner(`${a}.key`);
    fs.writeFileSync(`${a}.pub`, keys.publicText + '\n', { flag: 'wx' });
    console.log(`${a}.key  (private, locked with your password: never share it)\n${a}.pub  (public: share it)`);
  } else if (cmd === 'cert') {
    if (!a || !b) quit(HELP);
    const pw = newPassword([`${a}.crt`, `${a}.crt.key`]);
    let made;
    try { made = selfSigned(b, { browser: opts.browser }); } catch (e) { quit(e.message); }
    fs.writeFileSync(`${a}.crt.key`, pqc.lock(Buffer.from(made.key), Buffer.from(pw), 'cert') + '\n', { mode: 0o600, flag: 'wx' });
    onlyOwner(`${a}.crt.key`);
    fs.writeFileSync(`${a}.crt`, made.cert, { flag: 'wx' });
    console.log(`${a}.crt      (public, valid for one year)\n${a}.crt.key  (private, locked with your password)`);
  } else if (cmd === 'sign') {
    if (!a || !opts.key) quit(HELP);
    const program = load(a), keys = unlockKeys();
    const sig = pqc.sign(manifest(program), keys, 'program');
    console.log('Signing: ' + [...program.files.keys()].join(', '));
    fs.writeFileSync(`${a}.sig`, sig + '\n');
    console.log(`${a}.sig`);
  } else {
    lang = opts.lang ?? detect(fs.readFileSync(cmd, 'utf8'));
    const program = load(cmd);
    checkTrust(cmd, program);
    const allowed = permissions();
    if (allowed.maxTime) watchdog(allowed.maxTime, new FidelError('time').format(windows ? 'en' : lang)); // its thread cannot show Amharic on Windows
    new Interpreter({ lang, ...allowed, args: args.slice(1), files: program.files }).run(program.files.get(program.id).ast);
  }
} catch (e) {
  if (e instanceof FidelError) quit((e.file ? e.file + ': ' : '') + e.format(lang));
  if (e.code && e.path) quit(`${e.path}: ${[...new Set([reason(e.code, 'en'), reason(e.code, 'am')])].join(' · ')}`);
  throw e;
}

function password(prompt) { return process.env.FIDEL_PASSWORD ?? readSecret(prompt); }

function say(en, am) { return lang === 'am' ? am : en; }
function unlockKeys() {
  const locked = fs.readFileSync(opts.key, 'utf8').trim();
  return pqc.importKeys(pqc.unlock(locked, Buffer.from(password('Key password: ')), 'keys'));
}
function openProject() { return new Project(fs.realpathSync.native(opts.project ?? '.')); }

// Downloads over post-quantum TLS. The signature, not the website, decides whether a package is accepted.
function download(address) {
  const trust = opts['trust-cert'] ? fs.readFileSync(opts['trust-cert'], 'utf8') : null;
  for (let i = 0; i < 4; i++) {
    if (!URL.canParse(address)) throw new FidelError('https');
    const url = new URL(address), r = new Interpreter({ lang, trust, allowNet: [`${url.hostname}:${url.port || 443}`] }).fetch(address);
    const next = r.get('headers').get('location');
    if (r.get('status') >= 300 && r.get('status') < 400 && next && URL.canParse(next, address)) { address = new URL(next, address).href; continue; }
    if (r.get('status') !== 200) throw new FidelError('connect', [url.host, r.get('status')]);
    return r.get('body');
  }
  throw new FidelError('connect', [address, 'too many redirects']);
}

function agree({ manifest: m, key, known, newNeeds }) {
  writeOut(`${m.name} ${m.version}${m.description ? `  ${m.description}` : ''}\n`);
  if (!known) writeOut(say(`\nYou have not used code from this author before. Their key is:\n  ${key}\nCheck it with the author by phone or in person. Anyone can make a key and use any name.\n`,
    `\nከዚህ ደራሲ ኮድ ከዚህ በፊት አልተጠቀሙም። ቁልፉ፦\n  ${key}\nከደራሲው ጋር በስልክ ወይም በአካል ያረጋግጡ። ማንም ሰው በማንኛውም ስም ቁልፍ መሥራት ይችላል።\n`));
  writeOut(newNeeds.length ? `\n${say('It asks for permission to:', 'የሚጠይቃቸው ፈቃዶች፦')}\n${newNeeds.map((n) => `  - ${NEEDS[n][lang]}\n`).join('')}` : `\n${say('It asks for no permissions.', 'ምንም ፈቃድ አይጠይቅም።')}\n`);
  if (opts.yes) return true;
  writeOut(say('\nInstall it? (yes/no) ', '\nይጫን? (አዎ/አይ) '));
  return ['y', 'yes', 'አዎ', 'አዎን'].includes((readLine() ?? '').trim().toLowerCase());
}

// Does the same to every file, reports the mistakes, and carries on with the rest.
function forEachFile(work) {
  for (const f of args.slice(1)) {
    try { lang = opts.lang ?? detect(fs.readFileSync(f, 'utf8')); work(f); }
    catch (e) {
      if (!(e instanceof FidelError)) throw e;
      console.error(`${e.file && e.file !== path.basename(f) ? e.file : f}: ${e.format(lang)}`);
      process.exitCode = 1;
    }
  }
}

function debugInTerminal(file, programArgs) {
  lang = opts.lang ?? detect(fs.readFileSync(file, 'utf8'));
  const program = load(file);
  checkTrust(file, program);
  const it = new Interpreter({ lang, ...permissions(), args: programArgs, files: program.files });
  const ui = new TerminalUI({ lang, write: writeOut, readLine }), d = new Debugger(it, program, ui);
  ui.debugger = d;
  if (opts.break === undefined) d.mode = 'step';
  else if (!/^\d+$/.test(opts.break) || d.setBreakpoint(program.id, Number(opts.break)) === null) quit(say('--break needs a line number where something happens', '--break የመስመር ቁጥር ይፈልጋል'));
  writeOut(say('Type h for help.', 'ለእርዳታ h ይጻፉ።') + '\n');
  it.run(program.files.get(program.id).ast);
  writeOut(say('The program finished.', 'ፕሮግራሙ አልቋል።') + '\n');
}

// The editor starts this and talks to it; see src/debug-editor.mjs.
function debugInEditor() {
  if (process.env.FIDEL_PASSWORD === undefined) password = () => { throw new Error('Set FIDEL_PASSWORD, or use "fidel debug" in the terminal, to debug a program that needs a password.'); };
  const ui = new EditorUI({ write: writeOut, start: (launch, self) => {
    lang = opts.lang ?? detect(fs.readFileSync(launch.program, 'utf8'));
    const program = load(launch.program);
    checkTrust(launch.program, program);
    const io = { readLine: () => self.readLine(), readSecret: () => { throw new FidelError('hiddeninput'); }, report: (e) => self.output(`${e}\n`, 'stderr') };
    const interpreter = new Interpreter({ lang, ...permissions(), args: (launch.args ?? []).map(String), files: program.files, io, out: (s) => self.output(s) });
    return { interpreter, program, lang };
  } });
  ui.run();
}

function checkTrust(file, program) {
  if (!opts.trust) return;
  const sig = fs.existsSync(`${file}.sig`) ? fs.readFileSync(`${file}.sig`, 'utf8').trim() : '';
  if (!pqc.verify(manifest(program), sig, fs.readFileSync(opts.trust, 'utf8').trim(), 'program')) throw new FidelError('signature');
}

// NIST SP 800-63B-4: at least 15 characters when a password is the only protection, any characters
// allowed, no rules about capitals or symbols, and well-known passwords refused.
function weakPassword(pw) {
  const all = [...pw], letters = pw.toLowerCase().replace(/[^\p{L}]/gu, '');
  return all.length < 15 || new Set(all).size < 6 || /^(.{1,20})\1+.{0,3}$/su.test(pw)
    || /^(password|passphrase|qwerty(uiop)?(asdfghjkl)?(zxcvbnm)?|abcdefghijklmnopqrstuvwxyz|letmein|iloveyou|administrator|welcome|fidel|ፊደል|የይለፍቃል)+$/u.test(letters) || '0123456789012345678901234567890'.includes(pw);
}
function newPassword(files) {
  for (const f of files) if (fs.existsSync(f)) quit(`${f} already exists; not overwriting it`);
  const pw = password('New password for this key: ');
  if (weakPassword(pw)) quit(say('Please use at least 15 characters, and not a repeated or very common one. Four or more random words work well.', 'እባክዎ ቢያንስ 15 ፊደላት ይጠቀሙ፤ ተደጋጋሚ ወይም በጣም የተለመደ አይሁን። አራት ወይም ከዚያ በላይ የዘፈቀደ ቃላት ጥሩ ናቸው።'));
  if (process.env.FIDEL_PASSWORD === undefined && password('Repeat password: ') !== pw) quit('The passwords do not match.');
  return pw;
}

function permissions() {
  const p = {
    filesDir: opts['allow-files'],
    allowNet: (opts['allow-net'] ?? '').toLowerCase().split(',').map((s) => s.trim()).filter(Boolean),
    trust: opts['trust-cert'] ? fs.readFileSync(opts['trust-cert'], 'utf8') : null,
  };
  for (const [name, key, min] of [['max-time', 'maxTime', 0.001], ['max-memory', 'maxMemory', 32], ['request-time', 'requestTime', 0.001]]) if (opts[name] !== undefined) {
    p[key] = Number(opts[name]);
    if (!(p[key] >= min && p[key] < 1e9)) quit(`--${name} must be a number, at least ${min}`);
  }
  const most = Math.floor(v8.getHeapStatistics().heap_size_limit / 2 ** 20 * 0.75);
  if (p.maxMemory > most) quit(`--max-memory can be at most ${most} here${isSea() ? '' : '. To raise that, set NODE_OPTIONS=--max-old-space-size=<MB>'}`);
  if (opts['allow-serve']) {
    const m = /^(?:(.+):)?(\d{1,5})$/.exec(opts['allow-serve']), port = Number(m?.[2]);
    if (!m || port < 1 || port > 65535) quit('--allow-serve needs a port such as 8443, or 0.0.0.0:8443');
    if (!opts.cert) quit('--allow-serve also needs --cert <file.crt>. Make one with: fidel cert <name> localhost');
    const cert = fs.readFileSync(opts.cert, 'utf8'), saved = fs.readFileSync(`${opts.cert}.key`, 'utf8').trim();
    const key = saved.startsWith('-----BEGIN') ? saved : pqc.unlock(saved, Buffer.from(password('Certificate password: ')), 'cert').toString();
    p.server = { host: m[1]?.replace(/^\[|\]$/g, '') ?? '127.0.0.1', port, cert, key };
  }
  return p;
}

function repl() {
  lang = opts.lang ?? 'am';
  const it = new Interpreter({ lang, ...permissions() });
  writeOut('ፊደል · Fidel   (Ctrl+D ለመውጣት / to exit)' + '\n');
  for (let buf = ''; ;) {
    writeOut(buf ? '... ' : 'ፊደል> ');
    const l = readLine();
    if (l === null) { writeOut('\n'); return; }
    buf += l + '\n';
    try {
      const ast = parse(buf);
      if (ast.some((s) => s.k === 'use')) throw new FidelError('outside', ['use']);
      buf = '';
      const v = it.runLine(ast);
      if (v !== null) writeOut(it.show(v, true) + '\n');
    } catch (e) {
      if (!(e instanceof FidelError)) throw e;
      if (e.incomplete && l !== '') continue;
      writeOut(e.format(lang) + '\n'); buf = '';
    }
  }
}
