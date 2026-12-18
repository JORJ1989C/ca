/* Original firmware for the basic / desktop simulators.
   Immediate-execution logic like real four-function calculators:
   chained operators, repeat "=", percent, memory, constants, overflow lock.
   style: 'ti'   – repeat "=" repeats last operation; ON/C clears entry then all
          'casio'– pressing an operator twice sets a constant (K)
          'desk' – adds GT, MU, tax, cost/sell/margin, decimal and rounding switches */
(function (root) {
  class BasicCalc {
    constructor(opts = {}) {
      this.N = opts.digits || 8;
      this.style = opts.style || 'ti';
      this.dec = 'F';        // desk decimal switch: 'F', 0, 2, 3, 4, 'ADD2'
      this.round = '54';     // desk rounding: 'up' | '54' | 'cut'
      this.taxRate = opts.taxRate ?? 0;
      this.mem = 0;
      this.gt = 0;
      this.power = true;
      this.allClear();
    }
    allClear() {
      this.x = 0; this.entry = null; this.acc = 0; this.op = null;
      this.operandSet = false; this.lastOp = null; this.lastOperand = null;
      this.K = null; this.err = false; this.last = null; this.flag = '';
      this.setMode = false; this.taxStep = null;
      this.csm = this.csm || { cost: null, sell: null, mar: null };
    }
    /* ---------- numbers ---------- */
    roundTo(v, k) {
      const f = 10 ** k;
      if (this.style === 'desk' && this.round === 'up') return Math.sign(v) * Math.ceil(Math.abs(v) * f - 1e-9) / f;
      if (this.style === 'desk' && this.round === 'cut') return Math.sign(v) * Math.floor(Math.abs(v) * f + 1e-9) / f;
      return Math.sign(v) * Math.round(Math.abs(v) * f + 1e-9) / f;
    }
    fixedDecimals() {
      if (this.style !== 'desk') return null;
      if (this.dec === 'F') return null;
      if (this.dec === 'ADD2') return 2;
      return this.dec;
    }
    /* returns {text, over} ; text has no sign */
    format(v) {
      const N = this.N;
      let a = Math.abs(v);
      let over = false;
      if (!isFinite(a)) return { text: '0', over: true };
      a = Number(a.toPrecision(15));
      let intDigits = a < 1 ? 1 : Math.floor(Math.log10(a)) + 1;
      if (a >= 1 && Number(a.toPrecision(15)) >= 10 ** intDigits) intDigits++;
      if (intDigits > N) { over = true; a = a / 10 ** N; intDigits = a < 1 ? 1 : Math.floor(Math.log10(a)) + 1; }
      const fixed = over ? null : this.fixedDecimals();
      let k = Math.max(0, N - intDigits);
      if (fixed !== null) k = Math.min(k, fixed);
      let r = this.roundTo(a, k);
      if (r >= 10 ** N && !over) { over = true; r = r / 10 ** N; }
      let s = r.toFixed(k);
      if (fixed === null && s.includes('.')) s = s.replace(/0+$/, '').replace(/\.$/, '');
      return { text: s, over };
    }
    setResult(v) {
      if (!isFinite(v)) { this.error(0); return; }
      const f = this.format(v);
      const sign = v < 0 ? -1 : 1;
      this.x = sign * Number(f.text);
      this.entry = null;
      if (f.over) this.error(v);
    }
    error(v) { this.err = true; this.op = null; }
    cur() {
      if (this.entry === null) return this.x;
      let v = Number(this.entry);
      if (this.style === 'desk' && this.dec === 'ADD2' && !this.entry.includes('.')) v = v / 100;
      return this.entrySign * v;
    }
    commitEntry() { if (this.entry !== null) { this.x = this.cur(); this.entry = null; } }
    compute(a, op, b) {
      switch (op) {
        case '+': return a + b;
        case '-': return a - b;
        case '*': return a * b;
        case '/': if (b === 0) return NaN; return a / b;
        case 'mu': if (b === 100) return NaN; return a / (1 - b / 100);
      }
      return b;
    }
    /* ---------- keys ---------- */
    press(k) {
      if (!this.power) { if (['onc', 'ac', 'onac'].includes(k)) { this.power = true; this.allClear(); } return; }
      if (this.err && !['onc', 'ac', 'onac', 'c', 'ce', 'cec', 'off'].includes(k)) return;
      const prev = this.last; this.last = k;
      if (/^[0-9]$/.test(k) || k === '00' || k === '.') return this.digit(k);
      switch (k) {
        case '+': case '-': case '*': case '/': case 'mu': return this.operator(k);
        case '=': return this.equals();
        case '%': return this.percent();
        case 'sqrt': {
          const v = this.cur();
          if (v < 0) { this.error(); return; }
          this.setResult(Math.sqrt(v)); this.operandSet = true; return;
        }
        case 'neg': {
          if (this.entry !== null) { this.entrySign *= -1; return; }
          this.x = -this.x; this.operandSet = this.op ? true : this.operandSet; return;
        }
        case 'back':
          if (this.entry !== null && this.entry.length) {
            this.entry = this.entry.slice(0, -1);
            if (this.entry === '' ) this.entry = '0';
          }
          return;
        case 'onc': case 'cec':
          if (this.err) return this.allClear();
          if (this.entry !== null || (this.operandSet && this.op)) { this.entry = null; this.x = 0; this.operandSet = false; this.setMode = false; return; }
          return this.allClear();
        case 'ac': case 'onac': return this.allClear();
        case 'c': case 'ce':
          if (this.err) { this.err = false; this.x = 0; this.entry = null; return; }
          this.entry = null; this.x = 0; this.operandSet = false; return;
        case 'off': this.power = false; this.mem = this.mem; return;
        case 'mplus': case 'mminus': {
          if (this.op && this.operandSet) this.equals(); else this.commitEntry();
          if (this.err) return;
          this.mem += (k === 'mplus' ? 1 : -1) * this.x;
          this.mem = Number(this.mem.toPrecision(15));
          this.op = null; this.operandSet = true; this.flag = 'mem';
          return;
        }
        case 'mrc':
          if (prev === 'mrc') { this.mem = 0; return; }
          this.entry = null; this.x = this.mem; this.operandSet = true; return;
        case 'mr': this.entry = null; this.x = this.mem; this.operandSet = true; return;
        case 'mc': this.mem = 0; return;
        case 'gt':
          if (prev === 'gt') { this.gt = 0; this.x = 0; return; }
          this.entry = null; this.x = this.gt; this.operandSet = true; this.flag = 'gt'; return;
        case 'rate':
          if (this.setMode) { this.commitEntry(); this.taxRate = this.x; this.setMode = false; this.flag = 'rate'; return; }
          this.entry = null; this.x = this.taxRate; this.flag = 'rate'; return;
        case 'set': this.setMode = true; this.entry = null; this.x = 0; this.flag = 'set'; return;
        case 'taxp': case 'taxm': return this.tax(k, prev);
        case 'cost': case 'sell': case 'mar': return this.csmKey(k);
      }
    }
    digit(k) {
      if (this.entry === null) {
        this.entry = ''; this.entrySign = 1; this.operandSet = true;
        if (!this.op && !this.K) { this.lastOp = this.style === 'casio' ? this.lastOp : this.lastOp; }
      }
      let e = this.entry;
      const digitsUsed = e.replace(/[^0-9]/g, '').replace(/^0+(?=\d)/, '').length;
      if (k === '.') { if (e.includes('.')) return; e = (e === '' ? '0' : e) + '.'; }
      else {
        const add = k.length;
        if (digitsUsed + add > this.N) return;
        if (e === '0') e = '';
        e += k;
        if (e === '00' || /^0+$/.test(e)) e = '0';
      }
      this.entry = e;
    }
    operator(op) {
      const typed = this.operandSet;
      this.commitEntry();
      if (this.style === 'casio' && this.op === op && !typed && this.last === op) {
        this.K = { op, val: op === '*' ? this.acc : null, armed: true };
        return;
      }
      if (this.op && typed) {
        this.setResult(this.compute(this.acc, this.op, this.x));
        if (this.err) return;
      }
      if (!this.op || typed) this.acc = this.x;
      if (this.K && this.K.op !== op) this.K = null;
      this.op = op; this.operandSet = false; this.lastOp = null;
    }
    equals() {
      const typed = this.operandSet;
      this.commitEntry();
      let r;
      if (this.op) {
        const b = typed ? this.x : this.acc;
        if (this.K && this.K.armed) {
          if (this.K.op !== '*') this.K.val = b;
          this.K.armed = false;
        }
        r = this.compute(this.acc, this.op, b);
        this.lastOp = this.op; this.lastOperand = b;
        this.op = null;
      } else if (this.K && !this.K.armed) {
        r = this.K.op === '*' ? this.K.val * this.x : this.compute(this.x, this.K.op, this.K.val);
      } else if (this.style === 'ti' && this.lastOp) {
        r = this.compute(this.x, this.lastOp, this.lastOperand);
      } else { this.operandSet = true; return; }
      this.setResult(r);
      if (this.err) return;
      this.acc = this.x;
      if (this.style === 'desk') { this.gt = Number((this.gt + this.x).toPrecision(15)); }
      this.operandSet = true; this.flag = '';
    }
    percent() {
      const typed = this.operandSet;
      this.commitEntry();
      const b = this.x;
      let r;
      if (!this.op) r = b / 100;
      else {
        const a = this.acc;
        const bb = typed ? b : a;
        switch (this.op) {
          case '+': r = a + a * bb / 100; break;
          case '-': r = a - a * bb / 100; break;
          case '*': r = a * bb / 100; break;
          case '/': r = bb === 0 ? NaN : a / bb * 100; break;
          case 'mu': r = this.compute(a, 'mu', bb); break;
        }
        this.op = null;
      }
      this.setResult(r);
      if (this.err) return;
      this.acc = this.x; this.operandSet = true;
      if (this.style === 'desk') this.gt = Number((this.gt + this.x).toPrecision(15));
    }
    tax(k, prev) {
      this.commitEntry();
      const r = this.taxRate / 100;
      if (prev === k && this.taxStep) {           // second press: show the tax amount
        this.setResult(this.taxStep.tax); this.flag = 'tax'; this.taxStep = null; this.operandSet = true; return;
      }
      const base = this.x;
      if (k === 'taxp') { const total = base * (1 + r); this.taxStep = { tax: total - base }; this.setResult(total); this.flag = 'taxp'; }
      else { const net = base / (1 + r); this.taxStep = { tax: base - net }; this.setResult(net); this.flag = 'taxm'; }
      this.operandSet = true; this.op = null;
    }
    csmKey(k) {
      const typed = this.operandSet && (this.entry !== null || this.last !== k);
      const hadEntry = this.entry !== null;
      this.commitEntry();
      const c = this.csm;
      if (hadEntry) { c[k] = this.x; this.flag = k; this.operandSet = false; this.op = null; return; }
      // compute the requested value from the other two
      let v = null;
      if (k === 'sell' && c.cost !== null && c.mar !== null) v = c.mar === 100 ? NaN : c.cost / (1 - c.mar / 100);
      if (k === 'cost' && c.sell !== null && c.mar !== null) v = c.sell * (1 - c.mar / 100);
      if (k === 'mar' && c.cost !== null && c.sell !== null) v = c.sell === 0 ? NaN : (c.sell - c.cost) / c.sell * 100;
      if (v === null) { this.x = c[k] ?? 0; this.flag = k; return; }
      this.setResult(v); if (this.err) return;
      c[k] = this.x; this.flag = k; this.operandSet = true;
      if (k !== 'mar') { /* a fresh job starts after a full set */ }
    }
    /* ---------- display ---------- */
    display() {
      if (!this.power) return { off: true };
      let text, neg;
      if (this.entry !== null) {
        text = this.entry === '' ? '0' : this.entry;
        if (this.style === 'desk' && this.dec === 'ADD2' && !text.includes('.')) {
          const v = Number(text) / 100; text = v.toFixed(2);
        }
        neg = this.entrySign < 0;
      } else {
        const f = this.format(this.x);
        text = f.text; neg = this.x < 0 && Number(text) !== 0;
      }
      const ann = [];
      if (this.mem !== 0) ann.push('M');
      if (this.err) ann.push('E');
      if (this.K) ann.push('K');
      if (this.style === 'desk') {
        if (this.gt !== 0) ann.push('GT');
        if (this.setMode) ann.push('SET');
        const map = { rate: 'RATE', taxp: 'TAX+', taxm: 'TAX-', tax: 'TAX', cost: 'COST', sell: 'SELL', mar: 'MAR' };
        if (map[this.flag]) ann.push(map[this.flag]);
        if (this.flag === 'mar' || (this.op === 'mu')) ann.push('%');
      }
      if (this.op && this.style !== 'ti') ann.push({ '+': '+', '-': '−', '*': '×', '/': '÷', mu: 'MU' }[this.op]);
      return { text, neg, err: this.err, ann };
    }
  }
  if (typeof module !== 'undefined' && module.exports) module.exports = { BasicCalc };
  else root.BasicCalc = BasicCalc;
})(typeof self !== 'undefined' ? self : this);
