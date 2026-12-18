/* Original firmware for the graphing simulators (TI-84 Plus family class).
   Draws its own pixel screen (320×240 color or 96×64 monochrome).
   Home screen with history, Ans, variables A–Z and θ, STO→, lists {…} and
   L1–L6, matrices [A]–[E], complex numbers; Y= (Y1–Y0), WINDOW, ZOOM
   (standard, trig, decimal, square, in, out, fit, stat), GRAPH with axes,
   grid and TRACE, TBLSET/TABLE, CALC (value, zero, minimum, maximum,
   intersect, dy/dx, ∫f(x)dx), STAT EDIT and CALC (1-Var, 2-Var, LinReg,
   QuadReg, CubicReg, LnReg, ExpReg, PwrReg) with scatter / line / histogram /
   box plots, DISTR (normal, t, χ², binomial, Poisson, geometric), MATH, NUM,
   CMPLX and PRB menus, list operations, MODE. */
(function (root) {
  const isNode = typeof module !== 'undefined' && module.exports;
  const { Pro } = isNode ? require('./engine-pro.js') : root;
  const { Eos } = isNode ? require('./engine-eos.js') : root;
  const M = isNode ? require('./sci-math.js') : root.SciMath;
  const LCD = isNode ? require('./lcd.js') : root.LCD;
  const F = isNode ? require('./fin.js') : root.Fin;
  const fail = Eos.fail;
  const num = (v) => (v && v.toNumber ? v.toNumber() : v);

  class Lst { constructor(a) { this.a = a; } }
  const COLORS = [[0, 0, 255], [255, 0, 0], [0, 0, 0], [255, 0, 255], [0, 160, 0], [255, 140, 0], [120, 60, 0], [0, 0, 128], [0, 150, 220], [200, 180, 0]];

  /* ---------- statistics distributions ---------- */
  const erf = (x) => { const t = 1 / (1 + 0.5 * Math.abs(x)); const y = 1 - t * Math.exp(-x * x - 1.26551223 + t * (1.00002368 + t * (0.37409196 + t * (0.09678418 + t * (-0.18628806 + t * (0.27886807 + t * (-1.13520398 + t * (1.48851587 + t * (-0.82215223 + t * 0.17087277))))))))); return x >= 0 ? y : -y; };
  const ncdf = (z) => 0.5 * (1 + Math.sign(z) * gammainc(0.5, z * z / 2));
  const lgamma = (z) => { const c = [76.18009172947146, -86.50532032941677, 24.01409824083091, -1.231739572450155, 0.1208650973866179e-2, -0.5395239384953e-5]; let x = z, y = z, tmp = x + 5.5; tmp -= (x + 0.5) * Math.log(tmp); let ser = 1.000000000190015; for (const k of c) ser += k / ++y; return -tmp + Math.log(2.5066282746310005 * ser / x); };
  function betai(a, b, x) {   // regularized incomplete beta
    if (x <= 0) return 0; if (x >= 1) return 1;
    const bt = Math.exp(lgamma(a + b) - lgamma(a) - lgamma(b) + a * Math.log(x) + b * Math.log(1 - x));
    const cf = (a, b, x) => { let qab = a + b, qap = a + 1, qam = a - 1, c = 1, d = 1 - qab * x / qap; d = 1 / d; let h = d; for (let m = 1; m <= 200; m++) { const m2 = 2 * m; let aa = m * (b - m) * x / ((qam + m2) * (a + m2)); d = 1 + aa * d; c = 1 + aa / c; d = 1 / d; h *= d * c; aa = -(a + m) * (qab + m) * x / ((a + m2) * (qap + m2)); d = 1 + aa * d; c = 1 + aa / c; d = 1 / d; const del = d * c; h *= del; if (Math.abs(del - 1) < 3e-14) break; } return h; };
    return x < (a + 1) / (a + b + 2) ? bt * cf(a, b, x) / a : 1 - bt * cf(b, a, 1 - x) / b;
  }
  function gammainc(a, x) {   // regularized lower incomplete gamma
    if (x <= 0) return 0;
    if (x < a + 1) { let sum = 1 / a, del = sum, ap = a; for (let n = 0; n < 500; n++) { ap++; del *= x / ap; sum += del; if (Math.abs(del) < Math.abs(sum) * 1e-15) break; } return sum * Math.exp(-x + a * Math.log(x) - lgamma(a)); }
    let b = x + 1 - a, c = 1e300, d = 1 / b, h = d; for (let i = 1; i < 500; i++) { const an = -i * (i - a); b += 2; d = an * d + b; d = 1 / d; c = b + an / c; const del = d * c; h *= del; if (Math.abs(del - 1) < 1e-15) break; }
    return 1 - Math.exp(-x + a * Math.log(x) - lgamma(a)) * h;
  }
  const tcdf1 = (t, df) => { const x = df / (df + t * t), p = 0.5 * betai(df / 2, 0.5, x); return t >= 0 ? 1 - p : p; };
  const inv = (cdf, p, lo = -50, hi = 50) => { if (p <= 0 || p >= 1) fail('DOMAIN'); for (let k = 0; k < 200; k++) { const m = (lo + hi) / 2; if (cdf(m) < p) lo = m; else hi = m; } return (lo + hi) / 2; };
  const choose = (n, k) => Math.exp(lgamma(n + 1) - lgamma(k + 1) - lgamma(n - k + 1));
  const DIST = {
    normalpdf: (x, mu = 0, s = 1) => Math.exp(-((x - mu) ** 2) / (2 * s * s)) / (s * Math.sqrt(2 * Math.PI)),
    normalcdf: (lo, hi, mu = 0, s = 1) => ncdf((hi - mu) / s) - ncdf((lo - mu) / s),
    invNorm: (p, mu = 0, s = 1) => mu + s * inv(ncdf, p),
    tpdf: (x, df) => Math.exp(lgamma((df + 1) / 2) - lgamma(df / 2)) / Math.sqrt(df * Math.PI) * (1 + x * x / df) ** (-(df + 1) / 2),
    tcdf: (lo, hi, df) => tcdf1(hi, df) - tcdf1(lo, df),
    invT: (p, df) => inv((t) => tcdf1(t, df), p, -1e3, 1e3),
    'χ²pdf': (x, df) => (x < 0 ? 0 : Math.exp((df / 2 - 1) * Math.log(x) - x / 2 - (df / 2) * Math.log(2) - lgamma(df / 2))),
    'χ²cdf': (lo, hi, df) => gammainc(df / 2, Math.max(0, hi) / 2) - gammainc(df / 2, Math.max(0, lo) / 2),
    binompdf: (n, p, x) => (x === undefined ? new Lst(Array.from({ length: n + 1 }, (_, k) => choose(n, k) * p ** k * (1 - p) ** (n - k))) : (x < 0 || x > n || !Number.isInteger(x) ? 0 : choose(n, x) * p ** x * (1 - p) ** (n - x))),
    binomcdf: (n, p, x) => { let s = 0; for (let k = 0; k <= Math.floor(x); k++) s += choose(n, k) * p ** k * (1 - p) ** (n - k); return Math.min(1, s); },
    poissonpdf: (mu, x) => (x < 0 || !Number.isInteger(x) ? 0 : Math.exp(-mu + x * Math.log(mu) - lgamma(x + 1))),
    poissoncdf: (mu, x) => { let s = 0; for (let k = 0; k <= Math.floor(x); k++) s += Math.exp(-mu + k * Math.log(mu) - lgamma(k + 1)); return Math.min(1, s); },
    geometpdf: (p, x) => p * (1 - p) ** (x - 1),
    geometcdf: (p, x) => 1 - (1 - p) ** Math.floor(x)
  };
  const ELEMENTWISE = ['sin', 'cos', 'tan', 'asin', 'acos', 'atan', 'sinh', 'cosh', 'tanh', 'log', 'tenx', 'ln', 'ex', 'sqrt', 'abs', 'round', 'ipart', 'fpart', 'int', 'cbrt'];

  /* ---------- evaluator with lists, store, many variables ---------- */
  class Calc84 extends Pro {
    static VARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZθ'.split('');
    constructor() { super(); this.L = { 1: [], 2: [], 3: [], 4: [], 5: [], 6: [] }; for (const n of 'DE') this.mats[n] = new Pro.Mat(2, 2); this.fsepText = '/'; }
    arithExt(a, op, b) {
      if (a instanceof Lst || b instanceof Lst) {
        const n = a instanceof Lst ? a.a.length : b.a.length;
        if (a instanceof Lst && b instanceof Lst && a.a.length !== b.a.length) fail('DIM MISMATCH');
        const ga = (i) => (a instanceof Lst ? a.a[i] : a), gb = (i) => (b instanceof Lst ? b.a[i] : b);
        const out = []; for (let i = 0; i < n; i++) { const x = ga(i), y = gb(i); out.push(typeof x === 'object' || typeof y === 'object' ? super.arithExt(x, op, y) : num(this.evaluate([{ t: 'cst', val: num(x) }, { t: 'op', v: op }, { t: 'cst', val: num(y) }]))); }
        return new Lst(out);
      }
      return super.arithExt(a, op, b);
    }
    primaryExt(t, ctx) {
      if (t.t === '{') {
        const items = [];
        if (ctx.peek() && ctx.peek().t === '}') { ctx.next(); return new Lst([]); }
        for (;;) { items.push(num(ctx.sum())); const k = ctx.next(); if (!k || k.t === '}') break; if (k.t !== ',') fail('SYNTAX'); }
        return new Lst(items);
      }
      if (t.t === 'lst') return new Lst(this.L[t.v].slice());
      return super.primaryExt(t, ctx);
    }
    fnExt(f, a, ctx) {
      const L = a[0] instanceof Lst ? a[0].a : null;
      if (L && ELEMENTWISE.includes(f)) return new Lst(L.map((x) => num(this.evaluate([{ t: 'fn', v: f }, { t: 'cst', val: x }].concat(a.length > 1 ? [{ t: ',' }, { t: 'cst', val: num(a[1]) }] : []).concat([{ t: ')' }])))));
      switch (f) {
        case 'sum': return (L || fail('DATA TYPE')).reduce((s, x) => s + x, 0);
        case 'prod': return (L || fail('DATA TYPE')).reduce((s, x) => s * x, 1);
        case 'mean': if (!L || !L.length) fail('DATA TYPE'); return L.reduce((s, x) => s + x, 0) / L.length;
        case 'median': { if (!L || !L.length) fail('DATA TYPE'); const s = L.slice().sort((x, y) => x - y), n = s.length; return n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2; }
        case 'dim': if (L) return L.length; if (a[0] instanceof Pro.Mat) return new Lst([a[0].r, a[0].c]); fail('DATA TYPE');
        case 'sortA': case 'sortD': return new Lst((L || fail('DATA TYPE')).slice().sort((x, y) => (f === 'sortA' ? x - y : y - x)));
        case 'cumSum': { let s = 0; return new Lst((L || fail('DATA TYPE')).map((x) => (s += x))); }
        case 'min': case 'max': if (L) return Math[f](...L); break;
        case 'stdDev': case 'variance': { const n = L.length, m = L.reduce((s, x) => s + x, 0) / n, v = L.reduce((s, x) => s + (x - m) ** 2, 0) / (n - 1); return f === 'variance' ? v : Math.sqrt(v); }
      }
      return super.fnExt(f, a, ctx);
    }
    evaluate(toks) {
      const si = toks.findIndex((t) => t.t === 'stoarrow');
      if (si >= 0) {
        const v = this.evaluate(toks.slice(0, si)), tgt = toks[si + 1];
        if (!tgt || toks.length > si + 2) fail('SYNTAX');
        if (tgt.t === 'var') this.vars[tgt.v] = v;
        else if (tgt.t === 'lst') { if (!(v instanceof Lst)) fail('DATA TYPE'); this.L[tgt.v] = v.a.slice(); }
        else if (tgt.t === 'mat') { if (!(v instanceof Pro.Mat)) fail('DATA TYPE'); this.mats[tgt.v] = v; }
        else fail('SYNTAX');
        return v;
      }
      return super.evaluate(toks);
    }
    fnSeqArgs() {}
    fmtText(v) { if (v instanceof Lst) return '{' + v.a.map((x) => this.fmtTextShort(x)).join(' ') + '}'; return super.fmtText(v); }
  }
  // extra function names for the token text table
  Object.assign(Eos.FN, { sum: 'sum(', prod: 'prod(', mean: 'mean(', median: 'median(', dim: 'dim(', sortA: 'SortA(', sortD: 'SortD(', cumSum: 'cumSum(', stdDev: 'stdDev(', variance: 'variance(' });
  for (const d of Object.keys(DIST)) Eos.FN['D_' + d] = d + '(';

  class Ti84 {
    constructor(o = {}) {
      this.W = o.w || 320; this.H = o.h || 240; this.color = o.color !== false; this.model = o.model || 'ce';
      this.cw = this.color ? 12 : 6; this.ch = this.color ? 18 : 8; this.scale = this.color ? 2 : 1;
      this.top = this.color ? 20 : 0;
      this.cols = Math.floor(this.W / this.cw); this.rows = Math.floor((this.H - this.top) / this.ch);
      this.fb = new Uint8ClampedArray(this.W * this.H * 4);
      this.c = new Calc84(); this.c.owner = this;
      this.c.fnExt = this.c.fnExt.bind(this.c);
      const base = this.c.fnExt; const self = this;
      this.c.fnExt = function (f, a, ctx) { if (f.startsWith('F_')) { const r = Ti84.finFn.call(self, f.slice(2), a); if (typeof r !== 'number' || !isFinite(r)) fail('DOMAIN'); return r; } if (f.startsWith('D_')) { const fn = DIST[f.slice(2)]; const r = fn(...a.map(num)); if (typeof r === 'number' && !isFinite(r)) fail('DOMAIN'); return r; } return base(f, a, ctx); };
      const origFn = Eos.prototype.evaluate; void origFn; void self;
      this.Y = Array.from({ length: 10 }, () => ({ toks: [], on: true }));
      this.win = { Xmin: -10, Xmax: 10, Xscl: 1, Ymin: -10, Ymax: 10, Yscl: 1, Xres: 1 };
      this.tbl = { start: 0, step: 1 };
      this.gmode = 'func';
      const slots = (n) => Array.from({ length: n }, () => ({ toks: [], on: true, init: '0' }));
      this.EQ = { func: this.Y, par: slots(12), pol: slots(6), seq: slots(3) };
      Object.assign(this.win, { Tmin: 0, Tmax: 2 * Math.PI, Tstep: Math.PI / 24, θmin: 0, θmax: 2 * Math.PI, θstep: Math.PI / 24, nMin: 1, nMax: 10, PlotStart: 1, PlotStep: 1 });
      this.tvm = { N: 0, IY: 0, PV: 0, PMT: 0, FV: 0, PY: 12, CY: 12, BGN: false };
      this.plots = [{ on: false, type: 'scatter', x: 1, y: 2 }, { on: false, type: 'scatter', x: 1, y: 2 }, { on: false, type: 'scatter', x: 1, y: 2 }];
      this.mode = { notation: 'NORMAL', fix: null, angle: 'RADIAN', grid: false, axes: true };
      this.c.angle = 'RAD';
      this.home = []; this.screen = 'home'; this.menu = null; this.err = null; this.shift = null; this.power = true; this.lastEntry = [];
      this.sel = 0; this.cur = null; this.trace = null; this.tview = { top: 0, col: 0 }; this.sed = { col: 0, row: 0, top: 0, buf: '' }; this.regEq = null; this.stat = null;
      if (this.model === 'evo') { this.screen = 'evohome'; this.evoSel = 0; }
      this.render();
    }
    /* ---------- pixels ---------- */
    px(x, y, rgb) { x = Math.round(x); y = Math.round(y); if (x < 0 || y < 0 || x >= this.W || y >= this.H) return; const i = (y * this.W + x) * 4; this.fb[i] = rgb[0]; this.fb[i + 1] = rgb[1]; this.fb[i + 2] = rgb[2]; this.fb[i + 3] = 255; }
    rect(x, y, w, h, rgb) { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.px(x + i, y + j, rgb); }
    clear() { const bg = this.color ? [255, 255, 255] : [0, 0, 0, 0]; for (let i = 0; i < this.fb.length; i += 4) { this.fb[i] = bg[0] ?? 0; this.fb[i + 1] = bg[1] ?? 0; this.fb[i + 2] = bg[2] ?? 0; this.fb[i + 3] = this.color ? 255 : 0; } }
    ink() { return this.color ? [0, 0, 0] : [30, 36, 26]; }
    text(col, row, s, opts = {}) {
      const fg = opts.fg || this.ink(), inv = opts.inv, sc = this.scale;
      for (let k = 0; k < s.length; k++) {
        const g = LCD.glyph[s[k]] || LCD.glyph['?'];
        const x0 = (col + k) * this.cw + (opts.dx || 0), y0 = this.top + row * this.ch + (opts.dy || 0) + (this.color ? 2 : 0);
        if (inv) this.rect(x0, y0 - (this.color ? 2 : 0), this.cw, this.ch, fg);
        for (let y = 0; y < 7; y++) for (let x = 0; x < 5; x++) if (g[y][x]) this.rect(x0 + x * sc, y0 + y * sc, sc, sc, inv ? (this.color ? [255, 255, 255] : [190, 198, 178]) : fg);
      }
    }
    textPx(x0, y0, s, fg = this.ink(), sc = 1) { for (let k = 0; k < s.length; k++) { const g = LCD.glyph[s[k]] || LCD.glyph['?']; for (let y = 0; y < 7; y++) for (let x = 0; x < 5; x++) if (g[y][x]) this.rect(x0 + k * 6 * sc + x * sc, y0 + y * sc, sc, sc, fg); } }
    line(x0, y0, x1, y1, rgb, thick = 1) {
      const dx = x1 - x0, dy = y1 - y0, n = Math.max(Math.abs(dx), Math.abs(dy), 1);
      for (let k = 0; k <= n; k++) { const x = x0 + dx * k / n, y = y0 + dy * k / n; if (thick > 1) this.rect(Math.round(x), Math.round(y), thick, thick, rgb); else this.px(x, y, rgb); }
    }
    /* ---------- number text ---------- */
    fmt(v) {
      const c = this.c; c.notation = this.mode.notation === 'SCI' ? 'SCI' : this.mode.notation === 'ENG' ? 'ENG' : 'FLO'; c.fix = this.mode.fix;
      return c.fmtText(v);
    }
    /* ---------- graph coordinates ---------- */
    gArea() { return { x0: 0, y0: this.top, w: this.W, h: this.H - this.top }; }
    toPx(x, y) { const a = this.gArea(), w = this.win; return [a.x0 + (x - w.Xmin) / (w.Xmax - w.Xmin) * (a.w - 1), a.y0 + (w.Ymax - y) / (w.Ymax - w.Ymin) * (a.h - 1)]; }
    fromPxX(px) { const a = this.gArea(), w = this.win; return w.Xmin + (px - a.x0) / (a.w - 1) * (w.Xmax - w.Xmin); }
    evalY(i, x) { const c = this.c; const save = c.xBind; c.xBind = x; try { const v = num(c.evaluate(this.Y[i].toks)); return typeof v === 'number' && isFinite(v) ? v : NaN; } catch (e) { return NaN; } finally { c.xBind = save; } }
    activeY() { return this.Y.map((y, i) => i).filter((i) => this.Y[i].on && this.Y[i].toks.length); }
    /* ---------- keys ---------- */
    press(k) {
      if (k === 'on') { if (!this.power) { this.power = true; this.render(); return; } if (this.running) { this.running = false; } this.render(); return; }
      if (k === 'off') { this.power = false; this.render(); return; }
      if (!this.power) return;
      if (this.err) { if (k === 'enter' || k === 'quit' || k === 'clear') { this.err = null; this.screen = 'home'; } this.render(); return; }
      try { this.key(k); } catch (e) {
        if (e instanceof Eos.EosError || e instanceof M.SciError || e instanceof F.FinError) { this.err = e.message || 'ERROR'; this.menu = null; }
        else throw e;
      }
      this.render();
    }
    editToks() { if (this.screen === 'yeq') return this.Y[this.sel].toks; if (this.screen === 'home') return this.c.toks; return null; }
    insertTok(tok) {
      if (this.screen === 'yeq') { const y = this.curEq()[this.sel]; if (this.ycur === undefined || this.ycur > y.toks.length) this.ycur = y.toks.length; y.toks.splice(this.ycur++, 0, tok); return; }
      if (this.screen === 'stated') { this.sed.formula = (this.sed.formula || []).concat([tok]); return; }
      if (this.screen === 'solver' && this.solver.step === 'eq') { this.solver.toks.push(tok); return; }
      if (this.screen !== 'home') { this.screen = 'home'; }
      const c = this.c;
      if (c.shown) { c.toks = tok.t === 'op' || tok.t === 'post' || tok.t === 'stoarrow' ? [{ t: 'ans' }] : []; c.cur = c.toks.length; c.shown = false; }
      c.toks.splice(c.cur, 0, tok); c.cur++;
    }
    tokFor(k) {
      if (/^[0-9.]$/.test(k)) return { t: 'd', v: k };
      const ops = { '+': '+', '-': '−', '*': '×', '/': '÷', '^': '^' };
      if (ops[k]) return { t: 'op', v: ops[k] };
      if (k === 'neg') return { t: 'neg' };
      if (k === '(' || k === ')' || k === ',' || k === '{' || k === '}' || k === '[' || k === ']') return { t: k };
      if (k === 'xt') return { t: 'xv' };
      if (k === 'sq' || k === 'inv' || k === 'fact' || k === 'pct') return { t: 'post', v: k };
      if (k === 'pi') return { t: 'pi' };
      if (k === 'ee') return { t: 'ee' };
      if (k === 'i') return { t: 'ii' };
      if (k === 'ans') return { t: 'ans' };
      if (k === 'useq') return { t: 'useq' };
      if (k === 'econst') return { t: 'cst', label: 'e', val: Math.E };
      if (k === 'sto') return { t: 'stoarrow' };
      if (/^L[1-6]$/.test(k)) return { t: 'lst', v: k[1] };
      if (k.startsWith('L:')) return { t: 'var', v: k.slice(2) };
      if (['sin', 'cos', 'tan', 'asin', 'acos', 'atan', 'log', 'tenx', 'ln', 'ex', 'sqrt'].includes(k)) return { t: 'fn', v: k };
      return null;
    }
    key(k) {
      // menus first
      if (this.menu) return this.menuKey(k);
      const nav = ['y=', 'window', 'zoom', 'trace', 'graph', 'mode', 'quit', 'stat', 'math', 'vars', 'calc', 'tblset', 'table', 'statplot', 'distr', 'matrix', 'list', 'format', 'test', 'angle', 'draw', 'prgm', 'apps', 'mem', 'catalog', 'entry'];
      if (nav.includes(k)) return this.navKey(k);
      switch (this.screen) {
        case 'home': return this.homeKey(k);
        case 'yeq': return this.yeqKey(k);
        case 'window': case 'tblset': return this.formKey(k);
        case 'graph': return this.graphKey(k);
        case 'table': return this.tableKey(k);
        case 'stated': return this.statEdKey(k);
        case 'modeScr': return this.modeKey(k);
        case 'matedit': return this.matKey(k);
        case 'solver': return this.solverKey(k);
        case 'tvmsolver': return this.tvmKey(k);
        case 'result': if (k === 'clear' || k === 'enter') this.screen = 'home'; else if (k === 'down') this.resTop = Math.min((this.resLines || []).length - 1, (this.resTop || 0) + 1); else if (k === 'up') this.resTop = Math.max(0, (this.resTop || 0) - 1); return;
      }
    }
    navKey(k) {
      this.trace = null; this.calcOp = null;
      switch (k) {
        case 'quit': this.screen = 'home'; return;
        case 'y=': this.screen = 'yeq'; this.ycur = undefined; return;
        case 'window': this.screen = 'window'; this.form = { kind: 'window', i: 0, buf: '' }; return;
        case 'tblset': this.screen = 'tblset'; this.form = { kind: 'tblset', i: 0, buf: '' }; return;
        case 'graph': this.screen = 'graph'; this.trace = null; return;
        case 'trace': this.screen = 'graph'; this.startTrace(); return;
        case 'table': this.screen = 'table'; this.tview = { top: 0, col: 0, row: 0 }; return;
        case 'mode': this.screen = 'modeScr'; this.msel = { row: 0 }; return;
        case 'entry': if (this.lastEntry.length) { this.screen = 'home'; this.c.toks = this.lastEntry.map((t) => ({ ...t })); this.c.cur = this.c.toks.length; this.c.shown = false; } return;
        case 'zoom': return this.openMenu('ZOOM');
        case 'calc': return this.openMenu('CALC');
        case 'stat': return this.openMenu('STAT');
        case 'math': return this.openMenu('MATH');
        case 'distr': return this.openMenu('DISTR');
        case 'matrix': return this.openMenu('MATRIX');
        case 'list': return this.openMenu('LIST');
        case 'test': return this.openMenu('TEST');
        case 'statplot': return this.openMenu('STAT PLOTS');
        case 'vars': return this.openMenu('VARS');
        case 'format': this.mode.grid = !this.mode.grid; return;
        case 'angle': return this.openMenu('ANGLE');
        case 'catalog': return this.openMenu('CATALOG');
        case 'apps': return this.openMenu('APPS');
        default: this.screen = 'home'; this.notice = 'Arrives in Phase 6'; return;
      }
    }
    /* ---------- home screen ---------- */
    homeKey(k) {
      const c = this.c;
      if (k === 'enter') {
        if (!c.toks.length && c.shown) return;
        if (!c.toks.length) { if (!this.lastEntry.length) return; c.toks = this.lastEntry.map((t) => ({ ...t })); }
        const toks = c.toks; this.lastEntry = toks.map((t) => ({ ...t }));
        const text = c.text(toks);
        c.view = null;
        const r = c.evaluate(toks);
        c.ans = r; c.result = r;
        this.home.push({ text, align: 'left' }, { text: this.fmt(r), align: 'right' });
        if (this.home.length > 60) this.home.splice(0, 2);
        c.toks = []; c.cur = 0; c.shown = true; return;
      }
      if (k === 'clear') { if (c.toks.length) { c.toks = []; c.cur = 0; } else this.home = []; c.shown = false; return; }
      if (k === 'del') { if (c.cur < c.toks.length) c.toks.splice(c.cur, 1); else if (c.cur > 0) { c.toks.splice(c.cur - 1, 1); c.cur--; } return; }
      if (k === 'left') { c.cur = Math.max(0, c.cur - 1); return; }
      if (k === 'right') { c.cur = Math.min(c.toks.length, c.cur + 1); return; }
      if (k === 'up' || k === 'down') return;
      const t = this.tokFor(k);
      if (t) return this.insertTok(t);
    }
    /* ---------- Y= ---------- */
    curEq() { return this.EQ[this.gmode]; }
    eqName(i) { return this.gmode === 'func' ? 'Y' + ((i + 1) % 10) : this.gmode === 'par' ? (i % 2 ? 'Y' : 'X') + (Math.floor(i / 2) + 1) + 'T' : this.gmode === 'pol' ? 'r' + (i + 1) : 'uvw'[i] + '(n)'; }
    yeqKey(k) {
      const y = this.curEq()[this.sel];
      if (this.ycur === undefined || this.ycur > y.toks.length) this.ycur = y.toks.length;
      if (k === 'down') { this.sel = Math.min(this.curEq().length - 1, this.sel + 1); this.ycur = undefined; return; }
      if (k === 'up') { this.sel = Math.max(0, this.sel - 1); this.ycur = undefined; return; }
      if (k === 'left') { if (this.ycur === 0) { y.on = !y.on; return; } this.ycur = Math.max(0, this.ycur - 1); return; }
      if (k === 'right') { this.ycur = Math.min(y.toks.length, this.ycur + 1); return; }
      if (k === 'clear') { y.toks = []; this.ycur = 0; return; }
      if (k === 'del') { if (this.ycur < y.toks.length) y.toks.splice(this.ycur, 1); else if (this.ycur > 0) { y.toks.splice(this.ycur - 1, 1); this.ycur--; } return; }
      if (k === 'enter') { this.sel = Math.min(this.curEq().length - 1, this.sel + 1); this.ycur = undefined; return; }
      const t = this.tokFor(k); if (t) this.insertTok(t);
    }
    /* ---------- WINDOW / TBLSET forms ---------- */
    formFields() {
      if (this.form.kind !== 'window') return ['TblStart', 'ΔTbl'];
      const xy = ['Xmin', 'Xmax', 'Xscl', 'Ymin', 'Ymax', 'Yscl'];
      return { func: xy.concat(['Xres']), par: ['Tmin', 'Tmax', 'Tstep'].concat(xy), pol: ['θmin', 'θmax', 'θstep'].concat(xy), seq: ['nMin', 'nMax', 'PlotStart', 'PlotStep'].concat(xy) }[this.gmode];
    }
    formGet(f) { return this.form.kind === 'window' ? this.win[f] : f === 'TblStart' ? this.tbl.start : this.tbl.step; }
    formSet(f, v) {
      if (this.form.kind === 'window') { if (f === 'Xres' && (!Number.isInteger(v) || v < 1 || v > 8)) fail('DOMAIN'); this.win[f] = v; if (this.win.Xmin >= this.win.Xmax || this.win.Ymin >= this.win.Ymax || this.win.Tstep === 0 || this.win.θstep === 0) { this.win[f] = this.formOld; fail('WINDOW RANGE'); } }
      else if (f === 'TblStart') this.tbl.start = v; else { if (v === 0) fail('DOMAIN'); this.tbl.step = v; }
    }
    formKey(k) {
      const fs = this.formFields(), f = fs[this.form.i], fm = this.form;
      const commit = () => { if (fm.buf !== '') { this.formOld = this.formGet(f); const v = num(this.c.evaluate(this.parseText(fm.buf))); this.formSet(f, v); fm.buf = ''; } };
      if (/^[0-9.]$/.test(k)) { fm.buf += k; return; }
      if (k === 'neg') { fm.buf += '-'; return; }
      if (k === 'pi') { fm.buf += 'π'; return; }
      if (k === '*' || k === '/' || k === '+' || k === '-') { fm.buf += { '*': '×', '/': '÷', '+': '+', '-': '−' }[k]; return; }
      if (k === 'del' || k === 'clear') { fm.buf = ''; return; }
      if (k === 'enter' || k === 'down') { commit(); fm.i = Math.min(fs.length - 1, fm.i + 1); return; }
      if (k === 'up') { commit(); fm.i = Math.max(0, fm.i - 1); return; }
    }
    parseText(s) {   // text typed into a form field → tokens
      const toks = [];
      for (const ch of s) {
        if (/[0-9.]/.test(ch)) toks.push({ t: 'd', v: ch });
        else if (ch === '-') toks.push({ t: 'neg' });
        else if (ch === 'π') toks.push({ t: 'pi' });
        else if ('+−×÷'.includes(ch)) toks.push({ t: 'op', v: ch });
      }
      if (!toks.length) fail('SYNTAX');
      return toks;
    }
    /* ---------- MODE ---------- */
    modeRows() { return [['NORMAL', 'SCI', 'ENG'], ['FLOAT', '0', '1', '2', '3', '4', '5', '6', '7', '8', '9'], ['RADIAN', 'DEGREE'], ['FUNC', 'PAR', 'POL', 'SEQ'], ['CONNECTED', 'DOT'], ['REAL', 'a+bi', 're^θi']]; }
    modeKey(k) {
      const rows = this.modeRows(), r = this.msel.row;
      if (k === 'down') this.msel.row = Math.min(rows.length - 1, r + 1);
      else if (k === 'up') this.msel.row = Math.max(0, r - 1);
      else if (k === 'left' || k === 'right' || k === 'enter') {
        const cur = this.modeCur(r), n = rows[r].length;
        const nx = k === 'enter' ? cur : k === 'left' ? Math.max(0, cur - 1) : Math.min(n - 1, cur + 1);
        this.setMode(r, nx);
      } else if (k === 'clear') this.screen = 'home';
    }
    modeCur(r) {
      const m = this.mode; if (r === 0) return ['NORMAL', 'SCI', 'ENG'].indexOf(m.notation); if (r === 1) return m.fix === null ? 0 : m.fix + 1;
      if (r === 2) return m.angle === 'RADIAN' ? 0 : 1; if (r === 3) return ['func', 'par', 'pol', 'seq'].indexOf(this.gmode); if (r === 4) return m.dot ? 1 : 0; if (r === 5) return ['REAL', 'a+bi', 'r∠θ'].indexOf(this.c.cxMode); return 0;
    }
    setMode(r, i) {
      const m = this.mode;
      if (r === 0) m.notation = ['NORMAL', 'SCI', 'ENG'][i]; else if (r === 1) m.fix = i === 0 ? null : i - 1;
      else if (r === 2) { m.angle = i === 0 ? 'RADIAN' : 'DEGREE'; this.c.angle = i === 0 ? 'RAD' : 'DEG'; }
      else if (r === 3) { this.gmode = ['func', 'par', 'pol', 'seq'][i]; this.sel = 0; this.c.xName = { func: 'X', par: 'T', pol: 'θ', seq: 'n' }[this.gmode]; }
      else if (r === 4) m.dot = i === 1; else if (r === 5) this.c.cxMode = ['REAL', 'a+bi', 'r∠θ'][i];
    }
    /* ---------- graph / trace / calc ---------- */
    startTrace() {
      if (this.gmode !== 'func') { const act = this.activeEq(); this.trace = { fi: act.length ? act[0] : -1, k: 0 }; return; }
      const act = this.activeY(); const fi = act.length ? act[0] : -1;
      this.trace = { fi, px: Math.round(this.W / 2) };
    }
    traceXY() { const x = M.clean(this.fromPxX(this.trace.px)); return { x, y: this.trace.fi >= 0 ? this.evalY(this.trace.fi, x) : NaN }; }
    graphKey(k) {
      if (this.zbox) return this.zboxKey(k);
      if (this.gmode !== 'func' && this.trace) return this.traceKey2(k);
      if (!this.trace && ['left', 'right', 'up', 'down'].includes(k)) this.startTrace();
      const t = this.trace;
      if (k === 'left' || k === 'right') { t.px = Math.max(0, Math.min(this.W - 1, t.px + (k === 'left' ? -1 : 1))); return; }
      if (k === 'up' || k === 'down') { const act = this.activeY(); if (!act.length) return; const j = act.indexOf(t.fi); t.fi = act[(j + (k === 'down' ? 1 : act.length - 1)) % act.length]; return; }
      if (k === 'clear') { this.trace = null; this.calcOp = null; this.calcRes = null; return; }
      if (k === 'enter' && this.calcOp) return this.calcStep();
      if (/^[0-9.]$/.test(k) || k === 'neg') { if (this.trace) { this.typedX = (this.typedX || '') + (k === 'neg' ? '-' : k); } return; }
    }
    calcStep() {
      const op = this.calcOp, t = this.trace;
      if (this.typedX) { const v = Number(this.typedX); this.typedX = ''; if (isFinite(v)) { const w = this.win; t.px = Math.round((v - w.Xmin) / (w.Xmax - w.Xmin) * (this.W - 1)); } }
      const { x } = this.traceXY();
      op.marks.push(x);
      const f = (xx) => this.evalY(op.fi, xx);
      if (op.kind === 'value') { op.done = { x, y: f(x) }; }
      else if (op.kind === 'dydx') { const h = 1e-6 * Math.max(1, Math.abs(x)); op.done = { label: 'dy/dx', v: M.clean((f(x + h) - f(x - h)) / (2 * h)), x, y: f(x) }; }
      else if (op.kind === 'intersect') {
        if (op.marks.length === 1) { op.prompt = 'Second curve?'; const act = this.activeY(); op.f2 = act[(act.indexOf(op.fi) + 1) % act.length]; t.fi = op.f2; return; }
        if (op.marks.length === 2) { op.prompt = 'Guess?'; return; }
        const g = (xx) => this.evalY(op.fi, xx) - this.evalY(op.f2, xx);
        const r = Pro.solve(g, x); op.done = { label: 'Intersection', x: r, y: this.evalY(op.fi, r) };
      } else {
        if (op.marks.length === 1) { op.prompt = op.kind === 'int' ? 'Upper Limit?' : 'Right Bound?'; return; }
        const [a, b] = [Math.min(op.marks[0], op.marks[1]), Math.max(op.marks[0], op.marks[1])];
        if (op.kind === 'int') { op.done = { label: '∫f(x)dx', v: M.clean(Pro.integrate(f, op.marks[0], op.marks[1])), shade: [op.marks[0], op.marks[1]] }; }
        else if (op.marks.length === 2) { op.prompt = 'Guess?'; return; }
        else if (op.kind === 'zero') {
          let lo = a, hi = b, flo = f(lo), fhi = f(hi);
          if (Math.sign(flo) === Math.sign(fhi)) fail('NO SIGN CHANGE');
          for (let k = 0; k < 200; k++) { const m = (lo + hi) / 2, fm = f(m); if (Math.sign(fm) === Math.sign(flo)) { lo = m; flo = fm; } else hi = m; }
          const r = M.clean((lo + hi) / 2); op.done = { label: 'Zero', x: r, y: M.clean(f(r)) };
        } else {    // minimum / maximum by golden section
          const s = op.kind === 'min' ? 1 : -1, gr = (Math.sqrt(5) - 1) / 2; let lo = a, hi = b;
          for (let k = 0; k < 200; k++) { const c1 = hi - gr * (hi - lo), c2 = lo + gr * (hi - lo); if (s * f(c1) < s * f(c2)) hi = c2; else lo = c1; }
          const r = (lo + hi) / 2; op.done = { label: op.kind === 'min' ? 'Minimum' : 'Maximum', x: M.clean(r), y: M.clean(f(r)) };
        }
      }
      if (op.done && op.done.x !== undefined) { const w = this.win; t.px = Math.round((op.done.x - w.Xmin) / (w.Xmax - w.Xmin) * (this.W - 1)); }
      this.c.ans = op.done.v ?? op.done.x;
    }
    /* ---------- table ---------- */
    tableKey(k) {
      const v = this.tview;
      if (k === 'down') { if (v.row < this.tRows() - 1) v.row++; else v.top++; }
      if (k === 'up') { if (v.row > 0) v.row--; else v.top--; }
      if (k === 'right') v.col = Math.min(Math.max(0, this.activeY().length - 2), v.col + 1);
      if (k === 'left') v.col = Math.max(0, v.col - 1);
    }
    tRows() { return this.rows - 2; }
    /* ---------- stat editor ---------- */
    statEdKey(k) {
      const s = this.sed, L = this.c.L[s.col + 1];
      const commit = () => { if (s.buf !== '') { const v = num(this.c.evaluate(this.parseText(s.buf))); L[s.row] = v; s.buf = ''; } };
      if (/^[0-9.]$/.test(k)) { s.buf += k; return; }
      if (k === 'neg') { s.buf += '-'; return; }
      if (k === 'enter' || k === 'down') { commit(); s.row = Math.min(L.length, s.row + 1); return; }
      if (k === 'up') { commit(); s.row = Math.max(0, s.row - 1); return; }
      if (k === 'left' || k === 'right') { commit(); s.col = Math.max(0, Math.min(5, s.col + (k === 'left' ? -1 : 1))); s.row = Math.min(s.row, this.c.L[s.col + 1].length); return; }
      if (k === 'del') { if (s.buf) s.buf = s.buf.slice(0, -1); else if (s.row < L.length) L.splice(s.row, 1); return; }
      if (k === 'clear') { s.buf = ''; return; }
    }
    /* ---------- menus ---------- */
    menus() {
      const ins = (label, tok) => ({ label, act: () => this.insertTok(tok) });
      const fn = (label, v) => ins(label, { t: 'fn', v });
      const zoom = (label, f) => ({ label, act: () => { f(); this.screen = 'graph'; } });
      const W = this.win;
      const setW = (a, b, c, d, xs = 1, ys = 1) => Object.assign(W, { Xmin: a, Xmax: b, Ymin: c, Ymax: d, Xscl: xs, Yscl: ys });
      const statCalc = (label, kind) => ({ label, act: () => this.runStat(kind) });
      return {
        ZOOM: [{ name: 'ZOOM', items: [
          { label: 'ZBox', act: () => { this.screen = 'graph'; this.zbox = { stage: 0, px: Math.round(this.W / 2), py: Math.round((this.top + this.H) / 2) }; } }, zoom('Zoom In', () => { const cx = (W.Xmin + W.Xmax) / 2, cy = (W.Ymin + W.Ymax) / 2, hx = (W.Xmax - W.Xmin) / 8, hy = (W.Ymax - W.Ymin) / 8; Object.assign(W, { Xmin: cx - hx, Xmax: cx + hx, Ymin: cy - hy, Ymax: cy + hy }); }),
          zoom('Zoom Out', () => { const cx = (W.Xmin + W.Xmax) / 2, cy = (W.Ymin + W.Ymax) / 2, hx = (W.Xmax - W.Xmin) * 2, hy = (W.Ymax - W.Ymin) * 2; Object.assign(W, { Xmin: cx - hx, Xmax: cx + hx, Ymin: cy - hy, Ymax: cy + hy }); }),
          zoom('ZDecimal', () => { const dx = (this.W - 1) / 2 * 0.1, dy = (this.H - this.top - 1) / 2 * 0.1; setW(-dx, dx, -dy, dy); }),
          zoom('ZSquare', () => { const ratio = (this.H - this.top) / this.W, cy = (W.Ymin + W.Ymax) / 2, hy = (W.Xmax - W.Xmin) * ratio / 2; W.Ymin = cy - hy; W.Ymax = cy + hy; }),
          zoom('ZStandard', () => setW(-10, 10, -10, 10)), zoom('ZTrig', () => setW(-47 / 24 * Math.PI, 47 / 24 * Math.PI, -4, 4, Math.PI / 2, 1)),
          zoom('ZInteger', () => { const hx = (this.W - 1) / 2, hy = (this.H - this.top - 1) / 2; setW(-hx, hx, -hy, hy, 10, 10); }),
          zoom('ZoomStat', () => { const xs = this.c.L[1], ys = this.c.L[2]; if (!xs.length) fail('INVALID DIM'); const pad = (a, b) => { const d = (b - a) || 1; return [a - d * 0.1, b + d * 0.1]; }; const [x0, x1] = pad(Math.min(...xs), Math.max(...xs)); const [y0, y1] = ys.length ? pad(Math.min(...ys), Math.max(...ys)) : [-1, 1]; setW(x0, x1, y0, y1, 1, 1); }),
          zoom('ZoomFit', () => { const act = this.activeY(); let lo = Infinity, hi = -Infinity; for (let px = 0; px < this.W; px++) { const x = this.fromPxX(px); for (const i of act) { const y = this.evalY(i, x); if (isFinite(y)) { lo = Math.min(lo, y); hi = Math.max(hi, y); } } } if (lo === Infinity) return; if (lo === hi) { lo -= 1; hi += 1; } W.Ymin = lo; W.Ymax = hi; })] }],
        CALC: [{ name: 'CALCULATE', items: ['value', 'zero', 'minimum', 'maximum', 'intersect', 'dy/dx', '∫f(x)dx'].map((label, j) => ({ label, act: () => {
          const kind = ['value', 'zero', 'min', 'max', 'intersect', 'dydx', 'int'][j];
          if (!this.activeY().length) fail('NO FUNCTIONS');
          this.screen = 'graph'; this.startTrace(); this.calcOp = { kind, fi: this.trace.fi, marks: [], prompt: { zero: 'Left Bound?', min: 'Left Bound?', max: 'Left Bound?', intersect: 'First curve?', int: 'Lower Limit?', value: 'X=', dydx: 'X=' }[kind] };
        } })) }],
        STAT: [{ name: 'EDIT', items: [{ label: 'Edit…', act: () => { this.screen = 'stated'; this.sed = { col: 0, row: 0, buf: '' }; } }, { label: 'SortA(L1)', act: () => { this.c.L[1].sort((a, b) => a - b); } }, { label: 'ClrList L1–L6', act: () => { for (const k in this.c.L) this.c.L[k] = []; } }] },
          { name: 'CALC', items: [statCalc('1-Var Stats', '1'), statCalc('2-Var Stats', '2'), statCalc('Med-Med', 'med'), statCalc('LinReg(ax+b)', 'lin'), statCalc('QuadReg', 'quad'), statCalc('CubicReg', 'cubic'), statCalc('QuartReg', 'quart'), statCalc('LinReg(a+bx)', 'linb'), statCalc('LnReg', 'LN'), statCalc('ExpReg', 'EXP'), statCalc('PwrReg', 'PWR')] },
          { name: 'TESTS', items: [statCalc('Z-Test…', 'ztest'), statCalc('T-Test…', 'ttest'), statCalc('ZInterval…', 'zint'), statCalc('TInterval…', 'tint')] }],
        MATH: [{ name: 'MATH', items: [{ label: '▸Frac', act: () => this.convert('frac') }, { label: '▸Dec', act: () => this.convert('dec') }, ins('³', { t: 'op', v: '^' }), fn('³√(', 'cbrt'), ins('ˣ√', { t: 'op', v: 'xrt' }), fn('nDeriv(', 'nderiv'), fn('fnInt(', 'fnint'), fn('solve(', 'solve'), { label: 'Solver…', act: () => { this.screen = 'solver'; this.solver = { step: 'eq', toks: this.solver ? this.solver.toks : [], sel: 0, buf: '' }; } }] },
          { name: 'NUM', items: [fn('abs(', 'abs'), fn('round(', 'round'), fn('iPart(', 'ipart'), fn('fPart(', 'fpart'), fn('int(', 'int'), fn('min(', 'min'), fn('max(', 'max'), fn('lcm(', 'lcm'), fn('gcd(', 'gcd'), fn('remainder(', 'mod')] },
          { name: 'CMPLX', items: [fn('conj(', 'conj'), fn('real(', 'real'), fn('imag(', 'imag'), fn('angle(', 'angle'), fn('abs(', 'abs')] },
          { name: 'PRB', items: [ins('rand', { t: 'rand' }), ins('nPr', { t: 'op', v: 'npr' }), ins('nCr', { t: 'op', v: 'ncr' }), ins('!', { t: 'post', v: 'fact' }), fn('randInt(', 'randi')] }],
        DISTR: [{ name: 'DISTR', items: Object.keys(DIST).map((d) => fn(d + '(', 'D_' + d)) }],
        MATRIX: [{ name: 'NAMES', items: 'ABCDE'.split('').map((n) => ins('[' + n + ']', { t: 'mat', v: n })) }, { name: 'MATH', items: [fn('det(', 'det'), fn('ᵀ(', 'trans'), fn('dim(', 'dim'), fn('identity(', 'ident')] },
          { name: 'EDIT', items: 'ABCDE'.split('').map((n) => ({ label: '[' + n + '] ' + this.c.mats[n].r + '×' + this.c.mats[n].c, act: () => { this.screen = 'matedit'; this.med = { name: n, step: 'dim', i: 0, buf: '' }; } })) }],
        APPS: [{ name: 'APPLICATIONS', items: [{ label: 'Finance…', act: () => this.openMenu('FINANCE') }].concat(['CabriJr', 'CelSheet', 'Conics', 'Inequalz', 'PlySmlt2', 'Transfrm', 'Python'].map((a) => ({ label: a, act: () => { this.notice = a + ' arrives in Phase 6'; this.screen = 'home'; } }))) }],
        FINANCE: [{ name: 'CALC', items: [{ label: 'TVM Solver…', act: () => { this.screen = 'tvmsolver'; this.tv = { i: 0, buf: '' }; } }].concat([['tvm_Pmt', 'tPMT'], ['tvm_I%', 'tIY'], ['tvm_PV', 'tPV'], ['tvm_N', 'tN'], ['tvm_FV', 'tFV'], ['npv(', 'npv'], ['irr(', 'irr'], ['bal(', 'bal'], ['ΣPrn(', 'sprn'], ['ΣInt(', 'sint'], ['▸Nom(', 'nom'], ['▸Eff(', 'eff'], ['dbd(', 'dbd']].map(([l, v]) => ins(l, { t: 'fn', v: 'F_' + v }))) },
          { name: 'VARS', items: ['N', 'IY', 'PV', 'PMT', 'FV', 'PY', 'CY'].map((n) => ({ label: n.replace('IY', 'I%').replace('PY', 'P/Y').replace('CY', 'C/Y'), act: () => this.insertTok({ t: 'cst', label: n.replace('IY', 'I%'), val: this.tvm[n] }) })) }],
        LIST: [{ name: 'NAMES', items: [1, 2, 3, 4, 5, 6].map((n) => ins('L' + n, { t: 'lst', v: String(n) })) }, { name: 'OPS', items: [fn('SortA(', 'sortA'), fn('SortD(', 'sortD'), fn('dim(', 'dim'), fn('cumSum(', 'cumSum')] },
          { name: 'MATH', items: [fn('min(', 'min'), fn('max(', 'max'), fn('mean(', 'mean'), fn('median(', 'median'), fn('sum(', 'sum'), fn('prod(', 'prod'), fn('stdDev(', 'stdDev'), fn('variance(', 'variance')] }],
        TEST: [{ name: 'TEST', items: [] }],
        ANGLE: [{ name: 'ANGLE', items: [ins('°', { t: 'post', v: 'deg' }), ins("'", { t: 'post', v: 'min' }), ins('r', { t: 'post', v: 'rad' }), ins('▸DMS', { t: 'post', v: 'todms' }), fn('R▸Pr(', 'r2pr'), fn('R▸Pθ(', 'r2pt'), fn('P▸Rx(', 'p2rx'), fn('P▸Ry(', 'p2ry')] }],
        'STAT PLOTS': [{ name: 'STAT PLOTS', items: [0, 1, 2].map((j) => ({ label: 'Plot' + (j + 1) + ': ' + (this.plots[j].on ? 'On ' : 'Off ') + this.plots[j].type, act: () => { const p = this.plots[j]; if (!p.on) p.on = true; else { const ty = ['scatter', 'xyline', 'histogram', 'boxplot']; const n = ty.indexOf(p.type) + 1; if (n >= ty.length) { p.on = false; p.type = 'scatter'; } else p.type = ty[n]; } } })).concat([{ label: 'PlotsOff', act: () => this.plots.forEach((p) => { p.on = false; }) }]) }],
        VARS: [{ name: 'VARS', items: ['Xmin', 'Xmax', 'Xscl', 'Ymin', 'Ymax', 'Yscl'].map((n) => ({ label: n, act: () => this.insertTok({ t: 'cst', label: n, val: this.win[n] }) })) }, { name: 'Y-VARS', items: this.Y.map((_, j) => ({ label: 'Y' + ((j + 1) % 10), act: () => this.insertTok({ t: 'cst', label: 'Y' + ((j + 1) % 10), val: this.c.ans }) })) }],
        CATALOG: [{ name: 'CATALOG', items: Object.keys(Eos.FN).filter((k) => !k.startsWith('D_')).map((k) => fn(Eos.FN[k], k)) }]
      };
    }
    openMenu(name) { const m = this.menus()[name]; if (!m) return; this.menu = { name, tabs: m, tab: 0, sel: 0, top: 0 }; }
    menuKey(k) {
      const m = this.menu, items = m.tabs[m.tab].items;
      if (k === 'clear' || k === 'quit') { this.menu = null; return; }
      if (k === 'right' || k === 'left') { m.tab = (m.tab + (k === 'right' ? 1 : m.tabs.length - 1)) % m.tabs.length; m.sel = 0; m.top = 0; return; }
      if (k === 'down') { m.sel = (m.sel + 1) % Math.max(1, items.length); return; }
      if (k === 'up') { m.sel = (m.sel - 1 + items.length) % Math.max(1, items.length); return; }
      let pick = -1;
      if (k === 'enter') pick = m.sel;
      if (/^[1-9]$/.test(k)) pick = Number(k) - 1; if (k === '0') pick = 9;
      if (pick >= 0 && items[pick]) { const it = items[pick]; this.menu = null; it.act(); }
    }
    convert(kind) {
      const c = this.c;
      if (!c.shown && c.toks.length) { this.homeKey('enter'); }
      const r = num(c.ans);
      if (kind === 'frac') { for (let d = 1; d < 10000; d++) { const n = Math.round(r * d); if (Math.abs(n / d - r) < 1e-10) { this.home.push({ text: 'Ans▸Frac', align: 'left' }, { text: d === 1 ? String(n) : n + '/' + d, align: 'right' }); return; } } this.home.push({ text: 'Ans▸Frac', align: 'left' }, { text: this.fmt(r), align: 'right' }); }
      else this.home.push({ text: 'Ans▸Dec', align: 'left' }, { text: this.fmt(r), align: 'right' });
    }
    runStat(kind) {
      const L = this.c.L, xs = L[1], ys = L[2], lines = [];
      const f = (v) => this.fmt(M.clean(v));
      if (['ztest', 'ttest', 'zint', 'tint'].includes(kind)) {
        if (xs.length < 2) fail('INVALID DIM');
        const n = xs.length, mean = xs.reduce((a, b) => a + b, 0) / n, sx = Math.sqrt(xs.reduce((a, b) => a + (b - mean) ** 2, 0) / (n - 1));
        const mu0 = num(this.c.vars.M) || 0;
        if (kind === 'ztest' || kind === 'ttest') {
          const z = (mean - mu0) / (sx / Math.sqrt(n)), p = kind === 'ztest' ? 2 * (1 - ncdf(Math.abs(z))) : 2 * (1 - tcdf1(Math.abs(z), n - 1));
          lines.push(kind === 'ztest' ? 'Z-Test L1' : 'T-Test L1', ' μ≠' + mu0 + ' (μ0 from M)', (kind === 'ztest' ? ' z=' : ' t=') + f(z), ' p=' + f(p), ' x̄=' + f(mean), ' Sx=' + f(sx), ' n=' + n);
        } else {
          const crit = kind === 'zint' ? 1.959963985 : DIST.invT(0.975, n - 1), m = crit * sx / Math.sqrt(n);
          lines.push(kind === 'zint' ? 'ZInterval 95%' : 'TInterval 95%', ' (' + f(mean - m) + ',' + f(mean + m) + ')', ' x̄=' + f(mean), ' Sx=' + f(sx), ' n=' + n);
        }
      } else if (kind === '1') {
        if (!xs.length) fail('INVALID DIM');
        const s = new M.Stats(); xs.forEach((x) => s.add(x)); const v = s.vars(); const so = xs.slice().sort((a, b) => a - b), n = so.length;
        const med = (b) => (b.length % 2 ? b[(b.length - 1) / 2] : (b[b.length / 2 - 1] + b[b.length / 2]) / 2);
        lines.push('1-Var Stats', ' x̄=' + f(v.mx), ' Σx=' + f(v.sumx), ' Σx²=' + f(v.sumx2), ' Sx=' + f(v.Sx), ' σx=' + f(v.sx), ' n=' + n, ' minX=' + f(so[0]), ' Q1=' + f(med(so.slice(0, Math.floor(n / 2)))), ' Med=' + f(med(so)), ' Q3=' + f(med(so.slice(Math.ceil(n / 2)))), ' maxX=' + f(so[n - 1]));
      } else {
        if (xs.length < 2 || xs.length !== ys.length) fail('DIM MISMATCH');
        if (kind === '2') { const s = new M.Stats(); xs.forEach((x, i) => s.add(x, 1, ys[i])); const v = s.vars(); lines.push('2-Var Stats', ' x̄=' + f(v.mx), ' Σx=' + f(v.sumx), ' Σx²=' + f(v.sumx2), ' Sx=' + f(v.Sx), ' σx=' + f(v.sx), ' n=' + v.n, ' ȳ=' + f(v.my), ' Σy=' + f(v.sumy), ' Σy²=' + f(v.sumy2), ' Sy=' + f(v.Sy), ' σy=' + f(v.sy), ' Σxy=' + f(v.sumxy)); }
        else if (['quad', 'cubic', 'quart'].includes(kind)) {
          const deg = { quad: 2, cubic: 3, quart: 4 }[kind]; if (xs.length <= deg) fail('DIM MISMATCH');
          const m = deg + 1, A = Array.from({ length: m }, () => new Array(m + 1).fill(0));
          for (let i = 0; i < xs.length; i++) for (let r = 0; r < m; r++) { for (let c = 0; c < m; c++) A[r][c] += xs[i] ** (r + c); A[r][m] += ys[i] * xs[i] ** r; }
          const co = Pro.linSolve(A).reverse();   // highest power first
          const yb = ys.reduce((a, b) => a + b, 0) / ys.length, pf = (x) => co.reduce((s, c) => s * x + c, 0);
          const R2 = 1 - xs.reduce((s, x, i) => s + (ys[i] - pf(x)) ** 2, 0) / ys.reduce((s, y) => s + (y - yb) ** 2, 0);
          lines.push(kind === 'quad' ? 'QuadReg' : kind === 'cubic' ? 'CubicReg' : 'QuartReg', ' y=' + ['ax²+bx+c', 'ax³+bx²+cx+d', 'ax⁴+…+e'][deg - 2]); co.forEach((c, j) => lines.push(' ' + 'abcde'[j] + '=' + f(c))); lines.push(' R²=' + f(R2));
          this.regEq = (x) => pf(x);
        } else if (kind === 'med') {
          const pts = xs.map((x, i) => ({ x, y: ys[i] })).sort((a, b) => a.x - b.x), n = pts.length, k = Math.round(n / 3);
          const g = [pts.slice(0, k), pts.slice(k, n - k), pts.slice(n - k)], md = (a) => { const s = a.slice().sort((p, q) => p - q); const m = s.length; return m % 2 ? s[(m - 1) / 2] : (s[m / 2 - 1] + s[m / 2]) / 2; };
          const P = g.map((a) => ({ x: md(a.map((p) => p.x)), y: md(a.map((p) => p.y)) }));
          const a = (P[2].y - P[0].y) / (P[2].x - P[0].x), b = (P[0].y - a * P[0].x + P[1].y - a * P[1].x + P[2].y - a * P[2].x) / 3;
          lines.push('Med-Med', ' y=ax+b', ' a=' + f(a), ' b=' + f(b)); this.regEq = (x) => a * x + b;
        } else {
          const kindMap = { lin: 'LIN', linb: 'LIN', LN: 'LN', EXP: 'EXP', PWR: 'PWR' };
          const r = F.regress(xs.map((x, i) => ({ x, y: ys[i] })), kindMap[kind]);
          if (kind === 'lin') lines.push('LinReg', ' y=ax+b', ' a=' + f(r.b), ' b=' + f(r.a), ' r²=' + f(r.r * r.r), ' r=' + f(r.r));
          else if (kind === 'linb') lines.push('LinReg', ' y=a+bx', ' a=' + f(r.a), ' b=' + f(r.b), ' r²=' + f(r.r * r.r), ' r=' + f(r.r));
          else lines.push({ LN: 'LnReg', EXP: 'ExpReg', PWR: 'PwrReg' }[kind], ' y=' + { LN: 'a+b ln x', EXP: 'a*b^x', PWR: 'a*x^b' }[kind], ' a=' + f(r.a), ' b=' + f(r.b), ' r²=' + f(r.r * r.r), ' r=' + f(r.r));
          this.regEq = r.f;
        }
      }
      this.resLines = lines; this.resTop = 0; this.screen = 'result';
    }
    /* ---------- rendering ---------- */
    statusBar() {
      if (!this.color) return;
      this.rect(0, 0, this.W, this.top - 2, [228, 232, 238]);
      const m = this.mode, s = [m.notation, m.fix === null ? 'FLOAT' : 'FIX' + m.fix, 'AUTO', this.c.cxMode === 'REAL' ? 'REAL' : 'a+bi', m.angle, 'MP'].join(' ');
      this.textPx(4, 5, s, [40, 60, 120]);
      if (this.shift) { this.rect(this.W - 30, 3, 26, 12, this.shift === 'alpha' ? [0, 140, 60] : [30, 110, 200]); this.textPx(this.W - 28, 5, this.shift === 'alpha' ? 'A' : '2nd'.slice(0, 3), [255, 255, 255]); }
    }
    render() {
      this.clear();
      if (!this.power) return;
      this.statusBar();
      if (this.err) { const r = Math.floor(this.rows / 2) - 1; this.text(0, r, ('ERROR: ' + this.err).slice(0, this.cols)); this.text(0, r + 2, '1:Quit  (ENTER)'.slice(0, this.cols)); return; }
      if (this.menu) return this.drawMenu();
      switch (this.screen) {
        case 'home': return this.drawHome();
        case 'yeq': return this.drawYeq();
        case 'window': case 'tblset': return this.drawForm();
        case 'graph': return this.drawGraph();
        case 'table': return this.drawTable();
        case 'stated': return this.drawStatEd();
        case 'modeScr': return this.drawMode();
        case 'matedit': return this.drawMat();
        case 'solver': return this.drawSolver();
        case 'tvmsolver': return this.drawTvm();
        case 'result': { const L = this.resLines.slice(this.resTop, this.resTop + this.rows); L.forEach((s, j) => this.text(0, j, s.slice(0, this.cols))); return; }
      }
    }
    drawHome() {
      const c = this.c, rows = this.rows, cols = this.cols;
      const lines = this.home.slice();
      const entry = c.text(c.toks);
      const elines = []; for (let i = 0; i <= entry.length; i += cols) elines.push(entry.slice(i, i + cols));
      if (this.notice) { lines.push({ text: this.notice, align: 'left' }); this.notice = null; }
      const all = lines.concat(elines.map((t) => ({ text: t, align: 'left', entry: true })));
      const view = all.slice(-rows);
      view.forEach((l, j) => { const t = l.text.length > cols ? l.text.slice(0, cols - 1) + '…' : l.text; this.text(l.align === 'right' ? cols - t.length : 0, j, t); });
      // cursor
      const before = c.text(c.toks.slice(0, c.cur)).length, row = view.length - elines.length + Math.floor(before / cols), col = before % cols;
      if (row < rows) this.text(col, row, (entry[before] || ' '), { inv: true });
    }
    drawYeq() {
      const cols = this.cols;
      this.text(0, 0, ' Plot1 Plot2 Plot3'.slice(0, cols));
      const list = this.curEq(), shown = Math.min(list.length, this.rows - 1), top = Math.max(0, this.sel - shown + 1);
      for (let j = 0; j < shown; j++) {
        const i = top + j, y = list[i]; if (!y) break;
        const name = this.eqName(i);
        const fg = this.color ? COLORS[i] : this.ink();
        this.text(0, j + 1, '\\', { fg });
        this.text(1, j + 1, name, { fg });
        const ex = 1 + name.length;
        this.text(ex, j + 1, '=', { inv: y.on, fg: this.color ? [0, 0, 0] : this.ink() });
        const t = this.c.text(y.toks);
        this.text(ex + 1, j + 1, t.slice(0, cols - ex - 1));
        if (i === this.sel) { const cur = this.ycur === undefined ? y.toks.length : this.ycur; const b = this.c.text(y.toks.slice(0, cur)).length; if (ex + 1 + b < cols) this.text(ex + 1 + b, j + 1, t[b] || ' ', { inv: true }); }
      }
    }
    drawForm() {
      const fs = this.formFields();
      this.text(0, 0, this.form.kind === 'window' ? 'WINDOW' : 'TABLE SETUP');
      fs.forEach((f, j) => {
        const cur = j === this.form.i;
        const val = cur && this.form.buf ? this.form.buf : this.fmt(this.formGet(f));
        this.text(1, j + 1, (f + '=' + val).slice(0, this.cols - 1));
        if (cur) this.text(1 + f.length + 1 + (this.form.buf ? this.form.buf.length : 0), j + 1, ' ', { inv: true });
      });
    }
    drawMode() {
      const rows = this.modeRows();
      rows.forEach((opts, r) => {
        let x = 0; const cur = this.modeCur(r);
        opts.forEach((o, j) => { if (x + o.length > this.cols) return; this.text(x, r, o, { inv: j === cur }); x += o.length + 1; });
        if (r === this.msel.row) this.text(this.cols - 1, r, '◂');
      });
    }
    drawMenu() {
      const m = this.menu; let x = 0;
      m.tabs.forEach((t, j) => { this.text(x, 0, t.name.slice(0, 10), { inv: j === m.tab }); x += Math.min(10, t.name.length) + 1; });
      const items = m.tabs[m.tab].items, rows = this.rows - 1;
      const top = Math.max(0, Math.min(m.sel - rows + 1, items.length - rows));
      items.slice(Math.max(0, top), Math.max(0, top) + rows).forEach((it, j) => {
        const i = Math.max(0, top) + j, n = i < 9 ? String(i + 1) : i === 9 ? '0' : String.fromCharCode(56 + i);
        this.text(0, j + 1, n + ':', { inv: i === m.sel }); this.text(2, j + 1, it.label.slice(0, this.cols - 2));
      });
    }
    drawAxes() {
      const w = this.win, axis = this.color ? [0, 0, 0] : this.ink(), a = this.gArea();
      if (this.mode.grid) { const g = this.color ? [200, 200, 200] : this.ink(); for (let x = Math.ceil(w.Xmin / w.Xscl) * w.Xscl; x <= w.Xmax; x += w.Xscl) for (let y = Math.ceil(w.Ymin / w.Yscl) * w.Yscl; y <= w.Ymax; y += w.Yscl) { const [px, py] = this.toPx(x, y); this.px(px, py, g); } }
      const [ox, oy] = this.toPx(0, 0);
      if (oy >= a.y0 && oy < this.H) this.line(0, oy, this.W - 1, oy, axis);
      if (ox >= 0 && ox < this.W) this.line(ox, a.y0, ox, this.H - 1, axis);
      if (w.Xscl > 0 && (w.Xmax - w.Xmin) / w.Xscl < 200) for (let x = Math.ceil(w.Xmin / w.Xscl) * w.Xscl; x <= w.Xmax; x += w.Xscl) { const [px] = this.toPx(x, 0); this.line(px, oy - 2, px, oy + 2, axis); }
      if (w.Yscl > 0 && (w.Ymax - w.Ymin) / w.Yscl < 200) for (let y = Math.ceil(w.Ymin / w.Yscl) * w.Yscl; y <= w.Ymax; y += w.Yscl) { const [, py] = this.toPx(0, y); this.line(ox - 2, py, ox + 2, py, axis); }
    }
    drawPlots() {
      const L = this.c.L;
      this.plots.forEach((p, j) => {
        if (!p.on) return; const col = this.color ? [[0, 0, 255], [255, 0, 0], [0, 140, 0]][j] : this.ink();
        const xs = L[p.x], ys = L[p.y];
        if (p.type === 'scatter' || p.type === 'xyline') {
          let prev = null;
          xs.forEach((x, i) => { if (ys[i] === undefined) return; const [px, py] = this.toPx(x, ys[i]); this.rect(px - 1, py - 1, 3, 3, col); if (p.type === 'xyline' && prev) this.line(prev[0], prev[1], px, py, col); prev = [px, py]; });
        } else if (p.type === 'histogram') {
          const w = this.win; for (let b = w.Xmin; b < w.Xmax; b += w.Xscl) { const cnt = xs.filter((x) => x >= b && x < b + w.Xscl).length; if (!cnt) continue; const [x0, y0] = this.toPx(b, cnt), [x1, y1] = this.toPx(b + w.Xscl, 0); this.line(x0, y0, x1, y0, col); this.line(x0, y0, x0, y1, col); this.line(x1, y0, x1, y1, col); }
        } else if (p.type === 'boxplot' && xs.length) {
          const s = xs.slice().sort((a, b) => a - b), n = s.length, med = (b) => (b.length % 2 ? b[(b.length - 1) / 2] : (b[b.length / 2 - 1] + b[b.length / 2]) / 2);
          const q = [s[0], med(s.slice(0, Math.floor(n / 2))), med(s), med(s.slice(Math.ceil(n / 2))), s[n - 1]].map((v) => this.toPx(v, 0)[0]);
          const yc = this.top + 20 + j * 24;
          this.line(q[0], yc, q[1], yc, col); this.line(q[3], yc, q[4], yc, col);
          for (const xx of [q[1], q[2], q[3]]) this.line(xx, yc - 6, xx, yc + 6, col);
          this.line(q[1], yc - 6, q[3], yc - 6, col); this.line(q[1], yc + 6, q[3], yc + 6, col);
        }
      });
    }
    drawGraph() {
      this.drawAxes(); this.drawPlots();
      if (this.gmode !== 'func') return this.drawGraph2();
      const act = this.activeY(), th = this.color ? 2 : 1;
      const op = this.calcOp;
      if (op && op.done && op.done.shade) { const [a, b] = op.done.shade; for (let px = 0; px < this.W; px++) { const x = this.fromPxX(px); if (x < Math.min(a, b) || x > Math.max(a, b)) continue; const y = this.evalY(op.fi, x); if (!isFinite(y)) continue; const [, py] = this.toPx(x, y), [, p0] = this.toPx(x, 0); this.line(px, py, px, p0, this.color ? [170, 200, 255] : this.ink()); } }
      for (const i of act) {
        const col = this.color ? COLORS[i] : this.ink(); let prev = null;
        for (let px = 0; px < this.W; px += this.win.Xres) {
          const x = this.fromPxX(px), y = this.evalY(i, x);
          if (!isFinite(y)) { prev = null; continue; }
          const [, py] = this.toPx(x, y);
          if (prev && !this.mode.dot && Math.abs(py - prev[1]) < this.H * 2) this.line(prev[0], Math.max(-5, Math.min(this.H + 5, prev[1])), px, Math.max(-5, Math.min(this.H + 5, py)), col, th);
          else this.rect(px, py, th, th, col);
          prev = [px, py];
        }
      }
      const t = this.trace;
      if (t) {
        const { x, y } = this.traceXY();
        if (isFinite(y)) { const [px, py] = this.toPx(x, y); const cc = this.color ? [0, 0, 0] : this.ink(); this.line(px - 4, py, px + 4, py, cc); this.line(px, py - 4, px, py + 4, cc); }
        const bottom = this.rows - 1;
        if (t.fi >= 0) this.text(0, 0, ('Y' + ((t.fi + 1) % 10) + '=' + this.c.text(this.Y[t.fi].toks)).slice(0, this.cols), { fg: this.color ? COLORS[t.fi] : this.ink() });
        if (op && op.done) {
          const d = op.done;
          if (d.v !== undefined) this.text(0, bottom, (d.label + '=' + this.fmt(d.v)).slice(0, this.cols));
          else { this.text(0, bottom - 1, d.label || ''); this.text(0, bottom, ('X=' + this.fmt(d.x) + ' Y=' + this.fmt(d.y)).slice(0, this.cols)); }
        } else {
          if (op) this.text(0, bottom - 1, (op.prompt + (this.typedX ? this.typedX : '')).slice(0, this.cols));
          this.text(0, bottom, ('X=' + this.fmt(x) + '  Y=' + (isFinite(y) ? this.fmt(y) : '')).slice(0, this.cols));
        }
      }
    }
    drawTable() {
      if (this.gmode !== 'func') return this.drawTable2();
      const act = this.activeY(), v = this.tview, cw = Math.floor(this.cols / 3);
      const cols = [{ name: 'X', f: (x) => x }].concat(act.slice(v.col, v.col + 2).map((i) => ({ name: 'Y' + ((i + 1) % 10), f: (x) => this.evalY(i, x), i })));
      cols.forEach((c, j) => this.text(j * cw + 1, 0, c.name, { fg: this.color && c.i !== undefined ? COLORS[c.i] : this.ink() }));
      const gl = this.color ? [150, 150, 150] : this.ink();
      this.line(0, this.top + this.ch - 1, this.W - 1, this.top + this.ch - 1, gl);
      for (let j = 1; j < 3; j++) this.line(j * cw * this.cw - 2, this.top, j * cw * this.cw - 2, this.H - 1, gl);
      for (let r = 0; r < this.tRows(); r++) {
        const x = M.clean(this.tbl.start + (v.top + r) * this.tbl.step);
        cols.forEach((c, j) => { const y = c.f(x); const s = isFinite(y) ? this.c.fmtTextShort(y) : 'ERROR'; this.text(j * cw, r + 1, s.slice(0, cw - 1), { inv: j === 0 && r === v.row }); });
      }
      const x = M.clean(this.tbl.start + (v.top + v.row) * this.tbl.step);
      this.text(0, this.rows - 1, ('X=' + this.fmt(x)).slice(0, this.cols));
    }
    drawStatEd() {
      const s = this.sed, cw = Math.floor(this.cols / 3), first = Math.max(0, s.col - 2), L = this.c.L;
      for (let j = 0; j < 3; j++) this.text(j * cw + 1, 0, 'L' + (first + j + 1));
      const rows = this.rows - 2, top = Math.max(0, s.row - rows + 1);
      for (let r = 0; r < rows; r++) for (let j = 0; j < 3; j++) {
        const list = L[first + j + 1], v = list[top + r];
        const txt = v === undefined ? (top + r === list.length ? '-----' : '') : this.c.fmtTextShort(v);
        this.text(j * cw, r + 1, txt.slice(0, cw - 1), { inv: first + j === s.col && top + r === s.row });
      }
      const cv = L[s.col + 1][s.row];
      this.text(0, this.rows - 1, ('L' + (s.col + 1) + '(' + (s.row + 1) + ')=' + (s.buf || (cv === undefined ? '' : this.fmt(cv)))).slice(0, this.cols));
    }
  }

  /* ---------- Phase 5 round 2: graph modes, ZBox, matrix editor, Solver, Finance ---------- */
  const P = Ti84.prototype;
  P.evalEq = function (list, i, v, extra) {
    const c = this.c, save = c.xBind; c.xBind = v; if (extra) c.seqPrev = extra;
    try { const r = num(c.evaluate(list[i].toks)); return typeof r === 'number' && isFinite(r) ? r : NaN; } catch (e) { return NaN; } finally { c.xBind = save; }
  };
  P.activeEq = function () {
    const L = this.curEq();
    if (this.gmode === 'par') { const out = []; for (let i = 0; i < L.length; i += 2) if (L[i].on && L[i].toks.length && L[i + 1].toks.length) out.push(i); return out; }
    return L.map((_, i) => i).filter((i) => L[i].on && L[i].toks.length);
  };
  P.seqVals = function (i) {     // u(n) for n = nMin … nMax (recursive terms use u(n−1))
    const L = this.EQ.seq, w = this.win, out = []; let prev = Number(L[i].init) || 0;
    for (let n = w.nMin; n <= w.nMax && out.length < 1000; n++) {
      const v = n === w.nMin && L[i].toks.some((t) => t.t === 'useq') ? prev : this.evalEq(L, i, n, prev);
      out.push([n, v]); prev = v;
    }
    return out;
  };
  P.pointsFor = function (i) {   // [param, x, y] samples for the current mode
    const w = this.win, L = this.curEq(), pts = [];
    if (this.gmode === 'par') { for (let t = w.Tmin, k = 0; t <= w.Tmax + 1e-12 && k < 4000; t += w.Tstep, k++) pts.push([t, this.evalEq(L, i, t), this.evalEq(L, i + 1, t)]); }
    else if (this.gmode === 'pol') { for (let t = w.θmin, k = 0; t <= w.θmax + 1e-12 && k < 4000; t += w.θstep, k++) { const r = this.evalEq(L, i, t), a = M.toRad(t, this.c.angle); pts.push([t, r * Math.cos(a), r * Math.sin(a), r]); } }
    else for (const [n, v] of this.seqVals(i)) pts.push([n, n, v]);
    return pts;
  };
  P.drawGraph2 = function () {
    const act = this.activeEq(), th = this.color ? 2 : 1;
    for (const i of act) {
      const col = this.color ? COLORS[i % 10] : this.ink(); let prev = null;
      for (const p of this.pointsFor(i)) {
        if (!isFinite(p[1]) || !isFinite(p[2])) { prev = null; continue; }
        const [px, py] = this.toPx(p[1], p[2]);
        if (this.gmode === 'seq') this.rect(px - 1, py - 1, 3, 3, col);
        else if (prev && !this.mode.dot) this.line(prev[0], prev[1], px, py, col, th); else this.rect(px, py, th, th, col);
        prev = [px, py];
      }
    }
    const t = this.trace;
    if (t && t.fi >= 0) {
      const pts = this.pointsFor(t.fi); t.k = Math.max(0, Math.min(pts.length - 1, t.k)); const p = pts[t.k];
      if (p && isFinite(p[2])) { const [px, py] = this.toPx(p[1], p[2]), cc = this.color ? [0, 0, 0] : this.ink(); this.line(px - 4, py, px + 4, py, cc); this.line(px, py - 4, px, py + 4, cc); }
      const b = this.rows - 1, name = this.eqName(t.fi), pn = { par: 'T', pol: 'θ', seq: 'n' }[this.gmode];
      this.text(0, 0, (name + '=' + this.c.text(this.curEq()[t.fi].toks)).slice(0, this.cols), { fg: this.color ? COLORS[t.fi % 10] : this.ink() });
      if (p) { this.text(0, b - 1, (pn + '=' + this.fmt(M.clean(p[0]))).slice(0, this.cols)); this.text(0, b, (this.gmode === 'pol' ? 'r=' + this.fmt(M.clean(p[3])) + ' ' : '') .concat('X=' + this.fmt(M.clean(p[1])) + ' Y=' + this.fmt(M.clean(p[2]))).slice(0, this.cols)); }
    }
    if (this.zbox) this.drawZbox();
  };
  P.traceKey2 = function (k) {
    const t = this.trace;
    if (k === 'left' || k === 'right') { t.k += k === 'left' ? -1 : 1; return; }
    if (k === 'up' || k === 'down') { const act = this.activeEq(); if (!act.length) return; const j = act.indexOf(t.fi); t.fi = act[(j + (k === 'down' ? 1 : act.length - 1)) % act.length]; return; }
    if (k === 'clear') this.trace = null;
  };
  P.drawTable2 = function () {
    const act = this.activeEq().slice(0, 2), cw = Math.floor(this.cols / 3), v = this.tview;
    const pn = { par: 'T', pol: 'θ', seq: 'n' }[this.gmode];
    const heads = [pn].concat(this.gmode === 'par' ? act.length ? [this.eqName(act[0]), this.eqName(act[0] + 1)] : [] : act.map((i) => this.eqName(i)));
    heads.slice(0, 3).forEach((h, j) => this.text(j * cw + 1, 0, h));
    for (let r = 0; r < this.tRows(); r++) {
      const x = M.clean(this.tbl.start + (v.top + r) * this.tbl.step);
      const vals = [x];
      if (this.gmode === 'par' && act.length) vals.push(this.evalEq(this.EQ.par, act[0], x), this.evalEq(this.EQ.par, act[0] + 1, x));
      else if (this.gmode === 'seq') for (const i of act) { const s = this.seqVals(i).find((q) => q[0] === x); vals.push(s ? s[1] : NaN); }
      else for (const i of act) vals.push(this.evalEq(this.curEq(), i, x));
      vals.slice(0, 3).forEach((y, j) => this.text(j * cw, r + 1, (isFinite(y) ? this.c.fmtTextShort(y) : '').slice(0, cw - 1), { inv: j === 0 && r === v.row }));
    }
  };
  /* ZBox: move the free cursor, ENTER for each corner */
  P.zboxKey = function (k) {
    const z = this.zbox, step = this.color ? 4 : 1;
    if (k === 'left') z.px -= step; else if (k === 'right') z.px += step; else if (k === 'up') z.py -= step; else if (k === 'down') z.py += step;
    else if (k === 'clear') { this.zbox = null; return; }
    else if (k === 'enter') {
      if (z.stage === 0) { z.c1 = [z.px, z.py]; z.stage = 1; return; }
      const xa = this.fromPxX(z.c1[0]), xb = this.fromPxX(z.px), a = this.gArea(), w = this.win;
      const yOf = (py) => w.Ymax - (py - a.y0) / (a.h - 1) * (w.Ymax - w.Ymin), ya = yOf(z.c1[1]), yb = yOf(z.py);
      if (xa === xb || ya === yb) return;
      Object.assign(w, { Xmin: Math.min(xa, xb), Xmax: Math.max(xa, xb), Ymin: Math.min(ya, yb), Ymax: Math.max(ya, yb) });
      this.zbox = null; return;
    }
    z.px = Math.max(0, Math.min(this.W - 1, z.px)); z.py = Math.max(this.top, Math.min(this.H - 1, z.py));
  };
  P.drawZbox = function () {
    const z = this.zbox, c = this.color ? [0, 0, 0] : this.ink();
    this.line(z.px - 3, z.py, z.px + 3, z.py, c); this.line(z.px, z.py - 3, z.px, z.py + 3, c);
    if (z.c1) { const [x0, y0] = z.c1; this.line(x0, y0, z.px, y0, c); this.line(x0, z.py, z.px, z.py, c); this.line(x0, y0, x0, z.py, c); this.line(z.px, y0, z.px, z.py, c); }
    const a = this.gArea(), w = this.win, y = w.Ymax - (z.py - a.y0) / (a.h - 1) * (w.Ymax - w.Ymin);
    this.text(0, this.rows - 1, ('X=' + this.fmt(M.clean(this.fromPxX(z.px))) + ' Y=' + this.fmt(M.clean(y))).slice(0, this.cols));
  };
  const drawGraphFunc = P.drawGraph;
  P.drawGraph = function () { drawGraphFunc.call(this); if (this.gmode === 'func' && this.zbox) this.drawZbox(); };
  /* matrix editor */
  P.matKey = function (k) {
    const e = this.med, m = this.c.mats[e.name];
    if (k === 'quit' || k === 'clear' && !e.buf) { this.screen = 'home'; return; }
    if (/^[0-9.]$/.test(k)) { e.buf += k; return; }
    if (k === 'neg') { e.buf += '-'; return; }
    if (k === 'del') { e.buf = e.buf.slice(0, -1); return; }
    if (e.step === 'dim') {
      if (k === 'enter' || k === 'right' || k === 'down') {
        const v = Number(e.buf || (e.i === 0 ? m.r : m.c)); if (!Number.isInteger(v) || v < 1 || v > 10) fail('INVALID DIM');
        if (e.i === 0) { e.r = v; e.i = 1; e.buf = ''; return; }
        const nm = new Pro.Mat(e.r, v); for (let i = 0; i < e.r; i++) for (let j = 0; j < v; j++) nm.a[i][j] = m.a[i]?.[j] ?? 0;
        this.c.mats[e.name] = nm; e.step = 'cells'; e.i = 0; e.buf = ''; return;
      }
      return;
    }
    const n = m.r * m.c;
    if (k === 'enter' || k === 'right' || k === 'down' || k === 'left' || k === 'up') {
      if (e.buf !== '') { const v = num(this.c.evaluate(this.parseText(e.buf))); m.a[Math.floor(e.i / m.c)][e.i % m.c] = v; e.buf = ''; }
      const d = k === 'left' ? -1 : k === 'up' ? -m.c : k === 'down' ? m.c : 1;
      e.i = Math.max(0, Math.min(n - 1, e.i + d));
    }
  };
  P.drawMat = function () {
    const e = this.med, m = this.c.mats[e.name];
    if (e.step === 'dim') { this.text(0, 0, ('MATRIX[' + e.name + '] ' + (e.i === 0 ? (e.buf || m.r) + ' ×' + m.c : (e.r) + ' ×' + (e.buf || m.c))).slice(0, this.cols)); this.text(0, 2, 'rows, cols: ENTER'.slice(0, this.cols)); return; }
    this.text(0, 0, ('MATRIX[' + e.name + '] ' + m.r + '×' + m.c).slice(0, this.cols));
    const cw = Math.max(4, Math.floor(this.cols / Math.min(m.c, 3)));
    const r0 = Math.max(0, Math.floor(e.i / m.c) - (this.rows - 3)), c0 = Math.max(0, e.i % m.c - 2);
    for (let i = r0; i < Math.min(m.r, r0 + this.rows - 2); i++) for (let j = c0; j < Math.min(m.c, c0 + 3); j++)
      this.text((j - c0) * cw, i - r0 + 1, this.c.fmtTextShort(m.a[i][j]).slice(0, cw - 1), { inv: i * m.c + j === e.i });
    const i = Math.floor(e.i / m.c), j = e.i % m.c;
    this.text(0, this.rows - 1, (e.name + '(' + (i + 1) + ',' + (j + 1) + ')=' + (e.buf || this.fmt(m.a[i][j]))).slice(0, this.cols));
  };
  /* equation Solver: 0 = expression; pick a variable and press SOLVE (ALPHA ENTER) */
  P.solverVars = function () { return [...new Set(this.solver.toks.filter((t) => t.t === 'var' || t.t === 'xv').map((t) => (t.t === 'xv' ? 'X' : t.v)))]; };
  P.solverKey = function (k) {
    const S = this.solver;
    if (S.step === 'eq') {
      if (k === 'enter') { if (!S.toks.length) return; S.step = 'vars'; S.sel = 0; S.buf = ''; return; }
      if (k === 'clear') { S.toks = []; return; }
      if (k === 'del') { S.toks.pop(); return; }
      const t = this.tokFor(k); if (t) S.toks.push(t); return;
    }
    const vars = this.solverVars(), name = vars[S.sel];
    const val = (nm) => (nm === 'X' ? num(this.c.vars.X ?? 0) : num(this.c.vars[nm] ?? 0));
    const setv = (nm, v) => { this.c.vars[nm] = v; };
    if (/^[0-9.]$/.test(k)) { S.buf += k; return; }
    if (k === 'neg') { S.buf += '-'; return; }
    if (k === 'up' && S.sel === 0) { S.step = 'eq'; return; }
    if (k === 'up' || k === 'down' || k === 'enter') { if (S.buf !== '') { setv(name, Number(S.buf)); S.buf = ''; } if (k !== 'enter') S.sel = Math.max(0, Math.min(vars.length - 1, S.sel + (k === 'down' ? 1 : -1))); S.solved = null; return; }
    if (k === 'solvekey') {
      if (S.buf !== '') { setv(name, Number(S.buf)); S.buf = ''; }
      const f = (x) => { const save = this.c.vars[name], sx = this.c.xBind; this.c.vars[name] = x; if (name === 'X') this.c.xBind = x; try { return num(this.c.evaluate(S.toks)); } finally { this.c.vars[name] = save; this.c.xBind = sx; } };
      const r = Pro.solve(f, val(name)); setv(name, r); S.solved = { name, lr: f(r) };
    }
  };
  P.drawSolver = function () {
    const S = this.solver;
    if (S.step === 'eq') { this.text(0, 0, 'EQUATION SOLVER'); this.text(0, 1, ('0=' + this.c.text(S.toks)).slice(0, this.cols)); this.text(0, 3, 'ENTER when done'.slice(0, this.cols)); return; }
    this.text(0, 0, ('0=' + this.c.text(S.toks)).slice(0, this.cols));
    this.solverVars().forEach((nm, j) => { const v = j === S.sel && S.buf ? S.buf : this.fmt(num(this.c.vars[nm] ?? 0)); this.text(0, j + 1, ((S.solved && S.solved.name === nm ? '▪' : ' ') + nm + '=' + v).slice(0, this.cols), { inv: false }); if (j === S.sel) this.text(1, j + 1, nm, { inv: true }); });
    if (S.solved) this.text(0, this.rows - 1, ('left-rt=' + this.fmt(M.clean(S.solved.lr))).slice(0, this.cols));
    else this.text(0, this.rows - 1, 'ALPHA ENTER = SOLVE'.slice(0, this.cols));
  };
  /* TVM Solver */
  const TVMF = [['N', 'N'], ['I%', 'IY'], ['PV', 'PV'], ['PMT', 'PMT'], ['FV', 'FV'], ['P/Y', 'PY'], ['C/Y', 'CY'], ['PMT:', 'BGN']];
  P.tvmKey = function (k) {
    const T = this.tvm, e = this.tv, [, key] = TVMF[e.i];
    if (/^[0-9.]$/.test(k)) { e.buf += k; return; }
    if (k === 'neg') { e.buf += '-'; return; }
    if (k === 'clear') { e.buf = ''; return; }
    if (key === 'BGN' && (k === 'left' || k === 'right' || k === 'enter')) { T.BGN = k === 'right' ? true : k === 'left' ? false : !T.BGN; return; }
    const commit = () => { if (e.buf !== '') { const v = Number(e.buf); if (!isFinite(v)) fail('SYNTAX'); T[key] = v; if (key === 'PY') T.CY = v; e.buf = ''; } };
    if (k === 'up' || k === 'down' || k === 'enter') { commit(); e.i = Math.max(0, Math.min(TVMF.length - 1, e.i + (k === 'up' ? -1 : 1))); return; }
    if (k === 'solvekey' && ['N', 'IY', 'PV', 'PMT', 'FV'].includes(key)) { commit(); T[key] = F.tvm(key, T); e.solved = key; }
  };
  P.drawTvm = function () {
    const T = this.tvm, e = this.tv;
    TVMF.forEach(([lab, key], j) => {
      if (j >= this.rows) return;
      if (key === 'BGN') { this.text(0, j, 'PMT:'); this.text(5, j, 'END', { inv: !T.BGN }); this.text(9, j, 'BEGIN', { inv: T.BGN }); if (j === e.i) this.text(this.cols - 1, j, '◂'); return; }
      const val = j === e.i && e.buf ? e.buf : this.fmt(M.clean(T[key]));
      this.text(0, j, ((e.solved === key ? '▪' : '') + lab + '=' + val).slice(0, this.cols));
      if (j === e.i) this.text(this.cols - 1, j, '◂');
    });
  };
  /* matrix literals [[1,2][3,4]], u(n−1), Finance functions */
  const primBase = Calc84.prototype.primaryExt;
  Calc84.prototype.primaryExt = function (t, ctx) {
    if (t.t === 'useq') return this.seqPrev ?? 0;
    if (t.t === 'fn' && /^F_t/.test(t.v)) return Ti84.finFn.call(this.owner, t.v.slice(2), []);
    if (t.t === '[') {
      const rows = [];
      for (;;) {
        const k = ctx.next(); if (!k) fail('SYNTAX');
        if (k.t === ']') break;
        if (k.t !== '[') fail('SYNTAX');
        const row = []; for (;;) { row.push(num(ctx.sum())); const z = ctx.next(); if (!z || z.t === ']') break; if (z.t !== ',') fail('SYNTAX'); }
        rows.push(row);
      }
      if (!rows.length || rows.some((r) => r.length !== rows[0].length)) fail('INVALID DIM');
      return new Pro.Mat(rows.length, rows[0].length, rows);
    }
    return primBase.call(this, t, ctx);
  };
  Object.assign(Eos.FN, { F_tPMT: 'tvm_Pmt', F_tIY: 'tvm_I%', F_tPV: 'tvm_PV', F_tN: 'tvm_N', F_tFV: 'tvm_FV', F_npv: 'npv(', F_irr: 'irr(', F_bal: 'bal(', F_sprn: 'ΣPrn(', F_sint: 'ΣInt(', F_nom: '▸Nom(', F_eff: '▸Eff(', F_dbd: 'dbd(' });
  const finFn = function (f, a) {
    const T = this.tvm, n = (x) => num(x), L = (x) => (x instanceof Lst ? x.a : [n(x)]);
    switch (f) {
      case 'tPMT': case 'tIY': case 'tPV': case 'tN': case 'tFV': { const key = { tPMT: 'PMT', tIY: 'IY', tPV: 'PV', tN: 'N', tFV: 'FV' }[f]; return F.tvm(key, T); }
      case 'npv': { const flows = L(a[2]), fr = a[3] ? L(a[3]) : flows.map(() => 1); return F.npv({ CF0: n(a[1]), list: flows.map((v, i) => ({ v, f: fr[i] })) }, n(a[0])); }
      case 'irr': { const flows = L(a[1]), fr = a[2] ? L(a[2]) : flows.map(() => 1); return F.irr({ CF0: n(a[0]), list: flows.map((v, i) => ({ v, f: fr[i] })) }); }
      case 'bal': return F.amort(T, 1, n(a[0]), null).BAL;
      case 'sprn': return F.amort(T, n(a[0]), n(a[1]), null).PRN;
      case 'sint': return F.amort(T, n(a[0]), n(a[1]), null).INT;
      case 'nom': return 100 * n(a[1]) * (Math.pow(1 + n(a[0]) / 100, 1 / n(a[1])) - 1);
      case 'eff': return 100 * (Math.pow(1 + n(a[0]) / (100 * n(a[1])), n(a[1])) - 1);
      case 'dbd': { const pd = (x) => { const s = n(x).toFixed(4), [ip, fp] = s.split('.'); const yy = Number(fp.slice(2)); let m = Number(ip), d = Number(fp.slice(0, 2)); return F.parseDate(Number(m + '.' + String(d).padStart(2, '0') + String(yy).padStart(2, '0')), 'US'); }; return F.days(pd(a[0]), pd(a[1]), 'ACT'); }
    }
  };
  const tiCtor = Ti84;
  void tiCtor;

  /* ---------- Phase 6: tests, TI-BASIC programs, DRAW, Evo home ---------- */
  const REL = ['=', '≠', '<', '>', '≤', '≥'];
  const calcEval = Calc84.prototype.evaluate;
  Calc84.prototype.evaluate = function (toks) {
    const split = (ops) => { let d = 0; for (let i = toks.length - 1; i >= 0; i--) { const t = toks[i]; if (t.t === ')' || t.t === '}' || t.t === ']') d++; else if (t.t === '(' || t.t === '{' || t.t === '[' || t.t === 'fn') d--; else if (d === 0 && t.t === 'op' && ops.includes(t.v)) return i; } return -1; };
    if (!toks.some((t) => t.t === 'stoarrow')) {
      let i = split(['or', 'xor']);
      if (i < 0) i = split(['and']);
      if (i > 0) { const a = num(this.evaluate(toks.slice(0, i))) !== 0, b = num(this.evaluate(toks.slice(i + 1))) !== 0, op = toks[i].v; return (op === 'and' ? a && b : op === 'or' ? a || b : a !== b) ? 1 : 0; }
      i = split(REL);
      if (i > 0) { const a = this.evaluate(toks.slice(0, i)), b = this.evaluate(toks.slice(i + 1)), op = toks[i].v;
        if (a instanceof Lst || b instanceof Lst) { const n = (a instanceof Lst ? a : b).a.length, ga = (k) => (a instanceof Lst ? a.a[k] : num(a)), gb = (k) => (b instanceof Lst ? b.a[k] : num(b)); return new Lst(Array.from({ length: n }, (_, k) => cmp(ga(k), gb(k), op))); }
        return cmp(num(a), num(b), op); }
    }
    return calcEval.call(this, toks);
  };
  function cmp(x, y, op) { const eq = Math.abs(x - y) <= 1e-12 * Math.max(1, Math.abs(x), Math.abs(y)); return (op === '=' ? eq : op === '≠' ? !eq : op === '<' ? x < y && !eq : op === '>' ? x > y && !eq : op === '≤' ? x < y || eq : x > y || eq) ? 1 : 0; }
  const fnBase84 = Calc84.prototype.fnExt;
  Calc84.prototype.fnExt = function (f, a, ctx) { if (f === 'not') return num(a[0]) === 0 ? 1 : 0; return fnBase84.call(this, f, a, ctx); };
  Object.assign(Eos.FN, { 'C_Output(': 'Output(', 'C_For(': 'For(', 'C_IS>(': 'IS>(', 'C_DS<(': 'DS<(', 'C_Menu(': 'Menu(', 'C_Line(': 'Line(', 'C_Circle(': 'Circle(', 'C_Text(': 'Text(', 'C_Pt-On(': 'Pt-On(', 'C_Pt-Off(': 'Pt-Off(', 'C_randInt(': 'randInt(' });
  const CMDS = ['If ', 'Then', 'Else', 'For(', 'While ', 'Repeat ', 'End', 'Pause ', 'Lbl ', 'Goto ', 'IS>(', 'DS<(', 'Menu(', 'Return', 'Stop', 'DelVar ', 'Input ', 'Prompt ', 'Disp ', 'DispGraph', 'DispTable', 'Output(', 'getKey', 'ClrHome', 'ClrDraw', 'Line(', 'Horizontal ', 'Vertical ', 'Circle(', 'Text(', 'Pt-On(', 'Pt-Off(', 'DrawF '];
  const KEYCODE = { 'y=': 11, window: 12, zoom: 13, trace: 14, graph: 15, '2nd': 21, mode: 22, del: 23, left: 24, up: 25, right: 26, down: 34, g: 31, xt: 32, stat: 33, math: 41, apps: 42, prgm: 43, vars: 44, clear: 45, inv: 51, sin: 52, cos: 53, tan: 54, '^': 55, sq: 61, ',': 62, '(': 63, ')': 64, '/': 65, log: 71, 7: 72, 8: 73, 9: 74, '*': 75, ln: 81, 4: 82, 5: 83, 6: 84, '-': 85, sto: 91, 1: 92, 2: 93, 3: 94, '+': 95, 0: 102, '.': 103, neg: 104, enter: 105 };
  const pressBase = P.press, keyBase = P.key, renderBase = P.render, navBase = P.navKey, tokForBase = P.tokFor, menusBase = P.menus;
  P.tokFor = function (k) {
    if (k === 'quote') return { t: 'quote' };
    if (k === 'colon') return { t: 'colon' };
    if (k.startsWith('R:')) return { t: 'op', v: k.slice(2) };
    if (k === 'space') return { t: 'quote', space: true };
    return tokForBase.call(this, k);
  };
  P.menus = function () {
    const m = menusBase.call(this);
    const ins = (label, tok) => ({ label, act: () => this.insertTok(tok) });
    m.TEST = [{ name: 'TEST', items: REL.map((r) => ins(r, { t: 'op', v: r })) }, { name: 'LOGIC', items: [ins('and', { t: 'op', v: 'and' }), ins('or', { t: 'op', v: 'or' }), ins('xor', { t: 'op', v: 'xor' }), ins('not(', { t: 'fn', v: 'not' })] }];
    const names = Object.keys(this.progs).sort();
    const cmd = (c) => ins(c.trim(), { t: 'cmd', v: c });
    if (this.screen === 'pedit') m.PRGM = [{ name: 'CTL', items: CMDS.slice(0, 16).map(cmd) }, { name: 'I/O', items: CMDS.slice(16, 24).map(cmd) }, { name: 'EXEC', items: names.map((n) => ins(n, { t: 'prgm', v: n })) }];
    else m.PRGM = [{ name: 'EXEC', items: names.map((n) => ({ label: n, act: () => { this.screen = 'home'; this.insertTok({ t: 'prgm', v: n }); } })) }, { name: 'EDIT', items: names.map((n) => ({ label: n, act: () => this.openEditor(n) })) }, { name: 'NEW', items: [{ label: 'Create New', act: () => { this.screen = 'pname'; this.pname = ''; } }] }];
    m.DRAW = [{ name: 'DRAW', items: ['ClrDraw', 'Line(', 'Horizontal ', 'Vertical ', 'Circle(', 'Text(', 'DrawF '].map(cmd) }, { name: 'POINTS', items: ['Pt-On(', 'Pt-Off('].map(cmd) }];
    return m;
  };
  P.navKey = function (k) {
    if (k === 'prgm') return this.openMenu('PRGM');
    if (k === 'draw') return this.openMenu('DRAW');
    if (k === 'test') return this.openMenu('TEST');
    if (k === 'home' && this.model === 'evo') { this.screen = 'evohome'; this.evoSel = this.evoSel || 0; return; }
    if (this.screen === 'pedit' && k === 'quit') { this.screen = 'home'; return; }
    return navBase.call(this, k);
  };
  P.openEditor = function (n) { this.screen = 'pedit'; this.ped = { name: n, line: 0, pos: 0, top: 0 }; if (!this.progs[n].length) this.progs[n].push([]); };
  P.key = function (k) {
    if (this.run && this.run.wait) return this.runKey(k);
    if (this.run && !this.run.wait) { if (k === 'on') { this.stopRun('ERR:BREAK'); } return; }
    if (!this.menu) {
      if (this.screen === 'pname') return this.pnameKey(k);
      if (this.screen === 'pedit' && !['prgm', 'test', 'draw', 'quit', 'math', 'vars', 'list', 'distr', 'matrix', 'angle', 'catalog', 'apps'].includes(k)) return this.peditKey(k);
      if (this.screen === 'evohome' && !['quit', 'home'].includes(k)) return this.evoKey(k);
      if (this.screen === 'home' && k === 'enter' && this.c.toks.length === 1 && this.c.toks[0].t === 'prgm') { const n = this.c.toks[0].v; this.home.push({ text: 'prgm' + n, align: 'left' }); this.c.toks = []; this.c.cur = 0; return this.startProgram(n); }
    }
    return keyBase.call(this, k);
  };
  Object.defineProperty(P, 'progs', { get() { if (!Object.prototype.hasOwnProperty.call(this, '_progs')) this._progs = {}; return this._progs; }, set(v) { this._progs = v; }, configurable: true });
  P.pnameKey = function (k) {
    if (k.startsWith('L:') && this.pname.length < 8) { this.pname += k.slice(2); return; }
    if (/^[0-9]$/.test(k) && this.pname.length && this.pname.length < 8) { this.pname += k; return; }
    if (k === 'del') { this.pname = this.pname.slice(0, -1); return; }
    if (k === 'enter' && this.pname) { if (!this.progs[this.pname]) this.progs[this.pname] = [[]]; this.openEditor(this.pname); return; }
    if (k === 'clear' || k === 'quit') this.screen = 'home';
  };
  P.peditKey = function (k) {
    const e = this.ped, L = this.progs[e.name], line = L[e.line];
    if (k === 'enter') { L.splice(e.line + 1, 0, line.splice(e.pos)); e.line++; e.pos = 0; return; }
    if (k === 'down') { e.line = Math.min(L.length - 1, e.line + 1); e.pos = Math.min(e.pos, L[e.line].length); return; }
    if (k === 'up') { e.line = Math.max(0, e.line - 1); e.pos = Math.min(e.pos, L[e.line].length); return; }
    if (k === 'left') { if (e.pos > 0) e.pos--; return; }
    if (k === 'right') { if (e.pos < line.length) e.pos++; return; }
    if (k === 'clear') { L[e.line] = []; e.pos = 0; return; }
    if (k === 'del') { if (e.pos < line.length) line.splice(e.pos, 1); else if (e.line + 1 < L.length) { L[e.line] = line.concat(L[e.line + 1]); L.splice(e.line + 1, 1); } else if (!line.length && L.length > 1) { L.splice(e.line, 1); e.line = Math.max(0, e.line - 1); e.pos = L[e.line].length; } return; }
    const t = this.tokFor(k); if (t) { line.splice(e.pos, 0, t); e.pos++; }
  };
  const insertBase = P.insertTok;
  P.insertTok = function (tok) {
    if (this.screen === 'pedit') { const e = this.ped, line = this.progs[e.name][e.line]; line.splice(e.pos, 0, tok); e.pos++; return; }
    return insertBase.call(this, tok);
  };
  /* token text for programs */
  P.ttext = function (toks) {
    return toks.map((t) => (t.t === 'cmd' ? t.v : t.t === 'prgm' ? 'prgm' + t.v : t.t === 'quote' ? (t.space ? ' ' : '"') : t.t === 'colon' ? ':' : this.c.text([t]))).join('');
  };
  /* ---------- interpreter ---------- */
  P.splitArgs = function (toks) {   // top-level comma split; strings stay raw
    const out = [[]]; let d = 0, q = false;
    for (const t of toks) {
      if (t.t === 'quote' && !t.space) q = !q;
      if (!q) { if (t.t === '(' || t.t === '{' || t.t === '[' || (t.t === 'fn')) d++; if (t.t === ')' || t.t === '}' || t.t === ']') d--; }
      if (!q && d === 0 && t.t === ',') out.push([]); else out[out.length - 1].push(t);
    }
    if (out.length && out[out.length - 1].length && out[out.length - 1][out[out.length - 1].length - 1].t === ')' && d < 0) out[out.length - 1].pop();
    return out;
  };
  P.argVal = function (toks) {
    if (toks.length && toks[0].t === 'quote' && !toks[0].space) { let e = toks.length; if (toks[e - 1].t === 'quote' && e > 1) e--; return this.ttext(toks.slice(1, e)); }
    return this.c.evaluate(toks);
  };
  P.flatten = function (name) {   // program lines, splitting on ':'
    const out = [];
    for (const line of this.progs[name] || []) { let cur = []; for (const t of line) { if (t.t === 'colon') { out.push(cur); cur = []; } else cur.push(t); } out.push(cur); }
    return out;
  };
  P.startProgram = function (name) {
    if (!this.progs[name]) fail('UNDEFINED');
    this.run = { name, lines: this.flatten(name), pc: 0, blocks: [], calls: [], wait: null, out: null };
    this.screen = 'home'; this.c.shown = true;
    this.runSteps();
  };
  P.stopRun = function (msg) { if (msg) this.home.push({ text: msg, align: 'left' }); else this.home.push({ text: 'Done', align: 'right' }); this.run = null; this.running = false; this.screen = this.screen === 'graph' && !msg ? 'graph' : this.screen; };
  P.tick = function () { if (this.run && !this.run.wait) { try { this.runSteps(); } catch (e) { this.err = e.message || 'ERROR'; this.run = null; } this.render(); } return !!(this.run && !this.run.wait); };
  P.runSteps = function (budget = 4000) {
    const R = this.run;
    try {
      for (let n = 0; n < budget; n++) {
        if (!this.run || R.wait) return;
        if (R.pc >= R.lines.length) { if (R.calls.length) { const c = R.calls.pop(); Object.assign(R, c); continue; } this.stopRun(); return; }
        this.execLine(R.lines[R.pc++]);
      }
      this.running = true;
    } catch (e) {
      if (e instanceof Eos.EosError || e instanceof M.SciError || e instanceof F.FinError) { this.run = null; this.running = false; this.err = e.message; }
      else throw e;
    }
  };
  P.skipBlock = function (toElse) {   // skip to matching End (or Else)
    const R = this.run; let depth = 0;
    while (R.pc < R.lines.length) {
      const l = R.lines[R.pc++], c = l[0] && l[0].t === 'cmd' ? l[0].v : null;
      if (c === 'Then' || c === 'For(' || c === 'While ' || c === 'Repeat ') depth++;
      else if (c === 'End') { if (depth === 0) return 'End'; depth--; }
      else if (c === 'Else' && depth === 0 && toElse) return 'Else';
    }
    return null;
  };
  P.execLine = function (line) {
    const R = this.run, c = this.c;
    if (!line.length) return;
    const head = line[0];
    if (head.t === 'prgm') { R.calls.push({ name: R.name, lines: R.lines, pc: R.pc, blocks: R.blocks }); Object.assign(R, { name: head.v, lines: this.flatten(head.v), pc: 0, blocks: [] }); return; }
    if (head.t !== 'cmd') { const v = c.evaluate(line); c.ans = v; return; }
    const cmd = head.v, rest = line.slice(1), args = () => this.splitArgs(rest);
    const disp = (s) => { this.home.push({ text: String(s), align: typeof s === 'string' ? 'left' : 'right' }); if (this.home.length > 60) this.home.shift(); };
    switch (cmd) {
      case 'Disp ': for (const a of args()) { const v = this.argVal(a); disp(typeof v === 'string' ? v : this.fmt(v)); } this.screen = 'home'; return;
      case 'ClrHome': this.home = []; this.outBuf = {}; return;
      case 'Output(': { const [r, co, v] = args(); const row = num(this.argVal(r)) - 1, col = num(this.argVal(co)) - 1, val = this.argVal(v); this.outBuf = this.outBuf || {}; this.outBuf[row + ',' + col] = typeof val === 'string' ? val : this.fmt(val); this.screen = 'home'; return; }
      case 'Input ': case 'Prompt ': {
        const parts = args(); let prompt = '?', target = parts[parts.length - 1];
        if (cmd === 'Input ' && parts.length > 1) prompt = this.argVal(parts[0]);
        const vars = cmd === 'Prompt ' ? parts : [target];
        R.wait = { kind: 'input', vars: vars.map((v) => v[0]), i: 0, prompt: cmd === 'Prompt ' ? null : prompt, toks: [] };
        this.screen = 'home'; return;
      }
      case 'Pause ': if (rest.length) { const v = this.argVal(rest); disp(typeof v === 'string' ? v : this.fmt(v)); } R.wait = { kind: 'pause' }; return;
      case 'If ': {
        const ok = num(c.evaluate(rest)) !== 0, next = R.lines[R.pc];
        const isThen = next && next[0] && next[0].t === 'cmd' && next[0].v === 'Then';
        if (isThen) { R.pc++; if (ok) R.blocks.push({ kind: 'if' }); else { const r = this.skipBlock(true); if (r === 'Else') R.blocks.push({ kind: 'if' }); } }
        else if (!ok) R.pc++;
        return;
      }
      case 'Else': this.skipBlock(false); R.blocks.pop(); return;
      case 'Then': return;
      case 'For(': {
        const a = args(), v = a[0][0], start = num(c.evaluate(a[1])), end = num(c.evaluate(a[2])), step = a[3] ? num(c.evaluate(a[3])) : 1;
        c.vars[v.v] = start;
        if (step > 0 ? start > end : start < end) { this.skipBlock(false); return; }
        R.blocks.push({ kind: 'for', v: v.v, end, step, pc: R.pc }); return;
      }
      case 'While ': if (num(c.evaluate(rest)) !== 0) R.blocks.push({ kind: 'while', cond: rest, pc: R.pc - 1 }); else this.skipBlock(false); return;
      case 'Repeat ': R.blocks.push({ kind: 'repeat', cond: rest, pc: R.pc }); return;
      case 'End': {
        const b = R.blocks[R.blocks.length - 1]; if (!b) return;
        if (b.kind === 'for') { const v = num(c.vars[b.v]) + b.step; c.vars[b.v] = v; if (b.step > 0 ? v <= b.end + 1e-12 : v >= b.end - 1e-12) R.pc = b.pc; else R.blocks.pop(); return; }
        if (b.kind === 'while') { R.blocks.pop(); R.pc = b.pc; return; }
        if (b.kind === 'repeat') { if (num(c.evaluate(b.cond)) === 0) R.pc = b.pc; else R.blocks.pop(); return; }
        R.blocks.pop(); return;
      }
      case 'Lbl ': return;
      case 'Goto ': return this.gotoLabel(this.ttext(rest));
      case 'IS>(': case 'DS<(': { const [vt, lim] = args(); const n = vt[0].v, v = num(c.vars[n]) + (cmd === 'IS>(' ? 1 : -1); c.vars[n] = v; const L = num(c.evaluate(lim)); if (cmd === 'IS>(' ? v > L : v < L) R.pc++; return; }
      case 'Menu(': { const a = args(); const title = this.argVal(a[0]); const opts = []; for (let j = 1; j + 1 < a.length; j += 2) opts.push({ text: this.argVal(a[j]), lbl: this.ttext(a[j + 1]) }); R.wait = { kind: 'menu', title, opts, sel: 0 }; return; }
      case 'Return': if (R.calls.length) Object.assign(R, R.calls.pop()); else R.pc = R.lines.length; return;
      case 'Stop': R.calls = []; R.pc = R.lines.length; return;
      case 'DelVar ': for (const t of rest) if (t.t === 'var') c.vars[t.v] = 0; return;
      case 'getKey': c.ans = this.lastKeyCode || 0; this.lastKeyCode = 0; return;
      case 'DispGraph': this.screen = 'graph'; return;
      case 'DispTable': this.screen = 'table'; return;
      case 'ClrDraw': this.drawOps = []; return;
      case 'Line(': case 'Circle(': case 'Pt-On(': case 'Pt-Off(': case 'Text(': case 'Horizontal ': case 'Vertical ': case 'DrawF ': {
        const a = args(); this.drawOps = this.drawOps || [];
        if (cmd === 'DrawF ') this.drawOps.push({ cmd, toks: rest });
        else if (cmd === 'Text(') this.drawOps.push({ cmd, v: [num(this.argVal(a[0])), num(this.argVal(a[1]))], s: (() => { const v = this.argVal(a[2]); return typeof v === 'string' ? v : this.fmt(v); })() });
        else this.drawOps.push({ cmd, v: a.map((x) => num(this.argVal(x))) });
        this.screen = 'graph'; return;
      }
    }
  };
  P.gotoLabel = function (lbl) {
    const R = this.run;
    const i = R.lines.findIndex((l) => l[0] && l[0].t === 'cmd' && l[0].v === 'Lbl ' && this.ttext(l.slice(1)) === lbl);
    if (i < 0) fail('LABEL'); R.pc = i + 1; R.blocks = [];
  };
  P.runKey = function (k) {
    const R = this.run, w = R.wait;
    if (k === 'on') return this.stopRun('ERR:BREAK');
    if (w.kind === 'pause') { if (k === 'enter') { R.wait = null; this.runSteps(); } return; }
    if (w.kind === 'menu') {
      if (k === 'down') w.sel = (w.sel + 1) % w.opts.length; else if (k === 'up') w.sel = (w.sel - 1 + w.opts.length) % w.opts.length;
      let pick = k === 'enter' ? w.sel : /^[1-7]$/.test(k) ? Number(k) - 1 : -1;
      if (pick >= 0 && w.opts[pick]) { R.wait = null; this.gotoLabel(w.opts[pick].lbl); this.runSteps(); }
      return;
    }
    if (w.kind === 'input') {
      if (k === 'enter') {
        const v = this.c.evaluate(w.toks.length ? w.toks : [{ t: 'd', v: '0' }]), tgt = w.vars[w.i];
        if (tgt.t === 'var') this.c.vars[tgt.v] = v; else if (tgt.t === 'xv') this.c.vars.X = v;
        this.home.push({ text: (w.prompt !== null ? w.prompt : (tgt.v || 'X') + '=?') + this.c.text(w.toks), align: 'left' });
        w.toks = []; w.i++;
        if (w.i >= w.vars.length) { R.wait = null; this.runSteps(); }
        return;
      }
      if (k === 'del') { w.toks.pop(); return; }
      if (k === 'clear') { w.toks = []; return; }
      const t = this.tokFor(k); if (t) w.toks.push(t);
    }
  };
  P.press = function (k) { if (KEYCODE[k]) this.lastKeyCode = KEYCODE[k]; return pressBase.call(this, k); };
  /* ---------- drawing and screens ---------- */
  P.render = function () {
    renderBase.call(this);
    if (!this.power || this.err || this.menu) return;
    const R = this.run;
    if (this.screen === 'graph' && this.drawOps && this.drawOps.length) this.drawUser();
    if (this.screen === 'home') {
      if (this.outBuf) for (const key in this.outBuf) { const [r, col] = key.split(',').map(Number); this.text(col, r, this.outBuf[key].slice(0, this.cols - col)); }
      if (R && R.wait) {
        const w = R.wait;
        if (w.kind === 'input') { const p = (w.prompt !== null ? w.prompt : ((w.vars[w.i].v || 'X') + '=?')) + this.c.text(w.toks); this.rect(0, this.top + (this.rows - 1) * this.ch, this.W, this.ch, this.color ? [255, 255, 255] : [0, 0, 0, 0]); this.clearRow(this.rows - 1); this.text(0, this.rows - 1, p.slice(-this.cols)); }
        if (w.kind === 'menu') { this.clear(); this.statusBar(); this.text(0, 0, w.title.slice(0, this.cols), { inv: true }); w.opts.forEach((o, j) => this.text(0, j + 1, ((j + 1) + ':' + o.text).slice(0, this.cols), { inv: j === w.sel })); }
        if (w.kind === 'pause') this.text(this.cols - 1, 0, '▪');
      } else if (R) this.text(this.cols - 1, 0, '▪');
    }
    if (this.screen === 'pname') { this.clear(); this.statusBar(); this.text(0, 0, 'PROGRAM'); this.text(0, 1, ('Name=' + this.pname).slice(0, this.cols)); this.text(5 + this.pname.length, 1, ' ', { inv: true }); }
    if (this.screen === 'pedit') this.drawEditor();
    if (this.screen === 'evohome') this.drawEvo();
  };
  P.clearRow = function (r) { const y0 = this.top + r * this.ch; for (let y = y0; y < y0 + this.ch; y++) for (let x = 0; x < this.W; x++) { const i = (y * this.W + x) * 4; this.fb[i] = this.color ? 255 : 0; this.fb[i + 1] = this.color ? 255 : 0; this.fb[i + 2] = this.color ? 255 : 0; this.fb[i + 3] = this.color ? 255 : 0; } };
  P.drawEditor = function () {
    this.clear(); this.statusBar();
    const e = this.ped, L = this.progs[e.name], rows = this.rows - 1;
    this.text(0, 0, ('PROGRAM:' + e.name).slice(0, this.cols));
    if (e.line < e.top) e.top = e.line; if (e.line >= e.top + rows) e.top = e.line - rows + 1;
    for (let j = 0; j < rows && e.top + j < L.length; j++) {
      const li = e.top + j, txt = ':' + this.ttext(L[li]);
      this.text(0, j + 1, txt.slice(0, this.cols));
      if (li === e.line) { const b = 1 + this.ttext(L[li].slice(0, e.pos)).length; if (b < this.cols) this.text(b, j + 1, txt[b] || ' ', { inv: true }); }
    }
  };
  P.drawUser = function () {
    const col = this.color ? [0, 0, 255] : this.ink(), w = this.win;
    for (const op of this.drawOps) {
      const v = op.v || [];
      if (op.cmd === 'Line(') { const [a, b] = this.toPx(v[0], v[1]), [c2, d] = this.toPx(v[2], v[3]); this.line(a, b, c2, d, col, this.color ? 2 : 1); }
      else if (op.cmd === 'Horizontal ') { const [, py] = this.toPx(0, v[0]); this.line(0, py, this.W - 1, py, col); }
      else if (op.cmd === 'Vertical ') { const [px] = this.toPx(v[0], 0); this.line(px, this.top, px, this.H - 1, col); }
      else if (op.cmd === 'Circle(') { for (let k = 0; k <= 360; k++) { const a = k * Math.PI / 180; const [px, py] = this.toPx(v[0] + v[2] * Math.cos(a), v[1] + v[2] * Math.sin(a)); this.px(px, py, col); } }
      else if (op.cmd === 'Pt-On(' || op.cmd === 'Pt-Off(') { const [px, py] = this.toPx(v[0], v[1]); this.rect(px - 1, py - 1, 3, 3, op.cmd === 'Pt-On(' ? col : [255, 255, 255]); }
      else if (op.cmd === 'Text(') this.textPx(v[1] * (this.color ? 1 : 1), this.top + v[0], op.s, col, this.color ? 2 : 1);
      else if (op.cmd === 'DrawF ') { let prev = null; for (let px = 0; px < this.W; px++) { const x = this.fromPxX(px); const save = this.c.xBind; this.c.xBind = x; let y; try { y = num(this.c.evaluate(op.toks)); } catch (e) { y = NaN; } this.c.xBind = save; if (!isFinite(y)) { prev = null; continue; } const [, py] = this.toPx(x, y); if (prev) this.line(prev[0], prev[1], px, py, col); prev = [px, py]; } }
    }
    void w;
  };
  /* TI-84 Evo-style icon home screen */
  const EVO = [['Calculate', 'quit'], ['Graph', 'graph'], ['Y= Editor', 'y='], ['Table', 'table'], ['Stats', 'stat'], ['Programs', 'prgm'], ['Finance', 'apps'], ['Python', 'python'], ['Settings', 'mode']];
  P.evoKey = function (k) {
    const n = EVO.length, cols = 4;
    if (k === 'right') this.evoSel = (this.evoSel + 1) % n; else if (k === 'left') this.evoSel = (this.evoSel + n - 1) % n;
    else if (k === 'down') this.evoSel = (this.evoSel + cols) % n; else if (k === 'up') this.evoSel = (this.evoSel + n - cols) % n;
    else if (k === 'enter') { this.screen = 'home'; const go = EVO[this.evoSel][1]; if (go !== 'quit') this.key(go); }
  };
  P.drawEvo = function () {
    this.clear(); this.statusBar();
    const cols = 4, bw = Math.floor(this.W / cols), bh = Math.floor((this.H - this.top - 24) / Math.ceil(EVO.length / cols));
    const hues = [[0, 112, 192], [214, 64, 69], [44, 160, 90], [240, 150, 30], [130, 80, 200], [40, 140, 160], [200, 160, 0], [55, 118, 171], [110, 110, 120]];
    EVO.forEach(([name], j) => {
      const x = (j % cols) * bw + 8, y = this.top + 8 + Math.floor(j / cols) * bh, sel = j === this.evoSel;
      this.rect(x, y, bw - 16, bh - 16, sel ? [20, 20, 20] : hues[j]);
      this.rect(x + 4, y + 4, bw - 24, bh - 24, hues[j]);
      this.textPx(x + 4, y + bh - 13, name.slice(0, 9), sel ? [0, 0, 0] : [60, 60, 60], 1);
      // simple glyph
      const cx = x + (bw - 16) / 2, cy = y + (bh - 16) / 2;
      this.line(cx - 10, cy + 7, cx + 10, cy - 7, [255, 255, 255], 2);
    });
    this.textPx(6, this.H - 14, '◄ ► ▲ ▼ choose, ENTER open', [80, 80, 80]);
  };
  Ti84.Lst = Lst; Ti84.DIST = DIST; Ti84.finFn = finFn;
  if (isNode) module.exports = { Ti84, Calc84 }; else root.Ti84 = Ti84;
})(typeof self !== 'undefined' ? self : this);
