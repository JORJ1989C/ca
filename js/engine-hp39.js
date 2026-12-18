/* HP 39gII-style graphing calculator, written for this museum. It shares the graphing,
   statistics, solver, sequence and finance engines with the Casio exhibits but follows
   HP's structure: a HOME screen, an Application Library (APPS), and in every app the
   Symbolic (SYMB), Plot (PLOT) and Numeric (NUM) views, with SHIFT for the setup of each. */
(function (root) {
  const isNode = typeof module !== 'undefined' && module.exports;
  const CasioG = isNode ? require('./engine-casiog2.js').CasioG : root.CasioG;
  const Eos = isNode ? require('./engine-eos.js').Eos : root.Eos;
  const fmtG = (v, d = 10) => { if (typeof v !== 'number' || !isFinite(v)) return '—'; if (Math.abs(v) < 1e-13) return '0'; const s = +v.toPrecision(d); const t = String(s); return (t.includes('e') ? s.toExponential(Math.max(0, d - 4)).replace(/\.?0+e/, 'e').replace('e+', 'E').replace('e-', 'E-') : t).replace('-', '−'); };
  const LABELS = { 'G-SOLV': 'FCN', 'V-WIN': 'SETUP', 'G⇔T': 'SYMB', SELECT: 'CHK', DRAW: 'PLOT', TABLE: 'NUM', DELETE: 'DEL', CALC: 'STATS', GRAPH: 'PLOT', 'DEL-ALL': 'CLEAR', SKETCH: '', TYPE: '', SET: 'SETUP' };
  const VIEWNAME = { graph: 'Function', solve: 'Solve', stat1: 'Statistics 1Var', stat: 'Statistics 2Var', rec: 'Sequence', fin: 'Finance', lin: 'Linear Solver', tri: 'Triangle Solver' };

  class HP39 extends CasioG {
    constructor(o = {}) {
      super(Object.assign({ w: 256, h: 128, color: false }, o));
      this.hp = true; this.ch = 10; this.top = 10;
      this.rows = Math.floor((this.H - this.top) / this.ch);
      this.win = { Xmin: -15.9, Xmax: 15.9, Xscl: 1, Ymin: -7.9, Ymax: 7.9, Yscl: 1, Xres: 1 }; this.win0 = Object.assign({}, this.win);
      this.run.math = false; this.app = 'run'; this.hpApp = 'graph';
      this.tri = { v: { a: 0, b: 0, c: 0, A: 0, B: 0, C: 0 }, sel: 0, line: null, editing: false, msg: '' };
      this.mode.angle = 'DEGREE'; this.c.angle = 'DEG';
      this.render();
    }
    fnName(i) { return 'F' + ((i + 1) % 10) + '(X)'; }
    listName(n) { return 'C' + n; }
    label(s) { return { 'View Window': 'Plot Setup', 'Table Setting': 'Numeric Setup' }[s] || s; }
    title() {
      if (this.app === 'run') return 'HOME';
      if (this.app === 'menu') return 'Application Library';
      const app = VIEWNAME[this.hpApp] || '';
      const view = this.app === 'graph' ? (this.gr.view === 'list' ? 'Symbolic View' : this.gr.view === 'vwin' ? 'Plot Setup' : 'Plot') : this.app === 'table' ? (this.tb.view === 'set' ? 'Numeric Setup' : 'Numeric View') : this.app === 'stat' ? (this.st.view === 'graph' ? 'Plot' : this.st.view === 'res' ? 'Stats' : 'Numeric View') : this.app === 'eqn' ? (this.eq.solver.stage === 'vars' ? 'Numeric View' : 'Symbolic View') : this.app === 'rec' ? (this.rec && this.rec.view === 'table' ? 'Numeric View' : 'Symbolic View') : '';
      return (app + ' ' + view).trim();
    }
    statusBar() {
      this.rect(0, 0, this.W, this.top - 1, this.ink());
      const t = this.title(), right = (this.mode.angle === 'DEGREE' ? '°' : 'rad') + (this.shift ? (this.shift === 'alpha' ? ' α' : ' ⇧') : '');
      this.textPx(3, 2, t.slice(0, Math.floor((this.W - 40) / 6)), [190, 198, 178]);
      this.textPx(this.W - right.length * 6 - 3, 2, right, [190, 198, 178]);
    }
    fbar(labels) {
      const h = 8, y = this.H - h, w = this.W / 6;
      labels.forEach((l, j) => {
        const lab = this.app !== 'run' && LABELS[l] !== undefined ? LABELS[l] : l; if (!lab) return;
        const x = Math.round(j * w) + 1, ww = Math.round(w) - 2, max = Math.floor((ww + 1) / 6), s = lab.length <= max ? lab : (lab[0] + lab.slice(1).replace(/[AEIOUaeiou]/g, '')).slice(0, max);
        this.rect(x, y, ww, h, this.ink()); this.px(x, y, [0, 0, 0, 0]); this.px(x + ww - 1, y, [0, 0, 0, 0]);
        this.textPx(x + Math.round((ww - 6 * s.length) / 2), y + 1, s, [190, 198, 178]);
      });
    }
    apps() {
      return [['1', 'Function', 'graph'], ['2', 'Solve', 'solve'], ['3', 'Statistics 1Var', 'stat1'], ['4', 'Statistics 2Var', 'stat'], ['5', 'Sequence', 'rec'],
        ['6', 'Finance', 'fin'], ['7', 'Linear Solver', 'lin'], ['8', 'Triangle Solver', 'tri'], ['9', 'Parametric', null], ['A', 'Polar', null], ['B', 'Inference', null]].map((a) => a.concat([[90, 90, 90]]));
    }
    drawMenu() {
      const A = this.apps(), cols = 2, cw = Math.floor(this.cols / cols), rows = this.R, row = Math.floor(this.msel / cols), top = Math.max(0, row - rows + 1);
      A.slice(top * cols, (top + rows) * cols).forEach((a, j) => { const i = top * cols + j; this.text((j % cols) * cw, Math.floor(j / cols), (a[1] + (a[2] ? '' : ' (soon)')).slice(0, cw - 1).padEnd(cw - 1), { inv: i === this.msel }); });
      this.fbar(['START', '', '', '', '', '']);
    }
    menuKey(k) {
      const A = this.apps(), n = A.length;
      if (k === 'f1') return this.openApp(A[this.msel]);
      if (k === 'right') this.msel = Math.min(n - 1, this.msel + 1); else if (k === 'left') this.msel = Math.max(0, this.msel - 1);
      else if (k === 'down') this.msel = Math.min(n - 1, this.msel + 2); else if (k === 'up') this.msel = Math.max(0, this.msel - 2);
      else if (k === 'exe') this.openApp(A[this.msel]);
      else if (/^[1-9]$/.test(k)) { const i = +k - 1; if (A[i]) { this.msel = i; this.openApp(A[i]); } }
    }
    openApp(a) {
      if (!a[2]) { this.msg = [a[1], 'is not in this', 'museum yet']; return; }
      this.hpApp = a[2];
      this.view('symb');
    }
    view(v) {            // SYMB / PLOT / NUM for the current app
      const app = this.hpApp;
      if (app === 'graph') { if (v === 'num') { this.app = 'table'; this.tb.view = 'table'; this.tb.row = 0; this.tb.col = 0; } else { this.app = 'graph'; this.gr.view = v === 'plot' ? 'graph' : 'list'; this.gr.trace = null; this.gr.sub = null; this.gr.solv = null; } return; }
      if (app === 'stat' || app === 'stat1') { this.app = 'stat'; this.st.sub = null; if (v === 'plot') { this.st.view = 'graph'; } else if (v === 'symb') { this.st.view = 'list'; if (app === 'stat') this.st.sub = 'reg'; } else this.st.view = 'list'; return; }
      if (app === 'solve') { this.app = 'eqn'; this.eq.view = 'solver'; this.eq.solver.res = null; if (v === 'symb') this.eq.solver.stage = null; else if (this.eq.solver.line.toks.length) this.eqnKey('exe'); return; }
      if (app === 'rec') { this.openApp0('rec'); if (v === 'num') this.recKey('f6'); return; }
      if (app === 'fin') { this.openApp0('fin'); this.finA.view = 'top'; this.finKey('f2'); return; }
      if (app === 'lin') { this.app = 'eqn'; if (this.eq.view !== 'sim') this.eq.view = 'simN'; return; }
      if (app === 'tri') { this.app = 'tri'; }
    }
    openApp0(id) { CasioG.prototype.openApp.call(this, ['', '', id, []]); }
    key(k) {
      if (this.pop) return this.popKey(k);
      if (k === 'home') { this.app = 'run'; return; }
      if (k === 'apps') { this.app = 'menu'; return; }
      if (k === 'symb' || k === 'plot' || k === 'num') { if (this.app === 'run' || this.app === 'menu') { if (!this.hpApp) return; } return this.view(k); }
      if (k === 'vwin') { if (this.hpApp === 'graph') { this.app = 'graph'; this.gr.view = 'vwin'; } return; }
      if (k === 'numset') { if (this.hpApp === 'graph') { this.app = 'table'; this.tb.view = 'set'; } return; }
      if (k === 'views') { const items = ['Plot', 'Numeric', 'Symbolic', 'Plot Setup', 'Numeric Setup']; this.popup(items, (t) => this.key({ Plot: 'plot', Numeric: 'num', Symbolic: 'symb', 'Plot Setup': 'vwin', 'Numeric Setup': 'numset' }[t])); return; }
      if (k === 'menu') { this.app = 'menu'; return; }
      if (this.app === 'tri') return this.triKey(k);
      if (this.app === 'stat' && this.hpApp === 'stat1' && k === 'f2' && !this.st.sub && this.st.view === 'list') { this.stat1(); return; }
      if (this.app === 'stat' && this.hpApp === 'stat' && k === 'f2' && !this.st.sub && this.st.view === 'list') { this.stat2(); return; }
      if (this.app === 'eqn' && this.hpApp === 'lin' && this.eq.view === 'simN' && /^f[1-2]$/.test(k)) return super.key(k);
      return super.key(k);
    }
    render() {
      if (!this.hp) return;
      if (this.app === 'tri' && this.power) { this.clear(); this.statusBar(); this.drawTri(); if (this.err) this.box([this.err, 'Press [ESC]']); return; }
      super.render();
      if (this.pop && this.power) this.drawPopup();
    }
    /* ---------- Triangle Solver ---------- */
    triKey(k) {
      const T = this.tri, F = ['a', 'b', 'c', 'A', 'B', 'C'];
      if (T.editing) {
        if (k === 'exe' || k === 'up' || k === 'down') { T.v[F[T.sel]] = this.evalNum(T.line); T.editing = false; T.sel = (T.sel + (k === 'up' ? 5 : 1)) % 6; return; }
        if (k === 'exit') { T.editing = false; return; }
        this.editKey(T.line, k); return;
      }
      if (k === 'up') T.sel = (T.sel + 5) % 6; else if (k === 'down') T.sel = (T.sel + 1) % 6;
      else if (k === 'left' || k === 'right') T.sel = (T.sel + 3) % 6;
      else if (k === 'f1') this.triSolve();
      else if (k === 'f2') { for (const f of F) T.v[f] = 0; T.msg = ''; }
      else if (k === 'del') T.v[F[T.sel]] = 0;
      else { const t = this.tokC(k, null); if (t) { T.editing = true; T.line = { toks: [t], cur: 1, ins(x) { this.toks.splice(this.cur, 0, x); this.cur++; } }; } }
    }
    triSolve() {
      const T = this.tri, v = T.v, rad = Math.PI / 180, sides = ['a', 'b', 'c'], angs = ['A', 'B', 'C'];
      const known = (k) => v[k] > 0, ns = sides.filter(known).length, na = angs.filter(known).length;
      if (ns + na < 3 || ns === 0) { T.msg = 'Need 3 values incl. a side'; return; }
      if (angs.filter(known).reduce((s, k) => s + v[k], 0) >= 180) { T.msg = 'Angles too large'; return; }
      const loc = (x, y, ang) => Math.sqrt(x * x + y * y - 2 * x * y * Math.cos(ang * rad));
      const angFrom = (o, x, y) => Math.acos(Math.max(-1, Math.min(1, (x * x + y * y - o * o) / (2 * x * y)))) / rad;
      T.msg = '';
      if (ns === 3) { v.A = angFrom(v.a, v.b, v.c); v.B = angFrom(v.b, v.a, v.c); v.C = 180 - v.A - v.B; }
      else if (na >= 2) {
        const missing = angs.find((k) => !known(k)); if (missing) v[missing] = 180 - angs.filter((k) => k !== missing).reduce((s, k) => s + v[k], 0);
        const ref = sides.find(known), R2 = v[ref] / Math.sin(v[ref.toUpperCase()] * rad);
        for (const s of sides) if (!known(s)) v[s] = R2 * Math.sin(v[s.toUpperCase()] * rad);
      } else {
        const ang = angs.find(known), opp = ang.toLowerCase(), others = sides.filter((s) => s !== opp);
        if (others.every(known)) { v[opp] = loc(v[others[0]], v[others[1]], v[ang]); v.A = angFrom(v.a, v.b, v.c); v.B = angFrom(v.b, v.a, v.c); v.C = 180 - v.A - v.B; }
        else {        // SSA: angle, its opposite side and one more side
          if (!known(opp)) { T.msg = 'Not enough data'; return; }
          const s2 = others.find(known), S2 = s2.toUpperCase(), sinv = v[s2] * Math.sin(v[ang] * rad) / v[opp];
          if (sinv > 1 + 1e-12) { T.msg = 'No solution'; return; }
          const a2 = Math.asin(Math.min(1, sinv)) / rad; v[S2] = a2;
          const s3 = others.find((s) => s !== s2), S3 = s3.toUpperCase(); v[S3] = 180 - v[ang] - a2; v[s3] = v[opp] * Math.sin(v[S3] * rad) / Math.sin(v[ang] * rad);
          if (a2 < 90 && 180 - a2 + v[ang] < 180) T.msg = 'Two triangles: showing one';
        }
      }
      if (![...sides, ...angs].every((k) => isFinite(v[k]) && v[k] > 0)) { T.msg = 'No solution'; return; }
      const s = (v.a + v.b + v.c) / 2; T.area = Math.sqrt(Math.max(0, s * (s - v.a) * (s - v.b) * (s - v.c)));
    }
    drawTri() {
      const T = this.tri, F = ['a', 'b', 'c', 'A', 'B', 'C'], half = Math.floor(this.cols / 2) - 1;
      F.forEach((f, i) => {
        const col = i < 3 ? 0 : half + 1, row = i % 3, sel = i === T.sel, lab = f + (i < 3 ? ':' : '°:');
        if (sel && T.editing) this.text(col, row, (lab + this.ctext(T.line.toks) + '_').slice(0, half));
        else this.text(col, row, (lab + (T.v[f] ? fmtG(T.v[f], 8) : '')).padEnd(half).slice(0, half), { inv: sel });
      });
      // the triangle itself
      const v = T.v;
      if (v.a > 0 && v.b > 0 && v.c > 0 && v.A > 0) {
        const sc = Math.min((this.W - 20) / Math.max(v.c, v.b * Math.abs(Math.cos(v.A * Math.PI / 180)) + v.c), 40 / (v.b * Math.sin(v.A * Math.PI / 180))), x0 = 10, y0 = this.top + 4 * this.ch + 44;
        const P = [[x0, y0], [x0 + v.c * sc, y0], [x0 + v.b * Math.cos(v.A * Math.PI / 180) * sc, y0 - v.b * Math.sin(v.A * Math.PI / 180) * sc]];
        for (let i = 0; i < 3; i++) this.line(P[i][0], P[i][1], P[(i + 1) % 3][0], P[(i + 1) % 3][1], this.ink());
        this.textPx(Math.round(P[0][0]) - 6, Math.round(P[0][1]) - 3, 'A', this.ink()); this.textPx(Math.round(P[1][0]) + 2, Math.round(P[1][1]) - 3, 'B', this.ink()); this.textPx(Math.round(P[2][0]) + 2, Math.round(P[2][1]) - 9, 'C', this.ink());
        if (T.area) this.text(half + 1, 4, ('Area:' + fmtG(T.area, 7)).slice(0, half));
      }
      if (T.msg) this.text(0, this.R - 1, T.msg.slice(0, this.cols));
      this.fbar(['SOLVE', 'CLEAR', '', '', '', '']);
    }
  }
  if (isNode) module.exports = { HP39 }; else root.HP39 = HP39;
})(typeof self !== 'undefined' ? self : this);
