/* Original firmware for the elementary two-line simulator (TI-15 Explorer class),
   written to the behaviour described in the TI-15 guidebook:
   - 2 lines × 11 characters, entry on line 1, result on line 2, EOS order
   - fractions: n and d keys mark the digits typed before them (either first),
     Unit for mixed numbers, U n/d or n/d display, manual (Simp, Fac) or auto
     simplification, denominators over 1000 switch to decimal
   - Mode menu: division as decimal or n/d, show/hide Op (+1 / ?), clear Op1/Op2,
     place-value mode (11- / -1-), reset
   - Int÷ (Q r R; later calculations use Q), ^, √(, π, %, →%
   - Round + place key (Fix), place-value mode, STO = memory, MR/MC
   - Op1/Op2 with counter; problem solving Auto (levels 1–3, + − × ÷ and
     find-the-operator, missing element anywhere, 3 tries, scoreboard) and Man
     (? placeholders, solution counts, inequalities) */
(function (root) {
  const { Frac } = (typeof module !== 'undefined' && module.exports) ? require('./fraction.js') : root.FracLib;
  const W = 11;
  const PREC = { '+': 1, '−': 1, '×': 2, '÷': 2, '^': 4 };
  const PLACES = { p1000: 1000, p100: 100, p10: 10, p1: 1, p01: 0.1, p001: 0.01, p0001: 0.001 };
  const PLACE_NAME = { 1000: 'Thousands', 100: 'Hundreds', 10: 'Tens', 1: 'Ones', 0.1: 'Tenths', 0.01: 'Hundredths', 0.001: 'Thousandths' };
  const BIG_NAME = ['Ones', 'Tens', 'Hundreds', 'Thousands', 'Ten Thous.', 'Hund.Thous.', 'Millions', 'Ten Mill.', 'Hund.Mill.', 'Billions'];
  const SMALL_NAME = ['Tenths', 'Hundredths', 'Thousandths', 'Ten-thou.th', 'Hund-thou.t'];

  class CalcError extends Error { constructor(m) { super(m); } }
  const numTok = () => ({ t: 'num', w: null, n: null, d: null, buf: '' });
  const numText = (k) => {
    let s = '';
    if (k.w !== null) s += k.w + 'u';
    if (k.n !== null && k.d !== null) s += k.n + '/' + k.d;
    else if (k.n !== null) s += k.n + '/' + k.buf;
    else if (k.d !== null) s += k.buf + '/' + k.d;
    else s += k.buf;
    return s;
  };

  class Ex15 {
    constructor() { this.factory(); }
    factory() {
      this.div = 'dec'; this.opShow = true; this.pvMode = '-1-';
      this.fracFmt = 'mixed'; this.simp = 'man'; this.fix = null;
      this.mem = null; this.ops = { op1: null, op2: null };
      this.history = []; this.power = true;
      this.score = { yes: 0, no: 0, n: 0 };
      this.reset();
    }
    reset() {
      this.toks = []; this.result = null; this.top = ''; this.err = null; this.saved = null;
      this.menu = null; this.opEdit = null; this.counter = ''; this.counterFor = null; this.count = 0;
      this.simpPending = null; this.lastFactor = null; this.facShown = false; this.ps = null; this.hIdx = -1;
      this.justEvaluated = false; this.sto = false; this.roundPending = false; this.pv = null; this.pct = false;
    }
    /* ---------------- values ---------------- */
    static fv(f, fe) { return { k: 'f', v: f, fe }; }
    static dv(x) { return { k: 'd', v: x, fe: false }; }
    dec(a) { return a.k === 'd' ? a.v : a.k === 'int' ? Number(a.q) : a.v.toNumber(); }
    norm(a) {
      if (a.k === 'f') {
        let f = this.simp === 'auto' ? a.v.reduced() : a.v;
        if (f.d > 1000n) { const r = f.reduced(); if (r.d > 1000n) return Ex15.dv(r.toNumber()); f = r; }
        return Ex15.fv(f, a.fe);
      }
      return a;
    }
    scalar(a) { return a.k === 'int' ? Ex15.fv(new Frac(a.q), false) : a; }
    binop(a, op, b) {
      a = this.scalar(a); b = this.scalar(b);
      if (op === '^') {
        if (b.k === 'f' && b.v.isInt() && a.k === 'f') {
          let e = b.v.n / b.v.d, base = a.v, r = new Frac(1n);
          if (e < 0n) { if (base.n === 0n) throw new CalcError('÷0 Error'); base = new Frac(base.d, base.n); e = -e; }
          if (e > 400n) return this.checkRange(Ex15.dv(Math.pow(this.dec(a), Number(b.v.n))));
          for (let i = 0n; i < e; i++) r = r.mul(base);
          return Ex15.fv(r, a.fe);
        }
        const r = Math.pow(this.dec(a), this.dec(b));
        if (Number.isNaN(r)) throw new CalcError('Arith Error');
        return this.checkRange(Ex15.dv(r));
      }
      if (a.k === 'f' && b.k === 'f') {
        const fe = a.fe || b.fe || (op === '÷' && this.div === 'frac');
        if (op === '÷' && b.v.n === 0n) throw new CalcError('÷0 Error');
        const r = op === '+' ? a.v.add(b.v) : op === '−' ? a.v.sub(b.v) : op === '×' ? a.v.mul(b.v) : a.v.div(b.v);
        if (!fe && !r.isInt()) return Ex15.dv(r.toNumber());
        return Ex15.fv(r, fe);
      }
      const x = this.dec(a), y = this.dec(b);
      if (op === '÷' && y === 0) throw new CalcError('÷0 Error');
      const r = op === '+' ? x + y : op === '−' ? x - y : op === '×' ? x * y : x / y;
      return this.checkRange(Ex15.dv(r));
    }
    checkRange(v) {
      if (v.k === 'f' && v.v.toNumber && Math.abs(v.v.toNumber()) >= 1e100) throw new CalcError('Overflow');
      if (v.k === 'd') {
        if (!isFinite(v.v) || Math.abs(v.v) >= 1e100) throw new CalcError('Overflow');
        if (v.v !== 0 && Math.abs(v.v) < 1e-99) throw new CalcError('Underflow');
      }
      return v;
    }
    /* ---------------- parsing ---------------- */
    valueOfNum(k) {
      const syn = () => { throw new CalcError('Syn Error'); };
      if (k.n !== null || k.d !== null) {
        const n = k.n !== null ? k.n : k.buf, d = k.d !== null ? k.d : k.buf;
        if (n === '' || d === '' || n.includes('.') || d.includes('.')) syn();
        if (BigInt(d) === 0n) throw new CalcError('÷0 Error');
        let f = new Frac(BigInt(n), BigInt(d));
        if (k.w !== null) { if (k.w === '' || k.w.includes('.')) syn(); f = new Frac(BigInt(k.w)).add(f); }
        return Ex15.fv(f, true);
      }
      if (k.w !== null) syn();
      if (k.buf === '' || k.buf === '.') syn();
      if (k.buf.includes('.')) return Ex15.dv(Number(k.buf));
      return Ex15.fv(new Frac(BigInt(k.buf)), false);
    }
    sqrt(a) {
      a = this.scalar(a);
      if (this.dec(a) < 0) throw new CalcError('Arith Error');
      if (a.k === 'f') {
        const r = (x) => { if (x < 0n) return null; let s = BigInt(Math.floor(Math.sqrt(Number(x)))); while (s * s > x) s--; while ((s + 1n) * (s + 1n) <= x) s++; return s * s === x ? s : null; };
        const red = a.v.reduced(), sn = r(red.n), sd = r(red.d);
        if (sn !== null && sd !== null) return Ex15.fv(new Frac(sn, sd), a.fe);
      }
      return Ex15.dv(Math.sqrt(this.dec(a)));
    }
    evalTokens(toks) {
      const ii = toks.findIndex((t) => t.t === 'op' && t.v === 'int');
      if (ii >= 0) {
        const a = this.scalar(this.evalTokens(toks.slice(0, ii))), b = this.scalar(this.evalTokens(toks.slice(ii + 1)));
        const whole = (x) => (x.k === 'f' ? x.v.isInt() && x.v.n >= 0n : Number.isInteger(x.v) && x.v >= 0);
        if (!whole(a) || !whole(b)) throw new CalcError('Arith Error');
        const A = a.k === 'f' ? a.v.n / a.v.d : BigInt(a.v), B = b.k === 'f' ? b.v.n / b.v.d : BigInt(b.v);
        if (B === 0n) throw new CalcError('÷0 Error');
        return { k: 'int', q: A / B, r: A % B, fe: false };
      }
      const out = [], st = [];
      let expectVal = true;
      const apply = () => {
        const o = st.pop();
        if (o === 'neg') { const a = out.pop(); if (!a) throw new CalcError('Syn Error'); out.push(a.k === 'f' ? Ex15.fv(a.v.neg(), a.fe) : Ex15.dv(-this.dec(a))); return; }
        if (o === 'sqrt' || o === '(') throw new CalcError('Syn Error');
        const b = out.pop(), a = out.pop();
        if (!a || !b) throw new CalcError('Syn Error');
        out.push(this.binop(a, o, b));
      };
      const closeGroup = () => {
        while (st.length && st[st.length - 1] !== '(' && st[st.length - 1] !== 'sqrt') apply();
        if (!st.length) throw new CalcError('Syn Error');
        const g = st.pop();
        if (g === 'sqrt') out.push(this.sqrt(out.pop()));
        while (st.length && st[st.length - 1] === 'neg') apply();
      };
      const implied = () => {
        while (st.length && st[st.length - 1] !== '(' && st[st.length - 1] !== 'sqrt' && (st[st.length - 1] === 'neg' || PREC[st[st.length - 1]] >= 2)) apply();
        st.push('×');
      };
      for (const t of toks) {
        if (t.t === 'num' || t.t === 'pi' || t.t === 'ans' || t.t === 'mem') {
          if (!expectVal) implied();                    // 2π, 3M
          out.push(t.t === 'num' ? this.valueOfNum(t) : t.t === 'pi' ? Ex15.dv(3.14159265359) : t.val);
          expectVal = false;
        } else if (t.t === 'pct') {
          if (expectVal) throw new CalcError('Syn Error');
          const a = out.pop(); let v = this.binop(a, '÷', Ex15.fv(new Frac(100n), a.fe));
          if (v.k === 'f' && !v.fe && !v.v.isInt()) v = Ex15.dv(v.v.toNumber());
          out.push(v);
        } else if (t.t === 'neg') { if (!expectVal) throw new CalcError('Syn Error'); st.push('neg'); }
        else if (t.t === '(' || t.t === 'sqrt') {
          if (!expectVal) implied();
          st.push(t.t === '(' ? '(' : 'sqrt'); expectVal = true;
        } else if (t.t === ')') { if (expectVal) throw new CalcError('Syn Error'); closeGroup(); }
        else if (t.t === 'op') {
          if (expectVal) throw new CalcError('Syn Error');
          const p = PREC[t.v];
          while (st.length) {
            const top = st[st.length - 1];
            if (top === '(' || top === 'sqrt') break;
            const tp = top === 'neg' ? 3 : PREC[top];
            if (tp > p || (tp === p && t.v !== '^')) apply(); else break;
          }
          st.push(t.v); expectVal = true;
        }
      }
      if (expectVal) throw new CalcError('Syn Error');
      while (st.length) { const top = st[st.length - 1]; if (top === '(' || top === 'sqrt') closeGroup(); else apply(); }
      if (out.length !== 1) throw new CalcError('Syn Error');
      return this.norm(this.checkRange(out[0]));
    }
    /* ---------------- formatting ---------------- */
    fmtDec(x) {
      if (this.fix !== null) {
        const p = this.fix;
        if (p >= 1) return String(Math.round(x / p) * p);
        const s = x.toFixed(Math.round(-Math.log10(p)));
        if (s.length <= W) return s;
      }
      if (x === 0) return '0';
      const a = Math.abs(x);
      let s = Number(x.toPrecision(10)).toString();
      if (!s.includes('e') && s.length <= W) return s;
      if (a >= 1e-4 && a < 1e10 && !s.includes('e')) {
        const intLen = Math.max(1, Math.floor(Math.log10(a)) + 1);
        s = x.toFixed(Math.max(0, W - 2 - intLen - (x < 0 ? 1 : 0) + 1));
        if (s.includes('.')) s = s.replace(/0+$/, '').replace(/\.$/, '');
        if (s.length <= W) return s;
      }
      let [m, e] = x.toExponential(10).split('e'); e = Number(e);
      const room = W - String(e).length - 1 - (x < 0 ? 1 : 0) - 2;
      m = Number(m).toFixed(Math.max(0, room)).replace(/\.?0+$/, '');
      return m + 'E' + e;
    }
    fmtFrac(f) {
      if (f.isInt()) { const s = String(f.n / f.d); return this.fix !== null || s.length > W ? this.fmtDec(Number(f.n / f.d)) : s; }
      if (this.fracFmt === 'improper') return f.n + '/' + f.d;
      const m = f.mixed();
      return (m.sign < 0 ? '-' : '') + (m.whole > 0n ? m.whole + 'u' : '') + m.num + '/' + m.den;
    }
    fmtValue(v) {
      if (!v) return '';
      if (v.k === 'int') return v.q + 'r' + v.r;
      if (v.k === 'd') return this.fmtDec(v.v);
      return this.fmtFrac(v.v);
    }
    entryText(toks = this.toks) {
      return toks.map((t) => {
        switch (t.t) {
          case 'num': return numText(t);
          case 'op': return t.v === 'int' ? '÷' : t.v;
          case 'pi': return 'π'; case 'pct': return '%'; case 'neg': return '-';
          case 'ans': return this.fmtValue(t.val);
          case 'mem': return 'M'; case 'sqrt': return '√(';
          default: return t.t;
        }
      }).join('');
    }
    /* ---------------- helpers ---------------- */
    lastTok() { return this.toks[this.toks.length - 1]; }
    curNum() {
      let t = this.lastTok();
      if (!t || t.t !== 'num' || (t.n !== null && t.d !== null)) {
        if (t && t.t === 'num') throw new CalcError('Syn Error');
        t = numTok(); this.toks.push(t);
      }
      return t;
    }
    startFresh() { if (this.justEvaluated) { this.toks = []; this.justEvaluated = false; this.facShown = false; this.pct = false; } }
    continueFromAns() {
      if (this.justEvaluated && this.result) {
        this.toks = [{ t: 'ans', val: this.scalar(this.result) }]; this.justEvaluated = false; this.facShown = false; this.pct = false;
      }
    }
    fail(e) {
      if (!(e instanceof CalcError)) throw e;
      this.saved = { toks: this.toks, result: this.result, top: this.top, justEvaluated: this.justEvaluated };
      this.err = e.message; this.counter = ''; this.opEdit = null; this.simpPending = null; this.roundPending = false;
    }
    /* ---------------- keys ---------------- */
    press(k) {
      const prev = this.lastKey; this.lastKey = k;
      if (k === 'on') { this.power = !this.power; if (this.power) this.err = null; return; }
      if (!this.power) return;
      if (this.err) {
        if (k === 'clear') { this.err = null; if (this.saved) Object.assign(this, this.saved); this.saved = null; }
        return;
      }
      try {
        if (this.menu) return this.menuKey(k);
        if (this.ps) return this.psKey(k, prev);
        if (this.pv) return this.pvKey(k, prev);
        if (this.simpPending) return this.simpKey(k);
        if (this.roundPending) return this.roundKey(k);
        this.key(k, prev);
      } catch (e) { this.fail(e); }
    }
    key(k, prev) {
      if (k !== 'fac') this.facShown = false;
      if (/^[0-9]$/.test(k)) { this.startFresh(); const t = this.curNum(); t.buf += k; return; }
      switch (k) {
        case '.': { this.startFresh(); const t = this.curNum(); if (t.n !== null || t.d !== null || t.w !== null || t.buf.includes('.')) throw new CalcError('Syn Error'); t.buf += t.buf === '' ? '0.' : '.'; return; }
        case 'unit': { this.startFresh(); const t = this.curNum(); if (t.w !== null || t.n !== null || t.d !== null || t.buf === '' || t.buf.includes('.')) throw new CalcError('Syn Error'); t.w = t.buf; t.buf = ''; return; }
        case 'n': case 'd': {
          this.startFresh(); const t = this.curNum();
          if (t.buf === '' || t.buf.includes('.') || t[k] !== null) throw new CalcError('Syn Error');
          t[k] = t.buf; t.buf = ''; return;
        }
        case '+': case '−': case '×': case '÷': case '^': case 'int':
          this.continueFromAns();
          if (!this.toks.length && !this.opEdit && this.result) this.toks.push({ t: 'ans', val: this.scalar(this.result) });
          this.toks.push({ t: 'op', v: k }); return;
        case 'neg': this.startFresh(); this.toks.push({ t: 'neg' }); return;
        case '(': this.startFresh(); this.toks.push({ t: '(' }); return;
        case 'sqrt': this.startFresh(); this.toks.push({ t: 'sqrt' }); return;
        case ')': this.toks.push({ t: ')' }); return;
        case 'pi': this.startFresh(); this.toks.push({ t: 'pi' }); return;
        case '%': this.continueFromAns(); this.toks.push({ t: 'pct' }); return;
        case 'back': {
          if (this.justEvaluated) return;
          const t = this.lastTok(); if (!t) return;
          if (t.t === 'num') {
            if (t.buf) t.buf = t.buf.slice(0, -1);
            else if (t.d !== null) { t.buf = t.d; t.d = null; }
            else if (t.n !== null) { t.buf = t.n; t.n = null; }
            else if (t.w !== null) { t.buf = t.w; t.w = null; }
            if (!t.buf && t.n === null && t.w === null && t.d === null) this.toks.pop();
          } else this.toks.pop();
          return;
        }
        case 'clear':
          if (this.opEdit) { this.opEdit = null; this.toks = []; return; }
          this.toks = []; this.result = null; this.top = ''; this.counter = ''; this.justEvaluated = false; this.sto = false; this.pct = false; return;
        case '=': return this.equals();
        case 'op1': case 'op2': return this.opKey(k);
        case 'simp': {
          if (!this.justEvaluated) { if (!this.toks.length) throw new CalcError('Syn Error'); this.equals(); }
          const r = this.result;
          if (!r || r.k !== 'f' || r.v.isInt()) throw new CalcError('Syn Error');
          this.simpPending = { factor: '' }; return;
        }
        case 'fac':
          if (!this.lastFactor || !this.justEvaluated) return;
          this.facShown = !this.facShown; return;
        case 'fd': {
          if (!this.justEvaluated) { if (!this.toks.length) return; this.equals(); }
          const r = this.result; if (!r || r.k === 'int') return;
          this.pct = false;
          if (r.k === 'f') { const d = Ex15.dv(r.v.toNumber()); d.wasFrac = r; this.result = d; }
          else if (r.wasFrac) this.result = r.wasFrac;
          else {
            const m = /^-?\d+(?:\.(\d{1,6}))?$/.exec(String(Number(r.v.toPrecision(10))));
            if (!m) return;                                 // stays a decimal when it cannot convert
            const den = 10n ** BigInt((m[1] || '').length);
            const f = new Frac(BigInt(Math.round(r.v * Number(den))), den);
            this.result = this.norm(Ex15.fv(this.simp === 'auto' ? f.reduced() : f, true));
          }
          return;
        }
        case 'abc':
          this.fracFmt = this.fracFmt === 'mixed' ? 'improper' : 'mixed';
          if (!this.justEvaluated && this.toks.length) this.equals();
          return;
        case 'topct': {
          if (!this.justEvaluated) { if (!this.toks.length) return; this.equals(); }
          if (this.result && this.result.k !== 'int') this.pct = !this.pct;
          return;
        }
        case 'sto': this.sto = true; return;
        case 'mrc': {
          if (prev === 'mrc') { this.mem = null; if (this.lastTok() && this.lastTok().t === 'mem') this.toks.pop(); if (!this.toks.length && this.result) this.justEvaluated = true; return; }
          if (this.mem === null) return;
          this.startFresh(); this.toks.push({ t: 'mem', val: this.mem }); return;
        }
        case 'mode': this.menu = { kind: 'mode', row: 0, sel: [this.div === 'dec' ? 0 : 1, this.opShow ? 0 : 1, 0, this.pvMode === '11-' ? 0 : 1, 0] }; return;
        case 'fmode': this.menu = { kind: 'frac', row: 0, sel: [this.fracFmt === 'mixed' ? 0 : 1, this.simp === 'man' ? 0 : 1] }; return;
        case 'round': this.roundPending = true; return;
        case 'place': {
          let v;
          if (!this.justEvaluated && this.toks.length) v = this.evalTokens(this.toks);
          else if (this.result) v = this.scalar(this.result);
          else v = Ex15.fv(new Frac(0n), false);
          const x = this.dec(v);
          if (x < 0) throw new CalcError('Arith Error');
          this.pv = { x, text: this.fmtPlain(x), out: '', lastDigit: null, idx: -1 };
          return;
        }
        case 'ps': this.ps = { mode: 'auto', level: 1, opi: 0, stage: 'score', input: '' }; return;
        case 'up': case 'down': {
          if (!this.history.length) return;
          if (k === 'up') this.hIdx = this.hIdx < 0 ? this.history.length - 1 : Math.max(0, this.hIdx - 1);
          else { if (this.hIdx < 0) return; this.hIdx++; if (this.hIdx >= this.history.length) { this.hIdx = -1; this.toks = []; this.justEvaluated = false; return; } }
          this.toks = this.revive(this.history[this.hIdx]); this.justEvaluated = false; this.result = null; return;
        }
        default: return;   // level, ineq, arrows and place keys do nothing here
      }
    }
    fmtPlain(x) { let s = Number(x.toPrecision(12)).toString(); if (s.includes('e')) s = x.toFixed(6); return s; }
    revive(snap) {
      const toks = JSON.parse(JSON.stringify(snap));
      for (const t of toks) if (t.val && t.val.k === 'f') t.val = Ex15.fv(new Frac(BigInt(t.val.v.n), BigInt(t.val.v.d)), t.val.fe);
      return toks;
    }
    snap(toks) { return JSON.parse(JSON.stringify(toks, (k, v) => (typeof v === 'bigint' ? v.toString() : v))); }
    equals() {
      if (this.opEdit) return;
      if (this.sto) {
        this.sto = false;
        if (!this.justEvaluated && this.toks.length) this.equals();
        if (this.result) this.mem = this.scalar(this.result);
        return;
      }
      if (this.justEvaluated || !this.toks.length) return;
      this.history.push(this.snap(this.toks)); if (this.history.length > 20) this.history.shift();
      this.hIdx = -1;
      const text = this.entryText();
      this.result = this.evalTokens(this.toks);
      this.top = text + '=';
      this.justEvaluated = true; this.counter = ''; this.counterFor = null; this.pct = false;
    }
    /* Op1 / Op2 */
    opKey(k) {
      if (this.opEdit === k) {
        const toks = this.toks;
        if (toks.length < 2 || toks[0].t !== 'op') throw new CalcError('Op Error');
        this.ops[k] = this.snap(toks);
        this.opEdit = null; this.toks = []; this.top = ''; this.result = null; this.justEvaluated = false; this.counterFor = null;
        return;
      }
      if (this.opEdit) throw new CalcError('Op Error');
      if (!this.ops[k]) { this.opEdit = k; this.toks = []; this.result = null; this.top = ''; this.counter = ''; return; }
      let base, baseText;
      if (this.toks.length && !this.justEvaluated) { base = this.evalTokens(this.toks); baseText = this.entryText(); this.counterFor = null; }
      else if (this.result) { base = this.scalar(this.result); baseText = this.fmtValue(base); }
      else { base = Ex15.fv(new Frac(0n), false); baseText = '0'; }
      const optoks = this.revive(this.ops[k]);
      const r = this.evalTokens([{ t: 'ans', val: base }].concat(optoks));
      this.top = this.opShow ? baseText + this.entryText(optoks) : baseText + ' ' + (k === 'op1' ? 'Op1' : 'Op2');
      this.count = this.counterFor === k ? this.count + 1 : 1;
      this.counterFor = k; this.counter = String(this.count);
      this.result = r; this.toks = []; this.justEvaluated = true;
    }
    simpKey(k) {
      const sp = this.simpPending;
      if (/^[0-9]$/.test(k)) { sp.factor += k; return; }
      if (k === 'clear') { this.simpPending = null; return; }
      if (k === '=' || k === 'simp') {
        const r = this.result;
        this.simpPending = null;
        const step = r.v.simpStep(sp.factor === '' ? null : BigInt(sp.factor));
        if (!step) throw new CalcError(sp.factor === '' ? 'Syn Error' : 'Arith Error');
        this.top = this.fmtValue(r) + ' S' + sp.factor + '=';
        this.result = Ex15.fv(step.frac, true);
        this.lastFactor = step.factor; this.facShown = false; this.justEvaluated = true;
      }
    }
    roundKey(k) {
      this.roundPending = false;
      if (PLACES[k] !== undefined) { this.fix = PLACES[k]; return; }
      if (k === '.' || k === 'round') { this.fix = null; return; }
      if (k === 'clear') return;
      this.key(k);
    }
    pvKey(k, prev) {
      const pv = this.pv;
      if (k === 'clear' || k === 'place') { this.pv = null; return; }
      const text = pv.text;
      if (/^[0-9]$/.test(k)) {
        const [intPart, frac = ''] = text.split('.');
        const positions = [];
        for (let i = 0; i < intPart.length; i++) if (intPart[i] === k) positions.push(intPart.length - 1 - i);
        for (let i = 0; i < frac.length; i++) if (frac[i] === k) positions.push(-(i + 1));
        positions.sort((a, b) => a - b);                   // rightmost first
        if (!positions.length) { pv.out = 'Not found'; pv.lastDigit = k; pv.idx = -1; return; }
        pv.idx = prev === k && pv.lastDigit === k ? (pv.idx + 1) % positions.length : 0;
        pv.lastDigit = k;
        const p = positions[pv.idx];
        pv.out = p >= 0 ? (BIG_NAME[p] || '10^' + p) : (SMALL_NAME[-p - 1] || '10^' + p);
        return;
      }
      if (PLACES[k] !== undefined) {
        const p = PLACES[k];
        pv.lastDigit = null;
        const cnt = Math.floor(Math.round((pv.x / p) * 1e9) / 1e9);
        if (this.pvMode === '-1-') {
          const digit = cnt % 10;
          pv.out = digit + ' ' + PLACE_NAME[p];
          if (pv.out.length > W) pv.out = String(digit);
        } else pv.out = String(cnt);
      }
    }
    /* menus */
    menuKey(k) {
      const m = this.menu;
      const rows = m.kind === 'mode' ? 5 : 2;
      if (k === 'up') m.row = Math.max(0, m.row - 1);
      else if (k === 'down') m.row = Math.min(rows - 1, m.row + 1);
      else if (k === 'left') m.sel[m.row] = 0;
      else if (k === 'right') m.sel[m.row] = 1;
      else if (k === '=') {
        if (m.kind === 'mode') {
          if (m.row === 2) { this.ops[m.sel[2] ? 'op2' : 'op1'] = null; this.counter = ''; this.counterFor = null; m.cleared = m.sel[2] ? 'Op2' : 'Op1'; return; }
          if (m.row === 4 && m.sel[4] === 1) { this.factory(); return; }
          this.div = m.sel[0] ? 'frac' : 'dec'; this.opShow = !m.sel[1]; this.pvMode = m.sel[3] ? '-1-' : '11-';
        } else {
          this.fracFmt = m.sel[0] ? 'improper' : 'mixed'; this.simp = m.sel[1] ? 'auto' : 'man';
          if (this.result) this.result = this.norm(this.result);
        }
        this.menu = null;
      } else if (k === 'mode' || k === 'fmode' || k === 'clear') this.menu = null;
    }
    /* ---------------- problem solving ---------------- */
    rnd(a, b) { return a + Math.floor(Math.random() * (b - a + 1)); }
    newProblem() {
      const ps = this.ps, L = ps.level, R = (a, b) => this.rnd(a, b);
      const add = { 1: [0, 10], 2: [0, 99], 3: [0, 999] }[L];
      const mul = { 1: [0, 5], 2: [0, 10], 3: [2, 25] }[L];
      const opsList = ['+', '−', '×', '÷'];
      let op = ['+', '−', '×', '÷', '?'][ps.opi];
      const findOp = op === '?';
      if (findOp) op = opsList[R(0, 3)];
      let a, b, c;
      if (op === '+') { a = R(...add); b = R(...add); c = a + b; }
      if (op === '−') { a = R(...add); b = R(0, a); c = a - b; }
      if (op === '×') { a = R(...mul); b = R(...mul); c = a * b; }
      if (op === '÷') { b = R(Math.max(1, mul[0]), mul[1]); c = R(...mul); a = b * c; }
      if (findOp) {   // make sure only one operator fits
        const fits = opsList.filter((o) => Ex15.calc(a, o, b) === c);
        if (fits.length !== 1) return this.newProblem();
      }
      const miss = findOp ? 'op' : ['c', 'c', 'b', 'a'][R(0, L === 1 ? 1 : 3)];
      ps.prob = { a, b, c, op, miss }; ps.input = ''; ps.tries = 0; ps.fb = null; ps.stage = 'auto';
    }
    probText(p, fill) {
      const f = (x) => (p.miss === x ? (fill || '?') : String(p[x]));
      return p.miss === 'op' ? `${p.a}${fill || '?'}${p.b}=${p.c}` : `${f('a')}${p.op}${f('b')}=${f('c')}`;
    }
    tally(yes) {
      const s = this.score; if (yes) s.yes++; else s.no++; s.n++;
      if (s.yes + s.no >= 100) { s.yes = 0; s.no = 0; }
      return s.n % 5 === 0;
    }
    psKey(k, prev) {
      const ps = this.ps;
      if (k === 'ps' && (!(ps.mode === 'man' && ps.stage === 'enter') || (prev === 'ps' && ps.text.endsWith('?')))) { this.ps = null; return; }   // in Man entry, ? types a placeholder; ? ? exits
      if (k === 'mode') { ps.stage = 'menu'; ps.row = 0; ps.sel = [ps.mode === 'auto' ? 0 : 1, ps.opi, ps.level - 1]; return; }
      if (ps.stage === 'menu') {
        const max = [1, 4, 2];
        if (k === 'up') ps.row = Math.max(0, ps.row - 1);
        else if (k === 'down') ps.row = Math.min(2, ps.row + 1);
        else if (k === 'left') ps.sel[ps.row] = Math.max(0, ps.sel[ps.row] - 1);
        else if (k === 'right') ps.sel[ps.row] = Math.min(max[ps.row], ps.sel[ps.row] + 1);
        else if (k === '=') {
          ps.mode = ps.sel[0] ? 'man' : 'auto'; ps.opi = ps.sel[1]; ps.level = ps.sel[2] + 1;
          if (ps.mode === 'auto') this.newProblem(); else { ps.stage = 'enter'; ps.text = ''; ps.fb = null; }
        }
        return;
      }
      if (k === 'level') { ps.level = ps.level % 3 + 1; if (ps.mode === 'auto') { this.newProblem(); ps.flash = 'Level ' + ps.level; } return; }
      if (ps.mode === 'auto') return this.autoKey(k);
      return this.manKey(k, prev);
    }
    autoKey(k) {
      const ps = this.ps;
      if (ps.stage === 'score') { this.newProblem(); if (/^[0-9]$/.test(k) && ps.prob.miss !== 'op') ps.input = k; return; }
      ps.flash = null;
      if (ps.stage === 'done') {
        if (ps.showScore) { ps.stage = 'score'; ps.showScore = false; return; }
        this.newProblem(); if (/^[0-9]$/.test(k) && ps.prob.miss !== 'op') ps.input = k; return;
      }
      const p = ps.prob;
      if (['+', '−', '×', '÷'].includes(k) && p.miss !== 'op' && !ps.input) { ps.opi = ['+', '−', '×', '÷'].indexOf(k); this.newProblem(); return; }
      if (k === 'int' && !ps.input) { ps.opi = 4; this.newProblem(); return; }   // find-the-operator drills
      if (p.miss === 'op') { if (['+', '−', '×', '÷'].includes(k)) { ps.input = k; ps.fb = null; } }
      else if (/^[0-9]$/.test(k)) { if (ps.input.length < 5) ps.input += k; ps.fb = null; }
      if (k === 'back' || k === 'clear') ps.input = '';
      if (k === '=' && ps.input) {
        const want = p.miss === 'op' ? p.op : String(p[p.miss]);
        if (ps.input === want) { ps.fb = 'Yes'; ps.stage = 'done'; ps.showScore = this.tally(true); }
        else {
          ps.tries++;
          if (ps.tries >= 3) { ps.fb = 'shown'; ps.stage = 'done'; ps.showScore = this.tally(false); }
          else { ps.fb = p.miss === 'op' ? 'No' : (Number(want) > Number(ps.input) ? 'No  >' : 'No  <') + ps.input; ps.input = ''; }
        }
      }
    }
    parseMan(s) {
      const N = '(\\?|\\d+(?:\\.\\d+)?)';
      const m = new RegExp(`^${N}(?:([+−×÷])${N})?(=|<|>)${N}$`).exec(s);
      if (!m) return null;
      return { A: m[1], op: m[2] || null, B: m[3] ?? null, rel: m[4], C: m[5] };
    }
    static calc(a, op, b) { if (!op) return a; return op === '+' ? a + b : op === '−' ? a - b : op === '×' ? a * b : b === 0 ? NaN : a / b; }
    static rel(l, r, rel) { const eq = Math.abs(l - r) < 1e-9; return rel === '=' ? eq : rel === '<' ? l < r && !eq : l > r && !eq; }
    solveMan(P) {
      const slots = ['A', 'B', 'C'].filter((x) => P[x] === '?');
      const max = 1000, sols = [];
      const val = (x, env) => (P[x] === '?' ? env[x] : Number(P[x]));
      const test = (env) => Ex15.rel(Ex15.calc(val('A', env), P.op, P.op ? val('B', env) : 0), val('C', env), P.rel);
      if (slots.length === 1) {
        if (P.rel === '=') for (let x = 0; x <= 100000 && sols.length < 2; x++) { if (test({ [slots[0]]: x })) sols.push({ [slots[0]]: x }); }
        else for (let x = 0; x <= max; x++) if (test({ [slots[0]]: x })) sols.push({ [slots[0]]: x });
        return { n: sols.length, sols };
      }
      if (slots.length >= 2) {
        if (slots.length === 3) return { n: Infinity, sols: [] };
        const [s1, s2] = slots;
        for (let x = 0; x <= max; x++) {
          if (s2 === 'C' && P.rel === '=') {
            const env = { [s1]: x }, v = Ex15.calc(val('A', env), P.op, P.op ? val('B', env) : 0);
            if (Number.isInteger(v) && v >= 0) { env.C = v; sols.push(env); }
            continue;
          }
          for (let y = 0; y <= max; y++) { const env = { [s1]: x, [s2]: y }; if (test(env)) sols.push(env); }
        }
        return { n: s2 === 'C' && P.rel === '=' ? Infinity : sols.length, sols };
      }
      return { n: 0, sols: [] };
    }
    fillMan(P, env) { return ['A', 'op', 'B', 'rel', 'C'].map((x) => (P[x] === null ? '' : P[x] === '?' ? (env[x] ?? '?') : P[x])).join(''); }
    manKey(k) {
      const ps = this.ps;
      if (ps.stage === 'enter') {
        if (ps.fb) { ps.text = ''; ps.fb = null; ps.checked = null; }
        if (/^[0-9]$/.test(k) || k === '.') { if (ps.text.length < W) ps.text += k; return; }
        if (['+', '−', '×', '÷'].includes(k)) { ps.text += k; return; }
        if (k === 'ps') { ps.text += '?'; return; }
        if (k === 'ineq') { if (ps.text.endsWith('<')) ps.text = ps.text.slice(0, -1) + '>'; else if (ps.text.endsWith('>')) ps.text = ps.text.slice(0, -1) + '<'; else ps.text += '<'; return; }
        if (k === 'back') { ps.text = ps.text.slice(0, -1); return; }
        if (k === 'clear') { ps.text = ''; return; }
        if (k === '=') {
          if (!/[=<>]/.test(ps.text)) { ps.text += '='; return; }
          const P = this.parseMan(ps.text);
          if (!P) throw new CalcError('Syn Error');
          const q = ['A', 'B', 'C'].filter((x) => P[x] === '?').length;
          ps.P = P;
          if (q === 0) { ps.fb = Ex15.rel(Ex15.calc(Number(P.A), P.op, Number(P.B)), Number(P.C), P.rel) ? 'Yes' : 'No'; ps.checked = ps.text; return; }
          const s = this.solveMan(P);
          ps.sol = s; ps.solIdx = -1;
          if (q === 1 && P.rel === '=' && s.n === 1) { ps.stage = 'answer'; ps.input = ''; ps.tries = 0; ps.fb = null; return; }
          if (q === 1 && P.rel !== '=') { ps.stage = 'answer'; ps.input = ''; ps.tries = 2; ps.fb = null; return; }   // one try
          ps.stage = 'sols'; return;
        }
        return;
      }
      if (ps.stage === 'answer') {
        if (/^[0-9]$/.test(k) || k === '.') { ps.input += k; ps.fb = null; return; }
        if (k === 'back') { ps.input = ps.input.slice(0, -1); return; }
        if (k === 'clear') { ps.stage = 'enter'; ps.text = ''; ps.fb = null; return; }
        if (k === '=' && ps.input) {
          const P = ps.P, slot = ['A', 'B', 'C'].find((x) => P[x] === '?'), v = Number(ps.input);
          const env = { [slot]: v };
          const ok = Ex15.rel(Ex15.calc(slot === 'A' ? v : Number(P.A), P.op, slot === 'B' ? v : Number(P.B)), slot === 'C' ? v : Number(P.C), P.rel);
          if (ok) { ps.fb = 'Yes'; ps.stage = 'enter'; ps.checked = this.fillMan(P, env); return; }
          ps.tries++;
          const want = ps.sol.sols[0] ? ps.sol.sols[0][slot] : null;
          if (ps.tries >= 3) { ps.fb = 'No'; ps.checked = want === null ? ps.text : this.fillMan(P, ps.sol.sols[0]); ps.stage = 'enter'; return; }
          ps.fb = (want > v ? 'No  >' : 'No  <') + ps.input; ps.input = '';
        }
        return;
      }
      if (ps.stage === 'sols') {
        if (k === 'down' || k === 'right') { ps.solIdx = Math.min(ps.sol.sols.length - 1, ps.solIdx + 1); return; }
        if (k === 'up' || k === 'left') { ps.solIdx = Math.max(-1, ps.solIdx - 1); return; }
        if (k === 'clear') { ps.stage = 'enter'; ps.text = ''; ps.fb = null; }
      }
    }
    /* ---------------- display ---------------- */
    display() {
      if (!this.power) return { off: true, l1: '', l2: '', ann: [], inv: [], counter: '' };
      const ann = [];
      if (this.mem !== null && this.dec(this.mem) !== 0) ann.push('M');
      if (this.sto) ann.push('STO');
      if (this.fix !== null) ann.push('Fix');
      if (this.opEdit) ann.push(this.opEdit === 'op1' ? 'Op1' : 'Op2');
      else if (this.counterFor && this.justEvaluated) ann.push(this.counterFor === 'op1' ? 'Op1' : 'Op2');
      if (this.simp === 'auto') ann.push('Auto');
      if (this.div === 'frac') ann.push('n/d');
      const r = this.result;
      if (!this.ps && !this.menu && !this.pv && r && r.k === 'f' && !r.v.isInt() && r.v.canSimplify() && this.justEvaluated) ann.push('N/D');
      if (this.toks.some((t) => t.t === 'op' && t.v === 'int') && !this.justEvaluated) ann.push('Int÷');
      const inv = [];
      const clip = (s) => (s.length > W ? '◂' + s.slice(s.length - W + 1) : s);
      const out = (l1, l2, counter = '') => ({ l1: clip(String(l1)), l2: String(l2).slice(0, W), ann, inv, counter });
      if (this.err) return out(this.saved && !this.saved.justEvaluated ? this.entryText(this.saved.toks) : '', this.err);
      if (this.menu) {
        const m = this.menu;
        const rows = m.kind === 'mode' ? [['.', 'n/d'], ['+1', '?'], ['Op1', 'Op2'], ['11-', '-1-'], ['N', 'Y']] : [['Un/d', 'n/d'], ['Man', 'Auto']];
        const first = Math.min(m.row, rows.length - 2);
        const lines = [first, first + 1].map((ri) => {
          const [a, b] = rows[ri];
          inv.push([ri - first, m.sel[ri] ? 1 + a.length + 3 : 1, m.sel[ri] ? b.length : a.length]);
          return (ri === m.row ? '▸' : ' ') + a + '   ' + b;
        });
        ann.push(m.kind === 'mode' ? 'MODE' : 'FRAC');
        return out(lines[0], lines[1]);
      }
      if (this.ps) {
        const ps = this.ps; ann.push('?'); if (ps.mode === 'auto') ann.push('Auto');
        if (ps.stage === 'menu') {
          const rows = [['Auto', 'Man'], ['+', '−', '×', '÷', '?'], ['L1', 'L2', 'L3']];
          const first = Math.min(ps.row, 1);
          const lines = [first, first + 1].map((ri) => {
            let s = ri === ps.row ? '▸' : ' ';
            rows[ri].forEach((item, j) => { if (j === ps.sel[ri]) inv.push([ri - first, s.length, item.length]); s += item + ' '; });
            return s.trimEnd();
          });
          return out(lines[0], lines[1]);
        }
        if (ps.stage === 'score') return out('Yes     No', String(this.score.yes).padEnd(8) + String(this.score.no));
        if (ps.mode === 'auto') {
          const p = ps.prob;
          if (ps.flash) return out(this.probText(p, ps.input || null), ps.flash);
          if (ps.fb === 'shown') return out(this.probText(p, p.miss === 'op' ? p.op : String(p[p.miss])), 'No');
          if (ps.fb === 'Yes') return out(this.probText(p, ps.input), 'Yes');
          return out(this.probText(p, ps.input || null), ps.fb || '');
        }
        if (ps.stage === 'enter') return out(ps.fb ? ps.checked || ps.text : ps.text, ps.fb || '');
        if (ps.stage === 'answer') {
          const slot = ['A', 'B', 'C'].find((x) => ps.P[x] === '?');
          return out(this.fillMan(ps.P, { [slot]: ps.input || '?' }), ps.fb || '');
        }
        if (ps.stage === 'sols') {
          const s = ps.sol;
          if (ps.solIdx < 0) return out(ps.text, s.n === Infinity ? 'Many Sol.' : s.n + (s.n === 1 ? ' Solution' : ' Solutions'));
          return out(ps.text, this.fillMan(ps.P, s.sols[ps.solIdx]));
        }
      }
      if (this.pv) { ann.push('ƒ'); return out(this.pv.text, this.pv.out); }
      if (this.opEdit) return out((this.opEdit === 'op1' ? 'Op1' : 'Op2') + this.entryText(), '');
      if (this.simpPending) { ann.push('Simp'); return out(this.fmtValue(r) + ' S' + this.simpPending.factor, ''); }
      if (this.roundPending) return out(this.justEvaluated ? this.top : this.entryText(), 'Fix ?');
      if (this.justEvaluated) {
        let l2;
        if (this.facShown) l2 = 'Fac=' + this.lastFactor;
        else if (this.pct && r && r.k !== 'int') l2 = this.fmtDec(this.dec(r) * 100) + '%';
        else l2 = this.fmtValue(r);
        return out(this.top, l2, this.counter);
      }
      if (!this.toks.length) return out('', r ? this.fmtValue(r) : '0', this.counter);
      return out(this.entryText(), '', '');
    }
  }
  if (typeof module !== 'undefined' && module.exports) module.exports = { Ex15 };
  else root.Ex15 = Ex15;
})(typeof self !== 'undefined' ? self : this);
