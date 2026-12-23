import { lex } from './lexer.mjs';
import { FidelError } from './languages.mjs';

const LEVELS = [['or'], ['and'], ['==', '!='], ['<', '>', '<=', '>='], ['+', '-'], ['*', '/', '%']];

// { self: true } allows "self" anywhere, for expressions typed into the debugger.
export function parse(src, { self = false } = {}) {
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
