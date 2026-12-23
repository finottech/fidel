// Turns a parsed Fidel program into JavaScript, which Node then optimizes.
//
// Safety rule: nothing the programmer wrote is ever copied into the generated code. Names become
// v0, v1, ...; every piece of text goes into the constant table K and is referred to by number.
// So the output is only fixed templates and numbers, and checkGenerated() refuses anything else.
import { ARITY, FidelError } from './languages.mjs';

export const LINES = 1e7; // a position is fileNumber * LINES + line
const HELPERS = ['F', 'Fn', 'cond', 'unset', 'neg', 'mkmap', 'index', 'setIndex', 'updateIndex', 'iter', 'int', 'add', 'sub', 'mul', 'div', 'mod',
  'eq', 'lt', 'gt', 'le', 'ge', 'c0', 'c1', 'c2', 'c3', 'cn', 'm0', 'm1', 'm2', 'mn', 'b0', 'b1', 'b2', 'bn', 'mkclass', 'field', 'caught', 'use', 'dbg', 'enter', 'leave', 'trying'];
const BIN = { '+': 'add', '-': 'sub', '*': 'mul', '/': 'div', '%': 'mod', '==': 'eq', '<': 'lt', '>': 'gt', '<=': 'le', '>=': 'ge' };
const TICK = 'if(--F.n<0)F.slow();'; // in every loop and function: lets limits stop the program

// "globals" (only for the interactive mode) keeps top-level names between inputs.
export const compile = (ast, options) => new Function('H', 'K', 'G', `"use strict";const {${HELPERS}}=H;${generate(ast, options)}`);

export function generate(ast, { file = 0, constants = [], builtin = (name) => name, globals = null, denied = null, debug = false, stops = [] } = {}) {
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
export function checkGenerated(code) {
  if (/[^A-Za-z0-9_{}()[\];,.=<>!&|+\- ]/.test(code)) throw new Error('compiler safety check failed');
  for (const [w] of code.matchAll(/[A-Za-z0-9_]+/g))
    if (!WORDS.has(w) && !/^(v[0-9]+|[0-9]+e?)$/.test(w)) throw new Error('compiler safety check failed: ' + w);
}
