/* HP Prime-style colour touchscreen calculator, written for this museum (no HP firmware).
   - HOME view (numeric) and CAS view (symbolic), each with its own history.
   - Apps library: Function (Symb / Plot / Num), Solve, Statistics 2Var, Spreadsheet, Geometry.
   - Toolbox menus, Vars, touch soft-menu buttons.
   - HP PPL programs: EXPORT functions, LOCAL, IF/CASE/FOR/WHILE/REPEAT, RETURN, PRINT, MSGBOX, WAIT.
     Programs can be run from HOME and called inside any expression.
   It builds on the ClassPad frame (touch zones, popups, stats, solver) and the shared Nspire pages and CAS layer. */
(function (root) {
  const isNode = typeof module !== 'undefined' && module.exports;
  const ClassPad = isNode ? require('./engine-classpad.js').ClassPad : root.ClassPad;
  const Nspire = isNode ? require('./engine-nspire.js').Nspire : root.Nspire;
  const { CAS } = isNode ? require('./cas.js') : { CAS: root.CAS };
  const { parseN, fmtN, NErr } = Nspire;
  const store = { get(k) { try { const v = root.localStorage && root.localStorage.getItem(k); return v ? JSON.parse(v) : null; } catch (e) { return null; } }, set(k, v) { try { if (root.localStorage) root.localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* ignore */ } } };
  const TB = 18, SB = 22;
  const C = { title: [36, 52, 84], titleInk: [240, 244, 252], soft: [214, 222, 236], softOn: [40, 100, 200], ink: [10, 14, 30], kw: [20, 80, 200], dim: [110, 118, 136], sel: [200, 220, 252], fn: [200, 40, 50], str: [30, 130, 60] };
  const APPS = [['fun', 'Function', [210, 60, 70]], ['solve', 'Solve', [40, 120, 210]], ['stat', 'Statistics 2Var', [60, 160, 90]], ['sheet', 'Spreadsheet', [40, 150, 160]], ['geo', 'Geometry', [130, 90, 200]], ['par', 'Parametric', [230, 120, 30]], ['pol', 'Polar', [30, 160, 200]], ['prgm', 'Programs', [190, 110, 40]]];
  const SAMPLE = 'EXPORT HYPOT(a,b)\nBEGIN\n  RETURN √(a^2+b^2);\nEND;\n\nEXPORT COUNTDOWN(n)\nBEGIN\n  LOCAL k;\n  FOR k FROM n DOWNTO 1 DO\n    PRINT(k);\n  END;\n  PRINT("Liftoff!");\nEND;\n\nEXPORT COLLATZ(n)\nBEGIN\n  LOCAL steps:=0;\n  WHILE n>1 DO\n    IF n MOD 2==0 THEN n:=n/2; ELSE n:=3*n+1; END;\n    steps:=steps+1;\n  END;\n  RETURN steps;\nEND;\n';
  const KWS = ['EXPORT', 'BEGIN', 'END', 'LOCAL', 'IF', 'THEN', 'ELSE', 'CASE', 'DEFAULT', 'FOR', 'FROM', 'TO', 'DOWNTO', 'STEP', 'DO', 'WHILE', 'REPEAT', 'UNTIL', 'RETURN', 'BREAK', 'CONTINUE', 'AND', 'OR', 'NOT', 'XOR', 'MOD'];

  /* ================= HP PPL: parser ================= */
  function pplParse(src) {
    const s = src.replace(/\/\/[^\n]*/g, (m) => ' '.repeat(m.length)); let i = 0;
    const line = (k) => s.slice(0, k).split('\n').length;
    const fail = (m) => { throw new NErr('Syntax error, line ' + line(i) + (m ? ': ' + m : '')); };
    const ws = () => { while (i < s.length && /\s/.test(s[i])) i++; };
    const peekKw = (...ws2) => { ws(); for (const w of ws2) { const re = new RegExp('^' + w + '(?![A-Za-z0-9_])', 'i'); if (re.test(s.slice(i))) return w; } return null; };
    const kw = (w) => { if (!peekKw(w)) fail('expected ' + w); i += w.length; };
    const ident = () => { ws(); const m = /^[A-Za-zθ_][A-Za-z0-9θ_]*/.exec(s.slice(i)); if (!m) fail('expected a name'); i += m[0].length; return m[0]; };
    const punct = (c) => { ws(); if (s[i] !== c) fail("expected '" + c + "'"); i++; };
    const opt = (c) => { ws(); if (s[i] === c) { i++; return true; } return false; };
    const expr = (stops) => {   // read an expression up to ';' or a stop keyword at depth 0
      ws(); const st = i; let d = 0;
      while (i < s.length) {
        const c = s[i];
        if (c === '"') { const j = s.indexOf('"', i + 1); i = j < 0 ? s.length : j + 1; continue; }
        if ('([{'.includes(c)) d++; else if (')]}'.includes(c)) { if (!d) break; d--; }
        else if (d === 0 && (c === ';' || c === ',' && stops.includes(','))) break;
        else if (d === 0 && /[A-Za-z]/.test(c) && !/[A-Za-z0-9_]/.test(s[i - 1] || '')) { const w = /^[A-Za-z]+/.exec(s.slice(i))[0].toUpperCase(); if (stops.includes(w)) break; }
        i++;
      }
      const t = s.slice(st, i).trim(); if (!t) fail('missing expression'); return t;
    };
    const block = (stops) => {
      const out = [];
      for (;;) {
        ws(); if (i >= s.length) fail('missing END');
        const p = peekKw(...stops); if (p) return [out, p];
        out.push(stmt()); ws(); if (s[i] === ';') i++;
      }
    };
    const stmt = () => {
      const st = i;
      if (peekKw('LOCAL')) { kw('LOCAL'); const vars = []; do { const n = ident(); ws(); let e = null; if (s.startsWith(':=', i)) { i += 2; e = expr([',']); } vars.push({ n, e }); } while (opt(',')); return { k: 'local', vars, at: st }; }
      if (peekKw('IF')) { kw('IF'); const c = expr(['THEN']); kw('THEN'); const [th, w] = block(['ELSE', 'END']); let el = null; if (w === 'ELSE') { kw('ELSE'); el = block(['END'])[0]; } kw('END'); return { k: 'if', c, th, el, at: st }; }
      if (peekKw('CASE')) { kw('CASE'); const cl = []; let dflt = null; for (;;) { if (peekKw('END')) { kw('END'); break; } if (peekKw('DEFAULT')) { kw('DEFAULT'); dflt = block(['END'])[0]; kw('END'); break; } kw('IF'); const c = expr(['THEN']); kw('THEN'); const b = block(['END'])[0]; kw('END'); ws(); if (s[i] === ';') i++; cl.push({ c, b }); } return { k: 'case', cl, dflt, at: st }; }
      if (peekKw('FOR')) { kw('FOR'); const v = ident(); kw('FROM'); const a = expr(['TO', 'DOWNTO']); const dir = peekKw('TO', 'DOWNTO'); kw(dir); const b = expr(['STEP', 'DO']); let stp = null; if (peekKw('STEP')) { kw('STEP'); stp = expr(['DO']); } kw('DO'); const body = block(['END'])[0]; kw('END'); return { k: 'for', v, a, b, stp, down: dir === 'DOWNTO', body, at: st }; }
      if (peekKw('WHILE')) { kw('WHILE'); const c = expr(['DO']); kw('DO'); const body = block(['END'])[0]; kw('END'); return { k: 'while', c, body, at: st }; }
      if (peekKw('REPEAT')) { kw('REPEAT'); const body = block(['UNTIL'])[0]; kw('UNTIL'); const c = expr([]); return { k: 'repeat', c, body, at: st }; }
      if (peekKw('RETURN')) { kw('RETURN'); ws(); if (s[i] === ';' || peekKw('END')) return { k: 'return', e: null, at: st }; return { k: 'return', e: expr([]), at: st }; }
      if (peekKw('BREAK')) { kw('BREAK'); return { k: 'break', at: st }; }
      if (peekKw('CONTINUE')) { kw('CONTINUE'); return { k: 'continue', at: st }; }
      const e = expr([]);
      let m = /^([A-Za-zθ_][A-Za-z0-9θ_]*)(\(([^()]*)\))?\s*:=([\s\S]+)$/.exec(e);
      if (m) return { k: 'set', n: m[1], idx: m[3] || null, e: m[4].trim(), at: st };
      m = /^([\s\S]+)▶\s*([A-Za-zθ_][A-Za-z0-9θ_]*)$/.exec(e);
      if (m) return { k: 'set', n: m[2], idx: null, e: m[1].trim(), at: st };
      return { k: 'expr', e, at: st };
    };
    const progs = [], globals = [];
    for (;;) {
      ws(); if (i >= s.length) break;
      if (s[i] === ';') { i++; continue; }
      const exp = !!peekKw('EXPORT'); if (exp) kw('EXPORT');
      const name = ident(); ws();
      if (s.startsWith(':=', i)) { i += 2; globals.push({ n: name, e: expr([]) }); continue; }
      const params = []; if (opt('(')) { ws(); if (s[i] !== ')') { do params.push(ident()); while (opt(',')); } punct(')'); }
      kw('BEGIN'); const body = block(['END'])[0]; kw('END');
      progs.push({ name, params, body, exported: exp });
    }
    return { progs, globals };
  }
  /* PPL expression → the shared expression language */
  function pplExpr(t) {
    let s = t;
    for (let k = 0; k < 4; k++) s = s.replace(/([A-Za-z0-9_.]+|\([^()]*\))\s+MOD\s+([A-Za-z0-9_.]+|\([^()]*\))/g, 'mod($1,$2)');
    s = s.replace(/("[^"]*")|\bAND\b|\bOR\b|\bXOR\b|\bNOT\b|==|<>|\bIP\(|\bFP\(|\bSIZE\(|\bRANDOM\(|\bRANDINT\(|\bCEILING\(|\bMAKELIST\(|\bCONCAT\(|\bTEXPR\(|▶/g, (m, str) => str || { AND: ' and ', OR: ' or ', XOR: ' xor ', NOT: ' not ', '==': '=', '<>': '≠', 'IP(': 'iPart(', 'FP(': 'fPart(', 'SIZE(': 'dim(', 'RANDOM(': 'rand(', 'RANDINT(': 'randInt(', 'CEILING(': 'ceiling(', 'MAKELIST(': 'seq(', 'CONCAT(': 'augment(', 'TEXPR(': 'expr(', '▶': '→' }[m]);
    return s;
  }
  class Brk { } class Cont { } class Ret { constructor(v) { this.v = v; } }

  class HPPrime extends ClassPad {
    constructor(o = {}) {
      super(Object.assign({ w: 320, h: 240, color: true }, o));
      this.prime = true; this.fnPrefix = 'F'; this.kb = false;
      this.scratch.pages.push(this.newPage('calc'));   // [7] HOME history; [0] is the CAS view
      this.scratch.pages[3].names = ['C1', 'C2', 'C3', 'C4', 'C5', 'C6'];
      this.vw = 'home'; this.app = 'fun'; this.sub = 'symb'; this.asel = 0;
      this.files = new Map([['Examples', SAMPLE]]); this.progs = new Map(); this.term = []; this.ed2 = null; this.psel = 0; this.job2 = null; this.fit = 'Linear';
      this.restore2(); this.compileAll(true);
      this.render();
    }
    get page() { return this.scratch.pages[this.scratch.cur]; }
    wb() { return this.H - SB; }
    kbShown() { return false; }
    work(fn) { return this.view(TB, this.H - SB, fn); }
    textMode() { if (this.job2 && this.wait2 && this.wait2.input) return true; return !!this.power && !this.err && !this.rbox && !this.pop && this.vw !== 'apps' && !(this.vw === 'app' && this.sub === 'plot') && !(this.vw === 'app' && this.app === 'geo'); }
    /* ---------- programs ---------- */
    compileAll(quiet) {
      this.progs = new Map(); const errs = [];
      for (const [f, src] of this.files) { try { const r = pplParse(src); r.progs.forEach((p) => this.progs.set(p.name.toUpperCase(), Object.assign(p, { file: f, params: p.params.map((q) => q.toLowerCase()) }))); r.globals.forEach((g) => { try { this.env.vars.set(g.n.toLowerCase(), this.pplEval(g.e, new Map())); } catch (e) { /* ignore */ } }); } catch (e) { errs.push(f + ': ' + e.message); if (!quiet) throw e; } }
      return errs;
    }
    pplEval(t, L) { return this.env.ev(parseN(pplExpr(t)), L); }
    userCall(f, args) {
      const p = this.progs.get(String(f).toUpperCase()); if (!p) return undefined;
      if (args.length !== p.params.length) throw new NErr(p.name + ' needs ' + p.params.length + ' argument(s)');
      const g = this.runProg(p, args); let r, n = 0;
      for (r = g.next(); !r.done; r = g.next()) { if (r.value !== 'tick') throw new NErr('MSGBOX/WAIT only from a program run on its own'); if (++n > 3000) throw new NErr('Too many steps inside an expression'); }
      return r.value === undefined ? 0 : r.value;
    }
    *runProg(p, args) {
      const L = new Map(p.params.map((n, k) => [n, args[k]]));
      try { yield* this.pplBlock(p.body, L); } catch (e) { if (e instanceof Ret) return e.v; throw e; }
      return L.has('__last') ? L.get('__last') : undefined;
    }
    *pplBlock(B, L) { for (const st of B) { if (++this.ops2 % 800 === 0) yield 'tick'; yield* this.pplStmt(st, L); } }
    *pplStmt(st, L) {
      const ev = (t) => this.pplEval(t, L), T = (t) => { const v = ev(t); return typeof v === 'string' ? v.length > 0 : !!v; };
      switch (st.k) {
        case 'local': for (const v of st.vars) L.set(v.n.toLowerCase(), v.e ? ev(v.e) : 0); return;
        case 'set': {
          const v = ev(st.e), nm = st.n.toLowerCase();
          if (st.idx) { const lst = L.has(nm) ? L.get(nm) : this.env.vars.get(nm); if (!Array.isArray(lst)) throw new NErr(st.n + ' is not a list'); const k = Math.round(ev(st.idx)); const c = lst.slice(); c[k - 1] = v; if (L.has(nm)) L.set(nm, c); else this.env.vars.set(nm, c); }
          else if (L.has(nm)) L.set(nm, v); else this.env.vars.set(nm, v);
          L.set('__last', v); return;
        }
        case 'expr': {
          const mi = /^INPUT\s*\(\s*([A-Za-zθ_]\w*)\s*(?:,\s*("[^"]*"))?\s*(?:,\s*("[^"]*"))?[^)]*\)$/i.exec(st.e);
          if (mi) { const nm = mi[1].toLowerCase(), cur = L.has(nm) ? L.get(nm) : this.env.vars.has(nm) ? this.env.vars.get(nm) : 0; this.inputVal = undefined; yield { input: { title: mi[2] ? mi[2].slice(1, -1) : 'Input', label: (mi[3] ? mi[3].slice(1, -1) : mi[1]) + '=', def: typeof cur === 'number' ? fmtN(cur) : '' } }; const v = this.inputVal; if (L.has(nm) || !this.env.vars.has(nm)) L.set(nm, v); else this.env.vars.set(nm, v); L.set('__last', v); return; }
          const m = /^(PRINT|MSGBOX|WAIT)\s*\(([\s\S]*)\)$/i.exec(st.e) || /^(PRINT)$/i.exec(st.e);
          if (m) {
            const f = m[1].toUpperCase(), a = m[2] !== undefined && m[2].trim() ? ev(m[2]) : '';
            const txt = typeof a === 'string' ? a : Array.isArray(a) ? '{' + a.map((x) => fmtN(x)).join(',') + '}' : fmtN(a);
            if (f === 'PRINT') { if (m[2] === undefined || !m[2].trim()) this.term = []; else this.term.push(txt); this.showTerm = true; return; }
            if (f === 'MSGBOX') { this.msgbox = txt; yield { key: true }; return; }
            if (f === 'INPUT') { /* handled below */ }
            if (f === 'WAIT') { const t = typeof a === 'number' ? a : 0; if (t > 0) { yield { sleep: Date.now() + t * 1000 }; } else yield { key: true }; return; }
          }
          L.set('__last', ev(st.e)); return; }
        case 'if': if (T(st.c)) yield* this.pplBlock(st.th, L); else if (st.el) yield* this.pplBlock(st.el, L); return;
        case 'case': for (const c of st.cl) if (T(c.c)) { yield* this.pplBlock(c.b, L); return; } if (st.dflt) yield* this.pplBlock(st.dflt, L); return;
        case 'for': {
          const a = ev(st.a), b = ev(st.b), step = st.stp ? Math.abs(ev(st.stp)) : 1, fv = st.v.toLowerCase(), set = (v) => { if (L.has(fv) || !this.env.vars.has(fv)) L.set(fv, v); else this.env.vars.set(fv, v); };
          if (!step) throw new NErr('STEP cannot be 0');
          for (let k = a, n = 0; st.down ? k >= b : k <= b; k += st.down ? -step : step) {
            set(k);
            try { yield* this.pplBlock(st.body, L); } catch (e) { if (e instanceof Brk) break; if (!(e instanceof Cont)) throw e; }
            if (++n % 400 === 0) yield 'tick';
          }
          return;
        }
        case 'while': for (let n = 0; T(st.c); n++) { try { yield* this.pplBlock(st.body, L); } catch (e) { if (e instanceof Brk) break; if (!(e instanceof Cont)) throw e; } if (n % 400 === 399) yield 'tick'; } return;
        case 'repeat': for (let n = 0; ; n++) { try { yield* this.pplBlock(st.body, L); } catch (e) { if (e instanceof Brk) break; if (!(e instanceof Cont)) throw e; } if (T(st.c)) break; if (n % 400 === 399) yield 'tick'; } return;
        case 'return': throw new Ret(st.e ? ev(st.e) : 0);
        case 'break': throw new Brk(); case 'continue': throw new Cont();
      }
    }
    startProg(p, args) {
      this.term = []; this.showTerm = false; this.msgbox = null; this.ops2 = 0;
      const gen = this.runProg(p, args), self = this;
      this.job2 = (function* () { const r = yield* gen; self.lastRet = r; })(); this.wait2 = null; this.step2();
    }
    step2() {
      const t0 = Date.now();
      try {
        for (;;) {
          const r = this.job2.next();
          if (r.done) { this.job2 = null; this.running = false; this.progDone(); return; }
          if (r.value === 'tick') { if (Date.now() - t0 > 25) { this.running = true; return; } continue; }
          this.wait2 = r.value; this.running = !!r.value.sleep; return;
        }
      } catch (e) { this.job2 = null; this.running = false; this.wait2 = null; this.msgbox = null; if (e instanceof NErr || (e && e.name === 'EosError')) { this.err = e.message; } else if (e instanceof Ret) { /* handled */ } else throw e; }
    }
    progDone() {
      const p = this.pg('home'), r = this.lastRet, out = r === undefined ? (this.term.length ? '' : '0') : typeof r === 'string' ? '"' + r + '"' : Array.isArray(r) ? '{' + r.map((x) => fmtN(x)).join(',') + '}' : fmtN(r);
      if (this.pendingIn) { p.hist.push({ in: this.pendingIn, out: out || '' }); if (typeof r === 'number' || Array.isArray(r)) this.env.vars.set('Ans', r), this.env.vars.set('ans', r); this.pendingIn = null; }
      if (this.term.length) this.showTerm = true;
    }
    tick() {
      if (this.job2) {
        if (this.wait2 && this.wait2.sleep) { if (Date.now() < this.wait2.sleep) { this.render(); return true; } this.wait2 = null; }
        if (this.wait2) return false;
        this.step2(); this.render(); return !!this.job2 && !this.wait2;
      }
      return super.tick();
    }
    pg(name) { if (name === 'home') return this.scratch.pages[7]; return super.pg(name); }
    /* ---------- HOME and CAS ---------- */
    homeRun(p) {
      let t = p.ed.text.trim(); if (!t) { const h = p.hist[p.hist.length - 1]; if (!h) return; t = h.in; }
      const m = /^([A-Za-z_][A-Za-z0-9_]*)\s*(\(([\s\S]*)\))?$/.exec(t), prog = m && this.progs.get(m[1].toUpperCase());
      if (prog) {
        const args = m[3] !== undefined && m[3].trim() ? this.pplArgs(m[3]) : [];
        if (args.length !== prog.params.length) throw new NErr(prog.name + ' needs ' + prog.params.length + ' argument(s)');
        p.ed.text = ''; p.ed.pos = 0; this.pendingIn = t; this.startProg(prog, args); return;
      }
      p.ed.text = pplExpr(t.replace(/▶/g, '→')); p.ed.pos = p.ed.text.length;
      try { Nspire.prototype.calcRun.call(this, p, true); } catch (e) { p.ed.text = t; p.ed.pos = t.length; throw e; }
      const h = p.hist[p.hist.length - 1]; if (h) { h.in = t; const v = this.env.vars.get('ans'); if (v !== undefined) this.env.vars.set('Ans', v); }
    }
    pplArgs(s) { const out = []; let d = 0, cur = ''; for (const ch of s) { if ('([{'.includes(ch)) d++; if (')]}'.includes(ch)) d--; if (ch === ',' && !d) { out.push(cur); cur = ''; } else cur += ch; } if (cur.trim()) out.push(cur); return out.map((a) => this.pplEval(a, new Map())); }
    casRun(p, approx) {
      const t = p.ed.text; p.ed.text = t.replace(/\bint\(/g, '∫(').replace(/\bINT\(/g, '∫(');
      try { this.calcRun(p, approx); } catch (e) { p.ed.text = t; p.ed.pos = t.length; throw e; }
      const h = p.hist[p.hist.length - 1]; if (h && h.in !== t && !h.pending) h.in = t;
    }
    cpOut(s) { if (s === 'false') return '{}'; if (/ or /.test(s) || /^[A-Za-z]\w*=[^=]+$/.test(s)) return '{' + s.split(' or ').map((x) => x.replace(/^[A-Za-z]\w*=/, '')).join(',') + '}'; return s; }
    /* ---------- keys ---------- */
    key(k) {
      if (k === 'exe') k = 'enter'; if (k === 'esc') k = 'esc'; if (k === 'bksp') k = 'del'; if (k === 'T:  ') k = 'tab';
      if (this.msgbox !== null && this.msgbox !== undefined && this.wait2 && this.wait2.key) { this.msgbox = null; this.wait2 = null; this.step2(); return; }
      if (this.job2 && this.wait2 && this.wait2.input) { const w = this.wait2; if (!w.ed) w.ed = { text: w.input.def, pos: w.input.def.length, fresh: true }; if (k === 'enter') { const v = this.pplEval(w.ed.text || '0', new Map()); this.inputVal = v; this.wait2 = null; this.step2(); return; } if (k === 'esc' || k === 'on') { this.job2 = null; this.wait2 = null; this.running = false; this.err = 'Program interrupted'; return; } if (w.ed.fresh && this.keyText(k) !== null) { w.ed.text = ''; w.ed.pos = 0; } w.ed.fresh = false; this.edKey(w.ed, k); return; }
      if (this.job2 && this.wait2 && this.wait2.key) { this.wait2 = null; this.step2(); return; }
      if (this.job2) { if (k === 'on' || k === 'esc' || k === 'clear') { this.job2 = null; this.running = false; this.wait2 = null; this.err = 'Program interrupted'; } return; }
      if (this.rbox) { this.rbox = null; if (k === 'enter' || k === 'esc') return; }
      if (this.pop) { if (['home', 'cas', 'apps', 'symb', 'plot', 'num'].includes(k)) this.pop = null; else { const k2 = k === 'enter' ? 'exe' : k === 'esc' || k === 'clear' ? 'exit' : k.startsWith('T:') && /^[1-9]$/.test(k[2]) ? k[2] : k; return this.popKey(k2); } }
      if (this.showTerm && this.vw !== 'editor') { this.showTerm = false; if (['esc', 'enter', 'clear'].includes(k)) return; }
      if (/^sk[1-6]$/.test(k)) { const s = this.soft()[+k[2] - 1]; if (s && s[1]) s[1](); return; }
      switch (k) {
        case 'home': this.vw = 'home'; return;
        case 'cas': this.vw = 'cas'; this.scratch.cur = 0; return;
        case 'apps': this.vw = 'apps'; return;
        case 'symb': case 'plot': case 'num': if (this.vw === 'app' && this.app !== 'fun' && this.app !== 'stat' && k !== 'symb' && this.app !== 'solve') { /* only Function and Statistics have every view */ } this.openView(k); return;
        case 'prgm': this.vw = 'prgm'; return;
        case 'toolbox': return this.toolbox();
        case 'vars': return this.varsMenu();
        case 'help': this.rbox = { title: 'Help: ' + this.viewName(), lines: this.helpLines() }; return;
        case 'view': this.popX = 4; this.popupTree({ 'Home': () => { this.vw = 'home'; }, 'CAS': () => { this.vw = 'cas'; this.scratch.cur = 0; }, 'Apps library': () => { this.vw = 'apps'; }, 'Program catalog': () => { this.vw = 'prgm'; }, 'Symbolic view': () => this.openView('symb'), 'Plot view': () => this.openView('plot'), 'Numeric view': () => this.openView('num') }); return;
      }
      switch (this.vw) {
        case 'home': { const p = this.pg('home'); if (k === 'enter') return this.homeRun(p); if (k === 'clear') { if (p.ed.text) { p.ed.text = ''; p.ed.pos = 0; } else p.hist = []; return; } if (k === 'esc') { p.ed.text = ''; p.ed.pos = 0; p.sel = -1; return; } if (k === 'sto') { this.stoKey(p.ed, '▶', p); return; } if (k === 'xt') { this.ins(p.ed, 'X'); return; } return this.histKey(p, k); }
        case 'cas': { const p = this.pg('main'); if (k === 'enter' || k === 'approx') return this.casRun(p, k === 'approx'); if (k === 'clear') { if (p.ed.text) { p.ed.text = ''; p.ed.pos = 0; } else p.hist = []; return; } if (k === 'esc') { p.ed.text = ''; p.ed.pos = 0; p.sel = -1; return; } if (k === 'sto') { this.stoKey(p.ed, '→', p); return; } if (k === 'xt') { this.ins(p.ed, 'x'); return; } return this.histKey(p, k); }
        case 'apps': { const n = APPS.length; if (k === 'left') this.asel = (this.asel + n - 1) % n; else if (k === 'right') this.asel = (this.asel + 1) % n; else if (k === 'up') this.asel = Math.max(0, this.asel - 4); else if (k === 'down') this.asel = Math.min(n - 1, this.asel + 4); else if (k === 'enter') this.startApp(APPS[this.asel][0]); else if (k === 'esc') this.vw = 'home'; return; }
        case 'prgm': return this.prgmKey(k);
        case 'editor': return this.edKey2(k);
        case 'app': return this.appKey(k);
      }
    }
    stoKey(ed, sym, p) { if (!ed.text.trim() && p.hist.length) { ed.text = 'Ans'; ed.pos = 3; } this.ins(ed, sym); }
    ins(ed, t) { ed.text = ed.text.slice(0, ed.pos) + t + ed.text.slice(ed.pos); ed.pos += t.length; }
    histKey(p, k) {
      if (k === 'up') { p.sel = p.sel < 0 ? p.hist.length - 1 : Math.max(0, p.sel - 1); return; }
      if (k === 'down') { if (p.sel >= 0) p.sel = p.sel + 1 >= p.hist.length ? -1 : p.sel + 1; return; }
      if (k === 'copy' && p.sel >= 0) { this.ins(p.ed, p.hist[p.sel].out); p.sel = -1; return; }
      if (p.sel >= 0 && k === 'enter') return;
      if (p.sel >= 0) p.sel = -1;
      if (!p.ed.text && ['+', '-', '*', '/', '^', 'T:+', 'T:*', 'T:/', 'T:^', 'sto'].includes(k) && p.hist.length) { p.ed.text = 'Ans'; p.ed.pos = 3; }
      if (k === 'ans') { this.ins(p.ed, 'Ans'); return; }
      this.edKey(p.ed, k);
    }
    startApp(id) {
      if (id === 'prgm') { this.vw = 'prgm'; return; }
      if (id === 'par' || id === 'pol') { this.cvInit(id); this.app = id; this.vw = 'app'; this.sub = 'symb'; return; }
      this.app = id; this.vw = 'app'; this.sub = id === 'sheet' || id === 'stat' ? 'num' : id === 'geo' ? 'plot' : 'symb';
      this.scratch.cur = { fun: 2, stat: 3, sheet: 5, geo: 6, solve: 0 }[id];
    }
    openView(v) {
      if (this.vw !== 'app') this.vw = 'app';
      if (this.app === 'par' || this.app === 'pol') { this.sub = v; if (v === 'plot' && !this.cvCurves().length) { this.sub = 'symb'; this.err = 'Nothing to plot: enter and check a curve'; } return; }
      if (this.app === 'sheet' || this.app === 'geo') { this.sub = this.app === 'sheet' ? 'num' : 'plot'; return; }
      if (this.app === 'solve') { this.sub = v === 'plot' ? 'plot' : 'symb'; if (v === 'plot') this.solvePlot(); return; }
      this.sub = v;
      if (this.app === 'stat' && v === 'plot') this.statPlot();
      if (this.app === 'fun' && v === 'plot' && !this.live().length) { this.sub = 'symb'; this.err = 'No functions checked in Symb view'; }
    }
    statPlot() { const st = this.pg('stat'), dp = this.scratch.pages[4]; this.lsSync(st); dp.x = st.names[0]; dp.y = st.names[1]; dp.plot = 'scatter'; dp.reg = this.fit === 'Linear'; if (!this.statCol(0).length) { this.sub = 'num'; this.err = 'Enter data in C1 and C2'; } }
    solvePlot() { const s = this.nsv; this.nsVars(); if (!s.solveFor) { this.sub = 'symb'; this.err = 'Enter an equation first'; return; } const i = s.eq.text.indexOf('='); const gp = this.pg('graph'); this.solveFns = { L: s.eq.text.slice(0, i).trim(), R: s.eq.text.slice(i + 1).trim() }; }
    appKey(k) {
      const a = this.app, s = this.sub;
      if (a === 'par' || a === 'pol') return this.cvKey(k);
      if (k === 'esc' && s !== 'symb' && !(a === 'fun' && s === 'plot' && (this.pg('graph').trace || this.pg('graph').prompt))) { if (a === 'sheet' || a === 'geo') { this.vw = 'apps'; return; } this.sub = a === 'stat' ? 'num' : 'symb'; return; }
      if (a === 'fun') {
        if (s === 'symb') { if (k === 'esc' && !this.gt.ed) { this.vw = 'apps'; return; } const g = this.gt; g.view = null; g.pane = 'ed'; if (k === 'xt') k = 'T:X'; return this.gtKey(k); }
        if (s === 'plot') return this.work(() => this.graphKeyN(this.pg('graph'), k));
        if (s === 'numPrompt' || this.gt.prompt) { this.gtKey(k); if (!this.gt.prompt) this.sub = 'num'; return; }
        if (s === 'num') { const g = this.gt; if (k === 'down') g.top++; else if (k === 'up') g.top--; else if (k === 'right') g.tcol++; else if (k === 'left') g.tcol = Math.max(0, g.tcol - 1); return; }
      }
      if (a === 'solve') { if (k === 'esc') { this.vw = 'apps'; return; } if (k === 'xt') k = 'T:X'; return this.nsKey(k); }
      if (a === 'stat') { if (s === 'num') { if (k === 'esc') { this.vw = 'apps'; return; } return this.lsKey(this.pg('stat'), k); } if (s === 'symb') { if (k === 'esc') { this.sub = 'num'; return; } if (k === 'enter') this.fitMenu(); return; } return; }
      if (a === 'sheet') return this.lsKey(this.pg('sheet'), k);
      if (a === 'geo') return this.work(() => this.geoKey(this.pg('geo'), k));
    }
    fitMenu() { this.popX = 100; this.popup(['Linear', 'Quadratic', 'Cubic', 'Exponential', 'Logarithmic', 'Power'], (t) => { this.fit = t; }); }
    /* ---------- program catalog and editor ---------- */
    prgmKey(k) {
      const names = [...this.files.keys()];
      if (k === 'up') this.psel = Math.max(0, this.psel - 1); else if (k === 'down') this.psel = Math.min(names.length - 1, this.psel + 1);
      else if (k === 'enter') this.openEditor(names[this.psel]); else if (k === 'esc') this.vw = 'home';
    }
    openEditor(name) { if (!name) return; const t = this.files.get(name); this.ed2 = { name, text: t, pos: 0, top: 0 }; this.vw = 'editor'; }
    edLines() { return this.ed2.text.split('\n'); }
    edRC() { const before = this.ed2.text.slice(0, this.ed2.pos).split('\n'); return [before.length - 1, before[before.length - 1].length]; }
    edSetRC(r, c) { const L = this.edLines(); r = Math.max(0, Math.min(L.length - 1, r)); c = Math.min(c, L[r].length); this.ed2.pos = L.slice(0, r).reduce((s, l) => s + l.length + 1, 0) + c; }
    edKey2(k) {
      const e = this.ed2, [r, c] = this.edRC();
      if (k === 'esc') { this.saveEditor(); this.vw = 'prgm'; return; }
      if (k === 'up') return this.edSetRC(r - 1, c); if (k === 'down') return this.edSetRC(r + 1, c);
      if (k === 'left') { e.pos = Math.max(0, e.pos - 1); return; } if (k === 'right') { e.pos = Math.min(e.text.length, e.pos + 1); return; }
      if (k === 'home' || k === 'bol') return this.edSetRC(r, 0); if (k === 'eol') return this.edSetRC(r, 1e9);
      if (k === 'enter') { const ind = /^\s*/.exec(this.edLines()[r])[0]; this.ins(e, '\n' + ind); return; }
      if (k === 'del') { if (e.pos > 0) { e.text = e.text.slice(0, e.pos - 1) + e.text.slice(e.pos); e.pos--; } return; }
      if (k === 'clear') { const L = this.edLines(); L.splice(r, 1); e.text = L.join('\n'); this.edSetRC(r, 0); return; }
      if (k === 'tab') { this.ins(e, '  '); return; }
      if (k === 'sto') { this.ins(e, '▶'); return; }
      if (k === 'xt') { this.ins(e, 'X'); return; }
      const t = this.keyText(k); if (t !== null) this.ins(e, t);
    }
    saveEditor() { if (!this.ed2) return; this.files.set(this.ed2.name, this.ed2.text); const errs = this.compileAll(true); this.persist2(); return errs; }
    checkEditor() { this.files.set(this.ed2.name, this.ed2.text); try { pplParse(this.ed2.text); this.compileAll(true); this.persist2(); this.rbox = { title: 'Check', lines: [['OK', 'No errors in ' + this.ed2.name], ['Run', [...this.progs.values()].filter((p) => p.file === this.ed2.name).map((p) => p.name).join(', ') || '—']] }; } catch (e) { const m = /line (\d+)/.exec(e.message); if (m) this.edSetRC(+m[1] - 1, 0); throw e; } }
    tmpl(t, back = 0) { const e = this.ed2; this.ins(e, t); e.pos -= back; }
    newProgram() { let n = 1; while (this.files.has('Program' + n)) n++; const name = 'Program' + n; this.files.set(name, 'EXPORT ' + name.toUpperCase() + '()\nBEGIN\n  \nEND;\n'); this.openEditor(name); this.edSetRC(2, 2); }
    runFrom(name) { const ps = [...this.progs.values()].filter((p) => p.file === name); if (!ps.length) { this.err = 'Nothing exported in ' + name; return; } const go = (p) => { if (p.params.length) { this.vw = 'home'; const h = this.pg('home'); h.ed.text = p.name + '('; h.ed.pos = h.ed.text.length; return; } this.vw = 'home'; this.pendingIn = p.name; this.startProg(p, []); }; if (ps.length === 1) go(ps[0]); else this.popup(ps.map((p) => p.name + '(' + p.params.join(',') + ')'), (t, i) => go(ps[i])); }
    /* ---------- toolbox / vars ---------- */
    insHere(t) { const e = this.curEd(); if (e) this.ins(e, t); }
    curEd() { if (this.vw === 'home') return this.pg('home').ed; if (this.vw === 'cas') return this.pg('main').ed; if (this.vw === 'editor') return this.ed2; if (this.vw === 'app' && this.app === 'fun' && this.sub === 'symb') { if (!this.gt.ed) { const f = this.pg('graph').fns[this.gt.sel]; this.gt.ed = { text: f ? f.src : '', pos: f ? f.src.length : 0 }; } return this.gt.ed; } if (this.vw === 'app' && this.app === 'solve') return this.nsv.sel === 0 ? this.nsv.eq : this.nsv.ed || (this.nsv.ed = { text: '', pos: 0 }); return null; }
    toolbox() {
      const I = (t) => () => this.insHere(t), O = (arr) => Object.fromEntries(arr.map((t) => [t, I(t)]));
      const tree = {
        Math: { Numbers: O(['abs(', 'floor(', 'ceiling(', 'round(', 'IP(', 'FP(', 'max(', 'min(']), Arithmetic: O(['gcd(', 'lcm(', 'mod(', 'isPrime(', 'factorial(']), Trigonometry: O(['sin(', 'cos(', 'tan(', 'asin(', 'acos(', 'atan(']), Hyperbolic: O(['sinh(', 'cosh(', 'tanh(']), Probability: O(['nCr(', 'nPr(', 'rand(', 'randInt(']), List: O(['seq(', 'sum(', 'product(', 'mean(', 'median(', 'sortA(', 'sortD(', 'dim(', 'cumulativeSum(']), Calculus: O(['nDeriv(', 'nInt(']) },
        CAS: { Algebra: O(['simplify(', 'factor(', 'expand(', 'propFrac(', 'comDenom(']), Calculus: O(['diff(', 'int(', 'limit(', 'taylor(', 'Σ(']), Solve: O(['solve(', 'cSolve(', 'nSolve(', 'zeros(']), Complex: O(['re(', 'im(', 'conjg(', 'arg(', 'abs(']), Matrix: O(['det(', 'inv(', 'trn(']) },
        App: { Function: O(['F1(X)', 'F2(X)', 'nDeriv(', 'nInt(']), Statistics: O(['C1', 'C2', 'mean(C1)', 'median(C1)', 'stDevSamp(C1)']) },
        User: Object.fromEntries([...this.progs.values()].map((p) => [p.name + '(' + p.params.join(',') + ')', I(p.name + (p.params.length ? '(' : ''))]).concat([['(no programs yet)', () => {}]]).slice(0, this.progs.size || 1)),
        Catalog: O(['AND', 'OR', 'NOT', 'MOD', 'PRINT(', 'MSGBOX(', 'WAIT(', 'LOCAL ', 'RETURN ', 'IF  THEN  END;', 'FOR  FROM  TO  DO  END;', 'WHILE  DO  END;', 'REPEAT  UNTIL ;', '▶', ':=']),
      };
      this.popX = 4; this.popupTree(tree);
    }
    varsMenu() {
      const v = [...this.env.vars.entries()].filter(([n]) => !['ans', '__last'].includes(n)).slice(0, 30);
      const items = Object.fromEntries(v.map(([n, x]) => [n + ' = ' + (typeof x === 'number' ? fmtN(x, 6) : Array.isArray(x) ? '{…}' : String(x)).slice(0, 14), () => this.insHere(n)]));
      const pr = Object.fromEntries([...this.progs.values()].map((p) => [p.name + '(' + p.params.join(',') + ')', () => this.insHere(p.name + (p.params.length ? '(' : ''))]));
      this.popX = 4; this.popupTree(Object.assign({}, Object.keys(items).length ? { 'Home variables': items } : {}, Object.keys(pr).length ? { 'User programs': pr } : {}, { 'App: Function': { F1: () => this.insHere('F1(X)'), F2: () => this.insHere('F2(X)') } }));
    }
    cvInit(id) {
      this.cv = this.cv || {};
      if (this.cv[id]) return;
      const deg = this.env.angle === 'deg', rng = id === 'par' ? (deg ? { tmin: 0, tmax: 360, tstep: 4 } : { tmin: 0, tmax: 2 * Math.PI, tstep: 0.05 }) : (deg ? { tmin: 0, tmax: 360, tstep: 2 } : { tmin: 0, tmax: 2 * Math.PI, tstep: 0.03 });
      this.cv[id] = id === 'par' ? { id, v: 'T', rows: ['X1', 'Y1', 'X2', 'Y2', 'X3', 'Y3'], src: { X1: '3*SIN(2*T)', Y1: '2*COS(3*T)' }, off: {}, sel: 0, ed: null, rng, win: { xmin: -5, xmax: 5, ymin: -3.5, ymax: 3.5 }, trace: null, top: 0 }
        : { id, v: 'θ', rows: ['R1', 'R2', 'R3', 'R4'], src: { R1: '2*COS(3*θ)' }, off: {}, sel: 0, ed: null, rng, win: { xmin: -4, xmax: 4, ymin: -2.8, ymax: 2.8 }, trace: null, top: 0 };
    }
    cvEval(src, t) { const sv = this.env.angle; return this.env.ev(parseN(src), new Map([['t', t], ['θ', t]])); }
    cvCurves() {
      const A = this.cv[this.app], out = [], deg = () => this.env.angle === 'deg';
      if (A.id === 'par') for (const k of [1, 2, 3]) { const x = A.src['X' + k], y = A.src['Y' + k]; if (x && y && !A.off['X' + k] && !A.off['Y' + k]) out.push({ n: k, at: (t) => [this.cvEval(x, t), this.cvEval(y, t)] }); }
      else for (const k of [1, 2, 3, 4]) { const r = A.src['R' + k]; if (r && !A.off['R' + k]) out.push({ n: k, at: (t) => { const rr = this.cvEval(r, t), a = deg() ? t * Math.PI / 180 : t; return [rr * Math.cos(a), rr * Math.sin(a)]; } }); }
      return out;
    }
    cvZoom(z) { const A = this.cv[this.app], w = A.win, cx = (w.xmin + w.xmax) / 2, cy = (w.ymin + w.ymax) / 2; A.win = { xmin: cx - (cx - w.xmin) * z, xmax: cx + (w.xmax - cx) * z, ymin: cy - (cy - w.ymin) * z, ymax: cy + (w.ymax - cy) * z }; }
    cvRange() { const A = this.cv[this.app], nm = A.id === 'par' ? 'T' : 'θ', set = (key, lab) => () => { const t = fmtN(A.rng[key]); this.cvPrompt = { label: lab + '=', ed: { text: t, pos: t.length, fresh: true }, set: (v) => { if (key === 'tstep' && v <= 0) throw new NErr('Step must be > 0'); A.rng[key] = v; } }; }; this.popX = 160; this.popupTree({ [nm + ' min']: set('tmin', nm + 'min'), [nm + ' max']: set('tmax', nm + 'max'), [nm + ' step']: set('tstep', nm + 'step'), 'Default window': () => { A.win = A.id === 'par' ? { xmin: -5, xmax: 5, ymin: -3.5, ymax: 3.5 } : { xmin: -4, xmax: 4, ymin: -2.8, ymax: 2.8 }; } }); }
    cvKey(k) {
      const A = this.cv[this.app], s = this.sub;
      if (this.cvPrompt) { const P2 = this.cvPrompt; if (k === 'enter') { P2.set(this.pplEval(P2.ed.text || '0', new Map())); this.cvPrompt = null; return; } if (k === 'esc') { this.cvPrompt = null; return; } if (P2.ed.fresh && this.keyText(k) !== null) { P2.ed.text = ''; P2.ed.pos = 0; } P2.ed.fresh = false; this.edKey(P2.ed, k); return; }
      if (k === 'xt') k = 'T:' + A.v;
      if (s === 'symb') {
        if (A.ed) { if (k === 'enter' || k === 'up' || k === 'down') { const t = A.ed.text.trim(); if (t) this.cvEval(t, 1); A.src[A.rows[A.sel]] = t; A.ed = null; A.sel = k === 'up' ? Math.max(0, A.sel - 1) : Math.min(A.rows.length - 1, A.sel + 1); return; } if (k === 'esc') { A.ed = null; return; } this.edKey(A.ed, k); return; }
        if (k === 'up') A.sel = Math.max(0, A.sel - 1); else if (k === 'down') A.sel = Math.min(A.rows.length - 1, A.sel + 1);
        else if (k === 'enter') { const t = A.src[A.rows[A.sel]] || ''; A.ed = { text: t, pos: t.length }; }
        else if (k === 'del') A.src[A.rows[A.sel]] = '';
        else if (k === 'esc') this.vw = 'apps';
        else { const t = this.keyText(k); if (t !== null) { A.ed = { text: '', pos: 0 }; this.edKey(A.ed, k); } }
        return;
      }
      if (s === 'plot') {
        const C = this.cvCurves(), w = A.win;
        if (A.trace && (k === 'left' || k === 'right')) { A.trace.t = Math.max(A.rng.tmin, Math.min(A.rng.tmax, A.trace.t + (k === 'left' ? -1 : 1) * A.rng.tstep)); return; }
        if (A.trace && (k === 'up' || k === 'down')) { A.trace.ci = (A.trace.ci + 1) % Math.max(1, C.length); return; }
        if (['left', 'right', 'up', 'down'].includes(k)) { const dx = (w.xmax - w.xmin) / 8, dy = (w.ymax - w.ymin) / 8, m = { left: [-dx, 0], right: [dx, 0], up: [0, dy], down: [0, -dy] }[k]; A.win = { xmin: w.xmin + m[0], xmax: w.xmax + m[0], ymin: w.ymin + m[1], ymax: w.ymax + m[1] }; return; }
        if (k === '+' || k === 'T:+') return this.cvZoom(0.5); if (k === '-' || k === 'T:-') return this.cvZoom(2);
        if (k === 'esc') { if (A.trace) A.trace = null; else this.sub = 'symb'; }
        return;
      }
      if (s === 'num') { if (k === 'down') A.top++; else if (k === 'up') A.top = Math.max(0, A.top - 1); else if (k === 'esc') this.sub = 'symb'; }
    }
    cvDraw() {
      const A = this.cv[this.app], s = this.sub, cols = [[40, 90, 220], [210, 50, 60], [30, 150, 70], [170, 80, 200]];
      if (s === 'symb') {
        A.rows.forEach((r, i) => {
          const y = this.top + 2 + i * 20, sel = i === A.sel, f = A.src[r], col = cols[(+r.slice(1) - 1) % 4];
          if (sel) this.rect(0, y, this.W, 20, C.sel);
          this.rect(6, y + 4, 12, 12, C.ink); this.rect(7, y + 5, 10, 10, [255, 255, 255]); if (f && !A.off[r]) this.textAt(6, y + 1, '✓', [40, 100, 200]);
          this.sText(24, y + 7, r + '(' + A.v + ')=', col);
          if (sel && A.ed) this.drawEd(A.ed, 72, y + 2, this.W - 76); else if (f) this.textAt(72, y + 2, f.slice(0, 20), A.off[r] ? C.dim : C.ink);
          this.zone(0, y, 22, 20, () => { A.sel = i; A.off[r] = !A.off[r]; }); this.zone(22, y, this.W - 22, 20, () => { if (A.sel === i && !A.ed) this.cvKey('enter'); A.sel = i; });
        });
      } else if (s === 'plot') {
        const w = A.win, y0 = this.top, Hh = this.H - this.top, X = (x) => (x - w.xmin) / (w.xmax - w.xmin) * (this.W - 1), Y = (y) => y0 + Hh - 1 - (y - w.ymin) / (w.ymax - w.ymin) * (Hh - 1);
        const ax = Math.round(X(0)), ay = Math.round(Y(0)); if (ay >= y0 && ay < y0 + Hh) this.rect(0, ay, this.W, 1, [120, 120, 130]); if (ax >= 0 && ax < this.W) this.rect(ax, y0, 1, Hh, [120, 120, 130]);
        const n = Math.min(6000, Math.ceil((A.rng.tmax - A.rng.tmin) / A.rng.tstep));
        this.cvCurves().forEach((c) => { const col = cols[(c.n - 1) % 4]; let prev = null; for (let i = 0; i <= n; i++) { const t = Math.min(A.rng.tmax, A.rng.tmin + i * A.rng.tstep); let p; try { p = c.at(t); } catch (e) { p = null; } if (!p || !isFinite(p[0]) || !isFinite(p[1])) { prev = null; continue; } const q = [X(p[0]), Y(p[1])]; if (prev) { const m = Math.ceil(Math.max(Math.abs(q[0] - prev[0]), Math.abs(q[1] - prev[1]), 1)); if (m < 400) for (let j = 0; j <= m; j++) { const xx = Math.round(prev[0] + (q[0] - prev[0]) * j / m), yy = Math.round(prev[1] + (q[1] - prev[1]) * j / m); if (yy >= y0 && yy < y0 + Hh) { this.px(xx, yy, col); this.px(xx + 1, yy, col); } } } prev = q; } });
        const C2 = this.cvCurves();
        if (A.trace && C2.length) { const c = C2[A.trace.ci % C2.length]; let p = [NaN, NaN]; try { p = c.at(A.trace.t); } catch (e) { /* */ } const px = Math.round(X(p[0])), py = Math.round(Y(p[1])); for (let d = -5; d <= 5; d++) { this.px(px + d, py, [0, 0, 0]); if (py + d >= y0) this.px(px, py + d, [0, 0, 0]); } this.rect(0, this.H - 13, this.W, 13, [255, 255, 255]); this.sText(4, this.H - 10, (A.v + ':' + fmtN(A.trace.t, 5) + '  X:' + fmtN(p[0], 5) + '  Y:' + fmtN(p[1], 5)).slice(0, 52), C.ink); }
      } else {
        const C2 = this.cvCurves(), heads = [A.v].concat(A.id === 'par' ? (C2[0] ? ['X' + C2[0].n, 'Y' + C2[0].n] : []) : C2.slice(0, 2).map((c) => 'R' + c.n)), cw = Math.floor(this.W / heads.length);
        this.rect(0, this.top, this.W, 18, [228, 233, 243]); heads.forEach((h, j) => this.textAt(j * cw + 4, this.top + 2, h, C.ink));
        for (let r = 0; r < Math.floor((this.H - this.top - 20) / 18); r++) {
          const t = A.rng.tmin + (A.top + r) * A.rng.tstep, vals = [t];
          if (A.id === 'par' && C2[0]) { let p = [NaN, NaN]; try { p = C2[0].at(t); } catch (e) { /* */ } vals.push(p[0], p[1]); }
          if (A.id === 'pol') C2.slice(0, 2).forEach((c) => { let v = NaN; try { v = this.cvEval(A.src['R' + c.n], t); } catch (e) { /* */ } vals.push(v); });
          vals.forEach((v, j) => { const s2 = isFinite(v) ? fmtN(+v.toPrecision(7), 7) : '—'; this.textAt(j * cw + cw - 4 - Math.min(s2.length, Math.floor(cw / 12)) * 12, this.top + 20 + r * 18, s2.slice(0, Math.floor(cw / 12)), C.ink); });
        }
      }
      if (this.cvPrompt) { const y = this.H - 24; this.rect(0, y, this.W, 24, [245, 247, 250]); this.drawEd(this.cvPrompt.ed, 4, y + 4, this.W - 8, this.cvPrompt.label); }
    }
    viewName() { if (this.vw === 'home') return 'Home'; if (this.vw === 'cas') return 'CAS'; if (this.vw === 'apps') return 'Application Library'; if (this.vw === 'prgm') return 'Program Catalog'; if (this.vw === 'editor') return 'Program ' + this.ed2.name; const a = APPS.find((x) => x[0] === this.app)[1]; return a + ' ' + ({ symb: 'Symbolic View', plot: 'Plot', num: 'Numeric View', numPrompt: 'Numeric View' }[this.sub] || ''); }
    helpLines() { return { home: [['Enter', 'numeric answers'], ['▶', 'Sto▶ stores: 5▶A'], ['Run', 'HYPOT(3,4) runs a program']], cas: [['solve', 'solve(x^2=4,x) → {-2,2}'], ['diff', 'diff(sin(x),x)'], ['int', 'int(x^2,x,0,3)']], editor: [['Check', 'finds syntax errors'], ['Tmplt', 'inserts IF/FOR/WHILE…'], ['Esc', 'saves and closes']] }[this.vw] || [['Symb', 'definitions'], ['Plot', 'graph, Menu: Zoom/Trace/Fcn'], ['Num', 'table / data']]; }
    /* ---------- soft-menu buttons ---------- */
    soft() {
      const gp = this.pg('graph'), live = this.live();
      switch (this.vw) {
        case 'home': { const p = this.pg('home'); return [['Sto ▶', () => this.stoKey(p.ed, '▶', p)], ['Ans', () => this.ins(p.ed, 'Ans')], p.sel >= 0 ? ['Copy', () => this.histKey(p, 'copy')] : ['', null], ['Vars', () => this.varsMenu()], ['Tools', () => this.toolbox()], ['Clear', () => { p.hist = []; p.ed.text = ''; p.ed.pos = 0; }]]; }
        case 'cas': { const p = this.pg('main'); return [['Sto ▶', () => this.stoKey(p.ed, '→', p)], ['simplify', () => this.ins(p.ed, 'simplify(')], ['≈', () => this.casRun(p, true)], ['Tools', () => this.toolbox()], p.sel >= 0 ? ['Copy', () => this.histKey(p, 'copy')] : ['', null], ['Clear', () => { p.hist = []; }]]; }
        case 'apps': return [['Start', () => this.startApp(APPS[this.asel][0])], ['', null], ['', null], ['', null], ['Home', () => { this.vw = 'home'; }], ['CAS', () => { this.vw = 'cas'; this.scratch.cur = 0; }]];
        case 'prgm': return [['Edit', () => this.openEditor([...this.files.keys()][this.psel])], ['New', () => this.newProgram()], ['Run', () => this.runFrom([...this.files.keys()][this.psel])], ['Delete', () => { const n = [...this.files.keys()][this.psel]; if (n) { this.files.delete(n); this.compileAll(true); this.persist2(); this.psel = 0; } }], ['', null], ['Home', () => { this.vw = 'home'; }]];
        case 'editor': return [['Check', () => this.checkEditor()], ['Tmplt', () => { this.popX = 40; this.popupTree({ 'IF THEN END': () => this.tmpl('IF  THEN\n  \nEND;', 13), 'IF THEN ELSE END': () => this.tmpl('IF  THEN\n  \nELSE\n  \nEND;', 24), 'FOR FROM TO DO': () => this.tmpl('FOR k FROM 1 TO 10 DO\n  \nEND;', 6), 'WHILE DO END': () => this.tmpl('WHILE  DO\n  \nEND;', 13), 'REPEAT UNTIL': () => this.tmpl('REPEAT\n  \nUNTIL ;', 9), 'CASE': () => this.tmpl('CASE\n  IF  THEN  END;\n  DEFAULT  \nEND;', 25), 'LOCAL': () => this.tmpl('LOCAL ;', 1), 'RETURN': () => this.tmpl('RETURN ;', 1), 'PRINT': () => this.tmpl('PRINT();', 2), 'EXPORT name()': () => this.tmpl('EXPORT NAME()\nBEGIN\n  \nEND;', 0) }); }], ['Tools', () => this.toolbox()], ['Run', () => { const errs = this.saveEditor(); if (errs && errs.length) throw new NErr(errs[0]); this.runFrom(this.ed2.name); }], ['', null], ['Close', () => { this.saveEditor(); this.vw = 'prgm'; }]];
        case 'app': {
          if (this.app === 'fun') {
            if (this.sub === 'symb') return [['Edit', () => this.gtKey('enter')], ['✓', () => this.gtToggle(this.gt.sel)], ['X', () => { if (!this.gt.ed) this.gtKey('enter'); this.ins(this.gt.ed, 'X'); }], ['Plot', () => this.openView('plot')], ['Num', () => this.openView('num')], ['Delete', () => { gp.fns[this.gt.sel] = undefined; }]];
            if (this.sub === 'plot') {
              const W = (f) => () => this.work(f);
              return [['Zoom', () => { this.popX = 4; this.popupTree({ 'Zoom In': W(() => this.zoomN(gp, 0.5)), 'Zoom Out': W(() => this.zoomN(gp, 2)), 'Decimal': W(() => Object.assign(gp.win, { Xmin: -15.9, Xmax: 15.9, Ymin: -10.9, Ymax: 10.9 })), 'Trig': W(() => Object.assign(gp.win, { Xmin: -2 * Math.PI, Xmax: 2 * Math.PI, Ymin: -3, Ymax: 3 })), 'Autoscale': W(() => this.zoomFit(gp)), 'Square': W(() => { const a = this.gArea(), ppu = a.w / (gp.win.Xmax - gp.win.Xmin), cy = (gp.win.Ymin + gp.win.Ymax) / 2, half = a.h / ppu / 2; gp.win.Ymin = cy - half; gp.win.Ymax = cy + half; }) }); }],
                ['Trace', () => { gp.trace = gp.trace ? null : live.length ? { fi: live[0], x: (gp.win.Xmin + gp.win.Xmax) / 2 } : null; }, !!gp.trace],
                ['Go To', () => { if (!gp.trace && live.length) gp.trace = { fi: live[0], x: 0 }; this.gt.prompt = null; this.work(() => { gp.prompt = { label: 'X=', ed: { text: '', pos: 0 }, set: (v) => { gp.trace.x = v; } }; }); }],
                ['Fcn', () => { const an = (kind) => () => { const go = (fi) => this.work(() => this.analyze(gp, kind, fi)); if (kind === 'isct') return live.length < 2 ? (this.err = 'Need two functions') : this.work(() => this.analyze(gp, 'isct', live[0], live[1])); if (live.length === 1) return go(live[0]); this.popup(live.map((i) => 'F' + (i + 1) + '(X)=' + gp.fns[i].src), (t, j) => go(live[j])); }; this.popX = 120; this.popupTree({ Root: an('zero'), Intersection: an('isct'), Slope: () => { if (live.length) gp.trace = { fi: live[0], x: gp.trace ? gp.trace.x : 0, deriv: true }; }, 'Signed area': an('int'), Extremum: { Maximum: an('max'), Minimum: an('min') }, 'Clear marks': () => { gp.marks = []; } }); }],
                ['Symb', () => this.openView('symb')], ['Num', () => this.openView('num')]];
            }
            return [['Zoom +', () => { this.gt.step /= 2; }], ['Zoom −', () => { this.gt.step *= 2; }], ['Start', () => { this.work(() => { this.gt.prompt = { fresh: true, label: 'Start=', ed: { text: String(this.gt.start), pos: String(this.gt.start).length }, set: (v) => { this.gt.start = v; this.gt.top = 0; } }; }); this.sub = 'numPrompt'; }], ['Step', () => { this.gt.prompt = { fresh: true, label: 'Step=', ed: { text: String(this.gt.step), pos: String(this.gt.step).length }, set: (v) => { if (v) this.gt.step = v; } }; this.sub = 'numPrompt'; }], ['Symb', () => this.openView('symb')], ['Plot', () => this.openView('plot')]];
          }
          if (this.app === 'par' || this.app === 'pol') { const A = this.cv[this.app], s2 = this.sub; if (s2 === 'symb') return [['Edit', () => this.cvKey('enter')], ['✓', () => { A.off[A.rows[A.sel]] = !A.off[A.rows[A.sel]]; }], [A.v, () => { if (!A.ed) this.cvKey('enter'); this.ins(A.ed, A.v); }], ['Range', () => this.cvRange()], ['Plot', () => this.openView('plot')], ['Num', () => this.openView('num')]]; if (s2 === 'plot') return [['Zoom +', () => this.cvZoom(0.5)], ['Zoom −', () => this.cvZoom(2)], ['Trace', () => { A.trace = A.trace ? null : { ci: 0, t: A.rng.tmin }; }, !!A.trace], ['Range', () => this.cvRange()], ['Symb', () => this.openView('symb')], ['Num', () => this.openView('num')]]; return [['', null], ['', null], ['', null], ['Range', () => this.cvRange()], ['Symb', () => this.openView('symb')], ['Plot', () => this.openView('plot')]]; }
          if (this.app === 'solve') return [['Solve', () => this.nsSolve()], ['Next var', () => { const s = this.nsv; this.nsVars(); if (s.order.length) { const i = s.order.indexOf(s.solveFor); s.solveFor = s.order[(i + 1) % s.order.length]; } }], ['', null], ['', null], ['', null], ['Apps', () => { this.vw = 'apps'; }]];
          if (this.app === 'stat') {
            if (this.sub === 'num') return [['Edit', () => this.lsKey(this.pg('stat'), 'enter')], ['Stats', () => { const st = this.pg('stat'); st.c = 0; this.twoVar(); }], ['1-Var', () => this.oneVar()], ['Fit', () => this.regress(this.fit)], ['Symb', () => this.openView('symb')], ['Plot', () => this.openView('plot')]];
            if (this.sub === 'symb') return [['Fit', () => this.fitMenu()], ['', null], ['', null], ['', null], ['Num', () => this.openView('num')], ['Plot', () => this.openView('plot')]];
            return [['Fit', () => this.regress(this.fit)], ['', null], ['', null], ['', null], ['Symb', () => this.openView('symb')], ['Num', () => this.openView('num')]];
          }
          if (this.app === 'sheet') return [['Edit', () => this.lsKey(this.pg('sheet'), 'enter')], ['Menu', () => this.menuLs(this.pg('sheet'))], ['', null], ['', null], ['', null], ['Apps', () => { this.vw = 'apps'; }]];
          if (this.app === 'geo') return [['Tools', () => this.work(() => this.geoKey(this.pg('geo'), 'menu'))], ['Clear', () => { this.pg('geo').cab = null; }], ['', null], ['', null], ['', null], ['Apps', () => { this.vw = 'apps'; }]];
        }
      }
      return [];
    }
    /* ---------- touch ---------- */
    pointer(kind, x, y) {
      if (!this.power) return false;
      if (kind !== 'down') { if (this.geoDrag) { const r = this.work(() => Nspire.prototype.pointer.call(this, kind, x, y)); if (kind === 'up') this.geoDrag = false; this.render(); return r; } return false; }
      if (this.job2 && this.wait2 && this.wait2.key) { this.key('enter'); this.render(); return true; }
      return super.pointer(kind, x, y);
    }
    /* ---------- render ---------- */
    render() {
      if (!this.prime) return;
      this.clear(); this._z = [];
      if (!this.power) return;
      const W = this.W, H = this.H;
      this.rect(0, 0, W, TB, C.title);
      this.sText(4, 6, this.viewName().slice(0, 34), C.titleInk);
      this.sText(W - 66, 6, (this.env.angle === 'deg' ? '∡°' : 'RAD').replace('∡', '') + (this.shift ? (this.shift === 'alpha' ? ' a' : ' ⇧') : '') + (this.job2 ? ' RUN' : ''), C.titleInk);
      this.zone(W - 70, 0, 70, TB, () => { this.env.angle = this.env.angle === 'deg' ? 'rad' : 'deg'; });
      this.work(() => this.drawBody());
      this.drawSoft();
      if (this.showTerm && this.vw !== 'editor') this.drawTerm();
      if (this.msgbox !== null && this.msgbox !== undefined && this.job2) this.drawMsgbox();
      if (this.job2 && this.wait2 && this.wait2.input) { const w = this.wait2, x = 20, y = 70, wd = this.W - 40; if (!w.ed) w.ed = { text: w.input.def, pos: w.input.def.length, fresh: true }; this.rect(x - 2, y - 2, wd + 4, 78, [60, 70, 90]); this.rect(x, y, wd, 74, [252, 252, 255]); this.rect(x, y, wd, 16, C.title); this.sText(x + 6, y + 5, w.input.title.slice(0, 44), C.titleInk); this.view(y, y + 74, () => this.drawEd(w.ed, x + 8, y + 26, wd - 16, w.input.label)); this.btn(x + wd - 60, y + 52, 52, 18, 'OK', true, () => this.key('enter')); this.btn(x + wd - 120, y + 52, 52, 18, 'Cancel', false, () => this.key('esc')); }
      if (this.rbox) this.drawRbox(H - SB);
      if (this.pop) this.view(TB, H - SB, () => this.drawPopup());
      if (this.err) { this.zone(0, 0, W, H, () => { this.err = null; }); this.view(0, H, () => this.nbox(['Error', this.err.slice(0, 38), this.err.slice(38, 76), 'OK'])); }
    }
    drawBody() {
      switch (this.vw) {
        case 'home': return this.drawHist(this.pg('home'));
        case 'cas': return this.drawHist(this.pg('main'));
        case 'apps': return this.drawApps();
        case 'prgm': return this.drawPrgm();
        case 'editor': return this.drawEditor();
        case 'app': return this.drawAppBody();
      }
    }
    drawHist(p) {
      this.rect(0, this.top, this.W, this.H - this.top, [255, 255, 255]);
      const ey = this.H - 20, rows = [];
      p.hist.forEach((h, i) => { rows.push({ s: h.in, i, r: false }); rows.push({ s: h.out, i, r: true }); });
      const lh = 15, n = Math.floor((ey - this.top - 2) / lh), vis = rows.slice(-n);
      vis.forEach((rw, j) => {
        const y = this.top + 2 + j * lh, sel = p.sel === rw.i;
        if (sel) this.rect(0, y - 1, this.W, lh, C.sel);
        if (rw.r && j < vis.length - 1 && (j === 0 || vis[j - 1].i === rw.i)) this.rect(4, y + lh - 1, this.W - 8, 1, [226, 230, 238]);
        const s = rw.s, fits = s.length * 12 <= this.W - 8;
        if (fits) this.textAt(rw.r ? this.W - 4 - s.length * 12 : 4, y, s, rw.r ? C.ink : [40, 48, 70]);
        else { const t = s.length * 6 <= this.W - 8 ? s : (rw.r ? '…' + s.slice(-(Math.floor((this.W - 8) / 6) - 1)) : s.slice(0, Math.floor((this.W - 8) / 6) - 1) + '…'); this.sText(rw.r ? this.W - 4 - t.length * 6 : 4, y + 4, t, C.ink); }
        this.zone(0, y - 1, this.W, lh, () => { p.sel = rw.i; });
      });
      this.rect(0, ey - 3, this.W, 1, [180, 188, 204]);
      this.drawEd(p.ed, 4, ey, this.W - 8);
      if (p.loading) this.sText(this.W - 90, ey - 12, 'Loading CAS…', C.dim);
      this.zone(0, ey - 3, this.W, 20, () => { p.sel = -1; });
    }
    drawApps() {
      this.rect(0, this.top, this.W, this.H - this.top, [236, 240, 248]);
      APPS.forEach(([id, name, col], i) => {
        const x = -4 + (i % 4) * 78, y = this.top + 6 + Math.floor(i / 4) * 96, sel = i === this.asel;
        if (sel) this.rect(x + 11, y - 3, 70, 90, [255, 206, 70]);
        this.rect(x + 14, y, 64, 58, col);
        const Wc = [255, 255, 255];
        if (id === 'fun') { for (let t = -24; t <= 24; t++) this.rect(x + 46 + t, y + 30 - Math.round(16 * Math.sin(t / 8)), 2, 2, Wc); }
        if (id === 'solve') this.textAt(x + 22, y + 20, 'x=?', Wc);
        if (id === 'stat') for (let k = 0; k < 9; k++) this.rect(x + 22 + k * 6, y + 46 - k * 4 - (k % 3) * 3, 3, 3, Wc);
        if (id === 'sheet') { for (let r = 0; r < 4; r++) this.rect(x + 20, y + 10 + r * 12, 52, 1, Wc); for (let c = 0; c < 4; c++) this.rect(x + 20 + c * 17, y + 10, 1, 36, Wc); }
        if (id === 'geo') { this.line(x + 24, y + 48, x + 46, y + 10, Wc, 2); this.line(x + 46, y + 10, x + 68, y + 48, Wc, 2); this.line(x + 24, y + 48, x + 68, y + 48, Wc, 2); }
        if (id === 'prgm') this.textAt(x + 22, y + 20, '{;}', Wc);
        if (id === 'par') { for (let a = 0; a < 120; a++) { const t = a / 120 * 6.283; this.rect(x + 46 + 22 * Math.sin(2 * t), y + 29 + 18 * Math.cos(3 * t), 2, 2, Wc); } }
        if (id === 'pol') { for (let a = 0; a < 160; a++) { const t = a / 160 * 6.283, r = 22 * Math.cos(3 * t); this.rect(x + 46 + r * Math.cos(t), y + 29 + r * Math.sin(t), 2, 2, Wc); } }
        const nm = name.split(' ')[0]; this.sText(x + 46 - nm.length * 3, y + 64, nm, C.ink);
        this.zone(x + 11, y - 3, 70, 90, () => { if (this.asel === i) this.startApp(id); this.asel = i; });
      });
    }
    drawPrgm() {
      const names = [...this.files.keys()];
      this.rect(0, this.top, this.W, this.H - this.top, [255, 255, 255]);
      if (!names.length) this.sText(10, this.top + 10, 'No programs. Tap New.', C.dim);
      names.forEach((n, i) => {
        const y = this.top + 4 + i * 22, sel = i === this.psel, ps = [...this.progs.values()].filter((p) => p.file === n).map((p) => p.name + '(' + p.params.join(',') + ')').join(' ');
        if (sel) this.rect(0, y - 2, this.W, 22, C.sel);
        this.textAt(8, y, n, C.ink); this.sText(130, y + 4, ps.slice(0, 31), C.dim);
        this.zone(0, y - 2, this.W, 22, () => { if (this.psel === i) this.openEditor(n); this.psel = i; });
      });
    }
    drawEditor() {
      const e = this.ed2, L = this.edLines(), [r, c] = this.edRC(), lh = 10, rows = Math.floor((this.H - this.top - 2) / lh), cols = Math.floor((this.W - 26) / 6);
      if (r < e.top) e.top = r; if (r >= e.top + rows) e.top = r - rows + 1;
      this.rect(0, this.top, this.W, this.H - this.top, [255, 255, 255]); this.rect(0, this.top, 20, this.H - this.top, [236, 240, 248]);
      for (let j = 0; j < rows && e.top + j < L.length; j++) {
        const ln = e.top + j, y = this.top + 2 + j * lh, text = L[ln], off = ln === r ? Math.max(0, c - cols + 2) : 0, vis = text.slice(off, off + cols);
        this.sText(2, y + 1, String(ln + 1).padStart(3).slice(-3), C.dim);
        let x = 24; const toks = vis.match(/"[^"]*"?|[A-Za-z_][A-Za-z0-9_]*|\s+|./g) || [];
        for (const t of toks) { const col = t[0] === '"' ? C.str : KWS.includes(t.toUpperCase()) && /^[A-Z]+$/.test(t) ? C.kw : this.progs.has(t.toUpperCase()) ? C.fn : C.ink; this.sText(x, y + 1, t, col); x += t.length * 6; }
        if (ln === r) this.rect(24 + (c - off) * 6 - 1, y, 1, 9, C.ink);
        this.zone(20, y, this.W - 20, lh, (xx) => this.edSetRC(ln, Math.max(0, Math.round((xx - 24) / 6)) + off));
      }
    }
    drawAppBody() {
      const a = this.app, s = this.sub, gp = this.pg('graph');
      this.rect(0, this.top, this.W, this.H - this.top, [255, 255, 255]);
      if (a === 'fun' && s === 'symb') {
        const g = this.gt, rh = 20, n = Math.floor((this.H - this.top - 2) / rh), first = Math.max(0, Math.min(g.sel - n + 1, 10 - n));
        for (let j = 0; j < n && first + j < 10; j++) {
          const i = first + j, y = this.top + 2 + j * rh, f = gp.fns[i], sel = i === g.sel;
          if (sel) this.rect(0, y, this.W, rh, C.sel);
          this.rect(6, y + 4, 12, 12, C.ink); this.rect(7, y + 5, 10, 10, [255, 255, 255]); if (f && !f.off) this.textAt(6, y + 1, '✓', [40, 100, 200]);
          this.sText(24, y + 7, 'F' + ((i + 1) % 10) + '(X)=', C.fn);
          if (sel && g.ed) this.drawEd(g.ed, 72, y + 2, this.W - 76); else if (f) this.textAt(72, y + 2, f.src.slice(0, 20), f.off ? C.dim : C.ink);
          this.zone(0, y, 22, rh, () => { g.sel = i; this.gtToggle(i); });
          this.zone(22, y, this.W - 22, rh, () => { if (g.sel === i && !g.ed) this.gtKey('enter'); g.sel = i; });
        }
        return;
      }
      if (a === 'fun' && s === 'plot') { this.drawGraphN(gp); this.zone(0, this.top, this.W, this.H - this.top, (x) => { if (gp.trace) this.work(() => { const sv = this.win; this.win = gp.win; gp.trace.x = this.fromPxX(x); this.win = sv; }); }); return; }
      if (a === 'fun' && (s === 'num' || s === 'numPrompt')) { this.drawTable(this.top, this.H); if (this.gt.prompt) { const y = this.H - 24; this.rect(0, y, this.W, 24, [245, 247, 250]); this.drawEd(this.gt.prompt.ed, 4, y + 4, this.W - 8, this.gt.prompt.label); } return; }
      if (a === 'par' || a === 'pol') return this.cvDraw();
      if (a === 'solve') { this.drawNS(); return; }
      if (a === 'stat' && s === 'num') return this.drawLs(this.pg('stat'));
      if (a === 'stat' && s === 'symb') { this.textAt(10, this.top + 10, 'S1: C1  C2', C.ink); this.textAt(10, this.top + 34, 'Fit: ' + this.fit, [40, 100, 200]); this.sText(10, this.top + 60, 'EXE or Fit changes the fit type', C.dim); this.zone(0, this.top + 30, this.W, 22, () => this.fitMenu()); return; }
      if (a === 'stat' && s === 'plot') return this.drawData(this.scratch.pages[4]);
      if (a === 'sheet') return this.drawLs(this.pg('sheet'));
      if (a === 'geo') { this.drawGeo(this.pg('geo')); this.zone(0, this.top, this.W, this.H - this.top, (x, y) => { if (this.work(() => Nspire.prototype.pointer.call(this, 'down', x, y))) this.geoDrag = true; }); }
    }
    drawSoft() {
      const y = this.H - SB, S = this.soft(), w = Math.floor(this.W / 6);
      this.rect(0, y, this.W, SB, [150, 160, 180]);
      for (let i = 0; i < 6; i++) { const it = S[i]; if (!it || !it[0]) { this.rect(i * w + 1, y + 2, w - 2, SB - 3, [196, 204, 220]); continue; } this.btn(i * w + 1, y + 2, w - 2, SB - 3, it[0], !!it[2], () => it[1] && it[1]()); }
    }
    drawTerm() { const y0 = TB, h = this.H - TB - SB; this.rect(0, y0, this.W, h, [255, 255, 255]); this.sText(4, y0 + 3, 'Terminal — any key returns', C.dim); this.term.slice(-Math.floor((h - 14) / 14)).forEach((l, i) => this.textAt(4, y0 + 14 + i * 14, String(l).slice(0, 26), C.ink)); this.zone(0, 0, this.W, this.H, () => { this.showTerm = false; }); }
    drawMsgbox() { const w = 260, x = (this.W - w) / 2, y = 80; this.rect(x - 2, y - 2, w + 4, 64, [60, 70, 90]); this.rect(x, y, w, 60, [252, 252, 255]); this.textAt(x + 8, y + 12, this.msgbox.slice(0, 20), C.ink); this.btn(x + w - 60, y + 36, 52, 18, 'OK', true, () => this.key('enter')); }
    drawRbox(wb) { const t = this.top; this.top = TB; try { super.drawRbox(wb); } finally { this.top = t; } }
    /* ---------- persistence ---------- */
    persist() { this.persist2(); }
    persist2() { store.set('museum.prime.files', [...this.files]); }
    restore2() { const f = store.get('museum.prime.files'); if (Array.isArray(f) && f.length) this.files = new Map(f); }
  }
  HPPrime.pplParse = pplParse; HPPrime.pplExpr = pplExpr; HPPrime.APPS = APPS;
  if (isNode) module.exports = { HPPrime }; else root.HPPrime = HPPrime;
})(typeof self !== 'undefined' ? self : this);
