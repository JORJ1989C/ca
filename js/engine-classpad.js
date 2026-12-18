/* ClassPad-style touchscreen CAS calculator (fx-CP400 / ClassPad 330 class), written for this museum.
   A 320×528 portrait touch screen. It has a menu bar (Edit / Action / Interactive …), a toolbar, the six-tab soft keyboard
   (Math1 Math2 Math3 Trig Var abc) and a status bar you can tap. Its apps are Main (CAS), eActivity, Graph & Table
   (split screen), Statistics (lists, Calc, regressions, StatGraph), Spreadsheet, Geometry, Numeric Solver and Setup.
   The pages are the shared Nspire ones (js/engine-nspire.js) and the CAS layer (js/cas.js); this file adds the ClassPad frame. */
(function (root) {
  const isNode = typeof module !== 'undefined' && module.exports;
  const { CAS, NspireCAS } = isNode ? require('./cas.js') : { CAS: root.CAS, NspireCAS: root.NspireCAS };
  const Nspire = isNode ? require('./engine-nspire.js').Nspire : root.Nspire;
  const { parseN, fmtN, NErr } = Nspire;
  const MB = 20, TB = 26, ST = 16, KB = 172, WT = MB + TB;
  const COL = { bar: [228, 233, 243], line: [150, 160, 182], btn: [250, 251, 254], ink: [16, 24, 48], acc: [28, 92, 196], kb: [206, 214, 230], key: [252, 252, 255], tab: [178, 190, 214], stat: [44, 52, 70], statInk: [236, 242, 250], sel: [206, 224, 252], dim: [110, 118, 136] };
  const KBD = {
    Math1: [['x', 'y', 'z', 't', '^', '²', '√(', 'π'], ['(', ')', '{', '}', '[', ']', ',', '∞'], ['e^(', 'ln(', 'log(', 'abs(', '!', '=', '≠', 'i'], ['<', '>', '≤', '≥', 'θ', 'ans', '→', ':=']],
    Math2: [['diff(', '∫(', 'lim(', 'Σ(', 'Π(', 'taylor(', '|', 'Define '], ['solve(', 'factor(', 'expand(', 'simplify(', 'combine(', 'rFactor(', 'approx(', 'DelVar '], ['nCr(', 'nPr(', 'mod(', 'gcd(', 'lcm(', 'floor(', 'round(', 'sign('], ['det(', 'inv(', 'trn(', '[[', ']]', '],[', 'cSolve(', 'nSolve(']],
    Math3: [['re(', 'im(', 'conjg(', 'arg(', 'abs(', 'mean(', 'median(', 'sum('], ['max(', 'min(', 'dim(', 'seq(', 'cuml(', 'sortA(', 'sortD(', 'stdDev('], ['variance(', 'iPart(', 'fPart(', 'randInt(', 'rand(', 'isPrime(', '{', '}'], ['list1', 'list2', 'list3', 'list4', 'list5', 'list6', ',', 'ans']],
    Trig: [['sin(', 'cos(', 'tan(', 'asin(', 'acos(', 'atan(', 'π', 'θ'], ['sinh(', 'cosh(', 'tanh(', 'asinh(', 'acosh(', 'atanh(', '(', ')'], ['x', '^', '²', '√(', '/', '×', '-', '+']],
    Var: [['a', 'b', 'c', 'd', 'f', 'g', 'h', 'k'], ['m', 'n', 'p', 'q', 'r', 's', 't', 'u'], ['v', 'w', 'x', 'y', 'z', 'θ', 'ans', '→']],
    abc: [['q', 'w', 'e', 'r', 't', 'y', 'u', 'i', 'o', 'p'], ['a', 's', 'd', 'f', 'g', 'h', 'j', 'k', 'l', '⇧'], ['z', 'x', 'c', 'v', 'b', 'n', 'm', ',', '␣', '⇐']],
  };
  const KLAB = { 'factor(': 'fact', 'expand(': 'expd', 'simplify(': 'simp', 'combine(': 'comb', 'rFactor(': 'rFac', 'approx(': 'aprx', 'taylor(': 'tayl', 'cSolve(': 'cSol', 'nSolve(': 'nSol', 'round(': 'rnd', 'median(': 'med', 'sortA(': 'srtA', 'sortD(': 'srtD', 'stdDev(': 'sDev', 'variance(': 'var', 'randInt(': 'rInt', 'isPrime(': 'prim', 'conjg(': 'conj', 'floor(': 'flor', 'asinh(': 'ash', 'acosh(': 'ach', 'atanh(': 'ath', 'list1': 'L1', 'list2': 'L2', 'list3': 'L3', 'list4': 'L4', 'list5': 'L5', 'list6': 'L6', 'diff(': 'd/dx', '∫(': '∫', 'lim(': 'lim', 'Σ(': 'Σ', 'Π(': 'Π', 'e^(': 'e^', '√(': '√', 'Define ': 'Def', 'DelVar ': 'DelV', ':=': ':=', '],[': '],[' };
  const APPS = [['main', 'Main', [40, 110, 220]], ['eact', 'eActivity', [230, 140, 40]], ['graph', 'Graph&Table', [210, 60, 70]], ['stat', 'Statistics', [60, 160, 90]], ['sheet', 'Spreadsheet', [40, 150, 160]], ['geo', 'Geometry', [130, 90, 200]], ['nsolve', 'NumSolve', [190, 110, 40]], ['setup', 'Setup', [100, 110, 130]]];
  const PAGE = { main: 0, eact: 1, graph: 2, stat: 3, sheet: 5, geo: 6 };
  const NUMERIC = /\b(mean|median|max|min|dim|seq|cuml|cumulativeSum|sortA|sortD|stdDev|variance|stDevSamp|varSamp|iPart|fPart|isPrime|randInt|rand|round|list[1-6])\b|\bsum\(\s*\{/;
  const med = (a) => (a.length % 2 ? a[(a.length - 1) / 2] : (a[a.length / 2 - 1] + a[a.length / 2]) / 2);

  class ClassPad extends NspireCAS {
    constructor(o = {}) {
      super(Object.assign({ w: 320, h: 528, color: true }, o));
      this.cp = true; this.HH = this.H; this.fnPrefix = 'y'; this.cpQ = [];
      this.screen2 = 'doc'; this.inScratch = true;
      this.scratch = { name: 'ClassPad', pages: ['calc', 'notes', 'graph', 'ls', 'data', 'ls', 'geo'].map((t) => this.newPage(t)), cur: 0 };
      this.scratch.pages[1].lines = ['eActivity: type notes here.', 'Math in [ ] is worked out: [2+3]'];
      const gp = this.scratch.pages[2]; gp.entry = false; gp.fns = [];
      const st = this.scratch.pages[3]; st.names = ['list1', 'list2', 'list3', 'list4', 'list5', 'list6'];
      this.app = 'menu'; this.msel = 0; this.kb = true; this.kbTab = 'Math1'; this.caps = false; this.full = false; this.cplx = false;
      this.gt = { sel: 0, ed: null, view: null, pane: 'ed', top: 0, tcol: 0, start: -3, step: 1, prompt: null };
      this.sa = { view: null, pane: 'ls' };
      this.nsv = { eq: { text: '', pos: 0 }, vars: {}, order: [], sel: 0, solveFor: null, ed: null, res: null };
      this.ssel = 0; this.rbox = null; this._z = [];
      this.render();
    }
    pg(name) { return this.scratch.pages[PAGE[name]]; }
    wb() { return this.HH - ST - (this.kbShown() ? KB : 0); }
    kbShown() { return this.kb && !['menu', 'setup', 'geo'].includes(this.app); }
    view(top, bot, fn) { const t = this.top, h = this.H; this.top = top; this.H = bot; try { return fn(); } finally { this.top = t; this.H = h; } }
    openApp(id) { this.app = id; this.full = false; if (PAGE[id] !== undefined) this.scratch.cur = PAGE[id]; }
    popupTree(obj) { this.popup(Object.keys(obj), (t) => { const v = obj[t]; if (typeof v === 'function') v(); else this.popupTree(v); }); }
    textMode() { if (!this.power || this.err || this.rbox) return false; if (this.app === 'geo') return this.view(WT, this.wb(), () => super.textMode()); return true; }
    /* ---------- keys ---------- */
    key(k) {
      if (k === 'exe') k = 'enter'; if (k === 'clear') k = 'esc'; if (k === 'bksp') k = 'del'; if (k === 'T:  ') k = 'tab';
      if (this.rbox) { this.rbox = null; if (k === 'enter' || k === 'esc') return; }
      if (this.pop && ['cpmenu', 'cpset', 'kbd', 'resize', 'swap'].includes(k)) this.pop = null;
      if (this.pop) { const k2 = k === 'enter' ? 'exe' : k === 'esc' ? 'exit' : k.startsWith('T:') && /^[1-9]$/.test(k[2]) ? k[2] : k; return this.popKey(k2); }
      if (k === 'cpmenu') return this.openApp('menu');
      if (k === 'cpset') return this.openApp('setup');
      if (k === 'kbd') { this.kb = !this.kb; return; }
      if (k === 'resize') { this.full = !this.full; return; }
      if (k === 'swap') return this.swapPane();
      if (k === 'menu') { const mb = this.menuBar(); if (mb.length) { this.popX = 4; this.popupTree(Object.fromEntries(mb)); } return; }
      switch (this.app) {
        case 'menu': return this.menuKey(k);
        case 'main': return this.calcKey(this.pg('main'), k);
        case 'eact': return this.notesKey(this.pg('eact'), k);
        case 'graph': return this.gtKey(k);
        case 'stat': return this.statKey(k);
        case 'sheet': return this.lsKey(this.pg('sheet'), k);
        case 'geo': return this.view(WT, this.wb(), () => this.geoKey(this.pg('geo'), k));
        case 'nsolve': return this.nsKey(k);
        case 'setup': return this.setupKey(k);
      }
    }
    swapPane() {
      if (this.app === 'graph' && this.gt.view) this.gt.pane = this.gt.pane === 'ed' ? 'gr' : 'ed';
      if (this.app === 'stat' && this.sa.view) this.sa.pane = this.sa.pane === 'ls' ? 'gr' : 'ls';
    }
    menuKey(k) {
      const n = APPS.length;
      if (k === 'left') this.msel = (this.msel + n - 1) % n; else if (k === 'right') this.msel = (this.msel + 1) % n;
      else if (k === 'up') this.msel = Math.max(0, this.msel - 3); else if (k === 'down') this.msel = Math.min(n - 1, this.msel + 3);
      else if (k === 'enter') this.openApp(APPS[this.msel][0]);
      else if (k.startsWith('T:') && /^[1-9]$/.test(k[2]) && APPS[+k[2] - 1]) this.openApp(APPS[+k[2] - 1][0]);
    }
    /* ---------- Main: CAS with ClassPad names, Real/Complex, numeric list functions ---------- */
    calcRun(p, approx) {
      const raw = p.cpRaw !== undefined ? p.cpRaw : p.ed.text, n0 = p.hist.length;
      if (!raw.trim()) return;
      p.cpRaw = raw;
      let src = raw;
      if (this.cplx) src = src.replace(/\bsolve\(/g, 'cSolve(');
      try {
        if (NUMERIC.test(src)) { p.ed.text = src.replace(/\bcuml\(/g, 'cumulativeSum(').replace(/\bstdDev\(/g, 'stDevSamp(').replace(/\bvariance\(/g, 'varSamp('); Nspire.prototype.calcRun.call(this, p, approx); }
        else if (!CAS.ready) { this.cpQ.push({ p, raw, src, approx }); p.hist.push({ in: raw, out: '…', pending: true }); p.ed.text = ''; p.ed.pos = 0; p.cpRaw = undefined; p.loading = true; this.running = true; CAS.load().catch(() => {}); return; }
        else { p.ed.text = src; super.calcRun(p, approx); }
      } catch (e) { p.cpRaw = undefined; p.ed.text = raw; p.ed.pos = raw.length; throw e; }
      if (p.hist.length > n0) { const h = p.hist[p.hist.length - 1]; h.in = raw; h.out = this.cpOut(h.out); p.cpRaw = undefined; }
    }
    cpOut(s) { if (s === 'false') return 'No Solution'; if (/ or /.test(s)) return '{' + s.split(' or ').join(',') + '}'; if (/^[A-Za-z]\w*=[^=]+$/.test(s) && !/[{}]/.test(s)) return '{' + s + '}'; return s; }
    mainIns(t) { const ed = this.pg('main').ed; ed.text = ed.text.slice(0, ed.pos) + t + ed.text.slice(ed.pos); ed.pos += t.length; }
    iw(name, extra) {   // Interactive: apply to the entry line (or insert when it is empty)
      return () => {
        const p = this.pg('main'), e = p.ed.text.trim();
        if (!e) { this.mainIns(name + '('); return; }
        if (extra === null) { p.ed.text = name + '(' + e + ','; p.ed.pos = p.ed.text.length; return; }
        p.ed.text = name + '(' + e + (extra ? ',' + extra : '') + ')'; p.ed.pos = p.ed.text.length; this.calcRun(p, false);
      };
    }
    /* ---------- Graph & Table ---------- */
    gtLay() {
      const top = WT, bot = this.wb(), g = this.gt;
      if (!g.view) return { top, mid: bot, bot, ed: true, gr: false };
      if (this.full) return g.pane === 'ed' ? { top, mid: bot, bot, ed: true, gr: false } : { top, mid: top - 2, bot, ed: false, gr: true };
      return { top, mid: top + Math.round((bot - top) * 0.4), bot, ed: true, gr: true };
    }
    gView(fn) { const L = this.gtLay(); return this.view(L.mid + 2, L.bot, fn); }
    live() { const p = this.pg('graph'); return p.fns.map((f, i) => i).filter((i) => p.fns[i] && p.fns[i].ast); }
    gtShow(v) { if (v === 'graph' && !this.live().length) { this.err = 'No functions selected'; return; } this.gt.view = v; this.gt.pane = 'gr'; }
    gtKey(k) {
      const g = this.gt, p = this.pg('graph');
      if (g.prompt) {
        if (k === 'enter') { const v = this.env.ev(parseN(g.prompt.ed.text)); if (typeof v !== 'number') throw new NErr('Data type'); g.prompt.set(v); g.prompt = null; return; }
        if (k === 'esc') { g.prompt = null; return; }
        if (g.prompt.fresh && this.keyText(k) !== null) g.prompt.ed = { text: '', pos: 0 };
        g.prompt.fresh = false; this.edKey(g.prompt.ed, k); return;
      }
      if (g.pane === 'gr' && g.view === 'graph') { if (k === 'esc' && !p.trace && !p.prompt) { g.pane = 'ed'; return; } return this.gView(() => this.graphKeyN(p, k)); }
      if (g.pane === 'gr' && g.view === 'table') { if (k === 'down') g.top++; else if (k === 'up') g.top--; else if (k === 'right') g.tcol++; else if (k === 'left') g.tcol = Math.max(0, g.tcol - 1); else if (k === 'esc') g.pane = 'ed'; return; }
      if (g.ed) {
        if (k === 'enter' || k === 'up' || k === 'down') { const src = g.ed.text.trim(); p.fns[g.sel] = src ? { src, ast: parseN(src) } : undefined; g.ed = null; g.sel = k === 'up' ? Math.max(0, g.sel - 1) : Math.min(19, g.sel + 1); return; }
        if (k === 'esc') { g.ed = null; return; }
        this.edKey(g.ed, k); return;
      }
      if (k === 'up') g.sel = Math.max(0, g.sel - 1); else if (k === 'down') g.sel = Math.min(19, g.sel + 1);
      else if (k === 'enter') { const f = p.fns[g.sel]; g.ed = { text: f ? f.src : '', pos: f ? f.src.length : 0 }; }
      else if (k === 'del') p.fns[g.sel] = undefined;
      else if (k === 'tab') this.gtToggle(g.sel);
      else if (k !== 'esc') { const t = this.keyText(k); if (t !== null) { g.ed = { text: '', pos: 0 }; this.edKey(g.ed, k); } }
    }
    gtToggle(i) { const f = this.pg('graph').fns[i]; if (f) { f.off = !f.off; f.ast = f.off ? null : parseN(f.src); } }
    gtWin(key) { const p = this.pg('graph'); return () => { this.gt.prompt = { fresh: true, label: key + '=', ed: { text: fmtN(p.win[key], 8), pos: fmtN(p.win[key], 8).length }, set: (v) => { const w = Object.assign({}, p.win, { [key]: v }); if (w.Xmin >= w.Xmax || w.Ymin >= w.Ymax) this.err = 'Min must be less than Max'; else p.win[key] = v; } }; }; }
    /* ---------- Statistics ---------- */
    stLay() {
      const top = WT, bot = this.wb(), s = this.sa;
      if (!s.view) return { top, mid: bot, bot, ls: true, gr: false };
      if (this.full) return s.pane === 'ls' ? { top, mid: bot, bot, ls: true, gr: false } : { top, mid: top - 2, bot, ls: false, gr: true };
      return { top, mid: top + Math.round((bot - top) * 0.45), bot, ls: true, gr: true };
    }
    statKey(k) { if (this.sa.pane === 'gr' && this.sa.view) { if (k === 'esc') this.sa.pane = 'ls'; return; } this.lsKey(this.pg('stat'), k); }
    statCol(c) { return this.lsCol(this.pg('stat'), c).filter((v) => typeof v === 'number' && isFinite(v)); }
    oneVar() {
      const st = this.pg('stat'), L = this.statCol(st.c); if (!L.length) { this.err = 'list' + (st.c + 1) + ' is empty'; return; }
      const s = L.slice().sort((a, b) => a - b), n = L.length, sum = L.reduce((a, b) => a + b, 0), mu = sum / n, ss = L.reduce((a, b) => a + (b - mu) ** 2, 0);
      const cnt = {}; L.forEach((v) => { cnt[v] = (cnt[v] || 0) + 1; }); const top = Math.max(...Object.values(cnt)), mode = top > 1 ? Object.keys(cnt).filter((v) => cnt[v] === top).slice(0, 3).join(',') : 'none';
      this.rbox = { title: 'One-Variable: list' + (st.c + 1), lines: [['x̄', mu], ['Σx', sum], ['Σx²', L.reduce((a, b) => a + b * b, 0)], ['σx', Math.sqrt(ss / n)], ['sx', n > 1 ? Math.sqrt(ss / (n - 1)) : NaN], ['n', n], ['minX', s[0]], ['Q₁', med(s.slice(0, Math.floor(n / 2)))], ['Med', med(s)], ['Q₃', med(s.slice(Math.ceil(n / 2)))], ['maxX', s[n - 1]], ['Mode', mode]] };
    }
    pairs() { const st = this.pg('stat'), x = this.statCol(st.c), y = this.statCol(st.c + 1), n = Math.min(x.length, y.length); if (n < 2) throw new NErr('Put x in list' + (st.c + 1) + ' and y in list' + (st.c + 2)); return [x.slice(0, n), y.slice(0, n), st.c]; }
    twoVar() {
      const [x, y, c] = this.pairs(), n = x.length, S = (a) => a.reduce((p, q) => p + q, 0), mx = S(x) / n, my = S(y) / n;
      const sd = (a, m, d) => Math.sqrt(S(a.map((v) => (v - m) ** 2)) / (n - d));
      this.rbox = { title: 'Two-Variable: list' + (c + 1) + ', list' + (c + 2), lines: [['x̄', mx], ['Σx', S(x)], ['Σx²', S(x.map((v) => v * v))], ['σx', sd(x, mx, 0)], ['sx', sd(x, mx, 1)], ['ȳ', my], ['Σy', S(y)], ['Σy²', S(y.map((v) => v * v))], ['σy', sd(y, my, 0)], ['sy', sd(y, my, 1)], ['Σxy', S(x.map((v, i) => v * y[i]))], ['n', n]] };
    }
    regress(kind) {
      let [x, y] = this.pairs(); const n = x.length, corr = (a, b) => { const ma = a.reduce((p, q) => p + q, 0) / n, mb = b.reduce((p, q) => p + q, 0) / n; let sab = 0, saa = 0, sbb = 0; for (let i = 0; i < n; i++) { sab += (a[i] - ma) * (b[i] - mb); saa += (a[i] - ma) ** 2; sbb += (b[i] - mb) ** 2; } return sab / Math.sqrt(saa * sbb); };
      const r2of = (f) => { const my = y.reduce((p, q) => p + q, 0) / n; let res = 0, tot = 0; for (let i = 0; i < n; i++) { res += (y[i] - f(x[i])) ** 2; tot += (y[i] - my) ** 2; } return 1 - res / tot; };
      let lines, eq;
      if (kind === 'Linear') { const [b, a] = this.polyFit(x, y, 1), r = corr(x, y); eq = 'y=a·x+b'; lines = [['a', a], ['b', b], ['r', r], ['r²', r * r]]; this.lastReg = (t) => a * t + b; }
      else if (kind === 'Quadratic' || kind === 'Cubic') { const d = kind === 'Cubic' ? 3 : 2; if (n <= d) throw new NErr('Need at least ' + (d + 1) + ' points'); const c = this.polyFit(x, y, d), f = (t) => c.reduce((s, ci, i) => s + ci * t ** i, 0); eq = d === 2 ? 'y=a·x²+b·x+c' : 'y=a·x³+b·x²+c·x+d'; lines = c.slice().reverse().map((v, i) => ['abcd'[i], v]).concat([['r²', r2of(f)]]); this.lastReg = f; }
      else if (kind === 'Exponential') { if (y.some((v) => v <= 0)) throw new NErr('y values must be positive'); const ly = y.map(Math.log), [la, b] = this.polyFit(x, ly, 1), a = Math.exp(la), r = corr(x, ly); eq = 'y=a·e^(b·x)'; lines = [['a', a], ['b', b], ['r', r], ['r²', r * r]]; this.lastReg = (t) => a * Math.exp(b * t); }
      else if (kind === 'Logarithmic') { if (x.some((v) => v <= 0)) throw new NErr('x values must be positive'); const lx = x.map(Math.log), [a, b] = this.polyFit(lx, y, 1), r = corr(lx, y); eq = 'y=a+b·ln(x)'; lines = [['a', a], ['b', b], ['r', r], ['r²', r * r]]; this.lastReg = (t) => a + b * Math.log(t); }
      else { if (x.some((v) => v <= 0) || y.some((v) => v <= 0)) throw new NErr('x and y must be positive'); const lx = x.map(Math.log), ly = y.map(Math.log), [la, b] = this.polyFit(lx, ly, 1), a = Math.exp(la), r = corr(lx, ly); eq = 'y=a·x^b'; lines = [['a', a], ['b', b], ['r', r], ['r²', r * r]]; this.lastReg = (t) => a * t ** b; }
      this.rbox = { title: kind + ' Reg   ' + eq, lines, copy: kind };
    }
    statGraph(plot) {
      const st = this.pg('stat'), dp = this.scratch.pages[4]; this.lsSync(st);
      const xn = st.names[st.c], yn = st.names[st.c + 1];
      if (!this.statCol(st.c).length) { this.err = 'list' + (st.c + 1) + ' is empty'; return; }
      dp.x = xn; dp.plot = plot || dp.plot || 'scatter';
      if (dp.plot === 'scatter') { if (!yn || !this.statCol(st.c + 1).length) { dp.plot = 'hist'; dp.y = null; } else dp.y = yn; } else dp.y = null;
      this.sa.view = 'graph'; this.sa.pane = 'gr';
    }
    /* ---------- Numeric Solver ---------- */
    nsVars() {
      const s = this.nsv, src = s.eq.text, seen = [], skip = new Set(['pi', 'e', 'i', 'ans', 'and', 'or', 'not']);
      for (const m of src.matchAll(/[A-Za-zθ][A-Za-z0-9_]*/g)) { const nm = m[0], after = src.slice(m.index + nm.length).trimStart(); if (after[0] === '(' || skip.has(nm) || seen.includes(nm)) continue; seen.push(nm); }
      s.order = seen; for (const v of seen) if (s.vars[v] === undefined) s.vars[v] = 0;
      if (!seen.includes(s.solveFor)) s.solveFor = seen[0] || null;
    }
    nsSolve() {
      const s = this.nsv; this.nsVars();
      const eq = s.eq.text, i = eq.search(/(?<![<>!=])=(?!=)/); if (i < 0) throw new NErr('Enter an equation with =');
      if (!s.solveFor) throw new NErr('No variable to solve for');
      const L = parseN(eq.slice(0, i)), R = parseN(eq.slice(i + 1)), v = s.solveFor;
      const f = (t) => { const loc = new Map(s.order.map((n) => [n.toLowerCase(), n === v ? t : s.vars[n]])); try { const a = this.env.ev(L, loc), b = this.env.ev(R, loc); return typeof a === 'number' && typeof b === 'number' ? a - b : NaN; } catch (e) { return NaN; } };
      const g = s.vars[v] || 0, ok = (q) => isFinite(q);
      let x0 = g, x1 = g === 0 ? 1 : g * 1.1, f0 = f(x0), f1 = f(x1), root = null;
      for (let k = 0; k < 120 && ok(f0) && ok(f1); k++) { if (Math.abs(f1) < 1e-14) break; const d = f1 - f0; if (d === 0) break; const x2 = x1 - f1 * (x1 - x0) / d; x0 = x1; f0 = f1; x1 = x2; f1 = f(x1); }
      if (ok(f1) && Math.abs(f1) < 1e-9 * Math.max(1, Math.abs(x1))) root = x1;
      for (let R2 = 1; root === null && R2 <= 1e7; R2 *= 10) {
        const N = 400; let px = g - R2, pv = f(px);
        for (let k = 1; k <= N && root === null; k++) { const x = g - R2 + 2 * R2 * k / N, q = f(x); if (ok(pv) && ok(q) && pv * q <= 0 && Math.abs(q - pv) < 1e6) { let a = px, b = x, fa = pv; for (let it = 0; it < 100; it++) { const m = (a + b) / 2, fm = f(m); if ((fa <= 0) === (fm <= 0)) { a = m; fa = fm; } else b = m; } root = (a + b) / 2; } px = x; pv = q; }
      }
      if (root === null) throw new NErr('No solution found');
      if (Math.abs(root) < 1e-12) root = 0;
      s.vars[v] = +root.toPrecision(13); s.res = { lr: f(s.vars[v]) };
    }
    nsKey(k) {
      const s = this.nsv, rows = 1 + s.order.length;
      if (s.ed) {
        if (k === 'enter' || k === 'up' || k === 'down') { const v = this.env.ev(parseN(s.ed.text || '0')); if (typeof v !== 'number') throw new NErr('Data type'); s.vars[s.order[s.sel - 1]] = v; s.ed = null; if (k === 'up') s.sel = Math.max(0, s.sel - 1); if (k === 'down') s.sel = Math.min(rows - 1, s.sel + 1); return; }
        if (k === 'esc') { s.ed = null; return; }
        this.edKey(s.ed, k); return;
      }
      if (k === 'up') { s.sel = Math.max(0, s.sel - 1); return; }
      if (k === 'down') { if (s.sel === 0) this.nsVars(); s.sel = Math.min(1 + s.order.length - 1, s.sel + 1); return; }
      if (s.sel === 0) {
        if (k === 'enter') { this.nsVars(); if (s.order.length) s.sel = 1; return; }
        if (k === 'esc') { s.eq = { text: '', pos: 0 }; s.res = null; return; }
        this.edKey(s.eq, k); s.res = null; return;
      }
      const name = s.order[s.sel - 1];
      if (k === 'enter') { const t = fmtN(s.vars[name], 12); s.ed = { text: t, pos: t.length }; return; }
      if (k === 'tab') { s.solveFor = name; return; }
      const t = this.keyText(k); if (t !== null) { s.ed = { text: '', pos: 0 }; this.edKey(s.ed, k); }
    }
    /* ---------- Setup ---------- */
    setupRows() {
      return [['Angle', this.env.angle === 'deg' ? 'Degree' : 'Radian', () => { this.env.angle = this.env.angle === 'deg' ? 'rad' : 'deg'; }],
        ['Answer format', this.approxMode ? 'Decimal' : 'Standard', () => { this.approxMode = !this.approxMode; }],
        ['Number system', this.cplx ? 'Complex' : 'Real', () => { this.cplx = !this.cplx; }],
        ['Soft keyboard', this.kb ? 'Shown' : 'Hidden', () => { this.kb = !this.kb; }],
        ['Clear history and variables', '', () => { this.pg('main').hist = []; this.env.vars.clear(); this.env.fns.clear(); if (CAS.ready) CAS.run('clearall'); this.rbox = { title: 'Setup', lines: [['Cleared', 'history, variables, functions']] }; }]];
    }
    setupKey(k) { const R = this.setupRows(); if (k === 'up') this.ssel = (this.ssel + R.length - 1) % R.length; else if (k === 'down') this.ssel = (this.ssel + 1) % R.length; else if (k === 'enter' || k === 'right' || k === 'left') R[this.ssel][2](); else if (k === 'esc') this.openApp('menu'); }
    /* ---------- menu bar and toolbar per app ---------- */
    menuBar() {
      const p = this.pg('main'), ins = (t) => () => this.mainIns(t);
      switch (this.app) {
        case 'main': return [
          ['Edit', { 'Clear All': () => { p.hist = []; }, 'Delete last': () => { p.hist.pop(); }, 'Copy last result': () => { const h = p.hist[p.hist.length - 1]; if (h) this.mainIns(h.out); }, 'Copy last entry': () => { const h = p.hist[p.hist.length - 1]; if (h) this.mainIns(h.in); } }],
          ['Action', { Transformation: { 'simplify(': ins('simplify('), 'expand(': ins('expand('), 'factor(': ins('factor('), 'rFactor(': ins('rFactor('), 'combine(': ins('combine('), 'approx(': ins('approx(') }, Calculation: { 'diff(': ins('diff('), '∫(': ins('∫('), 'lim(': ins('lim('), 'Σ(': ins('Σ('), 'Π(': ins('Π('), 'taylor(': ins('taylor(') }, 'Equation/Inequality': { 'solve(': ins('solve('), 'cSolve(': ins('cSolve('), 'nSolve(': ins('nSolve(') }, Complex: { 're(': ins('re('), 'im(': ins('im('), 'conjg(': ins('conjg('), 'arg(': ins('arg('), 'abs(': ins('abs(') }, List: { 'mean(': ins('mean('), 'median(': ins('median('), 'sum(': ins('sum('), 'max(': ins('max('), 'min(': ins('min('), 'dim(': ins('dim('), 'sortA(': ins('sortA('), 'seq(': ins('seq(') }, Matrix: { 'det(': ins('det('), 'inv(': ins('inv('), 'trn(': ins('trn('), '[[1,2],[3,4]]': ins('[[1,2],[3,4]]') }, Command: { 'Define ': ins('Define '), 'DelVar ': ins('DelVar '), ':=': ins(':='), '→': ins('→') } }],
          ['Interactive', { Transformation: { simplify: this.iw('simplify', ''), expand: this.iw('expand', ''), factor: this.iw('factor', ''), rFactor: this.iw('rFactor', ''), combine: this.iw('combine', ''), approx: this.iw('approx', '') }, Calculation: { diff: this.iw('diff', 'x'), '∫': this.iw('∫', 'x'), lim: this.iw('lim', null), 'Σ': this.iw('Σ', null), 'Π': this.iw('Π', null), taylor: this.iw('taylor', 'x,5') }, 'Equation/Inequality': { solve: this.iw('solve', 'x'), cSolve: this.iw('cSolve', 'x') }, Complex: { re: this.iw('re', ''), im: this.iw('im', ''), conjg: this.iw('conjg', ''), arg: this.iw('arg', ''), abs: this.iw('abs', '') }, Matrix: { det: this.iw('det', ''), inv: this.iw('inv', ''), trn: this.iw('trn', '') } }],
        ];
        case 'eact': return [['Edit', { 'Clear page': () => { const q = this.pg('eact'); q.lines = ['']; q.line = 0; q.pos = 0; } }]];
        case 'graph': {
          const gp = this.pg('graph'), G = (f) => () => this.gView(f), live = this.live();
          const an = (kind) => () => { if (!live.length) { this.err = 'No functions selected'; return; } this.gtShow('graph'); const go = (fi) => this.gView(() => this.analyze(gp, kind, fi)); if (live.length === 1 || kind === 'isct') return kind === 'isct' ? (live.length < 2 ? (this.err = 'Need two graphs') : this.gView(() => this.analyze(gp, 'isct', live[0], live[1]))) : go(live[0]); this.popup(live.map((i) => 'y' + (i + 1) + '=' + gp.fns[i].src), (t, j) => go(live[j])); };
          return [
            ['Edit', { 'Delete function': () => { gp.fns[this.gt.sel] = undefined; }, 'Select / deselect (Tab)': () => this.gtToggle(this.gt.sel), 'Clear All': () => { gp.fns = []; gp.marks = []; this.gt.view = null; this.gt.pane = 'ed'; } }],
            ['Zoom', { Standard: G(() => Object.assign(gp.win, { Xmin: -10, Xmax: 10, Ymin: -10, Ymax: 10 })), 'Zoom In': G(() => this.zoomN(gp, 0.5)), 'Zoom Out': G(() => this.zoomN(gp, 2)), Trig: G(() => Object.assign(gp.win, { Xmin: -2 * Math.PI, Xmax: 2 * Math.PI, Ymin: -4, Ymax: 4 })), Square: G(() => { const a = this.gArea(), ppu = a.w / (gp.win.Xmax - gp.win.Xmin), cy = (gp.win.Ymin + gp.win.Ymax) / 2, half = a.h / ppu / 2; gp.win.Ymin = cy - half; gp.win.Ymax = cy + half; }), 'Quick (auto y)': G(() => this.zoomFit(gp)) }],
            ['Analysis', { Trace: () => { if (!live.length) { this.err = 'No functions selected'; return; } this.gtShow('graph'); gp.trace = { fi: live[0], x: (gp.win.Xmin + gp.win.Xmax) / 2 }; }, 'G-Solve': { Root: an('zero'), Max: an('max'), Min: an('min'), Intersect: an('isct'), '∫dx': an('int'), 'dy/dx (trace)': () => { if (!live.length) return; this.gtShow('graph'); gp.trace = { fi: live[0], x: 0, deriv: true }; } }, 'Clear marks': () => { gp.marks = []; } }],
            ['Window', { 'xmin': this.gtWin('Xmin'), 'xmax': this.gtWin('Xmax'), 'ymin': this.gtWin('Ymin'), 'ymax': this.gtWin('Ymax'), 'Table start': () => { this.gt.prompt = { fresh: true, label: 'Start=', ed: { text: String(this.gt.start), pos: String(this.gt.start).length }, set: (v) => { this.gt.start = v; this.gt.top = 0; } }; }, 'Table step': () => { this.gt.prompt = { fresh: true, label: 'Step=', ed: { text: String(this.gt.step), pos: String(this.gt.step).length }, set: (v) => { if (!v) this.err = 'Step cannot be 0'; else this.gt.step = v; } }; } }],
          ];
        }
        case 'stat': {
          const st = this.pg('stat'), cl = (c) => { for (const key of Object.keys(st.cells)) if (key.startsWith(c + ',')) delete st.cells[key]; delete st.formulas[c]; this.lsSync(st); };
          const sortL = (d) => () => { const L = this.statCol(st.c).sort((a, b) => d * (a - b)); cl(st.c); L.forEach((v, r) => { st.cells[st.c + ',' + r] = v; }); this.lsSync(st); };
          const R = (k2) => () => this.regress(k2);
          return [
            ['Edit', { 'Clear list': () => cl(st.c), 'Clear All lists': () => { for (let c = 0; c < 6; c++) cl(c); }, 'Sort ascending': sortL(1), 'Sort descending': sortL(-1) }],
            ['Calc', { 'One-Variable': () => this.oneVar(), 'Two-Variable': () => this.twoVar(), Regression: { 'Linear Reg': R('Linear'), 'Quadratic Reg': R('Quadratic'), 'Cubic Reg': R('Cubic'), 'Exponential Reg': R('Exponential'), 'Logarithmic Reg': R('Logarithmic'), 'Power Reg': R('Power') } }],
            ['SetGraph', { 'Scatter (x=this list, y=next)': () => this.statGraph('scatter'), Histogram: () => this.statGraph('hist'), MedBox: () => this.statGraph('box'), 'Dot plot': () => this.statGraph('dot'), 'Linear reg line on/off': () => { const dp = this.scratch.pages[4]; dp.reg = !dp.reg; this.statGraph('scatter'); }, 'Hide graph': () => { this.sa.view = null; this.sa.pane = 'ls'; } }],
          ];
        }
        case 'sheet': { const sh = this.pg('sheet'); return [['Edit', { 'Clear All': () => { sh.cells = {}; sh.formulas = {}; sh.names = []; } }], ['Calc', { 'Spreadsheet menu…': () => this.menuLs(sh) }]]; }
        case 'geo': return [['Draw', { 'Tools menu…': () => this.view(WT, this.wb(), () => this.geoKey(this.pg('geo'), 'menu')) }], ['Edit', { 'Clear figure': () => { const g = this.pg('geo'); g.cab = null; } }]];
        case 'nsolve': return [['Edit', { 'Clear equation': () => { const s = this.nsv; s.eq = { text: '', pos: 0 }; s.order = []; s.vars = {}; s.sel = 0; s.res = null; } }]];
        default: return [];
      }
    }
    toolBar() {
      const p = this.pg('main');
      switch (this.app) {
        case 'main': return [[this.approxMode ? 'Dec' : 'Std', () => { this.approxMode = !this.approxMode; }, this.approxMode], ['Simp', this.iw('simplify', '')], ['solve', this.iw('solve', 'x')], ['d/dx', this.iw('diff', 'x')], ['∫dx', this.iw('∫', 'x')], ['EXE', () => this.calcRun(p, false)], ['≈', () => this.calcRun(p, true)]];
        case 'graph': return [['Graph', () => this.gtShow('graph'), this.gt.view === 'graph'], ['Table', () => this.gtShow('table'), this.gt.view === 'table'], ['Trace', () => { const L = this.live(); if (!L.length) return; this.gtShow('graph'); const gp = this.pg('graph'); gp.trace = gp.trace ? null : { fi: L[0], x: (gp.win.Xmin + gp.win.Xmax) / 2 }; }, !!this.pg('graph').trace], ['Zoom+', () => { this.gtShow('graph'); this.gView(() => this.zoomN(this.pg('graph'), 0.5)); }], ['Zoom−', () => { this.gtShow('graph'); this.gView(() => this.zoomN(this.pg('graph'), 2)); }], ['Swap', () => this.swapPane()]];
        case 'stat': return [['Graph', () => this.statGraph(), this.sa.view === 'graph'], ['1-Var', () => this.oneVar()], ['2-Var', () => this.twoVar()], ['LinReg', () => this.regress('Linear')], ['Swap', () => this.swapPane()]];
        case 'nsolve': return [['Solve', () => this.nsSolve()], ['Next var', () => { const s = this.nsv; this.nsVars(); if (s.order.length) { const i = s.order.indexOf(s.solveFor); s.solveFor = s.order[(i + 1) % s.order.length]; } }]];
        case 'geo': return [['Tools', () => this.view(WT, this.wb(), () => this.geoKey(this.pg('geo'), 'menu'))]];
        case 'sheet': return [['Edit cell', () => this.lsKey(this.pg('sheet'), 'enter')], ['Stats', () => this.menuLs(this.pg('sheet'))]];
        case 'eact': return [['New line', () => this.notesKey(this.pg('eact'), 'enter')]];
        default: return [];
      }
    }
    /* ---------- touch ---------- */
    zone(x0, y0, w, h, fn) { this._z.push({ x0, y0, x1: x0 + w, y1: y0 + h, fn }); }
    pointer(kind, x, y) {
      if (!this.power) return false;
      if (kind !== 'down') {
        if (this.geoDrag) { const r = this.view(WT, this.wb(), () => Nspire.prototype.pointer.call(this, kind, x, y)); if (kind === 'up') this.geoDrag = false; this.render(); return r; }
        return false;
      }
      try {
        for (let i = this._z.length - 1; i >= 0; i--) { const z = this._z[i]; if (x >= z.x0 && x < z.x1 && y >= z.y0 && y < z.y1) { z.fn(x, y); break; } }
      } catch (e) { if (e instanceof NErr) this.err = e.message; else if (e && e.name === 'EosError') this.err = 'Error'; else throw e; }
      this.render(); return true;
    }
    softKey(s) {
      if (s === '⇧') { this.caps = !this.caps; return; }
      if (s === '⇐') return this.key('del');
      if (s === '␣') return this.key('T: ');
      const t = this.caps && /^[a-z]$/.test(s) ? s.toUpperCase() : s;
      if (this.caps && /^[a-z]$/.test(s)) this.caps = false;
      return this.key('T:' + t);
    }
    /* ---------- render ---------- */
    render() {
      if (!this.cp) return;
      this.clear(); this._z = [];
      if (!this.power) return;
      const wb = this.wb();
      this.view(WT, wb, () => this.drawApp());
      this.drawMenuBar(); this.drawToolBar();
      if (this.kbShown()) this.drawKb(wb);
      this.drawStatus();
      if (this.rbox) this.drawRbox(wb);
      if (this.pop) this.view(MB, this.HH - ST, () => this.drawPopup());
      if (this.err) { this.zone(0, 0, this.W, this.HH, () => { this.err = null; }); this.view(0, this.HH, () => this.nbox(['Error', this.err.slice(0, 38), this.err.slice(38, 76), 'OK (EXE or tap)'])); }
    }
    btn(x, y, w, h, label, on, fn) {
      this.rect(x, y, w, h, COL.line); this.rect(x + 1, y + 1, w - 2, h - 2, on ? COL.acc : COL.btn);
      const s = label.slice(0, Math.floor((w - 4) / 6)); this.sText(x + (w - s.length * 6) / 2, y + (h - 7) / 2, s, on ? [255, 255, 255] : COL.ink);
      if (fn) this.zone(x, y, w, h, fn);
    }
    drawMenuBar() {
      this.rect(0, 0, this.W, MB, COL.bar); this.rect(0, MB - 1, this.W, 1, COL.line);
      this.rect(4, 4, 16, 12, COL.acc); for (const q of [6, 9, 12]) this.rect(7, q, 10, 1, [255, 255, 255]);
      this.zone(0, 0, 24, MB, () => this.openApp('menu'));
      let x = 28;
      for (const [title, items] of this.menuBar()) { const w = title.length * 6 + 12, x0 = x; this.sText(x + 6, 7, title, COL.ink); this.zone(x, 0, w, MB, () => { this.popX = x0; this.popupTree(items); }); x += w; }
      const nm = (APPS.find((a) => a[0] === this.app) || [0, 'Menu'])[1]; this.sText(this.W - nm.length * 6 - 6, 7, nm, COL.dim);
    }
    drawToolBar() {
      const y = MB; this.rect(0, y, this.W, TB, [240, 243, 249]); this.rect(0, y + TB - 1, this.W, 1, COL.line);
      const T = this.toolBar().concat(this.app === 'menu' || this.app === 'setup' ? [] : [['Kbd', () => { this.kb = !this.kb; }, this.kb]]);
      if (!T.length) { this.sText(8, y + 9, this.app === 'menu' ? 'Tap an app, or use the arrows and EXE' : 'Tap a row, or ▲▼ and EXE', COL.dim); return; }
      const w = Math.floor((this.W - 4) / Math.max(T.length, 5));
      T.forEach(([l, fn, on], i) => this.btn(2 + i * w, y + 3, w - 2, TB - 6, l, on, fn));
    }
    drawStatus() {
      const y = this.HH - ST; this.rect(0, y, this.W, ST, COL.stat);
      const items = [['Alg', null], [this.approxMode ? 'Decimal' : 'Standard', () => { this.approxMode = !this.approxMode; }], [this.cplx ? 'Cplx' : 'Real', () => { this.cplx = !this.cplx; }], [this.env.angle === 'deg' ? 'Deg' : 'Rad', () => { this.env.angle = this.env.angle === 'deg' ? 'rad' : 'deg'; }]];
      let x = 6; for (const [s, fn] of items) { const w = s.length * 6 + 12; this.sText(x, y + 5, s, COL.statInk); if (fn) this.zone(x - 4, y, w, ST, fn); x += w; }
      this.rect(this.W - 26, y + 4, 18, 8, COL.statInk); this.rect(this.W - 25, y + 5, 16, 6, COL.stat); this.rect(this.W - 24, y + 6, 12, 4, [120, 220, 120]); this.rect(this.W - 8, y + 6, 2, 4, COL.statInk);
    }
    drawKb(wb) {
      const y0 = wb, tabs = Object.keys(KBD), tw = this.W / tabs.length;
      this.rect(0, y0, this.W, KB, COL.kb); this.rect(0, y0, this.W, 1, COL.line);
      tabs.forEach((t, i) => { const x = Math.round(i * tw), on = t === this.kbTab; this.rect(x + 1, y0 + 2, Math.round(tw) - 2, 16, on ? COL.key : COL.tab); this.sText(x + (tw - t.length * 6) / 2, y0 + 7, t, on ? COL.acc : COL.ink); this.zone(x, y0, Math.round(tw), 19, () => { this.kbTab = t; }); });
      const rows = KBD[this.kbTab], rh = Math.floor((KB - 22) / rows.length);
      rows.forEach((row, r) => {
        const kw = (this.W - 4) / row.length;
        row.forEach((s, c) => {
          const x = Math.round(2 + c * kw), y = y0 + 21 + r * rh, w = Math.round(kw) - 3, h = rh - 3;
          let lab = KLAB[s] || (s.length > 1 && s.endsWith('(') ? s.slice(0, -1) : s); if (this.caps && /^[a-z]$/.test(s)) lab = s.toUpperCase();
          this.rect(x, y, w, h, [168, 178, 198]); this.rect(x, y, w, h - 1, s === '⇧' && this.caps ? COL.acc : COL.key);
          const big = lab.length <= 2 && w >= 24, col = s === '⇧' && this.caps ? [255, 255, 255] : COL.ink;
          if (big) this.textAt(x + (w - lab.length * 12) / 2, y + (h - 14) / 2, lab, col); else { const L = lab.slice(0, Math.floor((w - 2) / 6)); this.sText(x + (w - L.length * 6) / 2, y + (h - 7) / 2, L, col); }
          this.zone(x, y, w, h, () => this.softKey(s));
        });
      });
    }
    drawPopup() {
      const p = this.pop, rh = 20, w = Math.min(this.W - 8, Math.max(...p.items.map((t) => t.trim().length)) * 6 + 34), n = Math.min(p.items.length, Math.floor((this.H - this.top - 4) / rh)), first = Math.max(0, Math.min(p.sel - n + 1, p.items.length - n)), x0 = Math.max(2, Math.min(this.popX || 4, this.W - w - 2)), y0 = this.top + 1;
      this.zone(0, 0, this.W, this.HH, () => { this.pop = null; });
      this.rect(x0 - 1, y0 - 1, w + 2, n * rh + 2, [80, 90, 110]); this.rect(x0, y0, w, n * rh, [252, 252, 255]);
      p.items.slice(first, first + n).forEach((t, j) => {
        const i = first + j, y = y0 + j * rh, sel = i === p.sel;
        if (sel) this.rect(x0, y, w, rh, COL.acc); else if (j) this.rect(x0 + 4, y, w - 8, 1, [226, 230, 238]);
        this.sText(x0 + 6, y + 7, ((i + 1) % 10 + ' ' + t.trim()).slice(0, Math.floor((w - 10) / 6)), sel ? [255, 255, 255] : COL.ink);
        this.zone(x0, y, w, rh, () => { p.sel = i; this.popKey('exe'); });
      });
      if (first > 0) this.sText(x0 + w - 10, y0 + 2, '▲', COL.dim); if (first + n < p.items.length) this.sText(x0 + w - 10, y0 + n * rh - 9, '▼', COL.dim);
    }
    drawRbox(wb) {
      const b = this.rbox, x = 8, w = this.W - 16, y = WT + 6, h = Math.min(wb - y - 6, 30 + b.lines.length * 20 + 30);
      this.zone(0, 0, this.W, this.HH, () => { this.rbox = null; });
      this.rect(x - 2, y - 2, w + 4, h + 4, [70, 80, 100]); this.rect(x, y, w, h, [252, 252, 255]); this.rect(x, y, w, 18, COL.acc);
      this.sText(x + 6, y + 6, b.title.slice(0, 48), [255, 255, 255]);
      b.lines.forEach(([k2, v], i) => { const yy = y + 24 + i * 20; if (yy > y + h - 40) return; const vs = typeof v === 'number' ? fmtN(+v.toPrecision(10), 10) : String(v); this.textAt(x + 8, yy, k2, COL.acc); this.textAt(x + 64, yy, '=' + vs.slice(0, 19), COL.ink); });
      this.btn(x + w - 70, y + h - 26, 62, 20, 'OK', true, () => { this.rbox = null; });
      if (b.copy && this.lastReg) this.btn(x + 8, y + h - 26, 140, 20, 'Copy to Graph y=', false, () => this.copyReg());
    }
    copyReg() {
      const gp = this.pg('graph'), L = this.rbox.lines, g = (k2) => (L.find((l) => l[0] === k2) || [0, 0])[1], N = (v) => '(' + fmtN(+v.toPrecision(10), 12) + ')';
      const src = { Linear: N(g('a')) + '*x+' + N(g('b')), Quadratic: N(g('a')) + '*x^2+' + N(g('b')) + '*x+' + N(g('c')), Cubic: N(g('a')) + '*x^3+' + N(g('b')) + '*x^2+' + N(g('c')) + '*x+' + N(g('d')), Exponential: N(g('a')) + '*e^(' + N(g('b')) + '*x)', Logarithmic: N(g('a')) + '+' + N(g('b')) + '*ln(x)', Power: N(g('a')) + '*x^' + N(g('b')) }[this.rbox.copy];
      let i = gp.fns.findIndex((f) => !f); if (i < 0) i = gp.fns.length; gp.fns[i] = { src, ast: parseN(src) };
      this.rbox = { title: 'Copied', lines: [['y' + (i + 1), 'regression equation'], ['', 'open Graph&Table to see it']] };
    }
    drawApp() {
      switch (this.app) {
        case 'menu': return this.drawMenuApp();
        case 'main': return this.drawCalc(this.pg('main'));
        case 'eact': return this.drawNotes(this.pg('eact'));
        case 'graph': return this.drawGT();
        case 'stat': return this.drawStat();
        case 'sheet': return this.drawLs(this.pg('sheet'));
        case 'geo': { this.drawGeo(this.pg('geo')); this.zone(0, this.top, this.W, this.H - this.top, (x, y) => { if (this.view(WT, this.wb(), () => Nspire.prototype.pointer.call(this, 'down', x, y))) this.geoDrag = true; }); return; }
        case 'nsolve': return this.drawNS();
        case 'setup': return this.drawSetup();
      }
    }
    drawMenuApp() {
      this.rect(0, this.top, this.W, this.H - this.top, [236, 240, 248]);
      APPS.forEach(([id, name, col], i) => {
        const cx = 10 + (i % 3) * 102, cy = this.top + 12 + Math.floor(i / 3) * 112, sel = i === this.msel;
        if (sel) this.rect(cx - 4, cy - 4, 100, 104, [255, 206, 70]);
        this.rect(cx + 8, cy, 76, 64, col); this.rect(cx + 8, cy + 60, 76, 4, col.map((v) => v * 0.7));
        const W = [255, 255, 255];
        if (id === 'main') this.textAt(cx + 22, cy + 22, '√x', W);
        if (id === 'eact') this.textAt(cx + 28, cy + 22, 'Aa', W);
        if (id === 'graph') { for (let t = -26; t <= 26; t++) this.rect(cx + 46 + t, cy + 48 - Math.round(t * t / 24), 2, 2, W); this.rect(cx + 14, cy + 48, 64, 1, W); }
        if (id === 'stat') [10, 22, 36, 30, 16].forEach((hh, j) => this.rect(cx + 18 + j * 12, cy + 52 - hh, 9, hh, W));
        if (id === 'sheet') { for (let r = 0; r < 4; r++) this.rect(cx + 16, cy + 12 + r * 12, 60, 1, W); for (let c = 0; c < 4; c++) this.rect(cx + 16 + c * 20, cy + 12, 1, 36, W); }
        if (id === 'geo') { this.line(cx + 22, cy + 50, cx + 46, cy + 12, W, 2); this.line(cx + 46, cy + 12, cx + 72, cy + 50, W, 2); this.line(cx + 22, cy + 50, cx + 72, cy + 50, W, 2); }
        if (id === 'nsolve') this.textAt(cx + 16, cy + 22, 'f=0', W);
        if (id === 'setup') { for (let a = 0; a < 40; a++) this.rect(cx + 46 + 16 * Math.cos(a / 40 * 6.283), cy + 32 + 16 * Math.sin(a / 40 * 6.283), 3, 3, W); this.rect(cx + 44, cy + 30, 6, 6, W); }
        this.sText(cx + 46 - name.length * 3, cy + 72, name, COL.ink); this.sText(cx + 46 - 3, cy + 84, String(i + 1), COL.dim);
        this.zone(cx - 4, cy - 4, 100, 100, () => { this.msel = i; this.openApp(id); });
      });
    }
    drawCalc(p) {
      super.drawCalc(p);
      this.zone(0, this.H - 22, this.W, 22, () => { p.sel = -1; });
    }
    drawGT() {
      const g = this.gt, p = this.pg('graph'), L = this.gtLay();
      if (L.ed) {
        const rh = 22, n = Math.max(1, Math.floor((L.mid - L.top - 2) / rh)), first = Math.max(0, Math.min(g.sel - n + 1, 20 - n));
        this.rect(0, L.top, this.W, L.mid - L.top, [255, 255, 255]);
        for (let j = 0; j < n && first + j < 20; j++) {
          const i = first + j, y = L.top + 2 + j * rh, f = p.fns[i], sel = i === g.sel;
          if (sel) this.rect(0, y, this.W, rh, g.pane === 'ed' ? COL.sel : [232, 236, 244]);
          this.rect(6, y + 5, 12, 12, COL.ink); this.rect(7, y + 6, 10, 10, [255, 255, 255]); if (f && !f.off) this.textAt(6, y + 2, '✓', COL.acc);
          this.sText(24, y + 8, 'y' + (i + 1) + ':', [200, 40, 50]);
          if (sel && g.ed) this.view(L.top, L.mid, () => this.drawEd(g.ed, 50, y + 3, this.W - 54));
          else if (f) { const s = f.src; if (s.length * 12 <= this.W - 54) this.textAt(50, y + 3, s, f.off ? COL.dim : COL.ink); else this.sText(50, y + 8, s.slice(0, Math.floor((this.W - 54) / 6)), f.off ? COL.dim : COL.ink); }
          this.rect(4, y + rh - 1, this.W - 8, 1, [226, 230, 238]);
          this.zone(0, y, 22, rh, () => { g.sel = i; g.pane = 'ed'; this.gtToggle(i); });
          this.zone(22, y, this.W - 22, rh, () => { if (g.sel === i && g.pane === 'ed' && !g.ed) this.gtKey('enter'); g.sel = i; g.pane = 'ed'; });
        }
      }
      if (L.gr) {
        const y0 = L.mid + 2;
        if (g.view === 'graph') this.view(y0, L.bot, () => this.drawGraphN(p)); else this.drawTable(y0, L.bot);
        const on = g.pane === 'gr', c = on ? COL.acc : COL.line, t = on ? 2 : 1;
        this.rect(0, y0 - 2, this.W, 2, c); if (on) { this.rect(0, y0, t, L.bot - y0, c); this.rect(this.W - t, y0, t, L.bot - y0, c); this.rect(0, L.bot - t, this.W, t, c); }
        this.zone(0, y0, this.W, L.bot - y0, (x) => { g.pane = 'gr'; if (p.trace && g.view === 'graph') this.gView(() => { const s = this.win; this.win = p.win; p.trace.x = this.fromPxX(x); this.win = s; }); });
      }
      if (g.prompt) { const y = (L.gr ? L.bot : L.mid) - 24; this.rect(0, y, this.W, 24, [245, 247, 250]); this.rect(0, y, this.W, 1, COL.line); this.view(L.top, L.bot, () => this.drawEd(g.prompt.ed, 4, y + 4, this.W - 8, g.prompt.label)); }
    }
    drawTable(y0, y1) {
      const g = this.gt, p = this.pg('graph'), L = this.live(), cols = [{ n: 'x', f: (x) => x }].concat(L.slice(g.tcol, g.tcol + 2).map((i) => ({ n: (this.fnPrefix || 'y') + (i + 1), f: this.fnEval(p, i) })));
      const cw = Math.floor(this.W / 3), rh = 20, rows = Math.floor((y1 - y0 - 22) / rh);
      this.rect(0, y0, this.W, 20, COL.bar);
      cols.forEach((c, j) => { this.textAt(j * cw + cw / 2 - c.n.length * 6, y0 + 3, c.n, j ? [200, 40, 50] : COL.ink); if (j) this.rect(j * cw, y0, 1, y1 - y0, COL.line); });
      for (let r = 0; r < rows; r++) {
        const x = g.start + (g.top + r) * g.step, y = y0 + 22 + r * rh; if (r % 2) this.rect(0, y - 2, this.W, rh, [246, 248, 252]);
        cols.forEach((c, j) => { const v = c.f(x), s = isFinite(v) ? fmtN(+v.toPrecision(8), 8) : 'Undef'; if (s.length * 12 <= cw - 6) this.textAt(j * cw + cw - s.length * 12 - 4, y, s, COL.ink); else this.sText(j * cw + cw - Math.min(s.length, 16) * 6 - 4, y + 4, s.slice(0, 16), COL.ink); });
      }
    }
    drawStat() {
      const s = this.sa, L = this.stLay(), st = this.pg('stat');
      if (L.ls) { this.view(L.top, L.mid, () => this.drawLs(st)); this.zone(0, L.top, this.W, L.mid - L.top, () => { s.pane = 'ls'; }); }
      if (L.gr) {
        const y0 = L.mid + 2; this.rect(0, y0, this.W, L.bot - y0, [255, 255, 255]);
        this.view(y0, L.bot, () => this.drawData(this.scratch.pages[4]));
        const on = s.pane === 'gr', c = on ? COL.acc : COL.line; this.rect(0, y0 - 2, this.W, 2, c);
        this.zone(0, y0, this.W, L.bot - y0, () => { s.pane = 'gr'; });
      }
    }
    drawNS() {
      const s = this.nsv, x = 8; let y = this.top + 8;
      this.sText(x, y, 'Equation:', COL.dim); y += 12;
      const on0 = s.sel === 0; this.rect(x - 2, y - 3, this.W - 12, 22, on0 ? COL.acc : COL.line); this.rect(x - 1, y - 2, this.W - 14, 20, [255, 255, 255]);
      if (on0) this.drawEd(s.eq, x + 2, y + 1, this.W - 20); else this.textAt(x + 2, y + 1, s.eq.text.slice(0, 24) || ' ', COL.ink);
      this.zone(0, y - 4, this.W, 24, () => { s.sel = 0; s.ed = null; });
      y += 30; this.sText(x, y, s.order.length ? 'Solve for (tap ○):' : 'EXE after typing the equation lists its variables', COL.dim); y += 14;
      s.order.forEach((v, i) => {
        const yy = y + i * 26, sel = s.sel === i + 1;
        if (sel) this.rect(0, yy - 3, this.W, 24, COL.sel);
        for (let a = 0; a < 32; a++) this.px(x + 7 + 6 * Math.cos(a / 32 * 6.283), yy + 8 + 6 * Math.sin(a / 32 * 6.283), COL.ink);
        if (v === s.solveFor) this.rect(x + 4, yy + 5, 7, 7, COL.acc);
        this.zone(0, yy - 3, 24, 24, () => { s.solveFor = v; s.sel = i + 1; });
        this.zone(24, yy - 3, this.W - 24, 24, () => { s.sel = i + 1; });
        if (sel && s.ed) this.drawEd(s.ed, x + 22, yy, this.W - 40, v + '='); else this.textAt(x + 22, yy, (v + '=' + fmtN(s.vars[v], 10)).slice(0, 24), COL.ink);
      });
      if (s.res) { const yy = y + s.order.length * 26 + 10; this.textAt(x, yy, 'Lft−Rgt=' + fmtN(+s.res.lr.toPrecision(6), 6), [30, 120, 60]); }
    }
    drawSetup() {
      const R = this.setupRows();
      this.sText(10, this.top + 8, 'Setup — tap a row or press EXE to change it', COL.dim);
      R.forEach(([k2, v, fn], i) => {
        const y = this.top + 26 + i * 30; if (i === this.ssel) this.rect(0, y - 5, this.W, 28, COL.sel);
        this.textAt(10, y, k2.slice(0, v ? 14 : 25), COL.ink); if (v) { this.rect(this.W - 116, y - 3, 108, 22, COL.acc); this.textAt(this.W - 62 - v.length * 6, y, v, [255, 255, 255]); }
        this.zone(0, y - 5, this.W, 28, () => { this.ssel = i; fn(); });
      });
    }
    tick() {
      if (this.cpQ.length) {
        if (CAS.ready || CAS.error) {
          for (const q of this.cpQ.splice(0)) {
            const keep = q.p.ed, i = q.p.hist.findIndex((h) => h.pending && h.in === q.raw); if (i >= 0) q.p.hist.splice(i, 1);
            q.p.ed = { text: q.raw, pos: q.raw.length }; q.p.loading = false;
            const n0 = q.p.hist.length;
            try { if (CAS.error) throw new NErr('CAS could not load (' + CAS.error + ')'); this.calcRun(q.p, q.approx); } catch (e) { this.err = e.message; }
            if (i >= 0 && q.p.hist.length > n0) q.p.hist.splice(i, 0, q.p.hist.pop());
            q.p.ed = keep;
          }
          this.running = false; this.render(); return false;
        }
        this.render(); return true;
      }
      if (this.app === 'geo' && !this.casQueue) return this.view(WT, this.wb(), () => super.tick()); return super.tick(); }
  }
  /* ClassPad command names → the CAS layer */
  const evalBase = CAS.evaluate;
  CAS.evaluate = function (input, opt) {
    const s = input.replace(/\bdiff\(/g, 'd(').replace(/\blim\(/g, 'limit(').replace(/\brFactor\(/g, 'factor(').replace(/\bcombine\(/g, 'comDenom(').replace(/\bre\(/g, 'real(').replace(/\bim\(/g, 'imag(').replace(/\bconjg\(/g, 'conj(').replace(/\btrn\(/g, 'transpose(').replace(/\bcSolve\(/g, 'csolve(').replace(/\bnSolve\(/g, 'nsolve(').replace(/\b(a)(sinh|cosh|tanh)\(/g, 'arc$2(');
    return evalBase.call(this, s, opt);
  };
  ClassPad.APPS = APPS; ClassPad.KBD = KBD;
  if (isNode) module.exports = { ClassPad }; else root.ClassPad = ClassPad;
})(typeof self !== 'undefined' ? self : this);
