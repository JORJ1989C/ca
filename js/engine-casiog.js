/* Casio-style graphing OS (fx-CG50/CG20/CG100 color, fx-9750GIII/9860GII monochrome),
   written for this museum from the published manuals' behavior. It reuses the TI-84
   engine's evaluator and drawing but has Casio's own screens: an icon MAIN MENU,
   RUN-MATRIX (natural fractions, OPTN-style F menus), GRAPH (V-Window, Trace, Zoom,
   G-Solv), TABLE, STAT (lists, 1/2-variable statistics, regressions, stat graphs) and
   EQUATION (simultaneous, polynomial, solver). */
(function (root) {
  const isNode = typeof module !== 'undefined' && module.exports;
  const Ti84 = isNode ? require('./engine-cabri.js').Ti84 : root.Ti84;
  const Pro = isNode ? require('./engine-pro.js').Pro : root.Pro;
  const Eos = isNode ? require('./engine-eos.js').Eos : root.Eos;
  const num = (v) => (v && v.toNumber ? v.toNumber() : v && typeof v === 'object' && 're' in v ? (Math.abs(v.im) < 1e-12 ? v.re : NaN) : v);
  const F6 = ['f1', 'f2', 'f3', 'f4', 'f5', 'f6'];
  const ERRNAME = (m) => /SYNTAX|ARGUMENT|UNDEFINED/.test(m) ? 'Syntax ERROR' : /DIVIDE|DOMAIN|OVERFLOW|NONREAL|NO SIGN|MATH/.test(m) ? 'Math ERROR' : /DIM|DATA/.test(m) ? 'Dimension ERROR' : m.length < 18 ? m[0] + m.slice(1).toLowerCase() + ' ERROR' : 'Argument ERROR';
  const COLORS = [[0, 60, 255], [230, 0, 0], [0, 150, 0], [220, 0, 220], [0, 0, 0], [0, 160, 220], [230, 120, 0], [120, 60, 0]];
  function fracOf(x) {
    if (!isFinite(x) || Number.isInteger(x)) return null;
    let h0 = 1, h1 = 0, k0 = 0, k1 = 1, b = x;
    for (let i = 0; i < 30; i++) {
      const a = Math.floor(b), h = a * h0 + h1, k = a * k0 + k1;
      if (k > 99999) return null;
      if (Math.abs(x - h / k) < 1e-11 * Math.max(1, Math.abs(x))) return k > 1 ? [h, k] : null;
      h1 = h0; h0 = h; k1 = k0; k0 = k; b = 1 / (b - a);
      if (!isFinite(b)) break;
    }
    return null;
  }
  const fmtG = (v, digits = 10) => { if (!isFinite(v)) return 'ERROR'; if (Math.abs(v) < 1e-13) return '0'; const s = +v.toPrecision(digits); const t = String(s); return (t.includes('e') ? s.toExponential(Math.max(0, digits - 4)).replace(/\.?0+e/, 'e').replace('e+', 'E+').replace('e-', 'E-') : t).replace('-', '−'); };
  const numToks = (v) => { const s = String(+v.toPrecision(10)).replace('e+', 'e'); const out = []; for (const ch of s) { if (ch === '-') out.push({ t: 'neg' }); else if (ch === 'e') out.push({ t: 'ee' }); else out.push({ t: 'd', v: ch }); } return out; };

  /* ---------- token line editor ---------- */
  class Line {
    constructor() { this.toks = []; this.cur = 0; }
    set(t) { this.toks = t.slice(); this.cur = t.length; }
    ins(t) { this.toks.splice(this.cur, 0, t); this.cur++; }
  }

  class CasioG extends Ti84 {
    constructor(o = {}) {
      super(o);
      this.cg = true; this.model = o.model || 'cg50';
      const mono = !this.color;
      this.win = mono ? { Xmin: -6.3, Xmax: 6.3, Xscl: 1, Ymin: -3.1, Ymax: 3.1, Yscl: 1, Xres: 1 } : { Xmin: -7.7, Xmax: 7.7, Xscl: 1, Ymin: -3.8, Ymax: 3.8, Yscl: 1, Xres: 1 };
      this.win0 = Object.assign({}, this.win);
      this.Y = Array.from({ length: 20 }, () => ({ toks: [], on: true }));
      this.mode.angle = 'RADIAN'; this.c.angle = 'RAD';
      this.app = 'menu'; this.msel = 0; this.err = null; this.msg = null;
      this.run = { line: new Line(), hist: [], top: 0, math: true };
      this.gr = { sel: 0, line: new Line(), editing: false, view: 'list', trace: null, sub: null, solv: null, box: null, cur: null, prompt: null, vw: { sel: 0, line: new Line() } };
      this.tb = { start: 1, end: 5, step: 1, view: 'list', sel: 0, row: 0, col: 0, set: { sel: 0, line: new Line() } };
      this.st = { c: 1, r: 0, top: 0, left: 1, line: new Line(), editing: false, view: 'list', sub: null, res: null, reg: null };
      this.eq = { view: 'top', n: 2, deg: 2, A: [], co: [], cur: { r: 0, c: 0 }, line: new Line(), editing: false, res: null, solver: { line: new Line(), vars: [], sel: 0, edit: new Line(), editing: false, res: null } };
      this.render();
    }
    gArea() { return { x0: 0, y0: this.top, w: this.W, h: this.H - this.top }; }
    fnName(i) { return 'Y' + (i + 1); }
    listName(n) { return 'List' + n; }
    label(s) { return s; }
    get R() { return this.rows - 1; }   // content rows above the function-key bar
    /* ---------- chrome ---------- */
    statusBar() {
      if (!this.color) return;
      this.rect(0, 0, this.W, this.top - 2, [232, 236, 242]);
      const s = (this.run.math ? 'Math ' : 'Line ') + (this.mode.angle === 'DEGREE' ? 'Deg ' : 'Rad ') + 'Norm1 d/c Real';
      this.textPx(6, 5, s, [30, 60, 140]);
      if (this.shift) { const t = this.shift === 'alpha' ? 'A' : 'S'; this.rect(this.W - 26, 3, 20, 12, this.shift === 'alpha' ? [210, 40, 40] : [230, 170, 0]); this.textPx(this.W - 19, 5, t, [255, 255, 255]); }
    }
    fbar(labels) {
      const h = this.color ? 18 : 8, y = this.H - h, w = this.W / 6;
      labels.forEach((l, j) => {
        if (!l) return;
        const x = Math.round(j * w) + 1, ww = Math.round(w) - 2, max = Math.max(2, Math.floor((ww + 1) / 6)), s = l.length <= max ? l : (l[0] + l.slice(1).replace(/[AEIOUaeiou]/g, '')).slice(0, max);
        if (this.color) { this.rect(x, y + 1, ww, h - 2, [40, 40, 48]); this.rect(x + 1, y + 2, ww - 2, h - 4, [250, 250, 250]); this.textPx(x + Math.round((ww - 6 * s.length) / 2), y + 6, s, [20, 20, 30]); }
        else { this.rect(x, y, ww, h, this.ink()); this.textPx(x + Math.round((ww - 6 * s.length) / 2), y + 1, s, [190, 198, 178]); }
      });
    }
    box(lines) {
      const C = this.color, w = Math.min(this.W - 16, Math.max(...lines.map((l) => l.length)) * (C ? 12 : 6) + 16), h = lines.length * (C ? 20 : 9) + 10;
      const x = Math.round((this.W - w) / 2), y = Math.round((this.H - h) / 2);
      this.rect(x - 2, y - 2, w + 4, h + 4, C ? [30, 30, 30] : this.ink()); this.rect(x, y, w, h, C ? [255, 255, 255] : [190, 198, 178]);
      lines.forEach((l, j) => { const sc = C ? 2 : 1, tx = x + Math.round((w - l.length * 6 * sc) / 2); this.textPx(tx, y + 6 + j * (C ? 20 : 9), l, C ? [0, 0, 0] : this.ink(), sc); });
    }
    /* ---------- tokens ---------- */
    tokC(k, line) {
      if (line && line.pendList) { line.pendList = false; if (/^[1-6]$/.test(k)) return { t: 'lst', v: k }; }
      if (k === 'list' && line) { line.pendList = true; return null; }
      if (k === 'cbrt') return { t: 'fn', v: 'cbrt' };
      if (k === 'xrt') return { t: 'op', v: 'xrt' };
      if (k === 'frac') return { t: 'op', v: '÷' };
      if (k === 'eq') return { t: 'eqs' };
      if (k === 'rand') return { t: 'rand' };
      if (k === 'fact') return { t: 'post', v: 'fact' };
      if (k === 'npr' || k === 'ncr') return { t: 'op', v: k };
      if (k.startsWith('fn:')) return { t: 'fn', v: k.slice(3) };
      if (k === 'space') return null;
      return this.tokFor(k);
    }
    editKey(line, k, opts = {}) {     // shared line editing; returns true if used
      if (k === 'left') { if (line.cur > 0) line.cur--; return true; }
      if (k === 'right') { if (line.cur < line.toks.length) line.cur++; return true; }
      if (k === 'del') { if (line.cur > 0) { line.toks.splice(line.cur - 1, 1); line.cur--; } return true; }
      if (k === 'ac') { line.toks = []; line.cur = 0; return true; }
      const t = this.tokC(k, line);
      if (t) {
        if (opts.autoAns && !line.toks.length && (t.t === 'op' || t.t === 'post' || t.t === 'stoarrow')) line.ins({ t: 'ans' });
        line.ins(t); return true;
      }
      return k === 'list';
    }
    ctext(toks) { return toks.map((t) => (t.t === 'xv' ? 'X' : this.c.text([t]))).join(''); }
    lineText(line) { return this.ctext(line.toks); }
    drawLine(line, row, prefix = '', withCursor = true) {
      const C = this.cols, txt = prefix + this.lineText(line), cpos = prefix.length + this.ctext(line.toks.slice(0, line.cur)).length;
      const start = Math.max(0, cpos - C + 1), shown = txt.slice(start, start + C);
      this.text(0, row, shown);
      if (withCursor && Date.now() % 1000 < 2000) { const cx = cpos - start; if (cx < C) this.text(cx, row, txt[cpos] || ' ', { inv: true }); }
    }
    evalLine(line) { const v = this.c.evaluate(line.toks); return v; }
    evalNum(line) { const v = num(this.c.evaluate(line.toks)); if (typeof v !== 'number' || !isFinite(v)) throw new Eos.EosError('MATH'); return v; }
    /* ---------- dispatch ---------- */
    press(k) {
      if (k === 'on' || k === 'ac') { if (!this.power) { this.power = true; this.render(); return; } }
      if (k === 'off') { this.power = false; this.render(); return; }
      if (!this.power) return;
      if (this.err) { if (['exit', 'ac', 'left', 'right', 'exe'].includes(k)) this.err = null; this.render(); return; }
      if (this.msg) { this.msg = null; if (k !== 'menu') { this.render(); return; } }
      try {
        if (k === 'menu') { this.app = 'menu'; this.gr.view = 'list'; this.gr.trace = null; this.gr.sub = null; this.gr.solv = null; }
        else if (k === 'setup') this.msg = ['SET UP', 'Angle: ' + (this.mode.angle === 'DEGREE' ? 'Deg' : 'Rad') + '  (F1/F2)', 'Input: ' + (this.run.math ? 'Math' : 'Line') + '  (F3)'], this.setupOpen = true;
        else this.key(k);
      } catch (e) {
        if (e instanceof Eos.EosError || (e && /ERR|ERROR|DOMAIN|SYNTAX/.test(e.message || ''))) this.err = ERRNAME(String(e.message || 'SYNTAX').toUpperCase());
        else throw e;
      }
      this.render();
    }
    key(k) {
      if (this.setupOpen) { this.setupOpen = false; if (k === 'f1') { this.mode.angle = 'DEGREE'; this.c.angle = 'DEG'; } if (k === 'f2') { this.mode.angle = 'RADIAN'; this.c.angle = 'RAD'; } if (k === 'f3') this.run.math = !this.run.math; return; }
      switch (this.app) {
        case 'menu': return this.menuKey(k);
        case 'run': return this.runKey(k);
        case 'graph': return this.graphKey(k);
        case 'table': return this.tableKey(k);
        case 'stat': return this.statKey(k);
        case 'eqn': return this.eqnKey(k);
      }
    }
    render() {
      if (!this.cg) return;
      this.clear();
      if (!this.power) return;
      this.statusBar();
      switch (this.app) {
        case 'menu': this.drawMenu(); break;
        case 'run': this.drawRun(); break;
        case 'graph': this.drawGraphApp(); break;
        case 'table': this.drawTableApp(); break;
        case 'stat': this.drawStat(); break;
        case 'eqn': this.drawEqn(); break;
      }
      if (this.err) this.box([this.err, 'Press:[EXIT]']);
      else if (this.msg) this.box(this.msg);
    }
    tick() { return false; }

    /* ================= MAIN MENU ================= */
    apps() {
      return [['1', 'Run-Matrix', 'run', [40, 90, 200]], ['2', 'Statistics', 'stat', [30, 150, 70]], ['3', 'eActivity', null, [120, 120, 130]], ['4', 'Spreadsheet', null, [40, 140, 120]],
        ['5', 'Graph', 'graph', [210, 50, 50]], ['6', 'Dyna Graph', null, [200, 90, 140]], ['7', 'Table', 'table', [230, 140, 20]], ['8', 'Recursion', null, [110, 80, 170]],
        ['9', 'Conic Graphs', null, [200, 60, 110]], ['A', 'Equation', 'eqn', [130, 60, 190]], ['B', 'Program', null, [70, 70, 80]], ['C', 'Financial', null, [40, 120, 60]],
        ['D', 'Python', null, [55, 118, 171]], ['E', 'Distribution', null, [180, 120, 30]], ['F', 'Memory', null, [100, 100, 110]], ['G', 'System', null, [90, 90, 100]]];
    }
    menuKey(k) {
      const A = this.apps(), cols = this.color ? 4 : 3, n = A.length;
      const letter = { xt: 'A', log: 'B', ln: 'C', sin: 'D', cos: 'E', tan: 'F', frac: 'G' }[k] || (k.startsWith('L:') ? k.slice(2) : null);
      const direct = /^[1-9]$/.test(k) ? k : letter;
      if (direct) { const i = A.findIndex((a) => a[0] === direct); if (i >= 0) { this.msel = i; return this.openApp(A[i]); } return; }
      if (k === 'right') this.msel = (this.msel + 1) % n; else if (k === 'left') this.msel = (this.msel + n - 1) % n;
      else if (k === 'down') this.msel = Math.min(n - 1, this.msel + cols); else if (k === 'up') this.msel = Math.max(0, this.msel - cols);
      else if (k === 'exe') this.openApp(A[this.msel]);
    }
    openApp(a) {
      if (!a[2]) { this.msg = [a[1].toUpperCase(), 'arrives in the', 'next round', 'Press:[EXIT]']; return; }
      this.app = a[2];
      if (a[2] === 'graph') { this.gr.view = 'list'; this.gr.trace = null; }
      if (a[2] === 'table') this.tb.view = 'list';
      if (a[2] === 'stat') { this.st.view = 'list'; this.st.sub = null; }
      if (a[2] === 'eqn') this.eq.view = 'top';
    }
    drawMenu() {
      const A = this.apps(), C = this.color;
      if (C) {
        const cols = 4, bw = 92, bh = 58, x0 = 8, y0 = this.top + 6, rowsVis = 3, row = Math.floor(this.msel / cols), top = Math.max(0, row - rowsVis + 1);
        A.slice(top * cols, (top + rowsVis) * cols).forEach((a, j) => {
          const i = top * cols + j, x = x0 + (j % cols) * bw, y = y0 + Math.floor(j / cols) * (bh + 6), sel = i === this.msel;
          if (sel) this.rect(x - 3, y - 3, bw - 2, bh + 4, [255, 200, 40]);
          this.rect(x, y, bw - 8, bh - 14, a[2] ? a[3] : a[3].map((v) => Math.round(v * 0.5 + 110)));
          this.textPx(x + 6, y + 6, a[0], [255, 255, 255], 2);
          // emblem
          const cx = x + (bw - 8) / 2 + 10, cy = y + (bh - 14) / 2;
          if (a[2] === 'graph') { for (let t = -16; t <= 16; t++) this.px(cx + t, cy + 8 - Math.round(0.03 * t * t * 1.0) - 0, [255, 255, 255]); }
          else if (a[2] === 'run') this.textPx(cx - 12, cy - 3, '1+2', [255, 255, 255]);
          else if (a[2] === 'stat') for (let b = 0; b < 4; b++) this.rect(cx - 14 + b * 8, cy + 8 - (b + 1) * 4, 6, (b + 1) * 4, [255, 255, 255]);
          else if (a[2] === 'table') { for (let r = 0; r < 3; r++) this.rect(cx - 14, cy - 8 + r * 7, 28, 1, [255, 255, 255]); this.rect(cx - 2, cy - 10, 1, 20, [255, 255, 255]); }
          else if (a[2] === 'eqn') this.textPx(cx - 12, cy - 3, 'x=?', [255, 255, 255]);
          this.textPx(x, y + bh - 11, a[1].slice(0, 14), sel ? [0, 0, 0] : [40, 40, 40]);
        });
      } else {
        const cols = 3, cw = 7, rowsVis = this.rows - 1, row = Math.floor(this.msel / cols), top = Math.max(0, row - rowsVis + 1);
        this.text(0, 0, 'MAIN MENU'.padEnd(this.cols), { inv: true });
        A.slice(top * cols, (top + rowsVis) * cols).forEach((a, j) => { const i = top * cols + j; this.text((j % cols) * cw, 1 + Math.floor(j / cols), (a[0] + a[1]).slice(0, cw - 1), { inv: i === this.msel }); });
      }
    }

    /* ================= RUN-MATRIX ================= */
    runKey(k) {
      const R = this.run, f = F6.indexOf(k);
      if (R.sub) {
        if (k === 'exit') { R.sub = null; return; }
        if (f >= 0) { const it = R.sub[f]; if (it) { const t = this.tokC(it[1], R.line); if (t) R.line.ins(t); } return; }
      }
      if (f >= 0) {
        const SUBS = [
          [['√', 'sqrt'], ['∛', 'cbrt'], ['ˣ√', 'xrt'], ['x²', 'sq'], ['x⁻¹', 'inv'], ['Abs', 'fn:abs']],
          [['x!', 'fact'], ['nPr', 'npr'], ['nCr', 'ncr'], ['Ran#', 'rand'], ['RanInt', 'fn:randi'], ['', '']],
          [['Abs', 'fn:abs'], ['Int', 'fn:ipart'], ['Frac', 'fn:fpart'], ['Rnd', 'fn:round'], ['GCD', 'fn:gcd'], ['LCM', 'fn:lcm']],
          [['sinh', 'fn:sinh'], ['cosh', 'fn:cosh'], ['tanh', 'fn:tanh'], ['sinh⁻¹', 'fn:asinh'], ['cosh⁻¹', 'fn:acosh'], ['tanh⁻¹', 'fn:atanh']],
          [['Solve', 'fn:solve'], ['d/dx', 'fn:nderiv'], ['∫dx', 'fn:fnint'], ['Min', 'fn:min'], ['Max', 'fn:max'], ['Mod', 'fn:mod']],
        ];
        if (f === 5) { const h = R.hist[R.hist.length - 1]; if (h) h.dec = !h.dec; return; }
        R.sub = SUBS[f]; return;
      }
      if (k === 'optn') { R.sub = [['List', 'list'], ['Sum', 'fn:sum'], ['Mean', 'fn:mean'], ['Med', 'fn:median'], ['Dim', 'fn:dim'], ['Seq', 'fn:seq']]; return; }
      if (k === 'fd') { const h = R.hist[R.hist.length - 1]; if (h) h.dec = !h.dec; return; }
      if (k === 'exe') return this.runExe();
      if (k === 'up') { const h = R.hist[R.hist.length - 1 - (R.back = Math.min((R.back ?? -1) + 1, R.hist.length - 1))]; if (h) R.line.set(h.toks); return; }
      if (k === 'down') { R.back = Math.max(-1, (R.back ?? 0) - 1); const h = R.back >= 0 ? R.hist[R.hist.length - 1 - R.back] : null; if (h) R.line.set(h.toks); else R.line.set([]); return; }
      if (k === 'ac' && !R.line.toks.length) { R.hist = []; return; }
      if (k === 'exit') { R.sub = null; return; }
      this.editKey(R.line, k, { autoAns: R.hist.length > 0 });
    }
    runExe() {
      const R = this.run;
      if (!R.line.toks.length) { const h = R.hist[R.hist.length - 1]; if (!h) return; R.line.set(h.toks); }
      const toks = R.line.toks.slice();
      const v = this.c.evaluate(toks);
      if (typeof v === 'number' && !isFinite(v)) throw new Eos.EosError('MATH');
      this.c.ans = v;
      const n = num(v), rationalInput = toks.some((t) => (t.t === 'op' && t.v === '÷') || (t.t === 'post' && t.v === 'inv'));
      R.hist.push({ toks, val: v, frac: R.math && rationalInput && typeof n === 'number' ? fracOf(n) : null, dec: false });
      if (R.hist.length > 60) R.hist.shift();
      R.line = new Line(); R.back = -1;
    }
    drawRun() {
      const R = this.run, C = this.color, rows = [];
      for (const h of R.hist) {
        rows.push({ t: this.ctext(h.toks), a: 'l' });
        const n = num(h.val);
        if (h.frac && !h.dec) rows.push({ frac: h.frac, a: 'r' });
        else rows.push({ t: typeof n === 'number' ? fmtG(n) : this.fmt(h.val), a: 'r' });
      }
      const nvis = this.R - 1, vis = rows.slice(-nvis);
      vis.forEach((r, j) => {
        if (r.frac) {
          const [p, q] = r.frac, neg = p < 0, ps = String(Math.abs(p)), qs = String(q);
          if (C) { const w = Math.max(ps.length, qs.length) * 6 + 4, x = this.W - w - 4, y = this.top + j * this.ch; this.textPx(x + Math.round((w - ps.length * 6) / 2), y + 1, ps, [0, 0, 0]); this.rect(x, y + 9, w, 1, [0, 0, 0]); this.textPx(x + Math.round((w - qs.length * 6) / 2), y + 11, qs, [0, 0, 0]); if (neg) this.textPx(x - 8, y + 6, '−', [0, 0, 0]); }
          else { const s = (neg ? '−' : '') + ps + '⌟' + qs; this.text(this.cols - s.length, j, s); }
        } else if (r.a === 'r') this.text(Math.max(0, this.cols - r.t.length), j, r.t.slice(-this.cols));
        else this.text(0, j, r.t.slice(0, this.cols));
      });
      this.drawLine(R.line, Math.min(vis.length, nvis));
      if (R.line.pendList) this.text(0, this.R - 1, 'List ?');
      this.fbar(R.sub ? R.sub.map((x) => x[0]) : ['MATH', 'PROB', 'NUM', 'HYP', 'CALC', 'S⇔D']);
    }

    /* ================= GRAPH ================= */
    graphKey(k) {
      const G = this.gr, f = F6.indexOf(k);
      if (G.view === 'vwin') return this.vwinKey(k);
      if (G.view === 'list') {
        if (G.editing) {
          if (k === 'exe' || k === 'up' || k === 'down') { this.Y[G.sel].toks = G.line.toks.slice(); G.editing = false; if (k !== 'up') G.sel = Math.min(19, G.sel + 1); else G.sel = Math.max(0, G.sel - 1); return; }
          if (k === 'exit') { G.editing = false; return; }
          this.editKey(G.line, k); return;
        }
        if (k === 'up') G.sel = Math.max(0, G.sel - 1); else if (k === 'down') G.sel = Math.min(19, G.sel + 1);
        else if (f === 0) this.Y[G.sel].on = !this.Y[G.sel].on;
        else if (f === 1) { this.Y[G.sel].toks = []; }
        else if (f === 5 || k === 'exe' && !this.Y[G.sel].toks.length && false) { G.view = 'graph'; }
        else if (k === 'vwin') G.view = 'vwin';
        else if (k === 'exe') { G.editing = true; G.line.set(this.Y[G.sel].toks); }
        else if (f < 0) { const t = this.tokC(k, G.line); if (t) { G.editing = true; G.line.set([]); G.line.ins(t); } }
        return;
      }
      // graph screen
      if (G.prompt) return this.promptKey(k);
      if (G.box) return this.zboxKey(k);
      if (G.trace) {
        if (k === 'exit') { G.trace = null; return; }
        if (k === 'left' || k === 'right') { G.trace.px = Math.max(0, Math.min(this.W - 1, G.trace.px + (k === 'left' ? -1 : 1))); return; }
        if (k === 'up' || k === 'down') { const act = this.activeY(); if (act.length) { const j = act.indexOf(G.trace.fi); G.trace.fi = act[(j + (k === 'down' ? 1 : act.length - 1)) % act.length]; } return; }
        return;
      }
      if (G.solv) return this.solvKey(k);
      if (G.sub === 'zoom') {
        if (k === 'exit') { G.sub = null; return; }
        if (f === 0) { G.sub = null; G.box = { stage: 0, cx: Math.round(this.W / 2), cy: Math.round(this.top + (this.H - this.top) / 2) }; return; }
        if (f === 1 || f === 2) { this.zoomBy(f === 1 ? 0.5 : 2); G.sub = null; return; }
        if (f === 3) { this.zoomAuto(); G.sub = null; return; }
        if (f === 4) { this.zoomSquare(); G.sub = null; return; }
        if (f === 5) { Object.assign(this.win, this.win0); G.sub = null; return; }
        return;
      }
      if (G.sub === 'gsolv' || G.sub === 'gsolv2') {
        if (k === 'exit') { G.sub = null; return; }
        if (f === 5) { G.sub = G.sub === 'gsolv' ? 'gsolv2' : 'gsolv'; return; }
        const kinds = G.sub === 'gsolv' ? ['root', 'max', 'min', 'yicpt', 'isct'] : ['ycal', 'xcal', 'integ'];
        if (f >= 0 && kinds[f]) { G.sub = null; this.startSolv(kinds[f]); }
        return;
      }
      if (k === 'exit' || f === 5) { G.view = 'list'; return; }
      if (f === 0 || k === 'trace') { const act = this.activeY(); if (act.length) G.trace = { fi: act[0], px: Math.round(this.W / 2) }; return; }
      if (f === 1 || k === 'zoom') { G.sub = 'zoom'; return; }
      if (f === 2 || k === 'vwin') { G.view = 'vwin'; return; }
      if (f === 3) { this.msg = ['SKETCH', 'arrives in the', 'next round']; return; }
      if (f === 4 || k === 'gsolv') { G.sub = 'gsolv'; return; }
    }
    zoomBy(fct) { const w = this.win, cx = (w.Xmin + w.Xmax) / 2, cy = (w.Ymin + w.Ymax) / 2; w.Xmin = cx - (cx - w.Xmin) * fct; w.Xmax = cx + (w.Xmax - cx) * fct; w.Ymin = cy - (cy - w.Ymin) * fct; w.Ymax = cy + (w.Ymax - cy) * fct; }
    zoomAuto() { const act = this.activeY(); let lo = Infinity, hi = -Infinity; for (const i of act) for (let px = 0; px < this.W; px += 2) { const y = this.evalY(i, this.fromPxX(px)); if (isFinite(y)) { lo = Math.min(lo, y); hi = Math.max(hi, y); } } if (isFinite(lo) && hi > lo) { const m = (hi - lo) * 0.08; this.win.Ymin = lo - m; this.win.Ymax = hi + m; } }
    zoomSquare() { const w = this.win, a = this.gArea(), ppu = (a.w - 1) / (w.Xmax - w.Xmin), cy = (w.Ymin + w.Ymax) / 2, half = (a.h - 1) / ppu / 2; w.Ymin = cy - half; w.Ymax = cy + half; }
    zboxKey(k) {
      const b = this.gr.box, st = this.color ? 3 : 1;
      if (k === 'exit') { this.gr.box = null; return; }
      if (k === 'left') b.cx -= st; if (k === 'right') b.cx += st; if (k === 'up') b.cy -= st; if (k === 'down') b.cy += st;
      if (k === 'exe') {
        if (b.stage === 0) { b.stage = 1; b.ax = b.cx; b.ay = b.cy; return; }
        const x0 = this.fromPxX(Math.min(b.ax, b.cx)), x1 = this.fromPxX(Math.max(b.ax, b.cx)), a = this.gArea(), w = this.win;
        const y = (py) => w.Ymax - (py - a.y0) / (a.h - 1) * (w.Ymax - w.Ymin), y0 = y(Math.max(b.ay, b.cy)), y1 = y(Math.min(b.ay, b.cy));
        if (x1 - x0 > 1e-9 && y1 - y0 > 1e-9) Object.assign(w, { Xmin: x0, Xmax: x1, Ymin: y0, Ymax: y1 });
        this.gr.box = null;
      }
    }
    /* G-Solv */
    findAll(f, kind) {
      const out = [], N = 600, w = this.win, xs = []; for (let i = 0; i <= N; i++) xs.push(w.Xmin + (w.Xmax - w.Xmin) * i / N);
      const ys = xs.map(f);
      const bis = (a, b) => { let fa = f(a); for (let i = 0; i < 80; i++) { const m = (a + b) / 2, fm = f(m); if (!isFinite(fm)) return null; if ((fa <= 0) === (fm <= 0)) { a = m; fa = fm; } else b = m; } return (a + b) / 2; };
      const gold = (a, b, sgn) => { const g = (Math.sqrt(5) - 1) / 2; let c = b - g * (b - a), d = a + g * (b - a); for (let i = 0; i < 90; i++) { if (sgn * f(c) < sgn * f(d)) b = d; else a = c; c = b - g * (b - a); d = a + g * (b - a); } return (a + b) / 2; };
      for (let i = 0; i < N; i++) {
        const a = ys[i], b = ys[i + 1];
        if (kind === 'root') { if (!isFinite(a) || !isFinite(b)) continue; if (a === 0) out.push(xs[i]); else if (a * b < 0 && Math.abs(a - b) < (w.Ymax - w.Ymin) * 4) { const r = bis(xs[i], xs[i + 1]); if (r !== null) out.push(r); } }
        else if (i > 0) { const p = ys[i - 1]; if (![p, a, b].every(isFinite)) continue; if (kind === 'max' && a >= p && a > b) out.push(gold(xs[i - 1], xs[i + 1], -1)); if (kind === 'min' && a <= p && a < b) out.push(gold(xs[i - 1], xs[i + 1], 1)); }
      }
      return out.filter((x, i) => i === 0 || Math.abs(x - out[i - 1]) > (w.Xmax - w.Xmin) * 1e-6);
    }
    startSolv(kind) {
      const act = this.activeY();
      if (!act.length) { this.msg = ['No graph selected', 'Press:[EXIT]']; return; }
      if (kind === 'isct' && act.length < 2) { this.msg = ['Need two graphs', 'Press:[EXIT]']; return; }
      const G = this.gr;
      if (kind === 'ycal' || kind === 'xcal') { G.prompt = { kind, label: kind === 'ycal' ? 'X:' : 'Y:', line: new Line(), fi: act[0] }; return; }
      if (kind === 'integ') { G.prompt = { kind, label: 'Lower:', line: new Line(), fi: act[0], vals: [] }; return; }
      this.solveFor(kind, act[0], act[1]);
    }
    solveFor(kind, fi, fj, val) {
      const G = this.gr, f = (x) => this.evalY(fi, x);
      let pts = [];
      if (kind === 'root') pts = this.findAll(f, 'root').map((x) => [x, 0]);
      else if (kind === 'max' || kind === 'min') pts = this.findAll(f, kind).map((x) => [x, f(x)]);
      else if (kind === 'yicpt') { const y = f(0); if (isFinite(y)) pts = [[0, y]]; }
      else if (kind === 'isct') pts = this.findAll((x) => this.evalY(fi, x) - this.evalY(fj, x), 'root').map((x) => [x, f(x)]);
      else if (kind === 'ycal') { const y = f(val); if (isFinite(y)) pts = [[val, y]]; }
      else if (kind === 'xcal') pts = this.findAll((x) => f(x) - val, 'root').map((x) => [x, val]);
      G.solv = { kind, fi, pts, i: 0 };
      if (!pts.length) G.solv.none = true;
    }
    promptKey(k) {
      const G = this.gr, p = G.prompt;
      if (k === 'exit') { G.prompt = null; return; }
      if (k === 'exe') {
        const v = this.evalNum(p.line);
        if (p.kind === 'integ') {
          p.vals.push(v);
          if (p.vals.length === 1) { p.label = 'Upper:'; p.line = new Line(); return; }
          const [a, b] = p.vals, val = Pro.integrate((x) => this.evalY(p.fi, x), a, b);
          G.prompt = null; G.solv = { kind: 'integ', fi: p.fi, a, b, val, pts: [] }; return;
        }
        G.prompt = null; this.solveFor(p.kind, p.fi, null, v); return;
      }
      this.editKey(p.line, k);
    }
    solvKey(k) {
      const S = this.gr.solv;
      if (k === 'exit' || k === 'exe' && S.kind === 'integ') { this.gr.solv = null; return; }
      if (k === 'right' && S.pts.length) S.i = (S.i + 1) % S.pts.length;
      if (k === 'left' && S.pts.length) S.i = (S.i + S.pts.length - 1) % S.pts.length;
    }
    drawGraphApp() {
      const G = this.gr, C = this.color;
      if (G.view === 'vwin') return this.drawVwin();
      if (G.view === 'list') {
        const rows = this.R, top = Math.max(0, G.sel - rows + 1);
        for (let j = 0; j < rows; j++) {
          const i = top + j, y = this.Y[i]; if (!y) break;
          const name = this.fnName(i), col = C ? COLORS[i % COLORS.length] : this.ink();
          this.text(0, j, name, { fg: col, inv: i === G.sel && !G.editing });
          this.text(name.length, j, '=', { inv: y.on && y.toks.length > 0, fg: C ? [0, 0, 0] : this.ink() });
          if (G.editing && i === G.sel) this.drawLine(G.line, j, name + '='.padEnd(1), true);
          else this.text(name.length + 1, j, this.ctext(y.toks).slice(0, this.cols - name.length - 1), { fg: col });
        }
        this.fbar(['SELECT', 'DELETE', 'TYPE', '', '', 'DRAW']);
        return;
      }
      // the graph
      this.drawAxes();
      if (G.solv && G.solv.kind === 'integ') {
        const S = G.solv, a = Math.min(S.a, S.b), b = Math.max(S.a, S.b), [, oy] = this.toPx(0, 0);
        for (let px = 0; px < this.W; px++) { const x = this.fromPxX(px); if (x < a || x > b) continue; const y = this.evalY(S.fi, x); if (!isFinite(y)) continue; const [, py] = this.toPx(x, y); for (let q = Math.min(py, oy); q <= Math.max(py, oy); q++) if ((px + q) % 2 === 0) this.px(px, q, C ? [255, 150, 150] : this.ink()); }
      }
      for (const i of this.activeY()) {
        const col = C ? COLORS[i % COLORS.length] : this.ink(); let prev = null;
        for (let px = 0; px < this.W; px++) {
          const x = this.fromPxX(px), y = this.evalY(i, x);
          if (!isFinite(y)) { prev = null; continue; }
          const [, py] = this.toPx(x, y);
          if (prev && Math.abs(py - prev[1]) < this.H * 2) this.line(prev[0], Math.max(-5, Math.min(this.H + 5, prev[1])), px, Math.max(-5, Math.min(this.H + 5, py)), col, C && G.trace && G.trace.fi === i ? 2 : 1);
          prev = [px, py];
        }
      }
      const cross = (x, y) => { const [px, py] = this.toPx(x, y), cc = C ? [0, 0, 0] : this.ink(); this.line(px - 4, py, px + 4, py, cc); this.line(px, py - 4, px, py + 4, cc); };
      const bottom = (s) => { const r = this.R; if (C) this.rect(0, this.top + r * this.ch - 2, this.W, this.ch + 2, [255, 255, 255]); else this.clearRow(r); this.text(0, r, s.slice(0, this.cols)); };
      const topLine = (s, col) => this.text(0, 0, s.slice(0, this.cols), { fg: col });
      if (G.box) {
        const b = G.box, cc = C ? [0, 0, 0] : this.ink();
        if (b.stage === 1) { const x0 = Math.min(b.ax, b.cx), x1 = Math.max(b.ax, b.cx), y0 = Math.min(b.ay, b.cy), y1 = Math.max(b.ay, b.cy); this.line(x0, y0, x1, y0, cc); this.line(x0, y1, x1, y1, cc); this.line(x0, y0, x0, y1, cc); this.line(x1, y0, x1, y1, cc); }
        this.line(b.cx - 3, b.cy, b.cx + 3, b.cy, cc); this.line(b.cx, b.cy - 3, b.cx, b.cy + 3, cc);
        bottom(b.stage === 0 ? 'Box: corner 1 [EXE]' : 'Box: corner 2 [EXE]'); return;
      }
      if (G.trace) {
        const t = G.trace, x = this.fromPxX(t.px), y = this.evalY(t.fi, x);
        topLine(this.fnName(t.fi) + '=' + this.ctext(this.Y[t.fi].toks), C ? COLORS[t.fi % COLORS.length] : this.ink());
        if (isFinite(y)) cross(x, y);
        bottom('X=' + fmtG(x, 7) + ' Y=' + (isFinite(y) ? fmtG(y, 7) : ''));
        return;
      }
      if (G.prompt) { bottom(G.prompt.label + this.lineText(G.prompt.line) + '_'); return; }
      if (G.solv) {
        const S = G.solv, names = { root: 'ROOT', max: 'MAX', min: 'MIN', yicpt: 'Y-ICEPT', isct: 'ISCT', ycal: 'Y-CAL', xcal: 'X-CAL', integ: '∫dx' };
        topLine(names[S.kind] + (S.pts.length > 1 ? ' ' + (S.i + 1) + '/' + S.pts.length + ' ◄►' : ''), C ? [0, 0, 0] : this.ink());
        if (S.kind === 'integ') { bottom('∫dx=' + fmtG(S.val, 9)); return; }
        if (S.none) { bottom('Not Found'); return; }
        const [x, y] = S.pts[S.i]; cross(x, y); bottom('X=' + fmtG(x, 7) + ' Y=' + fmtG(y, 7)); return;
      }
      if (G.sub === 'zoom') return this.fbar(['BOX', 'IN', 'OUT', 'AUTO', 'SQUARE', 'ORIG']);
      if (G.sub === 'gsolv') return this.fbar(['ROOT', 'MAX', 'MIN', 'Y-ICEPT', 'ISCT', '▷']);
      if (G.sub === 'gsolv2') return this.fbar(['Y-CAL', 'X-CAL', '∫dx', '', '', '▷']);
      this.fbar(['TRACE', 'ZOOM', 'V-WIN', 'SKETCH', 'G-SOLV', 'G⇔T']);
    }
    vwinFields() { return [['Xmin', 'Xmin'], ['max', 'Xmax'], ['scale', 'Xscl'], ['Ymin', 'Ymin'], ['max', 'Ymax'], ['scale', 'Yscl']]; }
    vwinKey(k) {
      const V = this.gr.vw, F = this.vwinFields(), f = F6.indexOf(k);
      const commit = () => { if (V.line.toks.length) { this.win[F[V.sel][1]] = this.evalNum(V.line); V.line = new Line(); } };
      if (k === 'exit') { commit(); this.gr.view = 'graph'; return; }
      if (f === 0) { Object.assign(this.win, this.win0); return; }
      if (f === 1) { Object.assign(this.win, { Xmin: -3 * Math.PI, Xmax: 3 * Math.PI, Xscl: Math.PI / 2, Ymin: -1.6, Ymax: 1.6, Yscl: 0.5 }); return; }
      if (f === 2) { Object.assign(this.win, { Xmin: -10, Xmax: 10, Xscl: 1, Ymin: -10, Ymax: 10, Yscl: 1 }); return; }
      if (k === 'up' || k === 'down' || k === 'exe') { commit(); V.sel = (V.sel + (k === 'up' ? F.length - 1 : 1)) % F.length; return; }
      this.editKey(V.line, k);
    }
    drawVwin() {
      const V = this.gr.vw, F = this.vwinFields();
      this.text(0, 0, this.label('View Window').padEnd(this.cols), { inv: true });
      F.forEach(([lab, key], j) => { if (j + 1 >= this.R) return; const sel = j === V.sel; this.text(0, j + 1, lab.padEnd(6) + ':'); if (sel && V.line.toks.length) this.drawLine(V.line, j + 1, lab.padEnd(6) + ':'); else this.text(7, j + 1, fmtG(this.win[key], 8), { inv: sel }); });
      const dot = (this.win.Xmax - this.win.Xmin) / (this.W - 1);
      if (this.R > 7) this.text(0, 7, 'dot   :' + fmtG(dot, 6));
      this.fbar(['INITIAL', 'TRIG', 'STD', '', '', '']);
    }

    /* ================= TABLE ================= */
    tableKey(k) {
      const T = this.tb, f = F6.indexOf(k);
      if (T.view === 'set') {
        const F = ['start', 'end', 'step'], S = T.set;
        const commit = () => { if (S.line.toks.length) { T[F[S.sel]] = this.evalNum(S.line); S.line = new Line(); } };
        if (k === 'exit') { commit(); T.view = 'list'; return; }
        if (k === 'up' || k === 'down' || k === 'exe') { commit(); S.sel = (S.sel + (k === 'up' ? 2 : 1)) % 3; return; }
        this.editKey(S.line, k); return;
      }
      if (T.view === 'table') {
        const n = this.tRowsC().length, act = this.activeY();
        if (k === 'exit' || f === 0) { T.view = 'list'; return; }
        if (k === 'down') T.row = Math.min(n - 1, T.row + 1); if (k === 'up') T.row = Math.max(0, T.row - 1);
        if (k === 'right') T.col = Math.min(act.length, T.col + 1); if (k === 'left') T.col = Math.max(0, T.col - 1);
        if (f === 5) { this.tbPlot = true; this.app = 'graph'; this.gr.view = 'graph'; }
        return;
      }
      // function list shared with GRAPH
      const G = this.gr;
      if (G.editing) { this.app = 'graph'; this.graphKey(k); this.app = 'table'; return; }
      if (f === 4) { T.view = 'set'; return; }
      if (f === 5) { if (T.step <= 0 || T.end < T.start) { this.msg = ['Range ERROR', 'Press:[EXIT]']; return; } T.view = 'table'; T.row = 0; T.col = 0; return; }
      this.app = 'graph'; this.graphKey(k); this.app = 'table';
    }
    tRowsC() { const T = this.tb, out = []; for (let x = T.start, i = 0; x <= T.end + 1e-9 && i < 999; i++, x = T.start + i * T.step) out.push(+x.toPrecision(12)); return out; }
    drawTableApp() {
      const T = this.tb;
      if (T.view === 'set') {
        this.text(0, 0, this.label('Table Setting').padEnd(this.cols), { inv: true });
        ['Start', 'End', 'Step'].forEach((l, j) => { const sel = j === T.set.sel, key = ['start', 'end', 'step'][j]; this.text(0, j + 1, l.padEnd(5) + ':'); if (sel && T.set.line.toks.length) this.drawLine(T.set.line, j + 1, l.padEnd(5) + ':'); else this.text(6, j + 1, fmtG(T[key], 8), { inv: sel }); });
        this.fbar(['', '', '', '', '', '']); return;
      }
      if (T.view === 'table') {
        const xs = this.tRowsC(), act = this.activeY(), cw = this.color ? 8 : 7, ncol = Math.max(1, Math.floor(this.cols / cw) - 1), rows = this.R - 2;
        const left = Math.max(0, T.col - ncol), cols = [{ n: 'X', f: (x) => x }].concat(act.slice(left, left + ncol).map((i) => ({ n: this.fnName(i).replace('(X)', ''), f: (x) => this.evalY(i, x), i })));
        cols.forEach((c, j) => this.text(j * cw, 0, c.n.padStart(Math.ceil(cw / 2) + 1).slice(0, cw), { fg: this.color && c.i !== undefined ? COLORS[c.i % COLORS.length] : this.ink() }));
        const top = Math.max(0, T.row - rows + 1);
        for (let r = 0; r < rows && top + r < xs.length; r++) cols.forEach((c, j) => { const v = c.f(xs[top + r]), s = isFinite(v) ? fmtG(v, cw - 2) : 'ERROR'; this.text(j * cw, r + 1, s.padStart(cw - 1).slice(-(cw - 1)), { inv: top + r === T.row && j === T.col - left + (T.col > 0 && left ? 0 : 0) }); });
        const cur = T.col === 0 ? xs[T.row] : this.evalY(act[T.col - 1], xs[T.row]);
        this.text(0, this.R - 1, fmtG(cur, 12));
        this.fbar(['FORM', '', '', '', '', 'G-PLT']); return;
      }
      this.app = 'graph'; const v = this.gr.view; this.gr.view = 'list'; this.drawGraphApp(); this.gr.view = v; this.app = 'table';
      this.fbar(['SELECT', 'DELETE', 'TYPE', '', 'SET', 'TABLE']);
    }

    /* ================= STATISTICS ================= */
    statKey(k) {
      const S = this.st, f = F6.indexOf(k), L = this.c.L;
      if (S.view === 'res') {
        if (k === 'exit') { S.view = 'list'; S.res = null; return; }
        if (k === 'down') S.rtop = Math.min((S.res.length || 1) - 1, (S.rtop || 0) + 1); if (k === 'up') S.rtop = Math.max(0, (S.rtop || 0) - 1);
        if (S.reg && f === 0) { this.Y[0].toks = S.reg.toks; this.Y[0].on = true; this.msg = ['Copied to Y1', 'Press:[EXIT]']; return; }
        if (S.reg && f === 5) { S.view = 'graph'; return; }
        return;
      }
      if (S.view === 'graph') { if (k === 'exit') S.view = S.res ? 'res' : 'list'; return; }
      if (S.sub) {
        if (k === 'exit') { S.sub = S.sub === 'reg' ? 'calc' : null; return; }
        if (S.sub === 'calc') { if (f === 0) this.stat1(); else if (f === 1) this.stat2(); else if (f === 2) S.sub = 'reg'; return; }
        if (S.sub === 'reg') { const kinds = ['lin', 'quad', 'cubic', 'log', 'exp', 'pwr']; if (f >= 0) { S.sub = null; this.regress(kinds[f]); } return; }
        return;
      }
      if (S.editing) {
        if (k === 'exe' || k === 'up' || k === 'down') { const v = this.evalNum(S.line), col = L[S.c] || (L[S.c] = []); while (col.length < S.r) col.push(0); col[S.r] = v; S.editing = false; S.line = new Line(); if (k !== 'up') S.r++; else S.r = Math.max(0, S.r - 1); return; }
        if (k === 'exit') { S.editing = false; S.line = new Line(); return; }
        this.editKey(S.line, k); return;
      }
      if (k === 'left') S.c = Math.max(1, S.c - 1); else if (k === 'right') S.c = Math.min(6, S.c + 1);
      else if (k === 'up') S.r = Math.max(0, S.r - 1); else if (k === 'down') S.r = Math.min((L[S.c] || []).length, S.r + 1);
      else if (f === 0) { S.reg = null; S.view = 'graph'; }
      else if (f === 1) S.sub = 'calc';
      else if (f === 4) { const col = L[S.c] || []; if (S.r < col.length) col.splice(S.r, 1); }
      else if (f === 5) { L[S.c] = []; S.r = 0; }
      else if (f < 0) { const t = this.tokC(k, S.line); if (t) { S.editing = true; S.line = new Line(); S.line.ins(t); } }
    }
    stat1() {
      const x = (this.c.L[1] || []).slice(), n = x.length; if (!n) { this.msg = ['Dimension ERROR', 'List 1 is empty']; return; }
      const s = x.slice().sort((a, b) => a - b), sum = x.reduce((a, b) => a + b, 0), m = sum / n, sq = x.reduce((a, b) => a + b * b, 0), vp = x.reduce((a, b) => a + (b - m) ** 2, 0);
      const med = (a) => (a.length % 2 ? a[(a.length - 1) / 2] : (a[a.length / 2 - 1] + a[a.length / 2]) / 2);
      const lo = s.slice(0, Math.floor(n / 2)), hi = s.slice(Math.ceil(n / 2));
      this.st.res = [['x̄', m], ['Σx', sum], ['Σx²', sq], ['σx', Math.sqrt(vp / n)], ['sx', n > 1 ? Math.sqrt(vp / (n - 1)) : NaN], ['n', n], ['minX', s[0]], ['Q1', lo.length ? med(lo) : s[0]], ['Med', med(s)], ['Q3', hi.length ? med(hi) : s[n - 1]], ['maxX', s[n - 1]]];
      this.st.title = '1-Variable'; this.st.reg = null; this.st.view = 'res'; this.st.sub = null; this.st.rtop = 0;
    }
    pairs() { const x = this.c.L[1] || [], y = this.c.L[2] || [], n = Math.min(x.length, y.length); if (n < 2 || x.length !== y.length) throw new Eos.EosError('DIM'); return [x.slice(0, n), y.slice(0, n), n]; }
    stat2() {
      const [x, y, n] = this.pairs(), S = (a) => a.reduce((p, q) => p + q, 0), mx = S(x) / n, my = S(y) / n;
      const vx = S(x.map((v) => (v - mx) ** 2)), vy = S(y.map((v) => (v - my) ** 2));
      this.st.res = [['x̄', mx], ['Σx', S(x)], ['Σx²', S(x.map((v) => v * v))], ['σx', Math.sqrt(vx / n)], ['sx', Math.sqrt(vx / (n - 1))], ['n', n], ['ȳ', my], ['Σy', S(y)], ['Σy²', S(y.map((v) => v * v))], ['σy', Math.sqrt(vy / n)], ['sy', Math.sqrt(vy / (n - 1))], ['Σxy', S(x.map((v, i) => v * y[i]))], ['minX', Math.min(...x)], ['maxX', Math.max(...x)], ['minY', Math.min(...y)], ['maxY', Math.max(...y)]];
      this.st.title = '2-Variable'; this.st.reg = null; this.st.view = 'res'; this.st.sub = null; this.st.rtop = 0;
    }
    polyFit(x, y, deg) {
      const rows = []; for (let r = 0; r <= deg; r++) { const row = []; for (let c = 0; c <= deg; c++) row.push(x.reduce((s, v) => s + v ** (r + c), 0)); row.push(x.reduce((s, v, i) => s + v ** r * y[i], 0)); rows.push(row); }
      const sol = Ti84.solveSystem(rows, deg + 1); if (sol.type !== 'one') throw new Eos.EosError('MATH'); return sol.x;   // [c0, c1, …]
    }
    regress(kind) {
      const [x, y, n] = this.pairs(), mean = (a) => a.reduce((p, q) => p + q, 0) / a.length;
      let f, coefs, form, toks, rr = null;
      const T = (parts) => parts.flatMap((p) => (typeof p === 'number' ? numToks(p) : [p]));
      const X = { t: 'xv' }, plus = { t: 'op', v: '+' }, times = { t: 'op', v: '×' }, pow = { t: 'op', v: '^' };
      if (kind === 'lin' || kind === 'quad' || kind === 'cubic') {
        const deg = { lin: 1, quad: 2, cubic: 3 }[kind], c = this.polyFit(x, y, deg);
        f = (v) => c.reduce((s, ci, i) => s + ci * v ** i, 0);
        const abc = c.slice().reverse(); coefs = abc.map((v, i) => ['abcd'[i], v]);
        form = deg === 1 ? 'y=ax+b' : deg === 2 ? 'y=ax²+bx+c' : 'y=ax³+bx²+cx+d';
        toks = T(abc.flatMap((v, i) => { const p = deg - i, part = [{ t: '(' }, v, { t: ')' }]; return (i ? [plus] : []).concat(part, p ? [times, X] : [], p > 1 ? [pow, { t: 'd', v: String(p) }] : []); }));
        if (deg === 1) { const mx = mean(x), my = mean(y), sxy = x.reduce((s, v, i) => s + (v - mx) * (y[i] - my), 0), sxx = x.reduce((s, v) => s + (v - mx) ** 2, 0), syy = y.reduce((s, v) => s + (v - my) ** 2, 0); rr = sxy / Math.sqrt(sxx * syy); }
      } else {
        const tx = kind === 'log' ? x.map(Math.log) : kind === 'pwr' ? x.map(Math.log) : x, ty = kind === 'exp' || kind === 'pwr' ? y.map(Math.log) : y;
        if (tx.some((v) => !isFinite(v)) || ty.some((v) => !isFinite(v))) throw new Eos.EosError('MATH');
        const [b0, b1] = this.polyFit(tx, ty, 1);
        if (kind === 'log') { const a = b0, b = b1; f = (v) => a + b * Math.log(v); coefs = [['a', a], ['b', b]]; form = 'y=a+b·lnx'; toks = T([{ t: '(' }, a, { t: ')' }, plus, { t: '(' }, b, { t: ')' }, times, { t: 'fn', v: 'ln' }, X, { t: ')' }]); }
        else if (kind === 'exp') { const a = Math.exp(b0), b = b1; f = (v) => a * Math.exp(b * v); coefs = [['a', a], ['b', b]]; form = 'y=a·e^(bx)'; toks = T([{ t: '(' }, a, { t: ')' }, times, { t: 'fn', v: 'ex' }, { t: '(' }, b, { t: ')' }, times, X, { t: ')' }]); }
        else { const a = Math.exp(b0), b = b1; f = (v) => a * v ** b; coefs = [['a', a], ['b', b]]; form = 'y=a·x^b'; toks = T([{ t: '(' }, a, { t: ')' }, times, X, pow, { t: '(' }, b, { t: ')' }]); }
        const mtx = mean(tx), mty = mean(ty), sxy = tx.reduce((s, v, i) => s + (v - mtx) * (ty[i] - mty), 0), sxx = tx.reduce((s, v) => s + (v - mtx) ** 2, 0), syy = ty.reduce((s, v) => s + (v - mty) ** 2, 0); rr = sxy / Math.sqrt(sxx * syy);
      }
      const my = mean(y), ssr = y.reduce((s, v, i) => s + (v - f(x[i])) ** 2, 0), sst = y.reduce((s, v) => s + (v - my) ** 2, 0);
      const r2 = rr !== null ? rr * rr : 1 - ssr / sst;
      this.st.res = coefs.concat(rr !== null ? [['r', rr]] : [], [['r²', r2], ['MSe', ssr / Math.max(1, n - coefs.length)]]);
      this.st.title = form; this.st.reg = { f, toks, kind }; this.st.view = 'res'; this.st.rtop = 0;
    }
    drawStat() {
      const S = this.st, C = this.color, L = this.c.L;
      if (S.view === 'res') {
        this.text(0, 0, S.title.slice(0, this.cols).padEnd(this.cols), { inv: true });
        S.res.slice(S.rtop || 0, (S.rtop || 0) + this.R - 1).forEach(([k, v], j) => this.text(0, j + 1, (k.padEnd(5) + '=' + fmtG(v, 10)).slice(0, this.cols)));
        this.fbar(S.reg ? ['COPY', '', '', '', '', 'DRAW'] : ['', '', '', '', '', '']); return;
      }
      if (S.view === 'graph') {
        const x = L[1] || [], y = L[2] || [], n = Math.min(x.length, y.length);
        if (n) { const xmin = Math.min(...x.slice(0, n)), xmax = Math.max(...x.slice(0, n)), ymin = Math.min(...y.slice(0, n)), ymax = Math.max(...y.slice(0, n)), dx = (xmax - xmin) || 1, dy = (ymax - ymin) || 1; Object.assign(this.win, { Xmin: xmin - dx * 0.1, Xmax: xmax + dx * 0.1, Ymin: ymin - dy * 0.15, Ymax: ymax + dy * 0.15, Xscl: Math.pow(10, Math.floor(Math.log10(dx))) || 1, Yscl: Math.pow(10, Math.floor(Math.log10(dy))) || 1 }); }
        this.drawAxes();
        const col = C ? [0, 60, 255] : this.ink();
        for (let i = 0; i < n; i++) { const [px, py] = this.toPx(x[i], y[i]); this.rect(Math.round(px) - 1, Math.round(py) - 1, 3, 3, col); }
        if (S.reg) { let prev = null; for (let px = 0; px < this.W; px++) { const v = S.reg.f(this.fromPxX(px)); if (!isFinite(v)) { prev = null; continue; } const [, py] = this.toPx(0, v); if (prev) this.line(px - 1, prev, px, py, C ? [230, 0, 0] : this.ink()); prev = py; } this.text(0, 0, S.title.slice(0, this.cols)); }
        return;
      }
      const cw = this.color ? 7 : 6, ncol = Math.floor((this.cols - 3) / cw), left = Math.max(1, Math.min(S.c, 7 - ncol)), first = Math.max(1, Math.min(left, S.c - ncol + 1)), rows = this.R - 2;
      this.text(0, 0, 'SUB');
      for (let j = 0; j < ncol && first + j <= 6; j++) this.text(3 + j * cw, 0, (this.listName(first + j)).padStart(cw - 1).slice(0, cw), { inv: first + j === S.c });
      const top = Math.max(0, S.r - rows + 1);
      for (let r = 0; r < rows; r++) {
        this.text(0, r + 1, String(top + r + 1).padStart(2));
        for (let j = 0; j < ncol && first + j <= 6; j++) { const col = L[first + j] || [], v = col[top + r], s = v === undefined ? '' : fmtG(v, cw - 2); this.text(3 + j * cw, r + 1, s.padStart(cw - 1).slice(-(cw - 1)), { inv: first + j === S.c && top + r === S.r && !S.editing }); }
      }
      if (S.editing) this.drawLine(S.line, this.R - 1);
      else { const v = (L[S.c] || [])[S.r]; this.text(0, this.R - 1, v === undefined ? '' : fmtG(v, 14)); }
      this.fbar(S.sub === 'calc' ? ['1-VAR', '2-VAR', 'REG', '', '', ''] : S.sub === 'reg' ? ['ax+b', 'X²', 'X³', 'Log', 'Exp', 'Pwr'] : ['GRAPH', 'CALC', '', '', 'DEL', 'DEL-ALL']);
    }

    /* ================= EQUATION ================= */
    eqnKey(k) {
      const E = this.eq, f = F6.indexOf(k);
      if (E.view === 'top') { if (f === 0) E.view = 'simN'; else if (f === 1) E.view = 'polyN'; else if (f === 2) { E.view = 'solver'; E.solver.res = null; } return; }
      if (E.view === 'simN') { if (k === 'exit') { E.view = 'top'; return; } if (f >= 0 && f <= 4) { E.n = f + 2; E.A = Array.from({ length: E.n }, () => Array(E.n + 1).fill(0)); E.cur = { r: 0, c: 0 }; E.view = 'sim'; } return; }
      if (E.view === 'polyN') { if (k === 'exit') { E.view = 'top'; return; } if (f >= 0 && f <= 4) { E.deg = f + 2; E.co = Array(E.deg + 1).fill(0); E.cur = { r: 0, c: 0 }; E.view = 'poly'; } return; }
      if (E.view === 'sim' || E.view === 'poly') {
        const isSim = E.view === 'sim', rows = isSim ? E.n : 1, cols = isSim ? E.n + 1 : E.deg + 1, c = E.cur;
        const set = (v) => { if (isSim) E.A[c.r][c.c] = v; else E.co[c.c] = v; };
        if (E.editing) {
          if (['exe', 'up', 'down', 'left', 'right'].includes(k) && (k === 'exe' || true)) {
            if (k === 'exe' || k === 'up' || k === 'down') { set(this.evalNum(E.line)); E.editing = false; E.line = new Line(); if (k === 'exe') { c.c++; if (c.c >= cols) { c.c = 0; c.r = (c.r + 1) % rows; } } return; }
          }
          if (k === 'exit') { E.editing = false; E.line = new Line(); return; }
          this.editKey(E.line, k); return;
        }
        if (k === 'exit') { E.view = isSim ? 'simN' : 'polyN'; return; }
        if (k === 'left') c.c = Math.max(0, c.c - 1); else if (k === 'right') c.c = Math.min(cols - 1, c.c + 1);
        else if (k === 'up') c.r = Math.max(0, c.r - 1); else if (k === 'down') c.r = Math.min(rows - 1, c.r + 1);
        else if (f === 0) {
          if (isSim) { const sol = Ti84.solveSystem(E.A, E.n); E.res = sol.type === 'one' ? sol.x.map((v, i) => ['xyzuvw'[i], fmtG(v)]) : [[sol.type === 'none' ? 'No Solution' : 'Infinitely Many Solutions', '']]; }
          else { if (!E.co[0]) throw new Eos.EosError('MATH'); E.res = Ti84.polyRootsN(E.co).map((z, i) => ['x' + (i + 1), z.im ? fmtG(z.re, 8) + (z.im < 0 ? '−' : '+') + fmtG(Math.abs(z.im), 8) + 'i' : fmtG(z.re)]); }
          E.back = E.view; E.view = 'res';
        }
        else if (f === 2) { if (isSim) E.A.forEach((r) => r.fill(0)); else E.co.fill(0); }
        else if (f < 0) { const t = this.tokC(k, E.line); if (t) { E.editing = true; E.line = new Line(); E.line.ins(t); } }
        return;
      }
      if (E.view === 'res') { if (k === 'exit' || f === 0) E.view = E.back; return; }
      if (E.view === 'solver') return this.solverKey(k, f);
    }
    solverKey(k, f) {
      const S = this.eq.solver;
      if (S.res) { if (k === 'exit' || f === 0) S.res = null; return; }
      if (S.stage === 'vars') {
        if (S.editing) {
          if (k === 'exe' || k === 'up' || k === 'down') { this.c.vars[S.vars[S.sel]] = this.evalNum(S.edit); S.editing = false; S.edit = new Line(); if (k === 'up') S.sel = Math.max(0, S.sel - 1); else S.sel = Math.min(S.vars.length - 1, S.sel + 1); return; }
          if (k === 'exit') { S.editing = false; S.edit = new Line(); return; }
          this.editKey(S.edit, k); return;
        }
        if (k === 'exit') { S.stage = null; return; }
        if (k === 'up') S.sel = Math.max(0, S.sel - 1); else if (k === 'down') S.sel = Math.min(S.vars.length - 1, S.sel + 1);
        else if (f === 5) this.solverRun();
        else if (f < 0) { const t = this.tokC(k, S.edit); if (t) { S.editing = true; S.edit = new Line(); S.edit.ins(t); } }
        return;
      }
      if (k === 'exit') { this.eq.view = 'top'; return; }
      if (k === 'exe' || f === 5) {
        const vars = []; for (const t of S.line.toks) { const v = t.t === 'xv' ? 'x' : t.t === 'var' ? t.v : null; if (v && !vars.includes(v)) vars.push(v); }
        if (!vars.length) throw new Eos.EosError('SYNTAX');
        S.vars = vars; S.sel = 0; S.stage = 'vars'; for (const v of vars) if (typeof num(this.c.vars[v]) !== 'number') this.c.vars[v] = 0;
        if (f === 5) this.solverRun();
        return;
      }
      this.editKey(S.line, k);
    }
    solverRun() {
      const S = this.eq.solver, c = this.c, v = S.vars[S.sel], toks = S.line.toks, eq = toks.findIndex((t) => t.t === 'eqs');
      const L = eq < 0 ? toks : toks.slice(0, eq), Rt = eq < 0 ? null : toks.slice(eq + 1);
      const ev = (part, x) => { const sv = c.vars[v], sb = c.xBind; c.vars[v] = x; if (v === 'x') c.xBind = x; try { return num(c.evaluate(part)); } finally { c.vars[v] = sv; c.xBind = sb; } };
      const fn = (x) => ev(L, x) - (Rt ? ev(Rt, x) : 0);
      const r = Pro.solve(fn, num(c.vars[v]) || 0);
      if (!isFinite(r)) throw new Eos.EosError('MATH');
      c.vars[v] = r; if (v === 'x') c.vars.x = r;
      S.res = [[v.toUpperCase(), fmtG(r)], ['Lft', fmtG(ev(L, r))], ['Rgt', fmtG(Rt ? ev(Rt, r) : 0)]];
    }
    drawEqn() {
      const E = this.eq;
      if (E.view === 'top') { this.text(0, 0, 'Equation'.padEnd(this.cols), { inv: true }); ['F1:Simultaneous', 'F2:Polynomial', 'F3:Solver'].forEach((s, j) => this.text(0, j + 2, s)); this.fbar(['SIMUL', 'POLY', 'SOLVER', '', '', '']); return; }
      if (E.view === 'simN' || E.view === 'polyN') { this.text(0, 0, (E.view === 'simN' ? 'Number of Unknowns?' : 'Polynomial Degree?').slice(0, this.cols)); this.fbar(['2', '3', '4', '5', '6', '']); return; }
      if (E.view === 'sim' || E.view === 'poly') {
        const isSim = E.view === 'sim', rows = isSim ? E.n : 1, cols = isSim ? E.n + 1 : E.deg + 1, c = E.cur, cw = this.color ? 6 : 5, vis = Math.max(1, Math.floor((this.cols - 2) / cw)), left = Math.max(0, Math.min(c.c - vis + 1, cols - vis));
        this.text(0, 0, (isSim ? 'a₁x+b₁y…=d' : 'aX^' + E.deg + '+…').slice(0, this.cols));
        for (let j = 0; j < vis && left + j < cols; j++) this.text(2 + j * cw, 1, ('abcdefg'[left + j]).padStart(Math.ceil(cw / 2)));
        for (let r = 0; r < rows && r < this.R - 3; r++) { this.text(0, r + 2, String(r + 1)); for (let j = 0; j < vis && left + j < cols; j++) { const v = isSim ? E.A[r][left + j] : E.co[left + j]; this.text(2 + j * cw, r + 2, fmtG(v, cw - 2).padStart(cw - 1).slice(-(cw - 1)), { inv: r === c.r && left + j === c.c && !E.editing }); } }
        if (E.editing) this.drawLine(E.line, this.R - 1); else { const v = isSim ? E.A[c.r][c.c] : E.co[c.c]; this.text(0, this.R - 1, fmtG(v, 14)); }
        this.fbar(['SOLVE', '', 'CLEAR', '', '', '']); return;
      }
      if (E.view === 'res') { E.res.slice(0, this.R).forEach(([k, v], j) => this.text(0, j, (k + (v ? '=' + v : '')).slice(0, this.cols))); this.fbar(['REPEAT', '', '', '', '', '']); return; }
      // solver
      const S = E.solver;
      if (S.res) { this.text(0, 0, 'Solve'.padEnd(this.cols), { inv: true }); S.res.forEach(([k, v], j) => this.text(0, j + 1, (k + '=' + v).slice(0, this.cols))); this.fbar(['REPEAT', '', '', '', '', '']); return; }
      this.text(0, 0, 'Eq:'); this.drawLine(S.line, 1, '', S.stage !== 'vars');
      if (S.stage === 'vars') S.vars.forEach((v, j) => { if (j + 2 >= this.R) return; const lab = v.toUpperCase() + '='; if (S.editing && j === S.sel) this.drawLine(S.edit, j + 2, lab); else this.text(0, j + 2, (lab + fmtG(num(this.c.vars[v]) || 0, 10)).slice(0, this.cols), { inv: j === S.sel }); });
      this.fbar(['', '', '', '', '', S.stage === 'vars' ? 'SOLVE' : 'SOLVE']);
    }
  }
  CasioG.fracOf = fracOf;
  if (isNode) module.exports = { CasioG }; else root.CasioG = CasioG;
})(typeof self !== 'undefined' ? self : this);
