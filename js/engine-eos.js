/* Original firmware for the two-line scientific simulator (TI-30X IIS class).
   EOS entry: type the whole expression (prefix functions such as sin( ),
   order of operations, implied multiplication), result on line 2.
   Menus: MODE (angle, notation), FIX, ANGLE (° ' " r g ▸DMS), R↔P, PRB
   (nPr nCr ! RAND RANDI), STAT (1-VAR / 2-VAR / CLRDATA), DATA editor with
   frequencies, STATVAR (incl. a, b, r, x', y'), STO▸ / RCL / CLRVAR for A–E,
   Ans, entry history (▲ ▼), cursor editing with INS/DEL, constant K,
   fractions (a b/c, d/e, F↔D), HYP. */
(function (root) {
  const M = (typeof module !== 'undefined' && module.exports) ? require('./sci-math.js') : root.SciMath;
  const { Frac } = (typeof module !== 'undefined' && module.exports) ? require('./fraction.js') : root.FracLib;
  const W = 11;
  const isF = (v) => v instanceof Frac;
  const num = (v) => (isF(v) ? v.toNumber() : v);
  const fracOf = (v) => (isF(v) ? v : Number.isInteger(v) && Math.abs(v) < 1e12 ? new Frac(BigInt(v)) : null);
  function tidy(f) { const r = f.reduced(); if (r.d >= 1000n) return r.toNumber(); if (r.d === 1n) return Number(r.n); return r; }
  function approxFrac(x) { if (Number.isInteger(x)) return null; for (let d = 2; d < 1000; d++) { const n = Math.round(x * d); if (Math.abs(n / d - x) < 1e-10) return new Frac(BigInt(n), BigInt(d)); } return null; }
  class EosError extends Error {}
  const fail = (m) => { throw new EosError(m); };

  // token text
  const FN = { sin: 'sin(', cos: 'cos(', tan: 'tan(', asin: 'sin⁻¹(', acos: 'cos⁻¹(', atan: 'tan⁻¹(',
    sinh: 'sinh(', cosh: 'cosh(', tanh: 'tanh(', asinh: 'sinh⁻¹(', acosh: 'cosh⁻¹(', atanh: 'tanh⁻¹(',
    log: 'log(', tenx: '10^(', ln: 'ln(', ex: 'e^(', sqrt: '√(', r2pr: 'R▸Pr(', r2pt: 'R▸Pθ(', p2rx: 'P▸Rx(', p2ry: 'P▸Ry(',
    randi: 'RANDI(', xp: "x'(", yp: "y'(",
    cbrt: '³√(', abs: 'abs(', round: 'round(', ipart: 'iPart(', fpart: 'fPart(', int: 'int(', min: 'min(', max: 'max(', mod: 'mod(', lcm: 'lcm(', gcd: 'gcd(',
    nderiv: 'nDeriv(', fnint: '∫(', solve: 'solve(', det: 'det(', trans: 'T(', dot: 'dot(', cross: 'cross(', norm: 'norm(', conj: 'conj(', real: 'real(', imag: 'imag(', angle: 'angle(', ident: 'identity(' };
  const OPT = { '+': '+', '−': '−', '×': '×', '÷': '÷', '^': '^', xrt: 'x√', npr: ' nPr ', ncr: ' nCr ' };
  const POST = { sq: '²', inv: '⁻¹', fact: '!', pct: '%', deg: '°', min: "'", sec: '"', rad: 'r', grad: 'g', todms: '▸DMS' };
  const SV1 = [['n', 'n'], ['mx', 'ẋ'], ['Sx', 'Sx'], ['sx', 'σx'], ['sumx', 'Σx'], ['sumx2', 'Σx²']];
  const SV2 = SV1.concat([['my', 'ȳ'], ['Sy', 'Sy'], ['sy', 'σy'], ['sumy', 'Σy'], ['sumy2', 'Σy²'], ['sumxy', 'Σxy'], ['a', 'a'], ['b', 'b'], ['r', 'r'], ['xp', "x'"], ['yp', "y'"]]);

  class Eos {
    constructor() {
      this.varNames = this.constructor.VARS || ['A', 'B', 'C', 'D', 'E'];
      this.vars = {}; for (const v of this.varNames) this.vars[v] = 0; this.ans = 0;
      this.angle = 'DEG'; this.notation = 'FLO'; this.fix = null; this.stat = null; this.stats = new M.Stats(); this.data = [];
      this.history = []; this.power = true; this.clearAll();
    }
    clearAll() {
      this.toks = []; this.cur = 0; this.result = null; this.shown = false; this.err = null; this.menu = null;
      this.hypOn = false; this.K = null; this.hIdx = -1; this.editor = null; this.view = null; this.ins = true;
    }
    /* ---------------- text ---------------- */
    tokText(t) {
      switch (t.t) {
        case 'd': return t.v; case 'ee': return 'E'; case 'neg': return '-'; case 'fsep': return this.fsepText || '⌟'; case 'usep': return 'u';
        case 'op': return OPT[t.v] || ' ' + t.v + ' '; case 'fn': return FN[t.v]; case 'post': return POST[t.v] || t.label;
        case 'xv': return this.xName || 'x'; case '[': return '['; case ']': return ']'; case 'useq': return 'u(n−1)'; case 'ii': return 'i'; case 'eqs': return '='; case 'mat': return t.v.length === 1 && t.v === t.v.toUpperCase() ? '[' + t.v + ']' : t.v; case 'cst': return t.label;
        case 'var': return t.v; case 'ans': return 'Ans'; case 'pi': return 'π'; case 'rand': return 'RAND';
        case '(': return '('; case ')': return ')'; case ',': return ',';
        case 'sv': return t.label;
        case '{': return '{'; case '}': return '}'; case 'lst': return 'L' + t.v; case 'stoarrow': return '→';
      }
      return '?';
    }
    text(toks = this.toks) { return toks.map((t) => this.tokText(t)).join(''); }
    /* ---------------- evaluation ---------------- */
    evaluate(toks) {
      let i = 0;
      const peek = () => toks[i], next = () => toks[i++];
      const A = this.angle;
      const obj = (v) => typeof v === 'object' && v !== null && !isF(v);
      const arith = (a, op, b) => {
        if (this.arithExt && (obj(a) || obj(b))) return this.arithExt(a, op, b);
        if (['+', '−', '×', '÷'].includes(op)) {
          const fa = fracOf(a), fb = fracOf(b);
          if (fa && fb && (isF(a) || isF(b))) {
            if (op === '÷' && fb.n === 0n) fail('DIVIDE BY 0');
            return tidy(op === '+' ? fa.add(fb) : op === '−' ? fa.sub(fb) : op === '×' ? fa.mul(fb) : fa.div(fb));
          }
          a = num(a); b = num(b);
          if (op === '÷' && b === 0) fail('DIVIDE BY 0');
          return op === '+' ? a + b : op === '−' ? a - b : op === '×' ? a * b : a / b;
        }
        a = num(a); b = num(b);
        if (op === '^') return M.pow(a, b);
        if (op === 'xrt') return M.xroot(b, a);
        if (op === 'npr') return M.nPr(a, b);
        if (op === 'ncr') return M.nCr(a, b);
      };
      const startsValue = (t) => t && (t.t === 'd' || t.t === 'var' || t.t === 'ans' || t.t === 'pi' || t.t === 'rand' || t.t === 'fn' || t.t === '(' || t.t === 'sv' || t.t === 'xv' || t.t === 'ii' || t.t === 'mat' || t.t === 'cst');
      const sum = () => {
        let v = prod();
        while (peek() && peek().t === 'op' && (peek().v === '+' || peek().v === '−')) { const op = next().v; v = arith(v, op, prod()); }
        return v;
      };
      const prod = () => {
        let v = comb();
        for (;;) {
          const t = peek();
          if (t && t.t === 'op' && (t.v === '×' || t.v === '÷')) { next(); v = arith(v, t.v, comb()); }
          else if (startsValue(t)) v = arith(v, '×', comb());                 // implied multiplication
          else break;
        }
        return v;
      };
      const comb = () => {
        let v = negation();
        while (peek() && peek().t === 'op' && (peek().v === 'npr' || peek().v === 'ncr')) { const op = next().v; v = arith(v, op, negation()); }
        return v;
      };
      const negation = () => {
        if (peek() && peek().t === 'neg') { next(); const v = negation(); return obj(v) ? arith(v, '×', -1) : isF(v) ? v.neg() : -v; }
        return power();
      };
      const power = () => {
        let v = postfix();
        while (peek() && peek().t === 'op' && (peek().v === '^' || peek().v === 'xrt')) {
          const op = next().v;
          let neg = false; while (peek() && peek().t === 'neg') { next(); neg = !neg; }
          let b = postfix(); if (neg) b = isF(b) ? b.neg() : -b;
          v = arith(v, op, b);
        }
        return v;
      };
      const postfix = () => {
        let v = primary();
        let dmsAcc = null;
        while (peek() && peek().t === 'post') {
          const t2 = next(), p = t2.v;
          if (obj(v) && (p === 'sq' || p === 'inv')) v = p === 'sq' ? arith(v, '×', v) : arith(1, '÷', v);
          else if (p === 'cv') { v = obj(v) ? arith(v, '×', t2.f) : num(v) * t2.f + (t2.o || 0); }
          else if (p === 'sq') v = isF(v) ? tidy(v.mul(v)) : num(v) * num(v);
          else if (p === 'inv') { if (num(v) === 0) fail('DIVIDE BY 0'); v = isF(v) ? tidy(new Frac(v.d, v.n)) : Number.isInteger(v) ? tidy(new Frac(1n, BigInt(v))) : 1 / v; }
          else if (p === 'fact') v = M.fact(num(v));
          else if (p === 'pct') v = isF(v) ? tidy(v.div(new Frac(100n))) : num(v) / 100;
          else if (p === 'deg' || p === 'min' || p === 'sec') {   // DMS entry: accumulate degrees
            const scale = p === 'deg' ? 1 : p === 'min' ? 1 / 60 : 1 / 3600;
            dmsAcc = (dmsAcc ?? 0) + num(v) * scale;
            if (peek() && startsValue(peek()) && peek().t === 'd') { v = primary(); continue; }
            v = M.clean(M.fromRad(M.toRad(dmsAcc, 'DEG'), A)); dmsAcc = null;
            if (A === 'DEG') v = Number(v.toPrecision(13));
          } else if (p === 'rad') v = M.clean(M.fromRad(num(v), A));
          else if (p === 'grad') v = M.clean(M.fromRad(M.toRad(num(v), 'GRAD'), A));
          else if (p === 'todms') { this.view = 'dms'; }
        }
        if (dmsAcc !== null) v = M.clean(M.fromRad(M.toRad(dmsAcc, 'DEG'), A));
        return v;
      };
      const args = () => {
        const list = [sum()];
        while (peek() && peek().t === ',') { next(); list.push(sum()); }
        if (peek() && peek().t === ')') next();                // closing paren optional at the end
        else if (peek()) fail('SYNTAX');
        return list;
      };
      const primary = () => {
        const t = next();
        if (!t) fail('SYNTAX');
        if (t.t === 'd' || t.t === 'fsep' || t.t === 'usep') { i--; return number(); }
        if (t.t === 'xv') { if (this.xBind === undefined) return this.vars.x ?? 0; return this.xBind; }
        if (t.t === 'list') { fail('DATA TYPE'); }
        if (this.primaryExt) { const r = this.primaryExt(t, { args, sum, peek, next, fail }); if (r !== undefined) return r; }
        if (t.t === 'var') return this.vars[t.v];
        if (t.t === 'ans') return this.ans;
        if (t.t === 'sv') return t.val;
        if (t.t === 'pi') return Math.PI;
        if (t.t === 'rand') return Math.random();
        if (t.t === '(') {
          const v = sum();
          if (peek() && peek().t === ')') next(); else if (peek()) fail('SYNTAX');
          return v;
        }
        if (t.t === 'fn') {
          const a = args(), x = num(a[0]);
          if (this.fnExt && a.some((z) => obj(z))) return this.fnExt(t.v, a, { fail, num, A });
          const need = (n) => { if (a.length !== n) fail('SYNTAX'); };
          switch (t.v) {
            case 'sin': case 'cos': case 'tan': need(1); return M.trig(t.v, x, A);
            case 'asin': case 'acos': case 'atan': need(1); return M.itrig(t.v, x, A);
            case 'sinh': case 'cosh': case 'tanh': case 'asinh': case 'acosh': case 'atanh': need(1); return M.hyp(t.v, x);
            case 'log': need(1); return M.log10(x);
            case 'tenx': need(1); return M.pow(10, x);
            case 'ln': need(1); return M.ln(x);
            case 'ex': need(1); return Math.exp(x);
            case 'sqrt': need(1); { if (x < 0) fail('DOMAIN'); const f = fracOf(a[0]); if (f) { const r = Math.sqrt(x); const rf = approxFrac(r); if (Number.isInteger(r)) return r; if (isF(a[0]) && rf && Math.abs(rf.toNumber() ** 2 - x) < 1e-12) return tidy(rf); } return Math.sqrt(x); }
            case 'r2pr': need(2); return M.R2P(x, num(a[1]), A).r;
            case 'r2pt': need(2); return M.R2P(x, num(a[1]), A).t;
            case 'p2rx': need(2); return M.P2R(x, num(a[1]), A).x;
            case 'p2ry': need(2); return M.P2R(x, num(a[1]), A).y;
            case 'randi': need(2); { const lo = Math.min(x, num(a[1])), hi = Math.max(x, num(a[1])); if (!Number.isInteger(lo) || !Number.isInteger(hi)) fail('DOMAIN'); return lo + Math.floor(Math.random() * (hi - lo + 1)); }
            case 'cbrt': need(1); return Math.cbrt(x);
            case 'abs': need(1); return isF(a[0]) ? tidy(new Frac(a[0].n < 0n ? -a[0].n : a[0].n, a[0].d)) : Math.abs(x);
            case 'round': { const d = a.length > 1 ? num(a[1]) : 0; return Math.round(x * 10 ** d) / 10 ** d; }
            case 'ipart': need(1); return Math.trunc(x);
            case 'fpart': need(1); return M.clean(x - Math.trunc(x));
            case 'int': need(1); return Math.floor(x);
            case 'min': need(2); return Math.min(x, num(a[1]));
            case 'max': need(2); return Math.max(x, num(a[1]));
            case 'mod': need(2); { const m = num(a[1]); if (m === 0) fail('DOMAIN'); return M.clean(x - m * Math.floor(x / m)); }
            case 'lcm': case 'gcd': need(2); { const p = x, q = num(a[1]); if (!Number.isInteger(p) || !Number.isInteger(q)) fail('DOMAIN'); let g = Math.abs(p), h = Math.abs(q); while (h) [g, h] = [h, g % h]; return t.v === 'gcd' ? g : (g ? Math.abs(p * q) / g : 0); }
            case 'xp': need(1); { const s = this.stats.vars(); if (!s.b) fail('STAT'); return (x - s.a) / s.b; }
            case 'yp': need(1); { const s = this.stats.vars(); if (Number.isNaN(s.a)) fail('STAT'); return s.a + s.b * x; }
            default: if (this.fnExt) return this.fnExt(t.v, a, { fail, num, A });
          }
        }
        fail('SYNTAX');
      };
      const number = () => {
        let s = '';
        while (peek() && (peek().t === 'd' || peek().t === 'fsep' || peek().t === 'usep' || peek().t === 'ee' || (peek().t === 'neg' && toks[i - 1] && toks[i - 1].t === 'ee'))) {
          const t = next(); s += t.t === 'd' ? t.v : t.t === 'fsep' ? '⌟' : t.t === 'usep' ? 'u' : t.t === 'ee' ? 'e' : '-';
        }
        if (s.includes('u') && !s.includes('⌟')) fail('SYNTAX');
        if (s.includes('u')) s = s.replace('u', '⌟');
        if (s.includes('⌟')) {
          const p = s.split('⌟');
          if (p.length > 3 || p.some((x) => x === '' || /[.e]/.test(x))) fail('SYNTAX');
          const [w, n, d] = p.length === 3 ? p : ['0', p[0], p[1]];
          if (BigInt(d) === 0n) fail('DIVIDE BY 0');
          return tidy(new Frac(BigInt(n), BigInt(d)).add(new Frac(BigInt(w))));
        }
        if (/^\.?$/.test(s) || /e-?$/.test(s) || (s.match(/\./g) || []).length > 1) fail('SYNTAX');
        return Number(s.startsWith('e') ? '1' + s : s);
      };
      const logic = () => {
        let v = sum();
        while (peek() && peek().t === 'op' && ['and', 'or', 'xor', 'xnor'].includes(peek().v)) { const op = next().v; v = this.logicOp(v, op, sum()); }
        return v;
      };
      this.view = null;
      const v = logic();
      if (i < toks.length) fail('SYNTAX');
      if (obj(v)) return this.resultExt ? this.resultExt(v) : v;
      const n = num(v);
      if (!isFinite(n) || Math.abs(n) >= 1e100) fail('OVERFLOW');
      return isF(v) ? v : Math.abs(v) < 1e-99 ? 0 : v;
    }
    /* ---------------- keys ---------------- */
    press(k) {
      if (k === 'on') { if (!this.power) { this.power = true; } else if (this.err) { this.err = null; } else { this.toks = []; this.cur = 0; this.shown = false; this.menu = null; this.editor = null; } return; }
      if (k === 'off') { this.power = false; return; }
      if (!this.power) { if (k === 'clear') this.power = true; return; }
      if (this.err) { if (k === 'clear' || k === 'left' || k === 'right') { this.err = null; this.shown = false; this.cur = this.toks.length; } return; }
      try {
        if (this.prompt) {
          const p = this.prompt;
          if (/^[0-9]$/.test(k) || k === '.') { p.buf += k; return; }
          if (k === 'neg') { p.buf = p.buf.startsWith('-') ? p.buf.slice(1) : '-' + p.buf; return; }
          if (k === 'del') { p.buf = p.buf.slice(0, -1); return; }
          if (k === 'clear') { this.prompt = null; return; }
          if (k === '=') {
            const nm = p.names[p.i];
            if (p.buf !== '') { const v = Number(p.buf); if (!isFinite(v)) fail('SYNTAX'); this.vars[nm] = v; }
            p.buf = ''; p.i++;
            if (p.i >= p.names.length) { this.prompt = null; this.shown = false; const save = this.xBind; this.xBind = 'x' in this.vars ? this.vars.x : undefined; try { this.enter(); } finally { this.xBind = save; } }
          }
          return;
        }
        if (this.menu) return this.menuKey(k);
        if (this.editor) return this.editorKey(k);
        this.key(k);
      } catch (e) {
        if (e instanceof EosError || e instanceof M.SciError) { this.err = e instanceof EosError ? e.message : 'DOMAIN'; this.menu = null; }
        else throw e;
      }
    }
    ins_(tok) {
      if (this.shown) {
        const continuing = tok.t === 'op' || tok.t === 'post';
        this.toks = continuing ? [{ t: 'ans' }] : []; this.cur = this.toks.length; this.shown = false; this.hIdx = -1;
      }
      if (this.hIdx >= 0) { this.hIdx = -1; }
      if (this.ins || this.cur >= this.toks.length) this.toks.splice(this.cur, 0, tok); else this.toks[this.cur] = tok;
      this.cur++;
    }
    key(k) {
      if (/^[0-9]$/.test(k) || k === '.') return this.ins_({ t: 'd', v: k });
      if (['+', '−', '×', '÷', '^', 'xrt', 'npr', 'ncr'].includes(k)) return this.ins_({ t: 'op', v: k });
      if (POST[k]) return this.ins_({ t: 'post', v: k });
      if (['sin', 'cos', 'tan', 'asin', 'acos', 'atan'].includes(k)) { const v = this.hypOn ? k + 'h' : k; this.hypOn = false; return this.ins_({ t: 'fn', v: v.replace(/^a(sin|cos|tan)h$/, 'a$1h') }); }
      if (FN[k]) return this.ins_({ t: 'fn', v: k });
      switch (k) {
        case 'ee': return this.ins_({ t: 'ee' });
        case 'usep': return this.ins_({ t: 'usep' });
        case 'xv': return this.ins_({ t: 'xv' });
        case 'neg': return this.ins_({ t: 'neg' });
        case 'abc': return this.ins_({ t: 'fsep' });
        case '(': case ')': case ',': return this.ins_({ t: k });
        case 'pi': return this.ins_({ t: 'pi' });
        case 'ans': return this.ins_({ t: 'ans' });
        case 'hyp': this.hypOn = !this.hypOn; return;
        case 'mplus': case 'mminus': {
          if (!('M' in this.vars)) return;
          if (!this.shown && this.toks.length) this.enter();
          const v = num(this.shown ? this.result : this.ans);
          this.vars.M = Number((num(this.vars.M) + (k === 'mplus' ? v : -v)).toPrecision(14)); this.ans = this.shown ? this.result : this.ans; return;
        }
        case 'casiocalc': {   // ask for each variable in the expression, then evaluate
          if (!this.toks.length) return;
          const names = [...new Set(this.toks.filter((t) => t.t === 'var' || t.t === 'xv').map((t) => (t.t === 'xv' ? 'x' : t.v)))];
          if (!names.length) return this.enter();
          this.prompt = { names, i: 0, buf: '' }; return;
        }
        case '=': return this.enter();
        case 'clear':
          if (this.hIdx >= 0) { this.hIdx = -1; }
          if (this.toks.length && !this.shown) { this.toks = []; this.cur = 0; return; }
          this.toks = []; this.cur = 0; this.shown = false; this.result = null; return;
        case 'left': if (this.shown) { this.shown = false; this.cur = this.toks.length; } this.cur = Math.max(0, this.cur - 1); return;
        case 'right': if (this.shown) { this.shown = false; this.cur = 0; return; } this.cur = Math.min(this.toks.length, this.cur + 1); return;
        case 'del':
          if (this.shown) return;
          if (this.cur < this.toks.length) this.toks.splice(this.cur, 1); else if (this.cur > 0) { this.toks.splice(this.cur - 1, 1); this.cur--; }
          return;
        case 'ins': this.ins = !this.ins; return;
        case 'up': case 'down': {
          if (!this.history.length) return;
          if (k === 'up') this.hIdx = this.hIdx < 0 ? this.history.length - 1 : Math.max(0, this.hIdx - 1);
          else { if (this.hIdx < 0) return; this.hIdx++; if (this.hIdx >= this.history.length) { this.hIdx = -1; this.toks = []; this.cur = 0; this.shown = false; return; } }
          const h = this.history[this.hIdx];
          this.toks = h.toks.map((t) => ({ ...t })); this.cur = this.toks.length; this.result = h.result; this.shown = true; this.view = h.view;
          return;
        }
        case 'k': {
          if (this.K) { this.K = null; return; }
          if (!this.toks.length || this.toks[0].t !== 'op') return;
          this.K = this.toks.map((t) => ({ ...t })); this.toks = []; this.cur = 0; this.shown = false; return;
        }
        case 'de': if (this.shown && isF(this.result)) this.view = this.view === 'improper' ? null : 'improper'; else if (!this.shown && this.toks.length) { this.enter(); this.view = 'improper'; } return;
        case 'fd': {
          if (!this.shown) { if (!this.toks.length) return; this.enter(); }
          const r = this.result;
          if (isF(r)) this.view = this.view === 'dec' ? null : 'dec';
          else { const f = approxFrac(num(r)); if (f) { this.result = tidy(f); this.ans = this.result; this.view = null; } }
          return;
        }
        case 'mode': this.menu = { kind: 'mode', rows: [['DEG', 'RAD', 'GRD'], ['FLO', 'SCI', 'ENG']], sel: [['DEG', 'RAD', 'GRAD'].indexOf(this.angle), ['FLO', 'SCI', 'ENG'].indexOf(this.notation)], row: 0 }; return;
        case 'fixm': this.menu = { kind: 'fix', rows: [['F', '0', '1', '2', '3', '4', '5', '6', '7', '8', '9']], sel: [this.fix === null ? 0 : this.fix + 1], row: 0 }; return;
        case 'drgm': this.menu = { kind: 'ins', rows: [['°', "'", '"', 'r', 'g', '▸DMS']], sel: [0], row: 0, toks: [{ t: 'post', v: 'deg' }, { t: 'post', v: 'min' }, { t: 'post', v: 'sec' }, { t: 'post', v: 'rad' }, { t: 'post', v: 'grad' }, { t: 'post', v: 'todms' }] }; return;
        case 'rpm': this.menu = { kind: 'ins', rows: [['R▸Pr', 'R▸Pθ', 'P▸Rx', 'P▸Ry']], sel: [0], row: 0, toks: ['r2pr', 'r2pt', 'p2rx', 'p2ry'].map((v) => ({ t: 'fn', v })) }; return;
        case 'prb': this.menu = { kind: 'ins', rows: [['nPr', 'nCr', '!', 'RAND', 'RANDI']], sel: [0], row: 0, toks: [{ t: 'op', v: 'npr' }, { t: 'op', v: 'ncr' }, { t: 'post', v: 'fact' }, { t: 'rand' }, { t: 'fn', v: 'randi' }] }; return;
        case 'stat': this.menu = { kind: 'stat', rows: [['1-VAR', '2-VAR', 'CLRDATA']], sel: [this.stat === '2' ? 1 : 0], row: 0 }; return;
        case 'sto': { this.menu = { kind: 'sto', rows: [this.varNames], sel: [0], row: 0 }; return; }
        case 'rcl': this.menu = { kind: 'rcl', rows: [this.varNames], sel: [0], row: 0 }; return;
        case 'mathm': this.menu = { kind: 'ins', rows: [['³√(', 'x√', 'lcm(', 'gcd(', 'abs(', 'round(', 'iPart(', 'fPart(', 'int(', 'min(', 'max(', 'mod(']], sel: [0], row: 0, toks: [{ t: 'fn', v: 'cbrt' }, { t: 'op', v: 'xrt' }].concat(['lcm', 'gcd', 'abs', 'round', 'ipart', 'fpart', 'int', 'min', 'max', 'mod'].map((v) => ({ t: 'fn', v }))) }; return;
        case 'clrvar': this.menu = { kind: 'clrvar', rows: [['Y', 'N']], sel: [0], row: 0 }; return;
        case 'reset': this.menu = { kind: 'reset', rows: [['N', 'Y']], sel: [0], row: 0 }; return;
        case 'data': {
          if (!this.stat) this.stat = '1';
          this.editor = { i: 0, f: 0, buf: '' }; return;
        }
        case 'statvar': {
          if (!this.stat || !this.stats.n) { fail('STAT'); }
          const list = this.stat === '2' ? SV2 : SV1;
          this.menu = { kind: 'statvar', rows: [list.map((x) => x[1])], keys: list.map((x) => x[0]), sel: [0], row: 0 }; return;
        }
      }
    }
    enter() {
      if (this.shown) { if (this.K) { this.toks = [{ t: 'ans' }]; } else return; }
      if (!this.toks.length && !this.K) return;
      let toks = this.toks;
      if (this.K) toks = (toks.length ? toks : [{ t: 'ans' }]).concat(this.K);
      const r = this.evaluate(toks);
      this.result = r; this.ans = r; this.shown = true; this.hIdx = -1;
      this.history.push({ toks: this.toks.map((t) => ({ ...t })), result: r, view: this.view });
      if (this.history.length > 10) this.history.shift();
    }
    menuKey(k) {
      const m = this.menu;
      if (k === 'left') { m.sel[m.row] = Math.max(0, m.sel[m.row] - 1); return; }
      if (k === 'right') { m.sel[m.row] = Math.min(m.rows[m.row].length - 1, m.sel[m.row] + 1); return; }
      if (k === 'up') { m.row = Math.max(0, m.row - 1); return; }
      if (k === 'down') { m.row = Math.min(m.rows.length - 1, m.row + 1); return; }
      if (k === 'clear' || k === m.kind) { this.menu = null; return; }
      if (k !== '=') return;
      const s = m.sel[m.row];
      this.menu = null;
      switch (m.kind) {
        case 'mode':
          if (m.row === 0) this.angle = ['DEG', 'RAD', 'GRAD'][s]; else this.notation = ['FLO', 'SCI', 'ENG'][s];
          return;
        case 'fix': this.fix = s === 0 ? null : s - 1; return;
        case 'ins': return this.ins_({ ...m.toks[s] });
        case 'stat':
          if (s === 2) { this.stats.clear(); this.data = []; return; }
          this.stat = s === 1 ? '2' : '1'; this.rebuildStats(); return;
        case 'sto': {
          if (!this.shown && this.toks.length) this.enter();
          const v = this.shown ? this.result : this.ans;
          this.vars[this.varNames[s]] = v; return;
        }
        case 'rcl': return this.ins_({ t: 'var', v: this.varNames[s] });
        case 'clrvar': if (s === 0) for (const v in this.vars) this.vars[v] = 0; return;
        case 'reset': if (s === 1) { const fresh = new this.constructor(); Object.assign(this, fresh); } return;
        default: if (this.menuExt) return this.menuExt(m, s);
        case 'statvar': {
          const key = m.keys[s];
          if (key === 'xp' || key === 'yp') return this.ins_({ t: 'fn', v: key });
          const val = this.stats.vars()[key];
          if (Number.isNaN(val)) fail('STAT');
          return this.ins_({ t: 'sv', label: m.rows[0][s], val });
        }
      }
    }
    /* DATA editor: X1, (Y1), FRQ1, X2 … */
    fields() { return this.stat === '2' ? ['x', 'y', 'f'] : ['x', 'f']; }
    rebuildStats() {
      this.stats.clear();
      for (const d of this.data) if (d.x !== undefined && d.x !== null) this.stats.add(d.x, d.f ?? 1, this.stat === '2' ? (d.y ?? 0) : null);
    }
    editorKey(k) {
      const e = this.editor, fields = this.fields();
      const row = this.data[e.i] || (this.data[e.i] = { x: null, y: 0, f: 1 });
      const commit = () => {
        if (e.buf !== '') {
          const v = Number(e.buf.replace('−', '-'));
          if (!isFinite(v)) fail('SYNTAX');
          const fld = fields[e.f];
          if (fld === 'f' && (!Number.isInteger(v) || v < 0 || v > 99)) fail('STAT');
          row[fld] = v; e.buf = '';
          this.rebuildStats();
        }
      };
      if (/^[0-9]$/.test(k) || k === '.') { e.buf += k; return; }
      if (k === 'neg') { e.buf = e.buf.startsWith('−') ? e.buf.slice(1) : '−' + e.buf; return; }
      if (k === 'del') { e.buf = e.buf.slice(0, -1); return; }
      if (k === 'down' || k === '=') {
        commit();
        if (e.f < fields.length - 1) e.f++;
        else if (row.x !== null) { e.i = Math.min(41, e.i + 1); e.f = 0; }
        return;
      }
      if (k === 'up') { commit(); if (e.f > 0) e.f--; else if (e.i > 0) { e.i--; e.f = fields.length - 1; } return; }
      commit();
      this.editor = null;
      this.data = this.data.filter((d) => d.x !== null);
      if (k !== 'clear' && k !== 'data') this.press(k);
    }
    /* ---------------- display ---------------- */
    fmt(v) {
      if (this.view === 'dms' && !isF(v)) return { text: M.dmsParts(num(v)), neg: false, exp: null };
      if (isF(v) && this.view !== 'dec') {
        const neg = v.n < 0n;
        if (this.view === 'improper') return { text: (neg ? -v.n : v.n) + '⌟' + v.d, neg, exp: null };
        const m = v.mixed();
        return { text: (m.whole > 0n ? m.whole + '⌟' : '') + m.num + '⌟' + m.den, neg, exp: null };
      }
      const f = M.format(num(v), { digits: 10, mode: this.notation, fix: this.fix });
      return { text: f.mant.replace('-', ''), neg: f.mant.startsWith('-'), exp: f.exp };
    }
    display() {
      if (!this.power) return { off: true };
      const ann = [];
      if (this.hypOn) ann.push('HYP');
      ann.push(this.angle === 'GRAD' ? 'GRAD' : this.angle);
      if (this.fix !== null) ann.push('FIX');
      if (this.notation !== 'FLO') ann.push(this.notation);
      if (this.K) ann.push('K');
      if (this.stat) ann.push('STAT');
      if (Object.values(this.vars).some((v) => num(v) !== 0)) ann.push('M');
      const inv = [];
      const blank = { text: '', neg: false, exp: null };
      const clip = (s, cursor) => {
        if (s.length <= W) return { s, off: 0 };
        let off = Math.max(0, Math.min(s.length - W, (cursor ?? s.length) - W + 1));
        return { s: s.slice(off, off + W), off };
      };
      if (this.err) return { l1: this.err.slice(0, W), l2: blank, ann, inv };
      if (this.prompt) { const p = this.prompt, nm = p.names[p.i]; return { l1: nm + '?', l2: p.buf !== '' ? { text: p.buf.replace('-', ''), neg: p.buf.startsWith('-'), exp: null } : this.fmt(this.vars[nm] ?? 0), ann, inv }; }
      if (this.menu) {
        const m = this.menu;
        const items = m.rows[m.row];
        // window of items around the selection
        let start = 0, line = '';
        const widths = items.map((s) => s.length + 1);
        while (true) {
          let w = 0, j = start; for (; j < items.length && w + widths[j] <= W + 1; j++) w += widths[j];
          if (m.sel[m.row] < j || start >= items.length - 1) break; start++;
        }
        let x = 0;
        for (let j = start; j < items.length; j++) {
          if (x + items[j].length > W) break;
          if (j === m.sel[m.row]) inv.push([0, x, items[j].length]);
          line += items[j] + ' '; x += items[j].length + 1;
        }
        let l2 = blank;
        if (m.kind === 'rcl' || m.kind === 'sto') l2 = this.fmt(this.vars[this.varNames[m.sel[0]]]);
        if (m.kind === 'statvar') { const key = m.keys[m.sel[0]]; if (key !== 'xp' && key !== 'yp') l2 = this.fmt(this.stats.vars()[key]); }
        return { l1: line.trimEnd(), l2, ann, inv };
      }
      if (this.editor) {
        const e = this.editor, fld = this.fields()[e.f], row = this.data[e.i] || { x: null, y: 0, f: 1 };
        const label = (fld === 'x' ? 'X' : fld === 'y' ? 'Y' : 'FRQ') + (e.i + 1) + '=';
        const val = e.buf !== '' ? { text: e.buf.replace('−', ''), neg: e.buf.startsWith('−'), exp: null } : row[fld] === null ? blank : this.fmt(row[fld]);
        return { l1: label, l2: val, ann, inv };
      }
      const t = this.text();
      if (this.shown) {
        const c = clip(t, 0);
        return { l1: c.s, l2: this.fmt(this.result), ann, inv };
      }
      // editing: cursor position in characters
      const before = this.text(this.toks.slice(0, this.cur)).length;
      const c = clip(t, before);
      const cursorCol = before - c.off;
      if (cursorCol < W) inv.push([0, cursorCol, 1]);
      return { l1: c.s, l2: this.result !== null && !this.toks.length ? this.fmt(this.result) : blank, ann, inv };
    }
  }
  Eos.fail = fail; Eos.EosError = EosError; Eos.tidy = tidy; Eos.FN = FN;
  if (typeof module !== 'undefined' && module.exports) module.exports = { Eos }; else root.Eos = Eos;
})(typeof self !== 'undefined' ? self : this);
