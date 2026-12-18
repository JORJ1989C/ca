/* Original firmware for the one-line scientific simulator (TI-30Xa class).
   AOS entry: functions act at once on the displayed number; binary operators
   wait with priority (yˣ x√y > nPr nCr > × ÷ > + −); up to 15 levels of
   parentheses. 10-digit mantissa with 2-digit exponent, FIX/SCI/ENG/FLO,
   DEG/RAD/GRAD with conversions, DMS, polar/rectangular with x↔y, fractions
   (a b/c, d/c, F↔D), three memories with STO/RCL/SUM/EXC, constant K,
   one-variable statistics with frequencies. */
(function (root) {
  const M = (typeof module !== 'undefined' && module.exports) ? require('./sci-math.js') : root.SciMath;
  const { Frac } = (typeof module !== 'undefined' && module.exports) ? require('./fraction.js') : root.FracLib;
  const PREC = { '+': 1, '-': 1, '*': 2, '/': 2, npr: 3, ncr: 3, pow: 4, root: 4 };
  const ANG = ['DEG', 'RAD', 'GRAD'];

  const isF = (v) => v instanceof Frac;
  const num = (v) => (isF(v) ? v.toNumber() : v);
  function fracOf(v) {          // integer numbers can join fraction arithmetic
    if (isF(v)) return v;
    if (Number.isInteger(v) && Math.abs(v) < 1e12) return new Frac(BigInt(v));
    return null;
  }
  function tidy(f) {             // simplify; too-large denominators become decimals
    const r = f.reduced();
    if (r.d >= 1000n) return r.toNumber();
    if (r.d === 1n) return Number(r.n);
    return r;
  }
  function approxFrac(x) {       // decimal → fraction with denominator < 1000
    if (Number.isInteger(x)) return null;
    let best = null;
    for (let d = 2; d < 1000; d++) { const n = Math.round(x * d); if (Math.abs(n / d - x) < 1e-10) { best = new Frac(BigInt(n), BigInt(d)); break; } }
    return best;
  }

  class Aos {
    constructor() { this.mem = [0, 0, 0]; this.angle = 'DEG'; this.notation = 'FLO'; this.fix = null; this.stats = new M.Stats(); this.power = true; this.clearAll(); }
    clearAll() {
      this.x = 0; this.entry = null; this.stack = []; this.err = false; this.t = 0;
      this.pend = null; this.hypOn = false; this.K = null; this.lastOp = false; this.view = null; this.frqData = null;
    }
    /* ----- entry ----- */
    newEntry() { return { buf: '', exp: null, expNeg: false, neg: false, parts: [] }; }
    entryValue(e) {
      if (e.parts.length) {
        const p = e.parts.concat(e.buf === '' ? [] : [e.buf]);
        if (p.length < 2 || p.some((s) => s === '' || s.includes('.'))) M.err();
        const [w, n, d] = p.length === 3 ? p : ['0', p[0], p[1]];
        if (BigInt(d) === 0n) M.err();
        let f = new Frac(BigInt(n), BigInt(d)).add(new Frac(BigInt(w)));
        if (e.neg) f = f.neg();
        return tidy(f);
      }
      let v = Number((e.buf === '' || e.buf === '.' ? '0' : e.buf) + (e.exp !== null ? 'e' + (e.expNeg ? '-' : '') + (e.exp || '0') : ''));
      return e.neg ? -v : v;
    }
    commit() { if (this.entry) { this.x = this.entryValue(this.entry); this.entry = null; } }
    setX(v) {
      if (typeof v === 'number') { if (!isFinite(v) || Math.abs(v) >= 1e100) M.err(); if (Math.abs(v) < 1e-99) v = 0; }
      this.x = v; this.entry = null; this.view = null;
    }
    /* ----- arithmetic ----- */
    apply(a, op, b) {
      if (['+', '-', '*', '/'].includes(op)) {
        const fa = fracOf(a), fb = fracOf(b);
        if (fa && fb && (isF(a) || isF(b))) {
          if (op === '/' && fb.n === 0n) M.err();
          return tidy(op === '+' ? fa.add(fb) : op === '-' ? fa.sub(fb) : op === '*' ? fa.mul(fb) : fa.div(fb));
        }
        a = num(a); b = num(b);
        if (op === '/' && b === 0) M.err();
        return op === '+' ? a + b : op === '-' ? a - b : op === '*' ? a * b : a / b;
      }
      a = num(a); b = num(b);
      if (op === 'pow') return M.pow(a, b);
      if (op === 'root') return M.xroot(a, b);           // a x√y b : b-th root of a
      if (op === 'npr') return M.nPr(a, b);
      if (op === 'ncr') return M.nCr(a, b);
    }
    reduce(p) {
      while (this.stack.length) {
        const top = this.stack[this.stack.length - 1];
        if (top.paren || PREC[top.op] < p) break;
        this.stack.pop();
        this.setX(this.apply(top.val, top.op, this.x));
      }
    }
    /* ----- keys ----- */
    press(k) {
      if (k === 'off') { this.power = false; return; }
      if (!this.power) { if (k === 'onc') { this.power = true; this.clearAll(); } return; }
      if (this.err) { if (k === 'onc') this.clearAll(); return; }
      try { this.key(k); } catch (e) {
        if (e instanceof M.SciError || e instanceof RangeError || /DIVIDE|Error/.test(e.message)) { this.err = true; this.stack = []; this.entry = null; this.pend = null; }
        else throw e;
      }
    }
    key(k) {
      // pending second keystroke: STO/RCL/SUM/EXC n, FIX n
      if (this.pend) {
        const p = this.pend; this.pend = null;
        if (['sto', 'rcl', 'sum', 'exc'].includes(p)) {
          if (!/^[1-3]$/.test(k)) return this.key(k);
          const i = Number(k) - 1; this.commit();
          if (p === 'sto') this.mem[i] = num(this.x);
          if (p === 'rcl') { this.setX(this.mem[i]); this.lastOp = false; }
          if (p === 'sum') { this.mem[i] = Number((this.mem[i] + num(this.x)).toPrecision(13)); if (Math.abs(this.mem[i]) >= 1e100) M.err(); }
          if (p === 'exc') { const v = this.mem[i]; this.mem[i] = num(this.x); this.setX(v); }
          return;
        }
        if (p === 'fix') {
          if (/^[0-9]$/.test(k)) { this.fix = Number(k); return; }
          if (k === '.') { this.fix = null; return; }
          return this.key(k);
        }
      }
      if (/^[0-9]$/.test(k) || k === '.') return this.digit(k);
      const fn = this.funcs();
      if (fn[k]) { this.commit(); this.view = null; this.setX(fn[k](this.x)); this.hypOn = false; this.lastOp = false; return; }
      switch (k) {
        case 'ee': {
          if (!this.entry) { this.entry = this.newEntry(); const f = M.format(num(this.x), { digits: 10 }); this.entry.buf = f.exp === null ? String(Math.abs(num(this.x))) : f.mant.replace('-', ''); this.entry.neg = num(this.x) < 0; if (f.exp !== null) { this.entry.exp = String(Math.abs(f.exp)); this.entry.expNeg = f.exp < 0; } }
          if (this.entry.parts.length) M.err();
          if (this.entry.exp === null) this.entry.exp = '';
          return;
        }
        case 'neg':
          if (this.entry) { if (this.entry.exp !== null) this.entry.expNeg = !this.entry.expNeg; else this.entry.neg = !this.entry.neg; return; }
          this.setX(isF(this.x) ? this.x.neg() : -this.x); return;
        case '+': case '-': case '*': case '/': case 'pow': case 'root': case 'npr': case 'ncr': {
          this.commit();
          if (this.lastOp && this.stack.length && !this.stack[this.stack.length - 1].paren) { this.stack[this.stack.length - 1].op = k; return; }
          this.reduce(PREC[k]);
          this.stack.push({ val: this.x, op: k }); this.lastOp = true; this.view = null;
          return;
        }
        case '(': if (this.stack.filter((s) => s.paren).length >= 15) M.err(); this.stack.push({ paren: true }); this.entry = null; this.lastOp = true; return;
        case ')': {
          this.commit();
          if (!this.stack.some((s) => s.paren)) return;
          this.reduce(0);
          if (this.stack.length && this.stack[this.stack.length - 1].paren) this.stack.pop();
          this.lastOp = false; return;
        }
        case '=': {
          this.commit();
          if (!this.stack.length && this.K) { this.setX(this.apply(this.x, this.K.op, this.K.val)); this.lastOp = false; return; }
          while (this.stack.length) { this.reduce(0); if (this.stack.length && this.stack[this.stack.length - 1].paren) this.stack.pop(); }
          this.lastOp = false; return;
        }
        case 'k': {
          if (this.K) { this.K = null; return; }
          this.commit();
          const top = this.stack[this.stack.length - 1];
          if (!top || top.paren) return;
          this.K = { op: top.op, val: this.x };
          this.stack.pop(); return;
        }
        case 'onc':
          if (this.entry) { this.entry = null; this.x = 0; return; }
          return this.clearAll();
        case 'pi': this.setX(Math.PI); this.lastOp = false; return;
        case 'min': this.commit(); this.mem[0] = num(this.x); return;
        case 'mr': this.setX(this.mem[0]); this.lastOp = false; return;
        case 'mplus': case 'mminus': this.commit(); if (this.stack.length) this.key('='); this.mem[0] = Number((this.mem[0] + (k === 'mplus' ? 1 : -1) * num(this.x)).toPrecision(13)); return;
        case 'ce': if (this.entry) { this.entry = null; this.x = 0; } return;
        case 'hyp': this.hypOn = !this.hypOn; return;
        case 'drg': this.angle = ANG[(ANG.indexOf(this.angle) + 1) % 3]; return;
        case 'drgc': { // convert the display to the next angle unit
          this.commit();
          const next = ANG[(ANG.indexOf(this.angle) + 1) % 3];
          this.setX(M.clean(M.fromRad(M.toRad(num(this.x), this.angle), next))); this.angle = next; return;
        }
        case 'xy': { this.commit(); const v = this.x; this.setX(this.t); this.t = v; return; }
        case 'p2r': { this.commit(); const r = M.P2R(num(this.t), num(this.x), this.angle); this.setX(r.x); this.t = r.y; return; }
        case 'r2p': { this.commit(); const r = M.R2P(num(this.t), num(this.x), this.angle); this.setX(r.r); this.t = r.t; return; }
        case 'sto': case 'rcl': case 'sum': case 'exc': case 'fix': if (k === 'fix') this.commit(); this.pend = k; return;
        case 'sci': case 'eng': case 'flo': this.commit(); this.notation = k.toUpperCase(); return;
        case 'abc': {
          if (!this.entry) { this.entry = this.newEntry(); }
          const e = this.entry;
          if (e.exp !== null || e.buf === '' || e.buf.includes('.') || e.parts.length >= 2) M.err();
          e.parts.push(e.buf); e.buf = ''; return;
        }
        case 'dc': { this.commit(); if (isF(this.x) || this.view === 'frac') this.view = this.view === 'improper' ? null : 'improper'; return; }
        case 'fd': {
          this.commit();
          if (isF(this.x)) { this.view = this.view === 'dec' ? null : 'dec'; return; }
          const f = approxFrac(this.x); if (f) this.setX(tidy(f)); return;
        }
        case 'sigp': case 'sigm': {
          this.commit();
          let x = num(this.x), f = 1;
          if (this.frqData !== null) { f = x; x = this.frqData; this.frqData = null; }
          if (k === 'sigp') this.stats.add(x, f); else this.stats.remove(x, f);
          this.setX(this.stats.n); this.statShown = true; return;
        }
        case 'frq': this.commit(); this.frqData = num(this.x); this.entry = null; return;
        case 'csr': this.stats.clear(); return;
        case 'mean': case 'Sx': case 'sx': case 'n': case 'sumx': case 'sumx2': {
          const v = this.stats.vars(); const map = { mean: v.mx, Sx: v.Sx, sx: v.sx, n: v.n, sumx: v.sumx, sumx2: v.sumx2 };
          if (Number.isNaN(map[k])) M.err();
          this.setX(map[k]); this.lastOp = false; return;
        }
      }
    }
    digit(k) {
      if (!this.entry) { this.entry = this.newEntry(); this.lastOp = false; this.view = null; }
      const e = this.entry;
      if (e.exp !== null) { if (k === '.') return; e.exp = (e.exp + k).slice(-2); return; }
      if (k === '.') { if (e.buf.includes('.') || e.parts.length) return; e.buf = (e.buf || '0') + '.'; return; }
      const used = e.parts.join('').length + e.buf.replace('.', '').length;
      if (used >= 10) return;
      e.buf = e.buf === '0' ? k : e.buf + k;
    }
    funcs() {
      const n = (v) => num(v), A = this.angle, H = this.hypOn;
      const trig = (f) => (v) => (H ? M.hyp(f + 'h', n(v)) : M.trig(f, n(v), A));
      const itrig = (f, hf) => (v) => (H ? M.hyp(hf, n(v)) : M.itrig(f, n(v), A));
      return {
        sq: (v) => (isF(v) ? tidy(v.mul(v)) : n(v) * n(v)),
        sqrt: (v) => { if (n(v) < 0) M.err(); return Math.sqrt(n(v)); },
        inv: (v) => { if (n(v) === 0) M.err(); return isF(v) ? tidy(new Frac(v.d, v.n)) : 1 / n(v); },
        log: (v) => M.log10(n(v)), tenx: (v) => M.pow(10, n(v)), ln: (v) => M.ln(n(v)), ex: (v) => Math.exp(n(v)),
        sin: trig('sin'), cos: trig('cos'), tan: trig('tan'),
        asin: itrig('asin', 'asinh'), acos: itrig('acos', 'acosh'), atan: itrig('atan', 'atanh'),
        fact: (v) => M.fact(n(v)), pct: (v) => (isF(v) ? tidy(v.div(new Frac(100n))) : n(v) / 100),
        dms: (v) => M.toDMSdec(n(v)), dd: (v) => M.fromDMSdec(n(v))
      };
    }
    /* ----- display ----- */
    display() {
      if (!this.power) return { off: true };
      const ann = [];
      if (this.hypOn) ann.push('HYP');
      ann.push(this.angle === 'GRAD' ? 'GRAD' : this.angle);
      if (this.fix !== null) ann.push('FIX');
      if (this.notation !== 'FLO') ann.push(this.notation);
      if (this.mem.some((m) => m !== 0)) ann.push('M');
      if (this.K) ann.push('K');
      if (this.stats.n > 0) ann.push('STAT');
      if (this.stack.some((s) => s.paren)) ann.push('( )');
      if (this.err) return { text: 'Error', exp: null, neg: false, err: true, ann };
      if (this.entry) {
        const e = this.entry;
        const text = e.parts.length ? e.parts.join('⌟') + '⌟' + e.buf : (e.buf || '0');
        return { text, neg: e.neg, exp: e.exp === null ? null : (e.expNeg ? -1 : 1) * Number(e.exp || 0), expNeg: e.expNeg, expRaw: e.exp, ann };
      }
      const x = this.x;
      if (isF(x) && this.view !== 'dec') {
        const f = x;
        const neg = f.n < 0n;
        if (this.view === 'improper') return { text: (neg ? -f.n : f.n) + '⌟' + f.d, neg, exp: null, ann };
        const m = f.mixed();
        return { text: (m.whole > 0n ? m.whole + '⌟' : '') + m.num + '⌟' + m.den, neg, exp: null, ann };
      }
      let f;
      try { f = M.format(num(x), { digits: 10, mode: this.notation, fix: this.fix }); } catch (e) { this.err = true; return { text: 'Error', exp: null, neg: false, err: true, ann }; }
      const neg = f.mant.startsWith('-');
      return { text: f.mant.replace('-', ''), neg, exp: f.exp, ann };
    }
  }
  if (typeof module !== 'undefined' && module.exports) module.exports = { Aos }; else root.Aos = Aos;
})(typeof self !== 'undefined' ? self : this);
