/* Casio graphing apps, round 2: PROGRAM (a Casio-BASIC interpreter written for this
   museum), RECURSION, CONIC GRAPHS, DYNA GRAPH, FINANCIAL, DISTRIBUTION and PYTHON. */
(function (root) {
  const isNode = typeof module !== 'undefined' && module.exports;
  const CasioG = isNode ? require('./engine-casiog.js').CasioG : root.CasioG;
  const Ti84 = isNode ? require('./engine-cabri.js').Ti84 : root.Ti84;
  const Fin = isNode ? require('./fin.js') : root.Fin;
  const Eos = isNode ? require('./engine-eos.js').Eos : root.Eos;
  const Pro = isNode ? require('./engine-pro.js').Pro : root.Pro;
  const P = CasioG.prototype;
  const num = (v) => (v && v.toNumber ? v.toNumber() : v && typeof v === 'object' && 're' in v ? (Math.abs(v.im) < 1e-12 ? v.re : NaN) : v);
  const store = {
    get(k) { try { const v = root.localStorage && root.localStorage.getItem(k); return v ? JSON.parse(v) : null; } catch (e) { return null; } },
    set(k, v) { try { if (root.localStorage) root.localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* storage unavailable */ } },
  };
  const F6 = ['f1', 'f2', 'f3', 'f4', 'f5', 'f6'];
  const fmtG = (v, d = 10) => { if (typeof v !== 'number' || !isFinite(v)) return 'ERROR'; if (Math.abs(v) < 1e-13) return '0'; const s = +v.toPrecision(d); const t = String(s); return (t.includes('e') ? s.toExponential(Math.max(0, d - 4)).replace(/\.?0+e/, 'e').replace('e+', 'E+').replace('e-', 'E-') : t).replace('-', '−'); };
  const err = (m) => { throw new Eos.EosError(m); };

  /* ================= Casio-BASIC expressions ================= */
  const NAMES = ['RanInt#', 'Ran#', 'sin⁻¹', 'cos⁻¹', 'tan⁻¹', 'sinh', 'cosh', 'tanh', 'sin', 'cos', 'tan', 'log', 'ln', 'Abs', 'Intg', 'Int', 'Frac', 'Rnd', 'Ans', 'And', 'Or', 'Xor', 'Not', 'Getkey', 'List', 'Mod', 'Max', 'Min', 'π', '√', '∛', 'e^', 'ℯ'];
  function lex(src) {
    const T = []; let i = 0;
    while (i < src.length) {
      const c = src[i], rest = src.slice(i);
      if (c === ' ') { i++; continue; }
      let m;
      if ((m = /^(\d+\.?\d*|\.\d+)(?:[Eᴇ]([-−]?\d+))?/.exec(rest))) { T.push({ t: 'n', v: Number(m[1] + (m[2] ? 'e' + m[2].replace('−', '-') : '')) }); i += m[0].length; continue; }
      if (c === '"') { const j = src.indexOf('"', i + 1); const s = j < 0 ? src.slice(i + 1) : src.slice(i + 1, j); T.push({ t: 's', v: s }); i = j < 0 ? src.length : j + 1; continue; }
      const nm = NAMES.find((n) => rest.startsWith(n)); if (nm) { T.push({ t: 'w', v: nm }); i += nm.length; continue; }
      for (const op of ['<>', '>=', '<=', '≠', '≥', '≤', '⁻¹', '²', '³']) if (rest.startsWith(op)) { m = op; break; }
      if (m) { T.push({ t: 'o', v: m === '<>' ? '≠' : m === '>=' ? '≥' : m === '<=' ? '≤' : m }); i += m.length; continue; }
      if (/[A-Zrθn]/.test(c)) { T.push({ t: 'v', v: c }); i++; continue; }
      if ('+-−×*÷/^!(),[]=<>{}'.includes(c)) { T.push({ t: 'o', v: c === '−' ? '-' : c === '*' ? '×' : c === '/' ? '÷' : c }); i++; continue; }
      err('SYNTAX');
    }
    return T;
  }
  P.cexpr = function (src, extra) {      // evaluate a Casio-BASIC expression
    const T = typeof src === 'string' ? lex(src) : src; let i = 0;
    const c = this.c, deg = this.mode.angle === 'DEGREE' ? Math.PI / 180 : 1;
    const peek = () => T[i], is = (t, v) => T[i] && T[i].t === t && (v === undefined || T[i].v === v);
    const eat = (v) => { if (!is('o', v)) err('SYNTAX'); i++; };
    const getVar = (v) => { if (extra && v in extra) return extra[v]; if (v === 'n' && extra) return extra.n; const x = num(c.vars[v]); return typeof x === 'number' ? x : 0; };
    const startsAtom = () => { const t = peek(); return t && (t.t === 'n' || t.t === 'v' || (t.t === 'w' && !['And', 'Or', 'Xor'].includes(t.v)) || (t.t === 'o' && t.v === '(')); };
    const or = () => { let v = and(); while (is('w', 'Or') || is('w', 'Xor')) { const op = T[i++].v, w = and(); v = op === 'Or' ? +(!!v || !!w) : +(!!v !== !!w); } return v; };
    const and = () => { let v = not(); while (is('w', 'And')) { i++; const w = not(); v = +(!!v && !!w); } return v; };
    const not = () => { if (is('w', 'Not')) { i++; return +!not(); } return rel(); };
    const rel = () => { let v = add(); while (T[i] && T[i].t === 'o' && ['=', '≠', '>', '<', '≥', '≤'].includes(T[i].v)) { const op = T[i++].v, w = add(), eq = Math.abs(v - w) <= 1e-12 * Math.max(1, Math.abs(v)); v = +(op === '=' ? eq : op === '≠' ? !eq : op === '>' ? v > w && !eq : op === '<' ? v < w && !eq : op === '≥' ? v > w || eq : v < w || eq); } return v; };
    const add = () => { let v = mul(); while (is('o', '+') || is('o', '-')) { const op = T[i++].v, w = mul(); v = op === '+' ? v + w : v - w; } return v; };
    const mul = () => {
      let v = unary();
      for (;;) {
        if (is('o', '×') || is('o', '÷')) { const op = T[i++].v, w = unary(); if (op === '÷' && w === 0) err('MATH'); v = op === '×' ? v * w : v / w; continue; }
        if (startsAtom()) { v *= pow(); continue; }    // implicit multiplication: 2A, 3(4), 2sin X
        return v;
      }
    };
    const unary = () => { if (is('o', '-')) { i++; return -unary(); } if (is('o', '+')) { i++; return unary(); } return pow(); };
    const pow = () => { const b = post(); if (is('o', '^')) { i++; const e = unary(); const r = b ** e; if (!isFinite(r)) err('MATH'); return r; } return b; };
    const post = () => { let v = atom(); for (;;) { if (is('o', '²')) { i++; v *= v; } else if (is('o', '³')) { i++; v = v ** 3; } else if (is('o', '⁻¹')) { i++; if (!v) err('MATH'); v = 1 / v; } else if (is('o', '!')) { i++; if (v < 0 || !Number.isInteger(v) || v > 170) err('MATH'); let f = 1; for (let k = 2; k <= v; k++) f *= k; v = f; } else return v; } };
    const args = () => { eat('('); const a = []; if (!is('o', ')')) { a.push(or()); while (is('o', ',')) { i++; a.push(or()); } } if (is('o', ')')) i++; return a; };
    const atom = () => {
      const t = T[i++]; if (!t) err('SYNTAX');
      if (t.t === 'n') return t.v;
      if (t.t === 'v') return getVar(t.v);
      if (t.t === 'o' && t.v === '(') { const v = or(); if (is('o', ')')) i++; return v; }
      if (t.t === 'w') {
        const f1 = (fn) => { const v = is('o', '(') ? args()[0] : pow(); const r = fn(v); if (!isFinite(r)) err('MATH'); return r; };
        switch (t.v) {
          case 'π': return Math.PI;
          case 'ℯ': return Math.E;
          case 'Ans': return num(c.ans) || 0;
          case 'Ran#': return Math.random();
          case 'RanInt#': { const [a, b] = args(); return a + Math.floor(Math.random() * (b - a + 1)); }
          case 'Getkey': { const k = this.pg ? this.pg.lastKey || 0 : 0; if (this.pg) this.pg.lastKey = 0; return k; }
          case 'List': { const n = atom(); const L = c.L[n] || []; if (is('o', '[')) { i++; const k = or(); eat(']'); const v = L[k - 1]; if (v === undefined) err('DIM'); return v; } return L.length; }
          case 'Mod': { const [a, b] = args(); return a - b * Math.floor(a / b); }
          case 'Max': case 'Min': { const a = args(); return Math[t.v.toLowerCase()](...a); }
          case 'sin': return f1((x) => Math.sin(x * deg)); case 'cos': return f1((x) => Math.cos(x * deg)); case 'tan': return f1((x) => Math.tan(x * deg));
          case 'sin⁻¹': return f1((x) => Math.asin(x) / deg); case 'cos⁻¹': return f1((x) => Math.acos(x) / deg); case 'tan⁻¹': return f1((x) => Math.atan(x) / deg);
          case 'sinh': return f1(Math.sinh); case 'cosh': return f1(Math.cosh); case 'tanh': return f1(Math.tanh);
          case 'log': return f1(Math.log10); case 'ln': return f1(Math.log); case 'e^': return f1(Math.exp);
          case '√': return f1(Math.sqrt); case '∛': return f1(Math.cbrt);
          case 'Abs': return f1(Math.abs); case 'Int': return f1(Math.trunc); case 'Intg': return f1(Math.floor); case 'Frac': return f1((x) => x - Math.trunc(x));
          case 'Rnd': return f1((x) => +x.toPrecision(10));
        }
      }
      err('SYNTAX');
    };
    const v = or(); if (i < T.length) err('SYNTAX'); return v;
  };

  /* ================= PROGRAM ================= */
  const SAMPLES = {
    HELLO: ['"HELLO, CASIO"', 'For 1→I To 5', 'I²◢', 'Next', '"DONE"'],
    GUESS: ['RanInt#(1,20)→N', '0→T', 'Do', '"GUESS 1-20"?→G', 'T+1→T', 'G<N⇒"HIGHER"', 'G>N⇒"LOWER"', 'LpWhile G≠N', '"GOT IT IN"', 'T◢'],
    PRIMES: ['"PRIMES TO"?→M', 'For 2→N To M', '1→P', 'For 2→D To √N', 'Frac(N÷D)=0⇒0→P', 'Next', 'If P', 'Then N◢', 'IfEnd', 'Next'],
    SPIRAL: ['ViewWindow -10,10,1,-6,6,1', 'Cls', '0→A', 'For 1→I To 200', '0.04I→R', 'Plot R cos(I÷6),R sin(I÷6)', 'Next', 'Text 1,1,"SPIRAL"'],
    CLOCK: ['ClrText', '0→C', 'While C<30', 'Locate 1,1,"PRESS A KEY"', 'Getkey→K', 'K≠0⇒Locate 1,3,K', 'C+1→C', 'WhileEnd', '"BYE"'],
  };
  P.cprogs = function () { if (!this._cprogs) this._cprogs = store.get('museum.casio.progs') || JSON.parse(JSON.stringify(SAMPLES)); return this._cprogs; };
  P.cprogSave = function () { store.set('museum.casio.progs', this._cprogs); };
  const PMENUS = {
    COM: ['If ', 'Then ', 'Else ', 'IfEnd', 'For ', ' To ', ' Step ', 'Next', 'While ', 'WhileEnd', 'Do', 'LpWhile '],
    CTL: ['Prog "', 'Return', 'Break', 'Stop'], JUMP: ['Lbl ', 'Goto ', '⇒', 'Isz ', 'Dsz '],
    'I/O': ['Locate ', 'Getkey', '?', '◢', 'ClrText', 'ClrGraph'], REL: ['=', '≠', '>', '<', '≥', '≤', ' And ', ' Or ', 'Not '],
    GRPH: ['ViewWindow ', 'Plot ', 'F-Line ', 'Circle ', 'Text ', 'Cls', 'Graph Y='],
  };
  const KEYTXT = { '+': '+', '-': '-', '*': '×', '/': '÷', '^': '^', '(': '(', ')': ')', ',': ',', '.': '.', neg: '−', sq: '²', inv: '⁻¹', sqrt: '√', cbrt: '∛', sin: 'sin ', cos: 'cos ', tan: 'tan ', asin: 'sin⁻¹ ', acos: 'cos⁻¹ ', atan: 'tan⁻¹ ', log: 'log ', ln: 'ln ', tenx: '10^', ex: 'e^', pi: 'π', ans: 'Ans', ee: 'E', sto: '→', eq: '=', xt: 'X', space: ' ', list: 'List ', '{': '{', '}': '}', '[': '[', ']': ']', quote: '"', frac: '÷', xrt: '^(1÷' };
  P.ctextKey = function (k) {
    if (k.startsWith('T:')) return k.slice(2);
    if (k.startsWith('L:')) return k.slice(2);
    if (/^[0-9]$/.test(k)) return k;
    return KEYTXT[k] !== undefined ? KEYTXT[k] : null;
  };
  // a small multi-line text editor
  P.tedKey = function (ed, k, multi) {
    const L = ed.lines, line = L[ed.line];
    if (k === 'left') { if (ed.pos > 0) ed.pos--; else if (multi && ed.line > 0) { ed.line--; ed.pos = L[ed.line].length; } return true; }
    if (k === 'right') { if (ed.pos < line.length) ed.pos++; else if (multi && ed.line < L.length - 1) { ed.line++; ed.pos = 0; } return true; }
    if (multi && k === 'up') { ed.line = Math.max(0, ed.line - 1); ed.pos = Math.min(ed.pos, L[ed.line].length); return true; }
    if (multi && k === 'down') { ed.line = Math.min(L.length - 1, ed.line + 1); ed.pos = Math.min(ed.pos, L[ed.line].length); return true; }
    if (k === 'del' || k === 'bksp') { if (ed.pos > 0) { const ch = [...line.slice(0, ed.pos)]; const last = ch.pop(); L[ed.line] = ch.join('') + line.slice(ed.pos); ed.pos -= last.length; } else if (multi && ed.line > 0) { ed.pos = L[ed.line - 1].length; L[ed.line - 1] += line; L.splice(ed.line, 1); ed.line--; } return true; }
    if (multi && (k === 'exe' || k === 'enter')) { L.splice(ed.line + 1, 0, line.slice(ed.pos)); L[ed.line] = line.slice(0, ed.pos); ed.line++; ed.pos = 0; return true; }
    let t = this.ctextKey(k); if (t === null) return false;
    let head = line.slice(0, ed.pos); const tail = line.slice(ed.pos);
    const pair = { '->': '→', '=>': '⇒', '!=': '≠', '>=': '≥', '<=': '≤' }, two = head.slice(-1) + t;
    if (t.length === 1 && pair[two]) { head = head.slice(0, -1); t = pair[two]; }
    L[ed.line] = head + t + tail; ed.pos = head.length + t.length; return true;
  };
  P.drawTed = function (ed, row0, nrows, cursor = true) {
    const C = this.cols, top = Math.max(0, Math.min(ed.top || 0, ed.line)); ed.top = ed.line >= top + nrows ? ed.line - nrows + 1 : top;
    for (let j = 0; j < nrows && ed.top + j < ed.lines.length; j++) {
      const i = ed.top + j, s = ed.lines[i], cur = i === ed.line;
      const left = cur ? Math.max(0, ed.pos - C + 2) : 0;
      this.text(0, row0 + j, s.slice(left, left + C));
      if (cursor && cur) this.text(ed.pos - left, row0 + j, s[ed.pos] || ' ', { inv: true });
    }
  };
  P.popup = function (items, onPick) { this.pop = { items, sel: 0, onPick }; };
  P.popKey = function (k) {
    const p = this.pop, n = p.items.length;
    if (k === 'exit' || k === 'ac') { this.pop = null; return; }
    if (k === 'down') p.sel = (p.sel + 1) % n; else if (k === 'up') p.sel = (p.sel + n - 1) % n;
    else if (k === 'exe' || /^[1-9]$/.test(k)) { const i = k === 'exe' ? p.sel : +k - 1; if (i >= 0 && i < n) { this.pop = null; p.onPick(p.items[i], i); } }
  };
  P.drawPopup = function () {
    const p = this.pop, C = this.color, w = Math.min(this.W - 8, (Math.max(...p.items.map((x) => x.trim().length)) + 3) * 6 + 8), rh = C ? 12 : 8, n = Math.min(p.items.length, Math.floor((this.H - this.top - (C ? 22 : 10)) / rh)), top = Math.max(0, p.sel - n + 1), x0 = this.W - w - 4, y0 = this.top + 2;
    const bg = C ? [250, 250, 250] : [190, 198, 178], ink = C ? [0, 0, 0] : this.ink();
    this.rect(x0 - 1, y0 - 1, w + 2, n * rh + 2, ink); this.rect(x0, y0, w, n * rh, bg);
    p.items.slice(top, top + n).forEach((t, j) => { const i = top + j, y = y0 + j * rh; if (i === p.sel) this.rect(x0, y, w, rh, C ? [36, 56, 104] : ink); this.textPx(x0 + 3, y + (C ? 3 : 1), ((i + 1) % 10 + ':' + t.trim()).slice(0, Math.floor((w - 4) / 6)), i === p.sel ? (C ? [255, 255, 255] : bg) : ink); });
  };
  /* compile a program into statements with resolved jumps */
  function splitStmts(lines) {
    const out = [];
    lines.forEach((line, ln) => {
      let cur = '', q = false;
      const push = (disp) => { const s = cur.trim(); if (s || disp) out.push({ src: s, disp, ln }); cur = ''; };
      for (const ch of line) {
        if (ch === '"') q = !q;
        if (!q && (ch === ':' || ch === '◢')) { push(ch === '◢'); continue; }
        cur += ch;
      }
      push(false);
    });
    return out;
  }
  P.compileProg = function (name) {
    const lines = this.cprogs()[name]; if (!lines) err('GO');
    const S = splitStmts(lines), stack = [], labels = {};
    S.forEach((s, i) => {
      const src = s.src;
      let m;
      if ((m = /^If (.+)$/.exec(src))) { s.k = 'if'; s.cond = m[1]; stack.push(['if', i]); }
      else if (/^Then\b/.test(src)) { s.k = 'then'; const rest = src.slice(4).trim(); if (rest) { s.rest = rest; } }
      else if (src === 'Else' || src.startsWith('Else ')) { s.k = 'else'; const top = stack[stack.length - 1]; if (!top || top[0] !== 'if') err('SYNTAX'); S[top[1]].elseAt = i; s.rest = src.slice(4).trim() || null; }
      else if (src === 'IfEnd') { s.k = 'ifend'; const top = stack.pop(); if (!top || top[0] !== 'if') err('SYNTAX'); S[top[1]].endAt = i; if (S[top[1]].elseAt !== undefined) S[S[top[1]].elseAt].endAt = i; }
      else if ((m = /^For (.+)→([A-Zrθ]) To (.+?)(?: Step (.+))?$/.exec(src))) { s.k = 'for'; s.from = m[1]; s.v = m[2]; s.to = m[3]; s.step = m[4] || '1'; stack.push(['for', i]); }
      else if (src === 'Next') { s.k = 'next'; const top = stack.pop(); if (!top || top[0] !== 'for') err('SYNTAX'); s.forAt = top[1]; S[top[1]].nextAt = i; }
      else if ((m = /^While (.+)$/.exec(src))) { s.k = 'while'; s.cond = m[1]; stack.push(['while', i]); }
      else if (src === 'WhileEnd') { s.k = 'wend'; const top = stack.pop(); if (!top || top[0] !== 'while') err('SYNTAX'); s.whileAt = top[1]; S[top[1]].endAt = i; }
      else if (src === 'Do') { s.k = 'do'; stack.push(['do', i]); }
      else if ((m = /^LpWhile (.+)$/.exec(src))) { s.k = 'lpwhile'; s.cond = m[1]; const top = stack.pop(); if (!top || top[0] !== 'do') err('SYNTAX'); s.doAt = top[1]; }
      else if ((m = /^Lbl ([0-9A-Zrθ])$/.exec(src))) { s.k = 'lbl'; labels[m[1]] = i; }
      else if ((m = /^Goto ([0-9A-Zrθ])$/.exec(src))) { s.k = 'goto'; s.lbl = m[1]; }
      else s.k = 'stmt';
    });
    if (stack.length) err('SYNTAX');
    for (const s of S) if (s.k === 'goto' && labels[s.lbl] === undefined) s.bad = true;
    return { S, labels, name };
  };
  P.progStart = function (name) {
    this.pg = { stack: [], prog: this.compileProg(name), pc: 0, out: [''], view: 'text', wait: null, lastKey: 0, done: false, loops: [], gfx: null, win: { Xmin: -6.3, Xmax: 6.3, Ymin: -3.1, Ymax: 3.1 } };
    if (this.color) this.pg.win = { Xmin: -7.7, Xmax: 7.7, Ymin: -3.8, Ymax: 3.8 };
    this.progView = 'run'; this.running = true;
  };
  P.pgPrint = function (s, right) {
    const g = this.pg, C = this.cols, R = this.R;
    let t = String(s); if (right) t = t.padStart(C);
    for (let i = 0; i < Math.max(1, Math.ceil(t.length / C)); i++) g.out.push(t.slice(i * C, (i + 1) * C));
    while (g.out.length > R) g.out.shift();
    g.view = 'text';
  };
  P.pgGfx = function () { const g = this.pg; if (!g.gfx) { g.gfx = new Uint8ClampedArray(this.W * this.H * 4); for (let i = 0; i < g.gfx.length; i += 4) { g.gfx[i] = g.gfx[i + 1] = g.gfx[i + 2] = this.color ? 255 : 0; g.gfx[i + 3] = this.color ? 255 : 0; } } g.view = 'graph'; return g.gfx; };
  P.pgDraw = function (fn) { const fb = this.fb, sw = this.win; this.fb = this.pgGfx(); this.win = this.pg.win; try { fn(); } finally { this.fb = fb; this.win = sw; } };
  P.pgStep = function (budget = 600) {
    const g = this.pg;
    while (budget-- > 0 && !g.wait && !g.done) {
      const S = g.prog.S;
      if (g.pc >= S.length) { if (g.stack.length) { const r = g.stack.pop(); g.prog = r.prog; g.pc = r.pc; continue; } g.done = true; break; }
      const s = S[g.pc++];
      this.pgExec(s);
    }
    return !g.wait && !g.done;
  };
  P.pgExec = function (s) {
    const g = this.pg, S = g.prog.S, c = this.c, ev = (e) => this.cexpr(e);
    const setVar = (v, x) => { c.vars[v] = x; if (v === 'X') c.vars.x = x; };
    switch (s.k) {
      case 'if': { if (ev(s.cond)) return; g.pc = s.elseAt !== undefined ? s.elseAt + 1 : s.endAt + 1; return; }
      case 'then': if (s.rest) this.pgSimple(s.rest, s.disp); return;
      case 'else': g.pc = s.endAt + 1; return;
      case 'ifend': case 'do': case 'lbl': return;
      case 'for': { const from = ev(s.from), to = ev(s.to), step = ev(s.step); setVar(s.v, from); g.loops[g.pc - 1] = { to, step }; if (step > 0 ? from > to : from < to) g.pc = s.nextAt + 1; return; }
      case 'next': { const f = S[s.forAt], L = g.loops[s.forAt], v = num(c.vars[f.v]) + L.step; setVar(f.v, v); if (L.step > 0 ? v <= L.to + 1e-12 : v >= L.to - 1e-12) g.pc = s.forAt + 1; return; }
      case 'while': if (!ev(s.cond)) g.pc = s.endAt + 1; return;
      case 'wend': g.pc = s.whileAt; return;
      case 'lpwhile': if (ev(s.cond)) g.pc = s.doAt + 1; return;
      case 'goto': if (s.bad) err('GO'); g.pc = g.prog.labels[s.lbl] + 1; return;
    }
    this.pgSimple(s.src, s.disp);
  };
  P.pgSimple = function (src, disp) {
    const g = this.pg, c = this.c;
    let m;
    const setVar = (v, x) => { c.vars[v] = x; if (v === 'X') c.vars.x = x; };
    const argList = (str) => { const out = []; let d = 0, q = false, cur = ''; for (const ch of str) { if (ch === '"') q = !q; if (!q && (ch === '(' || ch === '[')) d++; if (!q && (ch === ')' || ch === ']')) d--; if (!q && d === 0 && ch === ',') { out.push(cur); cur = ''; } else cur += ch; } out.push(cur); return out.map((x) => x.trim()); };
    if (!src) { if (disp) g.wait = 'disp'; return; }
    if ((m = /^(.+?)⇒(.+)$/.exec(src)) && !/^"/.test(src)) { if (this.cexpr(m[1])) this.pgSimple(m[2], disp); return; }
    if ((m = /^(?:"([^"]*)")?\?→([A-Zrθ])$/.exec(src))) { if (m[1] !== undefined) this.pgPrint(m[1]); this.pgPrint('?'); g.wait = 'input'; g.inVar = m[2]; g.inLine = new CasioLine(); return; }
    if ((m = /^"([^"]*)"?$/.exec(src))) { this.pgPrint(m[1]); if (disp) g.wait = 'disp'; return; }
    if ((m = /^Isz ([A-Zrθ])$/.exec(src)) || (m = /^Dsz ([A-Zrθ])$/.exec(src))) { const v = num(c.vars[m[1]]) + (src[0] === 'I' ? 1 : -1); setVar(m[1], v); if (v === 0) g.pc++; return; }
    if ((m = /^Goto ([0-9A-Zrθ])$/.exec(src))) { const at = g.prog.labels[m[1]]; if (at === undefined) err('GO'); g.pc = at + 1; return; }
    if (src === 'ClrText') { g.out = ['']; g.view = 'text'; return; }
    if (src === 'ClrGraph' || src === 'Cls') { if (g.gfx) g.gfx = null; this.pgGfx(); this.pgDraw(() => this.drawAxes()); return; }
    if (src === 'Stop') { g.done = true; return; }
    if (src === 'Return') { if (g.stack.length) { const r = g.stack.pop(); g.prog = r.prog; g.pc = r.pc; } else g.done = true; return; }
    if (src === 'Break') { const S = g.prog.S; for (let j = g.pc; j < S.length; j++) if (['next', 'wend', 'lpwhile'].includes(S[j].k)) { g.pc = j + 1; return; } return; }
    if ((m = /^Prog "([^"]+)"?$/.exec(src))) { g.stack.push({ prog: g.prog, pc: g.pc }); g.prog = this.compileProg(m[1]); g.pc = 0; return; }
    if ((m = /^Locate (.+)$/.exec(src))) { const a = argList(m[1]); const x = Math.round(this.cexpr(a[0])), y = Math.round(this.cexpr(a[1])); const txt = /^"/.test(a[2]) ? a[2].replace(/^"|"$/g, '') : fmtG(this.cexpr(a[2])); while (g.out.length < this.R) g.out.push(''); const row = Math.max(0, Math.min(this.R - 1, y - 1)); const line = g.out[row].padEnd(this.cols); g.out[row] = (line.slice(0, x - 1) + txt + line.slice(x - 1 + txt.length)).slice(0, this.cols); g.view = 'text'; if (disp) g.wait = 'disp'; return; }
    if ((m = /^ViewWindow (.+)$/.exec(src))) { const a = argList(m[1]).map((e) => this.cexpr(e)); Object.assign(g.win, { Xmin: a[0], Xmax: a[1], Xscl: a[2] || 1, Ymin: a[3], Ymax: a[4], Yscl: a[5] || 1 }); return; }
    const G = this.color ? [0, 60, 255] : this.ink();
    if ((m = /^Plot (.+)$/.exec(src))) { const a = argList(m[1]).map((e) => this.cexpr(e)); this.pgDraw(() => { const [px, py] = this.toPx(a[0], a[1]); this.rect(Math.round(px) - (this.color ? 1 : 0), Math.round(py) - (this.color ? 1 : 0), this.color ? 2 : 1, this.color ? 2 : 1, G); }); setVar('X', a[0]); c.vars.Y = a[1]; if (disp) g.wait = 'disp'; return; }
    if ((m = /^F-Line (.+)$/.exec(src))) { const a = argList(m[1]).map((e) => this.cexpr(e)); this.pgDraw(() => { const [x0, y0] = this.toPx(a[0], a[1]), [x1, y1] = this.toPx(a[2], a[3]); this.line(x0, y0, x1, y1, G); }); if (disp) g.wait = 'disp'; return; }
    if ((m = /^Circle (.+)$/.exec(src))) { const a = argList(m[1]).map((e) => this.cexpr(e)); this.pgDraw(() => { let prev = null; for (let k = 0; k <= 72; k++) { const t = k / 72 * 2 * Math.PI, p = this.toPx(a[0] + a[2] * Math.cos(t), a[1] + a[2] * Math.sin(t)); if (prev) this.line(prev[0], prev[1], p[0], p[1], G); prev = p; } }); if (disp) g.wait = 'disp'; return; }
    if ((m = /^Text (.+)$/.exec(src))) { const a = argList(m[1]); const y = this.cexpr(a[0]), x = this.cexpr(a[1]), txt = /^"/.test(a[2]) ? a[2].replace(/^"|"$/g, '') : fmtG(this.cexpr(a[2])); this.pgDraw(() => this.textPx(Math.round(x), Math.round(y) + this.top, txt, this.color ? [0, 0, 0] : this.ink())); if (disp) g.wait = 'disp'; return; }
    if ((m = /^Graph Y=(.+)$/.exec(src))) { const e = lex(m[1]); this.pgDraw(() => { this.drawAxes(); let prev = null; for (let px = 0; px < this.W; px++) { const x = this.fromPxX(px); let y; try { y = this.cexpr(e, { X: x }); } catch (er) { y = NaN; } if (!isFinite(y)) { prev = null; continue; } const [, py] = this.toPx(x, y); if (prev !== null && Math.abs(py - prev) < this.H) this.line(px - 1, prev, px, py, G); prev = py; } }); if (disp) g.wait = 'disp'; return; }
    if ((m = /^(.+)→([A-Zrθ])$/.exec(src))) { const v = this.cexpr(m[1]); setVar(m[2], v); c.ans = v; if (disp) { this.pgPrint(fmtG(v), true); g.wait = 'disp'; } return; }
    if ((m = /^(.+)→List ?([1-6])\[(.+)\]$/.exec(src))) { const v = this.cexpr(m[1]), L = c.L[m[2]] || (c.L[m[2]] = []), k = Math.round(this.cexpr(m[3])); while (L.length < k - 1) L.push(0); L[k - 1] = v; return; }
    const v = this.cexpr(src); c.ans = v;
    if (disp) { this.pgPrint(fmtG(v), true); g.wait = 'disp'; }
  };
  class CasioLine { constructor() { this.toks = []; this.cur = 0; } set(t) { this.toks = t.slice(); this.cur = t.length; } ins(t) { this.toks.splice(this.cur, 0, t); this.cur++; } }
  const CASIOKEY = { f1: 79, f2: 69, f3: 59, f4: 49, f5: 39, f6: 29, '2nd': 78, optn: 68, vars: 58, menu: 48, left: 38, up: 28, right: 27, down: 37, g: 77, sq: 67, '^': 57, exit: 47, xt: 76, log: 66, ln: 56, sin: 46, cos: 36, tan: 26, frac: 75, fd: 65, '(': 55, ')': 45, ',': 35, sto: 25, 7: 74, 8: 64, 9: 54, del: 44, 4: 73, 5: 63, 6: 53, '*': 43, '/': 33, 1: 72, 2: 62, 3: 52, '+': 42, '-': 32, 0: 71, '.': 61, ee: 51, neg: 41, exe: 31 };
  P.progKey = function (k) {
    const f = F6.indexOf(k);
    if (this.pop) return this.popKey(k);
    if (this.progView === 'run') {
      const g = this.pg;
      if (k === 'ac' && !g.done && g.wait !== 'input') { g.done = true; this.running = false; this.msg = ['Break', 'Press:[EXIT]']; return; }
      if (g.wait === 'input') {
        if (k === 'exe') { const v = this.evalNum(g.inLine); this.c.vars[g.inVar] = v; if (g.inVar === 'X') this.c.vars.x = v; g.out[g.out.length - 1] = '?' + fmtG(v); g.wait = null; this.running = true; return; }
        if (k === 'ac' && !g.inLine.toks.length) { g.done = true; this.msg = ['Break', 'Press:[EXIT]']; return; }
        this.editKey(g.inLine, k); return;
      }
      if (g.wait === 'disp') { if (k === 'exe') { g.wait = null; this.running = true; } return; }
      if (g.done) { if (k === 'exe') this.progStart(g.prog.name); else if (k === 'exit') this.progView = 'list'; return; }
      g.lastKey = CASIOKEY[k] || 0; return;
    }
    const P_ = this.cprogs(), names = Object.keys(P_).sort();
    if (this.progView === 'name') {
      if (k === 'exe' && this.pname) { if (!P_[this.pname]) { P_[this.pname] = ['']; this.cprogSave(); } this.pedit(this.pname); return; }
      if (k === 'exit') { this.progView = 'list'; return; }
      if (k === 'del' || k === 'bksp') { this.pname = this.pname.slice(0, -1); return; }
      const t = this.ctextKey(k); if (t && /^[A-Za-z0-9]$/.test(t) && this.pname.length < 8) this.pname += t.toUpperCase();
      return;
    }
    if (this.progView === 'edit') {
      const ed = this.ped;
      if (k === 'exit') { this.cprogSave(); this.progView = 'list'; return; }
      if (f === 5) { this.ppage = (this.ppage + 1) % 2; return; }
      if (f >= 0) {
        const pages = [['TOP', 'BTM', 'COM', 'CTL', 'JUMP'], ['I/O', 'REL', 'GRPH', '?', '◢']], lab = pages[this.ppage][f];
        if (lab === 'TOP') { ed.line = 0; ed.pos = 0; return; } if (lab === 'BTM') { ed.line = ed.lines.length - 1; ed.pos = ed.lines[ed.line].length; return; }
        if (lab === '?' || lab === '◢') { this.tedIns(ed, lab); return; }
        if (PMENUS[lab]) this.popup(PMENUS[lab], (t) => this.tedIns(ed, t));
        return;
      }
      if (k === 'prgm') { this.popup(PMENUS.COM.concat(PMENUS['I/O']), (t) => this.tedIns(ed, t)); return; }
      this.tedKey(ed, k, true); this.cprogSave(); return;
    }
    // list
    if (k === 'up') this.psel = Math.max(0, this.psel - 1); else if (k === 'down') this.psel = Math.min(names.length - 1, this.psel + 1);
    else if ((f === 0 || k === 'exe') && names[this.psel]) this.progStart(names[this.psel]);
    else if (f === 1 && names[this.psel]) this.pedit(names[this.psel]);
    else if (f === 2) { this.progView = 'name'; this.pname = ''; }
    else if (f === 3 && names[this.psel]) { delete P_[names[this.psel]]; this.cprogSave(); this.psel = Math.max(0, this.psel - 1); }
    else if (f === 4) { Object.assign(P_, JSON.parse(JSON.stringify(SAMPLES))); this.cprogSave(); }
  };
  P.tedIns = function (ed, t) { const l = ed.lines[ed.line]; ed.lines[ed.line] = l.slice(0, ed.pos) + t + l.slice(ed.pos); ed.pos += t.length; this.cprogSave(); };
  P.pedit = function (name) { this.progView = 'edit'; this.ppage = 0; this.ped = { name, lines: this.cprogs()[name], line: 0, pos: 0, top: 0 }; };
  P.drawProg = function () {
    if (this.progView === 'run') {
      const g = this.pg;
      if (g.view === 'graph' && g.gfx) { this.fb.set(g.gfx); this.statusBar(); }
      else g.out.forEach((l, j) => { if (j < this.R) this.text(0, j, l.slice(0, this.cols)); });
      if (g.wait === 'input') { const j = Math.min(this.R - 1, g.out.length - 1); this.drawLine(g.inLine, j, '?'); }
      if (g.wait === 'disp') this.text(this.cols - 8, this.R, '- Disp -', { inv: true });
      if (g.done && g.view !== 'graph') this.text(0, this.R, 'EXE:run again'.slice(0, this.cols));
      return;
    }
    if (this.progView === 'name') { this.text(0, 0, 'Program Name'.padEnd(this.cols), { inv: true }); this.text(0, 2, '[' + this.pname.padEnd(8) + ']'); this.text(1 + this.pname.length, 2, ' ', { inv: true }); this.fbar(['', '', '', '', '', '']); return; }
    if (this.progView === 'edit') {
      this.text(0, 0, ('=====' + this.ped.name + '=====').slice(0, this.cols).padEnd(this.cols), { inv: true });
      this.drawTed(this.ped, 1, this.R - 1);
      this.fbar(this.ppage === 0 ? ['TOP', 'BTM', 'COM', 'CTL', 'JUMP', '▷'] : ['I/O', 'REL', 'GRPH', '?', '◢', '▷']);
      if (this.pop) this.drawPopup(); return;
    }
    const names = Object.keys(this.cprogs()).sort();
    this.text(0, 0, 'Program List'.padEnd(this.cols), { inv: true });
    const top = Math.max(0, this.psel - this.R + 2);
    names.slice(top, top + this.R - 1).forEach((n, j) => { const i = top + j; this.text(0, j + 1, (n.padEnd(9) + (this.cprogs()[n].join(':').length + ' bytes').padStart(this.cols - 9)).slice(0, this.cols), { inv: i === this.psel }); });
    this.fbar(['EXE', 'EDIT', 'NEW', 'DEL', 'SAMPLE', '']);
  };

  /* ================= RECURSION ================= */
  P.recKey = function (k) {
    const r = this.rec, f = F6.indexOf(k);
    if (r.view === 'table') { if (k === 'exit' || f === 0) r.view = 'list'; if (k === 'down') r.row++; if (k === 'up') r.row = Math.max(0, r.row - 1); return; }
    if (r.view === 'set') {
      const F = ['start', 'end', 'a0'];
      if (r.editing) { if (k === 'exe' || k === 'up' || k === 'down') { r[F[r.ssel]] = this.evalNum(r.line); r.editing = false; r.line = new CasioLine(); r.ssel = (r.ssel + (k === 'up' ? 2 : 1)) % 3; return; } this.editKey(r.line, k); return; }
      if (k === 'exit') { r.view = 'list'; return; }
      if (k === 'up') r.ssel = (r.ssel + 2) % 3; else if (k === 'down') r.ssel = (r.ssel + 1) % 3;
      else { const t = this.tokC(k, r.line); if (t) { r.editing = true; r.line = new CasioLine(); r.line.ins(t); } }
      return;
    }
    if (f === 0) { r.type = r.type === 'an' ? 'an1' : 'an'; return; }
    if (f === 1) { this.tedIns(r.ed, 'n'); return; }
    if (f === 2) { this.tedIns(r.ed, 'a'); return; }
    if (f === 4) { r.view = 'set'; r.ssel = 0; return; }
    if (f === 5 || k === 'exe') { r.vals = this.recRun(); r.view = 'table'; r.row = 0; return; }
    if (k === 'xt') { this.tedIns(r.ed, 'n'); return; }
    this.tedKey(r.ed, k, false);
  };
  P.recRun = function () {
    const r = this.rec, src = r.ed.lines[0].replace(/a(?!n)/g, 'a'), toks = lex(src.replace(/an/g, 'a').replace(/a/g, 'r'));
    const out = []; let a = r.a0;
    for (let n = r.start; n <= r.end && out.length < 500; n++) {
      if (r.type === 'an') out.push([n, this.cexpr(toks, { n, r: 0 })]);
      else { if (n === r.start) { out.push([n, a]); continue; } a = this.cexpr(toks, { n: n - 1, r: a }); out.push([n, a]); }
    }
    return out;
  };
  P.drawRec = function () {
    const r = this.rec;
    if (r.view === 'table') {
      this.text(0, 0, ' n'.padEnd(6) + (r.type === 'an' ? 'an' : 'an'), { inv: true });
      r.vals.slice(r.row, r.row + this.R - 1).forEach(([n, a], j) => this.text(0, j + 1, (String(n).padStart(4) + '  ' + fmtG(a, 10)).slice(0, this.cols)));
      this.fbar(['FORM', '', '', '', '', '']); return;
    }
    if (r.view === 'set') {
      this.text(0, 0, 'Table Setting'.padEnd(this.cols), { inv: true });
      ['Start', 'End', r.type === 'an' ? '(unused)' : 'a' + r.start].forEach((l, j) => { const key = ['start', 'end', 'a0'][j]; if (r.editing && j === r.ssel) this.drawLine(r.line, j + 1, l.padEnd(6) + ':'); else this.text(0, j + 1, (l.padEnd(6) + ':' + fmtG(r[key])).slice(0, this.cols), { inv: j === r.ssel }); });
      this.fbar(['', '', '', '', '', '']); return;
    }
    this.text(0, 0, 'Recursion'.padEnd(this.cols), { inv: true });
    this.text(0, 1, r.type === 'an' ? 'an=' : 'an+1=');
    const ed = r.ed, pre = r.type === 'an' ? 3 : 5, save = ed.lines[0];
    ed.lines[0] = ' '.repeat(pre) + save; ed.pos += pre; this.drawTed(ed, 1, 1); ed.lines[0] = save; ed.pos -= pre;
    this.text(0, 1, r.type === 'an' ? 'an=' : 'an+1=');
    this.text(0, 3, ('n: ' + r.start + '..' + r.end + (r.type === 'an1' ? '  a' + r.start + '=' + fmtG(r.a0) : '')).slice(0, this.cols));
    this.text(0, 4, 'F2:n  F3:an'.slice(0, this.cols));
    this.fbar(['TYPE', 'n', 'an', '', 'SET', 'TABLE']);
  };

  /* ================= CONIC GRAPHS ================= */
  const CONICS = [
    ['Y=A(X−H)²+K', ['A', 'H', 'K']], ['Y=AX²+BX+C', ['A', 'B', 'C']], ['X=A(Y−K)²+H', ['A', 'H', 'K']], ['X=AY²+BY+C', ['A', 'B', 'C']],
    ['(X−H)²+(Y−K)²=R²', ['H', 'K', 'R']], ['X²+Y²+AX+BY+C=0', ['A', 'B', 'C']], ['(X−H)²/A²+(Y−K)²/B²=1', ['A', 'B', 'H', 'K']],
    ['(X−H)²/A²−(Y−K)²/B²=1', ['A', 'B', 'H', 'K']], ['(Y−K)²/A²−(X−H)²/B²=1', ['A', 'B', 'H', 'K']],
  ];
  P.conicGeo = function () {
    const k = this.con.sel, p = this.con.p, A = p.A, B = p.B, C = p.C, H = p.H, K = p.K, R = p.R, pt = (x, y) => '(' + fmtG(x, 6) + ',' + fmtG(y, 6) + ')';
    const w = this.win, span = Math.max(w.Xmax - w.Xmin, w.Ymax - w.Ymin) * 1.5;
    if (k <= 3) {
      if (!A) err('MATH');
      let h = H, kk = K; if (k === 1 || k === 3) { h = -B / (2 * A); kk = C - B * B / (4 * A); }
      const vert = k <= 1, Pf = 1 / (4 * A);
      if (vert) return { curves: [[(t) => h + t, (t) => kk + A * t * t, -span, span]], props: [['Vertex', pt(h, kk)], ['Focus', pt(h, kk + Pf)], ['Directrix', 'y=' + fmtG(kk - Pf, 6)], ['Symmetry', 'x=' + fmtG(h, 6)]] };
      return { curves: [[(t) => kk === kk ? h + A * t * t : 0, (t) => kk + t, -span, span]], props: [['Vertex', pt(h, kk)], ['Focus', pt(h + Pf, kk)], ['Directrix', 'x=' + fmtG(h - Pf, 6)], ['Symmetry', 'y=' + fmtG(kk, 6)]] };
    }
    if (k === 4 || k === 5) {
      let h = H, kk = K, r = Math.abs(R);
      if (k === 5) { h = -A / 2; kk = -B / 2; const r2 = h * h + kk * kk - C; if (r2 < 0) err('MATH'); r = Math.sqrt(r2); }
      return { curves: [[(t) => h + r * Math.cos(t), (t) => kk + r * Math.sin(t), 0, 2 * Math.PI]], props: [['Center', pt(h, kk)], ['Radius', fmtG(r, 8)]] };
    }
    const a = Math.abs(A), b = Math.abs(B); if (!a || !b) err('MATH');
    if (k === 6) { const c = Math.sqrt(Math.abs(a * a - b * b)), xmaj = a >= b; return { curves: [[(t) => H + a * Math.cos(t), (t) => K + b * Math.sin(t), 0, 2 * Math.PI]], props: [['Center', pt(H, K)], ['Focus', xmaj ? pt(H - c, K) + pt(H + c, K) : pt(H, K - c) + pt(H, K + c)], ['Vertex', xmaj ? pt(H - a, K) + pt(H + a, K) : pt(H, K - b) + pt(H, K + b)], ['Eccentric', fmtG(c / Math.max(a, b), 8)]] }; }
    const c = Math.sqrt(a * a + b * b), T = Math.asinh(span / Math.min(a, b)) + 0.5;
    if (k === 7) return { curves: [[(t) => H + a * Math.cosh(t), (t) => K + b * Math.sinh(t), -T, T], [(t) => H - a * Math.cosh(t), (t) => K + b * Math.sinh(t), -T, T]], asym: [b / a, H, K], props: [['Center', pt(H, K)], ['Focus', pt(H - c, K) + pt(H + c, K)], ['Vertex', pt(H - a, K) + pt(H + a, K)], ['Asymptote', 'y=±' + fmtG(b / a, 6) + '(x−H)+K'], ['Eccentric', fmtG(c / a, 8)]] };
    return { curves: [[(t) => H + b * Math.sinh(t), (t) => K + a * Math.cosh(t), -T, T], [(t) => H + b * Math.sinh(t), (t) => K - a * Math.cosh(t), -T, T]], asym: [a / b, H, K], props: [['Center', pt(H, K)], ['Focus', pt(H, K - c) + pt(H, K + c)], ['Vertex', pt(H, K - a) + pt(H, K + a)], ['Asymptote', 'y=±' + fmtG(a / b, 6) + '(x−H)+K'], ['Eccentric', fmtG(c / a, 8)]] };
  };
  P.conKey = function (k) {
    const s = this.con, f = F6.indexOf(k);
    if (s.view === 'list') { if (k === 'up') s.sel = (s.sel + CONICS.length - 1) % CONICS.length; else if (k === 'down') s.sel = (s.sel + 1) % CONICS.length; else if (k === 'exe') { s.view = 'params'; s.fs = 0; } return; }
    if (s.view === 'graph' || s.view === 'solv') { if (k === 'exit') s.view = s.view === 'solv' ? 'graph' : 'params'; else if (f === 4) s.view = 'solv'; return; }
    const ps = CONICS[s.sel][1];
    if (s.editing) { if (k === 'exe' || k === 'up' || k === 'down') { s.p[ps[s.fs]] = this.evalNum(s.line); s.editing = false; s.line = new CasioLine(); s.fs = (s.fs + (k === 'up' ? ps.length - 1 : 1)) % ps.length; return; } if (k === 'exit') { s.editing = false; return; } this.editKey(s.line, k); return; }
    if (k === 'exit') { s.view = 'list'; return; }
    if (k === 'up') s.fs = (s.fs + ps.length - 1) % ps.length; else if (k === 'down') s.fs = (s.fs + 1) % ps.length;
    else if (f === 5) { this.conicGeo(); s.view = 'graph'; }
    else { const t = this.tokC(k, s.line); if (t) { s.editing = true; s.line = new CasioLine(); s.line.ins(t); } }
  };
  P.drawCon = function () {
    const s = this.con, C = this.color;
    if (s.view === 'list') { this.text(0, 0, 'Conic Graphs'.padEnd(this.cols), { inv: true }); const top = Math.max(0, s.sel - this.R + 2); CONICS.slice(top, top + this.R - 1).forEach(([e], j) => this.text(0, j + 1, e.slice(0, this.cols), { inv: top + j === s.sel })); this.fbar(['', '', '', '', '', '']); return; }
    if (s.view === 'params') {
      const [eq, ps] = CONICS[s.sel]; this.text(0, 0, eq.slice(0, this.cols));
      ps.forEach((n, j) => { if (s.editing && j === s.fs) this.drawLine(s.line, j + 1, n + '='); else this.text(0, j + 1, (n + '=' + fmtG(s.p[n])).slice(0, this.cols), { inv: j === s.fs }); });
      this.fbar(['', '', '', '', '', 'DRAW']); return;
    }
    const g = this.conicGeo();
    if (s.view === 'solv') { this.text(0, 0, 'G-SOLV'.padEnd(this.cols), { inv: true }); g.props.slice(0, this.R - 1).forEach(([k2, v], j) => this.text(0, j + 1, (k2 + ':' + v).slice(0, this.cols))); this.fbar(['', '', '', '', '', '']); return; }
    this.drawAxes();
    const col = C ? [0, 60, 255] : this.ink();
    if (g.asym) { const [m, H, K] = g.asym, w = this.win; for (const mm of [m, -m]) { const [x0, y0] = this.toPx(w.Xmin, K + mm * (w.Xmin - H)), [x1, y1] = this.toPx(w.Xmax, K + mm * (w.Xmax - H)); this.line(x0, y0, x1, y1, C ? [170, 170, 170] : this.ink()); } }
    for (const [fx, fy, t0, t1] of g.curves) { let prev = null; for (let i = 0; i <= 800; i++) { const t = t0 + (t1 - t0) * i / 800, p = this.toPx(fx(t), fy(t)); if (prev && Math.abs(p[0] - prev[0]) < this.W && Math.abs(p[1] - prev[1]) < this.H) this.line(prev[0], prev[1], p[0], p[1], col, C ? 2 : 1); prev = p; } }
    this.text(0, 0, CONICS[s.sel][0].slice(0, this.cols));
    this.fbar(['', '', '', '', 'G-SOLV', '']);
  };

  /* ================= DYNA GRAPH ================= */
  P.dynaKey = function (k) {
    const d = this.dyna, f = F6.indexOf(k);
    if (d.view === 'play') { if (k === 'exit' || k === 'ac') { d.view = 'set'; this.running = false; } else if (k === 'left' || k === 'right') d.speed = k === 'right' ? Math.min(4, d.speed + 1) : Math.max(1, d.speed - 1); return; }
    const F = ['var', 'start', 'end', 'step'];
    if (d.editing) { if (k === 'exe' || k === 'up' || k === 'down') { d[F[d.sel]] = this.evalNum(d.line); d.editing = false; d.line = new CasioLine(); d.sel = 1 + ((d.sel - 1 + (k === 'up' ? 2 : 1)) % 3); return; } this.editKey(d.line, k); return; }
    if (k === 'up') d.sel = Math.max(0, d.sel - 1); else if (k === 'down') d.sel = Math.min(3, d.sel + 1);
    else if (d.sel === 0 && k.startsWith('L:')) d.var = k.slice(2);
    else if (f === 5 || (k === 'exe' && d.sel === 0)) { if (!this.Y[0].toks.length) { this.msg = ['Put a function', 'in GRAPH Y1', 'Press:[EXIT]']; return; } d.view = 'play'; d.val = d.start; d.dir = 1; d.at = 0; this.running = true; }
    else if (d.sel > 0) { const t = this.tokC(k, d.line); if (t) { d.editing = true; d.line = new CasioLine(); d.line.ins(t); } }
  };
  P.dynaTick = function () {
    const d = this.dyna, now = Date.now(), gap = [0, 500, 260, 130, 50][d.speed];
    if (now - d.at < gap && !CasioG.fast) return true;
    d.at = now; d.val += d.step * d.dir;
    if (d.val > d.end + 1e-9 || d.val < d.start - 1e-9) { d.dir = -d.dir; d.val += 2 * d.step * d.dir; }
    return true;
  };
  P.drawDyna = function () {
    const d = this.dyna, C = this.color;
    if (d.view === 'play') {
      this.c.vars[d.var] = d.val; this.drawAxes();
      let prev = null; const col = C ? [0, 60, 255] : this.ink();
      for (let px = 0; px < this.W; px++) { const y = this.evalY(0, this.fromPxX(px)); if (!isFinite(y)) { prev = null; continue; } const [, py] = this.toPx(0, y); if (prev !== null && Math.abs(py - prev) < this.H) this.line(px - 1, prev, px, py, col, C ? 2 : 1); prev = py; }
      this.text(0, 0, ('Y1=' + this.ctext(this.Y[0].toks)).slice(0, this.cols)); this.text(0, this.R, (d.var + '=' + fmtG(d.val, 6) + '  speed ' + '▶'.repeat(d.speed)).slice(0, this.cols));
      return;
    }
    this.text(0, 0, 'Dynamic Graph'.padEnd(this.cols), { inv: true });
    this.text(0, 1, ('Y1=' + this.ctext(this.Y[0].toks)).slice(0, this.cols));
    [['Dynamic Var', d.var], ['Start', fmtG(d.start)], ['End', fmtG(d.end)], ['Step', fmtG(d.step)]].forEach(([l, v], j) => { if (d.editing && j === d.sel) this.drawLine(d.line, j + 2, l + ':'); else this.text(0, j + 2, (l + ':' + v).slice(0, this.cols), { inv: j === d.sel }); });
    if (this.R > 7) this.text(0, 7, 'ALPHA+letter sets the var');
    this.fbar(['', '', '', '', '', 'DYNA']);
  };

  /* ================= FINANCIAL ================= */
  const FINF = {
    SIMPLE: [['n', 'Days', 120], ['I', 'I%', 7], ['PV', 'PV', -10000]],
    CMPD: [['N', 'n', 60], ['IY', 'I%', 6], ['PV', 'PV', -20000], ['PMT', 'PMT', 0], ['FV', 'FV', 0], ['PY', 'P/Y', 12], ['CY', 'C/Y', 12]],
    CASH: [['I', 'I%', 8]],
    AMORT: [['PM1', 'PM1', 1], ['PM2', 'PM2', 12], ['N', 'n', 360], ['IY', 'I%', 6], ['PV', 'PV', 100000], ['PMT', 'PMT', -599.55], ['FV', 'FV', 0], ['PY', 'P/Y', 12], ['CY', 'C/Y', 12]],
    CNVRT: [['n', 'n', 4], ['I', 'I%', 12]],
    DAYS: [['d1', 'd1 yyyymmdd', 20260101], ['d2', 'd2 yyyymmdd', 20261218]],
  };
  const FINKEYS = { SIMPLE: ['SI', 'SFV'], CMPD: ['n', 'I%', 'PV', 'PMT', 'FV'], CASH: ['NPV', 'IRR', 'NFV'], AMORT: ['BAL', 'INT', 'PRN', 'ΣINT', 'ΣPRN'], CNVRT: ['▶EFF', '▶APR'], DAYS: ['PRD'] };
  P.finKey = function (k) {
    const s = this.finA, f = F6.indexOf(k);
    if (s.view === 'top') { const tabs = ['SIMPLE', 'CMPD', 'CASH', 'AMORT', 'CNVRT', 'DAYS']; if (f >= 0) { s.view = tabs[f]; s.sel = 0; s.res = null; if (!s.v[s.view]) { s.v[s.view] = {}; FINF[s.view].forEach(([key, , def]) => { s.v[s.view][key] = def; }); } } return; }
    const F = FINF[s.view], V = s.v[s.view];
    if (s.editing) { if (k === 'exe' || k === 'up' || k === 'down') { V[F[s.sel][0]] = this.evalNum(s.line); s.editing = false; s.line = new CasioLine(); s.sel = (s.sel + (k === 'up' ? F.length - 1 : 1)) % F.length; return; } if (k === 'exit') { s.editing = false; return; } this.editKey(s.line, k); return; }
    if (k === 'exit') { if (s.res) s.res = null; else s.view = 'top'; return; }
    if (k === 'up') s.sel = (s.sel + F.length - 1) % F.length; else if (k === 'down') s.sel = (s.sel + 1) % F.length;
    else if (f >= 0 && FINKEYS[s.view][f]) s.res = this.finSolve(s.view, FINKEYS[s.view][f], V);
    else { const t = this.tokC(k, s.line); if (t) { s.editing = true; s.line = new CasioLine(); s.line.ins(t); } }
  };
  P.finSolve = function (view, what, V) {
    const t = (o) => Object.assign({ N: V.N, IY: V.IY, PV: V.PV, PMT: V.PMT, FV: V.FV, PY: V.PY || 12, CY: V.CY || 12, BGN: false }, o || {});
    switch (view) {
      case 'SIMPLE': { const si = -V.PV * V.I / 100 * V.n / 365; return what === 'SI' ? [['SI', si]] : [['SFV', -V.PV + si]]; }
      case 'CMPD': { const key = { n: 'N', 'I%': 'IY', PV: 'PV', PMT: 'PMT', FV: 'FV' }[what]; const r = Fin.tvm(key, t()); V[key] = r; return [[what, r]]; }
      case 'CASH': {
        const L = (this.c.L[1] || []).map(Number); if (L.length < 2) { this.msg = ['Put cash flows in', 'List 1 (STAT)', 'Press:[EXIT]']; return null; }
        const cf = { CF0: L[0], list: L.slice(1).map((v) => ({ v, f: 1 })) };
        if (what === 'NPV') return [['NPV', Fin.npv(cf, V.I)]];
        if (what === 'IRR') return [['IRR', Fin.irr(cf)]];
        return [['NFV', Fin.npv(cf, V.I) * Math.pow(1 + V.I / 100, L.length - 1)]];
      }
      case 'AMORT': {
        const a = Fin.amort(t(), V.PM1, V.PM2, null), one = Fin.amort(t(), V.PM1, V.PM1, null);
        return { BAL: [['BAL', a.BAL]], INT: [['INT', one.INT]], PRN: [['PRN', one.PRN]], 'ΣINT': [['ΣINT', a.INT]], 'ΣPRN': [['ΣPRN', a.PRN]] }[what];
      }
      case 'CNVRT': { const n = V.n; return what === '▶EFF' ? [['EFF', (Math.pow(1 + V.I / 100 / n, n) - 1) * 100]] : [['APR', n * (Math.pow(1 + V.I / 100, 1 / n) - 1) * 100]]; }
      case 'DAYS': { const d = (v) => { const s = String(Math.round(v)); return Date.UTC(+s.slice(0, 4), +s.slice(4, 6) - 1, +s.slice(6, 8)); }; return [['PRD', Math.round((d(V.d2) - d(V.d1)) / 864e5)]]; }
    }
    return null;
  };
  P.drawFin = function () {
    const s = this.finA;
    if (s.view === 'top') { this.text(0, 0, 'Financial'.padEnd(this.cols), { inv: true }); ['F1:Simple Interest', 'F2:Compound Interest', 'F3:Cash Flow (List 1)', 'F4:Amortization', 'F5:Interest Conversion', 'F6:Days Calculation'].slice(0, this.R - 1).forEach((l, j) => this.text(0, j + 1, l.slice(0, this.cols))); this.fbar(['SIMPLE', 'CMPD', 'CASH', 'AMORT', 'CNVRT', 'DAYS']); return; }
    const F = FINF[s.view], V = s.v[s.view];
    this.text(0, 0, s.view.padEnd(this.cols), { inv: true });
    const rows = this.R - (s.res ? 2 : 1), top = Math.max(0, s.sel - rows + 1);
    F.slice(top, top + rows).forEach(([key, lab], j) => { const i = top + j; if (s.editing && i === s.sel) this.drawLine(s.line, j + 1, lab + '='); else this.text(0, j + 1, (lab + '=' + fmtG(V[key])).slice(0, this.cols), { inv: i === s.sel }); });
    if (s.res) this.text(0, this.R - 1, s.res.map(([k2, v]) => k2 + '=' + fmtG(v, 10)).join(' ').slice(0, this.cols), { inv: true });
    this.fbar(FINKEYS[s.view].concat(['', '', '', '', '', '']).slice(0, 6));
  };

  /* ================= DISTRIBUTION ================= */
  const DISTS = [
    ['Normal P.D', 'normalpdf', [['x', 0], ['σ', 1], ['μ', 0]], (v) => [v.x, v.μ, v.σ]],
    ['Normal C.D', 'normalcdf', [['Lower', -1], ['Upper', 1], ['σ', 1], ['μ', 0]], (v) => [v.Lower, v.Upper, v.μ, v.σ]],
    ['Inverse Normal', 'invNorm', [['Area', 0.95], ['σ', 1], ['μ', 0]], (v) => [v.Area, v.μ, v.σ]],
    ['Binomial P.D', 'binompdf', [['x', 3], ['Numtrial', 10], ['p', 0.5]], (v) => [v.Numtrial, v.p, v.x]],
    ['Binomial C.D', 'binomcdf', [['x', 3], ['Numtrial', 10], ['p', 0.5]], (v) => [v.Numtrial, v.p, v.x]],
    ['Poisson P.D', 'poissonpdf', [['x', 2], ['μ', 3]], (v) => [v.μ, v.x]],
    ['Poisson C.D', 'poissoncdf', [['x', 2], ['μ', 3]], (v) => [v.μ, v.x]],
    ['Geometric P.D', 'geometpdf', [['x', 3], ['p', 0.2]], (v) => [v.p, v.x]],
    ['Geometric C.D', 'geometcdf', [['x', 3], ['p', 0.2]], (v) => [v.p, v.x]],
    ['Student-t C.D', 'tcdf', [['Lower', -2], ['Upper', 2], ['df', 10]], (v) => [v.Lower, v.Upper, v.df]],
    ['χ² C.D', 'χ²cdf', [['Lower', 0], ['Upper', 3.84], ['df', 1]], (v) => [v.Lower, v.Upper, v.df]],
  ];
  P.distKey = function (k) {
    const d = this.dist, f = F6.indexOf(k);
    if (d.view === 'list') { if (k === 'up') d.sel = (d.sel + DISTS.length - 1) % DISTS.length; else if (k === 'down') d.sel = (d.sel + 1) % DISTS.length; else if (k === 'exe') { d.view = 'form'; d.fs = 0; d.res = null; if (!d.v[d.sel]) { d.v[d.sel] = {}; DISTS[d.sel][2].forEach(([n, v]) => { d.v[d.sel][n] = v; }); } } return; }
    const D = DISTS[d.sel], F = D[2], V = d.v[d.sel];
    if (d.view === 'res' || d.view === 'graph') { if (k === 'exit') d.view = d.view === 'graph' ? 'res' : 'form'; else if (f === 5 && D[1] === 'normalcdf') d.view = 'graph'; return; }
    if (d.editing) { if (k === 'exe' || k === 'up' || k === 'down') { V[F[d.fs][0]] = this.evalNum(d.line); d.editing = false; d.line = new CasioLine(); d.fs = (d.fs + (k === 'up' ? F.length - 1 : 1)) % F.length; return; } if (k === 'exit') { d.editing = false; return; } this.editKey(d.line, k); return; }
    if (k === 'exit') { d.view = 'list'; return; }
    if (k === 'up') d.fs = (d.fs + F.length - 1) % F.length; else if (k === 'down') d.fs = (d.fs + 1) % F.length;
    else if (f === 0 || (k === 'exe' && d.fs === F.length - 1)) { const fn = Ti84.DIST[D[1]], r = fn(...D[3](V)); if (typeof r !== 'number' || !isFinite(r)) err('MATH'); d.res = r; d.view = 'res'; }
    else { const t = this.tokC(k, d.line); if (t) { d.editing = true; d.line = new CasioLine(); d.line.ins(t); } }
  };
  P.drawDist = function () {
    const d = this.dist, C = this.color;
    if (d.view === 'list') { this.text(0, 0, 'Distribution'.padEnd(this.cols), { inv: true }); const top = Math.max(0, d.sel - this.R + 2); DISTS.slice(top, top + this.R - 1).forEach(([n], j) => this.text(0, j + 1, n.slice(0, this.cols), { inv: top + j === d.sel })); this.fbar(['', '', '', '', '', '']); return; }
    const D = DISTS[d.sel], V = d.v[d.sel];
    if (d.view === 'graph') {
      const mu = V.μ, s = V.σ; Object.assign(this.win, { Xmin: mu - 4 * s, Xmax: mu + 4 * s, Ymin: -0.08 / s, Ymax: 0.45 / s, Xscl: s, Yscl: 0.1 / s });
      this.drawAxes(); let prev = null;
      for (let px = 0; px < this.W; px++) { const x = this.fromPxX(px), y = Ti84.DIST.normalpdf(x, mu, s), [, py] = this.toPx(x, y), [, oy] = this.toPx(x, 0); if (x >= V.Lower && x <= V.Upper) for (let q = Math.round(py); q <= oy; q += 1) if ((px + q) % 2 === 0) this.px(px, q, C ? [120, 160, 255] : this.ink()); if (prev !== null) this.line(px - 1, prev, px, py, C ? [0, 60, 255] : this.ink()); prev = py; }
      this.text(0, 0, ('p=' + fmtG(d.res, 8)).slice(0, this.cols)); return;
    }
    if (d.view === 'res') {
      this.text(0, 0, D[0].padEnd(this.cols), { inv: true });
      this.text(0, 1, (D[1] === 'invNorm' ? 'x=' : 'p=') + fmtG(d.res, 10));
      if (D[1] === 'normalcdf') { this.text(0, 2, 'z:Low=' + fmtG((V.Lower - V.μ) / V.σ, 8)); this.text(0, 3, 'z:Up=' + fmtG((V.Upper - V.μ) / V.σ, 8)); }
      this.fbar(['', '', '', '', '', D[1] === 'normalcdf' ? 'DRAW' : '']); return;
    }
    this.text(0, 0, D[0].padEnd(this.cols), { inv: true });
    D[2].forEach(([n], j) => { if (j + 1 >= this.R) return; if (d.editing && j === d.fs) this.drawLine(d.line, j + 1, n + ':'); else this.text(0, j + 1, (n + ':' + fmtG(V[n])).slice(0, this.cols), { inv: j === d.fs }); });
    this.fbar(['CALC', '', '', '', '', '']);
  };

  /* ================= PYTHON (shared app with Casio modules) ================= */
  const PYK = { f1: 'y=', f2: 'window', f3: 'zoom', f4: 'trace', f5: 'graph', exe: 'enter', ac: 'clear' };

  /* ================= hooks ================= */
  const appsBase = P.apps;
  P.apps = function () {
    return appsBase.call(this).map((a) => {
      const map = { Program: 'prog', Recursion: 'rec', 'Conic Graphs': 'con', 'Dyna Graph': 'dyna', Financial: 'fin', Distribution: 'dist', Python: 'python' };
      return map[a[1]] ? [a[0], a[1], map[a[1]], a[3]] : a;
    });
  };
  const openBase = P.openApp;
  P.openApp = function (a) {
    openBase.call(this, a);
    switch (a[2]) {
      case 'prog': this.progView = 'list'; this.psel = this.psel || 0; this.pop = null; break;
      case 'rec': if (!this.rec) this.rec = { type: 'an1', ed: { lines: ['2a+1'], line: 0, pos: 4 }, start: 0, end: 10, a0: 1, view: 'list', ssel: 0, line: new CasioLine(), editing: false, row: 0 }; this.rec.view = 'list'; break;
      case 'con': if (!this.con) this.con = { sel: 0, view: 'list', p: { A: 1, B: 1, C: 0, H: 0, K: 0, R: 2 }, fs: 0, line: new CasioLine(), editing: false }; this.con.view = 'list'; break;
      case 'dyna': if (!this.dyna) this.dyna = { var: 'A', start: -3, end: 3, step: 0.5, sel: 0, speed: 2, view: 'set', line: new CasioLine(), editing: false }; this.dyna.view = 'set'; break;
      case 'fin': if (!this.finA) this.finA = { view: 'top', v: {}, sel: 0, line: new CasioLine(), editing: false, res: null }; this.finA.view = 'top'; break;
      case 'dist': if (!this.dist) this.dist = { view: 'list', sel: 0, v: {}, fs: 0, line: new CasioLine(), editing: false }; this.dist.view = 'list'; break;
      case 'python': this.pyOpen(); this.py.scr = 'files'; break;
    }
  };
  const keyBase = P.key;
  P.key = function (k) {
    if (this.setupOpen) return keyBase.call(this, k);
    switch (this.app) {
      case 'prog': return this.progKey(k);
      case 'rec': return this.recKey(k);
      case 'con': return this.conKey(k);
      case 'dyna': return this.dynaKey(k);
      case 'fin': return this.finKey(k);
      case 'dist': return this.distKey(k);
      case 'python': {
        const py = this.py;
        if (k === 'exit' && !py.play && !py.menu && (py.scr === 'files' || py.scr === 'shell')) { this.app = 'menu'; this.screen = 'home'; this.persist(); return; }
        const k2 = PYK[k] || (k === 'exit' ? 'clear' : k);
        return Ti84.prototype.key.call(this, k2);
      }
    }
    return keyBase.call(this, k);
  };
  const renderBase = P.render;
  P.render = function () {
    if (!this.cg) return;
    if (this.app === 'python' && this.power) { this.screen = 'py'; Ti84.prototype.render.call(this); if (this.err) this.box([this.err, 'Press:[EXIT]']); return; }
    if (!['prog', 'rec', 'con', 'dyna', 'fin', 'dist'].includes(this.app) || !this.power) return renderBase.call(this);
    this.clear(); this.statusBar();
    ({ prog: () => this.drawProg(), rec: () => this.drawRec(), con: () => this.drawCon(), dyna: () => this.drawDyna(), fin: () => this.drawFin(), dist: () => this.drawDist() })[this.app]();
    if (this.err) this.box([this.err, 'Press:[EXIT]']); else if (this.msg) this.box(this.msg);
  };
  P.tick = function () {
    if (this.app === 'python') { const r = Ti84.prototype.tick.call(this); return r; }
    if (this.app === 'dyna' && this.dyna && this.dyna.view === 'play') { this.dynaTick(); this.render(); this.running = true; return true; }
    if (this.app === 'prog' && this.progView === 'run' && this.pg) {
      let more = false;
      try { more = this.pgStep(); } catch (e) { this.pg.done = true; this.err = e instanceof Eos.EosError ? ({ GO: 'Go ERROR', DIM: 'Dimension ERROR', MATH: 'Math ERROR' }[e.message] || 'Syntax ERROR') : (() => { throw e; })(); }
      this.running = more; this.render(); return more;
    }
    this.running = false; return false;
  };
  P.textMode = function () {
    if (this.app === 'python') return Ti84.prototype.textMode.call(this);
    if (this.app === 'prog') return this.progView === 'edit' && !this.pop || this.progView === 'name';
    if (this.app === 'rec') return this.rec && this.rec.view === 'list';
    return false;
  };
  const pressBase = P.press;
  P.press = function (k) {
    if (this.app === 'python' && this.power && !this.err && k !== 'menu' && k !== 'off') { try { this.key(k); } catch (e) { if (e instanceof Eos.EosError) this.err = 'Syntax ERROR'; else throw e; } this.render(); return; }
    pressBase.call(this, k);
    if (this.app === 'prog' && this.progView === 'run' && this.pg && !this.pg.wait && !this.pg.done) this.running = true;
  };
  CasioG.lex = lex;
  if (isNode) module.exports = { CasioG }; else root.CasioG = CasioG;
})(typeof self !== 'undefined' ? self : this);
