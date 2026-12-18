/* Original firmware for the advanced scientific simulator (TI-36X Pro class;
   also used for the Casio fx-991 / fx-570 and HP 300s+ classes).
   Adds to the four-line MultiView engine: complex numbers (a+bi, r∠θ),
   number bases (DEC/HEX/BIN/OCT, 32-bit, and/or/xor/xnor/not/neg),
   matrices [A] [B] [C] (up to 3×3) and vectors u v w (up to 3), polynomial
   solver (degree 2–3), linear system solver (2×2, 3×3), numeric solver,
   d/dx and ∫ by numeric methods, physical constants and unit conversions. */
(function (root) {
  const isNode = typeof module !== 'undefined' && module.exports;
  const { Mv } = isNode ? require('./engine-mv.js') : root;
  const { Eos } = isNode ? require('./engine-eos.js') : root;
  const M = isNode ? require('./sci-math.js') : root.SciMath;
  const { Frac } = isNode ? require('./fraction.js') : root.FracLib;
  const fail = Eos.fail, isF = (v) => v instanceof Frac, num = (v) => (isF(v) ? v.toNumber() : v);

  class Cx { constructor(re, im) { this.re = M.clean(re); this.im = M.clean(im); } }
  class Mat { constructor(r, c, a) { this.r = r; this.c = c; this.a = a || Array.from({ length: r }, () => new Array(c).fill(0)); } get vec() { return this.isVec === true; } }
  const cx = (v) => (v instanceof Cx ? v : new Cx(num(v), 0));
  const real = (v) => (v instanceof Cx ? (Math.abs(v.im) < 1e-12 ? v.re : v) : v);
  const cmul = (a, b) => new Cx(a.re * b.re - a.im * b.im, a.re * b.im + a.im * b.re);
  const cdiv = (a, b) => { const d = b.re * b.re + b.im * b.im; if (d === 0) fail('DIVIDE BY 0'); return new Cx((a.re * b.re + a.im * b.im) / d, (a.im * b.re - a.re * b.im) / d); };
  const vec = (a) => { const m = new Mat(1, a.length, [a.slice()]); m.isVec = true; return m; };

  const CONSTS = [['c', 299792458, 'speed of light'], ['g', 9.80665, 'gravity'], ['h', 6.62607015e-34, 'Planck'], ['NA', 6.02214076e23, 'Avogadro'],
    ['R', 8.314462618, 'gas constant'], ['me', 9.1093837015e-31, 'electron mass'], ['mp', 1.67262192369e-27, 'proton mass'], ['mn', 1.67492749804e-27, 'neutron mass'],
    ['μ0', 1.25663706212e-6, 'magnetic const.'], ['ε0', 8.8541878128e-12, 'electric const.'], ['e', 1.602176634e-19, 'elem. charge'], ['k', 1.380649e-23, 'Boltzmann'],
    ['G', 6.6743e-11, 'gravitation'], ['F', 96485.33212, 'Faraday'], ['a0', 5.29177210903e-11, 'Bohr radius'], ['re', 2.8179403262e-15, 'electron radius'], ['Vm', 0.02241396954, 'molar volume'], ['σ', 5.670374419e-8, 'Stefan-Boltz.']];
  const CONVS = [['in▸cm', 2.54], ['cm▸in', 1 / 2.54], ['ft▸m', 0.3048], ['m▸ft', 1 / 0.3048], ['yd▸m', 0.9144], ['m▸yd', 1 / 0.9144], ['mile▸km', 1.609344], ['km▸mile', 1 / 1.609344],
    ['n mile▸m', 1852], ['m▸n mile', 1 / 1852], ['acre▸m²', 4046.8564224], ['m²▸acre', 1 / 4046.8564224], ['gal US▸L', 3.785411784], ['L▸gal US', 1 / 3.785411784], ['gal UK▸L', 4.54609], ['L▸gal UK', 1 / 4.54609],
    ['oz▸g', 28.349523125], ['g▸oz', 1 / 28.349523125], ['lb▸kg', 0.45359237], ['kg▸lb', 1 / 0.45359237], ['atm▸Pa', 101325], ['Pa▸atm', 1 / 101325], ['mmHg▸Pa', 133.322387415], ['Pa▸mmHg', 1 / 133.322387415],
    ['hp▸W', 745.69987158227], ['W▸hp', 1 / 745.69987158227], ['kgf▸N', 9.80665], ['N▸kgf', 1 / 9.80665], ['J▸cal', 1 / 4.184], ['cal▸J', 4.184], ['°F▸°C', 5 / 9, -160 / 9], ['°C▸°F', 9 / 5, 32], ['°C▸K', 1, 273.15], ['K▸°C', 1, -273.15]];

  Eos.FN.not = 'not('; Eos.FN.negb = 'neg(';
  class Pro extends Mv {
    constructor() { super(); this.cxMode = 'REAL'; this.base = 'DEC'; this.mats = { A: new Mat(2, 2), B: new Mat(2, 2), C: new Mat(2, 2), u: vec([0, 0]), v: vec([0, 0]), w: vec([0, 0]) }; }
    /* ---------- arithmetic on complex numbers and matrices ---------- */
    arithExt(a, op, b) {
      if (a instanceof Mat || b instanceof Mat) return this.matOp(a, op, b);
      const A = cx(a), B = cx(b);
      switch (op) {
        case '+': return real(new Cx(A.re + B.re, A.im + B.im));
        case '−': return real(new Cx(A.re - B.re, A.im - B.im));
        case '×': return real(cmul(A, B));
        case '÷': return real(cdiv(A, B));
        case '^': {
          if (B.im === 0 && Number.isInteger(B.re) && Math.abs(B.re) <= 64) {
            let r = new Cx(1, 0); for (let i = 0; i < Math.abs(B.re); i++) r = cmul(r, A);
            return real(B.re < 0 ? cdiv(new Cx(1, 0), r) : r);
          }
          const lr = Math.log(Math.hypot(A.re, A.im)), th = Math.atan2(A.im, A.re);
          const e = cmul(B, new Cx(lr, th)), m = Math.exp(e.re);
          return real(new Cx(m * Math.cos(e.im), m * Math.sin(e.im)));
        }
      }
      fail('DATA TYPE');
    }
    matOp(a, op, b) {
      const isM = (x) => x instanceof Mat;
      if (op === '÷' && !isM(b)) return this.matOp(a, '×', 1 / num(b));
      if (op === '÷' && isM(b) && !isM(a) && num(a) === 1) return this.inverse(b);
      if (op === '^' && isM(a) && !isM(b)) { const n = num(b); if (!Number.isInteger(n) || n < 0) fail('DOMAIN'); if (a.r !== a.c) fail('DIMENSION'); let r = this.ident(a.r); for (let i = 0; i < n; i++) r = this.matOp(r, '×', a); return r; }
      if (op === '×' && (!isM(a) || !isM(b))) {
        const [m, k] = isM(a) ? [a, num(b)] : [b, num(a)];
        const r = new Mat(m.r, m.c, m.a.map((row) => row.map((x) => M.clean(x * k)))); r.isVec = m.isVec; return r;
      }
      if (!isM(a) || !isM(b)) fail('DATA TYPE');
      if (op === '+' || op === '−') {
        if (a.r !== b.r || a.c !== b.c) fail('DIMENSION');
        const r = new Mat(a.r, a.c, a.a.map((row, i) => row.map((x, j) => M.clean(op === '+' ? x + b.a[i][j] : x - b.a[i][j])))); r.isVec = a.isVec; return r;
      }
      if (op === '×') {
        if (a.isVec && b.isVec) fail('DATA TYPE');
        const bb = b.isVec ? new Mat(b.c, 1, b.a[0].map((x) => [x])) : b;
        if (a.c !== bb.r) fail('DIMENSION');
        const r = new Mat(a.r, bb.c);
        for (let i = 0; i < a.r; i++) for (let j = 0; j < bb.c; j++) { let s = 0; for (let k = 0; k < a.c; k++) s += a.a[i][k] * bb.a[k][j]; r.a[i][j] = M.clean(s); }
        return b.isVec ? vec(r.a.map((row) => row[0])) : r;
      }
      fail('DATA TYPE');
    }
    ident(n) { const r = new Mat(n, n); for (let i = 0; i < n; i++) r.a[i][i] = 1; return r; }
    det(m) {
      if (m.r !== m.c) fail('DIMENSION');
      const a = m.a;
      if (m.r === 1) return a[0][0];
      if (m.r === 2) return M.clean(a[0][0] * a[1][1] - a[0][1] * a[1][0]);
      return M.clean(a[0][0] * (a[1][1] * a[2][2] - a[1][2] * a[2][1]) - a[0][1] * (a[1][0] * a[2][2] - a[1][2] * a[2][0]) + a[0][2] * (a[1][0] * a[2][1] - a[1][1] * a[2][0]));
    }
    inverse(m) {
      if (m.isVec) fail('DATA TYPE');
      const d = this.det(m); if (Math.abs(d) < 1e-14) fail('SINGULAR MAT');
      const n = m.r, a = m.a.map((r) => r.slice()), I = this.ident(n).a;
      for (let c = 0; c < n; c++) {
        let p = c; for (let r = c + 1; r < n; r++) if (Math.abs(a[r][c]) > Math.abs(a[p][c])) p = r;
        [a[c], a[p]] = [a[p], a[c]]; [I[c], I[p]] = [I[p], I[c]];
        const pv = a[c][c];
        for (let j = 0; j < n; j++) { a[c][j] /= pv; I[c][j] /= pv; }
        for (let r = 0; r < n; r++) if (r !== c) { const f = a[r][c]; for (let j = 0; j < n; j++) { a[r][j] -= f * a[c][j]; I[r][j] -= f * I[c][j]; } }
      }
      return new Mat(n, n, I.map((r) => r.map((x) => M.clean(x))));
    }
    resultExt(v) { return v; }
    logicOp(a, op, b) {
      const A = this.int32(a), B = this.int32(b);
      const r = op === 'and' ? A & B : op === 'or' ? A | B : op === 'xor' ? A ^ B : ~(A ^ B);
      return r | 0;
    }
    int32(v) { const n = num(v); if (!Number.isInteger(n)) fail('DOMAIN'); return n | 0; }
    /* ---------- functions ---------- */
    fnExt(f, a, { num: n }) {
      const x = a[0];
      switch (f) {
        case 'det': if (!(x instanceof Mat)) fail('DATA TYPE'); return this.det(x);
        case 'trans': { if (!(x instanceof Mat)) fail('DATA TYPE'); return new Mat(x.c, x.r, x.a[0].map((_, j) => x.a.map((row) => row[j]))); }
        case 'ident': return this.ident(n(x));
        case 'dot': { const [p, q] = a; if (!p.isVec || !q.isVec || p.c !== q.c) fail('DIMENSION'); return M.clean(p.a[0].reduce((s, v, i) => s + v * q.a[0][i], 0)); }
        case 'cross': { const [p, q] = a; if (!p.isVec || !q.isVec) fail('DATA TYPE'); const u = p.a[0].concat([0, 0]).slice(0, 3), v = q.a[0].concat([0, 0]).slice(0, 3); return vec([u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]].map(M.clean)); }
        case 'norm': { if (!(x instanceof Mat)) fail('DATA TYPE'); return Math.sqrt(x.a.flat().reduce((s, v) => s + v * v, 0)); }
        case 'conj': { const c = cx(x); return real(new Cx(c.re, -c.im)); }
        case 'real': return cx(x).re;
        case 'imag': return cx(x).im;
        case 'angle': { const c = cx(x); return M.clean(M.fromRad(Math.atan2(c.im, c.re), this.angle)); }
        case 'abs': if (x instanceof Cx) return Math.hypot(x.re, x.im); break;
        case 'not': return ~this.int32(x);
        case 'negb': return -this.int32(x) | 0;
      }
      if (x instanceof Cx || x instanceof Mat) fail('DATA TYPE');
      fail('SYNTAX');
    }
    /* raw-token functions: d/dx, ∫, solve (their first argument is an expression in x) */
    primaryExt(t, ctx) {
      if (t.t === 'ii') return new Cx(0, 1);
      if (t.t === 'mat') return this.mats[t.v];
      if (t.t === 'cst') return t.val;
      if (t.t === 'fn' && (t.v === 'nderiv' || t.v === 'fnint' || t.v === 'solve')) {
        const body = []; let depth = 0;
        for (;;) {
          const k = ctx.peek(); if (!k) fail('SYNTAX');
          if (depth === 0 && k.t === ',') { ctx.next(); break; }
          if (k.t === '(' || k.t === 'fn') depth++;
          if (k.t === ')') { if (depth === 0) fail('SYNTAX'); depth--; }
          body.push(ctx.next());
        }
        const rest = ctx.args().map(num);
        const f = (x) => { const save = this.xBind; this.xBind = x; try { return num(this.evaluate(body)); } finally { this.xBind = save; } };
        if (t.v === 'nderiv') { const x0 = rest[0], h = 1e-5 * Math.max(1, Math.abs(x0)); return M.clean((f(x0 + h) - f(x0 - h)) / (2 * h)); }
        if (t.v === 'fnint') return M.clean(Pro.integrate(f, rest[0], rest[1]));
        return Pro.solve(f, rest[0] ?? 0, rest[1], rest[2]);
      }
      return undefined;
    }
    static integrate(f, a, b) {
      const simpson = (a, b, fa, fm, fb) => ((b - a) / 6) * (fa + 4 * fm + fb);
      const rec = (a, b, fa, fm, fb, whole, eps, depth) => {
        const m = (a + b) / 2, lm = (a + m) / 2, rm = (m + b) / 2, flm = f(lm), frm = f(rm);
        const left = simpson(a, m, fa, flm, fm), right = simpson(m, b, fm, frm, fb);
        if (depth > 18 || Math.abs(left + right - whole) <= 15 * eps) return left + right + (left + right - whole) / 15;
        return rec(a, m, fa, flm, fm, left, eps / 2, depth + 1) + rec(m, b, fm, frm, fb, right, eps / 2, depth + 1);
      };
      const fa = f(a), fb = f(b), fm = f((a + b) / 2);
      return rec(a, b, fa, fm, fb, simpson(a, b, fa, fm, fb), 1e-10, 0);
    }
    static solve(f, guess, lo, hi) {
      let x0 = guess, x1 = guess + (Math.abs(guess) > 1 ? guess * 1e-3 : 1e-3);
      for (let i = 0; i < 200; i++) {
        const f0 = f(x0), f1 = f(x1);
        if (Math.abs(f1) < 1e-13) return M.clean(x1);
        if (f1 === f0) break;
        let x2 = x1 - f1 * (x1 - x0) / (f1 - f0);
        if (lo !== undefined && hi !== undefined) x2 = Math.min(hi, Math.max(lo, x2));
        if (!isFinite(x2)) break;
        x0 = x1; x1 = x2;
        if (Math.abs(x1 - x0) < 1e-13 * Math.max(1, Math.abs(x1))) return M.clean(x1);
      }
      fail('NO SIGN CHNG');
    }
    /* ---------- solvers ---------- */
    static polyRoots(co) {           // co = [a, b, c] or [a, b, c, d]
      if (co[0] === 0) fail('DOMAIN');
      if (co.length === 3) {
        const [a, b, c] = co, D = b * b - 4 * a * c;
        if (D >= 0) return [(-b + Math.sqrt(D)) / (2 * a), (-b - Math.sqrt(D)) / (2 * a)].map(M.clean);
        return [new Cx(-b / (2 * a), Math.sqrt(-D) / (2 * a)), new Cx(-b / (2 * a), -Math.sqrt(-D) / (2 * a))];
      }
      let [a, b, c, d] = co; b /= a; c /= a; d /= a;
      const p = c - b * b / 3, q = 2 * b ** 3 / 27 - b * c / 3 + d, D = (q / 2) ** 2 + (p / 3) ** 3, sh = -b / 3;
      if (Math.abs(D) < 1e-14) { const u = Math.cbrt(-q / 2); return [2 * u + sh, -u + sh, -u + sh].map(M.clean); }
      if (D > 0) {
        const u = Math.cbrt(-q / 2 + Math.sqrt(D)), v = Math.cbrt(-q / 2 - Math.sqrt(D));
        const re = -(u + v) / 2 + sh, im = (Math.sqrt(3) / 2) * (u - v);
        return [M.clean(u + v + sh), new Cx(re, im), new Cx(re, -im)];
      }
      const r = Math.sqrt(-(p ** 3) / 27), phi = Math.acos(Math.max(-1, Math.min(1, -q / (2 * r)))), m = 2 * Math.cbrt(r);
      return [0, 1, 2].map((k) => M.clean(m * Math.cos((phi + 2 * Math.PI * k) / 3) + sh));
    }
    static linSolve(rows) {          // rows: n × (n+1)
      const n = rows.length, a = rows.map((r) => r.slice());
      for (let c = 0; c < n; c++) {
        let p = c; for (let r = c + 1; r < n; r++) if (Math.abs(a[r][c]) > Math.abs(a[p][c])) p = r;
        if (Math.abs(a[p][c]) < 1e-14) fail('NO SOLUTION');
        [a[c], a[p]] = [a[p], a[c]];
        for (let r = 0; r < n; r++) if (r !== c) { const f = a[r][c] / a[c][c]; for (let j = c; j <= n; j++) a[r][j] -= f * a[c][j]; }
      }
      return a.map((r, i) => M.clean(r[n] / r[i]));
    }
    /* ---------- keys and menus ---------- */
    key(k) {
      switch (k) {
        case 'ii': return this.ins_({ t: 'ii' });
        case 'casiosolve': {  // solve the entry (= 0, or left = right) for x, starting at the stored x
          if (!this.toks.length) return;
          const eq = this.toks.findIndex((t) => t.t === 'eqs');
          const L = eq < 0 ? this.toks : this.toks.slice(0, eq), Rt = eq < 0 ? null : this.toks.slice(eq + 1);
          const f = (x) => { const save = this.xBind; this.xBind = x; try { return num(this.evaluate(L)) - (Rt ? num(this.evaluate(Rt)) : 0); } finally { this.xBind = save; } };
          const r = Pro.solve(f, num(this.vars.x ?? 0));
          this.vars.x = r; this.result = r; this.ans = r; this.shown = true; this.solved = { r, lr: f(r) };
          this.history.push({ toks: this.toks.map((t) => ({ ...t })), result: r, view: null }); return;
        }
        case 'eqs': return this.ins_({ t: 'eqs' });
        case 'cplx': this.menu = { kind: 'ins', rows: [['i', 'conj(', 'real(', 'imag(', 'angle(', 'abs(']], sel: [0], row: 0, toks: [{ t: 'ii' }].concat(['conj', 'real', 'imag', 'angle', 'abs'].map((v) => ({ t: 'fn', v }))) }; return;
        case 'calc': this.menu = { kind: 'ins', rows: [['d/dx(', '∫(', 'solve(']], sel: [0], row: 0, toks: ['nderiv', 'fnint', 'solve'].map((v) => ({ t: 'fn', v })) }; return;
        case 'const': this.menu = { kind: 'ins', rows: [CONSTS.map((c) => c[0] + ' ' + c[2])], sel: [0], row: 0, toks: CONSTS.map((c) => ({ t: 'cst', label: c[0], val: c[1] })) }; return;
        case 'conv': this.menu = { kind: 'ins', rows: [CONVS.map((c) => c[0])], sel: [0], row: 0, toks: CONVS.map((c) => ({ t: 'post', v: 'cv', label: '▸' + c[0].split('▸')[1], f: c[1], o: c[2] || 0 })) }; return;
        case 'matm': this.menu = { kind: 'matm', rows: [['[A]', '[B]', '[C]', 'u', 'v', 'w', 'det(', 'T(', 'identity(', 'dot(', 'cross(', 'norm(', 'Edit [A]', 'Edit [B]', 'Edit [C]', 'Edit u', 'Edit v', 'Edit w']], sel: [0], row: 0 }; return;
        case 'base': this.menu = { kind: 'basem', rows: [['DEC', 'HEX', 'BIN', 'OCT'], ['and', 'or', 'xor', 'xnor', 'not(', 'neg(']], sel: [['DEC', 'HEX', 'BIN', 'OCT'].indexOf(this.base), 0], row: 0 }; return;
        case 'poly': this.pane = { kind: 'solver', type: 'poly', deg: 2, step: 'pick', buf: '', co: [], i: 0 }; return;
        case 'sys': this.pane = { kind: 'solver', type: 'sys', n: 2, step: 'pick', buf: '', co: [], i: 0 }; return;
        case 'mode': this.menu = { kind: 'promode', rows: [['DEG', 'RAD', 'GRAD'], ['NORM', 'SCI', 'ENG'], ['FLOAT', '0', '1', '2', '3', '4', '5', '6', '7', '8', '9'], ['REAL', 'a+bi', 'r∠θ'], ['DEC', 'HEX', 'BIN', 'OCT']], sel: [['DEG', 'RAD', 'GRAD'].indexOf(this.angle), ['FLO', 'SCI', 'ENG'].indexOf(this.notation), this.fix === null ? 0 : this.fix + 1, ['REAL', 'a+bi', 'r∠θ'].indexOf(this.cxMode), ['DEC', 'HEX', 'BIN', 'OCT'].indexOf(this.base)], row: 0 }; return;
      }
      if (/^[A-F]$/.test(k)) { if (this.base !== 'HEX') return; return this.ins_({ t: 'd', v: k }); }
      return super.key(k);
    }
    menuExt(m, s) {
      if (m.kind === 'promode') {
        if (m.row === 0) this.angle = ['DEG', 'RAD', 'GRAD'][s];
        else if (m.row === 1) this.notation = ['FLO', 'SCI', 'ENG'][s];
        else if (m.row === 2) this.fix = s === 0 ? null : s - 1;
        else if (m.row === 3) this.cxMode = ['REAL', 'a+bi', 'r∠θ'][s];
        else this.base = ['DEC', 'HEX', 'BIN', 'OCT'][s];
        return;
      }
      if (m.kind === 'basem') {
        if (m.row === 0) { this.base = ['DEC', 'HEX', 'BIN', 'OCT'][s]; return; }
        return s < 4 ? this.ins_({ t: 'op', v: ['and', 'or', 'xor', 'xnor'][s] }) : this.ins_({ t: 'fn', v: s === 4 ? 'not' : 'negb' });
      }
      if (m.kind === 'matm') {
        const names = ['A', 'B', 'C', 'u', 'v', 'w'];
        if (s < 6) return this.ins_({ t: 'mat', v: names[s] });
        if (s < 12) return this.ins_({ t: 'fn', v: ['det', 'trans', 'ident', 'dot', 'cross', 'norm'][s - 6] });
        const nm = names[s - 12], mt = this.mats[nm];
        this.pane = { kind: 'matedit', name: nm, step: 'dim', r: mt.r, c: mt.c, i: 0, buf: '' }; return;
      }
      return super.menuExt(m, s);
    }
    paneKey(k) {
      const p = this.pane;
      if (p.kind === 'matedit') return this.matEditKey(k);
      if (p.kind === 'solver') return this.solverKey(k);
      if (p.kind === 'roots') { if (k === 'down') p.top = Math.min(p.list.length - 1, p.top + 1); else if (k === 'up') p.top = Math.max(0, p.top - 1); else { this.pane = null; if (k !== 'clear') this.press(k); } return; }
      return super.paneKey(k);
    }
    numEntry(p, k) {
      if (/^[0-9]$/.test(k) || k === '.') { p.buf += k; return true; }
      if (k === 'neg') { p.buf = p.buf.startsWith('-') ? p.buf.slice(1) : '-' + p.buf; return true; }
      if (k === 'del') { p.buf = p.buf.slice(0, -1); return true; }
      return false;
    }
    matEditKey(k) {
      const p = this.pane, isVec = /^[uvw]$/.test(p.name);
      if (p.step === 'dim') {
        if (k === 'clear') { this.pane = null; return; }
        if (/^[1-3]$/.test(k)) { if (isVec) { p.c = Number(k); p.r = 1; p.step = 'cells'; } else if (!p.rSet) { p.r = Number(k); p.rSet = true; } else { p.c = Number(k); p.step = 'cells'; } }
        if (p.step === 'cells') { const old = this.mats[p.name]; const m = new Mat(p.r, p.c); for (let i = 0; i < p.r; i++) for (let j = 0; j < p.c; j++) m.a[i][j] = old.a[i]?.[j] ?? 0; m.isVec = isVec; this.mats[p.name] = m; p.i = 0; }
        return;
      }
      const m = this.mats[p.name], n = p.r * p.c;
      if (this.numEntry(p, k)) return;
      if (k === '=' || k === 'down' || k === 'right') { if (p.buf !== '') { const v = Number(p.buf); if (!isFinite(v)) fail('SYNTAX'); m.a[Math.floor(p.i / p.c)][p.i % p.c] = v; p.buf = ''; } p.i = Math.min(n - 1, p.i + 1); return; }
      if (k === 'up' || k === 'left') { p.buf = ''; p.i = Math.max(0, p.i - 1); return; }
      this.pane = null; if (k !== 'clear') this.press(k);
    }
    solverKey(k) {
      const p = this.pane;
      if (p.step === 'pick') {
        if (k === 'left' || k === 'right') { if (p.type === 'poly') p.deg = p.deg === 2 ? 3 : 2; else p.n = p.n === 2 ? 3 : 2; return; }
        if (k === '=') { p.step = 'coef'; p.co = []; p.i = 0; return; }
        if (k === 'clear') this.pane = null;
        return;
      }
      const need = p.type === 'poly' ? p.deg + 1 : p.n * (p.n + 1);
      if (this.numEntry(p, k)) return;
      if (k === 'up') { p.i = Math.max(0, p.i - 1); p.buf = ''; return; }
      if (k === '=' || k === 'down') {
        if (p.buf !== '') { const v = Number(p.buf); if (!isFinite(v)) fail('SYNTAX'); p.co[p.i] = v; p.buf = ''; }
        if (p.co[p.i] === undefined) p.co[p.i] = 0;
        if (p.i < need - 1) { p.i++; return; }
        let list;
        if (p.type === 'poly') list = Pro.polyRoots(p.co.slice(0, need)).map((r, j) => ['x' + (j + 1), r]);
        else { const rows = []; for (let r = 0; r < p.n; r++) rows.push(p.co.slice(r * (p.n + 1), (r + 1) * (p.n + 1))); list = Pro.linSolve(rows).map((v, j) => ['xyz'[j], v]); }
        list.forEach(([, v]) => { this.ans = v; });
        this.pane = { kind: 'roots', list, top: 0 }; return;
      }
      if (k === 'clear') this.pane = null;
    }
    /* ---------- display ---------- */
    fmtText(v) {
      if (v instanceof Cx) {
        const f = (x) => { const r = M.format(x, { digits: 10, mode: this.notation, fix: this.fix }); return r.mant + (r.exp !== null ? 'E' + r.exp : ''); };
        if (this.cxMode === 'r∠θ') return f(Math.hypot(v.re, v.im)) + '∠' + f(M.clean(M.fromRad(Math.atan2(v.im, v.re), this.angle)));
        const im = (x) => { const t = f(x); return (t === '1' ? '' : t === '-1' ? '-' : t) + 'i'; };
        if (v.re === 0) return im(v.im);
        return f(v.re) + (v.im < 0 ? '-' : '+') + im(Math.abs(v.im));
      }
      if (v instanceof Mat) return v.a.map((r) => '[' + r.map((x) => this.fmtTextShort(x)).join(' ') + ']').join('');
      if (this.base !== 'DEC' && !isF(v) && Number.isInteger(num(v))) {
        const b = { HEX: 16, BIN: 2, OCT: 8 }[this.base], n = num(v) | 0;
        let s = (n >>> 0).toString(b).toUpperCase();
        if (this.base === 'BIN' && s.length > 16) s = s.slice(-16);
        return s + { HEX: 'h', BIN: 'b', OCT: 'o' }[this.base];
      }
      return super.fmtText(v);
    }
    evaluate(toks) {
      if (this.base !== 'DEC') {     // read digit runs in the current base
        const b = { HEX: 16, BIN: 2, OCT: 8 }[this.base];
        const out = []; let run = '';
        const flush = () => { if (run) { const v = parseInt(run, b); if (Number.isNaN(v) || [...run].some((c) => parseInt(c, b) >= b || Number.isNaN(parseInt(c, b)))) fail('SYNTAX'); out.push({ t: 'cst', label: run, val: v | 0 }); run = ''; } };
        for (const t of toks) { if (t.t === 'd') { if (t.v === '.') fail('SYNTAX'); run += t.v; } else { flush(); out.push(t); } }
        flush();
        const v = super.evaluate(out);
        const n = num(v); if (typeof n === 'number') return Math.trunc(n) | 0;
        return v;
      }
      return super.evaluate(toks);
    }
    display() {
      const d = super.display();
      if (this.cxMode !== 'REAL') d.ann.push(this.cxMode === 'r∠θ' ? '∠' : 'i');
      if (this.base !== 'DEC') d.ann.push(this.base);
      const p = this.pane;
      if (!p || this.err || this.menu) return d;
      const L = (lines) => { d.lines = lines.concat(['', '', '', '']).slice(0, 4).map((t) => ({ text: String(t).slice(0, 16), align: 'left' })); d.inv = []; return d; };
      if (p.kind === 'matedit') {
        if (p.step === 'dim') return L([(/^[uvw]$/.test(p.name) ? p.name : '[' + p.name + ']') + ' size', /^[uvw]$/.test(p.name) ? 'dim (1-3)?' : (p.rSet ? 'cols (1-3)?' : 'rows (1-3)?'), '', 'CLEAR to cancel']);
        const m = this.mats[p.name], i = Math.floor(p.i / p.c), j = p.i % p.c;
        const rows = m.a.slice(0, 3).map((r) => r.map((x) => this.fmtTextShort(x).padStart(5)).join(''));
        return L(rows.concat([`${p.name}${i + 1}${j + 1}=` + (p.buf || this.fmtText(m.a[i][j]))]).slice(-4));
      }
      if (p.kind === 'solver') {
        if (p.step === 'pick') return L(p.type === 'poly' ? ['Poly-solver', p.deg === 2 ? '▸ax²+bx+c' : '▸ax³+bx²+cx+d', '◄ ► degree', '= to enter'] : ['System solver', p.n === 2 ? '▸2×2 (x,y)' : '▸3×3 (x,y,z)', '◄ ► size', '= to enter']);
        const names = p.type === 'poly' ? 'abcd' : null;
        const label = p.type === 'poly' ? names[p.i] : `r${Math.floor(p.i / (p.n + 1)) + 1}:${p.i % (p.n + 1) === p.n ? 'k' : 'xyz'[p.i % (p.n + 1)]}`;
        return L([p.type === 'poly' ? (p.deg === 2 ? 'ax²+bx+c=0' : 'ax³+bx²+cx+d=0') : 'ax+by(+cz)=k', label + '=' + (p.buf || (p.co[p.i] ?? 0)), '', '▼ or = next']);
      }
      if (p.kind === 'roots') return L(p.list.slice(p.top, p.top + 4).map(([n, v]) => n + '=' + this.fmtText(v)));
      return d;
    }
  }
  Pro.Cx = Cx; Pro.Mat = Mat;
  if (isNode) module.exports = { Pro }; else root.Pro = Pro;
})(typeof self !== 'undefined' ? self : this);
