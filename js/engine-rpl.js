/* HP 50g / HP 48gII-style RPL calculator, written for this museum (no HP ROM code).
   A stack machine with RPL objects: exact integers (any size) and rationals, reals, complex
   numbers, strings, names, algebraics (expression trees), lists, vectors and matrices, programs
   « … », tagged objects and directories. It also has:
   - the program structures IF/CASE/START/FOR/DO/WHILE/IFERR and local variables (→ a b « … »);
   - soft menus (VAR MTH PRG CAS TOOL), the interactive stack, command-line editing and UNDO;
   - function plotting with ROOT/EXTR/SLOPE/AREA, a variable solver, and INPUT/PROMPT/HALT/CONT/DISP/WAIT.
   Symbolic commands use the shared CAS layer (js/cas.js, Algebrite), which loads on first use. */
(function (root) {
  const isNode = typeof module !== 'undefined' && module.exports;
  const LCD = isNode ? require('./lcd.js') : root.LCD;
  const CAS = isNode ? require('./cas.js').CAS : root.CAS;
  const store = { get(k) { try { const v = root.localStorage && root.localStorage.getItem(k); return v ? JSON.parse(v) : null; } catch (e) { return null; } }, set(k, v) { try { if (root.localStorage) root.localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* ignore */ } } };
  class RplErr extends Error {}
  const E = (m) => new RplErr(m);
  const KW = new Set(['IF', 'THEN', 'ELSE', 'END', 'CASE', 'START', 'FOR', 'NEXT', 'STEP', 'DO', 'UNTIL', 'WHILE', 'REPEAT', 'IFERR', '→']);
  const isInt = (x) => typeof x === 'bigint', isReal = (x) => typeof x === 'number', isNum = (x) => isInt(x) || isReal(x);
  const isO = (x, t) => x && typeof x === 'object' && x.t === t;
  const num = (x) => (isInt(x) ? Number(x) : x);

  /* ================= algebraic expressions (trees) ================= */
  // nodes: {n:BigInt} {r:number} {v:name} {f:NAME,args:[...]} {op:'+',a,b} {op:'neg',a} {op:'!',a}
  const PREC = { '=': 0, '==': 0, '≠': 0, '<': 0, '>': 0, '≤': 0, '≥': 0, '+': 1, '-': 1, '*': 2, '/': 2, neg: 2, '^': 3, '!': 4 };
  const FN1 = ['SIN', 'COS', 'TAN', 'ASIN', 'ACOS', 'ATAN', 'SINH', 'COSH', 'TANH', 'ASINH', 'ACOSH', 'ATANH', 'LN', 'LOG', 'EXP', 'ALOG', 'SQ', '√', 'ABS', 'INV', 'FLOOR', 'CEIL', 'IP', 'FP', 'SIGN', 'NEG', 'RE', 'IM', 'CONJ', 'ARG'];
  function lexAlg(s) {
    const t = []; let i = 0;
    while (i < s.length) {
      const c = s[i];
      if (/\s/.test(c)) { i++; continue; }
      let m;
      if ((m = /^(\d+\.?\d*|\.\d+)(E[+-]?\d+)?/i.exec(s.slice(i))) && !(/[A-Za-z_]/.test(s[i - 1] || ''))) { t.push({ k: 'num', v: m[0] }); i += m[0].length; continue; }
      if ((m = /^[A-Za-zαβγδθλμσφωπΣΔ_][A-Za-z0-9αβγδθλμσφωΣΔ_]*/.exec(s.slice(i)))) { t.push({ k: 'id', v: m[0] }); i += m[0].length; continue; }
      if ((m = /^(==|≠|<=|>=|≤|≥|!=)/.exec(s.slice(i)))) { t.push({ k: 'op', v: { '<=': '≤', '>=': '≥', '!=': '≠' }[m[0]] || m[0] }); i += m[0].length; continue; }
      if ('+-*/^=<>(),!√'.includes(c)) { t.push({ k: 'op', v: c }); i++; continue; }
      if (c === '·' || c === '×') { t.push({ k: 'op', v: '*' }); i++; continue; }
      if (c === '÷') { t.push({ k: 'op', v: '/' }); i++; continue; }
      if (c === '−') { t.push({ k: 'op', v: '-' }); i++; continue; }
      throw E('Invalid Syntax');
    }
    return t;
  }
  function parseAlg(src) {
    const T = lexAlg(src); let p = 0;
    const peek = () => T[p], isOp = (v) => T[p] && T[p].k === 'op' && T[p].v === v, eat = (v) => { if (!isOp(v)) throw E('Invalid Syntax'); p++; };
    const numNode = (s) => (/[.E]/i.test(s) ? { r: parseFloat(s) } : { n: BigInt(s) });
    function cmp() { let a = sum(); while (T[p] && T[p].k === 'op' && ['=', '==', '≠', '<', '>', '≤', '≥'].includes(T[p].v)) { const op = T[p++].v; a = { op, a, b: sum() }; } return a; }
    function sum() { let a = term(); while (isOp('+') || isOp('-')) { const op = T[p++].v; a = { op, a, b: term() }; } return a; }
    function term() { let a = unary(); while (isOp('*') || isOp('/')) { const op = T[p++].v; a = { op, a, b: unary() }; } return a; }
    function unary() { if (isOp('-')) { p++; return { op: 'neg', a: unary() }; } if (isOp('+')) { p++; return unary(); } return power(); }
    function power() { const a = post(); if (isOp('^')) { p++; return { op: '^', a, b: unary() }; } return a; }
    function post() { let a = atom(); while (isOp('!')) { p++; a = { op: '!', a }; } return a; }
    function atom() {
      const t = peek(); if (!t) throw E('Invalid Syntax');
      if (t.k === 'num') { p++; return numNode(t.v); }
      if (isOp('(')) { p++; const a = cmp(); if (isOp(',')) { p++; const b = cmp(); eat(')'); return { f: 'CPLX', args: [a, b] }; } eat(')'); return a; }
      if (isOp('√')) { p++; return { f: '√', args: [post()] }; }
      if (t.k === 'id') {
        p++; let name = t.v;
        if (isOp('(')) {
          p++; const args = []; if (!isOp(')')) { args.push(cmp()); while (isOp(',')) { p++; args.push(cmp()); } } eat(')');
          const up = name.toUpperCase(); const alias = { SQRT: '√', EXP: 'EXP', ARCSIN: 'ASIN', ARCCOS: 'ACOS', ARCTAN: 'ATAN', ARCSINH: 'ASINH', ARCCOSH: 'ACOSH', ARCTANH: 'ATANH', LOG: 'LOG', LN: 'LN', FACTORIAL: '!' }[up];
          if (alias === '!') return { op: '!', a: args[0] };
          if (alias) name = alias; else if (FN1.includes(up) || ['MAX', 'MIN', 'MOD', 'XROOT', 'COMB', 'PERM', 'ABS'].includes(up)) name = up;
          return { f: name, args };
        }
        if (name === 'pi' || name === 'π') return { v: 'π' };
        return { v: name };
      }
      throw E('Invalid Syntax');
    }
    const r = cmp(); if (p !== T.length) throw E('Invalid Syntax'); return r;
  }
  function prAlg(n, fmt, cas, map) {
    const P = (x, pp, side, op) => {
      const s = pr(x), c = prec(x);
      const wrap = c < pp || (c === pp && side === 'R' && ['-', '/', '^'].includes(op)) || (op === '^' && side === 'L' && c <= pp) || ((op === '^' || op === '*' || op === '/') && isNegConst(x) && !(op !== '^' && side === 'L'));
      return wrap ? '(' + s + ')' : s;
    };
    const isNegConst = (x) => (x.n !== undefined && x.n < 0n) || (x.r !== undefined && x.r < 0);
    const prec = (x) => (x.op ? PREC[x.op] : isNegConst(x) ? 1.5 : 5);
    const F = (name) => { if (!cas) return name; return { SIN: 'sin', COS: 'cos', TAN: 'tan', ASIN: 'arcsin', ACOS: 'arccos', ATAN: 'arctan', SINH: 'sinh', COSH: 'cosh', TANH: 'tanh', ASINH: 'arcsinh', ACOSH: 'arccosh', ATANH: 'arctanh', LN: 'log', EXP: 'exp', '√': 'sqrt', ABS: 'abs', RE: 'real', IM: 'imag', CONJ: 'conj', ARG: 'arg', FLOOR: 'floor', CEIL: 'ceiling' }[name] || name; };
    function pr(x) {
      if (x.n !== undefined) return x.n.toString();
      if (x.r !== undefined) return cas ? String(x.r) : fmt(x.r);
      if (x.v !== undefined) return cas && x.v === 'π' ? 'pi' : cas && x.v === 'e' ? 'exp(1)' : cas && map && map[x.v] ? map[x.v] : x.v;
      if (x.f) {
        if (x.f === 'CPLX') return cas ? '(' + pr(x.args[0]) + '+i*' + P(x.args[1], 2) + ')' : '(' + pr(x.args[0]) + ',' + pr(x.args[1]) + ')';
        if (cas) { if (x.f === 'LOG') return '(log(' + pr(x.args[0]) + ')/log(10))'; if (x.f === 'ALOG') return '10^(' + pr(x.args[0]) + ')'; if (x.f === 'SQ') return '(' + pr(x.args[0]) + ')^2'; if (x.f === 'INV') return '1/(' + pr(x.args[0]) + ')'; if (x.f === 'NEG') return '-(' + pr(x.args[0]) + ')'; }
        if (x.f === '√' && !cas) { const a = x.args[0]; return '√' + (a.n !== undefined && a.n >= 0n || a.v ? pr(a) : '(' + pr(a) + ')'); }
        return F(x.f) + '(' + x.args.map(pr).join(',') + ')';
      }
      if (x.op === 'neg') return '-' + P(x.a, 2.5);
      if (x.op === '!') return cas ? 'factorial(' + pr(x.a) + ')' : P(x.a, 4) + '!';
      if (x.op === '+' && isNegConst(x.b)) return P(x.a, 1, 'L', '+') + '-' + pr(x.b.n !== undefined ? { n: -x.b.n } : { r: -x.b.r });
      if (x.op === '+' && x.b.op === 'neg') return P(x.a, 1, 'L', '+') + '-' + P(x.b.a, 1, 'R', '-');
      const op = cas ? { '==': '==', '≠': '!=', '≤': '<=', '≥': '>=' }[x.op] || x.op : x.op, pp = PREC[x.op];
      return P(x.a, pp, 'L', x.op) + op + P(x.b, pp, 'R', x.op);
    }
    return pr(n);
  }
  const fromCAS = (s) => parseAlg(String(s).replace(/\.\.\./g, '').replace(/\bpi\b/g, 'π').replace(/\bexp\(1\)/g, 'e'));
  const hasVar = (n) => (n.v !== undefined && n.v !== 'π' && n.v !== 'e') || (n.a && hasVar(n.a)) || (n.b && hasVar(n.b)) || (n.args && n.args.some(hasVar));
  const varsOf = (n, out = []) => { if (n.v !== undefined && !['π', 'e', 'i'].includes(n.v) && !out.includes(n.v)) out.push(n.v); if (n.a) varsOf(n.a, out); if (n.b) varsOf(n.b, out); if (n.args) n.args.forEach((a) => varsOf(a, out)); return out; };
  /* exact rationals */
  const gcdB = (a, b) => { a = a < 0n ? -a : a; b = b < 0n ? -b : b; while (b) [a, b] = [b, a % b]; return a; };
  const Q = (p, q = 1n) => { if (q === 0n) throw E('Infinite Result'); if (q < 0n) { p = -p; q = -q; } const g = gcdB(p, q) || 1n; return [p / g, q / g]; };
  function qOf(x) {
    if (x.n !== undefined) return [x.n, 1n];
    if (x.op === 'neg') { const a = qOf(x.a); return a && [-a[0], a[1]]; }
    if (x.op && '+-*/^'.includes(x.op) && x.op.length === 1) {
      const a = qOf(x.a), b = qOf(x.b); if (!a || !b) return null;
      if (x.op === '+') return Q(a[0] * b[1] + b[0] * a[1], a[1] * b[1]);
      if (x.op === '-') return Q(a[0] * b[1] - b[0] * a[1], a[1] * b[1]);
      if (x.op === '*') return Q(a[0] * b[0], a[1] * b[1]);
      if (x.op === '/') return Q(a[0] * b[1], a[1] * b[0]);
      if (x.op === '^' && b[1] === 1n && (b[0] < 0n ? -b[0] : b[0]) < 4000n) { const e = b[0] < 0n ? -b[0] : b[0]; let r = [a[0] ** e, a[1] ** e]; if (b[0] < 0n) r = [r[1], r[0]]; return Q(r[0], r[1]); }
    }
    return null;
  }
  const qNode = ([p, q]) => (q === 1n ? { n: p } : p < 0n ? { op: 'neg', a: { op: '/', a: { n: -p }, b: { n: q } } } : { op: '/', a: { n: p }, b: { n: q } });

  /* ================= the calculator ================= */
  const MENUS = {
    MTH: ['VECTR', 'MATRX', 'LIST', 'HYP', 'REAL', 'BASE', 'PROB', 'CMPLX', 'CONST', 'STAT', 'UNITS'],
    VECTR: ['ABS', 'DOT', 'CROSS', 'V→', '→V2', '→V3'], MATRX: ['→ARRY', 'ARRY→', 'DET', 'INV', 'TRN', 'IDN', 'CON', 'TRACE', 'RREF', 'SIZE', 'GET', 'PUT'],
    LIST: ['ΣLIST', 'ΠLIST', 'ΔLIST', 'SORT', 'REVLIST', 'ADD', 'HEAD', 'TAIL', 'SIZE', 'POS', 'SEQ', 'DOLIST', 'DOSUBS', 'STREAM', 'MAP'],
    HYP: ['SINH', 'COSH', 'TANH', 'ASINH', 'ACOSH', 'ATANH'], REAL: ['%', '%CH', '%T', 'MIN', 'MAX', 'MOD', 'ABS', 'SIGN', 'IP', 'FP', 'FLOOR', 'CEIL', 'RND', 'D→R', 'R→D'],
    BASE: ['HEX', 'DEC', 'OCT', 'BIN', 'STWS', 'RCWS', 'R→B', 'B→R', 'SL', 'SR', 'ASR', 'RL', 'RR', 'AND', 'OR', 'XOR', 'NOT'],
    UNITS: ['CONVERT', 'UBASE', 'UVAL', '→UNIT', '1_m', '1_ft', '1_in', '1_km', '1_mi', '1_kg', '1_lb', '1_s', '1_h', '1_N', '1_J', '1_W', '1_Pa', '1_atm', '1_L', '1_gal', '1_°C', '1_°F', '1_K', '1_mph'], PROB: ['COMB', 'PERM', '!', 'RAND', 'RDZ'], CMPLX: ['RE', 'IM', 'C→R', 'R→C', 'ABS', 'ARG', 'CONJ', 'SIGN'], CONST: ['π', 'e', 'i'],
    STAT: ['MEAN', 'SDEV', 'VAR', 'MEDIAN', 'ΣLIST', 'SIZE'],
    PRG: ['STACK', 'MEM', 'BRCH', 'TEST', 'OBJ', 'LIST', 'CHARS', 'IN', 'OUT', 'RUN'],
    STACK: ['DUP', 'SWAP', 'DROP', 'OVER', 'ROT', 'UNROT', 'ROLL', 'ROLLD', 'PICK', 'PICK3', 'DEPTH', 'DUP2', 'DUPN', 'DROP2', 'DROPN', 'NIP', 'NDUPN', 'CLEAR'],
    MEM: ['PURGE', 'VARS', 'CRDIR', 'UPDIR', 'HOME', 'PATH', 'STO+', 'STO-', 'INCR', 'DECR'],
    BRCH: ['IF', 'THEN', 'ELSE', 'END', 'CASE', 'START', 'FOR', 'NEXT', 'STEP', 'DO', 'UNTIL', 'WHILE', 'REPEAT', 'IFERR', 'IFT', 'IFTE'],
    TEST: ['==', '≠', '<', '>', '≤', '≥', 'AND', 'OR', 'XOR', 'NOT', 'SAME', 'TYPE'],
    OBJ: ['OBJ→', '→ARRY', '→LIST', '→STR', '→TAG', 'DTAG', 'TYPE', 'STR→'], CHARS: ['SUB', 'SIZE', 'POS', 'NUM', 'CHR', '→STR', 'STR→'],
    IN: ['INPUT', 'PROMPT', 'WAIT'], OUT: ['DISP', 'MSGBOX', 'FREEZE', 'CLLCD', 'BEEP'], RUN: ['HALT', 'CONT', 'KILL'],
    CAS: ['ALG', 'CALC', 'SOLV', 'ARITH', 'CONV'],
    ALG: ['EXPAND', 'FACTOR', 'COLLECT', 'SIMPLIFY', 'SUBST', 'PARTFRAC'], CALC: ['DERIV', '∂', 'RISCH', 'INTVX', '∫', 'lim', 'TAYLR', 'Σ'],
    SOLV: ['SOLVE', 'SOLVEVX', 'ZEROS', 'ROOT', 'PROOT', 'PCOEF'], ARITH: ['GCD', 'LCM', 'FACTOR', 'ISPRIME?', 'IDIV2', '→Q'], CONV: ['→NUM', '→Q', 'EVAL', 'XNUM'],
    TOOL: ['EDIT', 'VIEW', 'RCL', 'STO', 'PURGE', 'CLEAR'],
  };
  const SUBMENU = new Set(Object.keys(MENUS));
  const BACK = {}; for (const [k, items] of Object.entries(MENUS)) for (const it of items) if (SUBMENU.has(it)) BACK[it] = k;

  /* ---------- units ---------- */
  // dims: [m, kg, s, A, K, mol, cd]
  const U = {};
  const du = (names, f, d) => names.split(' ').forEach((n) => { U[n] = { f, d }; });
  du('m', 1, [1, 0, 0, 0, 0, 0, 0]); du('cm', 0.01, [1, 0, 0, 0, 0, 0, 0]); du('mm', 0.001, [1, 0, 0, 0, 0, 0, 0]); du('km', 1000, [1, 0, 0, 0, 0, 0, 0]); du('μm', 1e-6, [1, 0, 0, 0, 0, 0, 0]); du('nm', 1e-9, [1, 0, 0, 0, 0, 0, 0]);
  du('in', 0.0254, [1, 0, 0, 0, 0, 0, 0]); du('ft', 0.3048, [1, 0, 0, 0, 0, 0, 0]); du('yd', 0.9144, [1, 0, 0, 0, 0, 0, 0]); du('mi', 1609.344, [1, 0, 0, 0, 0, 0, 0]); du('nmi', 1852, [1, 0, 0, 0, 0, 0, 0]); du('au', 149597870700, [1, 0, 0, 0, 0, 0, 0]); du('lyr', 9.4607304725808e15, [1, 0, 0, 0, 0, 0, 0]);
  du('kg', 1, [0, 1, 0, 0, 0, 0, 0]); du('g', 0.001, [0, 1, 0, 0, 0, 0, 0]); du('mg', 1e-6, [0, 1, 0, 0, 0, 0, 0]); du('t', 1000, [0, 1, 0, 0, 0, 0, 0]); du('lb', 0.45359237, [0, 1, 0, 0, 0, 0, 0]); du('oz', 0.028349523125, [0, 1, 0, 0, 0, 0, 0]);
  du('s', 1, [0, 0, 1, 0, 0, 0, 0]); du('ms', 0.001, [0, 0, 1, 0, 0, 0, 0]); du('min', 60, [0, 0, 1, 0, 0, 0, 0]); du('h', 3600, [0, 0, 1, 0, 0, 0, 0]); du('d', 86400, [0, 0, 1, 0, 0, 0, 0]); du('yr', 31556925.9747, [0, 0, 1, 0, 0, 0, 0]);
  du('Hz', 1, [0, 0, -1, 0, 0, 0, 0]); du('N', 1, [1, 1, -2, 0, 0, 0, 0]); du('lbf', 4.4482216152605, [1, 1, -2, 0, 0, 0, 0]); du('dyn', 1e-5, [1, 1, -2, 0, 0, 0, 0]);
  du('J', 1, [2, 1, -2, 0, 0, 0, 0]); du('kJ', 1000, [2, 1, -2, 0, 0, 0, 0]); du('cal', 4.1868, [2, 1, -2, 0, 0, 0, 0]); du('kcal', 4186.8, [2, 1, -2, 0, 0, 0, 0]); du('Btu', 1055.05585262, [2, 1, -2, 0, 0, 0, 0]); du('eV', 1.602176634e-19, [2, 1, -2, 0, 0, 0, 0]); du('Wh', 3600, [2, 1, -2, 0, 0, 0, 0]); du('kWh', 3.6e6, [2, 1, -2, 0, 0, 0, 0]);
  du('W', 1, [2, 1, -3, 0, 0, 0, 0]); du('kW', 1000, [2, 1, -3, 0, 0, 0, 0]); du('hp', 745.699871582, [2, 1, -3, 0, 0, 0, 0]);
  du('Pa', 1, [-1, 1, -2, 0, 0, 0, 0]); du('kPa', 1000, [-1, 1, -2, 0, 0, 0, 0]); du('bar', 1e5, [-1, 1, -2, 0, 0, 0, 0]); du('atm', 101325, [-1, 1, -2, 0, 0, 0, 0]); du('psi', 6894.75729317, [-1, 1, -2, 0, 0, 0, 0]); du('mmHg', 133.322387415, [-1, 1, -2, 0, 0, 0, 0]);
  du('l L', 0.001, [3, 0, 0, 0, 0, 0, 0]); du('ml mL', 1e-6, [3, 0, 0, 0, 0, 0, 0]); du('gal', 0.003785411784, [3, 0, 0, 0, 0, 0, 0]); du('qt', 0.000946352946, [3, 0, 0, 0, 0, 0, 0]); du('cup', 0.0002365882365, [3, 0, 0, 0, 0, 0, 0]);
  du('A', 1, [0, 0, 0, 1, 0, 0, 0]); du('mA', 0.001, [0, 0, 0, 1, 0, 0, 0]); du('C', 1, [0, 0, 1, 1, 0, 0, 0]); du('V', 1, [2, 1, -3, -1, 0, 0, 0]); du('Ω ohm', 1, [2, 1, -3, -2, 0, 0, 0]); du('F', 1, [-2, -1, 4, 2, 0, 0, 0]); du('H', 1, [2, 1, -2, -2, 0, 0, 0]); du('T', 1, [0, 1, -2, -1, 0, 0, 0]);
  du('K', 1, [0, 0, 0, 0, 1, 0, 0]); du('°C degC', 1, [0, 0, 0, 0, 1, 0, 0]); du('°F degF', 5 / 9, [0, 0, 0, 0, 1, 0, 0]); du('°R degR', 5 / 9, [0, 0, 0, 0, 1, 0, 0]);
  du('mol', 1, [0, 0, 0, 0, 0, 1, 0]); du('cd', 1, [0, 0, 0, 0, 0, 0, 1]); du('mph', 0.44704, [1, 0, -1, 0, 0, 0, 0]); du('kph', 1 / 3.6, [1, 0, -1, 0, 0, 0, 0]); du('knot', 1852 / 3600, [1, 0, -1, 0, 0, 0, 0]); du('c', 299792458, [1, 0, -1, 0, 0, 0, 0]); du('ga', 9.80665, [1, 0, -2, 0, 0, 0, 0]);
  const TEMP = { '°C': 273.15, '°F': 459.67, K: 0, '°R': 0, degC: 273.15, degF: 459.67, degR: 0 };
  function unitOf(u) {   // "kg*m^2/s^2" → {f, d}
    let f = 1; const d = [0, 0, 0, 0, 0, 0, 0]; let sign = 1;
    const parts = String(u).match(/[*/]|[^*/]+/g); if (!parts) throw E('Invalid Unit');
    for (const p of parts) {
      if (p === '*') { sign = 1; continue; } if (p === '/') { sign = -1; continue; }
      const m = /^\(?([A-Za-zΩμ°]+)\)?(?:\^(-?\d+(?:\.\d+)?))?$/.exec(p.trim()); if (!m || !U[m[1]]) throw E('Invalid Unit: ' + p.trim());
      const e = (m[2] ? +m[2] : 1) * sign, b = U[m[1]]; f *= b.f ** e; b.d.forEach((x, i) => { d[i] += x * e; });
    }
    return { f, d };
  }
  const sameDims = (a, b) => a.d.every((x, i) => Math.abs(x - b.d[i]) < 1e-9);
  const BASEU = ['m', 'kg', 's', 'A', 'K', 'mol', 'cd'];
  const baseStr = (d) => { const num = [], den = []; d.forEach((e, i) => { if (!e) return; (e > 0 ? num : den).push(BASEU[i] + (Math.abs(e) !== 1 ? '^' + Math.abs(e) : '')); }); return (num.join('*') || '1') + (den.length ? '/' + den.join('/') : ''); };
  const mulU = (a, b, op) => { if (op === '*') return a + '*' + b; const parts = String(b).match(/[*/]|[^*/]+/g); return a + '/' + parts.map((p) => (p === '*' ? '/' : p === '/' ? '*' : p)).join(''); };

  class RPL {
    constructor(o = {}) {
      this.W = o.w || 262; this.H = o.h || 160; this.model = o.model || '50g';
      this.fb = new Uint8ClampedArray(this.W * this.H * 4);
      this.color = false; this.power = true; this.rpl = true;
      this.S = []; this.home = { t: 'dir', name: 'HOME', vars: new Map(), parent: null }; this.cwd = this.home;
      this.mode = { angle: 'RAD', fmt: 'STD', digits: 4, exact: true, big: true }; this.base = 16; this.ws = 64;
      this.ed = null; this.menu = { id: 'VAR', page: 0, path: [] }; this.msg = null; this.err = null;
      this.job = null; this.wait = null; this.halted = null; this.disp = null; this.undo = null; this.running = false;
      this.scr = 'stack'; this.ist = null; this.view = null; this.choose = null; this.plot = null; this.alpha = false;
      this.ops = 0; this.key2 = null;
      this.restore();
      this.render();
    }
    /* ---------- objects ---------- */
    fmtR(x) {
      if (!isFinite(x)) return x > 0 ? 'MAXR' : x < 0 ? '-MAXR' : 'NaN';
      const m = this.mode, d = m.digits;
      if (m.fmt === 'FIX') { if (Math.abs(x) >= 1e12) return x.toExponential(d).replace('e+', 'E').replace('e', 'E'); return x.toFixed(d); }
      if (m.fmt === 'SCI' || m.fmt === 'ENG') { let [mant, ex] = x.toExponential(d).split('e'); let e = +ex; if (m.fmt === 'ENG') { const k = ((e % 3) + 3) % 3; mant = (+mant * 10 ** k).toFixed(Math.max(0, d - k)); e -= k; } return mant + 'E' + e; }
      if (x === 0) return '0.';
      if (Number.isInteger(x) && Math.abs(x) < 1e12) return x + '.';
      const s = String(+x.toPrecision(12));
      if (/e/.test(s)) { const [mant, ex] = s.split('e'); return (mant.includes('.') ? mant : mant + '.') + 'E' + (+ex); }
      return s.replace(/^0\./, '.').replace(/^-0\./, '-.');
    }
    str(o, inner) {
      if (isInt(o)) return o.toString();
      if (isReal(o)) return this.fmtR(o);
      switch (o.t) {
        case 'cx': return '(' + this.fmtR(o.re) + ',' + this.fmtR(o.im) + ')';
        case 'str': return '"' + o.v + '"';
        case 'alg': return (inner === 'raw' ? '' : "'") + prAlg(o.a, (x) => this.fmtR(x)) + (inner === 'raw' ? '' : "'");
        case 'list': return '{ ' + o.v.map((x) => this.str(x, true)).join(' ') + (o.v.length ? ' }' : '}');
        case 'vec': return '[ ' + o.v.map((x) => this.str(x)).join(' ') + ' ]';
        case 'mat': return '[' + o.v.map((r) => '[ ' + r.map((x) => this.str(x)).join(' ') + ' ]').join('') + ']';
        case 'prog': return '« ' + o.toks.map((x) => this.str(x, true)).join(' ') + (o.toks.length ? ' »' : '»');
        case 'call': case 'kw': return o.v;
        case 'tag': return ':' + o.tag + ': ' + this.str(o.v);
        case 'dir': return 'DIR … END';
        case 'bin': return '#' + o.v.toString(this.base).toUpperCase() + { 16: 'h', 10: 'd', 8: 'o', 2: 'b' }[this.base];
        case 'unit': return this.fmtR(o.v) + '_' + o.u;
      }
      return '?';
    }
    alg(a) { const f = this.fold(a); if (f.n !== undefined) return f.n; if (f.r !== undefined) return f.r; return { t: 'alg', a: f }; }
    toNode(o) {
      if (isInt(o)) return { n: o }; if (isReal(o)) return { r: o };
      if (isO(o, 'alg')) return o.a; if (isO(o, 'tag')) return this.toNode(o.v);
      if (isO(o, 'cx')) return { f: 'CPLX', args: [{ r: o.re }, { r: o.im }] };
      if (isO(o, 'call')) return { v: o.v };
      throw E('Bad Argument Type');
    }
    fold(x) {   // constant folding, exact when possible
      if (x.n !== undefined || x.r !== undefined || x.v !== undefined) return x;
      if (x.f) {
        const args = x.args.map((a) => this.fold(a)), y = { f: x.f, args };
        if (x.f === 'CPLX') return y;
        if (args.every((a) => a.r !== undefined) || (!this.mode.exact && args.every((a) => a.r !== undefined || a.n !== undefined || qOf(a)))) { try { const v = this.evN(y); if (typeof v === 'number' && isFinite(v)) return { r: v }; } catch (e) { /* keep */ } }
        if (x.f === '√' && args[0].n !== undefined && args[0].n >= 0n) { const s = BigInt(Math.round(Math.sqrt(Number(args[0].n)))); if (s * s === args[0].n) return { n: s }; }
        if (args.length === 1 && args[0].n === 0n && ['SIN', 'TAN', 'ASIN', 'ATAN', 'SINH', 'TANH', '√', 'ABS'].includes(x.f)) return { n: 0n };
        if (args.length === 1 && args[0].n === 0n && ['COS', 'EXP', 'COSH', 'ALOG'].includes(x.f)) return { n: 1n };
        if (args.length === 1 && args[0].n === 1n && ['LN', 'LOG'].includes(x.f)) return { n: 0n };
        if (x.f === 'ABS' && args[0].n !== undefined) return { n: args[0].n < 0n ? -args[0].n : args[0].n };
        if (x.f === 'SQ' && qOf(args[0])) return this.fold({ op: '^', a: args[0], b: { n: 2n } });
        if (x.f === 'INV' && qOf(args[0])) return this.fold({ op: '/', a: { n: 1n }, b: args[0] });
        return y;
      }
      const a = this.fold(x.a), b = x.b ? this.fold(x.b) : null, y = b ? { op: x.op, a, b } : { op: x.op, a };
      if (x.op === '!' && a.n !== undefined && a.n >= 0n && a.n < 3000n) { let r = 1n; for (let k = 2n; k <= a.n; k++) r *= k; return { n: r }; }
      if (['=', '==', '≠', '<', '>', '≤', '≥'].includes(x.op)) return y;
      const q = qOf(y); if (q) return qNode(q);
      const isC = (n) => n.r !== undefined || n.n !== undefined || qOf(n);
      if (isC(a) && (!b || isC(b)) && (a.r !== undefined || (b && b.r !== undefined))) { const v = this.evN(y); if (typeof v === 'number') return { r: v }; }
      const zero = (n) => n.n === 0n || n.r === 0, one = (n) => n.n === 1n || n.r === 1;
      if (x.op === '+') { if (zero(a)) return b; if (zero(b)) return a; }
      if (x.op === '-') { if (zero(b)) return a; if (zero(a)) return this.fold({ op: 'neg', a: b }); }
      if (x.op === '*') { if (zero(a) || zero(b)) return { n: 0n }; if (one(a)) return b; if (one(b)) return a; }
      if (x.op === '/' && one(b)) return a;
      if (x.op === '^') { if (zero(b)) return { n: 1n }; if (one(b)) return a; }
      if (x.op === 'neg' && a.op === 'neg') return a.a;
      return y;
    }
    evN(x, env) {   // numeric value of a tree (reals)
      if (x.n !== undefined) return Number(x.n); if (x.r !== undefined) return x.r;
      if (x.v !== undefined) {
        if (x.v === 'π') return Math.PI; if (x.v === 'e') return Math.E;
        if (env && env.has(x.v)) return env.get(x.v);
        const o = this.lookup(x.v); if (o === undefined) throw E('Undefined Name');
        if (isNum(o)) return num(o); if (isO(o, 'alg')) return this.evN(o.a, env); if (isO(o, 'tag')) return num(o.v);
        throw E('Bad Argument Type');
      }
      const A = () => this.evN(x.a, env), B = () => this.evN(x.b, env);
      if (x.op) {
        switch (x.op) {
          case '+': return A() + B(); case '-': return A() - B(); case '*': return A() * B();
          case '/': { const d = B(); if (d === 0) throw E('Infinite Result'); return A() / d; }
          case '^': return Math.pow(A(), B()); case 'neg': return -A(); case '!': return gammaF(A() + 1);
          case '=': return A() - B(); case '==': return A() === B() ? 1 : 0; case '≠': return A() !== B() ? 1 : 0;
          case '<': return A() < B() ? 1 : 0; case '>': return A() > B() ? 1 : 0; case '≤': return A() <= B() ? 1 : 0; case '≥': return A() >= B() ? 1 : 0;
        }
      }
      const av = x.args.map((a) => this.evN(a, env)), a = av[0], ang = this.mode.angle === 'DEG' ? Math.PI / 180 : this.mode.angle === 'GRAD' ? Math.PI / 200 : 1;
      switch (x.f) {
        case 'SIN': return Math.sin(a * ang); case 'COS': return Math.cos(a * ang); case 'TAN': return Math.tan(a * ang);
        case 'ASIN': return Math.asin(a) / ang; case 'ACOS': return Math.acos(a) / ang; case 'ATAN': return Math.atan(a) / ang;
        case 'SINH': return Math.sinh(a); case 'COSH': return Math.cosh(a); case 'TANH': return Math.tanh(a); case 'ASINH': return Math.asinh(a); case 'ACOSH': return Math.acosh(a); case 'ATANH': return Math.atanh(a);
        case 'LN': if (a <= 0) throw E(a === 0 ? 'Infinite Result' : 'Bad Argument Value'); return Math.log(a);
        case 'LOG': if (a <= 0) throw E(a === 0 ? 'Infinite Result' : 'Bad Argument Value'); return Math.log10(a);
        case 'EXP': return Math.exp(a); case 'ALOG': return 10 ** a; case 'SQ': return a * a;
        case '√': if (a < 0) throw E('Bad Argument Value'); return Math.sqrt(a);
        case 'ABS': return Math.abs(a); case 'INV': if (a === 0) throw E('Infinite Result'); return 1 / a; case 'NEG': return -a;
        case 'FLOOR': return Math.floor(a); case 'CEIL': return Math.ceil(a); case 'IP': return Math.trunc(a); case 'FP': return a - Math.trunc(a); case 'SIGN': return Math.sign(a);
        case 'MAX': return Math.max(...av); case 'MIN': return Math.min(...av); case 'MOD': return a - av[1] * Math.floor(a / av[1]);
        case 'XROOT': return av[1] < 0 && Math.round(a) % 2 ? -Math.pow(-av[1], 1 / a) : Math.pow(av[1], 1 / a);
        case 'COMB': return comb(a, av[1]); case 'PERM': return comb(a, av[1]) * gammaF(av[1] + 1);
        case 'RE': return a; case 'IM': return 0; case 'CONJ': return a; case 'ARG': return a < 0 ? Math.PI / ang : 0;
      }
      // user-defined function
      const o = this.lookup(x.f);
      if (o && isO(o, 'prog')) { const sav = this.S; this.S = av.slice(); try { this.runSync(this.runCode(this.compile(o), [])); const r = this.S.pop(); return this.evN(this.toNode(r), env); } finally { this.S = sav; } }
      throw E('Undefined Name');
    }
    /* ---------- variables & directories ---------- */
    lookup(name) { for (let d = this.cwd; d; d = d.parent) if (d.vars.has(name)) return d.vars.get(name); return undefined; }
    /* ---------- parsing the command line ---------- */
    parse(src) {
      let i = 0; const s = src.replace(/("[^"]*")|<<|>>|->/g, (m, str) => str || { '<<': '«', '>>': '»', '->': '→' }[m]);
      const ws = () => { while (i < s.length && /\s/.test(s[i])) i++; };
      const seq = (end) => {
        const out = [];
        for (;;) {
          ws(); if (i >= s.length) { if (end) throw E('Invalid Syntax'); return out; }
          if (end && s.startsWith(end, i)) { i += end.length; return out; }
          out.push(obj());
        }
      };
      const word = () => { const st = i; while (i < s.length && !/[\s«»{}\[\]"'(),]/.test(s[i])) { i++; if (s[i - 1] === '_' ) while (i < s.length && /[()^*/]/.test(s[i])) i++; } return s.slice(st, i); };
      const obj = () => {
        ws(); const c = s[i];
        if (c === '"') { const j = s.indexOf('"', i + 1); if (j < 0) throw E('Invalid Syntax'); const v = s.slice(i + 1, j); i = j + 1; return { t: 'str', v }; }
        if (c === "'") { const j = s.indexOf("'", i + 1); if (j < 0) throw E('Invalid Syntax'); const v = s.slice(i + 1, j); i = j + 1; return { t: 'alg', a: parseAlg(v) }; }
        if (c === '«') { i++; const toks = seq('»'); const p = { t: 'prog', toks }; this.compile(p); return p; }
        if (c === '{') { i++; return { t: 'list', v: seq('}') }; }
        if (c === '[') {
          i++; ws();
          if (s[i] === '[') { const rows = []; while (s[i] === '[') { i++; rows.push(seq(']').map(this.numOnly)); ws(); } if (s[i] !== ']') throw E('Invalid Syntax'); i++; if (rows.some((r) => r.length !== rows[0].length)) throw E('Invalid Dimension'); return { t: 'mat', v: rows }; }
          return { t: 'vec', v: seq(']').map(this.numOnly) };
        }
        if (c === '(') { const j = s.indexOf(')', i); if (j < 0) throw E('Invalid Syntax'); const parts = s.slice(i + 1, j).split(/[,\s]+/).filter(Boolean); i = j + 1; if (parts.length !== 2) throw E('Invalid Syntax'); return { t: 'cx', re: parseFloat(parts[0]), im: parseFloat(parts[1]) }; }
        if (c === ':' ) { const j = s.indexOf(':', i + 1); if (j < 0) throw E('Invalid Syntax'); const tag = s.slice(i + 1, j); i = j + 1; return { t: 'tag', tag, v: obj() }; }
        if (c === '»' || c === '}' || c === ']' || c === ')' || c === ',') throw E('Invalid Syntax');
        const w = word();
        const bm = /^#([0-9A-F]+)([hdob]?)$/i.exec(w); if (bm) { const base = { h: 16, d: 10, o: 8, b: 2 }[bm[2].toLowerCase()] || this.base; const digits = bm[1].toUpperCase(); if (![...digits].every((ch) => parseInt(ch, 36) < base)) throw E('Invalid Syntax'); let v = 0n; for (const ch of digits) v = v * BigInt(base) + BigInt(parseInt(ch, 36)); return this.bin(v); }
        const um = /^([-+]?(?:\d+\.?\d*|\.\d+)(?:E[-+]?\d+)?)_(.+)$/i.exec(w); if (um) { unitOf(um[2]); return { t: 'unit', v: parseFloat(um[1]), u: um[2] }; }
        if (/^[-+]?(\d+\.?\d*|\.\d+)(E[-+]?\d+)?$/i.test(w)) { if (!/[.E]/i.test(w) && this.mode.exact) return BigInt(w); return parseFloat(w.replace(/^(-?)\./, '$10.')); }
        if (KW.has(w)) return { t: 'kw', v: w };
        if (!w) { i++; throw E('Invalid Syntax'); }
        return { t: 'call', v: w };
      };
      return seq(null);
    }
    numOnly(x) { if (isNum(x)) return x; if (isO(x, 'call') || isO(x, 'alg')) return x.t === 'call' ? { t: 'alg', a: { v: x.v } } : x; throw E('Bad Argument Type'); }
    /* ---------- compiling program structures ---------- */
    compile(p) {
      if (p.code) return p.code;
      const T = p.toks; let i = 0;
      const block = (stops) => {
        const out = [];
        while (i < T.length) {
          const t = T[i];
          if (isO(t, 'kw') && stops.includes(t.v)) { i++; return [out, t.v]; }
          i++;
          if (!isO(t, 'kw')) { out.push(t); continue; }
          switch (t.v) {
            case 'IF': { const [c] = block(['THEN']); const [th, st] = block(['ELSE', 'END']); const el = st === 'ELSE' ? block(['END'])[0] : null; out.push({ i: 'if', c, th, el }); break; }
            case 'IFERR': { const [b] = block(['THEN']); const [th, st] = block(['ELSE', 'END']); const el = st === 'ELSE' ? block(['END'])[0] : null; out.push({ i: 'iferr', b, th, el }); break; }
            case 'CASE': { const cl = []; let dflt = []; for (;;) { const [c, st] = block(['THEN', 'END']); if (st === 'END') { dflt = c; break; } const [b] = block(['END']); cl.push({ c, b }); } out.push({ i: 'case', cl, dflt }); break; }
            case 'START': { const [b, st] = block(['NEXT', 'STEP']); out.push({ i: 'start', b, step: st === 'STEP' }); break; }
            case 'FOR': { const v = T[i++]; if (!isO(v, 'call')) throw E('Invalid Syntax'); const [b, st] = block(['NEXT', 'STEP']); out.push({ i: 'for', v: v.v, b, step: st === 'STEP' }); break; }
            case 'DO': { const [b] = block(['UNTIL']); const [c] = block(['END']); out.push({ i: 'do', b, c }); break; }
            case 'WHILE': { const [c] = block(['REPEAT']); const [b] = block(['END']); out.push({ i: 'while', c, b }); break; }
            case '→': { const names = []; while (i < T.length && isO(T[i], 'call')) names.push(T[i++].v); const body = T[i++]; if (!names.length || !(isO(body, 'prog') || isO(body, 'alg'))) throw E('Invalid Syntax'); out.push({ i: 'local', names, body }); break; }
            default: throw E('Invalid Syntax');
          }
        }
        if (stops.length) throw E('Invalid Syntax');
        return [out, null];
      };
      p.code = block([])[0];
      return p.code;
    }
    /* ---------- execution (generators, so long programs never freeze the page) ---------- */
    *runCode(code, fr) {
      for (const n of code) {
        if (++this.ops % 1500 === 0) yield 'tick';
        if (n.i === undefined) { if (isO(n, 'call')) yield* this.callName(n.v, fr); else this.push(isO(n, 'prog') ? n : n); continue; }
        switch (n.i) {
          case 'if': { yield* this.runCode(n.c, fr); if (this.truth(this.pop())) yield* this.runCode(n.th, fr); else if (n.el) yield* this.runCode(n.el, fr); break; }
          case 'iferr': { const depth = this.S.length; let failed = null; try { yield* this.runCode(n.b, fr); } catch (e) { if (!(e instanceof RplErr)) throw e; failed = e; this.lastErr = e.message; } if (failed) { if (this.S.length > depth) this.S.length = depth; yield* this.runCode(n.th, fr); } else if (n.el) yield* this.runCode(n.el, fr); break; }
          case 'case': { let done = false; for (const c of n.cl) { yield* this.runCode(c.c, fr); if (this.truth(this.pop())) { yield* this.runCode(c.b, fr); done = true; break; } } if (!done) yield* this.runCode(n.dflt, fr); break; }
          case 'start': case 'for': {
            const [a, b] = this.take(2); let k = a; const end = b, loc = new Map(); const f2 = n.i === 'for' ? [loc].concat(fr) : fr;
            for (let guard = 0; ; guard++) {
              if (n.i === 'for') loc.set(n.v, k);
              yield* this.runCode(n.b, f2);
              const st = n.step ? this.pop() : 1n;
              const stv = isNum(st) ? st : (() => { throw E('Bad Argument Type'); })();
              k = this.add(k, stv);
              if (num(stv) >= 0 ? num(k) > num(end) : num(k) < num(end)) break;
              if (guard % 500 === 499) yield 'tick';
            }
            break;
          }
          case 'do': { for (let g = 0; ; g++) { yield* this.runCode(n.b, fr); yield* this.runCode(n.c, fr); if (this.truth(this.pop())) break; if (g % 500 === 499) yield 'tick'; } break; }
          case 'while': { for (let g = 0; ; g++) { yield* this.runCode(n.c, fr); if (!this.truth(this.pop())) break; yield* this.runCode(n.b, fr); if (g % 500 === 499) yield 'tick'; } break; }
          case 'local': {
            const vals = this.take(n.names.length), loc = new Map(n.names.map((nm, j) => [nm, vals[j]])), f2 = [loc].concat(fr);
            if (isO(n.body, 'prog')) yield* this.runCode(this.compile(n.body), f2); else this.push(this.evalAlg(n.body.a, f2));
            break;
          }
        }
      }
    }
    runSync(gen) { for (let r = gen.next(), k = 0; !r.done; r = gen.next(), k++) { if (r.value !== 'tick') throw E('Not allowed here'); if (k > 4000) throw E('Too complex'); } }
    *callName(name, fr) {
      for (const L of fr) if (L.has(name)) { this.push(L.get(name)); return; }
      const v = this.lookup(name);
      if (v !== undefined) { if (isO(v, 'dir')) { this.cwd = v; this.menu = { id: 'VAR', page: 0 }; return; } yield* this.evalObj(v, fr); return; }
      const B = BUILTIN[name] || (BUILTIN[name.toUpperCase()] && !/[a-z]/.test(name.toUpperCase()) ? BUILTIN[name.toUpperCase()] : null);
      if (B) { yield* this.builtin(name in BUILTIN ? name : name.toUpperCase(), B, fr); return; }
      this.push({ t: 'alg', a: { v: name } });
    }
    *builtin(name, B, fr) {
      const before = this.S.slice(), r = (() => { try { return B.call(this, fr); } catch (e) { if (e instanceof RplErr && !e.restored) { this.S = before; e.restored = true; e.cmd = name; } throw e; } })();
      if (r && typeof r.next === 'function') { try { yield* r; } catch (e) { if (e instanceof RplErr && !e.restored) { this.S = before; e.restored = true; e.cmd = name; } throw e; } }
    }
    *evalObj(o, fr = []) {
      if (isO(o, 'prog')) { yield* this.runCode(this.compile(o), fr); return; }
      if (isO(o, 'alg')) { if (o.a.v !== undefined && !fr.some((L) => L.has(o.a.v))) { const v = this.lookup(o.a.v); if (v !== undefined && !isO(v, 'alg') && !isNum(v)) { yield* this.evalObj(v, fr); return; } } this.push(this.evalAlg(o.a, fr)); return; }
      if (isO(o, 'call')) { yield* this.callName(o.v, fr); return; }
      if (isO(o, 'list')) { yield* this.runCode(this.compile({ t: 'prog', toks: o.v }), fr); return; }
      if (isO(o, 'tag')) { this.push(o.v); return; }
      this.push(o);
    }
    evalAlg(a, fr = [], depth = 0) {   // substitute known values, fold exactly
      if (depth > 40) throw E('Circular Reference');
      const sub = (x) => {
        if (x.v !== undefined) {
          for (const L of fr) if (L.has(x.v)) return this.toNode(L.get(x.v));
          const o = this.lookup(x.v);
          if (o === undefined || isO(o, 'prog') || isO(o, 'dir') || isO(o, 'str') || isO(o, 'list') || isO(o, 'vec') || isO(o, 'mat')) return x;
          if (isO(o, 'alg')) { const r = this.evalAlg(o.a, fr, depth + 1); return this.toNode(r); }
          return this.toNode(o);
        }
        if (x.f) { const args = x.args.map(sub); const o = this.lookup(x.f); if (o && isO(o, 'prog') && args.every((q) => !hasVar(q))) { const vals = args.map((q) => this.alg(q)); const sav = this.S; this.S = vals; try { this.runSync(this.runCode(this.compile(o), [])); return this.toNode(this.S.pop()); } finally { this.S = sav; } } return { f: x.f, args }; }
        if (x.op) return x.b ? { op: x.op, a: sub(x.a), b: sub(x.b) } : { op: x.op, a: sub(x.a) };
        return x;
      };
      return this.alg(sub(a));
    }
    toNum(o, fr = []) {
      if (isInt(o)) return Number(o); if (isReal(o)) return o;
      if (isO(o, 'alg')) { const r = this.evalAlg(o.a, fr); if (isNum(r)) return num(r); return this.evN(r.a); }
      if (isO(o, 'list')) return { t: 'list', v: o.v.map((x) => this.toNum(x, fr)) };
      if (isO(o, 'vec')) return { t: 'vec', v: o.v.map((x) => this.toNum(x, fr)) };
      if (isO(o, 'mat')) return { t: 'mat', v: o.v.map((r) => r.map((x) => this.toNum(x, fr))) };
      if (isO(o, 'tag')) return { t: 'tag', tag: o.tag, v: this.toNum(o.v, fr) };
      if (isO(o, 'call')) return this.toNum({ t: 'alg', a: { v: o.v } }, fr);
      return o;
    }
    /* ---------- stack helpers ---------- */
    push(o) { this.S.push(o); }
    pop() { if (!this.S.length) throw E('Too Few Arguments'); return this.S.pop(); }
    take(n) { if (this.S.length < n) throw E('Too Few Arguments'); return this.S.splice(this.S.length - n, n); }
    truth(o) { if (isO(o, 'tag')) o = o.v; if (isNum(o)) return num(o) !== 0; if (isO(o, 'alg')) { const v = this.toNum(o); return v !== 0; } throw E('Bad Argument Type'); }
    int(o) { if (isO(o, 'tag')) o = o.v; if (isInt(o)) return Number(o); if (isReal(o)) return Math.round(o); throw E('Bad Argument Type'); }
    bool(b) { return b ? 1 : 0; }
    /* ---------- arithmetic ---------- */
    arith(op, a, b) {
      if (isO(a, 'tag')) a = a.v; if (isO(b, 'tag')) b = b.v;
      if (isO(a, 'bin') || isO(b, 'bin')) return this.binOp(op, a, b);
      if (isO(a, 'unit') || isO(b, 'unit')) return this.unitOp(op, a, b);
      if (op === '+' && (isO(a, 'str') || isO(b, 'str'))) return { t: 'str', v: (isO(a, 'str') ? a.v : this.str(a)) + (isO(b, 'str') ? b.v : this.str(b)) };
      if (isO(a, 'list') || isO(b, 'list')) {
        if (op === '+') return { t: 'list', v: (isO(a, 'list') ? a.v : [a]).concat(isO(b, 'list') ? b.v : [b]) };
        if (isO(a, 'list') && isO(b, 'list')) { if (a.v.length !== b.v.length) throw E('Invalid Dimension'); return { t: 'list', v: a.v.map((x, i) => this.arith(op, x, b.v[i])) }; }
        return isO(a, 'list') ? { t: 'list', v: a.v.map((x) => this.arith(op, x, b)) } : { t: 'list', v: b.v.map((x) => this.arith(op, a, x)) };
      }
      if (isO(a, 'vec') || isO(a, 'mat') || isO(b, 'vec') || isO(b, 'mat')) return this.arrArith(op, a, b);
      if (isNum(a) && isNum(b)) return this.numOp(op, a, b);
      if ((isNum(a) || isO(a, 'cx')) && (isNum(b) || isO(b, 'cx'))) return cxOp(op, toC(a), toC(b));
      if (isO(a, 'call')) a = { t: 'alg', a: { v: a.v } }; if (isO(b, 'call')) b = { t: 'alg', a: { v: b.v } };
      if (isO(a, 'alg') || isO(b, 'alg')) return this.alg({ op, a: this.toNode(a), b: this.toNode(b) });
      throw E('Bad Argument Type');
    }
    bin(v) { const m = (1n << BigInt(this.ws)) - 1n; return { t: 'bin', v: ((v % (m + 1n)) + (m + 1n)) & m }; }
    binOp(op, a, b) {
      const v = (o) => (isO(o, 'bin') ? o.v : isInt(o) ? o : isReal(o) ? BigInt(Math.trunc(o)) : (() => { throw E('Bad Argument Type'); })()), x = v(a), y = v(b);
      switch (op) { case '+': return this.bin(x + y); case '-': return this.bin(x - y); case '*': return this.bin(x * y); case '/': if (!y) throw E('Infinite Result'); return this.bin(x / y); case '^': return this.bin(x ** y); }
      throw E('Bad Argument Type');
    }
    unitOp(op, a, b) {
      const val = (o) => (isO(o, 'unit') ? o.v : isNum(o) ? num(o) : (() => { throw E('Bad Argument Type'); })());
      if (op === '+' || op === '-') {
        if (!isO(a, 'unit') || !isO(b, 'unit')) throw E('Inconsistent Units');
        const ua = unitOf(a.u), ub = unitOf(b.u); if (!sameDims(ua, ub)) throw E('Inconsistent Units');
        const bv = b.v * ub.f / ua.f; return { t: 'unit', v: op === '+' ? a.v + bv : a.v - bv, u: a.u };
      }
      if (op === '*' || op === '/') {
        const r = op === '*' ? val(a) * val(b) : val(a) / val(b);
        if (!isO(a, 'unit')) return { t: 'unit', v: r, u: op === '*' ? b.u : mulU('1', b.u, '/').replace(/^1\//, '1/') };
        if (!isO(b, 'unit')) return { t: 'unit', v: r, u: a.u };
        const u = mulU(a.u, b.u, op), uf = unitOf(u); if (uf.d.every((x) => Math.abs(x) < 1e-9)) return r * uf.f;
        if (a.u === b.u && op === '*' && !/[*/^]/.test(a.u)) return { t: 'unit', v: r, u: a.u + '^2' };
        return { t: 'unit', v: r, u };
      }
      if (op === '^' && isO(a, 'unit') && isNum(b)) { const e = num(b); return { t: 'unit', v: a.v ** e, u: /[*/]/.test(a.u) ? '(' + a.u + ')^' + e : a.u + '^' + e }; }
      throw E('Bad Argument Type');
    }
    convertUnit(x, to) {
      const tu = isO(to, 'unit') ? to.u : isO(to, 'str') ? to.v : null; if (!tu) throw E('Bad Argument Type');
      if (!isO(x, 'unit')) throw E('Bad Argument Type');
      if (TEMP[x.u] !== undefined && TEMP[tu] !== undefined) { const k = (x.v + TEMP[x.u]) * U[x.u].f; return { t: 'unit', v: +(k / U[tu].f - TEMP[tu]).toPrecision(12), u: tu }; }
      const a = unitOf(x.u), b = unitOf(tu); if (!sameDims(a, b)) throw E('Inconsistent Units');
      return { t: 'unit', v: +(x.v * a.f / b.f).toPrecision(12), u: tu };
    }
    numOp(op, a, b) {
      if (isInt(a) && isInt(b)) {
        switch (op) {
          case '+': return a + b; case '-': return a - b; case '*': return a * b;
          case '/': if (b === 0n) throw E('Infinite Result'); if (a % b === 0n) return a / b; return this.mode.exact ? this.alg({ op: '/', a: { n: a }, b: { n: b } }) : Number(a) / Number(b);
          case '^': if (b >= 0n && b < 100000n) return a ** b; if (b < 0n && this.mode.exact) return this.alg({ op: '^', a: { n: a }, b: { n: b } }); return Math.pow(Number(a), Number(b));
        }
      }
      const x = num(a), y = num(b);
      switch (op) {
        case '+': return x + y; case '-': return x - y; case '*': return x * y;
        case '/': if (y === 0) throw E('Infinite Result'); return x / y;
        case '^': if (x < 0 && !Number.isInteger(y)) return cxOp('^', toC(x), toC(y)); return Math.pow(x, y);
      }
    }
    arrArith(op, a, b) {
      const vec = (o) => isO(o, 'vec'), mat = (o) => isO(o, 'mat'), scal = (o) => isNum(o);
      const ew = (f) => (vec(a) ? { t: 'vec', v: a.v.map((x, i) => f(x, b.v[i])) } : { t: 'mat', v: a.v.map((r, i) => r.map((x, j) => f(x, b.v[i][j]))) });
      if ((op === '+' || op === '-') && a.t === b.t) { if (JSON.stringify(dims(a)) !== JSON.stringify(dims(b))) throw E('Invalid Dimension'); return ew((x, y) => this.numOp(op, x, y)); }
      if (op === '*' || op === '/') {
        if (scal(b) && (vec(a) || mat(a))) return vec(a) ? { t: 'vec', v: a.v.map((x) => this.numOp(op, x, b)) } : { t: 'mat', v: a.v.map((r) => r.map((x) => this.numOp(op, x, b))) };
        if (scal(a) && op === '*') return this.arrArith('*', b, a);
        if (op === '*' && mat(a) && (mat(b) || vec(b))) { const B = vec(b) ? b.v.map((x) => [x]) : b.v; if (a.v[0].length !== B.length) throw E('Invalid Dimension'); const R = a.v.map((r) => B[0].map((_, j) => r.reduce((s, x, k) => this.numOp('+', s, this.numOp('*', x, B[k][j])), 0n))); return vec(b) ? { t: 'vec', v: R.map((r) => r[0]) } : { t: 'mat', v: R }; }
        if (op === '/' && mat(b) && (mat(a) || vec(a))) return this.arrArith('*', this.matInv(b), a);
      }
      throw E('Bad Argument Type');
    }
    matInv(m) {
      const n = m.v.length; if (m.v[0].length !== n) throw E('Invalid Dimension');
      const A = m.v.map((r, i) => r.map(num).concat(Array.from({ length: n }, (_, j) => (i === j ? 1 : 0))));
      for (let c = 0; c < n; c++) { let p = c; for (let r = c + 1; r < n; r++) if (Math.abs(A[r][c]) > Math.abs(A[p][c])) p = r; if (Math.abs(A[p][c]) < 1e-14) throw E('Infinite Result'); [A[c], A[p]] = [A[p], A[c]]; const d = A[c][c]; for (let j = 0; j < 2 * n; j++) A[c][j] /= d; for (let r = 0; r < n; r++) if (r !== c) { const f = A[r][c]; for (let j = 0; j < 2 * n; j++) A[r][j] -= f * A[c][j]; } }
      return { t: 'mat', v: A.map((r) => r.slice(n).map((x) => (Math.abs(x) < 1e-13 ? 0 : x))) };
    }
    func(name, a) {   // one-argument functions
      if (isO(a, 'tag')) a = a.v;
      if (isO(a, 'list')) return { t: 'list', v: a.v.map((x) => this.func(name, x)) };
      if (isO(a, 'cx')) return cxFn(name, a);
      if (isO(a, 'call')) a = { t: 'alg', a: { v: a.v } };
      if (isO(a, 'alg')) return this.alg({ f: name, args: [a.a] });
      if (!isNum(a)) throw E('Bad Argument Type');
      if (name === 'NEG') return isInt(a) ? -a : -a;
      if (name === '√' && num(a) < 0) return cxFn('√', toC(a));
      if ((name === 'LN' || name === 'LOG') && num(a) < 0) return cxFn(name, toC(a));
      if (isInt(a) && this.mode.exact && !['ABS', 'FLOOR', 'CEIL', 'IP', 'FP', 'SIGN'].includes(name)) return this.alg({ f: name, args: [{ n: a }] });
      if (isInt(a) && ['ABS', 'FLOOR', 'CEIL', 'IP'].includes(name)) return name === 'ABS' ? (a < 0n ? -a : a) : a;
      if (isInt(a) && name === 'FP') return 0n; if (isInt(a) && name === 'SIGN') return a > 0n ? 1n : a < 0n ? -1n : 0n;
      return this.evN({ f: name, args: [{ r: num(a) }] });
    }
    /* ---------- CAS bridge ---------- */
    *needCAS() { if (CAS.ready) return; CAS.load().catch(() => {}); this.msg = 'Loading the CAS…'; while (!CAS.ready) { if (CAS.error) throw E('CAS unavailable'); yield 'wait'; } this.msg = null; }
    casBegin(...objs) {   // name the variables the way Algebrite likes: main variable x, then y, z, …
      const vs = []; for (const o of objs) { try { varsOf(this.toNode(o), vs); } catch (e) { /* not algebraic */ } }
      vs.sort((a, b) => (a === 'X' ? -1 : b === 'X' ? 1 : 0));
      const names = ['x', 'y', 'z', 'u', 'w', 't', 's', 'r', 'q', 'p', 'n', 'm', 'k', 'h', 'g', 'f', 'c', 'b', 'a'];
      this.cmap = {}; this.cinv = {}; vs.forEach((v, i) => { const nm = names[i] || 'v' + i; this.cmap[v] = nm; this.cinv[nm] = v; });
    }
    cvar(v) { return (this.cmap && this.cmap[v]) || v; }
    casStr(o) { return prAlg(this.toNode(o), String, true, this.cmap); }
    casRun(s) { try { return CAS.run(s); } catch (e) { throw E(/syntax/i.test(e.message) ? 'Invalid Syntax' : 'Bad Argument Value'); } }
    casObj(s) {
      let r = String(s).trim(); const inv = this.cinv || {}; r = r.replace(/\b[a-z]\w*\b(?!\()/g, (m) => (inv[m] !== undefined ? inv[m] : m));
      const one = (x) => { const a = fromCAS(x); const q = qOf(a); if (q && q[1] === 1n && a.n !== undefined) return a.n; if (a.r !== undefined) return a.r; if (q && a.op === '/' && a.a.n !== undefined && a.b.n !== undefined) return { t: 'alg', a }; return { t: 'alg', a: this.tidy(a) }; };
      if (r.startsWith('[')) return { t: 'list', v: splitTop(r.slice(1, -1)).map(one) }; return one(r);
    }
    tidy(a) { const q = qOf(a); if (q && !(a.op === '^' || a.op === '*')) return qNode(q); if (a.f) return { f: a.f, args: a.args.map((x) => this.tidy(x)) }; if (a.op) return a.b ? { op: a.op, a: this.tidy(a.a), b: this.tidy(a.b) } : { op: a.op, a: this.tidy(a.a) }; return a; }
    varName(o) { if (isO(o, 'alg') && o.a.v !== undefined) return o.a.v; if (isO(o, 'call')) return o.v; throw E('Bad Argument Type'); }
    numRoots(f, lo = -100, hi = 100) { const out = [], N = 4000; let px = lo, pv = f(px); for (let k = 1; k <= N; k++) { const x = lo + (hi - lo) * k / N, v = f(x); if (isFinite(pv) && isFinite(v) && (pv === 0 || pv * v < 0) && Math.abs(v - pv) < 1e3) { let a = px, b = x, fa = pv; for (let it = 0; it < 80; it++) { const m = (a + b) / 2, fm = f(m); if ((fa <= 0) === (fm <= 0)) { a = m; fa = fm; } else b = m; } const r = (a + b) / 2; if (!out.length || Math.abs(r - out[out.length - 1]) > 1e-9) out.push(Math.abs(r) < 1e-12 ? 0 : +r.toPrecision(12)); } px = x; pv = v; } return out; }
    rootNear(f, g) {
      let x0 = g, x1 = g === 0 ? 0.001 : g * 1.001, f0 = f(x0), f1 = f(x1);
      for (let k = 0; k < 100 && isFinite(f1); k++) { if (Math.abs(f1) < 1e-15) break; const d = f1 - f0; if (d === 0) break; const x2 = x1 - f1 * (x1 - x0) / d; x0 = x1; f0 = f1; x1 = x2; f1 = f(x1); }
      if (isFinite(f1) && Math.abs(f1) < 1e-9) return x1;
      for (let R = 1; R <= 1e7; R *= 10) { const r = this.numRoots(f, g - R, g + R); if (r.length) return r.sort((a, b) => Math.abs(a - g) - Math.abs(b - g))[0]; }
      const ext = this.extremum(f, g - 10, g + 10); if (ext !== null) { this.msg = 'Extremum'; return ext; }
      throw E('Bad Guess(es)');
    }
    extremum(f, a, b) { const N = 400; let best = null; for (let k = 1; k < N; k++) { const x = a + (b - a) * k / N, y0 = f(x - (b - a) / N), y = f(x), y1 = f(x + (b - a) / N); if ((y <= y0 && y <= y1) || (y >= y0 && y >= y1)) { best = x; break; } } if (best === null) return null; let lo = best - (b - a) / N, hi = best + (b - a) / N; const sgn = f(best) <= f(lo) ? 1 : -1; for (let it = 0; it < 80; it++) { const m1 = lo + (hi - lo) / 3, m2 = hi - (hi - lo) / 3; if (sgn * f(m1) < sgn * f(m2)) hi = m2; else lo = m1; } return (lo + hi) / 2; }
    fnOf(o, v, fr = []) { const node = isO(o, 'alg') ? (o.a.op === '=' ? { op: '-', a: o.a.a, b: o.a.b } : o.a) : this.toNode(o); return (x) => { try { return this.evN(node, new Map([[v, x]])); } catch (e) { return NaN; } }; }
    /* ---------- running a command line ---------- */
    enter(text) {
      const objs = this.parse(text);
      this.undo = this.S.slice();
      this.startJob(this.runCode(this.compile({ t: 'prog', toks: objs }), []));
    }
    doCmd(name) { this.undo = this.S.slice(); this.startJob(this.callName(name, [])); }
    startJob(gen) { this.job = gen; this.wait = null; this.step(); }
    step(budget = 25) {
      if (!this.job) return;
      const t0 = Date.now();
      try {
        for (;;) {
          const r = this.job.next();
          if (r.done && this.resume) { this.job = this.resume; this.resume = null; continue; }
          if (r.done) { this.job = null; this.running = false; if (this.disp && !this.disp.freeze) this.disp.keep = true; return; }
          const y = r.value;
          if (y === 'tick') { if (Date.now() - t0 > budget) { this.running = true; return; } continue; }
          if (y === 'wait') { this.running = true; return; }
          if (y && y.sleep) { this.wait = y; this.running = true; return; }
          if (y && (y.input || y.key || y.halt)) { this.wait = y; this.running = false; if (y.halt) { this.halted = this.job; this.job = null; this.wait = null; } return; }
        }
      } catch (e) {
        this.job = null; this.running = false; this.wait = null;
        if (e instanceof RplErr) { this.err = (e.cmd ? e.cmd + ' Error:' : 'Error:') + '\n' + e.message; } else throw e;
      }
    }
    tick() {
      if (this.wait && this.wait.sleep) { if (Date.now() < this.wait.sleep) { this.render(); return true; } this.wait = null; }
      if (this.job && !(this.wait && (this.wait.input || this.wait.key))) { this.step(); this.render(); return !!this.job && !(this.wait && (this.wait.input || this.wait.key)); }
      this.running = false; return false;
    }
    /* ---------- keys ---------- */
    textMode() { return !!this.power && this.scr !== 'plot' && !this.choose && (!this.job || !!(this.wait && this.wait.input)); }
    ctx() {   // where the cursor is: 'alg', 'prog', 'str' or ''
      if (!this.ed) return ''; const s = this.ed.text.slice(0, this.ed.pos); let q = false, dq = false, depth = 0;
      for (const c of s) { if (dq) { if (c === '"') dq = false; continue; } if (q) { if (c === "'") q = false; continue; } if (c === '"') dq = true; else if (c === "'") q = true; else if (c === '«' || c === '{') depth++; else if (c === '»' || c === '}') depth--; }
      return dq ? 'str' : q ? 'alg' : depth > 0 ? 'prog' : '';
    }
    ins(t, back = 0) { if (!this.ed) this.ed = { text: '', pos: 0 }; const e = this.ed; e.text = e.text.slice(0, e.pos) + t + e.text.slice(e.pos); e.pos += t.length - back; }
    immediate(cmd, algForm) {   // a command key: type it while editing an algebraic/program, otherwise ENTER and run it
      const c = this.ctx();
      if (c === 'alg') { this.ins(algForm !== undefined ? algForm : cmd + '('); return; }
      if (c === 'prog' || c === 'str') { const e = this.ed, pre = e.text[e.pos - 1]; this.ins((pre && pre !== ' ' ? ' ' : '') + cmd + ' '); return; }
      if (this.ed) { const t = this.ed.text; this.ed = null; try { this.enter(t); } catch (e) { this.ed = { text: t, pos: t.length }; throw e; } if (this.job || this.err) return; }
      this.doCmd(cmd);
    }
    press(k) {
      if (k === 'on' && !this.power) { this.power = true; this.render(); return; }
      if (k === 'off') { this.power = false; this.render(); return; }
      if (!this.power) return;
      try { this.key(k); }
      catch (e) { if (e instanceof RplErr) { this.err = (e.cmd ? e.cmd + ' Error:' : 'Error:') + '\n' + e.message; } else throw e; }
      this.render();
    }
    key(k) {
      if (k === 'exe') k = 'enter'; if (k === 'bksp') k = 'del'; if (k === 'clear') k = 'cancel'; if (k === 'esc') k = 'cancel';
      if (this.err) { this.err = null; if (['cancel', 'enter'].includes(k)) return; }
      if (this.disp && this.disp.keep && !this.job) { this.disp = null; if (k === 'cancel') return; }
      if (this.job && !this.wait) { if (k === 'cancel') { this.job = null; this.running = false; this.msg = 'Interrupted'; } return; }
      if (this.wait && this.wait.key) { this.wait = null; this.disp = null; this.step(); return; }
      if (this.choose) return this.chooseKey(k);
      if (this.view) { if (k === 'up') this.view.top = Math.max(0, this.view.top - 1); else if (k === 'down') this.view.top++; else this.view = null; return; }
      if (this.scr === 'plot') return this.plotKey(k);
      if (this.ist) return this.istKey(k);
      this.msg = null;
      if (/^f[1-6]$/.test(k) || /^[lr]f[1-6]$/.test(k)) return this.softKey(k);
      if (k.startsWith('T:')) { const t = k.slice(2); if (t === '\n') return this.key('enter'); this.ins(t); return; }
      if (/^[0-9]$/.test(k) || k === '.') { this.ins(k); return; }
      const e = this.ed;
      switch (k) {
        case 'enter': {
          if (this.wait && this.wait.input) { const t = e ? e.text : ''; this.ed = null; this.wait = null; this.push({ t: 'str', v: t }); this.step(); return; }
          if (!e || !e.text.trim()) { this.ed = null; this.doCmd('DUP'); return; }
          const t = e.text, orig = e.editing, prev = this.S.slice(); this.ed = null; try { this.enter(t); } catch (er) { this.ed = { text: t, pos: t.length, editing: orig }; throw er; } if (orig !== undefined) this.undo = prev.concat([orig]); return;
        }
        case 'cancel': if (this.wait && this.wait.input) { this.wait = null; this.ed = null; this.job = null; return; } if (e) { if (e.editing !== undefined) this.push(e.editing); this.ed = null; return; } if (this.menu.id !== 'VAR') { this.menu = this.menu.back ? { id: this.menu.back, page: 0, back: BACK[this.menu.back] } : { id: 'VAR', page: 0 }; } return;
        case 'del': if (e) { if (e.pos > 0) { e.text = e.text.slice(0, e.pos - 1) + e.text.slice(e.pos); e.pos--; } return; } this.doCmd('DROP'); return;
        case 'delr': if (e) { e.text = e.text.slice(0, e.pos) + e.text.slice(e.pos + 1); } return;
        case 'clearall': if (e) { this.ed = null; return; } this.doCmd('CLEAR'); return;
        case 'left': if (e) { e.pos = Math.max(0, e.pos - 1); return; } return;
        case 'right': if (e) { e.pos = Math.min(e.text.length, e.pos + 1); return; } this.doCmd('SWAP'); return;
        case 'home': case 'bol': if (e) e.pos = 0; return; case 'endl': case 'eol': if (e) e.pos = e.text.length; return;
        case 'up': if (e) { e.pos = 0; return; } if (this.S.length) this.ist = { sel: 1 }; return;
        case 'down': if (e) { e.pos = e.text.length; return; } if (this.S.length) { const o = this.S[this.S.length - 1]; const t = this.str(o); this.S.pop(); this.ed = { text: t, pos: t.length, editing: o }; } return;
        case 'spc': this.ins(' '); return;
        case 'ee': this.ins('E'); return;
        case 'neg': if (e && this.ctx() === '') { const m = /(-?)([\d.]+(?:E-?\d*)?)$/i.exec(e.text.slice(0, e.pos)); if (m) { const st = e.pos - m[0].length; const nt = (m[1] ? '' : '-') + m[2]; e.text = e.text.slice(0, st) + nt + e.text.slice(e.pos); e.pos = st + nt.length; return; } } if (e && this.ctx() !== '') { this.ins('-'); return; } this.immediate('NEG', '-'); return;
        case 'quote': this.ins("''", 1); return; case 'dquote': this.ins('""', 1); return; case 'prog': this.ins('«  »', 2); return;
        case 'list': this.ins('{  }', 2); return; case 'vec': this.ins('[  ]', 2); return; case 'paren': this.ins('()', 1); return; case 'comma': this.ins(','); return; case 'colon': this.ins('::', 1); return;
        case 'tag': this.ins('::', 1); return; case 'arrow': this.ins('→ '); return; case 'eq': this.ins('='); return;
        case 'x': this.ins('X'); return; case 'pi': this.immediate('π', 'π'); return;
        case 'nxt': { const n = this.menuItems().length; if (n > 6) this.menu.page = (this.menu.page + 1) % Math.ceil(n / 6); return; }
        case 'prev': { const n = this.menuItems().length; if (n > 6) { const P = Math.ceil(n / 6); this.menu.page = (this.menu.page + P - 1) % P; } return; }
        case 'var': this.menu = { id: 'VAR', page: 0 }; return;
        case 'updir': if (this.cwd.parent) this.cwd = this.cwd.parent; this.menu = { id: 'VAR', page: 0 }; return;
        case 'homedir': this.cwd = this.home; this.menu = { id: 'VAR', page: 0 }; return;
        case 'mth': case 'prg': case 'cas': case 'tool': this.menu = { id: k.toUpperCase(), page: 0 }; return;
        case 'alpha': this.menu = this.menu.id === 'ABC' ? { id: 'VAR', page: 0 } : { id: 'ABC', page: 0 }; return;
        case 'sto': this.immediate('STO', ''); return; case 'rcl': this.immediate('RCL'); return; case 'purge': this.immediate('PURGE'); return;
        case 'eval': this.immediate('EVAL'); return; case 'tonum': this.immediate('→NUM'); return;
        case 'undo': if (this.undo) { const s = this.S; this.S = this.undo; this.undo = s; } return;
        case 'cont': this.doCmd('CONT'); return;
        case 'mode': return this.modeBox(); case 'apps': return this.appsBox();
        case 'plot': return this.startPlot();
        case '+': case '-': case '*': case '/': case '^': this.immediate(k, k); return;
        case '(': this.ins('('); return; case ')': this.ins(')'); return;
      }
      const IMM = { sin: 'SIN', cos: 'COS', tan: 'TAN', asin: 'ASIN', acos: 'ACOS', atan: 'ATAN', ln: 'LN', log: 'LOG', ex: 'EXP', tenx: 'ALOG', sqrt: '√', sq: 'SQ', inv: 'INV', xroot: 'XROOT', deriv: '∂', integ: '∫', sum: 'Σ', abs: 'ABS', fact: '!' };
      if (IMM[k]) { const c = IMM[k]; this.immediate(c, c === '!' ? '!' : c === 'XROOT' ? 'XROOT(' : c === '∂' ? '∂(' : undefined); return; }
    }
    /* ---------- soft menus ---------- */
    menuItems() {
      const id = this.menu.id;
      if (id === 'VAR') return [...this.cwd.vars.keys()].reverse().map((n) => ({ label: n, dir: isO(this.cwd.vars.get(n), 'dir'), act: (sh) => this.varKey(n, sh) }));
      if (id === 'ABC') return 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('').map((c) => ({ label: c, act: (sh) => this.ins(sh ? c.toLowerCase() : c) }));
      if (id === 'SOLVR') return this.solvrItems();
      return (MENUS[id] || []).map((n) => SUBMENU.has(n) ? { label: n, dir: true, act: () => { if (this.ctx() === 'prog' || this.ctx() === 'alg') { this.menu = { id: n, page: 0, back: id }; return; } this.menu = { id: n, page: 0, back: id }; } } : { label: n, act: () => this.menuCmd(n) });
    }
    menuCmd(n) {
      if (/^1_/.test(n)) { const u = n.slice(2); if (this.ed && /[\d.]$/.test(this.ed.text.slice(0, this.ed.pos))) { this.ins('_' + u); return; } if (this.ed) { const t = this.ed.text; this.ed = null; this.enter(t); } this.push({ t: 'unit', v: 1, u }); return; }
      if (n === 'EDIT') return this.key('down'); if (n === 'VIEW') { if (!this.S.length) throw E('Too Few Arguments'); this.view = { text: this.str(this.S[this.S.length - 1]), top: 0 }; return; }
      if (KW.has(n)) { this.ins((this.ed && !/\s$/.test(this.ed.text.slice(0, this.ed.pos)) && this.ed.pos ? ' ' : '') + n + ' '); return; }
      this.immediate(n, ['π', 'e', 'i'].includes(n) ? n : undefined);
    }
    varKey(n, sh) {
      const c = this.ctx();
      if (c === 'alg' || c === 'prog') { this.ins(c === 'alg' ? n : ((this.ed.text[this.ed.pos - 1] || ' ') === ' ' ? '' : ' ') + n + ' '); return; }
      if (this.ed) { const t = this.ed.text; this.ed = null; this.enter(t); if (this.job || this.err) return; }
      if (sh === 'l') { this.undo = this.S.slice(); this.push({ t: 'alg', a: { v: n } }); this.startJob(this.callName('STO', [])); return; }
      if (sh === 'r') { this.push(this.cwd.vars.get(n)); return; }
      this.doCmd(n);
    }
    softKey(k) {
      const sh = k[0] === 'l' ? 'l' : k[0] === 'r' ? 'r' : null, i = +k[k.length - 1] - 1, items = this.menuItems(), it = items[this.menu.page * 6 + i];
      if (!it) return; it.act(sh);
    }
    /* ---------- interactive stack ---------- */
    istKey(k) {
      const st = this.ist, n = this.S.length, at = () => this.S[n - st.sel];
      if (k === 'up') st.sel = Math.min(n, st.sel + 1); else if (k === 'down') st.sel = Math.max(1, st.sel - 1);
      else if (k === 'cancel' || k === 'enter') this.ist = null;
      else if (k === 'f1') { this.ist = null; this.ins(this.str(at())); }                       // ECHO
      else if (k === 'f2') this.view = { text: this.str(at()), top: 0 };                             // VIEW
      else if (k === 'f3') { this.push(at()); this.ist = null; }                                      // PICK
      else if (k === 'f4') { const o = this.S.splice(n - st.sel, 1)[0]; this.push(o); this.ist = null; } // ROLL
      else if (k === 'f5') { const o = this.S.pop(); this.S.splice(n - st.sel, 0, o); this.ist = null; } // ROLLD
      else if (k === 'f6') { const v = this.S.splice(n - st.sel, st.sel); this.push({ t: 'list', v }); this.ist = null; } // →LIST
      else if (k === 'del') { this.S.splice(n - st.sel, 1); if (!this.S.length) this.ist = null; else st.sel = Math.min(st.sel, this.S.length); }
    }
    /* ---------- MODE / APPS choose boxes ---------- */
    modeBox() {
      const m = this.mode;
      this.choose = { title: 'CALCULATOR MODES', items: () => ['Angle: ' + { RAD: 'Radians', DEG: 'Degrees', GRAD: 'Grads' }[m.angle], 'Number: ' + m.fmt + (m.fmt === 'STD' ? '' : ' ' + m.digits), 'Digits: ' + m.digits, 'CAS: ' + (m.exact ? 'Exact' : 'Approx'), 'Font: ' + (m.big ? 'Large' : 'Small')], sel: 0,
        pick: (i) => { if (i === 0) m.angle = { RAD: 'DEG', DEG: 'GRAD', GRAD: 'RAD' }[m.angle]; if (i === 1) m.fmt = { STD: 'FIX', FIX: 'SCI', SCI: 'ENG', ENG: 'STD' }[m.fmt]; if (i === 2) m.digits = (m.digits + 1) % 12; if (i === 3) m.exact = !m.exact; if (i === 4) m.big = !m.big; return true; } };
    }
    appsBox() {
      this.choose = { title: 'CHOOSE APPLICATION', items: () => ['1.Plot functions..', '2.Numeric solver..', '3.Statistics (MTH STAT)', '4.Programming (PRG)', '5.Symbolic (CAS)', '6.Matrices (MATRX)'], sel: 0,
        pick: (i) => { this.choose = null; if (i === 0) this.startPlot(); if (i === 1) { if (this.lookup('EQ') === undefined) throw E('Store an equation in EQ first'); this.menu = { id: 'SOLVR', page: 0 }; } if (i === 2) this.menu = { id: 'STAT', page: 0 }; if (i === 3) this.menu = { id: 'PRG', page: 0 }; if (i === 4) this.menu = { id: 'CAS', page: 0 }; if (i === 5) this.menu = { id: 'MATRX', page: 0 }; return false; } };
    }
    chooseKey(k) {
      const c = this.choose, n = c.items().length;
      if (k === 'up') c.sel = (c.sel + n - 1) % n; else if (k === 'down') c.sel = (c.sel + 1) % n;
      else if (k === 'enter' || k === 'f6') { if (!c.pick(c.sel)) this.choose = null; }
      else if (k === 'cancel' || k === 'f5') this.choose = null;
      else if (/^T:[1-9]$/.test(k) || /^[1-9]$/.test(k)) { const i = +k.slice(-1) - 1; if (i < n) { c.sel = i; if (!c.pick(i)) this.choose = null; } }
    }
    /* ---------- numeric solver (SOLVR menu) ---------- */
    solvrItems() {
      const eq = this.lookup('EQ'); if (!eq || !isO(eq, 'alg')) return [];
      const vs = varsOf(eq.a).filter((v) => !this.lookupFn(v));
      return vs.map((v) => ({ label: v, act: (sh) => this.solvrVar(v, sh, eq) })).concat([{ label: 'EXPR=', act: () => { const val = this.toNum({ t: 'alg', a: eq.a.op === '=' ? { op: '-', a: eq.a.a, b: eq.a.b } : eq.a }); this.push({ t: 'tag', tag: 'EXPR', v: val }); } }]);
    }
    lookupFn() { return false; }
    solvrVar(v, sh, eq) {
      if (this.ed) { const t = this.ed.text; this.ed = null; this.enter(t); if (this.job) return; }
      if (sh === 'l') {   // solve for v
        const cur = this.lookup(v), g = isNum(cur) ? num(cur) : 0, f = this.fnOf(eq, v);
        const r = this.rootNear(f, g); this.cwd.vars.set(v, +r.toPrecision(12)); this.push({ t: 'tag', tag: v, v: +r.toPrecision(12) }); this.msg = this.msg || 'Zero'; return;
      }
      if (sh === 'r') { const cur = this.lookup(v); this.push(cur === undefined ? { t: 'alg', a: { v } } : cur); return; }
      const o = this.pop(); const val = isO(o, 'tag') ? o.v : o; if (!isNum(val)) { this.push(o); throw E('Bad Argument Type'); }
      this.cwd.vars.set(v, val); this.msg = v + ': ' + this.str(val);
    }
    /* ---------- plotting ---------- */
    startPlot() {
      let eq = this.lookup('EQ');
      if (eq === undefined && this.S.length && (isO(this.S[this.S.length - 1], 'alg') || isO(this.S[this.S.length - 1], 'list'))) { eq = this.pop(); this.cwd.vars.set('EQ', eq); }
      if (eq === undefined) throw E('Put an expression on the stack or in EQ');
      const fs = (isO(eq, 'list') ? eq.v : [eq]).filter((o) => isO(o, 'alg'));
      if (!fs.length) throw E('Bad Argument Type');
      const pp = this.plot && this.plot.win || { xmin: -6.5, xmax: 6.5, ymin: -3.9, ymax: 4 };
      this.plot = { fs: fs.map((o) => this.fnOf(o, varsOf(o.a).find((v) => v !== 'π' && this.lookup(v) === undefined) || 'X')), labels: fs.map((o) => this.str(o)), win: pp, cx: 0, cy: 0, trace: false, fi: 0, coords: true, menu: 'MAIN', mark: null };
      this.scr = 'plot';
    }
    pxX(x) { const w = this.plot.win; return (x - w.xmin) / (w.xmax - w.xmin) * (this.W - 1); }
    pxY(y) { const w = this.plot.win, h = this.H - 11; return h - 1 - (y - w.ymin) / (w.ymax - w.ymin) * (h - 1); }
    plotKey(k) {
      const P = this.plot, w = P.win, dx = (w.xmax - w.xmin) / (this.W - 1), dy = (w.ymax - w.ymin) / (this.H - 12), f = P.fs[P.fi];
      if (k === 'cancel' || k === 'enter') { this.scr = 'stack'; return; }
      if (k === 'left' || k === 'right') { P.cx += (k === 'left' ? -1 : 1) * dx * 2; if (P.trace) P.cy = f(P.cx); return; }
      if (k === 'up' || k === 'down') { if (P.trace) { P.fi = (P.fi + 1) % P.fs.length; P.cy = P.fs[P.fi](P.cx); } else P.cy += (k === 'up' ? 1 : -1) * dy * 2; return; }
      const menus = {
        MAIN: [['ZOOM', () => { P.menu = 'ZOOM'; }], ['(X,Y)', () => { P.coords = !P.coords; this.push({ t: 'cx', re: +P.cx.toPrecision(10), im: +P.cy.toPrecision(10) }); }], ['TRACE', () => { P.trace = !P.trace; if (P.trace) P.cy = f(P.cx); }], ['FCN', () => { P.menu = 'FCN'; }], ['EDIT', () => { this.scr = 'stack'; this.push(this.lookup('EQ')); this.key('down'); }], ['CANCL', () => { this.scr = 'stack'; }]],
        ZOOM: [['IN', () => zoom(0.5)], ['OUT', () => zoom(2)], ['DFLT', () => { P.win = { xmin: -6.5, xmax: 6.5, ymin: -3.9, ymax: 4 }; }], ['AUTO', () => { let lo = Infinity, hi = -Infinity; for (let i = 0; i <= 200; i++) for (const g of P.fs) { const y = g(w.xmin + (w.xmax - w.xmin) * i / 200); if (isFinite(y)) { lo = Math.min(lo, y); hi = Math.max(hi, y); } } if (hi > lo) { const m = (hi - lo) * 0.08; P.win = Object.assign({}, w, { ymin: lo - m, ymax: hi + m }); } }], ['CENT', () => { const cx2 = P.cx, cy2 = P.cy, hx = (w.xmax - w.xmin) / 2, hy = (w.ymax - w.ymin) / 2; P.win = { xmin: cx2 - hx, xmax: cx2 + hx, ymin: cy2 - hy, ymax: cy2 + hy }; }], ['◄MENU', () => { P.menu = 'MAIN'; }]],
        FCN: [['ROOT', () => { const r = this.rootNear(f, P.cx); P.cx = r; P.cy = 0; const v = +r.toPrecision(12); this.push({ t: 'tag', tag: 'ROOT', v }); this.msg = 'ROOT: ' + this.fmtR(v); }], ['EXTR', () => { const span = (w.xmax - w.xmin) / 4, r = this.extremum(f, P.cx - span, P.cx + span); if (r === null) throw E('No extremum'); P.cx = r; P.cy = f(r); this.push({ t: 'tag', tag: 'EXTRM', v: +r.toPrecision(12) }); this.msg = 'EXTRM: ' + this.fmtR(+r.toPrecision(12)); }], ['SLOPE', () => { const h = 1e-5, s = +((f(P.cx + h) - f(P.cx - h)) / (2 * h)).toPrecision(10); this.push({ t: 'tag', tag: 'SLOPE', v: s }); this.msg = 'SLOPE: ' + this.fmtR(s); }], ['AREA', () => { if (P.mark === null) { P.mark = P.cx; this.msg = 'Mark set; move, then AREA'; return; } const a = simpson(f, P.mark, P.cx); P.mark = null; this.push({ t: 'tag', tag: 'AREA', v: +a.toPrecision(12) }); this.msg = 'AREA: ' + this.fmtR(+a.toPrecision(12)); }], ['F(X)', () => { const y = +f(P.cx).toPrecision(12); P.cy = y; this.push({ t: 'tag', tag: 'F(X)', v: y }); this.msg = 'F(X): ' + this.fmtR(y); }], ['◄MENU', () => { P.menu = 'MAIN'; }]],
      };
      const zoom = (z) => { const cx2 = (w.xmin + w.xmax) / 2, cy2 = (w.ymin + w.ymax) / 2; P.win = { xmin: cx2 - (cx2 - w.xmin) * z, xmax: cx2 + (w.xmax - cx2) * z, ymin: cy2 - (cy2 - w.ymin) * z, ymax: cy2 + (w.ymax - cy2) * z }; };
      P.items = menus[P.menu];
      if (/^f[1-6]$/.test(k)) { const it = P.items[+k[1] - 1]; if (it) it[1](); }
    }
    /* ---------- persistence ---------- */
    persist() {
      if (this.job) return;
      const dirOut = (d) => [...d.vars].map(([n, o]) => (isO(o, 'dir') ? [n, { dir: dirOut(o) }] : [n, this.strSafe(o)]));
      store.set('museum.rpl.' + this.model, { S: this.S.map((o) => this.strSafe(o)), home: dirOut(this.home), mode: this.mode });
    }
    strSafe(o) { const m = this.mode.fmt; this.mode.fmt = 'STD'; try { if (isReal(o) && !Number.isInteger(o)) return String(o).replace('e', 'E'); return this.str(o); } finally { this.mode.fmt = m; } }
    restore() {
      const d = store.get('museum.rpl.' + this.model); if (!d) return;
      try {
        if (d.mode) Object.assign(this.mode, d.mode);
        const ex = this.mode.exact; this.mode.exact = true;
        const one = (s) => { const r = this.parse(s); return r[0]; };
        const dirIn = (arr, parent, name) => { const dir = { t: 'dir', name, vars: new Map(), parent }; for (const [n, v] of arr) dir.vars.set(n, v && v.dir ? dirIn(v.dir, dir, n) : one(v)); return dir; };
        this.home = dirIn(d.home || [], null, 'HOME'); this.cwd = this.home;
        this.S = (d.S || []).map(one).map((o) => (isO(o, 'call') ? { t: 'alg', a: { v: o.v } } : o));
        this.mode.exact = ex;
      } catch (e) { this.S = []; }
    }
    /* ---------- drawing ---------- */
    clear() { this.fb.fill(0); }
    px(x, y, on = true) { x = Math.round(x); y = Math.round(y); if (x < 0 || y < 0 || x >= this.W || y >= this.H) return; const i = (y * this.W + x) * 4; if (on) { this.fb[i] = 0; this.fb[i + 1] = 0; this.fb[i + 2] = 0; this.fb[i + 3] = 255; } else { this.fb[i] = 255; this.fb[i + 1] = 255; this.fb[i + 2] = 255; this.fb[i + 3] = 255; } }
    rect(x, y, w, h, on = true) { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.px(x + i, y + j, on); }
    text(x, y, s, sc = 1, on = true) { for (let k = 0; k < s.length; k++) { const g = LCD.glyph[s[k]] || LCD.glyph['?']; for (let yy = 0; yy < 7; yy++) for (let xx = 0; xx < 5; xx++) if (g[yy][xx]) this.rect(x + k * 6 * sc + xx * sc, y + yy * sc, sc, sc, on); } }
    line(x0, y0, x1, y1) { const n = Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1)); for (let i = 0; i <= n; i++) this.px(x0 + (x1 - x0) * i / n, y0 + (y1 - y0) * i / n); }
    render() {
      if (!this.rpl) return;
      this.clear(); if (!this.power) return;
      if (this.scr === 'plot') return this.drawPlot();
      const W = this.W, H = this.H, sc = this.mode.big ? 2 : 1, cw = 6 * sc, lh = sc === 2 ? 16 : 9, cols = Math.floor((W - 2) / cw);
      // header
      if (this.err) { this.rect(0, 0, W, 19); const [a, b] = this.err.split('\n'); this.text(2, 1, a.slice(0, 43), 1, false); this.text(2, 10, (b || '').slice(0, 43), 1, false); }
      else {
        const sh = this.shift === '2nd' ? '↰' : this.shift === 'alpha' ? '↱' : ' ';
        this.text(1, 1, (this.mode.angle + ' XYZ ' + { 16: 'HEX', 10: 'DEC', 8: 'OCT', 2: 'BIN' }[this.base] + ' ' + (this.mode.exact ? 'R=' : 'R~') + " 'X'").slice(0, 34), 1);
        this.text(W - 30, 1, (this.halted ? 'HLT' : this.job ? 'BSY' : '   ') + sh, 1);
        const path = [], dd = []; for (let d = this.cwd; d; d = d.parent) dd.unshift(d.name);
        path.push('{ ' + dd.join(' ') + ' }'); this.text(1, 10, (this.msg || (this.halted && this.haltMsg) || path[0]).slice(0, 43), 1);
        this.rect(0, 18, W, 1);
      }
      const menuY = H - 9, bottom = menuY - 1;
      // command line (wraps)
      let edLines = [];
      if (this.ed) {
        const t = this.ed.text, rows = []; for (let i = 0; i <= t.length; i += cols) rows.push(i); const cr = Math.floor(this.ed.pos / cols); const first = Math.max(0, cr - 2);
        edLines = rows.slice(first, first + 3).map((st) => ({ st, s: t.slice(st, st + cols) }));
      }
      const promptH = this.wait && this.wait.input ? 10 : 0;
      const edH = edLines.length * lh, stackBot = bottom - edH - promptH, nlev = Math.floor((stackBot - 20) / lh);
      if (this.disp && this.disp.lines) {
        this.disp.lines.forEach((s, i) => { if (s !== undefined) this.text(1, 21 + (i) * lh, String(s).slice(0, cols), sc); });
      } else {
        for (let L = 1; L <= nlev; L++) {
          const y = stackBot - L * lh, o = this.S[this.S.length - L], lab = L + ':';
          const sel = this.ist && this.ist.sel === L;
          if (sel) this.rect(0, y - 1, W, lh - 1);
          this.text(1, y + (sc === 2 ? 3 : 0), lab, 1, !sel);
          if (o === undefined) continue;
          let s = this.str(o); const room = Math.floor((W - 2 - (lab.length * 6 + 4)) / cw); if (s.length > room) s = s.slice(0, room - 1) + '…';
          this.text(W - 1 - s.length * cw, y, s, sc, !sel);
        }
      }
      if (promptH) this.text(1, stackBot + 1, this.wait.input.slice(0, 43), 1);
      if (this.ed) {
        edLines.forEach((l, j) => { const y = stackBot + promptH + j * lh; this.text(1, y, l.s, sc); const cp = this.ed.pos - l.st; if (cp >= 0 && cp <= l.s.length && (cp < cols || j === edLines.length - 1)) { const cx = 1 + cp * cw; for (let yy = y - 1; yy < y + 7 * sc + 1; yy++) for (let xx = cx - 1; xx < cx + cw - 1; xx++) { const i = (yy * W + xx) * 4; if (xx >= 0 && yy >= 0 && xx < W && yy < H) { const on = this.fb[i + 3] === 255 && this.fb[i] === 0; this.px(xx, yy, !on); } } } });
      }
      this.drawMenu(this.ist ? ['ECHO', 'VIEW', 'PICK', 'ROLL', 'ROLLD', '→LIST'].map((l) => ({ label: l })) : null);
      if (this.view) this.drawView();
      if (this.choose) this.drawChoose();
    }
    drawMenu(fixed) {
      const W = this.W, y = this.H - 8, w = Math.floor(W / 6), items = fixed || this.menuItems().slice(this.menu.page * 6, this.menu.page * 6 + 6);
      for (let i = 0; i < 6; i++) {
        const it = items[i], x = i * w + (i ? 1 : 0); if (!it) continue;
        this.rect(x, y, w - 1, 8); if (it.dir) this.rect(x + w - 6, y, 5, 2, false);
        const s = it.label.slice(0, Math.floor((w - 2) / 6)); this.text(x + Math.max(1, Math.floor((w - 1 - s.length * 6) / 2)), y + 1, s, 1, false);
      }
    }
    drawView() { this.rect(0, 19, this.W, this.H - 28, false); const cols = Math.floor((this.W - 4) / 6), t = this.view.text, lines = []; for (let i = 0; i < t.length; i += cols) lines.push(t.slice(i, i + cols)); lines.slice(this.view.top, this.view.top + 14).forEach((l, j) => this.text(2, 21 + j * 9, l)); this.rect(0, 19, this.W, 1); }
    drawChoose() {
      const c = this.choose, it = c.items(), w = this.W - 30, h = 14 + it.length * 9, x = 15, y = Math.max(20, (this.H - 9 - h) / 2);
      this.rect(x - 2, y - 2, w + 4, h + 4); this.rect(x - 1, y - 1, w + 2, h + 2, false); this.rect(x, y, w, 10); this.text(x + (w - c.title.length * 6) / 2, y + 2, c.title, 1, false);
      it.forEach((s, i) => { const yy = y + 12 + i * 9; if (i === c.sel) this.rect(x, yy - 1, w, 9); this.text(x + 3, yy, s.slice(0, Math.floor(w / 6) - 1), 1, i !== c.sel); });
      this.drawMenu(['', '', '', '', 'CANCL', 'OK'].map((l) => (l ? { label: l } : null)));
    }
    drawPlot() {
      const P = this.plot, w = P.win, W = this.W, gh = this.H - 10;
      const x0 = this.pxX(0), y0 = this.pxY(0);
      if (y0 >= 0 && y0 < gh) for (let x = 0; x < W; x++) this.px(x, y0); if (x0 >= 0 && x0 < W) for (let y = 0; y < gh; y++) this.px(x0, y);
      for (let t = Math.ceil(w.xmin); t <= w.xmax; t++) { const px = this.pxX(t); if (y0 >= 0 && y0 < gh) { this.px(px, y0 - 1); this.px(px, y0 + 1); } }
      for (let t = Math.ceil(w.ymin); t <= w.ymax; t++) { const py = this.pxY(t); if (x0 >= 0 && x0 < W) { this.px(x0 - 1, py); this.px(x0 + 1, py); } }
      P.fs.forEach((f) => { let prev = null; for (let px = 0; px < W; px++) { const x = w.xmin + (w.xmax - w.xmin) * px / (W - 1), y = f(x); if (!isFinite(y)) { prev = null; continue; } const py = this.pxY(y); if (prev && Math.abs(py - prev) < gh && ((py >= 0 && py < gh) || (prev >= 0 && prev < gh))) this.line(px - 1, Math.max(-1, Math.min(gh, prev)), px, Math.max(-1, Math.min(gh, py))); prev = py; } });
      const cx = Math.round(this.pxX(P.cx)), cy = Math.round(this.pxY(P.cy));
      for (let d = -4; d <= 4; d++) { if (d) { this.px(cx + d, cy, !(this.at(cx + d, cy))); this.px(cx, cy + d, !(this.at(cx, cy + d))); } }
      if (P.mark !== null) { const mx = Math.round(this.pxX(P.mark)); for (let y = 0; y < gh; y += 3) this.px(mx, y); }
      this.rect(0, gh, W, 10, false);
      const info = (this.err && this.err.replace('\n', ' ')) || this.msg || (P.coords ? 'X:' + this.fmtR(+P.cx.toPrecision(6)) + ' Y:' + this.fmtR(+P.cy.toPrecision(6)) : '');
      if (info && (this.err || this.msg || P.trace || P.coords)) { this.rect(0, gh - 9, Math.min(W, info.length * 6 + 3), 9, false); this.text(1, gh - 8, info.slice(0, 43)); }
      if (!P.items) this.plotKey('nop');
      this.drawMenu(P.items.map(([l]) => ({ label: l })));
    }
    at(x, y) { if (x < 0 || y < 0 || x >= this.W || y >= this.H) return false; return this.fb[(y * this.W + x) * 4 + 3] === 255 && this.fb[(y * this.W + x) * 4] === 0; }
  }

  /* ================= helpers ================= */
  function gammaF(x) { if (Number.isInteger(x) && x > 0 && x < 171) { let r = 1; for (let k = 2; k < x; k++) r *= k; return r; } const g = 7, c = [0.99999999999980993, 676.5203681218851, -1259.1392167224028, 771.32342877765313, -176.61502916214059, 12.507343278686905, -0.13857109526572012, 9.9843695780195716e-6, 1.5056327351493116e-7]; if (x < 0.5) return Math.PI / (Math.sin(Math.PI * x) * gammaF(1 - x)); x -= 1; let a = c[0]; const t = x + g + 0.5; for (let i = 1; i < 9; i++) a += c[i] / (x + i); return Math.sqrt(2 * Math.PI) * t ** (x + 0.5) * Math.exp(-t) * a; }
  function comb(n, k) { if (k < 0 || k > n) return 0; let r = 1; for (let i = 1; i <= k; i++) r = r * (n - k + i) / i; return Math.round(r); }
  function simpson(f, a, b) { const n = 400, h = (b - a) / n; let s = f(a) + f(b); for (let i = 1; i < n; i++) s += f(a + i * h) * (i % 2 ? 4 : 2); return s * h / 3; }
  function splitTop(s) { const out = []; let d = 0, cur = ''; for (const ch of s) { if ('([{'.includes(ch)) d++; if (')]}'.includes(ch)) d--; if (ch === ',' && d === 0) { out.push(cur); cur = ''; } else cur += ch; } if (cur.trim()) out.push(cur); return out.map((x) => x.trim()); }
  function dims(o) { return isO(o, 'vec') ? [o.v.length] : [o.v.length, o.v[0].length]; }
  const toC = (x) => (isO(x, 'cx') ? x : { t: 'cx', re: num(x), im: 0 });
  const mkC = (re, im) => { const m = Math.max(Math.abs(re), Math.abs(im)); if (Math.abs(re) < 1e-14 * m) re = 0; if (Math.abs(im) < 1e-14 * Math.max(1, m)) return re; return { t: 'cx', re, im }; };
  function cxOp(op, a, b) {
    switch (op) {
      case '+': return mkC(a.re + b.re, a.im + b.im); case '-': return mkC(a.re - b.re, a.im - b.im);
      case '*': return mkC(a.re * b.re - a.im * b.im, a.re * b.im + a.im * b.re);
      case '/': { const d = b.re * b.re + b.im * b.im; if (!d) throw E('Infinite Result'); return mkC((a.re * b.re + a.im * b.im) / d, (a.im * b.re - a.re * b.im) / d); }
      case '^': { const r = Math.hypot(a.re, a.im), th = Math.atan2(a.im, a.re); if (!r) return 0; const lr = Math.log(r), nr = Math.exp(b.re * lr - b.im * th), nt = b.im * lr + b.re * th; return mkC(nr * Math.cos(nt), nr * Math.sin(nt)); }
    }
    throw E('Bad Argument Type');
  }
  function cxFn(name, a) {
    const r = Math.hypot(a.re, a.im), th = Math.atan2(a.im, a.re);
    switch (name) {
      case 'ABS': return r; case 'ARG': return th; case 'RE': return a.re; case 'IM': return a.im; case 'CONJ': return mkC(a.re, -a.im); case 'NEG': return mkC(-a.re, -a.im);
      case '√': return mkC(Math.sqrt(r) * Math.cos(th / 2), Math.sqrt(r) * Math.sin(th / 2));
      case 'LN': if (!r) throw E('Infinite Result'); return mkC(Math.log(r), th); case 'LOG': return mkC(Math.log(r) / Math.LN10, th / Math.LN10);
      case 'EXP': return mkC(Math.exp(a.re) * Math.cos(a.im), Math.exp(a.re) * Math.sin(a.im));
      case 'INV': return cxOp('/', { re: 1, im: 0 }, a); case 'SQ': return cxOp('*', a, a);
      case 'SIGN': return r ? mkC(a.re / r, a.im / r) : 0;
    }
    throw E('Bad Argument Type');
  }

  /* ================= built-in commands ================= */
  const BUILTIN = {};
  const def = (names, n, f) => { for (const nm of names.split(' ')) BUILTIN[nm] = function (fr) { const a = this.take(n); const r = f.apply(this, a.concat([fr])); if (r === undefined) return; if (Array.isArray(r)) r.forEach((x) => this.push(x)); else this.push(r); }; };
  const raw = (names, f) => { for (const nm of names.split(' ')) BUILTIN[nm] = f; };
  // stack
  def('DUP', 1, (a) => [a, a]); def('DROP', 1, () => {}); def('SWAP', 2, (a, b) => [b, a]); def('OVER', 2, (a, b) => [a, b, a]);
  def('ROT', 3, (a, b, c) => [b, c, a]); def('UNROT', 3, (a, b, c) => [c, a, b]); def('DUP2', 2, (a, b) => [a, b, a, b]); def('DROP2', 2, () => {});
  def('NIP', 2, (a, b) => b); def('PICK3', 3, (a, b, c) => [a, b, c, a]);
  raw('DEPTH', function () { this.push(BigInt(this.S.length)); }); raw('CLEAR', function () { this.S = []; });
  raw('PICK', function () { const n = this.int(this.pop()); if (n < 1 || n > this.S.length) throw E('Too Few Arguments'); this.push(this.S[this.S.length - n]); });
  raw('ROLL', function () { const n = this.int(this.pop()); if (n > this.S.length) throw E('Too Few Arguments'); if (n > 0) this.push(this.S.splice(this.S.length - n, 1)[0]); });
  raw('ROLLD', function () { const n = this.int(this.pop()); if (n > this.S.length) throw E('Too Few Arguments'); if (n > 0) { const o = this.S.pop(); this.S.splice(this.S.length - n + 1, 0, o); } });
  raw('DUPN', function () { const n = this.int(this.pop()); if (n > this.S.length) throw E('Too Few Arguments'); this.S.push(...this.S.slice(this.S.length - n)); });
  raw('DROPN', function () { const n = this.int(this.pop()); if (n > this.S.length) throw E('Too Few Arguments'); this.S.length -= n; });
  raw('NDUPN', function () { const n = this.int(this.pop()), o = this.pop(); for (let i = 0; i < n; i++) this.push(o); this.push(BigInt(n)); });
  // arithmetic
  def('+', 2, function (a, b) { return this.arith('+', a, b); }); def('-', 2, function (a, b) { return this.arith('-', a, b); });
  def('*', 2, function (a, b) { return this.arith('*', a, b); }); def('/', 2, function (a, b) { return this.arith('/', a, b); }); def('^', 2, function (a, b) { return this.arith('^', a, b); });
  BUILTIN['×'] = BUILTIN['*']; BUILTIN['÷'] = BUILTIN['/']; BUILTIN['−'] = BUILTIN['-'];
  def('ADD', 2, function (a, b) { if (isO(a, 'list') && isO(b, 'list')) return { t: 'list', v: a.v.map((x, i) => this.arith('+', x, b.v[i])) }; if (isO(a, 'list')) return { t: 'list', v: a.v.map((x) => this.arith('+', x, b)) }; return this.arith('+', a, b); });
  for (const f of FN1) if (!['NEG'].includes(f)) def(f, 1, function (a) { return this.func(f, a); });
  def('NEG', 1, function (a) { if (isO(a, 'vec') || isO(a, 'mat')) return this.arrArith('*', a, -1n); return this.func('NEG', a); });
  BUILTIN.SQRT = BUILTIN['√'];
  def('ABS', 1, function (a) { if (isO(a, 'vec')) return Math.hypot(...a.v.map(num)); if (isO(a, 'mat')) return Math.hypot(...a.v.flat().map(num)); return this.func('ABS', a); });
  def('INV', 1, function (a) { if (isO(a, 'mat')) return this.matInv(a); if (isInt(a)) { if (a === 0n) throw E('Infinite Result'); return this.numOp('/', 1n, a); } return this.func('INV', a); });
  def('SQ', 1, function (a) { if (isO(a, 'mat')) return this.arrArith('*', a, a); if (isInt(a)) return a * a; return this.func('SQ', a); });
  def('!', 1, function (a) { if (isInt(a)) { if (a < 0n) throw E('Bad Argument Value'); if (a > 3000n) throw E('Too large'); let r = 1n; for (let k = 2n; k <= a; k++) r *= k; return r; } if (isReal(a)) return gammaF(a + 1); if (isO(a, 'alg')) return this.alg({ op: '!', a: a.a }); throw E('Bad Argument Type'); });
  BUILTIN.FACT = BUILTIN['!'];
  def('XROOT', 2, function (y, x) { if (isInt(y) && isInt(x) && x > 0n) { const r = BigInt(Math.round(Math.pow(Number(y < 0n ? -y : y), 1 / Number(x)))); if (r ** x === (y < 0n ? -y : y) && (y >= 0n || x % 2n === 1n)) return y < 0n ? -r : r; } return this.evN({ f: 'XROOT', args: [{ r: num(x) }, { r: num(y) }] }); });
  def('MOD', 2, function (a, b) { if (isInt(a) && isInt(b)) { if (!b) throw E('Infinite Result'); const r = a % b; return r && (r < 0n) !== (b < 0n) ? r + b : r; } const x = num(a), y = num(b); return y ? x - y * Math.floor(x / y) : x; });
  def('MIN', 2, function (a, b) { return num(a) <= num(b) ? a : b; }); def('MAX', 2, function (a, b) { return num(a) >= num(b) ? a : b; });
  def('%', 2, function (a, b) { return num(a) * num(b) / 100; }); def('%CH', 2, function (a, b) { return 100 * (num(b) - num(a)) / num(a); }); def('%T', 2, function (a, b) { return 100 * num(b) / num(a); });
  for (const f of ['FLOOR', 'CEIL', 'IP', 'FP', 'SIGN']) def(f, 1, function (a) { return this.func(f, a); });
  def('RND', 2, function (a, n) { const k = this.int(n); return +num(a).toFixed(Math.max(0, Math.min(11, k))); });
  def('D→R', 1, (a) => num(a) * Math.PI / 180); def('R→D', 1, (a) => num(a) * 180 / Math.PI);
  def('COMB', 2, function (n, k) { if (isInt(n) && isInt(k)) { if (k < 0n || k > n) return 0n; let r = 1n; for (let i = 1n; i <= k; i++) r = r * (n - k + i) / i; return r; } return comb(num(n), num(k)); });
  def('PERM', 2, function (n, k) { if (isInt(n) && isInt(k)) { let r = 1n; for (let i = 0n; i < k; i++) r *= n - i; return r; } return comb(num(n), num(k)) * gammaF(num(k) + 1); });
  def('RAND', 0, () => Math.random()); def('RDZ', 1, () => {});
  def('GCD', 2, function (a, b) { if (isInt(a) && isInt(b)) return gcdB(a, b); throw E('Bad Argument Type'); });
  def('LCM', 2, function (a, b) { if (isInt(a) && isInt(b)) { const g = gcdB(a, b); return g ? (a * b < 0n ? -a * b : a * b) / g : 0n; } throw E('Bad Argument Type'); });
  def('ISPRIME?', 1, function (a) { const n = isInt(a) ? a : BigInt(Math.round(num(a))); if (n < 2n) return 0; for (let d = 2n; d * d <= n; d++) if (n % d === 0n) return 0; return 1; });
  def('IDIV2', 2, function (a, b) { if (!isInt(a) || !isInt(b) || !b) throw E('Bad Argument Type'); return [a / b, a % b]; });
  def('π', 0, function () { return this.mode.exact ? { t: 'alg', a: { v: 'π' } } : Math.PI; }); BUILTIN.PI = BUILTIN['π'];
  def('e', 0, function () { return this.mode.exact ? { t: 'alg', a: { v: 'e' } } : Math.E; });
  def('i', 0, () => ({ t: 'cx', re: 0, im: 1 }));
  // complex
  def('R→C', 2, (a, b) => ({ t: 'cx', re: num(a), im: num(b) })); def('C→R', 1, (c) => [toC(c).re, toC(c).im]);
  def('RE', 1, function (a) { return isO(a, 'cx') ? a.re : isNum(a) ? a : this.func('RE', a); }); def('IM', 1, function (a) { return isO(a, 'cx') ? a.im : isNum(a) ? (isInt(a) ? 0n : 0) : this.func('IM', a); });
  def('CONJ', 1, function (a) { return isO(a, 'cx') ? mkC(a.re, -a.im) : a; }); def('ARG', 1, function (a) { const c = toC(a); return Math.atan2(c.im, c.re) / (this.mode.angle === 'DEG' ? Math.PI / 180 : 1); });
  // comparisons / logic
  const cmpF = (op) => function (a, b) {
    if (op === '==' && (!isNum(a) || !isNum(b))) { if ((isO(a, 'alg') || isO(b, 'alg')) && !(isNum(a) && isNum(b))) { try { return this.bool(this.toNum(a) === this.toNum(b)); } catch (e) { return this.alg({ op: '==', a: this.toNode(a), b: this.toNode(b) }); } } return this.bool(this.str(a) === this.str(b)); }
    if (op === '≠' && (!isNum(a) || !isNum(b))) return this.bool(this.str(a) !== this.str(b));
    if (isO(a, 'str') && isO(b, 'str')) { const c = a.v < b.v ? -1 : a.v > b.v ? 1 : 0; return this.bool({ '<': c < 0, '>': c > 0, '≤': c <= 0, '≥': c >= 0 }[op]); }
    if ((isO(a, 'alg') && hasVar(a.a)) || (isO(b, 'alg') && hasVar(b.a))) return this.alg({ op, a: this.toNode(a), b: this.toNode(b) });
    const x = this.toNum(a), y = this.toNum(b); if (!isReal(x) || !isReal(y)) throw E('Bad Argument Type');
    return this.bool({ '==': x === y, '≠': x !== y, '<': x < y, '>': x > y, '≤': x <= y, '≥': x >= y }[op]);
  };
  for (const op of ['==', '≠', '<', '>', '≤', '≥']) def(op, 2, cmpF(op));
  BUILTIN['<='] = BUILTIN['≤']; BUILTIN['>='] = BUILTIN['≥']; BUILTIN['!='] = BUILTIN['≠'];
  def('=', 2, function (a, b) { return { t: 'alg', a: { op: '=', a: this.toNode(a), b: this.toNode(b) } }; });
  const bw = (f, g) => function (a, b) { if (isO(a, 'bin') || isO(b, 'bin')) { const v = (o) => (isO(o, 'bin') ? o.v : BigInt(Math.trunc(num(o)))); return this.bin(g(v(a), v(b))); } return this.bool(f(this.truth(a), this.truth(b))); };
  def('AND', 2, bw((x, y) => x && y, (x, y) => x & y)); def('OR', 2, bw((x, y) => x || y, (x, y) => x | y)); def('XOR', 2, bw((x, y) => x !== y, (x, y) => x ^ y));
  def('NOT', 1, function (a) { if (isO(a, 'bin')) return this.bin(~a.v); return this.bool(!this.truth(a)); });
  def('SAME', 2, function (a, b) { return this.bool(this.str(a) === this.str(b)); });
  def('TYPE', 1, function (a) { if (isReal(a)) return 0; if (isInt(a)) return 28; return { bin: 10, unit: 13, cx: 1, str: 2, vec: 3, mat: 3, list: 5, alg: a.a && a.a.v !== undefined ? 6 : 9, prog: 8, tag: 12, dir: 15 }[a.t] ?? 0; });
  // variables
  raw('STO', function () { const [o, n] = this.take(2); const name = this.varName(n); if (BUILTIN[name] || KW.has(name)) { this.S.push(o, n); throw E('Invalid Name'); } this.cwd.vars.set(name, o); });
  raw('▶', function () { BUILTIN.STO.call(this); });
  raw('RCL', function () { const n = this.pop(), name = this.varName(n), v = this.lookup(name); if (v === undefined) { this.push(n); throw E('Undefined Name'); } this.push(v); });
  raw('PURGE', function () { const n = this.pop(); const names = isO(n, 'list') ? n.v.map((x) => this.varName(isO(x, 'call') ? { t: 'alg', a: { v: x.v } } : x)) : [this.varName(n)]; for (const nm of names) this.cwd.vars.delete(nm); });
  for (const [nm, op] of [['STO+', '+'], ['STO-', '-']]) raw(nm, function () { let [a, b] = this.take(2); if (isO(a, 'alg') && a.a.v !== undefined) [a, b] = [b, a]; const name = this.varName(b), v = this.lookup(name); if (v === undefined) throw E('Undefined Name'); this.cwd.vars.set(name, this.arith(op, v, a)); });
  for (const [nm, d] of [['INCR', 1n], ['DECR', -1n]]) raw(nm, function () { const n = this.pop(), name = this.varName(n), v = this.lookup(name); if (v === undefined) throw E('Undefined Name'); const r = this.arith('+', v, isInt(v) ? d : Number(d)); this.cwd.vars.set(name, r); this.push(r); });
  raw('VARS', function () { this.push({ t: 'list', v: [...this.cwd.vars.keys()].map((v) => ({ t: 'call', v })) }); });
  raw('CRDIR', function () { const name = this.varName(this.pop()); this.cwd.vars.set(name, { t: 'dir', name, vars: new Map(), parent: this.cwd }); });
  raw('PGDIR', function () { const name = this.varName(this.pop()); this.cwd.vars.delete(name); });
  raw('UPDIR', function () { if (this.cwd.parent) this.cwd = this.cwd.parent; }); raw('HOME', function () { this.cwd = this.home; });
  raw('PATH', function () { const d = []; for (let x = this.cwd; x; x = x.parent) d.unshift({ t: 'call', v: x.name }); this.push({ t: 'list', v: d }); });
  // evaluation
  raw('EVAL', function* (fr) { const o = this.pop(); yield* this.evalObj(o, fr); });
  raw('→NUM', function (fr) { this.push(this.toNum(this.pop(), fr)); }); BUILTIN.XNUM = BUILTIN['→NUM'];
  raw('IFT', function* (fr) { const [c, t] = this.take(2); if (this.truth(c)) yield* this.evalObj(t, fr); });
  raw('IFTE', function* (fr) { const [c, t, f] = this.take(3); yield* this.evalObj(this.truth(c) ? t : f, fr); });
  // lists
  raw('→LIST', function () { const n = this.int(this.pop()); this.push({ t: 'list', v: this.take(n) }); });
  raw('LIST→', function () { const l = this.pop(); if (!isO(l, 'list')) { this.push(l); throw E('Bad Argument Type'); } l.v.forEach((x) => this.push(x)); this.push(BigInt(l.v.length)); });
  raw('OBJ→', function () {
    const o = this.pop();
    if (isO(o, 'list')) { o.v.forEach((x) => this.push(x)); this.push(BigInt(o.v.length)); return; }
    if (isO(o, 'cx')) { this.push(o.re, o.im); return; } if (isO(o, 'tag')) { this.push(o.v, { t: 'str', v: o.tag }); return; }
    if (isO(o, 'str')) { this.S.push(...this.parse(o.v).map((x) => (isO(x, 'call') ? { t: 'alg', a: { v: x.v } } : x))); return; }
    if (isO(o, 'vec')) { o.v.forEach((x) => this.push(x)); this.push({ t: 'list', v: [BigInt(o.v.length)] }); return; }
    if (isO(o, 'mat')) { o.v.flat().forEach((x) => this.push(x)); this.push({ t: 'list', v: [BigInt(o.v.length), BigInt(o.v[0].length)] }); return; }
    if (isO(o, 'alg') && o.a.op) { const x = o.a; if (x.b) { this.push(this.alg(x.a), this.alg(x.b), BigInt(2), { t: 'call', v: x.op }); } else { this.push(this.alg(x.a), 1n, { t: 'call', v: x.op === 'neg' ? 'NEG' : x.op }); } return; }
    if (isO(o, 'alg') && o.a.f) { o.a.args.forEach((a) => this.push(this.alg(a))); this.push(BigInt(o.a.args.length), { t: 'call', v: o.a.f }); return; }
    this.push(o);
  });
  BUILTIN['ARRY→'] = BUILTIN['OBJ→']; BUILTIN['V→'] = BUILTIN['OBJ→']; BUILTIN['DTAG'] = function () { const o = this.pop(); this.push(isO(o, 'tag') ? o.v : o); };
  raw('→ARRY', function () { const d = this.pop(); if (isO(d, 'list')) { const [r, c] = d.v.map((x) => this.int(x)); const xs = this.take(r * c).map(this.numOnly); const v = []; for (let i = 0; i < r; i++) v.push(xs.slice(i * c, i * c + c)); this.push({ t: 'mat', v }); return; } const n = this.int(d); this.push({ t: 'vec', v: this.take(n).map(this.numOnly) }); });
  def('→V2', 2, (a, b) => ({ t: 'vec', v: [a, b] })); def('→V3', 3, (a, b, c) => ({ t: 'vec', v: [a, b, c] }));
  def('→TAG', 2, function (o, t) { return { t: 'tag', tag: isO(t, 'str') ? t.v : this.varName(t), v: o }; });
  const seqOf = (o) => { if (isO(o, 'list') || isO(o, 'vec')) return o.v; if (isO(o, 'str')) return o.v.split(''); if (isO(o, 'mat')) return o.v.flat(); throw E('Bad Argument Type'); };
  def('SIZE', 1, function (o) { if (isO(o, 'mat')) return { t: 'list', v: [BigInt(o.v.length), BigInt(o.v[0].length)] }; if (isO(o, 'alg')) return 1n; return BigInt(seqOf(o).length); });
  def('GET', 2, function (o, i) {
    if (isO(o, 'mat')) { const [r, c] = isO(i, 'list') ? i.v.map((x) => this.int(x)) : [Math.ceil(this.int(i) / o.v[0].length), ((this.int(i) - 1) % o.v[0].length) + 1]; const v = o.v[r - 1] && o.v[r - 1][c - 1]; if (v === undefined) throw E('Bad Argument Value'); return v; }
    const s = seqOf(o), k = this.int(isO(i, 'list') ? i.v[0] : i); if (k < 1 || k > s.length) throw E('Bad Argument Value'); const v = s[k - 1]; return isO(o, 'str') ? { t: 'str', v } : isO(v, 'call') ? { t: 'alg', a: { v: v.v } } : v;
  });
  def('PUT', 3, function (o, i, x) {
    if (isO(o, 'mat')) { const [r, c] = isO(i, 'list') ? i.v.map((y) => this.int(y)) : [1, this.int(i)]; const v = o.v.map((row) => row.slice()); if (!v[r - 1] || c < 1 || c > v[0].length) throw E('Bad Argument Value'); v[r - 1][c - 1] = this.numOnly(x); return { t: 'mat', v }; }
    const k = this.int(isO(i, 'list') ? i.v[0] : i), s = seqOf(o).slice(); if (k < 1 || k > s.length) throw E('Bad Argument Value');
    if (isO(o, 'str')) { s[k - 1] = isO(x, 'str') ? x.v : this.str(x); return { t: 'str', v: s.join('') }; }
    s[k - 1] = isO(o, 'vec') ? this.numOnly(x) : x; return { t: o.t, v: s };
  });
  def('HEAD', 1, function (o) { const s = seqOf(o); if (!s.length) throw E('Bad Argument Value'); return isO(o, 'str') ? { t: 'str', v: s[0] } : s[0]; });
  def('TAIL', 1, function (o) { const s = seqOf(o); return isO(o, 'str') ? { t: 'str', v: o.v.slice(1) } : { t: 'list', v: s.slice(1) }; });
  def('SUB', 3, function (o, a, b) { const i = this.int(a), j = this.int(b); if (isO(o, 'str')) return { t: 'str', v: o.v.slice(i - 1, j) }; return { t: 'list', v: seqOf(o).slice(i - 1, j) }; });
  def('POS', 2, function (o, x) { if (isO(o, 'str')) return BigInt(o.v.indexOf(isO(x, 'str') ? x.v : this.str(x)) + 1); const s = seqOf(o).map((y) => this.str(y)); return BigInt(s.indexOf(this.str(x)) + 1); });
  def('REVLIST', 1, function (o) { return { t: 'list', v: seqOf(o).slice().reverse() }; });
  def('SORT', 1, function (o) { const s = seqOf(o).slice(); if (s.every((x) => isO(x, 'str'))) s.sort((a, b) => (a.v < b.v ? -1 : a.v > b.v ? 1 : 0)); else s.sort((a, b) => this.toNum(a) - this.toNum(b)); return { t: 'list', v: s }; });
  def('ΣLIST', 1, function (o) { return seqOf(o).reduce((s, x) => this.arith('+', s, x), 0n); });
  def('ΠLIST', 1, function (o) { return seqOf(o).reduce((s, x) => this.arith('*', s, x), 1n); });
  def('ΔLIST', 1, function (o) { const s = seqOf(o); return { t: 'list', v: s.slice(1).map((x, i) => this.arith('-', x, s[i])) }; });
  const stat = (f) => function (o) { const s = seqOf(o).map((x) => this.toNum(x)); if (!s.length) throw E('Bad Argument Value'); return f(s); };
  def('MEAN', 1, stat((s) => s.reduce((a, b) => a + b, 0) / s.length));
  def('VAR', 1, stat((s) => { const m = s.reduce((a, b) => a + b, 0) / s.length; return s.reduce((a, b) => a + (b - m) ** 2, 0) / (s.length - 1); }));
  def('SDEV', 1, stat((s) => { const m = s.reduce((a, b) => a + b, 0) / s.length; return Math.sqrt(s.reduce((a, b) => a + (b - m) ** 2, 0) / (s.length - 1)); }));
  def('MEDIAN', 1, stat((s) => { const t = s.slice().sort((a, b) => a - b), n = t.length; return n % 2 ? t[(n - 1) / 2] : (t[n / 2 - 1] + t[n / 2]) / 2; }));
  raw('SEQ', function* (fr) { const [ex, v, a, b, st] = this.take(5); const name = this.varName(v), out = []; for (let k = a, g = 0; num(st) >= 0 ? num(k) <= num(b) : num(k) >= num(b); k = this.add(k, st), g++) { const loc = new Map([[name, k]]); const d = this.S.length; yield* this.evalObj(ex, [loc].concat(fr)); out.push(...this.S.splice(d)); if (g % 300 === 299) yield 'tick'; } this.push({ t: 'list', v: out }); });
  raw('DOLIST', function* (fr) {
    const f = this.pop(); let n = 1, top = this.S[this.S.length - 1]; if (isNum(top)) { n = this.int(this.pop()); }
    const lists = this.take(n); if (!lists.every((l) => isO(l, 'list'))) throw E('Bad Argument Type'); const len = Math.min(...lists.map((l) => l.v.length)), out = [];
    for (let i = 0; i < len; i++) { const d = this.S.length; lists.forEach((l) => this.push(l.v[i])); yield* this.evalObj(f, fr); out.push(...this.S.splice(d)); }
    this.push({ t: 'list', v: out });
  });
  BUILTIN.MAP = function* (fr) { const [l, f] = this.take(2); if (!isO(l, 'list')) throw E('Bad Argument Type'); const out = []; for (const x of l.v) { const d = this.S.length; this.push(x); yield* this.evalObj(f, fr); out.push(...this.S.splice(d)); } this.push({ t: 'list', v: out }); };
  raw('DOSUBS', function* (fr) { const [l, nn, f] = this.take(3); const n = this.int(nn), out = []; for (let i = 0; i + n <= l.v.length; i++) { const d = this.S.length; l.v.slice(i, i + n).forEach((x) => this.push(x)); yield* this.evalObj(f, fr); out.push(...this.S.splice(d)); } this.push({ t: 'list', v: out }); });
  raw('STREAM', function* (fr) { const [l, f] = this.take(2); if (!isO(l, 'list') || !l.v.length) throw E('Bad Argument Type'); this.push(l.v[0]); for (const x of l.v.slice(1)) { this.push(x); yield* this.evalObj(f, fr); } });
  // strings
  def('→STR', 1, function (o) { return { t: 'str', v: isO(o, 'str') ? o.v : this.str(o) }; });
  raw('STR→', function* (fr) { const s = this.pop(); if (!isO(s, 'str')) throw E('Bad Argument Type'); yield* this.runCode(this.compile({ t: 'prog', toks: this.parse(s.v) }), fr); });
  def('NUM', 1, (s) => BigInt((s.v || ' ').codePointAt(0))); def('CHR', 1, function (n) { return { t: 'str', v: String.fromCodePoint(this.int(n)) }; });
  // vectors & matrices
  def('DOT', 2, function (a, b) { if (!isO(a, 'vec') || !isO(b, 'vec') || a.v.length !== b.v.length) throw E('Invalid Dimension'); return a.v.reduce((s, x, i) => this.numOp('+', s, this.numOp('*', x, b.v[i])), 0n); });
  def('CROSS', 2, function (a, b) { const [x1, y1, z1] = a.v.concat([0n, 0n]).slice(0, 3), [x2, y2, z2] = b.v.concat([0n, 0n]).slice(0, 3), m = (p, q) => this.numOp('*', p, q), s = (p, q) => this.numOp('-', p, q); return { t: 'vec', v: [s(m(y1, z2), m(z1, y2)), s(m(z1, x2), m(x1, z2)), s(m(x1, y2), m(y1, x2))] }; });
  def('DET', 1, function (m) {
    if (!isO(m, 'mat') || m.v.length !== m.v[0].length) throw E('Invalid Dimension');
    if (m.v.flat().every(isInt)) { const A = m.v.map((r) => r.slice()), n = A.length; let sign = 1n, prev = 1n; for (let k = 0; k < n - 1; k++) { if (A[k][k] === 0n) { const p = A.findIndex((r, i) => i > k && r[k] !== 0n); if (p < 0) return 0n; [A[k], A[p]] = [A[p], A[k]]; sign = -sign; } for (let i = k + 1; i < n; i++) for (let j = k + 1; j < n; j++) A[i][j] = (A[i][j] * A[k][k] - A[i][k] * A[k][j]) / prev; prev = A[k][k]; } return sign * A[n - 1][n - 1]; }
    const A = m.v.map((r) => r.map(num)), n = A.length; let d = 1; for (let c = 0; c < n; c++) { let p = c; for (let r = c + 1; r < n; r++) if (Math.abs(A[r][c]) > Math.abs(A[p][c])) p = r; if (!A[p][c]) return 0; if (p !== c) { [A[c], A[p]] = [A[p], A[c]]; d = -d; } d *= A[c][c]; for (let r = c + 1; r < n; r++) { const f = A[r][c] / A[c][c]; for (let j = c; j < n; j++) A[r][j] -= f * A[c][j]; } } return d;
  });
  def('TRN', 1, (m) => (isO(m, 'vec') ? { t: 'mat', v: m.v.map((x) => [x]) } : { t: 'mat', v: m.v[0].map((_, j) => m.v.map((r) => r[j])) }));
  def('IDN', 1, function (n) { const k = isO(n, 'mat') ? n.v.length : this.int(n); return { t: 'mat', v: Array.from({ length: k }, (_, i) => Array.from({ length: k }, (_, j) => (i === j ? 1n : 0n))) }; });
  def('CON', 2, function (d, x) { if (isO(d, 'list')) { const [r, c] = d.v.map((y) => this.int(y)); return { t: 'mat', v: Array.from({ length: r }, () => Array(c).fill(x)) }; } return { t: 'vec', v: Array(this.int(d)).fill(x) }; });
  def('TRACE', 1, function (m) { return m.v.reduce((s, r, i) => this.numOp('+', s, r[i]), 0n); });
  def('RREF', 1, function (m) { const A = m.v.map((r) => r.map(num)), R = A.length, C = A[0].length; let lead = 0; for (let r = 0; r < R && lead < C; r++) { let i = r; while (Math.abs(A[i][lead]) < 1e-14) { i++; if (i === R) { i = r; lead++; if (lead === C) return { t: 'mat', v: A }; } } [A[i], A[r]] = [A[r], A[i]]; const d = A[r][lead]; A[r] = A[r].map((x) => x / d); for (let k = 0; k < R; k++) if (k !== r) { const f = A[k][lead]; A[k] = A[k].map((x, j) => x - f * A[r][j]); } lead++; } return { t: 'mat', v: A.map((r) => r.map((x) => (Math.abs(x) < 1e-13 ? 0 : x))) }; });
  // binary
  def('R→B', 1, function (a) { return this.bin(isInt(a) ? a : BigInt(Math.trunc(num(a)))); });
  def('B→R', 1, function (b) { if (!isO(b, 'bin')) throw E('Bad Argument Type'); return b.v; });
  for (const [n, bs] of [['HEX', 16], ['DEC', 10], ['OCT', 8], ['BIN', 2]]) raw(n, function () { this.base = bs; });
  def('STWS', 1, function (n) { this.ws = Math.max(1, Math.min(64, this.int(n))); }); def('RCWS', 0, function () { return BigInt(this.ws); });
  const shf = (f) => function (b) { if (!isO(b, 'bin')) throw E('Bad Argument Type'); return this.bin(f.call(this, b.v, BigInt(this.ws))); };
  def('SL', 1, shf((v) => v << 1n)); def('SR', 1, shf((v) => v >> 1n)); def('SLB', 1, shf((v) => v << 8n)); def('SRB', 1, shf((v) => v >> 8n));
  def('ASR', 1, shf((v, w) => (v >> 1n) | (v & (1n << (w - 1n))))); def('RL', 1, shf((v, w) => (v << 1n) | (v >> (w - 1n)))); def('RR', 1, shf((v, w) => (v >> 1n) | ((v & 1n) << (w - 1n))));
  // units
  def('CONVERT', 2, function (x, to) { return this.convertUnit(x, to); });
  def('UBASE', 1, function (x) { if (!isO(x, 'unit')) throw E('Bad Argument Type'); if (TEMP[x.u] !== undefined) return this.convertUnit(x, { t: 'unit', v: 1, u: 'K' }); const a = unitOf(x.u); return { t: 'unit', v: +(x.v * a.f).toPrecision(12), u: baseStr(a.d) }; });
  def('UVAL', 1, function (x) { if (!isO(x, 'unit')) throw E('Bad Argument Type'); return x.v; });
  def('→UNIT', 2, function (v, u) { if (!isO(u, 'unit')) throw E('Bad Argument Type'); return { t: 'unit', v: num(this.toNum(v)), u: u.u }; });
  // output, input, control
  raw('DISP', function () { const [o, n] = this.take(2); const k = this.int(n); this.disp = this.disp || { lines: [] }; this.disp.lines[k - 1] = isO(o, 'str') ? o.v : this.str(o); this.disp.keep = false; });
  raw('CLLCD', function () { this.disp = { lines: [] }; }); raw('FREEZE', function () { this.pop(); if (this.disp) this.disp.freeze = true; }); raw('BEEP', function () { this.take(2); });
  raw('MSGBOX', function* () { const s = this.pop(); this.disp = { lines: ['', (isO(s, 'str') ? s.v : this.str(s)), '', 'Press any key'], box: true }; yield { key: true }; });
  raw('WAIT', function* () { const t = num(this.pop()); if (t <= 0) { yield { key: true }; this.push(0); return; } yield { sleep: Date.now() + t * 1000 }; });
  raw('INPUT', function* () { const [p, d] = this.take(2); this.ed = { text: isO(d, 'str') ? d.v : this.str(d), pos: (isO(d, 'str') ? d.v : this.str(d)).length }; yield { input: isO(p, 'str') ? p.v : this.str(p) }; });
  raw('PROMPT', function* () { const p = this.pop(); this.haltMsg = isO(p, 'str') ? p.v : this.str(p); yield { halt: true }; });
  raw('HALT', function* () { yield { halt: true }; });
  raw('CONT', function () { if (!this.halted) return; this.resume = this.halted; this.halted = null; this.haltMsg = null; });
  raw('KILL', function () { this.halted = null; this.haltMsg = null; });
  raw('UNDO', function () {});
  for (const a of ['DEG', 'RAD', 'GRAD']) raw(a, function () { this.mode.angle = a; });
  raw('STD', function () { this.mode.fmt = 'STD'; }); for (const f of ['FIX', 'SCI', 'ENG']) raw(f, function () { this.mode.digits = Math.max(0, Math.min(11, this.int(this.pop()))); this.mode.fmt = f; });
  raw('EXACT', function () { this.mode.exact = true; }); raw('APPROX', function () { this.mode.exact = false; });
  // CAS
  const casCmd = (names, n, f) => raw(names, function* () { const a = this.take(n); yield* this.needCAS(); this.casBegin(...a); try { const r = f.apply(this, a); if (r !== undefined) this.push(r); } finally { this.cmap = null; this.cinv = null; } });
  casCmd('EXPAND', 1, function (a) { return this.casObj(this.casRun('expand(' + this.casStr(a) + ')')); });
  casCmd('SIMPLIFY COLLECT', 1, function (a) { return this.casObj(this.casRun('simplify(' + this.casStr(a) + ')')); });
  casCmd('PARTFRAC', 1, function (a) { const v = varsOf(this.toNode(a))[0] || 'X'; return this.casObj(this.casRun('expand(' + this.casStr(a) + ',' + this.cvar(v) + ')')); });
  casCmd('FACTOR', 1, function (a) { const v = varsOf(this.toNode(a))[0]; return this.casObj(this.casRun('factor(' + this.casStr(a) + (v ? ',' + this.cvar(v) : '') + ')')); });
  casCmd('DERIV ∂', 2, function (a, v) { return this.casObj(this.casRun('d(' + this.casStr(a) + ',' + this.cvar(this.varName(v)) + ')')); });
  casCmd('RISCH', 2, function (a, v) { return this.casObj(this.casRun('integral(' + this.casStr(a) + ',' + this.cvar(this.varName(v)) + ')')); });
  casCmd('INTVX', 1, function (a) { return this.casObj(this.casRun('integral(' + this.casStr(a) + ',' + this.cvar('X') + ')')); });
  casCmd('∫', 4, function (lo, hi, a, v) { const name = this.varName(v); try { return this.casObj(this.casRun('defint(' + this.casStr(a) + ',' + this.cvar(name) + ',' + this.casStr(lo) + ',' + this.casStr(hi) + ')')); } catch (e) { return simpson(this.fnOf(a, name), this.toNum(lo), this.toNum(hi)); } });
  casCmd('TAYLR', 3, function (a, v, n) { return this.casObj(this.casRun('taylor(' + this.casStr(a) + ',' + this.cvar(this.varName(v)) + ',' + this.int(n) + ',0)')); });
  casCmd('Σ', 4, function (v, a, b, ex) { return this.casObj(this.casRun('sum(' + this.casStr(ex) + ',' + this.cvar(this.varName(v)) + ',' + this.casStr(a) + ',' + this.casStr(b) + ')')); });
  casCmd('SUBST', 2, function (a, eq) { if (!isO(eq, 'alg') || eq.a.op !== '=' || eq.a.a.v === undefined) throw E('Bad Argument Type'); const name = eq.a.a.v, val = eq.a.b; const sub = (x) => (x.v === name ? val : x.f ? { f: x.f, args: x.args.map(sub) } : x.op ? (x.b ? { op: x.op, a: sub(x.a), b: sub(x.b) } : { op: x.op, a: sub(x.a) }) : x); const r = this.alg(sub(this.toNode(a))); if (isO(r, 'alg') && !hasVar(r.a)) return this.casObj(this.casRun('simplify(' + this.casStr(r) + ')')); return r; });
  raw('lim LIMIT', function* () {
    const [a, eq] = this.take(2); if (!isO(eq, 'alg') || eq.a.op !== '=') throw E('Bad Argument Type');
    const v = eq.a.a.v, at = this.toNum(this.alg(eq.a.b)), f = this.fnOf(a, v), side = (s) => { let last = NaN; for (const h of [1e-3, 1e-5, 1e-7]) last = f(at + s * h); return last; };
    if (!isFinite(at)) { const y = f(at > 0 ? 1e8 : -1e8); this.push(Math.abs(y) > 1e7 ? (y > 0 ? Infinity : -Infinity) : y); return; }
    const L = side(-1), R = side(1); if (Math.abs(L - R) > 1e-4 * Math.max(1, Math.abs(L))) { this.push({ t: 'alg', a: { v: '?' } }); return; }
    const y = (L + R) / 2; for (let q = 1; q <= 64; q++) { const p = Math.round(y * q); if (Math.abs(y - p / q) < 1e-6) { this.push(q === 1 ? BigInt(p) : this.alg({ op: '/', a: { n: BigInt(p) }, b: { n: BigInt(q) } })); return; } } this.push(+y.toPrecision(10));
    if (false) yield;
  });
  raw('SOLVE', function* () { const [a, v] = this.take(2); yield* this.needCAS(); this.push(this.solveFor(a, this.varName(v), false)); });
  raw('SOLVEVX', function* () { const a = this.pop(); yield* this.needCAS(); this.push(this.solveFor(a, 'X', false)); });
  raw('ZEROS', function* () { const [a, v] = this.take(2); yield* this.needCAS(); this.push(this.solveFor(a, this.varName(v), true)); });
  raw('ROOT', function () { const [a, v, g] = this.take(3); const name = this.varName(v), r = this.rootNear(this.fnOf(a, name), num(this.toNum(g))); const val = +r.toPrecision(12); this.cwd.vars.set(name, val); this.push(val); });
  def('PROOT', 1, function (p) { const c = p.v.map(num); while (c.length && c[0] === 0) c.shift(); const n = c.length - 1; if (n < 1) throw E('Bad Argument Value'); const a = c.map((x) => x / c[0]); let z = Array.from({ length: n }, (_, k) => ({ re: Math.cos(2 * Math.PI * k / n + 0.4) * 1.1, im: Math.sin(2 * Math.PI * k / n + 0.4) * 1.1 })); const mul = (x, y) => ({ re: x.re * y.re - x.im * y.im, im: x.re * y.im + x.im * y.re }), sub = (x, y) => ({ re: x.re - y.re, im: x.im - y.im }), dv = (x, y) => { const d = y.re * y.re + y.im * y.im; return { re: (x.re * y.re + x.im * y.im) / d, im: (x.im * y.re - x.re * y.im) / d }; }; const P = (x) => a.reduce((s, k) => ({ re: s.re * x.re - s.im * x.im + k, im: s.re * x.im + s.im * x.re }), { re: 0, im: 0 }); for (let it = 0; it < 500; it++) z = z.map((zi, i) => { let d = { re: 1, im: 0 }; z.forEach((zj, j) => { if (i !== j) d = mul(d, sub(zi, zj)); }); return sub(zi, dv(P(zi), d)); }); return { t: 'vec', v: z.map((x) => { const re = +x.re.toPrecision(12), im = +x.im.toPrecision(12); return Math.abs(im) < 1e-10 ? re : { t: 'cx', re, im }; }) }; });
  def('PCOEF', 1, function (r) { let c = [1]; for (const x of r.v.map(num)) { const n = c.concat([0]); for (let i = 1; i < n.length; i++) n[i] -= x * c[i - 1]; c = n; } return { t: 'vec', v: c.map((x) => (Number.isInteger(x) ? BigInt(x) : x)) }; });
  def('→Q', 1, function (a) { const x = num(this.toNum(a)); for (let q = 1; q <= 100000; q++) { const p = Math.round(x * q); if (Math.abs(x - p / q) < 1e-10 * Math.max(1, Math.abs(x))) return this.alg({ op: '/', a: { n: BigInt(p) }, b: { n: BigInt(q) } }); } return x; });
  RPL.prototype.add = function (a, b) { return this.numOp('+', a, b); };
  RPL.prototype.cinvMap = function (r) { const inv = this.cinv || {}; return String(r).replace(/\b[a-z]\w*\b(?!\()/g, (m) => (inv[m] !== undefined ? inv[m] : m)); };
  RPL.prototype.solveFor = function (a, v, zeros) {
    const node = isO(a, 'alg') ? a.a : this.toNode(a), poly = node.op === '=' ? { op: '-', a: node.a, b: node.b } : node;
    this.casBegin({ t: 'alg', a: poly }, { t: 'alg', a: { v } }); const cv = this.cvar(v);
    let roots = null; try { const r = this.cinvMap(CAS.run('roots(' + prAlg(poly, String, true, this.cmap) + ',' + cv + ')')); roots = r.startsWith('[') ? splitTop(r.slice(1, -1)) : [r]; } catch (e) { roots = null; }
    let vals; if (roots && roots.every((x) => !/roots|Stop/.test(x))) vals = roots.filter((x) => !/\bi\b/.test(x)).map((x) => this.alg(fromCAS(x)));
    else vals = this.numRoots(this.fnOf({ t: 'alg', a: poly }, v), -100, 100).slice(0, 12);
    this.cmap = null; this.cinv = null;
    return { t: 'list', v: zeros ? vals : vals.map((x) => ({ t: 'alg', a: { op: '=', a: { v }, b: this.toNode(x) } })) };
  };
  RPL.RplErr = RplErr; RPL.parseAlg = parseAlg; RPL.prAlg = prAlg; RPL.BUILTIN = BUILTIN; RPL.MENUS = MENUS;
  if (isNode) module.exports = { RPL }; else root.RPL = RPL;
})(typeof self !== 'undefined' ? self : this);
