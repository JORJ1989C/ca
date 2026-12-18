/* Original firmware for the four-line "MultiView" scientific simulator
   (TI-30XS / TI-34 MultiView class), built on the EOS engine:
   4 lines × 16 characters with entry/answer history on screen, n/d and U n/d
   fractions with a toggle key, variables x y z t a b c d, math and number menus,
   lists L1–L3 in a data editor, 1-Var / 2-Var statistics with quartiles, and a
   function table. */
(function (root) {
  const isNode = typeof module !== 'undefined' && module.exports;
  const { Eos } = isNode ? require('./engine-eos.js') : root;
  const M = isNode ? require('./sci-math.js') : root.SciMath;
  const { Frac } = isNode ? require('./fraction.js') : root.FracLib;
  const fail = Eos.fail, isF = (v) => v instanceof Frac, num = (v) => (isF(v) ? v.toNumber() : v);
  const W = 16;

  function quart(sorted, w) {   // TI-style: median of halves; w = weights expanded
    const a = sorted, n = a.length;
    const med = (b) => (b.length % 2 ? b[(b.length - 1) / 2] : (b[b.length / 2 - 1] + b[b.length / 2]) / 2);
    const lo = a.slice(0, Math.floor(n / 2)), hi = a.slice(Math.ceil(n / 2));
    return { min: a[0], q1: n > 1 ? med(lo) : NaN, med: med(a), q3: n > 1 ? med(hi) : NaN, max: a[n - 1] };
  }

  class Mv extends Eos {
    static VARS = ['x', 'y', 'z', 't', 'a', 'b', 'c', 'd'];
    constructor() { super(); this.fsepText = '/'; this.lists = [[], [], []]; this.table = { f: null, start: 0, step: 1 }; this.dec = 'FLOAT'; }
    clearAll() { super.clearAll(); this.view2 = null; this.pane = null; }
    /* values as text */
    fmtText(v) {
      if (isF(v) && this.view !== 'dec') {
        const m = v.mixed(), s = v.n < 0n ? '-' : '';
        return this.view === 'improper' || m.whole === 0n ? s + (m.whole * m.den + m.num) + '/' + m.den : s + m.whole + 'u' + m.num + '/' + m.den;
      }
      if (this.view === 'dms' && !isF(v)) return M.dmsParts(num(v));
      const f = M.format(num(v), { digits: 10, mode: this.notation, fix: this.fix });
      return f.mant + (f.exp !== null ? 'E' + f.exp : '');
    }
    key(k) {
      switch (k) {
        case 'nd': return this.ins_({ t: 'fsep' });
        case 'toggle': return this.press('fd');
        case 'mode': this.menu = { kind: 'mvmode', rows: [['DEG', 'RAD'], ['NORM', 'SCI', 'ENG'], ['FLOAT', '0', '1', '2', '3', '4', '5', '6', '7', '8', '9']], sel: [this.angle === 'RAD' ? 1 : 0, ['FLO', 'SCI', 'ENG'].indexOf(this.notation), this.fix === null ? 0 : this.fix + 1], row: 0 }; return;
        case 'data': this.pane = { kind: 'lists', col: 0, row: 0, buf: '' }; return;
        case 'stat': this.menu = { kind: 'statm', rows: [['1-Var Stats', '2-Var Stats', 'StatVars']], sel: [0], row: 0 }; return;
        case 'table': this.pane = { kind: 'tdef', toks: this.table.f ? this.table.f.slice() : [], step: 0, buf: '' }; return;
      }
      return super.key(k);
    }
    menuExt(m, s) {
      if (m.kind === 'mvmode') {
        if (m.row === 0) this.angle = s ? 'RAD' : 'DEG';
        else if (m.row === 1) this.notation = ['FLO', 'SCI', 'ENG'][s];
        else this.fix = s === 0 ? null : s - 1;
        return;
      }
      if (m.kind === 'statm') {
        if (s === 2) { if (!this.statRes) fail('STAT'); this.pane = { kind: 'statres', top: 0 }; return; }
        this.pane = { kind: 'statset', two: s === 1, row: 0, sel: s === 1 ? [0, 1, 0] : [0, 0] }; return;
      }
    }
    press(k) {
      if (this.pane && this.power && !this.err && !this.menu) {
        try { return this.paneKey(k); } catch (e) { if (e instanceof Eos.EosError || e instanceof M.SciError) { this.err = e instanceof Eos.EosError ? e.message : 'DOMAIN'; this.pane = null; return; } throw e; }
      }
      return super.press(k);
    }
    /* ---- panes: list editor, stat setup/results, table ---- */
    paneKey(k) {
      const p = this.pane;
      if (p.kind === 'lists') {
        const L = this.lists[p.col];
        const commit = () => { if (p.buf !== '') { const v = Number(p.buf.replace('−', '-')); if (!isFinite(v)) fail('SYNTAX'); L[p.row] = v; p.buf = ''; } };
        if (/^[0-9]$/.test(k) || k === '.') { p.buf += k; return; }
        if (k === 'neg') { p.buf = p.buf.startsWith('−') ? p.buf.slice(1) : '−' + p.buf; return; }
        if (k === '=' || k === 'down') { commit(); p.row = Math.min(Math.min(41, L.length), p.row + 1); return; }
        if (k === 'up') { commit(); p.row = Math.max(0, p.row - 1); return; }
        if (k === 'left' || k === 'right') { commit(); p.col = (p.col + (k === 'right' ? 1 : 2)) % 3; p.row = Math.min(p.row, this.lists[p.col].length); return; }
        if (k === 'del') { if (p.buf) p.buf = p.buf.slice(0, -1); else if (p.row < L.length) L.splice(p.row, 1); return; }
        if (k === 'clear' && p.buf) { p.buf = ''; return; }
        commit(); this.pane = null; if (k !== 'data') this.press(k); return;
      }
      if (p.kind === 'statset') {
        const rows = p.two ? 4 : 3;           // DATA / FRQ / CALC  or xDATA / yDATA / FRQ / CALC
        const opts = p.two ? [3, 3, 4] : [3, 4];
        if (k === 'up') p.row = Math.max(0, p.row - 1);
        else if (k === 'down') p.row = Math.min(rows - 1, p.row + 1);
        else if (k === 'left' && p.row < rows - 1) p.sel[p.row] = Math.max(0, p.sel[p.row] - 1);
        else if (k === 'right' && p.row < rows - 1) p.sel[p.row] = Math.min(opts[p.row] - 1, p.sel[p.row] + 1);
        else if (k === '=' && p.row === rows - 1) this.calcStats(p);
        else if (k === 'clear' || k === 'stat') this.pane = null;
        return;
      }
      if (p.kind === 'statres') {
        if (k === 'down') p.top = Math.min(this.statRes.length - 1, p.top + 1);
        else if (k === 'up') p.top = Math.max(0, p.top - 1);
        else if (k === '=') { const [lab, val] = this.statRes[p.top]; this.pane = null; this.ins_({ t: 'sv', label: lab, val }); }
        else { this.pane = null; if (k !== 'clear') this.press(k); }
        return;
      }
      if (p.kind === 'tdef') {
        if (p.step === 0) {
          if (k === '=') { if (!p.toks.length) return; this.table.f = p.toks; p.step = 1; p.buf = ''; return; }
          if (k === 'clear') { if (p.toks.length) p.toks = []; else this.pane = null; return; }
          if (k === 'del') { p.toks.pop(); return; }
          // reuse token insertion of the main entry line
          const save = [this.toks, this.cur, this.shown];
          this.toks = p.toks; this.cur = p.toks.length; this.shown = false;
          super.key(k);
          p.toks = this.toks; [this.toks, this.cur, this.shown] = save;
          return;
        }
        if (/^[0-9]$/.test(k) || k === '.') { p.buf += k; return; }
        if (k === 'neg') { p.buf = p.buf.startsWith('-') ? p.buf.slice(1) : '-' + p.buf; return; }
        if (k === 'del') { p.buf = p.buf.slice(0, -1); return; }
        if (k === '=' || k === 'down') {
          const v = p.buf === '' ? (p.step === 1 ? this.table.start : this.table.step) : Number(p.buf); if (!isFinite(v)) fail('SYNTAX');
          if (p.step === 1) { this.table.start = v; p.step = 2; p.buf = ''; return; }
          if (p.step === 2) { if (v === 0) fail('DOMAIN'); this.table.step = v; this.pane = { kind: 'tview', top: 0, row: 0 }; return; }
        }
        if (k === 'clear') this.pane = null;
        return;
      }
      if (p.kind === 'tview') {
        if (k === 'down') { if (p.row < 2) p.row++; else p.top++; return; }
        if (k === 'up') { if (p.row > 0) p.row--; else p.top--; return; }
        if (k === 'table') { this.pane = { kind: 'tdef', toks: this.table.f.slice(), step: 0, buf: '' }; return; }
        this.pane = null; if (k !== 'clear') this.press(k);
      }
    }
    tableY(x) {
      this.xBind = x;
      try { return this.fmtText(this.evaluate(this.table.f)); } catch (e) { return 'Error'; } finally { this.xBind = undefined; }
    }
    calcStats(p) {
      const L = this.lists;
      const pick = (i) => L[i];
      const xs = pick(p.sel[0]);
      const ys = p.two ? pick(p.sel[1]) : null;
      const fsel = p.two ? p.sel[2] : p.sel[1];
      const fr = fsel === 0 ? null : pick(fsel - 1);
      if (!xs.length) fail('STAT');
      const st = new M.Stats();
      const flat = [];
      xs.forEach((x, i) => {
        const f = fr ? fr[i] : 1;
        if (f === undefined || !Number.isInteger(f) || f < 0) fail('FREQUENCY');
        const y = ys ? ys[i] : null; if (ys && y === undefined) fail('DIM MISMATCH');
        st.add(x, f, y); for (let j = 0; j < f; j++) flat.push(x);
      });
      const v = st.vars(), q = quart(flat.sort((a, b) => a - b));
      const res = [['n', v.n], ['ẋ', v.mx], ['Sx', v.Sx], ['σx', v.sx], ['Σx', v.sumx], ['Σx²', v.sumx2]];
      if (p.two) res.push(['ȳ', v.my], ['Sy', v.Sy], ['σy', v.sy], ['Σy', v.sumy], ['Σy²', v.sumy2], ['Σxy', v.sumxy], ['r', v.r], ['a', v.b], ['b', v.a]);
      else res.push(['minX', q.min], ['Q1', q.q1], ['Med', q.med], ['Q3', q.q3], ['maxX', q.max]);
      this.statRes = res.filter(([, x]) => !Number.isNaN(x));
      this.stats = st; this.stat = p.two ? '2' : '1';
      this.pane = { kind: 'statres', top: 0 };
    }
    /* ---- display: 4 lines ---- */
    display() {
      if (!this.power) return { off: true, lines: ['', '', '', ''], inv: [], ann: [] };
      const ann = [];
      if (this.angle === 'RAD') ann.push('RAD'); else ann.push('DEG');
      if (this.fix !== null) ann.push('FIX');
      if (this.notation !== 'FLO') ann.push(this.notation);
      if (this.hypOn) ann.push('HYP');
      if (this.K) ann.push('K');
      const inv = [];
      const out = (lines) => ({ lines: lines.concat(['', '', '', '']).slice(0, 4).map((l) => (typeof l === 'string' ? { text: l.slice(0, W), align: 'left' } : { ...l, text: l.text.slice(-W) })), inv, ann });
      const R = (text) => ({ text, align: 'right' });
      if (this.err) return out(['', 'ERROR:', this.err, 'CLEAR to go back']);
      if (this.prompt) { const p = this.prompt, nm = p.names[p.i]; return out([this.text(), '', nm + '?', R(p.buf !== '' ? p.buf : this.fmtText(this.vars[nm] ?? 0))]); }
      if (this.menu) {
        const m = this.menu, lines = [];
        const first = Math.max(0, Math.min(m.row, m.rows.length - 4));
        for (let r = first; r < Math.min(m.rows.length, first + 4); r++) {
          const items = m.rows[r];
          // single-row long menus become a vertical list
          if (m.rows.length === 1 && items.length > 1 && items.join(' ').length > W) {
            const top = Math.max(0, Math.min(m.sel[0] - 1, items.length - 4));
            for (let j = top; j < Math.min(items.length, top + 4); j++) { if (j === m.sel[0]) inv.push([lines.length, 0, Math.min(W, items[j].length + 2)]); lines.push((j + 1) + ':' + items[j]); }
            break;
          }
          let line = '', x = 0;
          items.forEach((it, j) => { if (x + it.length > W) return; if (j === m.sel[r]) inv.push([lines.length, x, it.length]); line += it + ' '; x += it.length + 1; });
          lines.push(line.trimEnd());
        }
        return out(lines);
      }
      const p = this.pane;
      if (p) {
        if (p.kind === 'lists') {
          const lines = ['  L1    L2    L3 '], rows = 2, top = Math.max(0, p.row - rows + 1);
          for (let r = top; r < top + rows; r++) {
            let line = '';
            for (let c = 0; c < 3; c++) {
              const v = this.lists[c][r];
              let cell = v === undefined ? (r === this.lists[c].length ? '------' : '') : this.fmtTextShort(v);
              cell = cell.slice(0, 5).padStart(5); if (c === p.col && r === p.row) inv.push([lines.length, c * 6, 5]);
              line += cell + ' ';
            }
            lines.push(line);
          }
          const cv = this.lists[p.col][p.row];
          lines.push(`L${p.col + 1}(${p.row + 1})=` + (p.buf ? p.buf.replace('−', '-') : cv === undefined ? '' : this.fmtText(cv)));
          return out(lines);
        }
        if (p.kind === 'statset') {
          const names = ['L1', 'L2', 'L3'], fn = ['ONE', 'L1', 'L2', 'L3'];
          const rowsDef = p.two ? [['xDATA:', names], ['yDATA:', names], ['FRQ:', fn], ['CALC', []]] : [['DATA:', names], ['FRQ:', fn], ['CALC', []]];
          const first = Math.max(0, Math.min(p.row - 3, rowsDef.length - 4));
          const lines = rowsDef.slice(first, first + 4).map(([lab, op], i) => {
            const r = i + first; let s = lab, x = lab.length;
            if (!op.length && r === p.row) inv.push([i, 0, lab.length]);
            op.forEach((o, j) => { if (j === p.sel[r]) inv.push([i, x, o.length]); s += o + ' '; x += o.length + 1; });
            return s;
          });
          return out(lines);
        }
        if (p.kind === 'statres') {
          const lines = this.statRes.slice(p.top, p.top + 4).map(([lab, v]) => lab + '=' + this.fmtText(v));
          inv.push([0, 0, this.statRes[p.top][0].length]);
          return out(lines);
        }
        if (p.kind === 'tdef') {
          if (p.step === 0) { const save = this.toks; this.toks = p.toks; const t = 'f(x)=' + this.text(); this.toks = save; return out([t, '', 'Enter f(x), then', '= for Start/Step']); }
          return out(['f(x)=' + this.text(this.table.f), (p.step === 1 ? 'Start=' + (p.buf || this.table.start) : 'Step=' + (p.buf || this.table.step)), p.step === 1 ? '' : 'Start=' + this.table.start, 'Auto']);
        }
        if (p.kind === 'tview') {
          const lines = [' x      f(x)'];
          for (let r = 0; r < 3; r++) {
            const x = M.clean(this.table.start + (p.top + r) * this.table.step);
            const xs = this.fmtTextShort(x).padEnd(7);
            if (r === p.row) inv.push([r + 1, 0, 6]);
            lines.push(xs + this.tableY(x).slice(0, 9));
          }
          return out(lines);
        }
      }
      // history view
      const hist = [];
      for (const h of this.history.slice(-4)) { const sv = this.view; this.view = h.view; hist.push(this.text(h.toks), R(this.fmtText(h.result))); this.view = sv; }
      let lines;
      if (this.shown) {
        if (this.hIdx >= 0) { lines = hist.slice(Math.max(0, (this.hIdx - (this.history.length - Math.min(4, this.history.length))) * 2 - 2)); }
        else lines = hist.slice(-4);
        const lastRes = lines[lines.length - 1];
        if (lastRes && this.result !== null) lines[lines.length - 1] = R(this.fmtText(this.result));
      } else {
        const t = this.text(), before = this.text(this.toks.slice(0, this.cur)).length;
        const off = Math.max(0, before - W + 1);
        lines = hist.slice(-3).concat([t.slice(off, off + W)]);
        const col = before - off;
        if (col < W) inv.push([Math.min(3, lines.length - 1), col, 1]);
      }
      while (lines.length < 4) lines.unshift('');
      return out(lines.slice(-4));
    }
    fmtTextShort(v) { const s = this.fmtText(v); return s.length > 5 ? Number(num(v)).toPrecision(3).replace(/\.?0+(e|$)/, '$1') : s; }
  }
  if (isNode) module.exports = { Mv }; else root.Mv = Mv;
})(typeof self !== 'undefined' ? self : this);
