/* Bundled TI-84 apps, written for this museum from their documented behavior:
   PlySmlt2 (polynomial roots up to degree 10, linear systems up to 10×10),
   Conics (circle, ellipse, hyperbola, parabola: graph and properties),
   Inequalz (inequality graphing with shading), Transfrm (animated A–D parameters),
   CelSheet (a spreadsheet with formulas and ranges). */
(function (root) {
  const isNode = typeof module !== 'undefined' && module.exports;
  const Ti84 = isNode ? require('./engine-python.js').Ti84 : root.Ti84;
  const P = Ti84.prototype;
  const num = (v) => (v && v.toNumber ? v.toNumber() : v && typeof v === 'object' && 're' in v ? (Math.abs(v.im) < 1e-12 ? v.re : NaN) : v);
  const store = {
    get(k) { try { const v = root.localStorage && root.localStorage.getItem(k); return v ? JSON.parse(v) : null; } catch (e) { return null; } },
    set(k, v) { try { if (root.localStorage) root.localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* storage unavailable */ } },
  };
  const SOFT = ['y=', 'window', 'zoom', 'trace', 'graph'];
  const clean = (v) => (Math.abs(v) < 1e-11 ? 0 : Math.abs(v - Math.round(v)) < 1e-10 ? Math.round(v) : v);

  /* ---------------- math ---------------- */
  function polyRootsN(co) {        // co = [a_n … a_0]; returns [{re, im}]
    let c = co.slice(); while (c.length > 1 && c[0] === 0) c.shift();
    if (c.length < 2) return [];
    const a = c.map((v) => v / c[0]); let zeros = 0;
    while (a.length > 1 && a[a.length - 1] === 0) { a.pop(); zeros++; }
    const m = a.length - 1, out = [];
    if (m === 1) out.push([-a[1], 0]);
    else if (m > 1) {
      const R = 1 + Math.max(...a.slice(1).map(Math.abs));
      const z = Array.from({ length: m }, (_, k) => [R * 0.9 * Math.cos(2 * Math.PI * k / m + 0.4), R * 0.9 * Math.sin(2 * Math.PI * k / m + 0.4)]);
      for (let it = 0; it < 2000; it++) {
        let delta = 0;
        for (let i = 0; i < m; i++) {
          let pr = 1, pi = 0;   // Horner
          let vr = a[0], vi = 0;
          for (let j = 1; j <= m; j++) { const nr = vr * z[i][0] - vi * z[i][1] + a[j], ni = vr * z[i][1] + vi * z[i][0]; vr = nr; vi = ni; }
          for (let j = 0; j < m; j++) if (j !== i) { const dr = z[i][0] - z[j][0], di = z[i][1] - z[j][1]; const nr = pr * dr - pi * di, ni = pr * di + pi * dr; pr = nr; pi = ni; }
          const den = pr * pr + pi * pi || 1e-300, qr = (vr * pr + vi * pi) / den, qi = (vi * pr - vr * pi) / den;
          z[i][0] -= qr; z[i][1] -= qi; delta = Math.max(delta, Math.hypot(qr, qi));
        }
        if (delta < 1e-15) break;
      }
      out.push(...z);
    }
    for (let k = 0; k < zeros; k++) out.push([0, 0]);
    return out.map(([re, im]) => { const s = Math.max(1, Math.abs(re)); return Math.abs(im) < 1e-9 * s ? { re: clean(re), im: 0 } : { re: clean(re), im: clean(im) }; })
      .sort((p, q) => (Math.abs(p.im) > 0) - (Math.abs(q.im) > 0) || q.re - p.re || q.im - p.im);
  }
  function rref(A, m) {            // A: rows of m coefficients + constant
    const R = A.map((r) => r.slice()), n = R.length, piv = []; let r = 0;
    for (let c = 0; c < m && r < n; c++) {
      let p = r; for (let i = r + 1; i < n; i++) if (Math.abs(R[i][c]) > Math.abs(R[p][c])) p = i;
      if (Math.abs(R[p][c]) < 1e-12) continue;
      [R[r], R[p]] = [R[p], R[r]];
      const f = R[r][c]; for (let j = c; j <= m; j++) R[r][j] /= f;
      for (let i = 0; i < n; i++) if (i !== r) { const g = R[i][c]; if (g) for (let j = c; j <= m; j++) R[i][j] -= g * R[r][j]; }
      piv.push(c); r++;
    }
    return { R: R.map((row) => row.map(clean)), piv };
  }
  function solveSystem(A, m) {
    const { R, piv } = rref(A, m);
    for (const row of R) if (row.slice(0, m).every((v) => Math.abs(v) < 1e-10) && Math.abs(row[m]) > 1e-10) return { type: 'none', R };
    if (piv.length === m) { const x = Array(m).fill(0); piv.forEach((c, i) => { x[c] = R[i][m]; }); return { type: 'one', x, R }; }
    const free = []; for (let c = 0; c < m; c++) if (!piv.includes(c)) free.push(c);
    const lines = piv.map((c, i) => {
      let s = 'X' + (c + 1) + '=' + fmtN(R[i][m]);
      for (const f of free) { const v = -R[i][f]; if (Math.abs(v) > 1e-12) s += (v < 0 ? '−' : '+') + fmtN(Math.abs(v)) + 'X' + (f + 1); }
      return s;
    }).concat(free.map((f) => 'X' + (f + 1) + ' is free'));
    return { type: 'many', lines, R };
  }
  function fmtN(v, w = 10) {
    if (!isFinite(v)) return 'ERR';
    if (Number.isInteger(v) && String(v).length <= w) return String(v).replace('-', '−');
    let s = String(+v.toPrecision(Math.max(3, w - 2)));
    if (s.length > w) s = v.toExponential(Math.max(1, w - 7)).replace('e+', 'E').replace('e', 'E');
    return s.replace(/-/g, '−');
  }
  const fmtC = (z) => (z.im === 0 ? fmtN(z.re) : (z.re ? fmtN(z.re) : '') + (z.im < 0 ? '−' : z.re ? '+' : '') + (Math.abs(z.im) === 1 ? '' : fmtN(Math.abs(z.im))) + 'i');

  /* ---------------- shared screen pieces ---------------- */
  P.appSoft = function (labels) {
    const h = this.color ? 18 : 8, y = this.H - h, w = this.W / 5, max = Math.floor(w / 6);
    const bg = this.color ? [36, 56, 104] : this.ink(), fg = this.color ? [255, 255, 255] : [190, 198, 178];
    this.rect(0, y, this.W, h, bg);
    labels.forEach((l, j) => { if (j) this.rect(Math.round(j * w), y + 1, 1, h - 2, this.color ? [120, 140, 180] : fg); if (!l) return; const s = l.slice(0, max); this.textPx(Math.round(j * w + (w - 6 * s.length) / 2), y + (this.color ? 6 : 1), s, fg); });
  };
  P.textRows = function () { return this.rows - 1; };   // last row holds the soft keys
  P.appEntryKey = function (k) {
    const a = this.app;
    if (k === 'del') { a.buf.pop(); return true; }
    const t = this.tokFor(k); if (t && t.t !== 'stoarrow') { a.buf.push(t); return true; }
    return false;
  };
  P.appCommit = function () {
    const a = this.app; if (!a.buf.length) return null;
    try { const v = num(this.c.evaluate(a.buf)); a.buf = []; if (typeof v !== 'number' || !isFinite(v)) { a.msg = 'ERR: DATA TYPE'; return null; } a.msg = ''; return v; }
    catch (e) { a.msg = 'ERR: ' + ((e && e.message) || 'SYNTAX'); a.buf = []; return null; }
  };
  P.fieldsKey = function (k, f) {
    const a = this.app, n = f.list.length;
    const commit = () => { const v = this.appCommit(); if (v !== null) f.list[f.sel].set(v); };
    if (k === 'up' || k === 'down' || k === 'enter') { if (a.buf.length) commit(); f.sel = k === 'up' ? (f.sel + n - 1) % n : (f.sel + 1) % n; return true; }
    if (k === 'clear') { if (a.buf.length) a.buf = []; else f.list[f.sel].set(0); return true; }
    return this.appEntryKey(k);
  };
  P.drawFields = function (f, row0, nrows) {
    const a = this.app, top = Math.max(0, Math.min(f.sel - nrows + 1, f.list.length - nrows));
    f.list.slice(Math.max(0, top), Math.max(0, top) + nrows).forEach((fl, j) => {
      const i = Math.max(0, top) + j, sel = i === f.sel;
      const val = sel && a.buf.length ? this.c.text(a.buf) : fmtN(fl.get(), this.cols - fl.label.length - 1);
      this.text(0, row0 + j, fl.label, { inv: sel }); this.text(fl.label.length, row0 + j, ('=' + val).slice(0, this.cols - fl.label.length));
      if (sel && a.buf.length) { const x = fl.label.length + 1 + val.length; if (x < this.cols) this.text(x, row0 + j, ' ', { inv: true }); }
    });
  };
  P.drawList = function (title, items, sel, row0 = 0) {
    if (title) this.text(0, row0, title.slice(0, this.cols).padEnd(this.cols), { inv: true });
    const n = this.textRows() - row0 - (title ? 1 : 0), top = Math.max(0, sel - n + 1);
    items.slice(top, top + n).forEach((it, j) => { const i = top + j; this.text(0, row0 + (title ? 1 : 0) + j, ((i + 1) % 10 + ':' + it).slice(0, this.cols), { inv: i === sel }); });
  };
  P.listKey = function (k, n, cur, pick) {   // returns the new selection
    if (k === 'down') return (cur + 1) % n;
    if (k === 'up') return (cur + n - 1) % n;
    if (k === 'enter') { pick(cur); return cur; }
    if (/^[0-9]$/.test(k)) { const i = (+k + 9) % 10; if (i < n) pick(i); return i < n ? i : cur; }
    return cur;
  };

  /* ---------------- app switching ---------------- */
  P.appOpen = function (id, extra) { this.screen = 'app'; this.menu = null; this.app = Object.assign({ id, buf: [], msg: '' }, this.appState(id), extra || {}); };
  P.appState = function (id) {
    if (!this.appMem) this.appMem = {};
    if (!this.appMem[id]) {
      if (id === 'ply') this.appMem[id] = { view: 'main', sel: 0, order: 2, cplx: true, co: Array(11).fill(0), f: { sel: 0 }, n: 2, m: 2, A: Array.from({ length: 10 }, () => Array(11).fill(0)), cur: { r: 0, c: 0 }, msel: 0 };
      if (id === 'conics') this.appMem[id] = { view: 'main', sel: 0, type: 'circle', form: 0, p: { H: 0, K: 0, R: 3, A: 4, B: 2, C: 0, D: -9, P: 1 }, f: { sel: 0 } };
      if (id === 'cel') this.appMem[id] = { view: 'grid', cells: store.get('museum.celsheet') || {}, cc: 0, cr: 0, top: 0, left: 0, edit: null, msel: 0 };
    }
    return { st: this.appMem[id] };
  };
  const menusBase = P.menus;
  P.menus = function () {
    const m = menusBase.call(this);
    if (m.APPS) m.APPS[0].items = m.APPS[0].items.map((it) => {
      switch (it.label) {
        case 'PlySmlt2': return { label: it.label, act: () => this.appOpen('ply') };
        case 'Conics': return { label: it.label, act: () => this.appOpen('conics') };
        case 'CelSheet': return { label: it.label, act: () => this.appOpen('cel') };
        case 'Inequalz': return { label: it.label, act: () => this.ineqLaunch() };
        case 'Transfrm': return { label: it.label, act: () => this.tfLaunch() };
        case 'CabriJr': return { label: it.label, act: () => this.appOpen('splash', { lines: ['CABRI JR', '', 'Interactive geometry', 'arrives in the next', 'round.', '', 'Press any key'], then: () => { this.screen = 'home'; } }) };
        default: return it;
      }
    });
    return m;
  };
  const keyBase = P.key, renderBase = P.render, tickBase = P.tick, textBase = P.textMode;
  P.key = function (k) {
    if (this.screen === 'app' && !this.menu) {
      if (k === 'quit') { this.screen = 'home'; this.app = null; return; }
      return this.appKey(k);
    }
    if (this.ineq && this.screen === 'yeq' && !this.menu && this.ineqKey(k)) return;
    if (this.tf && this.screen === 'graph' && !this.menu && !this.trace && !this.zbox && this.tfKey(k)) return;
    return keyBase.call(this, k);
  };
  P.render = function () {
    if (this.screen === 'app' && this.power && !this.err && !this.menu) { this.clear(); this.statusBar(); return this.appRender(); }
    return renderBase.call(this);
  };
  P.tick = function () {
    if (this.tf && this.tf.playing) {
      if (this.screen !== 'graph' || this.menu) { this.tf.playing = false; this.running = false; return false; }
      const now = Date.now(), gap = this.tf.play === 'fast' ? 120 : 450;
      if (!this.tf.at || now - this.tf.at >= gap || Ti84.appFast) { this.tf.at = now; this.tfStep(1); this.render(); }
      this.running = true; return true;
    }
    return tickBase.call(this);
  };
  P.textMode = function () {
    if (this.screen === 'app' && this.app && this.app.id === 'cel' && this.app.st.view === 'grid') return true;
    return textBase ? textBase.call(this) : false;
  };
  P.appKey = function (k) {
    const a = this.app;
    switch (a.id) {
      case 'splash': { const f = a.then; this.app = null; this.screen = 'home'; if (f) f(); return; }
      case 'menu': { const it = a.items; if (k === 'clear') { this.app = null; this.screen = a.back || 'home'; return; } a.sel = this.listKey(k, it.length, a.sel, (i) => { const act = it[i].act; this.app = null; this.screen = a.back || 'home'; act(); }); return; }
      case 'ply': return this.plyKey(k);
      case 'conics': return this.conKey(k);
      case 'cel': return this.celKey(k);
    }
  };
  P.appRender = function () {
    const a = this.app;
    switch (a.id) {
      case 'splash': { const n = this.textRows(); a.lines.slice(0, n).forEach((l, j) => this.text(Math.max(0, Math.floor((this.cols - l.length) / 2)), j, l.slice(0, this.cols))); return; }
      case 'menu': this.drawList(a.title, a.items.map((x) => x.label), a.sel); return;
      case 'ply': return this.plyDraw();
      case 'conics': return this.conDraw();
      case 'cel': return this.celDraw();
    }
  };
  P.appMenu = function (title, items, back) { this.appOpen('menu', { title, items, sel: 0, back }); };

  /* ================= PlySmlt2 ================= */
  P.plyKey = function (k) {
    const a = this.app, s = a.st, f = SOFT.indexOf(k);
    if (s.view === 'main') {
      const items = ['poly', 'simult', 'about', 'quit'];
      s.sel = this.listKey(k, 4, s.sel, (i) => { const v = items[i]; if (v === 'quit') { this.screen = 'home'; this.app = null; } else s.view = v === 'poly' ? 'pmode' : v === 'simult' ? 'smode' : 'about'; });
      return;
    }
    if (s.view === 'about') { s.view = 'main'; return; }
    if (f === 0) { s.view = 'main'; a.buf = []; return; }
    if (s.view === 'pmode') {
      if (k === 'up' || k === 'down') s.msel = 1 - s.msel;
      else if (k === 'left' || k === 'right') { if (s.msel === 0) s.order = Math.max(1, Math.min(10, s.order + (k === 'left' ? -1 : 1))); else s.cplx = !s.cplx; }
      else if (/^[1-9]$/.test(k) && s.msel === 0) s.order = +k;
      else if (f === 4 || k === 'enter') { s.view = 'pcoef'; s.f.sel = 0; }
      return;
    }
    if (s.view === 'smode') {
      if (k === 'up' || k === 'down') s.msel = 1 - s.msel;
      else if (k === 'left' || k === 'right') { const d = k === 'left' ? -1 : 1; if (s.msel === 0) s.n = Math.max(2, Math.min(10, s.n + d)); else s.m = Math.max(2, Math.min(10, s.m + d)); }
      else if (f === 4 || k === 'enter') { s.view = 'scoef'; s.cur = { r: 0, c: 0 }; }
      return;
    }
    if (s.view === 'pcoef') {
      if (f === 1) { s.view = 'pmode'; return; }
      if (f === 2) { s.co = Array(11).fill(0); a.buf = []; return; }
      if (f === 4) { if (a.buf.length) { const v = this.appCommit(); if (v !== null) this.plyField(s.f.sel).set(v); } return this.plySolve(); }
      const fields = { list: Array.from({ length: s.order + 1 }, (_, i) => this.plyField(i)), sel: s.f.sel };
      this.fieldsKey(k, fields); s.f.sel = fields.sel; return;
    }
    if (s.view === 'psol') {
      if (f === 1) s.view = 'pmode'; else if (f === 2) s.view = 'pcoef';
      else if (f === 3) { this.c.L[1] = s.roots.filter((z) => z.im === 0).map((z) => z.re); a.msg = 'Real roots → L1'; }
      else if (k === 'up') s.top = Math.max(0, (s.top || 0) - 1); else if (k === 'down') s.top = Math.min(Math.max(0, s.roots.length - 1), (s.top || 0) + 1);
      return;
    }
    if (s.view === 'scoef') {
      const c = s.cur, cols = s.m + 1;
      const ix = () => (c.c === s.m ? 10 : c.c);
      const commit = () => { if (a.buf.length) { const v = this.appCommit(); if (v !== null) s.A[c.r][ix()] = v; } };
      if (f === 1) { commit(); s.view = 'smode'; return; }
      if (f === 2) { for (const r of s.A) r.fill(0); a.buf = []; return; }
      if (f === 4) { commit(); return this.plySysSolve(); }
      if (['left', 'right', 'up', 'down', 'enter'].includes(k)) {
        commit();
        if (k === 'right' || k === 'enter') { c.c++; if (c.c >= cols) { c.c = 0; c.r = (c.r + 1) % s.n; } }
        if (k === 'left') { c.c--; if (c.c < 0) { c.c = cols - 1; c.r = (c.r + s.n - 1) % s.n; } }
        if (k === 'down') c.r = (c.r + 1) % s.n; if (k === 'up') c.r = (c.r + s.n - 1) % s.n;
        return;
      }
      if (k === 'clear') { if (a.buf.length) a.buf = []; else s.A[c.r][ix()] = 0; return; }
      this.appEntryKey(k); return;
    }
    if (s.view === 'ssol' || s.view === 'rref') {
      if (f === 1) s.view = 'smode'; else if (f === 2) s.view = 'scoef'; else if (f === 3) s.view = s.view === 'rref' ? 'ssol' : 'rref';
      else if (f === 4 && s.sol.type === 'one') { this.c.L[1] = s.sol.x.slice(); a.msg = 'Solution → L1'; }
    }
  };
  P.plyField = function (i) { const s = this.app.st, deg = s.order - i; return { label: 'a' + deg, get: () => s.co[i], set: (v) => { s.co[i] = v; } }; };
  P.plySolve = function () {
    const s = this.app.st, co = s.co.slice(0, s.order + 1);
    if (co[0] === 0) { this.app.msg = 'ERR: a' + s.order + ' cannot be 0'; return; }
    s.roots = polyRootsN(co); s.top = 0;
    if (!s.cplx && s.roots.some((z) => z.im !== 0)) s.realOnly = true; else s.realOnly = false;
    s.view = 'psol';
  };
  P.plySysSolve = function () { const s = this.app.st; s.sol = solveSystem(s.A.slice(0, s.n).map((r) => r.slice(0, s.m).concat([r[10]])), s.m); s.view = 'ssol'; };
  P.plyDraw = function () {
    const a = this.app, s = a.st, R = this.textRows(), C = this.cols;
    const msg = () => { if (a.msg) this.text(0, R - 1, a.msg.slice(0, C).padEnd(C), { fg: this.color ? [190, 30, 30] : this.ink() }); };
    if (s.view === 'main') { this.drawList('MAIN MENU', ['POLY ROOT FINDER', 'SIMULT EQN SOLVER', 'ABOUT', 'QUIT POLYSMLT'], s.sel); return; }
    if (s.view === 'about') { ['PLYSMLT2', 'Polynomial root', 'finder and', 'simultaneous', 'equation solver', 'Press any key'].slice(0, R).forEach((l, j) => this.text(0, j, l.slice(0, C))); return; }
    if (s.view === 'pmode') {
      this.text(0, 0, 'POLY ROOT FINDER'.slice(0, C).padEnd(C), { inv: true });
      this.text(0, 1, 'ORDER', { inv: s.msel === 0 }); this.text(6, 1, ('◄ ' + s.order + ' ►').slice(0, C - 6));
      this.text(0, 2, 'ROOTS', { inv: s.msel === 1 }); this.text(6, 2, s.cplx ? 'a+bi' : 'REAL');
      this.text(0, Math.min(R - 1, 4), '◄►:change ▲▼:item'.slice(0, C));
      this.appSoft(['MAIN', '', '', '', 'NEXT']); return;
    }
    if (s.view === 'smode') {
      this.text(0, 0, 'SIMULT EQN SOLVER'.slice(0, C).padEnd(C), { inv: true });
      this.text(0, 1, 'EQUATIONS', { inv: s.msel === 0 }); this.text(10, 1, String(s.n));
      this.text(0, 2, 'UNKNOWNS', { inv: s.msel === 1 }); this.text(10, 2, String(s.m));
      this.text(0, Math.min(R - 1, 4), '◄►:change ▲▼:item'.slice(0, C));
      this.appSoft(['MAIN', '', '', '', 'NEXT']); return;
    }
    if (s.view === 'pcoef') {
      const hdr = s.order === 1 ? 'a1x+a0=0' : s.order === 2 ? 'a2x²+a1x+a0=0' : s.order === 3 ? 'a3x³+…+a0=0' : 'ORDER ' + s.order + ' POLY=0';
      this.text(0, 0, hdr.slice(0, C).padEnd(C), { inv: true });
      this.drawFields({ list: Array.from({ length: s.order + 1 }, (_, i) => this.plyField(i)), sel: s.f.sel }, 1, R - 2);
      msg(); this.appSoft(['MAIN', 'MODE', 'CLEAR', '', 'SOLVE']); return;
    }
    if (s.view === 'psol') {
      this.text(0, 0, 'ROOTS'.padEnd(C), { inv: true });
      const lines = s.roots.map((z, i) => 'x' + (i + 1) + '=' + (s.realOnly && z.im !== 0 ? 'nonreal' : fmtC(z)));
      lines.slice(s.top || 0, (s.top || 0) + R - 2).forEach((l, j) => this.text(0, j + 1, l.slice(0, C)));
      msg(); this.appSoft(['MAIN', 'MODE', 'COEF', 'STO', '']); return;
    }
    if (s.view === 'scoef') {
      const c = s.cur, cw = this.color ? 6 : 5, vis = Math.max(1, Math.floor((C - 3) / cw)), left = Math.max(0, Math.min(c.c - vis + 1, s.m + 1 - vis));
      this.text(0, 0, ('SYSTEM ' + s.n + '×' + s.m).padEnd(C), { inv: true });
      for (let j = 0; j < vis && left + j <= s.m; j++) { const col = left + j; this.text(3 + j * cw, 1, (col === s.m ? 'b' : 'a' + (col + 1)).slice(0, cw)); }
      const rowsVis = Math.max(1, R - 4), rtop = Math.max(0, Math.min(c.r - rowsVis + 1, s.n - rowsVis));
      for (let i = 0; i < rowsVis && rtop + i < s.n; i++) {
        const r = rtop + i; this.text(0, 2 + i, 'E' + (r + 1));
        for (let j = 0; j < vis && left + j <= s.m; j++) { const col = left + j, idx = col === s.m ? 10 : col; this.text(3 + j * cw, 2 + i, fmtN(s.A[r][idx], cw - 1).slice(0, cw - 1), { inv: r === c.r && col === c.c }); }
      }
      const idx = c.c === s.m ? 10 : c.c;
      const cur = (c.c === s.m ? 'b' + (c.r + 1) : 'a' + (c.r + 1) + ',' + (c.c + 1)) + '=' + (a.buf.length ? this.c.text(a.buf) : fmtN(s.A[c.r][idx], 12));
      this.text(0, R - 2, cur.slice(0, C)); msg();
      void idx; this.appSoft(['MAIN', 'MODE', 'CLEAR', '', 'SOLVE']); return;
    }
    if (s.view === 'ssol') {
      this.text(0, 0, 'SOLUTION'.padEnd(C), { inv: true });
      const sol = s.sol;
      const lines = sol.type === 'one' ? sol.x.map((v, i) => 'X' + (i + 1) + '=' + fmtN(v)) : sol.type === 'none' ? ['NO SOLUTION FOUND'] : ['INFINITE SOLUTIONS'].concat(sol.lines);
      lines.slice(0, R - 2).forEach((l, j) => this.text(0, j + 1, l.slice(0, C)));
      msg(); this.appSoft(['MAIN', 'MODE', 'SYSM', 'RREF', sol.type === 'one' ? 'STO' : '']); return;
    }
    if (s.view === 'rref') {
      this.text(0, 0, 'RREF'.padEnd(C), { inv: true });
      const cw = this.color ? 6 : 4, vis = Math.floor(C / cw);
      s.sol.R.slice(0, R - 2).forEach((row, i) => { const show = row.slice(0, s.m).concat([row[s.m]]); show.slice(0, vis).forEach((v, j) => this.text(j * cw, 1 + i, fmtN(v, cw - 1).slice(0, cw - 1))); });
      this.appSoft(['MAIN', 'MODE', 'SYSM', 'SOL', '']);
    }
  };

  /* ================= Conics ================= */
  const CON = {
    circle: { name: 'CIRCLE', forms: [{ eq: '(X−H)²+(Y−K)²=R²', ps: ['H', 'K', 'R'] }, { eq: 'AX²+AY²+BX+CY+D=0', ps: ['A', 'B', 'C', 'D'] }] },
    ellipse: { name: 'ELLIPSE', forms: [{ eq: '(X−H)²/A²+(Y−K)²/B²=1', ps: ['A', 'B', 'H', 'K'] }, { eq: '(X−H)²/B²+(Y−K)²/A²=1', ps: ['A', 'B', 'H', 'K'] }] },
    hyperbola: { name: 'HYPERBOLA', forms: [{ eq: '(X−H)²/A²−(Y−K)²/B²=1', ps: ['A', 'B', 'H', 'K'] }, { eq: '(Y−K)²/A²−(X−H)²/B²=1', ps: ['A', 'B', 'H', 'K'] }] },
    parabola: { name: 'PARABOLA', forms: [{ eq: '(Y−K)²=4P(X−H)', ps: ['P', 'H', 'K'] }, { eq: '(X−H)²=4P(Y−K)', ps: ['P', 'H', 'K'] }] },
  };
  const CTYPES = ['circle', 'ellipse', 'hyperbola', 'parabola'];
  P.conFields = function () { const s = this.app.st; return CON[s.type].forms[s.form].ps.map((n) => ({ label: n, get: () => s.p[n], set: (v) => { s.p[n] = v; } })); };
  P.conicInfo = function () {      // → { curves: [[x(t), y(t), t0, t1]], props: [lines] } or { err }
    const s = this.app.st, p = s.p, f = s.form, H = p.H, K = p.K, pt = (x, y) => '(' + fmtN(x, 8) + ',' + fmtN(y, 8) + ')';
    if (s.type === 'circle') {
      let h = H, k = K, r = p.R;
      if (f === 1) { if (p.A === 0) return { err: 'A cannot be 0' }; h = -p.B / (2 * p.A); k = -p.C / (2 * p.A); const r2 = h * h + k * k - p.D / p.A; if (r2 < 0) return { err: 'No real graph' }; r = Math.sqrt(r2); }
      r = Math.abs(r);
      return { curves: [[(t) => h + r * Math.cos(t), (t) => k + r * Math.sin(t), 0, 2 * Math.PI]], props: ['CENTER', pt(h, k), 'RADIUS', fmtN(r)] };
    }
    if (s.type === 'ellipse') {
      const A = Math.abs(p.A), B = Math.abs(p.B); if (!A || !B) return { err: 'A and B cannot be 0' };
      const rx = f === 0 ? A : B, ry = f === 0 ? B : A, big = Math.max(rx, ry), c = Math.sqrt(Math.abs(rx * rx - ry * ry)), alongX = rx >= ry;
      const fo = alongX ? [pt(H - c, K), pt(H + c, K)] : [pt(H, K - c), pt(H, K + c)], ve = alongX ? [pt(H - big, K), pt(H + big, K)] : [pt(H, K - big), pt(H, K + big)];
      return { curves: [[(t) => H + rx * Math.cos(t), (t) => K + ry * Math.sin(t), 0, 2 * Math.PI]], props: ['CENTER ' + pt(H, K), 'VERTICES', ...ve, 'FOCI', ...fo, 'ECCENTRICITY ' + fmtN(c / big, 8)] };
    }
    if (s.type === 'hyperbola') {
      const A = Math.abs(p.A), B = Math.abs(p.B); if (!A || !B) return { err: 'A and B cannot be 0' };
      const c = Math.sqrt(A * A + B * B), w = this.win, T = Math.asinh(Math.max(w.Xmax - w.Xmin, w.Ymax - w.Ymin) * 2 / Math.min(A, B)) + 0.5;
      const curves = f === 0 ? [[(t) => H + A * Math.cosh(t), (t) => K + B * Math.sinh(t), -T, T], [(t) => H - A * Math.cosh(t), (t) => K + B * Math.sinh(t), -T, T]]
        : [[(t) => H + B * Math.sinh(t), (t) => K + A * Math.cosh(t), -T, T], [(t) => H + B * Math.sinh(t), (t) => K - A * Math.cosh(t), -T, T]];
      const ve = f === 0 ? [pt(H - A, K), pt(H + A, K)] : [pt(H, K - A), pt(H, K + A)], fo = f === 0 ? [pt(H - c, K), pt(H + c, K)] : [pt(H, K - c), pt(H, K + c)];
      const slope = f === 0 ? B / A : A / B;
      return { curves, asym: slope, props: ['CENTER ' + pt(H, K), 'VERTICES', ...ve, 'FOCI', ...fo, 'ECCENTRICITY ' + fmtN(c / A, 8), 'ASYMPTOTE SLOPES ±' + fmtN(slope, 8)] };
    }
    const Pp = p.P; if (!Pp) return { err: 'P cannot be 0' };
    const w = this.win, span = Math.max(w.Xmax - w.Xmin, w.Ymax - w.Ymin) * 2;
    if (f === 0) return { curves: [[(t) => H + t * t / (4 * Pp), (t) => K + t, -span, span]], props: ['VERTEX ' + pt(H, K), 'FOCUS ' + pt(H + Pp, K), 'DIRECTRIX X=' + fmtN(H - Pp, 8), 'AXIS Y=' + fmtN(K, 8), 'P=' + fmtN(Pp, 8)] };
    return { curves: [[(t) => H + t, (t) => K + t * t / (4 * Pp), -span, span]], props: ['VERTEX ' + pt(H, K), 'FOCUS ' + pt(H, K + Pp), 'DIRECTRIX Y=' + fmtN(K - Pp, 8), 'AXIS X=' + fmtN(H, 8), 'P=' + fmtN(Pp, 8)] };
  };
  P.conKey = function (k) {
    const a = this.app, s = a.st, f = SOFT.indexOf(k);
    if (s.view === 'main') { s.sel = this.listKey(k, 5, s.sel, (i) => { if (i === 4) { this.screen = 'home'; this.app = null; return; } s.type = CTYPES[i]; s.view = 'form'; s.fsel = 0; }); return; }
    if (s.view === 'form') { if (k === 'clear' || f === 0) { s.view = 'main'; return; } s.fsel = this.listKey(k, 2, s.fsel || 0, (i) => { s.form = i; s.view = 'params'; s.f.sel = 0; }); return; }
    if (s.view === 'graph' || s.view === 'solve') {
      if (k === 'clear' || k === 'enter' || f === 1) { s.view = 'params'; return; }
      if (f === 0) { s.view = 'main'; return; }
      if (f === 4 || k === 'graph') { s.view = 'graph'; return; }
      if (f === 3 || k === 'solvekey') { s.view = 'solve'; return; }
      return;
    }
    // params
    const commit = () => { if (a.buf.length) { const v = this.appCommit(); if (v !== null) this.conFields()[s.f.sel].set(v); } };
    if (f === 0) { commit(); s.view = 'main'; return; }
    if (f === 1) { commit(); s.view = 'form'; return; }
    if (f === 3 || k === 'solvekey') { commit(); const info = this.conicInfo(); if (info.err) { a.msg = 'ERR: ' + info.err; return; } s.view = 'solve'; return; }
    if (f === 4) { commit(); const info = this.conicInfo(); if (info.err) { a.msg = 'ERR: ' + info.err; return; } s.view = 'graph'; return; }
    const fl = { list: this.conFields(), sel: s.f.sel }; this.fieldsKey(k, fl); s.f.sel = fl.sel;
  };
  P.conDraw = function () {
    const a = this.app, s = a.st, R = this.textRows(), C = this.cols;
    if (s.view === 'main') { this.drawList('CONICS', ['CIRCLE', 'ELLIPSE', 'HYPERBOLA', 'PARABOLA', 'QUIT'], s.sel); return; }
    if (s.view === 'form') { this.drawList(CON[s.type].name, CON[s.type].forms.map((x) => x.eq), s.fsel || 0); this.appSoft(['ESC', '', '', '', '']); return; }
    if (s.view === 'params') {
      this.text(0, 0, CON[s.type].name.padEnd(C), { inv: true });
      const eq = CON[s.type].forms[s.form].eq; this.text(0, 1, eq.slice(0, C)); if (eq.length > C) this.text(0, 2, eq.slice(C, 2 * C));
      const r0 = eq.length > C ? 3 : 2;
      this.drawFields({ list: this.conFields(), sel: s.f.sel }, r0, R - r0 - 1);
      if (a.msg) this.text(0, R - 1, a.msg.slice(0, C), { fg: this.color ? [190, 30, 30] : this.ink() });
      this.appSoft(['MAIN', 'FORM', '', 'SOLVE', 'GRAPH']); return;
    }
    const info = this.conicInfo();
    if (s.view === 'solve') {
      this.text(0, 0, (CON[s.type].name + ' SOLVE').padEnd(C).slice(0, C), { inv: true });
      (info.props || [info.err]).slice(0, R - 1).forEach((l, j) => this.text(0, j + 1, l.slice(0, C)));
      this.appSoft(['MAIN', 'ESC', '', '', 'GRAPH']); return;
    }
    // graph
    this.drawAxes();
    const col = this.color ? [0, 80, 220] : this.ink(), th = this.color ? 2 : 1;
    if (info.asym && this.color) {
      const H = s.p.H, K = s.p.K, w = this.win;
      for (const m of [info.asym, -info.asym]) { const [x0, y0] = this.toPx(w.Xmin, K + m * (w.Xmin - H)), [x1, y1] = this.toPx(w.Xmax, K + m * (w.Xmax - H)); this.gLine ? this.gLine(x0, y0, x1, y1, [160, 160, 160], 1, 'dashed') : this.line(x0, y0, x1, y1, [160, 160, 160]); }
    }
    for (const [fx, fy, t0, t1] of info.curves || []) {
      let prev = null; const n = 900;
      for (let i = 0; i <= n; i++) {
        const t = t0 + (t1 - t0) * i / n, [px, py] = this.toPx(fx(t), fy(t));
        if (prev && Math.abs(px - prev[0]) < this.W && Math.abs(py - prev[1]) < this.H) this.line(prev[0], prev[1], px, py, col, th);
        prev = [px, py];
      }
    }
    this.text(0, 0, CON[s.type].name.slice(0, C), { fg: this.color ? [0, 0, 0] : this.ink() });
  };

  /* ================= Inequalz ================= */
  const RELS = ['=', '<', '≤', '>', '≥'];
  P.ineqLaunch = function () {
    if (!this.ineq) {
      this.ineq = { rel: Array(10).fill('='), mode: 'union', pick: false };
      this.gmode = 'func';
      this.appOpen('splash', { lines: ['INEQUALITY', 'GRAPHING', '', 'In Y=, press ◄ at', 'the start of a line', 'to reach "=" then', 'F1-F5: = < ≤ > ≥', '', 'Press any key'], then: () => { this.screen = 'yeq'; } });
      return;
    }
    this.appMenu('INEQUALZ', [
      { label: 'Shades: ' + (this.ineq.mode === 'union' ? 'Union' : 'Intersect'), act: () => { this.ineq.mode = this.ineq.mode === 'union' ? 'inter' : 'union'; this.screen = 'graph'; } },
      { label: 'Continue', act: () => { this.screen = 'yeq'; } },
      { label: 'Quit Inequalz', act: () => { this.ineq = null; this.screen = 'home'; } },
    ]);
  };
  P.ineqKey = function (k) {
    const q = this.ineq;
    if (q.pick) {
      const f = SOFT.indexOf(k);
      if (f >= 0) { q.rel[this.sel] = RELS[f]; return true; }
      if (k === 'enter') { const y = this.curEq()[this.sel]; y.on = !y.on; return true; }
      q.pick = false;
      if (k === 'right') { this.ycur = 0; return true; }
      if (k === 'left') return true;
      return false;
    }
    if (k === 'left' && (this.ycur === 0 || (this.ycur === undefined && !this.curEq()[this.sel].toks.length))) { q.pick = true; return true; }
    if (k === 'up' || k === 'down') q.pick = false;
    return false;
  };
  const drawYeqBase = P.drawYeq;
  P.drawYeq = function () {
    drawYeqBase.call(this);
    const q = this.ineq; if (!q || this.gmode !== 'func') return;
    const list = this.curEq(), shown = Math.min(list.length, this.rows - 1), top = Math.max(0, this.sel - shown + 1);
    for (let j = 0; j < shown; j++) {
      const i = top + j, y = list[i]; if (!y) break;
      const ex = 1 + this.eqName(i).length;
      this.text(ex, j + 1, q.rel[i], { inv: y.on || (q.pick && i === this.sel), fg: this.color ? (q.pick && i === this.sel ? [200, 120, 0] : [0, 0, 0]) : this.ink() });
    }
    if (q.pick) this.appSoft(RELS);
  };
  const drawGraphBase = P.drawGraph;
  P.drawGraph = function () {
    const q = this.ineq;
    if (!q || this.gmode !== 'func') { drawGraphBase.call(this); if (this.tf) this.tfPanel(); return; }
    const act = this.activeY().filter((i) => q.rel[i] !== '=');
    const strict = act.filter((i) => q.rel[i] === '<' || q.rel[i] === '>');
    strict.forEach((i) => { this.Y[i].on = false; });
    try { drawGraphBase.call(this); } finally { strict.forEach((i) => { this.Y[i].on = true; }); }
    const a = this.gArea(), cols = this.color ? [[0, 0, 255], [255, 0, 0], [0, 0, 0], [255, 0, 255], [0, 160, 0], [255, 140, 0], [120, 60, 0], [0, 0, 128], [0, 150, 220], [200, 180, 0]] : null;
    const ys = act.map((i) => { const row = new Float64Array(this.W); for (let px = 0; px < this.W; px++) row[px] = this.evalY(i, this.fromPxX(px)); return row; });
    const inside = (j, px, y) => { const v = ys[j][px], r = q.rel[act[j]]; if (!isFinite(v)) return false; return r === '<' || r === '≤' ? y < v : y > v; };
    for (let px = 0; px < this.W; px++) for (let py = a.y0; py < this.H; py++) {
      const y = this.win.Ymax - (py - a.y0) / (a.h - 1) * (this.win.Ymax - this.win.Ymin);
      if (q.mode === 'inter') {
        if (!act.length || !act.every((_, j) => inside(j, px, y))) continue;
        this.shadePx(px, py, this.color ? [90, 90, 200] : null, 0);
      } else act.forEach((ii, j) => { if (inside(j, px, y)) this.shadePx(px, py, this.color ? cols[ii] : null, j); });
    }
    // dotted boundaries for strict inequalities
    for (const i of strict) {
      const col = this.color ? cols[i] : this.ink();
      for (let px = 0; px < this.W; px++) { if (px % 4 > 1) continue; const v = this.evalY(i, this.fromPxX(px)); if (!isFinite(v)) continue; const [, py] = this.toPx(0, v); this.rect(px, Math.round(py), this.color ? 2 : 1, this.color ? 2 : 1, col); }
    }
    if (this.tf) this.tfPanel();
  };
  P.shadePx = function (px, py, col, j) {
    const i = (py * this.W + px) * 4, fb = this.fb;
    if (this.color) { fb[i] = fb[i] * 0.78 + col[0] * 0.22; fb[i + 1] = fb[i + 1] * 0.78 + col[1] * 0.22; fb[i + 2] = fb[i + 2] * 0.78 + col[2] * 0.22; return; }
    const on = j % 3 === 0 ? (px + py) % 3 === 0 : j % 3 === 1 ? px % 3 === 0 && py % 2 === 0 : py % 3 === 0 && px % 2 === 0;
    if (on) this.px(px, py, this.ink());
  };

  /* ================= Transfrm ================= */
  P.tfLaunch = function () {
    if (!this.tf) {
      this.tf = { sel: 0, step: 1, play: 'manual', playing: false };
      for (const v of 'ABCD') if (typeof num(this.c.vars[v]) !== 'number' || !isFinite(num(this.c.vars[v]))) this.c.vars[v] = 0;
      this.gmode = 'func';
      this.appOpen('splash', { lines: ['TRANSFORMATION', 'GRAPHING', '', 'Use A, B, C, D in', 'Y1 (ALPHA keys),', 'GRAPH, then ▲▼ pick', 'and ◄► change.', 'ENTER plays/pauses', 'Press any key'], then: () => { this.screen = 'yeq'; } });
      return;
    }
    const steps = [0.1, 0.25, 0.5, 1, 2, 5], plays = ['manual', 'slow', 'fast'], t = this.tf;
    this.appMenu('TRANSFRM', [
      { label: 'Step=' + t.step, act: () => { t.step = steps[(steps.indexOf(t.step) + 1) % steps.length]; this.tfLaunch(); } },
      { label: 'Play: ' + t.play, act: () => { t.play = plays[(plays.indexOf(t.play) + 1) % plays.length]; this.tfLaunch(); } },
      { label: 'Continue', act: () => { this.screen = 'graph'; } },
      { label: 'Uninstall Transfrm', act: () => { this.tf = null; this.running = false; this.screen = 'home'; } },
    ]);
  };
  P.tfStep = function (d) {
    const t = this.tf, v = 'ABCD'[t.sel];
    this.c.vars[v] = clean(Math.round((num(this.c.vars[v]) + d * t.step) * 1e10) / 1e10);
  };
  P.tfKey = function (k) {
    const t = this.tf;
    if (k === 'up') { t.sel = (t.sel + 3) % 4; return true; }
    if (k === 'down') { t.sel = (t.sel + 1) % 4; return true; }
    if (k === 'left' || k === 'right') { t.playing = false; this.tfStep(k === 'left' ? -1 : 1); return true; }
    if (k === 'enter') { if (t.play === 'manual') { this.tfStep(1); return true; } t.playing = !t.playing; this.running = t.playing; t.at = 0; return true; }
    return false;
  };
  P.tfPanel = function () {
    const t = this.tf, w = this.color ? 7 : 6;
    'ABCD'.split('').forEach((v, j) => {
      const s = (j === t.sel ? '▶' : ' ') + v + '=' + fmtN(num(this.c.vars[v]), w);
      this.text(0, j, s.slice(0, this.cols), { fg: this.color ? (j === t.sel ? [200, 40, 40] : [0, 0, 0]) : this.ink(), inv: !this.color && j === t.sel });
    });
    this.text(this.cols - 2, 0, t.playing ? (t.play === 'fast' ? '»' : '▶') : t.play === 'manual' ? '' : '‖');
  };

  /* ================= CelSheet ================= */
  const colName = (c) => String.fromCharCode(65 + c);
  const ref = (c, r) => colName(c) + (r + 1);
  function parseRef(s) { const m = /^([A-Z])([0-9]{1,3})$/.exec(s); return m ? [m[1].charCodeAt(0) - 65, +m[2] - 1] : null; }
  P.celValue = function (name, seen = new Set()) {
    const s = this.app.st, cell = s.cells[name]; if (!cell || cell === '') return null;
    if (cell[0] === '"') return { text: cell.slice(1).replace(/"$/, '') };
    if (cell[0] !== '=') { const v = Number(cell); return isFinite(v) && cell.trim() !== '' ? v : { text: cell }; }
    if (seen.has(name)) return { err: 'REF' };
    seen.add(name);
    try { const v = this.celEval(cell.slice(1), seen); seen.delete(name); return isFinite(v) ? clean(v) : { err: 'DOM' }; }
    catch (e) { seen.delete(name); return { err: e.message === 'REF' ? 'REF' : 'ERR' }; }
  };
  P.celEval = function (src, seen) {
    const toks = src.match(/\s*([A-Z][0-9]{1,3}:[A-Z][0-9]{1,3}|[A-Z][0-9]{1,3}|[0-9]*\.?[0-9]+(?:E[-+]?[0-9]+)?|[a-zA-Z]+|\*\*|[-+*/^(),:<>=])/g);
    if (!toks) throw new Error('SYNTAX');
    const T = toks.map((t) => t.trim()); let i = 0;
    const peek = () => T[i], eat = (x) => { if (T[i] !== x) throw new Error('SYNTAX'); i++; };
    const cellNum = (nm) => { const v = this.celValue(nm, seen); if (v && v.err) throw new Error(v.err === 'REF' ? 'REF' : 'ERR'); return typeof v === 'number' ? v : 0; };
    const range = (a, b) => { const p = parseRef(a), q = parseRef(b), out = []; for (let c = Math.min(p[0], q[0]); c <= Math.max(p[0], q[0]); c++) for (let r = Math.min(p[1], q[1]); r <= Math.max(p[1], q[1]); r++) { const v = this.celValue(ref(c, r), seen); if (v && v.err) throw new Error(v.err); if (typeof v === 'number') out.push(v); } return out; };
    const deg = this.mode && this.mode.angle === 'DEGREE' ? Math.PI / 180 : 1;
    const F = {
      sum: (L) => L.reduce((x, y) => x + y, 0), mean: (L) => L.reduce((x, y) => x + y, 0) / L.length, avg: (L) => L.reduce((x, y) => x + y, 0) / L.length,
      min: (L) => Math.min(...L), max: (L) => Math.max(...L), count: (L) => L.length,
      median: (L) => { const s = L.slice().sort((x, y) => x - y), n = s.length; return n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2; },
      sqrt: (L) => Math.sqrt(L[0]), abs: (L) => Math.abs(L[0]), int: (L) => Math.floor(L[0]), round: (L) => { const f = 10 ** (L[1] || 0); return Math.round(L[0] * f) / f; },
      sin: (L) => Math.sin(L[0] * deg), cos: (L) => Math.cos(L[0] * deg), tan: (L) => Math.tan(L[0] * deg), ln: (L) => Math.log(L[0]), log: (L) => Math.log10(L[0]), exp: (L) => Math.exp(L[0]),
      if: (L) => (L[0] ? L[1] : L[2]),
    };
    const expr = () => {
      let v = add();
      while (['<', '>', '='].includes(peek())) { const op = T[i++]; let op2 = op; if ((op === '<' || op === '>') && peek() === '=') { i++; op2 += '='; } const w = add(); v = op2 === '<' ? +(v < w) : op2 === '>' ? +(v > w) : op2 === '<=' ? +(v <= w) : op2 === '>=' ? +(v >= w) : +(Math.abs(v - w) < 1e-12); }
      return v;
    };
    const add = () => { let v = mul(); while (peek() === '+' || peek() === '-') { const op = T[i++]; const w = mul(); v = op === '+' ? v + w : v - w; } return v; };
    const mul = () => { let v = pow(); while (peek() === '*' || peek() === '/') { const op = T[i++]; const w = pow(); if (op === '/' && w === 0) throw new Error('DIV'); v = op === '*' ? v * w : v / w; } return v; };
    const pow = () => { const b = unary(); if (peek() === '^' || peek() === '**') { i++; return b ** pow(); } return b; };
    const unary = () => { if (peek() === '-') { i++; return -unary(); } if (peek() === '+') { i++; return unary(); } return atom(); };
    const atom = () => {
      const t = T[i++];
      if (t === undefined) throw new Error('SYNTAX');
      if (t === '(') { const v = expr(); eat(')'); return v; }
      if (/^[0-9.]/.test(t)) return Number(t);
      if (/^[A-Z][0-9]+$/.test(t)) return cellNum(t);
      const name = t.toLowerCase();
      if (name === 'pi') return Math.PI;
      if (name === 'e' && peek() !== '(') return Math.E;
      if (F[name]) {
        eat('('); const args = [];
        if (peek() !== ')') do {
          const r = T[i] || '';
          if (/^[A-Z][0-9]+:[A-Z][0-9]+$/.test(r)) { i++; args.push(...range(...r.split(':'))); }
          else args.push(expr());
        } while (peek() === ',' && ++i);
        eat(')');
        if (['sum', 'mean', 'avg', 'min', 'max', 'median', 'count'].includes(name) && !args.length) throw new Error('ARG');
        return F[name](args);
      }
      throw new Error('SYNTAX');
    };
    const v = expr(); if (i < T.length) throw new Error('SYNTAX'); return v;
  };
  const CELTEXT = { '+': '+', '-': '-', '*': '*', '/': '/', '^': '^', '(': '(', ')': ')', ',': ',', '.': '.', neg: '-', sto: '=', sq: '^2', sqrt: 'sqrt(', pi: 'pi', ln: 'ln(', log: 'log(', sin: 'sin(', cos: 'cos(', tan: 'tan(', ee: 'E', quote: '"', colon: ':', space: ' ', ex: 'exp(' };
  P.celChar = function (k) {
    if (k.startsWith('T:')) return k.slice(2);
    if (k.startsWith('L:')) return k.slice(2) === 'θ' ? null : k.slice(2);
    if (/^[0-9]$/.test(k)) return k;
    return CELTEXT[k] !== undefined ? CELTEXT[k] : null;
  };
  P.celSave = function () { store.set('museum.celsheet', this.app.st.cells); };
  P.celKey = function (k) {
    const a = this.app, s = a.st;
    if (s.view === 'menu') {
      const items = this.celMenu();
      if (k === 'clear' || k === 'graph') { s.view = 'grid'; return; }
      s.msel = this.listKey(k, items.length, s.msel, (i) => { s.view = 'grid'; items[i].act(); });
      return;
    }
    if (s.view === 'help') { s.view = 'grid'; return; }
    const name = ref(s.cc, s.cr);
    if (s.edit !== null) {
      if (k === 'enter' || k === 'up' || k === 'down') {
        const txt = s.edit.trim();
        if (txt === '') delete s.cells[name]; else s.cells[name] = txt[0] === '=' ? '=' + txt.slice(1).toUpperCase().replace(/(SUM|MEAN|AVG|MIN|MAX|MEDIAN|COUNT|SQRT|ABS|INT|ROUND|SIN|COS|TAN|LN|LOG|EXP|IF)\(/g, (m) => m.toLowerCase()) : txt;
        s.edit = null; this.celSave();
        if (k === 'up') s.cr = Math.max(0, s.cr - 1); else s.cr = Math.min(998, s.cr + 1);
        return this.celScroll();
      }
      if (k === 'del' || k === 'bksp') { s.edit = s.edit.slice(0, -1); return; }
      if (k === 'clear') { if (s.edit) s.edit = ''; else s.edit = null; return; }
      if (k === 'left' || k === 'right') return;
      const c = this.celChar(k); if (c !== null) s.edit += c;
      return;
    }
    if (k === 'graph' || k === 'y=') { s.view = 'menu'; s.msel = 0; return; }
    if (k === 'left') s.cc = Math.max(0, s.cc - 1);
    else if (k === 'right') s.cc = Math.min(25, s.cc + 1);
    else if (k === 'up') s.cr = Math.max(0, s.cr - 1);
    else if (k === 'down') s.cr = Math.min(998, s.cr + 1);
    else if (k === 'enter') s.edit = s.cells[name] || '';
    else if (k === 'del' || k === 'bksp') { delete s.cells[name]; this.celSave(); }
    else { const c = this.celChar(k); if (c !== null) s.edit = c; }
    this.celScroll();
  };
  P.celLayout = function () { const cw = 7, lab = this.color ? 3 : 2; return { cw, lab, vis: Math.max(1, Math.floor((this.cols - lab) / cw)), rows: this.textRows() - 3 }; };
  P.celScroll = function () {
    const s = this.app.st, L = this.celLayout();
    if (s.cc < s.left) s.left = s.cc; if (s.cc >= s.left + L.vis) s.left = s.cc - L.vis + 1;
    if (s.cr < s.top) s.top = s.cr; if (s.cr >= s.top + L.rows) s.top = s.cr - L.rows + 1;
  };
  P.celMenu = function () {
    const s = this.app.st, name = ref(s.cc, s.cr);
    return [
      { label: 'Clear cell ' + name, act: () => { delete s.cells[name]; this.celSave(); } },
      { label: 'Fill down 10 rows', act: () => { const src = s.cells[name]; if (!src) return; for (let d = 1; d <= 10 && s.cr + d < 999; d++) s.cells[ref(s.cc, s.cr + d)] = src[0] === '=' ? src.replace(/([A-Z])([0-9]{1,3})/g, (m, c, r) => c + Math.min(999, +r + d)) : src; this.celSave(); } },
      { label: 'Import L1-L6 → A-F', act: () => { for (let n = 1; n <= 6; n++) (this.c.L[n] || []).forEach((v, r) => { if (r < 999) s.cells[ref(n - 1, r)] = String(num(v)); }); this.celSave(); } },
      { label: 'Export A-F → L1-L6', act: () => { for (let n = 1; n <= 6; n++) { const out = []; for (let r = 0; r < 999; r++) { const v = this.celValue(ref(n - 1, r)); if (typeof v !== 'number') { if (v === null) break; continue; } out.push(v); } this.c.L[n] = out; } } },
      { label: 'Clear sheet', act: () => { s.cells = {}; this.celSave(); } },
      { label: 'Help', act: () => { s.view = 'help'; } },
      { label: 'Quit CelSheet', act: () => { this.screen = 'home'; this.app = null; } },
    ];
  };
  P.celShow = function (v, w) {
    if (v === null) return '';
    if (typeof v === 'number') return fmtN(v, w);
    if (v.err) return 'ERR:' + v.err;
    return v.text;
  };
  P.celDraw = function () {
    const a = this.app, s = a.st, C = this.cols, R = this.textRows(), L = this.celLayout();
    if (s.view === 'menu') { this.drawList('CELSHEET MENU', this.celMenu().map((x) => x.label), s.msel); return; }
    if (s.view === 'help') { ['ENTER edits a cell', '= starts a formula', '" starts text', 'sum( mean( min(', 'max( median( count(', 'ranges: A1:A9', 'GRAPH: menu', 'Press any key'].slice(0, R).forEach((l, j) => this.text(0, j, l.slice(0, C))); return; }
    const name = ref(s.cc, s.cr);
    this.text(0, 0, (name + ':' + (s.cells[name] || '')).slice(0, C), { fg: this.color ? [36, 56, 104] : this.ink() });
    for (let j = 0; j < L.vis; j++) { const c = s.left + j; if (c > 25) break; const h = colName(c); this.text(L.lab + j * L.cw + Math.floor((L.cw - 1) / 2) - 1, 1, ' ' + h + ' ', { inv: c === s.cc }); }
    for (let i = 0; i < L.rows; i++) {
      const r = s.top + i; if (r > 998) break;
      this.text(0, 2 + i, String(r + 1).padStart(L.lab).slice(-L.lab), { inv: r === s.cr });
      for (let j = 0; j < L.vis; j++) {
        const c = s.left + j; if (c > 25) break;
        const v = this.celValue(ref(c, r)); let t = this.celShow(v, L.cw - 1).slice(0, L.cw - 1);
        if (typeof v === 'number') t = t.padStart(L.cw - 1);
        const sel = c === s.cc && r === s.cr;
        this.text(L.lab + j * L.cw, 2 + i, sel ? t.padEnd(L.cw - 1) : t, { inv: sel });
      }
    }
    if (s.edit !== null) { const t = '>' + s.edit; const view = t.length >= C ? t.slice(t.length - C + 1) : t; this.text(0, R - 1, view.slice(0, C)); if (view.length < C) this.text(view.length, R - 1, ' ', { inv: true }); }
    else { const v = this.celValue(name); if (v !== null) this.text(0, R - 1, ('=' + this.celShow(v, C - 2)).slice(0, C)); }
    this.appSoft(['MENU', '', '', '', 'MENU']);
  };

  Ti84.polyRootsN = polyRootsN; Ti84.solveSystem = solveSystem;
  if (isNode) module.exports = { Ti84 };
})(typeof self !== 'undefined' ? self : this);
