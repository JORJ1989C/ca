/* ClassPad-style Program app for the CP-400 (written for this museum).
   ClassPad program text is translated line by line into the HP PPL interpreter of engine-prime.js:
   Local, If/Then/Else/IfEnd, For 1⇒k To n [Step s]/Next, While/WhileEnd, Do/LpWhile, Break, Return,
   expr⇒var (or →), Print, Message, Wait, ClrText, and ' comments. Statements may be joined with ':'.
   Programs take parameters, run from the Program app or by name in Main (sumsq(10)), and are saved in this browser. */
(function (root) {
  const isNode = typeof module !== 'undefined' && module.exports;
  const ClassPad = isNode ? require('./engine-classpad.js').ClassPad : root.ClassPad;
  const HPPrime = isNode ? require('./engine-prime.js').HPPrime : root.HPPrime;
  const Nspire = isNode ? require('./engine-nspire.js').Nspire : root.Nspire;
  const { NErr, fmtN } = Nspire;
  const P = ClassPad.prototype, H = HPPrime.prototype;
  const store = { get(k) { try { const v = root.localStorage && root.localStorage.getItem(k); return v ? JSON.parse(v) : null; } catch (e) { return null; } }, set(k, v) { try { if (root.localStorage) root.localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* ignore */ } } };
  for (const m of ['pplEval', 'runProg', 'pplBlock', 'pplStmt']) P[m] = H[m];
  const SAMPLES = [
    ['sumsq', 'n', "' sum of squares 1..n\nLocal s,k\n0⇒s\nFor 1⇒k To n\n  s+k^2⇒s\nNext\nPrint \"sum=\"+s\nReturn s"],
    ['collatz', 'n', "Local c\n0⇒c\nWhile n>1\n  If mod(n,2)=0\n  Then\n    n/2⇒n\n  Else\n    3n+1⇒n\n  IfEnd\n  c+1⇒c\nWhileEnd\nReturn c"],
    ['countdown', 'n', "Do\n  Print n\n  n-1⇒n\nLpWhile n>0\nMessage \"Liftoff!\""],
  ];
  /* ClassPad text → PPL */
  function toPPL(name, params, src) {
    const out = [], split = (line) => { const parts = []; let cur = '', q = false; for (const ch of line) { if (ch === '"') q = !q; if (ch === ':' && !q) { parts.push(cur); cur = ''; } else cur += ch; } parts.push(cur); return parts; };
    src.split('\n').forEach((raw, ln) => {
      for (let st of split(raw)) {
        st = st.trim(); if (!st || st.startsWith("'")) { out.push(''); continue; }
        let m;
        const arrow = (t) => t.replace(/⇒|→|=>/g, '⇒');
        st = arrow(st);
        if ((m = /^Local\s+(.+)$/i.exec(st))) out.push('LOCAL ' + m[1] + ';');
        else if ((m = /^If\s+(.+)$/i.exec(st))) out.push('IF ' + m[1] + ' THEN');
        else if (/^Then$/i.test(st)) out.push('');
        else if (/^Else$/i.test(st)) out.push('ELSE');
        else if (/^IfEnd$/i.test(st)) out.push('END;');
        else if ((m = /^For\s+(.+?)⇒\s*([A-Za-zθ]\w*)\s+To\s+(.+?)(?:\s+Step\s+(.+))?$/i.exec(st))) { const neg = m[4] && /^\s*-/.test(m[4]); out.push('FOR ' + m[2] + ' FROM ' + m[1] + (neg ? ' DOWNTO ' : ' TO ') + m[3] + (m[4] ? ' STEP ' + (neg ? m[4].replace(/^\s*-/, '') : m[4]) : '') + ' DO'); }
        else if (/^Next$/i.test(st)) out.push('END;');
        else if ((m = /^While\s+(.+)$/i.exec(st))) out.push('WHILE ' + m[1] + ' DO');
        else if (/^WhileEnd$/i.test(st)) out.push('END;');
        else if (/^Do$/i.test(st)) out.push('REPEAT');
        else if ((m = /^LpWhile\s+(.+)$/i.exec(st))) out.push('UNTIL NOT(' + m[1] + ');');
        else if (/^Break$/i.test(st)) out.push('BREAK;');
        else if ((m = /^Return(?:\s+(.+))?$/i.exec(st))) out.push('RETURN ' + (m[1] || '0') + ';');
        else if ((m = /^Print\s+(.+)$/i.exec(st))) out.push('PRINT(' + m[1] + ');');
        else if ((m = /^Message\s+(.+)$/i.exec(st))) out.push('PRINT(' + m[1] + ');');
        else if ((m = /^Wait(?:\s+(.+))?$/i.exec(st))) out.push('');
        else if (/^ClrText$/i.test(st)) out.push('PRINT();');
        else if (/^Input\b/i.test(st)) throw new NErr('Line ' + (ln + 1) + ': Input — give the value as a parameter instead');
        else if ((m = /^(.+)⇒\s*([A-Za-zθ]\w*)$/.exec(st))) out.push(m[2] + ':=' + m[1] + ';');
        else out.push(st + ';');
      }
    });
    const ps = params.split(',').map((x) => x.trim()).filter(Boolean);
    return 'EXPORT ' + name + '(' + ps.join(',') + ')\nBEGIN\n' + out.join('\n') + '\nEND;\n';
  }
  ClassPad.toPPL = toPPL;
  P.cpInitProg = function () {
    if (this.cpf) return;
    const saved = store.get('museum.classpad.programs');
    this.cpf = new Map(Array.isArray(saved) && saved.length ? saved : SAMPLES.map(([n, p, s]) => [n, { params: p, src: s }]));
    this.pa = { view: 'list', sel: 0, ed: null, out: [], ret: undefined, prompt: null };
    this.cpCompile();
  };
  P.cpCompile = function (only) {
    this.cpProgs = new Map(); let err = null;
    for (const [n, f] of this.cpf) { try { const r = HPPrime.pplParse(toPPL(n, f.params, f.src)); r.progs.forEach((p) => this.cpProgs.set(n.toUpperCase(), Object.assign(p, { params: p.params.map((q) => q.toLowerCase()) }))); } catch (e) { if (only === n) err = e; } }
    if (err) throw new NErr(String(err.message).replace(/line (\d+)/, (m, k) => 'line ' + Math.max(1, k - 2)));
  };
  P.cpSave = function () { store.set('museum.classpad.programs', [...this.cpf]); };
  P.userCall = function (f, args) {
    this.cpInitProg(); const p = this.cpProgs.get(String(f).toUpperCase()); if (!p) return undefined;
    if (args.length !== p.params.length) throw new NErr(f + ' needs ' + p.params.length + ' parameter(s)');
    return this.cpRunSync(p, args);
  };
  P.cpRunSync = function (p, args) {
    this.term = this.term || []; this.ops2 = 0;
    const g = this.runProg(p, args); let r, n = 0;
    for (r = g.next(); !r.done; r = g.next()) if (++n > 20000) throw new NErr('Stopped: too many steps (endless loop?)');
    return r.value;
  };
  P.cpRun = function (name, argText) {
    const p = this.cpProgs.get(name.toUpperCase()); if (!p) throw new NErr('Fix the program first (Check)');
    const args = argText && argText.trim() ? argText.split(',').map((a) => this.pplEval(a, new Map())) : [];
    if (args.length !== p.params.length) throw new NErr(name + ' needs ' + p.params.length + ' parameter(s): ' + p.params.join(','));
    this.term = []; const r = this.cpRunSync(p, args);
    this.pa.out = this.term.slice(); this.pa.ret = r; this.pa.view = 'out'; this.pa.ran = name + '(' + (argText || '') + ')';
  };
  /* ---------- keys ---------- */
  P.progKey = function (k) {
    this.cpInitProg(); const A = this.pa, names = [...this.cpf.keys()];
    if (A.prompt) { if (k === 'enter') { const t = A.prompt.ed.text; const f = A.prompt.then; A.prompt = null; return f(t); } if (k === 'esc') { A.prompt = null; return; } return this.edKey(A.prompt.ed, k); }
    if (A.view === 'list') {
      if (k === 'up') A.sel = Math.max(0, A.sel - 1); else if (k === 'down') A.sel = Math.min(names.length - 1, A.sel + 1);
      else if (k === 'enter') this.cpEdit(names[A.sel]);
      return;
    }
    if (A.view === 'out') { if (k === 'esc' || k === 'enter') A.view = 'list'; return; }
    if (A.view === 'edit') {
      const e = A.ed, L = () => e.text.split('\n'), rc = () => { const b = e.text.slice(0, e.pos).split('\n'); return [b.length - 1, b[b.length - 1].length]; }, set = (r, c) => { const l = L(); r = Math.max(0, Math.min(l.length - 1, r)); c = Math.min(c, l[r].length); e.pos = l.slice(0, r).reduce((s, x) => s + x.length + 1, 0) + c; };
      const [r, c] = rc();
      if (k === 'esc') { this.cpStore(); A.view = 'list'; return; }
      if (k === 'up') return set(r - 1, c); if (k === 'down') return set(r + 1, c);
      if (k === 'left') { e.pos = Math.max(0, e.pos - 1); return; } if (k === 'right') { e.pos = Math.min(e.text.length, e.pos + 1); return; }
      if (k === 'enter') { const ind = /^\s*/.exec(L()[r])[0]; e.text = e.text.slice(0, e.pos) + '\n' + ind + e.text.slice(e.pos); e.pos += 1 + ind.length; return; }
      if (k === 'del') { if (e.pos > 0) { e.text = e.text.slice(0, e.pos - 1) + e.text.slice(e.pos); e.pos--; } return; }
      if (k === 'tab') { e.text = e.text.slice(0, e.pos) + '  ' + e.text.slice(e.pos); e.pos += 2; return; }
      const t = this.keyText(k); if (t !== null) { const tt = t === '→' ? '⇒' : t; e.text = e.text.slice(0, e.pos) + tt + e.text.slice(e.pos); e.pos += tt.length; }
    }
  };
  P.cpEdit = function (name) { const f = this.cpf.get(name); if (!f) return; this.pa.ed = { name, text: f.src, pos: 0, top: 0 }; this.pa.view = 'edit'; };
  P.cpStore = function () { const A = this.pa; if (!A.ed) return; const f = this.cpf.get(A.ed.name); f.src = A.ed.text; this.cpSave(); this.cpCompile(); };
  P.cpAskRun = function (name) {
    const f = this.cpf.get(name); if (!f) return;
    this.cpCompile(name);
    if (!f.params.trim()) return this.cpRun(name, '');
    this.pa.prompt = { label: name + '(' + f.params + '): ', ed: { text: '', pos: 0 }, then: (t) => this.cpRun(name, t) };
  };
  /* ---------- hooks ---------- */
  ClassPad.APPS.push(['prog', 'Program', [200, 70, 120]]);
  const key0 = P.key;
  P.key = function (k) {
    if (this.prime || this.app !== 'prog' || this.pop || this.rbox) return key0.call(this, k);
    const k2 = k === 'exe' ? 'enter' : k === 'clear' ? 'esc' : k === 'bksp' ? 'del' : k === 'T:  ' ? 'tab' : k;
    if (['cpmenu', 'cpset', 'kbd', 'resize', 'swap', 'menu'].includes(k2)) return key0.call(this, k);
    this.cpInitProg(); return this.progKey(k2);
  };
  const tb0 = P.toolBar;
  P.toolBar = function () {
    if (this.app !== 'prog') return tb0.call(this);
    this.cpInitProg(); const A = this.pa, names = [...this.cpf.keys()], cur = A.view === 'edit' ? A.ed.name : names[A.sel];
    if (A.view === 'edit') return [['Run', () => { this.cpStore(); this.cpAskRun(cur); }], ['Check', () => { this.cpStore(); this.cpCompile(cur); this.rbox = { title: 'Check', lines: [['OK', 'no errors in ' + cur]] }; }], ['Close', () => { this.cpStore(); A.view = 'list'; }]];
    if (A.view === 'out') return [['Back', () => { A.view = 'list'; }], ['Edit', () => this.cpEdit(A.ran.split('(')[0])]];
    return [['Run', () => this.cpAskRun(cur)], ['Edit', () => this.cpEdit(cur)], ['New', () => { this.popX = 4; A.prompt = { label: 'Name: ', ed: { text: '', pos: 0 }, then: (n) => { n = n.trim().replace(/\W/g, ''); if (!n) return; if (!/^[A-Za-z]/.test(n)) throw new NErr('Name must start with a letter'); A.prompt = { label: 'Parameters: ', ed: { text: '', pos: 0 }, then: (p) => { this.cpf.set(n, { params: p.replace(/\s/g, ''), src: "' " + n + '\nReturn 0' }); this.cpSave(); this.cpCompile(); A.sel = [...this.cpf.keys()].indexOf(n); this.cpEdit(n); } }; } }; }], ['Delete', () => { if (cur) { this.cpf.delete(cur); this.cpSave(); this.cpCompile(); A.sel = 0; } }]];
  };
  const mb0 = P.menuBar;
  P.menuBar = function () {
    if (this.app !== 'prog') return mb0.call(this);
    this.cpInitProg(); const A = this.pa;
    const ins = (t) => () => { if (A.view !== 'edit') return; const e = A.ed; e.text = e.text.slice(0, e.pos) + t + e.text.slice(e.pos); e.pos += t.length; };
    return [['Edit', { 'Parameters…': () => { const n = A.view === 'edit' ? A.ed.name : [...this.cpf.keys()][A.sel]; const f = this.cpf.get(n); if (!f) return; A.prompt = { label: 'Parameters: ', ed: { text: f.params, pos: f.params.length }, then: (p) => { f.params = p.replace(/\s/g, ''); this.cpSave(); this.cpCompile(); } }; } }],
      ['Ctrl', { If: ins('If \nThen\n  \nIfEnd'), 'If…Else': ins('If \nThen\n  \nElse\n  \nIfEnd'), For: ins('For 1⇒k To 10\n  \nNext'), While: ins('While \n  \nWhileEnd'), 'Do…LpWhile': ins('Do\n  \nLpWhile '), Break: ins('Break'), Return: ins('Return ') }],
      ['I/O', { Print: ins('Print '), Message: ins('Message "'), ClrText: ins('ClrText'), Local: ins('Local '), '⇒': ins('⇒') }]];
  };
  P.drawProg = function () {
    this.cpInitProg(); const A = this.pa, ink = [16, 24, 48], dim = [110, 118, 136], kw = [20, 80, 200];
    this.rect(0, this.top, this.W, this.H - this.top, [255, 255, 255]);
    if (A.view === 'list') {
      [...this.cpf.entries()].forEach(([n, f], i) => {
        const y = this.top + 6 + i * 24, sel = i === A.sel; if (sel) this.rect(0, y - 3, this.W, 24, [206, 224, 252]);
        this.textAt(10, y, n, ink); this.sText(10 + n.length * 12 + 8, y + 4, '(' + f.params + ')', dim);
        this.zone(0, y - 3, this.W, 24, () => { if (A.sel === i) this.cpEdit(n); A.sel = i; });
      });
      if (!this.cpf.size) this.sText(10, this.top + 10, 'No programs — tap New', dim);
    } else if (A.view === 'edit') {
      const e = A.ed, L = e.text.split('\n'), b = e.text.slice(0, e.pos).split('\n'), r = b.length - 1, c = b[r].length, lh = 11, rows = Math.floor((this.H - this.top - 16) / lh), cols = Math.floor((this.W - 26) / 6);
      this.rect(0, this.top, this.W, 14, [236, 240, 248]); this.sText(4, this.top + 4, ('Program ' + e.name + '(' + this.cpf.get(e.name).params + ')').slice(0, 50), ink);
      if (r < e.top) e.top = r; if (r >= e.top + rows) e.top = r - rows + 1;
      for (let j = 0; j < rows && e.top + j < L.length; j++) {
        const ln = e.top + j, y = this.top + 16 + j * lh, off = ln === r ? Math.max(0, c - cols + 2) : 0, vis = L[ln].slice(off, off + cols);
        this.sText(2, y + 1, String(ln + 1).padStart(3), dim);
        let x = 24; for (const t of vis.match(/"[^"]*"?|[A-Za-z]+|\s+|./g) || []) { const isK = /^(Local|If|Then|Else|IfEnd|For|To|Step|Next|While|WhileEnd|Do|LpWhile|Break|Return|Print|Message|ClrText|Wait)$/.test(t); this.sText(x, y + 1, t, t[0] === '"' ? [30, 130, 60] : t[0] === "'" ? dim : isK ? kw : ink); x += t.length * 6; }
        if (ln === r) this.rect(24 + (c - off) * 6 - 1, y, 1, 9, ink);
        this.zone(20, y, this.W - 20, lh, (xx) => { const l = e.text.split('\n'); const col = Math.min(l[ln].length, Math.max(0, Math.round((xx - 24) / 6)) + off); e.pos = l.slice(0, ln).reduce((s, q) => s + q.length + 1, 0) + col; });
      }
    } else {
      this.textAt(6, this.top + 6, A.ran, kw);
      A.out.slice(-12).forEach((l, i) => this.textAt(6, this.top + 28 + i * 18, String(l).slice(0, 25), ink));
      const y = this.top + 30 + Math.min(12, A.out.length) * 18; if (A.ret !== undefined) this.textAt(6, y, ('Return: ' + (typeof A.ret === 'number' ? fmtN(A.ret) : Array.isArray(A.ret) ? '{' + A.ret.map((x) => fmtN(x)).join(',') + '}' : '"' + A.ret + '"')).slice(0, 25), [30, 120, 60]);
    }
    if (A.prompt) { const y = this.H - 26; this.rect(0, y, this.W, 26, [245, 247, 250]); this.rect(0, y, this.W, 1, [150, 160, 182]); this.drawEd(A.prompt.ed, 4, y + 5, this.W - 8, A.prompt.label); }
  };
  const cr0 = P.calcRun;
  P.calcRun = function (p, approx) {
    if (!this.prime) { this.cpInitProg(); const raw = p.cpRaw !== undefined ? p.cpRaw : p.ed.text; const hit = [...this.cpProgs.keys()].some((n) => new RegExp('\\b' + n + '\\s*\\(', 'i').test(raw)); if (hit) { const n0 = p.hist.length; Nspire.prototype.calcRun.call(this, p, approx); if (p.hist.length > n0) p.hist[p.hist.length - 1].in = raw; p.cpRaw = undefined; return; } }
    return cr0.call(this, p, approx);
  };
  const da0 = P.drawApp;
  P.drawApp = function () { if (this.app === 'prog' && !this.prime) return this.drawProg(); return da0.call(this); };
  const dm0 = P.drawMenuApp;
  P.drawMenuApp = function () {
    dm0.call(this);
    const i = ClassPad.APPS.findIndex((a) => a[0] === 'prog'), cx = 10 + (i % 3) * 102, cy = this.top + 12 + Math.floor(i / 3) * 112;
    this.textAt(cx + 28, cy + 22, '{;}', [255, 255, 255]);
  };
  if (isNode) module.exports = { ClassPad }; else root.ClassPad = ClassPad;
})(typeof self !== 'undefined' ? self : this);
