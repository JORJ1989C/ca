/* TI-Nspire CX II-style handheld, written for this museum. Typed input with its own
   expression language (multi-letter variables, Define f(x)=…, :=, lists, nSolve, nDeriv,
   nInt, seq…), a Home screen with Scratchpad, and documents made of pages:
   Calculator, Graphs, Lists & Spreadsheet, Notes and Python. */
(function (root) {
  const isNode = typeof module !== 'undefined' && module.exports;
  const CasioG = isNode ? require('./engine-casiog2.js').CasioG : root.CasioG;
  const Ti84 = isNode ? require('./engine-cabri.js').Ti84 : root.Ti84;
  const Pro = isNode ? require('./engine-pro.js').Pro : root.Pro;
  const store = {
    get(k) { try { const v = root.localStorage && root.localStorage.getItem(k); return v ? JSON.parse(v) : null; } catch (e) { return null; } },
    set(k, v) { try { if (root.localStorage) root.localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* storage unavailable */ } },
  };
  class NErr extends Error {}
  const nerr = (m) => { throw new NErr(m); };
  const COLORS = [[20, 60, 220], [210, 30, 30], [0, 140, 60], [190, 0, 190], [230, 120, 0], [0, 150, 200], [90, 90, 90]];

  /* ================= expression language ================= */
  const OPS2 = [':=', '≠', '≤', '≥', '<=', '>=', '/=', '→', '²', '√', 'π', '∞', '·', '×', '÷', '−'];
  function lexN(s) {
    const T = []; let i = 0;
    while (i < s.length) {
      const c = s[i], rest = s.slice(i); let m;
      if (/\s/.test(c)) { i++; continue; }
      if ((m = /^(\d+\.?\d*|\.\d+)(?:[eE](-?\d+))?/.exec(rest))) { T.push({ t: 'n', v: Number(m[0]) }); i += m[0].length; continue; }
      if ((m = /^[A-Za-zθ_][A-Za-z0-9θ_]*/.exec(rest))) { T.push({ t: 'id', v: m[0] }); i += m[0].length; continue; }
      if (c === '"') { const j = s.indexOf('"', i + 1); T.push({ t: 's', v: s.slice(i + 1, j < 0 ? s.length : j) }); i = j < 0 ? s.length : j + 1; continue; }
      const op = OPS2.find((o) => rest.startsWith(o));
      if (op) { T.push({ t: 'o', v: { '<=': '≤', '>=': '≥', '/=': '≠', '·': '*', '×': '*', '÷': '/', '−': '-' }[op] || op }); i += op.length; continue; }
      if ('+-*/^()[]{},=<>!|'.includes(c)) { T.push({ t: 'o', v: c }); i++; continue; }
      nerr('Syntax error');
    }
    return T;
  }
  function parseN(src) {
    const T = lexN(src); let i = 0;
    const is = (v) => T[i] && T[i].t === 'o' && T[i].v === v, isId = (v) => T[i] && T[i].t === 'id' && T[i].v.toLowerCase() === v;
    const eat = (v) => { if (!is(v)) nerr('Syntax error'); i++; };
    const expr = () => store_();
    const store_ = () => { let a = or(); if (is('→')) { i++; const nm = T[i++]; if (!nm || nm.t !== 'id') nerr('Syntax error'); return { k: 'sto', name: nm.v.toLowerCase(), e: a }; } return a; };
    const or = () => { let a = and(); while (isId('or') || isId('xor')) { const op = T[i++].v.toLowerCase(); a = { k: 'bin', op, a, b: and() }; } return a; };
    const and = () => { let a = not(); while (isId('and')) { i++; a = { k: 'bin', op: 'and', a, b: not() }; } return a; };
    const not = () => (isId('not') ? (i++, { k: 'un', op: 'not', a: not() }) : rel());
    const rel = () => { let a = add(); while (T[i] && T[i].t === 'o' && ['=', '≠', '<', '>', '≤', '≥'].includes(T[i].v)) { const op = T[i++].v; a = { k: 'bin', op, a, b: add() }; } return a; };
    const add = () => { let a = mul(); while (is('+') || is('-')) { const op = T[i++].v; a = { k: 'bin', op, a, b: mul() }; } return a; };
    const starts = () => { const t = T[i]; return t && (t.t === 'n' || (t.t === 'id' && !['and', 'or', 'xor', 'not'].includes(t.v.toLowerCase())) || (t.t === 'o' && ['(', '{', '√', 'π'].includes(t.v))); };
    const mul = () => { let a = neg(); for (;;) { if (is('*') || is('/')) { const op = T[i++].v; a = { k: 'bin', op, a, b: neg() }; } else if (starts()) a = { k: 'bin', op: '*', a, b: pow() }; else return a; } };
    const neg = () => (is('-') ? (i++, { k: 'un', op: '-', a: neg() }) : is('+') ? (i++, neg()) : pow());
    const pow = () => { const a = post(); if (is('^')) { i++; return { k: 'bin', op: '^', a, b: neg() }; } return a; };
    const post = () => { let a = atom(); for (;;) { if (is('!')) { i++; a = { k: 'call', f: 'factorial', args: [a] }; } else if (is('²')) { i++; a = { k: 'bin', op: '^', a, b: { k: 'num', v: 2 } }; } else if (is('[')) { i++; const ix = expr(); eat(']'); a = { k: 'idx', a, i: ix }; } else return a; } };
    const atom = () => {
      const t = T[i++]; if (!t) nerr('Syntax error');
      if (t.t === 'n') return { k: 'num', v: t.v };
      if (t.t === 's') return { k: 'str', v: t.v };
      if (t.t === 'o' && t.v === '(') { const a = expr(); if (is(')')) i++; return a; }
      if (t.t === 'o' && t.v === '{') { const items = []; if (!is('}')) { items.push(expr()); while (is(',')) { i++; items.push(expr()); } } eat('}'); return { k: 'list', items }; }
      if (t.t === 'o' && t.v === '√') { const a = is('(') ? (i++, (() => { const e = expr(); if (is(')')) i++; return e; })()) : pow(); return { k: 'call', f: 'sqrt', args: [a] }; }
      if (t.t === 'o' && t.v === 'π') return { k: 'num', v: Math.PI };
      if (t.t === 'o' && t.v === '∞') return { k: 'num', v: Infinity };
      if (t.t === 'o' && t.v === '|') { const a = expr(); eat('|'); return { k: 'call', f: 'abs', args: [a] }; }
      if (t.t === 'id') {
        const name = t.v.toLowerCase();
        if (is('(')) { i++; const args = []; if (!is(')')) { args.push(expr()); while (is(',')) { i++; args.push(expr()); } } if (is(')')) i++; return { k: 'call', f: name, args }; }
        return { k: 'var', name };
      }
      nerr('Syntax error');
    };
    // statements
    if (T.length && T[0].t === 'id' && T[0].v.toLowerCase() === 'define') {
      i = 1; const nm = T[i++]; if (!nm || nm.t !== 'id') nerr('Syntax error');
      let params = null;
      if (is('(')) { i++; params = []; if (!is(')')) { params.push(T[i++].v.toLowerCase()); while (is(',')) { i++; params.push(T[i++].v.toLowerCase()); } } eat(')'); }
      eat('='); const body = expr(); if (i < T.length) nerr('Syntax error');
      return { k: 'define', name: nm.v.toLowerCase(), params, body };
    }
    if (T.length && T[0].t === 'id' && T[0].v.toLowerCase() === 'delvar') return { k: 'delvar', names: T.slice(1).filter((x) => x.t === 'id').map((x) => x.v.toLowerCase()) };
    if (T.length > 2 && T[0].t === 'id' && T[1].t === 'o' && T[1].v === ':=') { i = 2; const e = expr(); if (i < T.length) nerr('Syntax error'); return { k: 'sto', name: T[0].v.toLowerCase(), e }; }
    if (T.length > 4 && T[0].t === 'id' && T[1].v === '(' && T.findIndex((x) => x.t === 'o' && x.v === ':=') > 0) {
      const j = T.findIndex((x) => x.t === 'o' && x.v === ':='); const ps = T.slice(2, j - 1).filter((x) => x.t === 'id').map((x) => x.v.toLowerCase()); i = j + 1; const body = expr();
      return { k: 'define', name: T[0].v.toLowerCase(), params: ps, body };
    }
    const e = expr(); if (i < T.length) nerr('Syntax error'); return e;
  }
  const isList = Array.isArray;
  function factorStr(n) {
    if (!Number.isInteger(n) || Math.abs(n) < 2 || Math.abs(n) > 1e15) return String(n);
    const out = []; let m = Math.abs(n);
    for (let p = 2; p * p <= m; p++) { let e = 0; while (m % p === 0) { m /= p; e++; } if (e) out.push(e > 1 ? p + '^' + e : String(p)); }
    if (m > 1) out.push(String(m));
    return (n < 0 ? '-' : '') + out.join('·');
  }
  class Env {
    constructor(host) { this.host = host; this.vars = new Map(); this.fns = new Map(); this.angle = 'rad'; }
    get(name, local) {
      if (local && local.has(name)) return local.get(name);
      if (this.vars.has(name)) return this.vars.get(name);
      if (name === 'e') return Math.E; if (name === 'i') nerr('Non-real result');
      const ref = this.host && this.host.cellRef && this.host.cellRef(name); if (ref !== undefined) return ref;
      nerr('Variable is not defined: ' + name);
    }
    ev(n, local) {
      const ev = (x) => this.ev(x, local), num = (x) => { const v = ev(x); if (typeof v !== 'number') nerr('Argument error'); return v; };
      switch (n.k) {
        case 'num': return n.v;
        case 'str': return n.v;
        case 'var': return this.get(n.name, local);
        case 'list': return n.items.map(ev);
        case 'idx': { const L = ev(n.a), k = num(n.i); if (!isList(L) || !L[k - 1] && L[k - 1] !== 0) nerr('Index error'); return L[k - 1]; }
        case 'sto': { const v = ev(n.e); this.vars.set(n.name, v); return v; }
        case 'un': { const a = ev(n.a); return n.op === '-' ? this.map1(a, (x) => -x) : this.map1(a, (x) => +!x); }
        case 'bin': {
          const a = ev(n.a), b = ev(n.b);
          if ((typeof a === 'string' || typeof b === 'string') && (n.op === '+' || n.op === '=' || n.op === '≠')) { const S = (v) => (typeof v === 'string' ? v : fmtN(v)); return n.op === '+' ? S(a) + S(b) : +((S(a) === S(b)) === (n.op === '='));; }
          const f = { '+': (x, y) => x + y, '-': (x, y) => x - y, '*': (x, y) => x * y, '/': (x, y) => { if (y === 0) nerr('Division by zero'); return x / y; }, '^': (x, y) => { const r = Math.pow(x, y); if (isNaN(r)) nerr('Non-real result'); return r; },
            '=': (x, y) => +(Math.abs(x - y) < 1e-12 * Math.max(1, Math.abs(x))), '≠': (x, y) => +(Math.abs(x - y) >= 1e-12), '<': (x, y) => +(x < y), '>': (x, y) => +(x > y), '≤': (x, y) => +(x <= y), '≥': (x, y) => +(x >= y),
            and: (x, y) => +(!!x && !!y), or: (x, y) => +(!!x || !!y), xor: (x, y) => +(!!x !== !!y) }[n.op];
          return this.map2(a, b, f);
        }
        case 'call': return this.call(n.f, n.args, local);
      }
      nerr('Syntax error');
    }
    map1(a, f) { return isList(a) ? a.map((x) => this.map1(x, f)) : f(a); }
    map2(a, b, f) {
      if (isList(a) && isList(b)) { if (a.length !== b.length) nerr('Dimension error'); return a.map((x, k) => this.map2(x, b[k], f)); }
      if (isList(a)) return a.map((x) => this.map2(x, b, f));
      if (isList(b)) return b.map((y) => this.map2(a, y, f));
      if (typeof a !== 'number' || typeof b !== 'number') nerr('Data type error');
      return f(a, b);
    }
    bind(expr, v, x, local) { const L = new Map(local || []); L.set(v, x); return this.ev(expr, L); }
    call(f, args, local) {
      const ev = (x) => this.ev(x, local), num = (x) => { const v = ev(x); if (typeof v !== 'number') nerr('Argument error'); return v; };
      if (this.host && this.host.userCall && !this.fns.has(f)) { const r = this.host.userCall(f, args.map(ev)); if (r !== undefined) return r; }
      if (this.fns.has(f)) { const fn = this.fns.get(f); if (args.length !== fn.params.length) nerr('Argument error'); const L = new Map(); fn.params.forEach((p, k) => L.set(p, ev(args[k]))); return this.ev(fn.body, L); }
      const deg = this.angle === 'deg' ? Math.PI / 180 : 1, m = (g) => this.map1(ev(args[0]), g);
      const varOf = (k) => { const a = args[k]; if (!a || a.k !== 'var') nerr('Argument error'); return a.name; };
      const eqFn = (e) => (e.k === 'bin' && e.op === '=' ? (x, v) => this.bind(e.a, v, x, local) - this.bind(e.b, v, x, local) : (x, v) => this.bind(e, v, x, local));
      switch (f) {
        case 'sin': return m((x) => Math.sin(x * deg)); case 'cos': return m((x) => Math.cos(x * deg)); case 'tan': return m((x) => Math.tan(x * deg));
        case 'arcsin': case 'asin': return m((x) => Math.asin(x) / deg); case 'arccos': case 'acos': return m((x) => Math.acos(x) / deg); case 'arctan': case 'atan': return m((x) => Math.atan(x) / deg);
        case 'sinh': return m(Math.sinh); case 'cosh': return m(Math.cosh); case 'tanh': return m(Math.tanh);
        case 'ln': return m((x) => { if (x <= 0) nerr('Domain error'); return Math.log(x); });
        case 'log': return args.length > 1 ? Math.log(num(args[0])) / Math.log(num(args[1])) : m((x) => { if (x <= 0) nerr('Domain error'); return Math.log10(x); });
        case 'exp': return m(Math.exp);
        case 'sqrt': return m((x) => { if (x < 0) nerr('Non-real result'); return Math.sqrt(x); });
        case 'root': return Math.pow(num(args[0]), 1 / num(args[1]));
        case 'abs': return m(Math.abs); case 'floor': return m(Math.floor); case 'ceiling': return m(Math.ceil); case 'int': return m(Math.floor); case 'ipart': return m(Math.trunc); case 'fpart': return m((x) => x - Math.trunc(x));
        case 'round': { const d = args[1] ? num(args[1]) : 0; return m((x) => Math.round(x * 10 ** d) / 10 ** d); }
        case 'mod': { const a = num(args[0]), b = num(args[1]); return b ? a - b * Math.floor(a / b) : a; }
        case 'gcd': { let a = Math.abs(num(args[0])), b = Math.abs(num(args[1])); while (b) [a, b] = [b, a % b]; return a; }
        case 'lcm': { const a = num(args[0]), b = num(args[1]); let x = Math.abs(a), y = Math.abs(b); while (y) [x, y] = [y, x % y]; return Math.abs(a * b) / x; }
        case 'factorial': return m((x) => { if (x < 0 || !Number.isInteger(x) || x > 170) nerr('Domain error'); let r = 1; for (let k = 2; k <= x; k++) r *= k; return r; });
        case 'ncr': { const n = num(args[0]), r = num(args[1]); let v = 1; for (let k = 1; k <= r; k++) v = v * (n - r + k) / k; return Math.round(v); }
        case 'npr': { const n = num(args[0]), r = num(args[1]); let v = 1; for (let k = 0; k < r; k++) v *= n - k; return v; }
        case 'isprime': { const n = num(args[0]); if (n < 2 || !Number.isInteger(n)) return 0; for (let p = 2; p * p <= n; p++) if (n % p === 0) return 0; return 1; }
        case 'factor': return { str: factorStr(num(args[0])) };
        case 'rand': return args.length ? Array.from({ length: num(args[0]) }, Math.random) : Math.random();
        case 'randint': { const a = num(args[0]), b = num(args[1]), r = () => a + Math.floor(Math.random() * (b - a + 1)); return args[2] ? Array.from({ length: num(args[2]) }, r) : r(); }
        case 'approx': return { approx: ev(args[0]) };
        case 'seq': { const v = varOf(1), a = num(args[2]), b = num(args[3]), s = args[4] ? num(args[4]) : 1, out = []; for (let x = a; s > 0 ? x <= b + 1e-12 : x >= b - 1e-12; x += s) { out.push(this.bind(args[0], v, x, local)); if (out.length > 9999) nerr('Dimension error'); } return out; }
        case 'nsolve': { const g = eqFn(args[0]), v = varOf(1), guess = args[2] ? num(args[2]) : 0, r = Pro.solve((x) => g(x, v), guess); if (!isFinite(r)) nerr('No solution found'); return r; }
        case 'nderiv': case 'derivative': { const g = eqFn(args[0]), v = varOf(1), x0 = num(args[2]), h = 1e-5 * Math.max(1, Math.abs(x0)); return (g(x0 + h, v) - g(x0 - h, v)) / (2 * h); }
        case 'nint': case 'integral': { const g = eqFn(args[0]), v = varOf(1); return Pro.integrate((x) => g(x, v), num(args[2]), num(args[3])); }
        case 'polyroots': { const co = ev(args[0]); if (!isList(co)) nerr('Argument error'); return Ti84.polyRootsN(co).filter((z) => z.im === 0).map((z) => z.re); }
        case 'sum': { const L = ev(args[0]); return isList(L) ? L.reduce((s, x) => s + x, 0) : L; }
        case 'product': { const L = ev(args[0]); return L.reduce((s, x) => s * x, 1); }
        case 'mean': { const L = ev(args[0]); if (!isList(L) || !L.length) nerr('Argument error'); return L.reduce((s, x) => s + x, 0) / L.length; }
        case 'median': { const s = ev(args[0]).slice().sort((x, y) => x - y), n = s.length; return n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2; }
        case 'stdevsamp': case 'stdevpop': case 'varsamp': { const L = ev(args[0]), n = L.length, mu = L.reduce((s, x) => s + x, 0) / n, ss = L.reduce((s, x) => s + (x - mu) ** 2, 0), v = ss / (f === 'stdevpop' ? n : n - 1); return f === 'varsamp' ? v : Math.sqrt(v); }
        case 'max': case 'min': { const a = args.map(ev).flat(); return Math[f](...a); }
        case 'dim': { const L = ev(args[0]); return isList(L) ? L.length : 1; }
        case 'sorta': return ev(args[0]).slice().sort((x, y) => x - y);
        case 'sortd': return ev(args[0]).slice().sort((x, y) => y - x);
        case 'cumulativesum': case 'cumsum': { let s = 0; return ev(args[0]).map((x) => (s += x)); }
        case 'augment': return ev(args[0]).concat(ev(args[1]));
        case 'when': return num(args[0]) ? ev(args[1]) : args[2] ? ev(args[2]) : nerr('Undefined');
      }
      nerr('Invalid function: ' + f);
    }
    run(stmt) {
      if (stmt.k === 'define') { if (stmt.params) this.fns.set(stmt.name, { params: stmt.params, body: stmt.body }); else this.vars.set(stmt.name, this.ev(stmt.body)); return { done: true }; }
      if (stmt.k === 'delvar') { for (const n of stmt.names) { this.vars.delete(n); this.fns.delete(n); } return { done: true }; }
      return this.ev(stmt);
    }
  }
  function fmtN(v, digits = 10) {
    if (typeof v === 'string') return '"' + v + '"';
    if (v && v.str) return v.str;
    if (v && v.done) return 'Done';
    if (isList(v)) return '{' + v.map((x) => fmtN(x, 6)).join(',') + '}';
    if (typeof v !== 'number') return String(v);
    if (!isFinite(v)) return v > 0 ? '∞' : v < 0 ? '−∞' : 'undef';
    if (Math.abs(v) < 1e-13) return '0';
    const s = +v.toPrecision(digits), t = String(s);
    return t.includes('e') ? s.toExponential(Math.max(0, digits - 4)).replace(/\.?0+e/, 'E').replace('e', 'E').replace('E+', 'E') : t;
  }

  /* ================= the handheld ================= */
  const PAGE_TYPES = [['calc', 'Add Calculator'], ['graph', 'Add Graphs'], ['ls', 'Add Lists & Spreadsheet'], ['notes', 'Add Notes'], ['python', 'Add Python'], ['data', 'Add Data & Statistics'], ['geo', 'Add Geometry']];
  const KEYTXT = { '+': '+', '-': '-', '*': '×', '/': '/', '^': '^', '(': '(', ')': ')', ',': ',', '.': '.', neg: '-', sq: '²', sqrt: '√(', pi: 'π', ee: 'E', sto: '→', eq: '=', space: ' ', '{': '{', '}': '}', '[': '[', ']': ']', quote: '"', sin: 'sin(', cos: 'cos(', tan: 'tan(', asin: 'arcsin(', acos: 'arccos(', atan: 'arctan(', ex: 'e^(', tenx: '10^(', ln: 'ln(', log: 'log(', lt: '<', gt: '>', colon: ':', ans: 'ans', xvar: 'x' };
  class Nspire extends CasioG {
    constructor(o = {}) {
      super(Object.assign({ w: 320, h: 240, color: true }, o));
      this.ns = true; this.scale = 2; this.cw = 12; this.ch = 16; this.top = 24;
      this.cols = Math.floor(this.W / this.cw); this.rows = Math.floor((this.H - this.top) / this.ch);
      this.env = new Env(this);
      this.screen2 = 'home'; this.hsel = 0;
      this.scratch = { name: 'Scratchpad', pages: [this.newPage('calc'), this.newPage('graph')], cur: 0 };
      this.doc = null; this.inScratch = false;
      this.render();
    }
    newPage(type) {
      const ed = () => ({ text: '', pos: 0 });
      if (type === 'calc') return { type, hist: [], ed: ed(), sel: -1 };
      if (type === 'graph') return { type, fns: [], ed: ed(), fi: 0, entry: true, win: { Xmin: -10, Xmax: 10, Ymin: -6.67, Ymax: 6.67, Xscl: 1, Yscl: 1 }, marks: [], trace: null, prompt: null };
      if (type === 'ls') return { type, names: [], cells: {}, formulas: {}, c: 0, r: 0, ed: null, top: 0, left: 0 };
      if (type === 'notes') return { type, lines: ['Notes: type text; [2+3] is a math box.'], line: 0, pos: 0 };
      if (type === 'python') return { type };
      if (type === 'data') return { type, x: null, y: null, plot: 'dot', reg: false, mean: false };
      if (type === 'geo') return { type, cab: null };
      return { type };
    }
    get book() { return this.inScratch ? this.scratch : this.doc; }
    get page() { const b = this.book; return b ? b.pages[b.cur] : null; }
    /* ---------- text editing ---------- */
    keyText(k) {
      if (k.startsWith('T:')) return k.slice(2) === '  ' ? null : k.slice(2);
      if (k.startsWith('L:')) return k.slice(2).toLowerCase();
      if (k.startsWith('U:')) return k.slice(2);
      if (/^[0-9]$/.test(k)) return k;
      return KEYTXT[k] !== undefined ? KEYTXT[k] : null;
    }
    edKey(ed, k) {
      if (k === 'left') { ed.pos = Math.max(0, ed.pos - 1); return true; }
      if (k === 'right') { ed.pos = Math.min(ed.text.length, ed.pos + 1); return true; }
      if (k === 'del' || k === 'bksp') { if (ed.pos > 0) { ed.text = ed.text.slice(0, ed.pos - 1) + ed.text.slice(ed.pos); ed.pos--; } return true; }
      if (k === 'clearall') { ed.text = ''; ed.pos = 0; return true; }
      const t = this.keyText(k); if (t === null) return false;
      ed.text = ed.text.slice(0, ed.pos) + t + ed.text.slice(ed.pos); ed.pos += t.length; return true;
    }
    drawEd(ed, x, y, w, prefix = '') {
      const C = Math.floor(w / this.cw), s = prefix + ed.text, cp = prefix.length + ed.pos, left = Math.max(0, cp - C + 1);
      this.textAt(x, y, s.slice(left, left + C), [0, 0, 0]);
      const cx = x + (cp - left) * this.cw; this.rect(cx, y, 2, 15, [0, 0, 0]);
    }
    textAt(x, y, s, col, sc = 2) { this.textPx(Math.round(x), Math.round(y), s, col, sc); }
    /* small (scale 1) text helpers */
    sText(x, y, s, col = [0, 0, 0]) { this.textPx(Math.round(x), Math.round(y), s, col, 1); }
    /* ---------- dispatch ---------- */
    pointer(kind, x, y) { const p = this.page; if (this.screen2 !== 'doc' || !p || p.type !== 'geo' || this.pop) return false; const r = this.withGeo(p, () => Ti84.prototype.pointer.call(this, kind, x, y)); this.render(); return r; }
    textMode() { if (!this.power || this.err) return false; if (this.screen2 === 'doc' && this.page && this.page.type === 'geo') return !!(this.page.cab && this.page.cab.typing && this.page.cab.typing.kind !== 'num'); if (this.screen2 !== 'doc' || this.pop) return true; const p = this.page; if (!p) return true; if (p.type === 'python') return Ti84.prototype.textMode.call(this); return true; }
    press(k) {
      if (k === 'on' || k === 'home') { if (!this.power) { this.power = true; this.render(); return; } }
      if (k === 'off') { this.power = false; this.render(); return; }
      if (!this.power) return;
      if (this.err) { if (['esc', 'enter', 'exe', 'clear'].includes(k)) this.err = null; this.render(); return; }
      try { this.key(k); }
      catch (e) { if (e instanceof NErr) this.err = e.message; else if (e && e.name === 'EosError') this.err = 'Error'; else throw e; }
      this.render();
    }
    key(k) {
      if (k === 'exe') k = 'enter';
      if (k === 'T:  ') k = 'tab';
      if (k === 'clear') k = 'esc';
      if (this.pop) { const k2 = k === 'enter' ? 'exe' : k === 'esc' ? 'exit' : k.startsWith('T:') && /^[1-9]$/.test(k[2]) ? k[2] : k; return this.popKey(k2); }
      if (k === 'home') { this.screen2 = 'home'; this.persistDoc(); return; }
      if (k === 'scratch') { this.screen2 = 'doc'; this.inScratch = true; this.scratch.cur = this.inScratch && this.scratch.cur === 0 && this.screen2 === 'doc' ? this.scratch.cur : this.scratch.cur; return; }
      if (this.screen2 === 'home') return this.homeKey(k);
      if (this.screen2 === 'browse') return this.browseKey(k);
      if (this.screen2 === 'settings') return this.settingsKey(k);
      // document
      const b = this.book;
      if (k === 'pgprev') { b.cur = Math.max(0, b.cur - 1); return; }
      if (k === 'pgnext') { b.cur = Math.min(b.pages.length - 1, b.cur + 1); return; }
      if (k === 'insert' && !this.inScratch) return this.insertPage();
      if (k === 'doc') return this.docMenu();
      if (k === 'save') return this.saveDoc();
      const p = this.page;
      if ((k === 'var' || k === 'catalog') && (p.type === 'calc' || p.type === 'graph')) {
        const ed = p.ed, ins = (t) => { ed.text = ed.text.slice(0, ed.pos) + t + ed.text.slice(ed.pos); ed.pos += t.length; };
        const items = k === 'var' ? [...this.env.vars.keys()].filter((n) => n !== 'ans').concat([...this.env.fns.keys()].map((n) => n + '(')) : ['abs(', 'approx(', 'arccos(', 'arcsin(', 'arctan(', 'augment(', 'ceiling(', 'cos(', 'cumulativeSum(', 'Define ', 'DelVar ', 'dim(', 'exp(', 'factor(', 'floor(', 'fPart(', 'gcd(', 'iPart(', 'isPrime(', 'lcm(', 'ln(', 'log(', 'max(', 'mean(', 'median(', 'min(', 'mod(', 'nCr(', 'nDeriv(', 'nInt(', 'nPr(', 'nSolve(', 'polyRoots(', 'product(', 'rand(', 'randInt(', 'root(', 'round(', 'seq(', 'sin(', 'sortA(', 'sortD(', 'sqrt(', 'stDevSamp(', 'sum(', 'tan(', 'varSamp(', 'when('];
        if (!items.length) { this.err = 'No variables defined yet'; return; }
        this.popup(items, ins); return;
      }
      switch (p.type) {
        case 'calc': return this.calcKey(p, k);
        case 'graph': return this.graphKeyN(p, k);
        case 'ls': return this.lsKey(p, k);
        case 'notes': return this.notesKey(p, k);
        case 'python': return this.pyKeyN(k);
        case 'data': return this.dataKey(p, k);
        case 'geo': return this.geoKey(p, k);
      }
    }
    /* ---------- home, documents ---------- */
    homeItems() { return [['A', 'Calculate', () => { this.inScratch = true; this.scratch.cur = 0; this.screen2 = 'doc'; }], ['B', 'Graph', () => { this.inScratch = true; this.scratch.cur = 1; this.screen2 = 'doc'; }], ['1', 'New', () => this.newDoc()], ['2', 'My Documents', () => { this.screen2 = 'browse'; this.bsel = 0; }], ['4', 'Current', () => { if (this.doc) { this.inScratch = false; this.screen2 = 'doc'; } else this.newDoc(); }], ['5', 'Settings', () => { this.screen2 = 'settings'; this.ssel = 0; }]]; }
    homeKey(k) {
      const I = this.homeItems(), n = I.length;
      const ch = k.startsWith('T:') ? k[2].toUpperCase() : k.startsWith('L:') ? k.slice(2).toUpperCase() : /^[0-9]$/.test(k) ? k : null;
      if (ch) { const it = I.find((x) => x[0] === ch); if (it) return it[2](); }
      if (k === 'right' || k === 'down' || k === 'tab') this.hsel = (this.hsel + 1) % n; else if (k === 'left' || k === 'up') this.hsel = (this.hsel + n - 1) % n;
      else if (k === 'enter' || k === 'click') I[this.hsel][2]();
    }
    newDoc() { this.doc = { name: 'Document' + (Object.keys(store.get('museum.nspire.docs') || {}).length + 1), pages: [], cur: 0 }; this.inScratch = false; this.screen2 = 'doc'; this.insertPage(true); }
    insertPage(first) {
      this.popup(PAGE_TYPES.map((p) => p[1]), (t, i) => { const b = this.doc; b.pages.splice(first ? 0 : b.cur + 1, 0, this.newPage(PAGE_TYPES[i][0])); b.cur = first ? 0 : b.cur + 1; if (PAGE_TYPES[i][0] === 'python') { this.pyOpen(); this.py.scr = 'files'; } });
    }
    docMenu() {
      const items = ['New Document', 'Open Document…', 'Save Document', 'Insert Page', 'Delete Page', 'Settings'];
      this.popup(items, (t) => {
        if (t === 'New Document') this.newDoc();
        if (t === 'Open Document…') { this.screen2 = 'browse'; this.bsel = 0; }
        if (t === 'Save Document') this.saveDoc();
        if (t === 'Insert Page' && !this.inScratch) this.insertPage();
        if (t === 'Delete Page') { const b = this.book; if (!this.inScratch && b.pages.length > 1) { b.pages.splice(b.cur, 1); b.cur = Math.max(0, b.cur - 1); } }
        if (t === 'Settings') { this.screen2 = 'settings'; this.ssel = 0; }
      });
    }
    serial(doc) { return { name: doc.name, cur: doc.cur, pages: doc.pages.map((p) => { const q = Object.assign({}, p); delete q.trace; delete q.prompt; return q; }), vars: [...this.env.vars].filter(([, v]) => typeof v === 'number' || isList(v)), fns: [...this.env.fns].map(([n, f]) => [n, f]) }; }
    saveDoc() { if (!this.doc || this.inScratch) { this.msgN = 'Scratchpad is not saved'; return; } const all = store.get('museum.nspire.docs') || {}; all[this.doc.name] = this.serial(this.doc); store.set('museum.nspire.docs', all); this.msgN = 'Saved ' + this.doc.name; }
    persistDoc() { if (this.doc && !this.inScratch && this.doc.pages.length) this.saveDoc(); this.msgN = ''; }
    browseKey(k) {
      const all = store.get('museum.nspire.docs') || {}, names = Object.keys(all);
      if (k === 'esc') { this.screen2 = 'home'; return; }
      if (k === 'down') this.bsel = Math.min(names.length - 1, this.bsel + 1); else if (k === 'up') this.bsel = Math.max(0, this.bsel - 1);
      else if ((k === 'enter' || k === 'click') && names[this.bsel]) { const d = all[names[this.bsel]]; this.doc = { name: d.name, cur: d.cur || 0, pages: d.pages }; for (const [n, v] of d.vars || []) this.env.vars.set(n, v); for (const [n, f] of d.fns || []) this.env.fns.set(n, f); this.inScratch = false; this.screen2 = 'doc'; if (this.doc.pages.some((p) => p.type === 'python')) this.pyOpen(); }
      else if (k === 'del' && names[this.bsel]) { delete all[names[this.bsel]]; store.set('museum.nspire.docs', all); }
    }
    settingsKey(k) {
      if (k === 'esc' || k === 'enter') { this.screen2 = this.doc || this.inScratch ? 'doc' : 'home'; if (k === 'esc') this.screen2 = 'home'; return; }
      if (k === 'up' || k === 'down') this.ssel = 1 - this.ssel;
      if (k === 'left' || k === 'right' || k === 'click') { if (this.ssel === 0) this.env.angle = this.env.angle === 'rad' ? 'deg' : 'rad'; else this.approxMode = !this.approxMode; }
    }
    /* ---------- Calculator page ---------- */
    menuCalc(ed) {
      const cats = {
        'Actions': ['Define ', 'DelVar ', ':=', '→', 'Clear History'],
        'Number': ['approx(', 'factor(', 'gcd(', 'lcm(', 'mod(', 'round(', 'floor(', 'ceiling(', 'iPart(', 'fPart(', 'abs(', 'isPrime('],
        'Algebra': ['nSolve(', 'polyRoots({', 'when('],
        'Calculus': ['nDeriv(', 'nInt(', 'seq(', 'sum('],
        'Probability': ['!', 'nCr(', 'nPr(', 'rand(', 'randInt('],
        'Statistics': ['mean(', 'median(', 'stDevSamp(', 'stDevPop(', 'varSamp(', 'max(', 'min(', 'dim(', 'sortA(', 'sortD(', 'cumulativeSum('],
        'Trig': ['sin(', 'cos(', 'tan(', 'arcsin(', 'arccos(', 'arctan(', 'sinh(', 'cosh(', 'tanh('],
      };
      this.popup(Object.keys(cats), (c) => this.popup(cats[c], (t) => { if (t === 'Clear History') { this.page.hist = []; return; } ed.text = ed.text.slice(0, ed.pos) + t + ed.text.slice(ed.pos); ed.pos += t.length; }));
    }
    calcKey(p, k) {
      if (k === 'menu') return this.menuCalc(p.ed);
      if (k === 'up') { p.sel = p.sel < 0 ? p.hist.length - 1 : Math.max(0, p.sel - 1); return; }
      if (k === 'down') { if (p.sel >= 0) p.sel = p.sel + 1 >= p.hist.length ? -1 : p.sel + 1; return; }
      if (k === 'enter' && p.sel >= 0) { const h = p.hist[p.sel]; const t = p.selRes ? h.out : h.in; p.ed.text = p.ed.text.slice(0, p.ed.pos) + t + p.ed.text.slice(p.ed.pos); p.ed.pos += t.length; p.sel = -1; return; }
      if (k === 'esc') { if (p.sel >= 0) p.sel = -1; else { p.ed.text = ''; p.ed.pos = 0; } return; }
      if (k === 'enter' || k === 'approx') return this.calcRun(p, k === 'approx');
      if (p.sel >= 0) p.sel = -1;
      if (!p.ed.text && ['+', '*', '/', '^', 'sq', 'T:+', 'T:*', 'T:/', 'T:^'].includes(k) && p.hist.length) { p.ed.text = 'ans'; p.ed.pos = 3; }
      this.edKey(p.ed, k);
    }
    calcRun(p, approx) {
      const src = p.ed.text.trim(); if (!src) return;
      const stmt = parseN(src);
      let v = this.env.run(stmt);
      if (v && v.approx !== undefined) { v = v.approx; approx = true; }
      if (!(v && v.done)) this.env.vars.set('ans', v && v.str ? 0 : v);
      const exact = !approx && !this.approxMode && /\/|÷|\^\(?-/.test(src);
      const frac = exact && typeof v === 'number' ? CasioG.fracOf(v) : null;
      p.hist.push({ in: src, out: fmtN(v), frac }); if (p.hist.length > 80) p.hist.shift();
      p.ed.text = ''; p.ed.pos = 0;
    }
    drawCalc(p) {
      const y0 = this.top + 2, lh = 18, rows = Math.floor((this.H - y0 - 22) / lh), items = [];
      p.hist.forEach((h, i) => { items.push({ t: h.in, i, a: 'l' }); items.push({ t: h.out, frac: h.frac, i, a: 'r' }); });
      const vis = items.slice(-rows * 1);
      vis.forEach((it, j) => {
        const y = y0 + j * lh, sel = p.sel === it.i;
        if (sel) this.rect(0, y - 1, this.W, lh, [220, 232, 250]);
        if (it.frac) { const [a, b] = it.frac, ps = String(Math.abs(a)), qs = String(b), w = Math.max(ps.length, qs.length) * 6 + 4, x = this.W - w - 6; this.sText(x + (w - ps.length * 6) / 2, y, ps); this.rect(x, y + 8, w, 1, [0, 0, 0]); this.sText(x + (w - qs.length * 6) / 2, y + 10, qs); if (a < 0) this.sText(x - 8, y + 5, '-'); }
        else if (it.a === 'r') { if (it.t.length > 25) { const s = it.t.length > 52 ? '…' + it.t.slice(-51) : it.t; this.sText(this.W - s.length * 6 - 4, y + 4, s); } else this.textAt(this.W - it.t.length * this.cw - 4, y, it.t, [0, 0, 0]); }
        else if (it.t.length > 26) this.sText(4, y + 4, it.t.length > 52 ? it.t.slice(0, 51) + '…' : it.t);
        else this.textAt(4, y, it.t, [0, 0, 0]);
        if (it.a === 'r') this.rect(4, y + lh - 2, this.W - 8, 1, [215, 215, 215]);
      });
      this.rect(0, this.H - 22, this.W, 22, [245, 247, 250]); this.rect(0, this.H - 22, this.W, 1, [190, 195, 205]);
      this.drawEd(p.ed, 4, this.H - 19, this.W - 8);
    }
    /* ---------- Graphs page ---------- */
    gArea() { const p = this.page; if (this.ns && p && p.type === 'graph') return { x0: 0, y0: this.top, w: this.W, h: this.H - this.top - (p.entry ? 22 : 0) }; return super.gArea(); }
    fnEval(p, i) { const f = p.fns[i]; if (!f || !f.ast) return () => NaN; return (x) => { try { const v = this.env.bind(f.ast, 'x', x); return typeof v === 'number' ? v : NaN; } catch (e) { return NaN; } }; }
    graphKeyN(p, k) {
      if (p.prompt) {
        if (k === 'enter' && p.prompt.set) { const v = this.env.ev(parseN(p.prompt.ed.text)); p.prompt.set(v); p.prompt = null; return; }
        if (k === 'enter') { const v = this.env.ev(parseN(p.prompt.ed.text)); p.prompt.vals.push(v); p.prompt.ed = { text: '', pos: 0 }; if (p.prompt.vals.length === 2) { const [a, b] = p.prompt.vals, f = this.fnEval(p, p.prompt.fi), val = Pro.integrate(f, a, b); p.marks.push({ kind: 'int', fi: p.prompt.fi, a, b, val }); p.prompt = null; } else p.prompt.label = 'Upper bound?'; return; }
        if (k === 'esc') { p.prompt = null; return; }
        this.edKey(p.prompt.ed, k); return;
      }
      if (p.trace) {
        if (k === 'esc' || k === 'enter') { if (k === 'enter') p.marks.push({ kind: 'pt', x: p.trace.x, y: this.fnEval(p, p.trace.fi)(p.trace.x), fi: p.trace.fi }); p.trace = null; return; }
        const step = (p.win.Xmax - p.win.Xmin) / 64;
        if (k === 'left') p.trace.x -= step; if (k === 'right') p.trace.x += step;
        if (k === 'up' || k === 'down') { const live = p.fns.map((f, i) => i).filter((i) => p.fns[i].ast); const j = live.indexOf(p.trace.fi); p.trace.fi = live[(j + (k === 'down' ? 1 : live.length - 1)) % live.length]; }
        return;
      }
      if (k === 'menu') return this.menuGraph(p);
      if (k === 'ctrlg') { p.entry = !p.entry; return; }
      if (!p.entry && ['left', 'right', 'up', 'down'].includes(k)) { const w = p.win, dx = (w.Xmax - w.Xmin) / 10, dy = (w.Ymax - w.Ymin) / 10; if (k === 'left') { w.Xmin -= dx; w.Xmax -= dx; } if (k === 'right') { w.Xmin += dx; w.Xmax += dx; } if (k === 'up') { w.Ymin += dy; w.Ymax += dy; } if (k === 'down') { w.Ymin -= dy; w.Ymax -= dy; } return; }
      if (k === 'up') { p.fi = Math.max(0, p.fi - 1); this.loadFn(p); return; }
      if (k === 'down') { p.fi = Math.min(p.fns.length, p.fi + 1); this.loadFn(p); return; }
      if (k === 'enter') {
        const src = p.ed.text.trim(); if (!src) return;
        const ast = parseN(src); p.fns[p.fi] = { src, ast }; p.fi = p.fns.length; p.ed = { text: '', pos: 0 }; return;
      }
      if (k === 'esc') { p.entry = false; return; }
      if (!p.entry) p.entry = true;
      this.edKey(p.ed, k === 'xvar' ? 'T:x' : k);
    }
    loadFn(p) { const f = p.fns[p.fi]; p.ed = { text: f ? f.src : '', pos: f ? f.src.length : 0 }; }
    menuGraph(p) {
      const W = (o) => () => Object.assign(p.win, o);
      const keysW = ['Xmin', 'Xmax', 'Ymin', 'Ymax'];
      const zoom = { 'Window Settings…': () => this.popup(keysW.map((k2) => k2.replace('min', 'Min').replace('max', 'Max') + '=' + fmtN(p.win[k2], 6)), (t, i) => { const k2 = keysW[i]; p.prompt = { label: k2.replace('min', 'Min').replace('max', 'Max') + ':', ed: { text: fmtN(p.win[k2], 8), pos: fmtN(p.win[k2], 8).length }, set: (v) => { const w = Object.assign({}, p.win, { [k2]: v }); if (w.Xmin >= w.Xmax || w.Ymin >= w.Ymax) this.err = 'Min must be less than Max'; else p.win[k2] = v; } }; }),
        'Zoom - Standard': W({ Xmin: -10, Xmax: 10, Ymin: -6.67, Ymax: 6.67 }), 'Zoom - In': () => this.zoomN(p, 0.5), 'Zoom - Out': () => this.zoomN(p, 2), 'Zoom - Trig': W({ Xmin: -2 * Math.PI, Xmax: 2 * Math.PI, Ymin: -4, Ymax: 4 }), 'Zoom - Fit': () => this.zoomFit(p), 'Zoom - Square': () => { const a = this.gArea(), ppu = a.w / (p.win.Xmax - p.win.Xmin), cy = (p.win.Ymin + p.win.Ymax) / 2, half = a.h / ppu / 2; p.win.Ymin = cy - half; p.win.Ymax = cy + half; } };
      const live = () => p.fns.map((f, i) => i).filter((i) => p.fns[i] && p.fns[i].ast);
      const an = (kind) => () => { const L = live(); if (!L.length) return; this.popup(L.map((i) => 'f' + (i + 1) + '(x)=' + p.fns[i].src), (t, j) => this.analyze(p, kind, L[j])); };
      const analyze = { 'Zero': an('zero'), 'Minimum': an('min'), 'Maximum': an('max'), 'Intersection': () => { const L = live(); if (L.length < 2) { this.err = 'Need two graphs'; return; } this.analyze(p, 'isct', L[0], L[1]); }, 'dy/dx at trace point': () => { const L = live(); if (L.length) { p.trace = { fi: L[0], x: 0, deriv: true }; } }, 'Integral': an('int'), 'Clear marks': () => { p.marks = []; } };
      const cats = { 'Window / Zoom': zoom, 'Trace': { 'Graph Trace': () => { const L = live(); if (L.length) p.trace = { fi: L[0], x: (p.win.Xmin + p.win.Xmax) / 2 }; } }, 'Analyze Graph': analyze, 'View': { 'Hide/Show Entry Line': () => { p.entry = !p.entry; }, 'Delete all functions': () => { p.fns = []; p.fi = 0; p.marks = []; } } };
      this.popup(Object.keys(cats), (c) => this.popup(Object.keys(cats[c]), (t) => cats[c][t]()));
    }
    zoomN(p, f) { const w = p.win, cx = (w.Xmin + w.Xmax) / 2, cy = (w.Ymin + w.Ymax) / 2; w.Xmin = cx - (cx - w.Xmin) * f; w.Xmax = cx + (w.Xmax - cx) * f; w.Ymin = cy - (cy - w.Ymin) * f; w.Ymax = cy + (w.Ymax - cy) * f; }
    zoomFit(p) { let lo = Infinity, hi = -Infinity; p.fns.forEach((f, i) => { const g = this.fnEval(p, i); for (let k = 0; k <= 200; k++) { const y = g(p.win.Xmin + (p.win.Xmax - p.win.Xmin) * k / 200); if (isFinite(y)) { lo = Math.min(lo, y); hi = Math.max(hi, y); } } }); if (hi > lo) { const m = (hi - lo) * 0.1; p.win.Ymin = lo - m; p.win.Ymax = hi + m; } }
    analyze(p, kind, fi, fj) {
      const save = this.win; this.win = p.win;
      try {
        const f = this.fnEval(p, fi);
        if (kind === 'int') { p.prompt = { label: 'Lower bound?', ed: { text: '', pos: 0 }, vals: [], fi }; return; }
        const kk = kind === 'zero' ? 'root' : kind === 'isct' ? 'root' : kind;
        const g = kind === 'isct' ? ((x) => f(x) - this.fnEval(p, fj)(x)) : f;
        const xs = this.findAll(g, kk);
        if (!xs.length) { this.err = 'No ' + kind + ' found in the window'; return; }
        const span = p.win.Xmax - p.win.Xmin, cl = (v) => (Math.abs(v) < 1e-7 * Math.max(1, span) ? 0 : +v.toPrecision(10));
        for (const x0 of xs) { const x = cl(x0); p.marks.push({ kind, x, y: cl(f(x)), fi }); }
      } finally { this.win = save; }
    }
    drawGraphN(p) {
      const save = this.win; this.win = p.win;
      try {
        this.drawAxes();
        const a = this.gArea();
        // integrals: shade
        for (const m of p.marks.filter((x) => x.kind === 'int')) { const f = this.fnEval(p, m.fi), [, oy] = this.toPx(0, 0); for (let px = 0; px < this.W; px++) { const x = this.fromPxX(px); if (x < Math.min(m.a, m.b) || x > Math.max(m.a, m.b)) continue; const y = f(x); if (!isFinite(y)) continue; const [, py] = this.toPx(x, y); for (let q = Math.max(a.y0, Math.min(py, oy)); q <= Math.min(a.y0 + a.h - 1, Math.max(py, oy)); q++) if ((px + q) % 3 === 0) this.px(px, q, this.color ? [150, 170, 255] : this.ink()); } }
        p.fns.forEach((fn, i) => {
          if (!fn || !fn.ast) return; const f = this.fnEval(p, i), col = COLORS[i % COLORS.length]; let prev = null, lastPt = null;
          for (let px = 0; px < this.W; px++) { const x = this.fromPxX(px), y = f(x); if (!isFinite(y)) { prev = null; continue; } const [, py] = this.toPx(x, y); const inA = (yy) => yy >= a.y0 && yy <= a.y0 + a.h - 1; if (prev && (inA(prev[1]) || inA(py)) && Math.abs(py - prev[1]) < a.h * 2) this.line(prev[0], Math.max(a.y0, Math.min(a.y0 + a.h - 2, prev[1])), px, Math.max(a.y0, Math.min(a.y0 + a.h - 2, py)), col, 2); prev = [px, py]; if (py > a.y0 + 10 && py < a.y0 + a.h - 10) lastPt = [px, py]; }
          if (lastPt && !this.t89) this.sText(Math.min(this.W - 90, lastPt[0] - 80), lastPt[1] - 12, ((this.fnPrefix || 'f') + (i + 1) + '(x)=' + fn.src).slice(0, 22), col);
        });
        for (const m of p.marks) {
          if (m.kind === 'int') { this.sText(6, a.y0 + 4, '∫=' + fmtN(m.val, 6), [20, 40, 160]); continue; }
          const [px, py] = this.toPx(m.x, m.y); this.rect(Math.round(px) - 2, Math.round(py) - 2, 5, 5, [0, 0, 0]);
          if (this.t89) continue;
          const lab = { zero: 'zero', min: 'min', max: 'max', isct: '', pt: '' }[m.kind];
          this.sText(Math.round(px) + 5, Math.round(py) + 4, (lab ? lab + ' ' : '') + '(' + fmtN(m.x, 4) + ',' + fmtN(m.y, 4) + ')', [0, 0, 0]);
        }
        const lm = this.t89 && !p.trace && p.marks[p.marks.length - 1];
        if (lm && lm.kind !== 'int') { const nm = { zero: 'Zero', min: 'Min', max: 'Max', isct: 'Isect', pt: 'Pt' }[lm.kind]; this.rect(0, a.y0 + a.h - 9, this.W, 9, [190, 198, 178]); this.sText(1, a.y0 + a.h - 8, (nm + ' xc:' + fmtN(lm.x, 5) + ' yc:' + fmtN(lm.y, 5)).slice(0, Math.floor(this.W / 6)), [0, 0, 0]); }
        if (p.trace) {
          const f = this.fnEval(p, p.trace.fi), y = f(p.trace.x), [px, py] = this.toPx(p.trace.x, y);
          if (isFinite(y)) { this.rect(Math.round(px) - 3, Math.round(py) - 3, 7, 7, COLORS[p.trace.fi % COLORS.length]); this.rect(Math.round(px) - 1, Math.round(py) - 1, 3, 3, [255, 255, 255]); }
          const d = p.trace.deriv ? '  dy/dx=' + fmtN((f(p.trace.x + 1e-5) - f(p.trace.x - 1e-5)) / 2e-5, 5) : '';
          this.sText(6, a.y0 + a.h - 12, (this.fnPrefix || 'f') + (p.trace.fi + 1) + ': (' + fmtN(p.trace.x, 5) + ', ' + fmtN(y, 5) + ')' + d, [0, 0, 0]);
        }
      } finally { this.win = save; }
      if (p.entry || p.prompt) {
        this.rect(0, this.H - 22, this.W, 22, [245, 247, 250]); this.rect(0, this.H - 22, this.W, 1, [190, 195, 205]);
        if (p.prompt) this.drawEd(p.prompt.ed, 4, this.H - 19, this.W - 8, p.prompt.label + ' ');
        else this.drawEd(p.ed, 4, this.H - 19, this.W - 8, 'f' + (p.fi + 1) + '(x)=');
      }
    }
    /* ---------- Lists & Spreadsheet ---------- */
    cellRef(name) {
      const p = this.page; if (!p || p.type !== 'ls') { const ls = (this.book && this.book.pages.find((q) => q.type === 'ls')); if (!ls) return undefined; return this.lsLookup(ls, name); }
      return this.lsLookup(p, name);
    }
    lsLookup(p, name) {
      const m = /^([a-z])(\d+)$/.exec(name);
      if (m) { const c = m[1].charCodeAt(0) - 97, r = +m[2] - 1; const v = this.lsCell(p, c, r); return typeof v === 'number' ? v : 0; }
      const c = p.names.indexOf(name); if (c >= 0) return this.lsCol(p, c);
      return undefined;
    }
    lsCol(p, c) { if (p.formulas[c]) { try { const v = this.env.ev(parseN(p.formulas[c])); return isList(v) ? v : [v]; } catch (e) { return []; } } const out = []; for (let r = 0; r < 999; r++) { const v = p.cells[c + ',' + r]; if (v === undefined) break; out.push(typeof v === 'number' ? v : this.lsCell(p, c, r)); } return out; }
    lsCell(p, c, r) {
      if (p.formulas[c]) { const L = this.lsCol(p, c); return L[r]; }
      const v = p.cells[c + ',' + r]; if (v === undefined) return undefined;
      if (typeof v === 'number') return v;
      if (this._lsDepth > 30) return NaN;
      this._lsDepth = (this._lsDepth || 0) + 1;
      try { const x = this.env.ev(parseN(v.slice(1))); return typeof x === 'number' ? x : NaN; } catch (e) { return NaN; } finally { this._lsDepth--; }
    }
    lsSync(p) { p.names.forEach((n, c) => { if (n) this.env.vars.set(n, this.lsCol(p, c)); }); }
    lsKey(p, k) {
      if (p.ed) {
        if (k === 'enter' || k === 'up' || k === 'down') {
          const t = p.ed.text.trim(), c = p.c;
          if (p.r === -2) { if (t) p.names[c] = t.toLowerCase(); else delete p.names[c]; }
          else if (p.r === -1) { if (t) p.formulas[c] = t.replace(/^=/, ''); else delete p.formulas[c]; }
          else { const key = c + ',' + p.r; if (!t) delete p.cells[key]; else if (t[0] === '=') p.cells[key] = t; else { const v = this.env.ev(parseN(t)); if (typeof v !== 'number') this.err = 'Data type error'; else p.cells[key] = v; } }
          p.ed = null; this.lsSync(p); if (k !== 'up') p.r = p.r < 0 ? 0 : p.r + 1; else p.r = Math.max(-2, p.r - 1); return;
        }
        if (k === 'esc') { p.ed = null; return; }
        this.edKey(p.ed, k); return;
      }
      if (k === 'menu') return this.menuLs(p);
      if (k === 'left') p.c = Math.max(0, p.c - 1); else if (k === 'right' || k === 'tab') p.c = Math.min(25, p.c + 1);
      else if (k === 'up') p.r = Math.max(-2, p.r - 1); else if (k === 'down') p.r = p.r + 1;
      else if (k === 'enter' || k === 'click') { const cur = p.r === -2 ? p.names[p.c] || '' : p.r === -1 ? (p.formulas[p.c] ? '=' + p.formulas[p.c] : '') : (() => { const v = p.cells[p.c + ',' + p.r]; return v === undefined ? '' : String(v); })(); p.ed = { text: cur, pos: cur.length }; }
      else if (k === 'del' || k === 'bksp') { if (p.r >= 0) delete p.cells[p.c + ',' + p.r]; else if (p.r === -1) delete p.formulas[p.c]; this.lsSync(p); }
      else { const t = this.keyText(k); if (t !== null) { p.ed = { text: '', pos: 0 }; this.edKey(p.ed, k); } }
    }
    menuLs(p) {
      const colName = () => p.names[p.c] || String.fromCharCode(65 + p.c);
      const S = (title, lines) => { this.lsRes = { title, lines }; };
      const items = {
        'One-Variable Statistics': () => { const L = this.lsCol(p, p.c).filter((x) => typeof x === 'number'); if (!L.length) { this.err = 'Column is empty'; return; } const s = L.slice().sort((a, b) => a - b), n = L.length, mu = L.reduce((a, b) => a + b, 0) / n, ss = L.reduce((a, b) => a + (b - mu) ** 2, 0), med = (a) => (a.length % 2 ? a[(a.length - 1) / 2] : (a[a.length / 2 - 1] + a[a.length / 2]) / 2); S('One-Var: ' + colName(), [['x̄', mu], ['Σx', mu * n], ['sx', Math.sqrt(ss / (n - 1))], ['σx', Math.sqrt(ss / n)], ['n', n], ['MinX', s[0]], ['Q₁X', med(s.slice(0, Math.floor(n / 2)))], ['MedianX', med(s)], ['Q₃X', med(s.slice(Math.ceil(n / 2)))], ['MaxX', s[n - 1]]]); },
        'Linear Regression (mx+b)': () => { const x = this.lsCol(p, p.c), y = this.lsCol(p, p.c + 1), n = Math.min(x.length, y.length); if (n < 2) { this.err = 'Put x in this column and y in the next'; return; } const [b, m] = this.polyFit(x.slice(0, n), y.slice(0, n), 1), mx = x.slice(0, n).reduce((a, c) => a + c, 0) / n, my = y.slice(0, n).reduce((a, c) => a + c, 0) / n, sxy = x.slice(0, n).reduce((a, c, i) => a + (c - mx) * (y[i] - my), 0), sxx = x.slice(0, n).reduce((a, c) => a + (c - mx) ** 2, 0), syy = y.slice(0, n).reduce((a, c) => a + (c - my) ** 2, 0), r = sxy / Math.sqrt(sxx * syy); this.env.fns.set('f1', { params: ['x'], body: parseN(m + '*x+' + b) }); S('LinRegMx', [['m', m], ['b', b], ['r²', r * r], ['r', r], ['RegEqn', 'stored as f1(x)']]); },
        'Quick Graph': () => { const x = p.names[p.c], y = p.names[p.c + 1]; if (!x) { this.err = 'Name the column first'; return; } this.lsSync(p); const b = this.book; const pg = this.newPage('data'); pg.x = x; if (y) { pg.y = y; pg.plot = 'scatter'; } b.pages.splice(b.cur + 1, 0, pg); b.cur++; },
        'Sort ascending': () => { const L = this.lsCol(p, p.c).slice().sort((a, b) => a - b); for (let r = 0; r < L.length; r++) p.cells[p.c + ',' + r] = L[r]; this.lsSync(p); },
        'Fill column with seq(…)': () => { p.r = -1; p.ed = { text: '=seq(n,n,1,10)', pos: 14 }; },
        'Clear column': () => { for (const key of Object.keys(p.cells)) if (key.startsWith(p.c + ',')) delete p.cells[key]; delete p.formulas[p.c]; this.lsSync(p); },
      };
      this.popup(Object.keys(items), (t) => items[t]());
    }
    drawLs(p) {
      const cw = 76, lab = 28, vis = Math.floor((this.W - lab) / cw), rh = 15, y0 = this.top;
      if (p.c < p.left) p.left = p.c; if (p.c >= p.left + vis) p.left = p.c - vis + 1;
      const rowsVis = Math.floor((this.H - y0 - 22) / rh) - 2;
      if (p.r >= 0) { if (p.r < p.top) p.top = p.r; if (p.r >= p.top + rowsVis) p.top = p.r - rowsVis + 1; }
      this.rect(0, y0, this.W, rh * 2, [236, 240, 246]);
      for (let j = 0; j < vis; j++) {
        const c = p.left + j, x = lab + j * cw;
        this.rect(x, y0, 1, this.H - y0 - 22, [200, 205, 215]);
        this.sText(x + 3, y0 + 4, String.fromCharCode(65 + c) + ' ' + (p.names[c] || ''), p.c === c && p.r === -2 ? [200, 0, 0] : [0, 0, 0]);
        this.sText(x + 3, y0 + rh + 4, p.formulas[c] ? ('=' + p.formulas[c]).slice(0, 11) : '◆', p.c === c && p.r === -1 ? [200, 0, 0] : [110, 110, 110]);
        if (p.c === c && p.r < 0) this.rect(x + 1, y0 + (p.r + 2) * rh, cw - 1, 1, [200, 0, 0]);
      }
      for (let i = 0; i < rowsVis; i++) {
        const r = p.top + i, y = y0 + (i + 2) * rh;
        this.sText(3, y + 4, String(r + 1), [90, 90, 90]);
        this.rect(0, y, this.W, 1, [225, 228, 235]);
        for (let j = 0; j < vis; j++) {
          const c = p.left + j, x = lab + j * cw, v = this.lsCell(p, c, r), sel = c === p.c && r === p.r;
          if (sel) this.rect(x + 1, y + 1, cw - 1, rh - 1, [200, 220, 255]);
          if (v !== undefined) { const s = fmtN(v, 7).slice(0, 12); this.sText(x + cw - 4 - s.length * 6, y + 4, s); }
        }
      }
      this.rect(0, this.H - 22, this.W, 22, [245, 247, 250]);
      const where = (p.r === -2 ? 'name ' : p.r === -1 ? 'formula ' : '') + String.fromCharCode(65 + p.c) + (p.r >= 0 ? p.r + 1 : '');
      if (p.ed) this.drawEd(p.ed, 4, this.H - 19, this.W - 8, where + ':');
      else { const v = p.r >= 0 ? p.cells[p.c + ',' + p.r] : p.r === -2 ? p.names[p.c] : p.formulas[p.c]; this.textAt(4, this.H - 19, (where + ': ' + (v === undefined ? '' : typeof v === 'number' ? fmtN(v) : v)).slice(0, 28), [60, 60, 60]); }
      if (this.lsRes) { const R = this.lsRes, lines = [R.title].concat(R.lines.map(([k2, v]) => k2 + ' = ' + (typeof v === 'number' ? fmtN(v, 8) : v))); const w = 220, h = lines.length * 12 + 10, x = (this.W - w) / 2, y = 40; this.rect(x - 2, y - 2, w + 4, h + 4, [60, 60, 60]); this.rect(x, y, w, h, [255, 255, 255]); lines.forEach((l, j) => this.sText(x + 6, y + 5 + j * 12, l.slice(0, 34), j ? [0, 0, 0] : [20, 40, 160])); }
    }
    /* ---------- Notes ---------- */
    notesKey(p, k) {
      if (k === 'menu') { this.popup(['Insert Math Box', 'Clear page'], (t) => { if (t === 'Clear page') { p.lines = ['']; p.line = 0; p.pos = 0; } else this.notesIns(p, '[]', 1); }); return; }
      if (k === 'mathbox') return this.notesIns(p, '[]', 1);
      const L = p.lines, line = L[p.line];
      if (k === 'enter') { L.splice(p.line + 1, 0, line.slice(p.pos)); L[p.line] = line.slice(0, p.pos); p.line++; p.pos = 0; return; }
      if (k === 'up') { p.line = Math.max(0, p.line - 1); p.pos = Math.min(p.pos, L[p.line].length); return; }
      if (k === 'down') { p.line = Math.min(L.length - 1, p.line + 1); p.pos = Math.min(p.pos, L[p.line].length); return; }
      if ((k === 'del' || k === 'bksp') && p.pos === 0 && p.line > 0) { p.pos = L[p.line - 1].length; L[p.line - 1] += line; L.splice(p.line, 1); p.line--; return; }
      const ed = { text: line, pos: p.pos }; if (this.edKey(ed, k)) { L[p.line] = ed.text; p.pos = ed.pos; }
    }
    notesIns(p, s, back) { const l = p.lines[p.line]; p.lines[p.line] = l.slice(0, p.pos) + s + l.slice(p.pos); p.pos += s.length - (back || 0); }
    drawNotes(p) {
      const lh = 17, top = Math.max(0, p.line - Math.floor((this.H - this.top - 8) / lh) + 1);
      p.lines.slice(top).forEach((raw, j) => {
        const y = this.top + 4 + j * lh; if (y > this.H - lh) return;
        let shown = raw.replace(/\[([^\]]*)\]/g, (m, e) => { if (!e.trim()) return '[ ]'; try { return '[' + e + ' → ' + fmtN(this.env.run(parseN(e)), 6) + ']'; } catch (er) { return '[' + e + ' → error]'; } });
        const i = top + j;
        if (i === p.line) { this.textAt(4, y, raw.slice(0, 28), [0, 0, 0]); this.rect(4 + Math.min(p.pos, 28) * this.cw, y, 2, 15, [0, 0, 0]); if (shown !== raw) this.sText(8, y + 15, shown.slice(0, 50), [20, 90, 40]); }
        else this.textAt(4, y, shown.slice(0, 28), shown !== raw ? [20, 60, 140] : [0, 0, 0]);
      });
    }
    /* ---------- Python page ---------- */
    pyKeyN(k) {
      if (!this.py) this.pyOpen();
      this.screen = 'py';
      if (k === 'menu') {
        const py = this.py, labels = py.scr === 'files' ? ['Run', 'Edit', 'New', 'Shell', 'Manage'] : py.scr === 'edit' ? ['Fns…', 'a A #', 'Tools', 'Run', 'Files'] : ['Fns…', 'a A #', 'Tools', 'Editor', 'Files'], keys = ['y=', 'window', 'zoom', 'trace', 'graph'];
        this.popup(labels, (t, i) => Ti84.prototype.key.call(this, keys[i])); return;
      }
      const k2 = { esc: 'clear', tab: 'graph', 'T:  ': 'T:  ' }[k] || k;
      return Ti84.prototype.key.call(this, k2);
    }
    tick() {
      if (this.screen2 === 'doc' && this.page && this.page.type === 'python') { this.screen = 'py'; return Ti84.prototype.tick.call(this); }
      if (this.screen2 === 'doc' && this.page && this.page.type === 'geo') { const r = this.withGeo(this.page, () => Ti84.prototype.tick.call(this)); this.render(); return r; }
      this.running = false; return false;
    }
    /* ---------- render ---------- */
    render() {
      if (!this.ns) return;
      this.clear();
      if (!this.power) return;
      if (this.screen2 === 'home') this.drawHome();
      else if (this.screen2 === 'browse') this.drawBrowse();
      else if (this.screen2 === 'settings') this.drawSettings();
      else this.drawDoc();
      if (this.pop) this.drawPopup();
      if (this.err) this.nbox(['Error', this.err, '', 'OK (enter)']);
    }
    nbox(lines) {
      const w = 250, h = lines.length * 14 + 14, x = (this.W - w) / 2, y = (this.H - h) / 2;
      this.rect(x - 2, y - 2, w + 4, h + 4, [70, 80, 100]); this.rect(x, y, w, h, [250, 250, 252]); this.rect(x, y, w, 14, [60, 90, 160]);
      lines.forEach((l, j) => this.sText(x + 8, y + 4 + j * 14, l.slice(0, 38), j ? [0, 0, 0] : [255, 255, 255]));
    }
    topBar(title, tabs, cur) {
      this.rect(0, 0, this.W, this.top - 2, [214, 222, 236]); this.rect(0, this.top - 2, this.W, 2, [150, 160, 180]);
      let x = 4;
      (tabs || []).forEach((t, i) => { const w = t.length * 6 + 10; this.rect(x, 3, w, this.top - 6, i === cur ? [255, 255, 255] : [190, 200, 218]); this.sText(x + 5, 8, t, [0, 0, 0]); x += w + 3; });
      this.sText(Math.max(x + 6, 4), 8, title.slice(0, 24), [30, 40, 70]);
      const right = (this.env.angle === 'deg' ? 'DEG' : 'RAD') + (this.shift ? (this.shift === 'alpha' ? ' ⇧' : ' ctrl') : '');
      this.sText(this.W - right.length * 6 - 6, 8, right, [30, 40, 70]);
    }
    drawHome() {
      this.topBar('Home', null);
      this.sText(14, this.top + 8, 'Scratchpad', [70, 80, 100]); this.sText(150, this.top + 8, 'Documents', [70, 80, 100]);
      const I = this.homeItems(), pos = [[14, 50], [14, 120], [150, 50], [230, 50], [150, 120], [230, 120]], icons = [[30, 120, 220], [220, 60, 60], [70, 160, 90], [230, 150, 40], [110, 90, 200], [100, 110, 125]];
      I.forEach(([key, name], i) => {
        const [x, y] = pos[i], sel = i === this.hsel;
        if (sel) this.rect(x - 4, y - 4, 72, 66, [255, 210, 60]);
        this.rect(x, y, 64, 44, icons[i]); this.textAt(x + 6, y + 6, key, [255, 255, 255]);
        if (name === 'Graph') for (let t = -20; t <= 20; t++) this.px(x + 32 + t, y + 32 - Math.round(t * t / 30), [255, 255, 255]);
        if (name === 'Calculate') this.sText(x + 20, y + 26, '2+3', [255, 255, 255]);
        this.sText(x, y + 48, name, [0, 0, 0]);
      });
      if (this.msgN) this.sText(10, this.H - 14, this.msgN, [0, 100, 0]);
    }
    drawBrowse() {
      this.topBar('My Documents', null);
      const names = Object.keys(store.get('museum.nspire.docs') || {});
      if (!names.length) this.textAt(10, this.top + 10, 'No saved documents', [90, 90, 90]);
      names.forEach((n, i) => { const y = this.top + 6 + i * 18; if (i === this.bsel) this.rect(0, y - 2, this.W, 18, [200, 220, 255]); this.textAt(10, y, n.slice(0, 26), [0, 0, 0]); });
      this.sText(10, this.H - 14, 'enter opens · del deletes · esc back', [90, 90, 90]);
    }
    drawSettings() {
      this.topBar('Settings', null);
      [['Angle', this.env.angle === 'deg' ? 'Degree' : 'Radian'], ['Calculation Mode', this.approxMode ? 'Approximate' : 'Auto']].forEach(([k2, v], i) => { const y = this.top + 12 + i * 24; if (i === this.ssel) this.rect(0, y - 3, this.W, 20, [200, 220, 255]); this.textAt(10, y, k2.slice(0, 16), [0, 0, 0]); this.textAt(200, y, '◄' + v.slice(0, 6) + '►', [0, 0, 0]); });
      this.sText(10, this.H - 14, '◄► change · enter/esc done', [90, 90, 90]);
    }
    drawDoc() {
      const b = this.book, p = this.page;
      const tabs = this.inScratch ? ['Scratchpad'] : b.pages.map((q, i) => '1.' + (i + 1));
      const kinds = { calc: 'Calculator', graph: 'Graphs', ls: 'Lists & Spreadsheet', notes: 'Notes', python: 'Python', data: 'Data & Statistics', geo: 'Geometry' };
      this.topBar(this.inScratch ? kinds[p.type] : b.name, tabs, this.inScratch ? 0 : b.cur);
      if (!p) return;
      switch (p.type) {
        case 'calc': return this.drawCalc(p);
        case 'graph': return this.drawGraphN(p);
        case 'ls': return this.drawLs(p);
        case 'notes': return this.drawNotes(p);
        case 'data': return this.drawData(p);
        case 'geo': return this.drawGeo(p);
        case 'python': {
          if (!this.py) this.pyOpen();
          const sc = this.scale, cw = this.cw, ch = this.ch, top = this.top, rows = this.rows, cols = this.cols;
          this.scale = 2; this.cw = 12; this.ch = 18; this.top = 24; this.rows = Math.floor((this.H - 24) / 18); this.cols = Math.floor(this.W / 12);
          const fb = this.fb, mark = this.fb.slice(0, this.W * this.top * 4);
          this.screen = 'py'; this.pyRender(); fb.set(mark);
          this.scale = sc; this.cw = cw; this.ch = ch; this.top = top; this.rows = rows; this.cols = cols;
          this.topBar(b.name, tabs, b.cur);
        }
      }
    }
  }
  /* ---------- Data & Statistics ---------- */
  const niceStep = (span, n) => { const raw = span / Math.max(1, n), p10 = Math.pow(10, Math.floor(Math.log10(raw))), f = raw / p10; return (f < 1.5 ? 1 : f < 3.5 ? 2 : f < 7.5 ? 5 : 10) * p10; };
  Object.assign(Nspire.prototype, {
    listVars() { return [...this.env.vars].filter(([n, v]) => isList(v) && v.length && v.every((x) => typeof x === 'number')).map(([n]) => n); },
    dataKey(p, k) {
      if (k !== 'menu') return;
      const vars = this.listVars();
      const pickVar = (axis) => () => { if (!vars.length) { this.err = 'No list variables (name a column in Lists & Spreadsheet)'; return; } this.popup(vars.concat(axis === 'y' ? ['(remove Y)'] : []), (t) => { if (t === '(remove Y)') { p.y = null; if (p.plot === 'scatter') p.plot = 'dot'; } else { p[axis] = t; if (axis === 'y') p.plot = 'scatter'; else if (p.plot === 'scatter' && !p.y) p.plot = 'dot'; } }); };
      const cats = {
        'Plot Properties': { 'Add X Variable': pickVar('x'), 'Add Y Variable': pickVar('y') },
        'Plot Type': { 'Dot Plot': () => { p.plot = 'dot'; }, 'Box Plot': () => { p.plot = 'box'; }, 'Histogram': () => { p.plot = 'hist'; }, 'Scatter Plot': () => { if (p.y) p.plot = 'scatter'; else this.err = 'Add a Y variable first'; } },
        'Analyze': { 'Regression: Linear (mx+b) on/off': () => { p.reg = !p.reg; }, 'Plot Value: mean on/off': () => { p.mean = !p.mean; } },
      };
      this.popup(Object.keys(cats), (c) => this.popup(Object.keys(cats[c]), (t) => cats[c][t]()));
    },
    drawData(p) {
      const x0 = 34, y0 = this.top + 8, x1 = this.W - 10, y1 = this.H - 30, ink = [0, 0, 0], blue = [40, 90, 200];
      const X = p.x ? this.env.vars.get(p.x) : null, Y = p.y ? this.env.vars.get(p.y) : null;
      if (!isList(X) || !X.length) { this.textAt(20, this.top + 60, 'menu → Plot Properties', [90, 90, 90]); this.textAt(20, this.top + 84, '→ Add X Variable', [90, 90, 90]); this.sText(20, this.top + 120, 'Lists come from named columns in', [90, 90, 90]); this.sText(20, this.top + 132, 'Lists & Spreadsheet (or Quick Graph there).', [90, 90, 90]); return; }
      const xs = X.filter((v) => typeof v === 'number' && isFinite(v)); if (!xs.length) return;
      let xmin = Math.min(...xs), xmax = Math.max(...xs); if (xmax === xmin) { xmin -= 1; xmax += 1; } const pad = (xmax - xmin) * 0.08; xmin -= pad; xmax += pad;
      const sx = (v) => x0 + (v - xmin) / (xmax - xmin) * (x1 - x0);
      this.rect(x0, y1, x1 - x0, 1, ink);
      const st = niceStep(xmax - xmin, 6); for (let v = Math.ceil(xmin / st) * st; v <= xmax; v += st) { const px = sx(v); this.rect(Math.round(px), y1, 1, 4, ink); const s = fmtN(+v.toPrecision(6), 5); this.sText(px - s.length * 3, y1 + 6, s); }
      this.sText((x0 + x1) / 2 - p.x.length * 3, this.H - 12, p.x, [200, 40, 40]);
      const sorted = xs.slice().sort((a, b) => a - b), n = sorted.length, med = (a) => (a.length % 2 ? a[(a.length - 1) / 2] : (a[a.length / 2 - 1] + a[a.length / 2]) / 2), mean = xs.reduce((a, b) => a + b, 0) / n;
      if (p.plot === 'scatter' && isList(Y)) {
        const m = Math.min(X.length, Y.length), ys = Y.slice(0, m); let ymin = Math.min(...ys), ymax = Math.max(...ys); if (ymax === ymin) { ymin -= 1; ymax += 1; } const py = (ymax - ymin) * 0.1; ymin -= py; ymax += py;
        const sy = (v) => y1 - (v - ymin) / (ymax - ymin) * (y1 - y0);
        this.rect(x0, y0, 1, y1 - y0, ink);
        const sty = niceStep(ymax - ymin, 5); for (let v = Math.ceil(ymin / sty) * sty; v <= ymax; v += sty) { const q = sy(v); this.rect(x0 - 4, Math.round(q), 4, 1, ink); const s = fmtN(+v.toPrecision(6), 4); this.sText(x0 - 6 - s.length * 6, q - 3, s); }
        this.sText(4, y0, p.y, [200, 40, 40]);
        for (let i = 0; i < m; i++) { const cx = sx(X[i]), cy = sy(Y[i]); this.rect(Math.round(cx) - 2, Math.round(cy) - 2, 5, 5, blue); this.rect(Math.round(cx) - 1, Math.round(cy) - 1, 3, 3, [255, 255, 255]); }
        if (p.reg) { const [b, mm] = this.polyFit(X.slice(0, m), ys, 1), my = ys.reduce((a, c) => a + c, 0) / m, mx = X.slice(0, m).reduce((a, c) => a + c, 0) / m, sxy = X.slice(0, m).reduce((a, c, i) => a + (c - mx) * (ys[i] - my), 0), sxx = X.slice(0, m).reduce((a, c) => a + (c - mx) ** 2, 0), syy = ys.reduce((a, c) => a + (c - my) ** 2, 0), r2 = sxy * sxy / (sxx * syy); this.line(sx(xmin), sy(mm * xmin + b), sx(xmax), sy(mm * xmax + b), [210, 40, 40], 2); this.sText(x0 + 8, y0 + 2, 'y=' + fmtN(mm, 5) + 'x+' + fmtN(b, 5) + '  r²=' + fmtN(r2, 4), [210, 40, 40]); p.regEq = { m: mm, b, r2 }; }
        return;
      }
      if (p.plot === 'dot') {
        const res = (xmax - xmin) / 60, stacks = {};
        for (const v of sorted) { const key = Math.round(v / res); stacks[key] = (stacks[key] || 0) + 1; const cx = sx(key * res), cy = y1 - 6 - (stacks[key] - 1) * 9; for (let a = 0; a < 16; a++) this.px(cx + 3 * Math.cos(a / 16 * 6.283), cy + 3 * Math.sin(a / 16 * 6.283), blue); }
      } else if (p.plot === 'box') {
        const q1 = med(sorted.slice(0, Math.floor(n / 2))), q3 = med(sorted.slice(Math.ceil(n / 2))), iqr = q3 - q1, lo = sorted.find((v) => v >= q1 - 1.5 * iqr), hi = sorted.slice().reverse().find((v) => v <= q3 + 1.5 * iqr), yc = (y0 + y1) / 2;
        this.line(sx(lo), yc, sx(q1), yc, ink); this.line(sx(q3), yc, sx(hi), yc, ink);
        this.rect(Math.round(sx(q1)), yc - 20, Math.round(sx(q3) - sx(q1)), 40, [200, 215, 245]);
        for (const v of [q1, med(sorted), q3]) this.rect(Math.round(sx(v)), yc - 20, 1, 40, ink);
        this.line(sx(q1), yc - 20, sx(q3), yc - 20, ink); this.line(sx(q1), yc + 20, sx(q3), yc + 20, ink);
        for (const v of [lo, hi]) this.rect(Math.round(sx(v)), yc - 6, 1, 12, ink);
        for (const v of sorted) if (v < lo || v > hi) { this.rect(Math.round(sx(v)) - 2, yc - 2, 5, 5, [210, 40, 40]); }
        this.sText(x0 + 4, y0 + 2, 'Q1=' + fmtN(q1, 5) + ' Med=' + fmtN(med(sorted), 5) + ' Q3=' + fmtN(q3, 5), [0, 0, 0]);
      } else if (p.plot === 'hist') {
        const k = Math.max(3, Math.ceil(Math.log2(n) + 1)), w = (Math.max(...xs) - Math.min(...xs)) / k || 1, b0 = Math.min(...xs), counts = Array(k).fill(0);
        for (const v of xs) counts[Math.min(k - 1, Math.floor((v - b0) / w))]++;
        const top = Math.max(...counts);
        counts.forEach((c, i) => { const xa = sx(b0 + i * w), xb = sx(b0 + (i + 1) * w), h = c / top * (y1 - y0 - 10); this.rect(Math.round(xa), Math.round(y1 - h), Math.max(1, Math.round(xb - xa) - 1), Math.round(h), [120, 160, 235]); this.rect(Math.round(xa), Math.round(y1 - h), Math.max(1, Math.round(xb - xa) - 1), 1, ink); if (c) this.sText(Math.round((xa + xb) / 2) - 3, Math.round(y1 - h) - 10, String(c)); });
      }
      if (p.mean) { const mx = sx(mean); for (let q = y0; q < y1; q += 3) this.px(mx, q, [210, 40, 40]); this.sText(mx + 3, y0 + 14, 'mean=' + fmtN(mean, 5), [210, 40, 40]); }
    },
  });
  /* ---------- Geometry (shares the Cabri Jr engine, one figure per page) ---------- */
  Object.assign(Nspire.prototype, {
    withGeo(p, fn) {
      if (!this.appMem) this.appMem = {};
      if (!p.cab) { delete this.appMem.cabri; p.cab = this.cjState(); }
      this.appMem.cabri = p.cab;
      const sa = this.app, ss = this.screen; this.app = { id: 'cabri', st: p.cab }; this.screen = 'app';
      try { return fn(); } finally { this.app = sa; this.screen = ss; }
    },
    geoKey(p, k) {
      const map = { menu: 'window', esc: 'clear', click: 'enter', tab: 'zoom', ctrlg: 'graph' };
      let k2 = map[k] || k;
      if (k.startsWith('T:') && p.cab && p.cab.menu && /^T:[0-9]$/.test(k)) k2 = k.slice(2);
      this.withGeo(p, () => { this.cjKey(k2); this.cjAnimCheck(); });
    },
    drawGeo(p) { this.withGeo(p, () => this.cjDraw()); },
  });
  // close the results box on any key in Lists & Spreadsheet
  const lsKeyBase = Nspire.prototype.lsKey;
  Nspire.prototype.lsKey = function (p, k) { if (this.lsRes) { this.lsRes = null; if (k === 'enter' || k === 'esc') return; } return lsKeyBase.call(this, p, k); };
  Nspire.parseN = parseN; Nspire.Env = Env; Nspire.fmtN = fmtN; Nspire.NErr = NErr;
  if (isNode) module.exports = { Nspire }; else root.Nspire = Nspire;
})(typeof self !== 'undefined' ? self : this);
