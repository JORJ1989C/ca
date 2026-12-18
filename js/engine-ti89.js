/* TI-89 Titanium / TI-92 Plus / Voyage 200-style CAS calculator, written for this museum.
   Home screen with the F1–F6 toolbar, history and entry line, plus the Y= editor, Window,
   Graph (trace, zoom, F5 Math: zero, min, max, intersection, dy/dx, ∫) and Table, all on the
   shared CAS layer (js/cas.js). */
(function (root) {
  const isNode = typeof module !== 'undefined' && module.exports;
  const { CAS, NspireCAS } = isNode ? require('./cas.js') : { CAS: root.CAS, NspireCAS: root.NspireCAS };
  const Nspire = isNode ? require('./engine-nspire.js').Nspire : root.Nspire;
  const fmtN = Nspire.fmtN, parseN = Nspire.parseN;
  const TOOLBAR = {
    f1: ['Tools', ['Clear Home', 'Copy last answer', 'About']],
    f2: ['Algebra', ['solve(', 'factor(', 'expand(', 'zeros(', 'approx(', 'comDenom(', 'propFrac(', 'cSolve(', 'cZeros(', 'simplify(']],
    f3: ['Calc', ['d(', '∫(', 'limit(', 'Σ(', 'Π(', 'taylor(', 'nDeriv(', 'nInt(']],
    f4: ['Other', ['Define ', 'DelVar ', 'ClrHome', '|', '→']],
    f5: ['PrgmIO', ['Disp (not in this museum)']],
    f6: ['Clean Up', ['Clear a–z', 'NewProb']],
  };
  class TI89 extends NspireCAS {
    constructor(o = {}) {
      super(Object.assign({ w: 160, h: 100, color: false }, o));
      this.t89 = true; this.scale = 1; this.cw = 6; this.ch = 8; this.top = 9;
      this.v = 'home'; this.hm = this.newPage('calc'); this.gp = this.newPage('graph'); this.gp.entry = false;
      this.gp.win = { Xmin: -10, Xmax: 10, Ymin: -10, Ymax: 10, Xscl: 1, Yscl: 1 };
      this.ysel = 0; this.yed = null; this.tbl = { start: 0, step: 1, top: 0, col: 0 }; this.wsel = 0; this.wed = null;
      this.render();
    }
    get page() { return this.v === 'home' ? this.hm : this.gp; }
    textMode() { return !!this.power && !this.pop && !this.err; }
    gArea() { return { x0: 0, y0: 9, w: this.W, h: this.H - 18 }; }
    press(k) {
      if (k === 'on' || k === 'home') { if (!this.power) { this.power = true; this.render(); return; } }
      if (k === 'off') { this.power = false; this.render(); return; }
      if (!this.power) return;
      if (this.err) { if (['esc', 'enter', 'clear'].includes(k)) this.err = null; this.render(); return; }
      try { this.key(k); }
      catch (e) { if (e instanceof Nspire.NErr) this.err = e.message; else if (e && e.name === 'EosError') this.err = 'Error'; else throw e; }
      this.render();
    }
    key(k) {
      if (k === 'exe') k = 'enter';
      if (this.pop) { const k2 = k === 'enter' ? 'exe' : k === 'esc' ? 'exit' : k.startsWith('T:') && /^[1-9]$/.test(k[2]) ? k[2] : k; return this.popKey(k2); }
      const views = { home: 'home', yeq: 'yeq', window: 'window', graph: 'graph', tblset: 'tblset', table: 'table' };
      if (views[k]) { if (this.v !== k) { this.wsel = 0; this.wed = null; } this.v = k; this.gp.trace = null; return; }
      if (k === 'apps') { this.popup(['Home', 'Y= Editor', 'Window Editor', 'Graph', 'Table'], (t, i) => { this.v = ['home', 'yeq', 'window', 'graph', 'table'][i]; }); return; }
      if (k === 'mode') { this.popup(['Angle: ' + (this.env.angle === 'deg' ? 'DEGREE' : 'RADIAN'), 'Exact/Approx: ' + (this.approxMode ? 'APPROXIMATE' : 'AUTO')], (t, i) => { if (i === 0) this.env.angle = this.env.angle === 'deg' ? 'rad' : 'deg'; else this.approxMode = !this.approxMode; }); return; }
      switch (this.v) {
        case 'home': return this.homeKey89(k);
        case 'yeq': return this.yeqKey89(k);
        case 'window': case 'tblset': return this.formKey89(k);
        case 'graph': return this.graphKey89(k);
        case 'table': return this.tableKey89(k);
      }
    }
    insert(ed, t) { ed.text = ed.text.slice(0, ed.pos) + t + ed.text.slice(ed.pos); ed.pos += t.length; }
    homeKey89(k) {
      const p = this.hm, ed = p.ed;
      if (TOOLBAR[k]) {
        const [, items] = TOOLBAR[k];
        this.popup(items, (t) => {
          if (t === 'Clear Home' || t === 'ClrHome') { p.hist = []; return; }
          if (t === 'Copy last answer') { const h = p.hist[p.hist.length - 1]; if (h) this.insert(ed, h.out); return; }
          if (t === 'About') { this.err = 'Museum T-89 · CAS: Algebrite'; return; }
          if (t === 'Clear a–z') { if (CAS.ready) for (const c of 'abcdefghijklmnopqrstuvwxyz') CAS.run(c + '=quote(' + c + ')'); for (const c of 'abcdefghijklmnopqrstuvwxyz') this.env.vars.delete(c); return; }
          if (t === 'NewProb') { p.hist = []; if (CAS.ready) CAS.run('clearall'); this.env.vars.clear(); this.env.fns.clear(); return; }
          if (/not in this museum/.test(t)) return;
          this.insert(ed, t);
        });
        return;
      }
      if (k === 'catalog' || k === 'var') {
        const items = k === 'var' ? [...this.env.vars.keys()].filter((n) => n !== 'ans').concat([...this.env.fns.keys()].map((n) => n + '(')) : ['approx(', 'cSolve(', 'cZeros(', 'comDenom(', 'cos(', 'd(', 'Define ', 'DelVar ', 'det(', 'expand(', 'factor(', 'gcd(', 'inv(', 'lcm(', 'limit(', 'ln(', 'log(', 'mod(', 'nDeriv(', 'nInt(', 'nSolve(', 'propFrac(', 'simplify(', 'sin(', 'solve(', 'tan(', 'taylor(', 'zeros(', 'Σ(', 'Π(', '∫(', '√('];
        if (!items.length) { this.err = 'No variables yet'; return; }
        this.popup(items, (t) => this.insert(ed, t)); return;
      }
      if (k === 'up') { p.sel = p.sel < 0 ? p.hist.length - 1 : Math.max(0, p.sel - 1); return; }
      if (k === 'down') { if (p.sel >= 0) p.sel = p.sel + 1 >= p.hist.length ? -1 : p.sel + 1; return; }
      if (k === 'enter' && p.sel >= 0) { const h = p.hist[p.sel]; this.insert(ed, h.out); p.sel = -1; return; }
      if (k === 'clear' || k === 'esc') { if (p.sel >= 0) p.sel = -1; else { ed.text = ''; ed.pos = 0; } return; }
      if (k === 'enter' || k === 'approx') return this.calcRun(p, k === 'approx');
      if (p.sel >= 0) p.sel = -1;
      if (!ed.text && ['+', '*', '/', '^', 'T:+', 'T:*', 'T:/', 'T:^', 'sto'].includes(k) && p.hist.length) { ed.text = 'ans'; ed.pos = 3; }
      this.edKey(ed, k);
    }
    /* ---------- Y= editor ---------- */
    yeqKey89(k) {
      const g = this.gp, n = Math.max(g.fns.length + 1, 8);
      if (this.yed) {
        if (k === 'enter') { const src = this.yed.text.trim(); if (src) g.fns[this.ysel] = { src, ast: parseN(src) }; else g.fns[this.ysel] = undefined; this.yed = null; this.ysel = Math.min(this.ysel + 1, 98); return; }
        if (k === 'esc') { this.yed = null; return; }
        this.edKey(this.yed, k); return;
      }
      if (k === 'up') this.ysel = Math.max(0, this.ysel - 1); else if (k === 'down') this.ysel = Math.min(n - 1, this.ysel + 1);
      else if (k === 'f4') { const f = g.fns[this.ysel]; if (f) { f.off = !f.off; f.ast = f.off ? null : parseN(f.src); } }
      else if (k === 'clear' || k === 'del') g.fns[this.ysel] = undefined;
      else if (k === 'enter') { const f = g.fns[this.ysel]; this.yed = { text: f ? f.src : '', pos: f ? f.src.length : 0 }; }
      else { const t = this.keyText(k); if (t !== null) { this.yed = { text: '', pos: 0 }; this.edKey(this.yed, k); } }
    }
    /* ---------- Window / Table setup ---------- */
    formFields() { return this.v === 'window' ? [['xmin', 'Xmin'], ['xmax', 'Xmax'], ['xscl', 'Xscl'], ['ymin', 'Ymin'], ['ymax', 'Ymax'], ['yscl', 'Yscl']].map(([l, k2]) => [l, () => this.gp.win[k2], (v) => { this.gp.win[k2] = v; }]) : [['tblStart', () => this.tbl.start, (v) => { this.tbl.start = v; }], ['Δtbl', () => this.tbl.step, (v) => { if (v === 0) this.err = 'Δtbl cannot be 0'; else this.tbl.step = v; }]]; }
    formKey89(k) {
      const F = this.formFields(); this.wsel = Math.min(this.wsel, F.length - 1);
      if (this.wed) {
        if (k === 'enter' || k === 'up' || k === 'down') { const v = this.env.ev(parseN(this.wed.text)); if (typeof v !== 'number') throw new Nspire.NErr('Data type'); F[this.wsel][2](v); this.wed = null; this.wsel = (this.wsel + (k === 'up' ? F.length - 1 : 1)) % F.length; return; }
        if (k === 'esc') { this.wed = null; return; }
        this.edKey(this.wed, k); return;
      }
      if (k === 'up') this.wsel = (this.wsel + F.length - 1) % F.length; else if (k === 'down' || k === 'enter') this.wsel = (this.wsel + 1) % F.length;
      else if (k === 'esc') this.v = 'home';
      else { const t = this.keyText(k); if (t !== null) { this.wed = { text: '', pos: 0 }; this.edKey(this.wed, k); } }
    }
    /* ---------- Graph ---------- */
    live() { return this.gp.fns.map((f, i) => i).filter((i) => this.gp.fns[i] && this.gp.fns[i].ast); }
    graphKey89(k) {
      const g = this.gp;
      if (g.prompt || g.trace) return this.graphKeyN(g, k === 'esc' ? 'esc' : k);
      if (k === 'f2') { this.popup(['ZoomBox (use F2 again)', 'ZoomIn', 'ZoomOut', 'ZoomStd', 'ZoomTrig', 'ZoomSqr', 'ZoomFit'], (t) => { const w = g.win; if (t === 'ZoomIn') this.zoomN(g, 0.5); if (t === 'ZoomOut') this.zoomN(g, 2); if (t === 'ZoomStd') Object.assign(w, { Xmin: -10, Xmax: 10, Ymin: -10, Ymax: 10 }); if (t === 'ZoomTrig') Object.assign(w, { Xmin: -3 * Math.PI, Xmax: 3 * Math.PI, Ymin: -4, Ymax: 4 }); if (t === 'ZoomSqr') { const a = this.gArea(), ppu = a.w / (w.Xmax - w.Xmin), cy = (w.Ymin + w.Ymax) / 2, half = a.h / ppu / 2; w.Ymin = cy - half; w.Ymax = cy + half; } if (t === 'ZoomFit') this.zoomFit(g); }); return; }
      if (k === 'f3') { const L = this.live(); if (L.length) g.trace = { fi: L[0], x: (g.win.Xmin + g.win.Xmax) / 2 }; return; }
      if (k === 'f5') {
        const L = this.live(); if (!L.length) { this.err = 'No functions selected'; return; }
        this.popup(['Value (trace)', 'Zero', 'Minimum', 'Maximum', 'Intersection', 'Derivatives dy/dx', '∫f(x)dx', 'Clear marks'], (t) => {
          if (t === 'Clear marks') { g.marks = []; return; }
          if (t === 'Value (trace)') { g.trace = { fi: L[0], x: 0 }; return; }
          if (t === 'Derivatives dy/dx') { g.trace = { fi: L[0], x: 0, deriv: true }; return; }
          if (t === 'Intersection') { if (L.length < 2) { this.err = 'Need two functions'; return; } this.analyze(g, 'isct', L[0], L[1]); return; }
          this.analyze(g, { Zero: 'zero', Minimum: 'min', Maximum: 'max', '∫f(x)dx': 'int' }[t], L[0]);
        });
        return;
      }
      if (['left', 'right', 'up', 'down'].includes(k)) return this.graphKeyN(g, k);
      if (k === 'esc') this.v = 'home';
    }
    /* ---------- Table ---------- */
    tableKey89(k) { if (k === 'down') this.tbl.top++; else if (k === 'up') this.tbl.top = Math.max(-50, this.tbl.top - 1); else if (k === 'right') this.tbl.col++; else if (k === 'left') this.tbl.col = Math.max(0, this.tbl.col - 1); else if (k === 'esc') this.v = 'home'; }
    /* ---------- drawing ---------- */
    t(x, y, s, inv) { const ink = this.ink(); if (inv) this.rect(x - 1, y - 1, s.length * 6 + 1, 9, ink); this.textPx(x, y, s, inv ? [190, 198, 178] : ink); }
    toolbar(labels) {
      const w = Math.floor(this.W / labels.length), ink = this.ink();
      this.rect(0, 8, this.W, 1, ink);
      labels.forEach((l, i) => { const x = i * w, s = l.slice(0, Math.floor((w - 1) / 6)); this.textPx(x + (i ? 2 : 1), 0, s, ink); if (i) this.rect(x, 0, 1, 8, ink); });
    }
    statusLine(view) { const ink = this.ink(), y = this.H - 8; this.rect(0, y - 1, this.W, 9, [190, 198, 178]); this.rect(0, y - 1, this.W, 1, ink); const s = [view, this.env.angle === 'deg' ? 'DEG' : 'RAD', this.approxMode ? 'APPROX' : 'AUTO', 'FUNC', this.shift ? (this.shift === 'alpha' ? '♦' : '2ND') : ''].join(' ').trim(); this.textPx(1, y + 1, s.slice(0, Math.floor(this.W / 6)), ink); }
    render() {
      if (!this.t89) return;
      this.clear();
      if (!this.power) return;
      switch (this.v) {
        case 'home': this.drawHome89(); break;
        case 'yeq': this.drawYeq89(); break;
        case 'window': case 'tblset': this.drawForm89(); break;
        case 'graph': this.drawGraph89(); break;
        case 'table': this.drawTable89(); break;
      }
      if (this.pop) this.drawPopup();
      if (this.err) { const ink = this.ink(), w = Math.min(this.W - 8, Math.max(60, this.err.length * 6 + 10)), x = (this.W - w) / 2, y = this.H / 2 - 14; this.rect(x - 1, y - 1, w + 2, 30, ink); this.rect(x, y, w, 28, [190, 198, 178]); this.rect(x, y, w, 9, ink); this.textPx(x + 3, y + 1, 'ERROR', [190, 198, 178]); this.textPx(x + 3, y + 11, this.err.slice(0, Math.floor((w - 6) / 6)), ink); this.textPx(x + 3, y + 19, 'ENTER=OK', ink); }
    }
    drawHome89() {
      const p = this.hm, ink = this.ink(), C = Math.floor(this.W / 6);
      this.toolbar(this.W < 200 ? ['Tool', 'Alg', 'Calc', 'Othr', 'PrIO', 'Clr'] : ['Tools', 'Algbra', 'Calc', 'Other', 'PrgmIO', 'Clean']);
      const rows = []; p.hist.forEach((h, i) => { rows.push({ s: '▪' + h.in, l: true, i }); rows.push({ s: h.out, l: false, i }); });
      const y0 = 10, lh = 8, nv = Math.floor((this.H - 30 - y0) / lh), vis = rows.slice(-nv);
      vis.forEach((r, j) => { const y = y0 + j * lh, s = r.l ? r.s.slice(0, C) : (r.s.length > C ? '…' + r.s.slice(-(C - 1)) : r.s); this.t(r.l ? 1 : this.W - s.length * 6 - 1, y, s, p.sel === r.i && !r.l); });
      const ey = this.H - 19; this.rect(0, ey - 2, this.W, 1, ink);
      const ed = p.ed, left = Math.max(0, ed.pos - C + 2); this.textPx(1, ey, ed.text.slice(left, left + C), ink); this.rect(1 + (ed.pos - left) * 6, ey - 1, 1, 9, ink);
      if (p.loading) this.textPx(1, ey - 10, 'Loading CAS…', ink);
      this.statusLine('MAIN');
    }
    drawYeq89() {
      const g = this.gp, C = Math.floor(this.W / 6);
      this.toolbar(this.W < 200 ? ['Tool', 'Zoom', 'Edit', '✓', 'Styl', ''] : ['Tools', 'Zoom', 'Edit', '✓', 'Style', '']);
      const n = Math.max(g.fns.length + 1, 8), rows = Math.floor((this.H - 30) / 9), top = Math.max(0, this.ysel - rows + 1);
      for (let j = 0; j < rows && top + j < n; j++) { const i = top + j, f = g.fns[i], mark = f && !f.off ? '✓' : ' ', s = (mark + 'y' + (i + 1) + '=' + (f ? f.src : '')).slice(0, C); this.t(1, 11 + j * 9, s, i === this.ysel && !this.yed); }
      const ey = this.H - 19; this.rect(0, ey - 2, this.W, 1, this.ink());
      if (this.yed) { const s = 'y' + (this.ysel + 1) + '(x)=' + this.yed.text; this.textPx(1, ey, s.slice(-C), this.ink()); }
      this.statusLine('FUNC');
    }
    drawForm89() {
      const F = this.formFields();
      this.toolbar(this.W < 200 ? ['Tool', 'Zoom', '', '', '', ''] : ['Tools', 'Zoom', '', '', '', '']);
      F.forEach(([l, get], i) => { const y = 12 + i * 10, sel = i === this.wsel; if (sel && this.wed) this.t(4, y, (l + '=' + this.wed.text + '_').slice(0, Math.floor(this.W / 6) - 1)); else this.t(4, y, l + '=' + fmtN(get(), 7), sel); });
      this.statusLine(this.v === 'window' ? 'WINDOW' : 'TBLSET');
    }
    drawGraph89() {
      this.toolbar(this.W < 200 ? ['Tool', 'Zoom', 'Trce', 'ReGr', 'Math', 'Draw'] : ['Tools', 'Zoom', 'Trace', 'ReGrph', 'Math', 'Draw']);
      const g = this.gp, prompt = g.prompt; g.prompt = null;
      try { this.drawGraphN(g); } finally { g.prompt = prompt; }
      if (prompt) { const ink = this.ink(), y = this.H - 9; this.rect(0, y - 1, this.W, 9, [190, 198, 178]); this.textPx(1, y, (prompt.label + prompt.ed.text + '_').slice(0, Math.floor(this.W / 6)), ink); }
      else this.statusLine('GRAPH');
    }
    drawTable89() {
      const g = this.gp, L = this.live(), cw = Math.floor(this.W / 3), cols = [{ n: 'x', f: (x) => x }].concat(L.slice(this.tbl.col, this.tbl.col + 2).map((i) => ({ n: 'y' + (i + 1), f: this.fnEval(g, i) })));
      this.toolbar(this.W < 200 ? ['Tool', 'Setp', '', 'Hdr', '', ''] : ['Tools', 'Setup', 'Cell', 'Header', '', '']);
      const ink = this.ink(), rows = Math.floor((this.H - 30) / 9);
      cols.forEach((c, j) => { this.textPx(j * cw + 2, 11, c.n, ink); this.rect(j * cw, 10, 1, this.H - 20, ink); });
      this.rect(0, 19, this.W, 1, ink);
      for (let r = 0; r < rows; r++) { const x = this.tbl.start + (this.tbl.top + r) * this.tbl.step; cols.forEach((c, j) => { const v = c.f(x), s = isFinite(v) ? fmtN(+v.toPrecision(6), 6) : 'undef'; this.textPx(j * cw + cw - s.slice(0, Math.floor(cw / 6) - 1).length * 6 - 2, 21 + r * 9, s.slice(0, Math.floor(cw / 6) - 1), ink); }); }
      this.statusLine('TABLE');
    }
  }
  // the "with" operator: expr|x=3
  const evalBase = CAS.evaluate;
  CAS.evaluate = function (input, opt) {
    const m = /^(.*[^|])\|\s*([A-Za-z]\w*)\s*=\s*(.+)$/.exec(input.trim());
    if (m && !/^(Define|solve|csolve|zeros|czeros|nsolve|limit)/i.test(m[1])) return evalBase.call(this, 'subst(' + m[3] + ',' + m[2] + ',' + m[1] + ')', opt);
    return evalBase.call(this, input, opt);
  };
  if (isNode) module.exports = { TI89 }; else root.TI89 = TI89;
})(typeof self !== 'undefined' ? self : this);
