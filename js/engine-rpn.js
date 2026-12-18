/* Original firmware for the RPN simulators (HP 15C and HP 35s classes).
   Four-level stack X Y Z T with automatic lift, LAST x, ENTER, R↓ R↑ x↔y,
   CLx, CHS, EEX; arithmetic, powers, logs, trig with DEG/RAD/GRAD, HYP,
   %, Δ%, x!, polar/rectangular, H.MS conversions, rounding, fractional and
   integer parts; storage registers (0–9 and .0–.9 on the 15C, A–Z on the 35s)
   with STO/RCL arithmetic and the index register I; statistics (Σ+, Σ−, x̄, s,
   L.R., ŷ,r); keystroke programming with labels, GTO, GSB/XEQ, RTN, R/S, PSE,
   eight comparison tests, ISG/DSE, flags 0–9; SOLVE and ∫ on a labelled
   program; FIX/SCI/ENG display. */
(function (root) {
  const M = (typeof module !== 'undefined' && module.exports) ? require('./sci-math.js') : root.SciMath;
  const PREFIX = ['sto', 'rcl', 'stoadd', 'stosub', 'stomul', 'stodiv', 'rcladd', 'rclsub', 'rclmul', 'rcldiv', 'fix', 'sci', 'eng', 'lbl', 'gto', 'gsb', 'isg', 'dse', 'sf', 'cf', 'fq', 'solve', 'integ', 'xchg'];
  const TESTS = { xle: (x, y) => x <= y, xgt: (x, y) => x > y, xlt: (x, y) => x < y, xge: (x, y) => x >= y, xeq: (x, y) => x === y, xne: (x, y) => x !== y, xeq0: (x) => x === 0, xne0: (x) => x !== 0, xgt0: (x) => x > 0, xlt0: (x) => x < 0, xle0: (x) => x <= 0, xge0: (x) => x >= 0 };
  const NAMES = { add: '+', sub: '−', mul: '×', div: '÷', enter: 'ENTER', chs: 'CHS', eex: 'EEX', rdn: 'R↓', rup: 'R↑', swap: 'x↔y', clx: 'CLx', lastx: 'LSTx', sqrt: '√x', sq: 'x²', ex: 'eˣ', ln: 'LN', tenx: '10ˣ', log: 'LOG', pow: 'yˣ', xroot: 'x√y', inv: '1/x', pct: '%', dpct: 'Δ%', fact: 'x!', pi: 'π', sin: 'SIN', cos: 'COS', tan: 'TAN', asin: 'SIN⁻¹', acos: 'COS⁻¹', atan: 'TAN⁻¹', hyp: 'HYP', ahyp: 'HYP⁻¹', abs: 'ABS', ip: 'INT', fp: 'FRAC', rnd: 'RND', topol: '→P', torect: '→R', tohms: '→H.MS', toh: '→H', torad: '→RAD', todeg: '→DEG', sigp: 'Σ+', sigm: 'Σ−', mean: 'x̄', sdev: 's', lr: 'L.R.', yhat: 'ŷ,r', rtn: 'RTN', rs: 'R/S', pse: 'PSE', deg: 'DEG', rad: 'RAD', grd: 'GRD', ran: 'RAN#', comb: 'Cy,x', perm: 'Py,x', clreg: 'CLREG', clsig: 'CLΣ', ...Object.fromEntries(Object.keys(TESTS).map((k) => [k, k.replace('xle', 'x≤y?').replace('xgt0', 'x>0?').replace('xgt', 'x>y?').replace('xlt0', 'x<0?').replace('xlt', 'x<y?').replace('xge0', 'x≥0?').replace('xge', 'x≥y?').replace('xeq0', 'x=0?').replace('xeq', 'x=y?').replace('xne0', 'x≠0?').replace('xne', 'x≠y?').replace('xle0', 'x≤0?')])) };

  class RpnError extends Error {}
  const fail = (m = 'Error 0') => { throw new RpnError(m); };

  class Rpn {
    constructor(model = '15c') {
      this.model = model;
      this.regNames = model === '35s' ? 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('') : ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9', '.0', '.1', '.2', '.3', '.4', '.5', '.6', '.7', '.8', '.9'];
      this.reg = {}; for (const r of this.regNames) this.reg[r] = 0; this.reg.I = 0;
      this.s = [0, 0, 0, 0]; this.lastx = 0; this.lift = true; this.entry = null;
      this.angle = 'DEG'; this.dmode = 'FIX'; this.dn = 4; this.flags = new Array(10).fill(false);
      this.prog = []; this.pc = 0; this.prgm = false; this.pend = null; this.err = null; this.power = true;
      this.stats = new M.Stats(); this.msg = null; this.running = false; this.retStack = [];
    }
    get x() { return this.s[0]; } set x(v) { this.s[0] = v; }
    /* stack */
    push(v) { this.s = [v, this.s[0], this.s[1], this.s[2]]; }
    setX(v, saveLast = true) {
      if (!isFinite(v)) fail();
      if (Math.abs(v) >= 1e100) v = Math.sign(v) * 9.999999999e99;
      if (saveLast) this.lastx = this.s[0];
      this.s[0] = M.clean(v); this.lift = true; this.entry = null;
    }
    newVal(v) { this.endEntry(); if (this.lift) this.push(v); else this.s[0] = v; this.lift = true; }
    endEntry() { if (this.entry) { this.entry = null; } }
    push2(xv, yv) { this.endEntry(); this.s = this.lift ? [M.clean(xv), M.clean(yv), this.s[0], this.s[1]] : [M.clean(xv), M.clean(yv), this.s[1], this.s[2]]; this.lift = true; }
    unary(f) { this.endEntry(); this.setX(f(this.x)); }
    binary(f) { this.endEntry(); const x = this.s[0], y = this.s[1]; const r = f(y, x); this.lastx = x; this.s = [M.clean(r), this.s[2], this.s[3], this.s[3]]; if (!isFinite(r)) fail(); this.lift = true; }
    /* entry */
    digit(k) {
      if (!this.entry) {
        if (this.lift) this.push(0); this.entry = { m: '', e: null, neg: false, eneg: false }; this.lift = true;
      }
      const e = this.entry;
      if (e.e !== null) { if (k === '.') return; e.e = (e.e + k).slice(-2); }
      else { if (k === '.' && e.m.includes('.')) return; if (e.m.replace('.', '').length >= 10) return; e.m += k; }
      this.s[0] = this.entryValue();
    }
    entryValue() { const e = this.entry; const m = e.m === '' || e.m === '.' ? (e.e !== null ? '1' : '0') : e.m; return (e.neg ? -1 : 1) * Number(m + (e.e !== null ? 'e' + (e.eneg ? '-' : '') + (e.e || '0') : '')); }
    /* ---------------- key handling ---------------- */
    press(k) {
      if (k === 'on') { this.power = !this.power; return; }
      if (!this.power) return;
      if (this.err) { this.err = null; if (k === 'back' || k === 'clx') return; }
      this.msg = null;
      if (k === 'prgm') { this.prgm = !this.prgm; this.pend = null; this.endEntry(); return; }
      if (this.prgm) return this.progKey(k);
      try {
        const ins = this.assemble(k);
        if (ins) this.exec(ins, false);
      } catch (e) { if (e instanceof RpnError || e instanceof M.SciError || (e && e.constructor && e.constructor.name === 'FinError')) { this.err = e.message === 'Error' ? 'Error 0' : e.message; this.running = false; } else throw e; }
    }
    /* collects prefix + argument keys into one instruction */
    assemble(k) {
      if (this.pend) {
        const p = this.pend;
        if (k === 'back') { this.pend = null; return null; }
        if (p.op === 'sto' || p.op === 'rcl') {
          if (k === 'add' || k === 'sub' || k === 'mul' || k === 'div') { p.op = p.op + k; return null; }
        }
        if (k === '.' && this.model === '15c' && !p.dot) { p.dot = true; return null; }
        let arg = k;
        if (p.dot) arg = '.' + k;
        if (k === 'ireg' || k === 'i') arg = 'I';
        if (k === 'indirect') arg = '(i)';
        if (['fix', 'sci', 'eng'].includes(p.op) && !/^[0-9]$/.test(arg)) { this.pend = null; return null; }
        if (['sf', 'cf', 'fq'].includes(p.op) && !/^[0-9]$/.test(arg)) { this.pend = null; return null; }
        this.pend = null;
        return { op: p.op, arg };
      }
      if (PREFIX.includes(k)) { this.pend = { op: k }; return null; }
      return { op: k };
    }
    regKey(a) {
      if (a === '(i)') { const n = Math.trunc(Math.abs(this.reg.I)); const name = this.regNames[n]; if (name === undefined) fail('Error 3'); return name; }
      if (a === 'I') return 'I';
      if (this.reg[a] === undefined) fail('Error 3');
      return a;
    }
    exec(ins, inProg) {
      const { op, arg } = ins;
      if (/^[0-9]$/.test(op) || op === '.') return this.digit(op);
      if (this.model === '15c' && /^[A-E]$/.test(op)) return this.exec({ op: 'gsb', arg: op }, inProg);
      if (this.model === '35s' && /^[A-Z]$/.test(op) && !inProg) return;    // letters only as arguments
      const T = this, D = (v) => M.clean(v);
      switch (op) {
        case 'eex': if (!this.entry) { this.digit('1'); this.entry.m = ''; } if (this.entry.e === null) this.entry.e = ''; this.s[0] = this.entryValue(); return;
        case 'chs': if (this.entry) { if (this.entry.e !== null) this.entry.eneg = !this.entry.eneg; else this.entry.neg = !this.entry.neg; this.s[0] = this.entryValue(); return; } this.s[0] = -this.s[0]; return;
        case 'back': if (this.entry) { const e = this.entry; if (e.e !== null) { if (e.e) e.e = e.e.slice(0, -1); else e.e = null; } else e.m = e.m.slice(0, -1); if (!e.m && e.e === null) { this.entry = null; this.s[0] = 0; this.lift = false; return; } this.s[0] = this.entryValue(); return; } this.s[0] = 0; this.lift = false; return;
        case 'enter': this.endEntry(); this.push(this.x); this.lift = false; return;
        case 'clx': this.endEntry(); this.s[0] = 0; this.lift = false; return;
        case 'rdn': this.endEntry(); this.s = [this.s[1], this.s[2], this.s[3], this.s[0]]; this.lift = true; return;
        case 'rup': this.endEntry(); this.s = [this.s[3], this.s[0], this.s[1], this.s[2]]; this.lift = true; return;
        case 'swap': this.endEntry(); this.s = [this.s[1], this.s[0], this.s[2], this.s[3]]; this.lift = true; return;
        case 'lastx': this.newVal(this.lastx); return;
        case 'pi': this.newVal(Math.PI); return;
        case 'ran': this.newVal(Math.random()); return;
        case 'add': return this.binary((y, x) => y + x);
        case 'sub': return this.binary((y, x) => y - x);
        case 'mul': return this.binary((y, x) => y * x);
        case 'div': return this.binary((y, x) => { if (x === 0) fail(); return y / x; });
        case 'pow': return this.binary((y, x) => M.pow(y, x));
        case 'xroot': return this.binary((y, x) => M.xroot(y, x));
        case 'pct': this.endEntry(); this.setX(this.s[1] * this.x / 100); return;            // y stays
        case 'dpct': this.endEntry(); if (this.s[1] === 0) fail(); this.setX((this.x - this.s[1]) / this.s[1] * 100); return;
        case 'comb': return this.binary((y, x) => M.nCr(y, x));
        case 'perm': return this.binary((y, x) => M.nPr(y, x));
        case 'sqrt': return this.unary((x) => { if (x < 0) fail(); return Math.sqrt(x); });
        case 'sq': return this.unary((x) => x * x);
        case 'ex': return this.unary(Math.exp);
        case 'ln': return this.unary(M.ln);
        case 'tenx': return this.unary((x) => M.pow(10, x));
        case 'log': return this.unary(M.log10);
        case 'inv': return this.unary((x) => { if (x === 0) fail(); return 1 / x; });
        case 'fact': return this.unary((x) => (Number.isInteger(x) ? M.fact(x) : gammaFact(x)));
        case 'abs': return this.unary(Math.abs);
        case 'ip': return this.unary(Math.trunc);
        case 'fp': return this.unary((x) => D(x - Math.trunc(x)));
        case 'rnd': return this.unary((x) => { const f = this.formatParts(x); return Number(f.mant) * 10 ** (f.exp || 0); });
        case 'sin': case 'cos': case 'tan': { const h = this.hypOn, hi = this.hypInv; this.hypOn = false; this.hypInv = false; return this.unary((x) => (h ? M.hyp((hi ? 'a' : '') + op + 'h', x) : M.trig(op, x, this.angle))); }
        case 'asin': case 'acos': case 'atan': { const h = this.hypOn; this.hypOn = false; return this.unary((x) => (h ? M.hyp(op + 'h', x) : M.itrig(op, x, this.angle))); }
        case 'hyp': this.hypOn = true; this.hypInv = false; return;
        case 'ahyp': this.hypOn = true; this.hypInv = true; return;
        case 'deg': case 'rad': case 'grd': this.angle = op === 'grd' ? 'GRAD' : op.toUpperCase(); return;
        case 'todeg': return this.unary((x) => x * 180 / Math.PI);
        case 'torad': return this.unary((x) => x * Math.PI / 180);
        case 'tohms': return this.unary(M.toDMSdec);
        case 'toh': return this.unary(M.fromDMSdec);
        case 'topol': { this.endEntry(); const r = M.R2P(this.x, this.s[1], this.angle); this.lastx = this.x; this.s[0] = r.r; this.s[1] = r.t; this.lift = true; return; }
        case 'torect': { this.endEntry(); const r = M.P2R(this.x, this.s[1], this.angle); this.lastx = this.x; this.s[0] = r.x; this.s[1] = r.y; this.lift = true; return; }
        case 'sigp': case 'sigm': {
          this.endEntry();
          if (op === 'sigp') this.stats.add(this.x, 1, this.s[1]); else this.stats.remove(this.x, 1, this.s[1]);
          this.lastx = this.x; this.s[0] = this.stats.n; this.lift = false; return;
        }
        case 'clsig': this.stats.clear(); return;
        case 'mean': { const v = this.stats.vars(); if (!v.n) fail('Error 2'); return this.push2(v.mx, v.my); }
        case 'sdev': { const v = this.stats.vars(); if (v.n < 2) fail('Error 2'); return this.push2(v.Sx, v.Sy); }
        case 'lr': { const v = this.stats.vars(); if (v.n < 2) fail('Error 2'); return this.push2(v.a, v.b); }
        case 'yhat': { const v = this.stats.vars(); if (v.n < 2) fail('Error 2'); this.endEntry(); const y = v.a + v.b * this.x; this.lastx = this.x; this.s = [D(y), D(v.r), this.s[1], this.s[2]]; this.lift = true; return; }
        case 'clreg': for (const r in this.reg) this.reg[r] = 0; this.stats.clear(); return;
        case 'sto': this.endEntry(); this.reg[this.regKey(arg)] = this.x; this.lift = true; return;
        case 'rcl': this.newVal(this.reg[this.regKey(arg)]); return;
        case 'xchg': { this.endEntry(); const r = this.regKey(arg); [this.reg[r], this.s[0]] = [this.s[0], this.reg[r]]; return; }
        case 'stoadd': case 'stosub': case 'stomul': case 'stodiv': {
          this.endEntry(); const r = this.regKey(arg), a = this.reg[r], x = this.x;
          if (op === 'stodiv' && x === 0) fail();
          this.reg[r] = D(op === 'stoadd' ? a + x : op === 'stosub' ? a - x : op === 'stomul' ? a * x : a / x); this.lift = true; return;
        }
        case 'rcladd': case 'rclsub': case 'rclmul': case 'rcldiv': {
          this.endEntry(); const v = this.reg[this.regKey(arg)];
          if (op === 'rcldiv' && v === 0) fail();
          this.lastx = this.x; this.s[0] = D(op === 'rcladd' ? this.x + v : op === 'rclsub' ? this.x - v : op === 'rclmul' ? this.x * v : this.x / v); this.lift = true; return;
        }
        case 'fix': case 'sci': case 'eng': this.endEntry(); this.dmode = op.toUpperCase(); this.dn = Number(arg); return;
        case 'sf': this.flags[Number(arg)] = true; return;
        case 'cf': this.flags[Number(arg)] = false; return;
        case 'fq': if (inProg && !this.flags[Number(arg)]) this.pc++; return;
        case 'lbl': return;
        case 'gto': { const at = this.findLabel(arg); if (inProg) this.pc = at; else this.pc = at; return; }
        case 'gsb': {
          const at = this.findLabel(arg);
          if (inProg) { if (this.retStack.length >= 7) fail('Error 5'); this.retStack.push(this.pc); this.pc = at; return; }
          this.endEntry(); this.lift = true; this.pc = at; this.retStack = []; this.run(); return;
        }
        case 'rtn': if (inProg) { if (this.retStack.length) this.pc = this.retStack.pop(); else { this.pc = 0; this.running = false; } } else this.pc = 0; return;
        case 'rs': if (inProg) { this.running = false; return; } this.endEntry(); this.lift = true; this.run(); return;
        case 'pse': if (inProg) this.pauseShown = this.x; return;
        case 'isg': case 'dse': {
          const r = this.regKey(arg), v = this.reg[r];
          let n = Math.trunc(v); const frac = Math.abs(v - n), goal = Math.trunc(frac * 1000 + 1e-9), step = Math.round(frac * 1e5) % 100 || 1;
          n = op === 'isg' ? n + step : n - step;
          this.reg[r] = (n < 0 ? -1 : 1) * (Math.abs(n) + frac);
          const skip = op === 'isg' ? n > goal : n <= goal;
          if (inProg && skip) this.pc++;
          return;
        }
        case 'solve': return this.solveLabel(arg);
        case 'integ': return this.integLabel(arg);
        case 'clprgm': this.prog = []; this.pc = 0; return;
        case 'sst': if (this.prog.length) { this.step(); } return;
        case 'bst': this.pc = Math.max(0, this.pc - 1); return;
        case 'gtotop': this.pc = 0; return;
      }
      if (TESTS[op]) { this.endEntry(); const ok = TESTS[op](this.x, this.s[1]); if (inProg && !ok) this.pc++; return; }
      if (op === 'f' || op === 'g' || op === 'shift') return;
    }
    findLabel(l) {
      const i = this.prog.findIndex((p) => p.op === 'lbl' && p.arg === l);
      if (i < 0) fail('Error 4');
      return i + 1;
    }
    step() {
      if (this.pc >= this.prog.length) { this.pc = 0; this.running = false; return; }
      const ins = this.prog[this.pc++];
      this.exec(ins, true);
    }
    run(limit = 200000) {
      this.running = true; let n = 0;
      while (this.running && n++ < limit) {
        if (this.pc >= this.prog.length) { if (this.retStack.length) { this.pc = this.retStack.pop(); continue; } this.running = false; this.pc = 0; break; }
        this.step();
      }
      if (n >= limit) { this.running = false; this.msg = 'running…stopped'; }
      this.endEntry();
    }
    /* evaluate f(x) by running a labelled routine with x filling the stack */
    callLabel(label, x) {
      const save = { pc: this.pc, ret: this.retStack };
      this.s = [x, x, x, x]; this.lift = true; this.entry = null;
      this.pc = this.findLabel(label); this.retStack = []; this.run();
      this.pc = save.pc; this.retStack = save.ret;
      return this.x;
    }
    solveLabel(l) {
      this.endEntry();
      let a = this.s[1], b = this.x;
      if (a === b) b = a + 1e-3 * (Math.abs(a) || 1);
      const f = (x) => this.callLabel(l, x);
      let fa = f(a), fb = f(b), root = null;
      for (let i = 0; i < 200; i++) {
        if (fb === 0) { root = b; break; }
        if (fa !== fb) {
          let c = b - fb * (b - a) / (fb - fa);
          if (!isFinite(c)) break;
          a = b; fa = fb; b = c; fb = f(b);
          if (Math.abs(b - a) < 1e-12 * Math.max(1, Math.abs(b))) { root = b; break; }
        } else { b += 1e-3 * (Math.abs(b) || 1); fb = f(b); }
      }
      if (root === null) fail('Error 8');
      this.s = [M.clean(root), M.clean(a), M.clean(f(root)), this.s[3]]; this.lift = true;
    }
    integLabel(l) {
      this.endEntry();
      const lo = this.s[1], hi = this.x;
      const f = (x) => this.callLabel(l, x);
      const n = 64, h = (hi - lo) / n; let sum = f(lo) + f(hi);
      for (let i = 1; i < n; i++) sum += f(lo + i * h) * (i % 2 ? 4 : 2);
      let r1 = sum * h / 3;
      const n2 = 128, h2 = (hi - lo) / n2; let s2 = f(lo) + f(hi);
      for (let i = 1; i < n2; i++) s2 += f(lo + i * h2) * (i % 2 ? 4 : 2);
      const r2 = s2 * h2 / 3;
      this.s = [M.clean(r2), M.clean(Math.abs(r2 - r1)), hi, lo]; this.lastx = 0; this.lift = true;
    }
    /* program mode: keys are stored as instructions */
    progKey(k) {
      if (k === 'sst') { if (this.prog.length) this.pc = Math.min(this.prog.length, this.pc + 1); return; }
      if (k === 'bst') { this.pc = Math.max(0, this.pc - 1); return; }
      if (k === 'back' && !this.pend) { if (this.pc > 0) { this.prog.splice(this.pc - 1, 1); this.pc--; } return; }
      if (k === 'gtotop') { this.pc = 0; return; }
      if (k === 'clprgm') { this.prog = []; this.pc = 0; return; }
      const ins = this.assemble(k);
      if (!ins) return;
      this.prog.splice(this.pc, 0, ins); this.pc++;
    }
    insText(ins) {
      const n = NAMES[ins.op] || ins.op.toUpperCase();
      if (!ins.arg) return n;
      const pre = { sto: 'STO', rcl: 'RCL', stoadd: 'STO+', stosub: 'STO−', stomul: 'STO×', stodiv: 'STO÷', rcladd: 'RCL+', rclsub: 'RCL−', rclmul: 'RCL×', rcldiv: 'RCL÷', fix: 'FIX', sci: 'SCI', eng: 'ENG', lbl: 'LBL', gto: 'GTO', gsb: this.model === '35s' ? 'XEQ' : 'GSB', isg: 'ISG', dse: 'DSE', sf: 'SF', cf: 'CF', fq: 'F?', solve: 'SOLVE', integ: '∫', xchg: 'x↔' }[ins.op] || n;
      return pre + ' ' + ins.arg;
    }
    /* ---------------- display ---------------- */
    formatParts(x) {
      const o = { digits: 10, mode: this.dmode === 'FIX' ? 'FLO' : this.dmode, fix: this.dn };
      try { return M.format(x, o); } catch (e) { return { mant: '9.999999999', exp: 99 }; }
    }
    fmt(x) {
      const f = this.formatParts(x);
      if (this.dmode === 'FIX' && f.exp === null) return { text: f.mant.replace('-', ''), neg: f.mant.startsWith('-'), exp: null };
      return { text: f.mant.replace('-', ''), neg: f.mant.startsWith('-'), exp: f.exp };
    }
    fmtEntry() { const e = this.entry; return { text: (e.m || (e.e !== null ? '1' : '0')), neg: e.neg, exp: e.e === null ? null : '', expRaw: e.e, expNeg: e.eneg }; }
    lineText(x) { const f = this.fmt(x); return (f.neg ? '-' : '') + f.text + (f.exp !== null && f.exp !== undefined ? 'E' + f.exp : ''); }
    display() {
      if (!this.power) return { off: true };
      const ann = [];
      if (this.angle !== 'DEG') ann.push(this.angle);
      if (this.prgm) ann.push('PRGM');
      if (this.pend) ann.push(this.pend.op.toUpperCase());
      if (this.stats.n) ann.push('Σ');
      this.flags.forEach((f, i) => { if (f && i < 3) ann.push(String(i)); });
      if (this.err) return { text: this.err, neg: false, exp: null, ann, l1: '', l2: this.err };
      if (this.prgm) {
        const line = String(this.pc).padStart(3, '0');
        const ins = this.pc > 0 ? this.prog[this.pc - 1] : null;
        const t = this.model === '35s' ? line + ' ' + (ins ? this.insText(ins) : '') : line + '-' + (ins ? this.insText(ins) : '');
        return { text: t, textMode: true, prgLine: this.pc, prgIns: ins, neg: false, exp: null, ann, l1: 'PRGM', l2: t };
      }
      if (this.msg) return { text: this.msg, textMode: true, exp: null, ann, l1: '', l2: this.msg };
      const xs = this.entry ? this.fmtEntry() : this.fmt(this.x);
      return { ...xs, ann, l1: this.lineText(this.s[1]), l2: this.entry ? (this.entry.neg ? '-' : '') + (this.entry.m || '0') + (this.entry.e !== null ? 'E' + (this.entry.eneg ? '-' : '') + this.entry.e : '') + '_' : this.lineText(this.x) };
    }
  }
  function gammaFact(x) {   // x! = Γ(x+1), Lanczos
    const g = 7, c = [0.99999999999980993, 676.5203681218851, -1259.1392167224028, 771.32342877765313, -176.61502916214059, 12.507343278686905, -0.13857109526572012, 9.9843695780195716e-6, 1.5056327351493116e-7];
    const gamma = (z) => { if (z < 0.5) return Math.PI / (Math.sin(Math.PI * z) * gamma(1 - z)); z -= 1; let a = c[0]; const t = z + g + 0.5; for (let i = 1; i < 9; i++) a += c[i] / (z + i); return Math.sqrt(2 * Math.PI) * t ** (z + 0.5) * Math.exp(-t) * a; };
    return gamma(x + 1);
  }
  if (typeof module !== 'undefined' && module.exports) module.exports = { Rpn }; else root.Rpn = Rpn;
})(typeof self !== 'undefined' ? self : this);
