/* HP 39gII-style apps, part 2: Parametric, Polar and Inference (written for this museum).
   Parametric: X1(T)/Y1(T) … X3/Y3; Polar: R1(θ) … R4. Both have Symbolic, Plot (zoom, trace) and Numeric views, plus Plot Setup.
   Inference: Z/T intervals and tests for one mean, one proportion and two means, with a plot of the distribution. */
(function (root) {
  const isNode = typeof module !== 'undefined' && module.exports;
  const HP39 = isNode ? require('./engine-hp39.js').HP39 : root.HP39;
  const NS = () => (isNode ? require('./engine-nspire.js').Nspire : root.Nspire);
  const P = HP39.prototype;
  const fmt = (v, d = 8) => { if (typeof v !== 'number' || !isFinite(v)) return '—'; if (Math.abs(v) < 1e-13) return '0'; const s = String(+v.toPrecision(d)); return s.includes('e') ? s.replace('e', 'E') : s; };
  /* ---------- statistics maths ---------- */
  function erfc(x) {   // accurate to ~1e-15
    const z = Math.abs(x);
    let r;
    if (z < 0.5) { let s = z, t = z, n = 0; do { n++; t *= -z * z / n; s += t / (2 * n + 1); } while (Math.abs(t) > 1e-17 * Math.abs(s)); r = 1 - 2 / Math.sqrt(Math.PI) * s; }
    else { let f = 0; for (let k = 60; k >= 1; k--) f = k / 2 / (z + f); r = Math.exp(-z * z) / Math.sqrt(Math.PI) / (z + f); }
    return x >= 0 ? r : 2 - r;
  }
  const Ncdf = (x) => 0.5 * erfc(-x / Math.SQRT2);
  function Ninv(p) {
    if (p <= 0 || p >= 1) return p <= 0 ? -Infinity : Infinity;
    const a = [-39.69683028665376, 220.9460984245205, -275.9285104469687, 138.357751867269, -30.66479806614716, 2.506628277459239], b = [-54.47609879822406, 161.5858368580409, -155.6989798598866, 66.80131188771972, -13.28068155288572], c = [-0.007784894002430293, -0.3223964580411365, -2.400758277161838, -2.549732539343734, 4.374664141464968, 2.938163982698783], d = [0.007784695709041462, 0.3224671290700398, 2.445134137142996, 3.754408661907416];
    let x; const q = p < 0.02425 ? Math.sqrt(-2 * Math.log(p)) : p > 1 - 0.02425 ? Math.sqrt(-2 * Math.log(1 - p)) : null;
    if (q === null) { const r = (p - 0.5) * (p - 0.5); x = (((((a[0] * r + a[1]) * r + a[2]) * r + a[3]) * r + a[4]) * r + a[5]) * (p - 0.5) / (((((b[0] * r + b[1]) * r + b[2]) * r + b[3]) * r + b[4]) * r + 1); }
    else { x = (((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) / ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1); if (p > 0.5) x = -x; }
    for (let i = 0; i < 2; i++) { const e = Ncdf(x) - p; x -= e * Math.sqrt(2 * Math.PI) * Math.exp(x * x / 2); }
    return x;
  }
  const lgamma = (z) => { const g = 7, c = [0.99999999999980993, 676.5203681218851, -1259.1392167224028, 771.32342877765313, -176.61502916214059, 12.507343278686905, -0.13857109526572012, 9.9843695780195716e-6, 1.5056327351493116e-7]; if (z < 0.5) return Math.log(Math.PI / Math.abs(Math.sin(Math.PI * z))) - lgamma(1 - z); z -= 1; let x = c[0]; for (let i = 1; i < 9; i++) x += c[i] / (z + i); const t = z + g + 0.5; return 0.5 * Math.log(2 * Math.PI) + (z + 0.5) * Math.log(t) - t + Math.log(x); };
  function betacf(a, b, x) { let qab = a + b, qap = a + 1, qam = a - 1, c = 1, d = 1 - qab * x / qap; if (Math.abs(d) < 1e-300) d = 1e-300; d = 1 / d; let h = d; for (let m = 1; m <= 300; m++) { const m2 = 2 * m; let aa = m * (b - m) * x / ((qam + m2) * (a + m2)); d = 1 + aa * d; if (Math.abs(d) < 1e-300) d = 1e-300; c = 1 + aa / c; if (Math.abs(c) < 1e-300) c = 1e-300; d = 1 / d; h *= d * c; aa = -(a + m) * (qab + m) * x / ((a + m2) * (qap + m2)); d = 1 + aa * d; if (Math.abs(d) < 1e-300) d = 1e-300; c = 1 + aa / c; if (Math.abs(c) < 1e-300) c = 1e-300; d = 1 / d; const del = d * c; h *= del; if (Math.abs(del - 1) < 1e-15) break; } return h; }
  function ibeta(x, a, b) { if (x <= 0) return 0; if (x >= 1) return 1; const bt = Math.exp(lgamma(a + b) - lgamma(a) - lgamma(b) + a * Math.log(x) + b * Math.log(1 - x)); return x < (a + 1) / (a + b + 2) ? bt * betacf(a, b, x) / a : 1 - bt * betacf(b, a, 1 - x) / b; }
  const Tcdf = (t, df) => { const x = df / (df + t * t), p = 0.5 * ibeta(x, df / 2, 0.5); return t >= 0 ? 1 - p : p; };
  const Tinv = (p, df) => { let lo = -1e3, hi = 1e3; for (let i = 0; i < 200; i++) { const m = (lo + hi) / 2; if (Tcdf(m, df) < p) lo = m; else hi = m; } return (lo + hi) / 2; };
  HP39.stats = { Ncdf, Ninv, Tcdf, Tinv };
  const TESTS = [
    ['Z-Int: 1 μ', ['x̄', 'σ', 'n', 'C'], [0, 1, 30, 0.95]], ['T-Int: 1 μ', ['x̄', 's', 'n', 'C'], [0, 1, 30, 0.95]],
    ['Z-Test: 1 μ', ['μ0', 'x̄', 'σ', 'n', 'Alt'], [0, 0, 1, 30, 0]], ['T-Test: 1 μ', ['μ0', 'x̄', 's', 'n', 'Alt'], [0, 0, 1, 30, 0]],
    ['Z-Int: 1 π', ['x', 'n', 'C'], [50, 100, 0.95]], ['Z-Test: 1 π', ['π0', 'x', 'n', 'Alt'], [0.5, 50, 100, 0]],
    ['Z-Int: μ1−μ2', ['x̄1', 'σ1', 'n1', 'x̄2', 'σ2', 'n2', 'C'], [0, 1, 30, 0, 1, 30, 0.95]], ['T-Test: μ1−μ2', ['x̄1', 's1', 'n1', 'x̄2', 's2', 'n2', 'Alt'], [0, 1, 30, 0, 1, 30, 0]],
  ];
  const ALT = ['≠', '<', '>'];
  P.infCompute = function () {
    const I = this.inf, [name] = TESTS[I.test], v = I.v, g = (k) => v[TESTS[I.test][1].indexOf(k)];
    const tail = (stat, cdf) => { const a = ALT[g('Alt')]; return a === '≠' ? 2 * Math.min(cdf(stat), 1 - cdf(stat)) : a === '<' ? cdf(stat) : 1 - cdf(stat); };
    const need = (cond, m) => { if (!cond) throw new Error(m); };
    let R;
    try {
      switch (I.test) {
        case 0: { need(g('σ') > 0 && g('n') >= 1 && g('C') > 0 && g('C') < 1, 'Check σ, n, C'); const z = Ninv(1 - (1 - g('C')) / 2), e = z * g('σ') / Math.sqrt(g('n')); R = [['Crit Z', z], ['Lower', g('x̄') - e], ['Upper', g('x̄') + e], ['Margin', e]]; I.plot = { dist: 'z', crit: [-z, z] }; break; }
        case 1: { need(g('s') > 0 && g('n') >= 2 && g('C') > 0 && g('C') < 1, 'Check s, n≥2, C'); const df = g('n') - 1, t = Tinv(1 - (1 - g('C')) / 2, df), e = t * g('s') / Math.sqrt(g('n')); R = [['Crit T', t], ['DF', df], ['Lower', g('x̄') - e], ['Upper', g('x̄') + e]]; I.plot = { dist: 't', df, crit: [-t, t] }; break; }
        case 2: { need(g('σ') > 0 && g('n') >= 1, 'Check σ and n'); const z = (g('x̄') - g('μ0')) / (g('σ') / Math.sqrt(g('n'))), p = tail(z, Ncdf); R = [['Test Z', z], ['P', p], ['Result', p < 0.05 ? 'Reject H0 (α=.05)' : 'Fail to reject']]; I.plot = { dist: 'z', stat: z }; break; }
        case 3: { need(g('s') > 0 && g('n') >= 2, 'Check s and n≥2'); const df = g('n') - 1, t = (g('x̄') - g('μ0')) / (g('s') / Math.sqrt(g('n'))), p = tail(t, (x) => Tcdf(x, df)); R = [['Test T', t], ['P', p], ['DF', df], ['Result', p < 0.05 ? 'Reject H0 (α=.05)' : 'Fail to reject']]; I.plot = { dist: 't', df, stat: t }; break; }
        case 4: { need(g('n') > 0 && g('x') >= 0 && g('x') <= g('n'), 'Need 0≤x≤n'); const ph = g('x') / g('n'), z = Ninv(1 - (1 - g('C')) / 2), e = z * Math.sqrt(ph * (1 - ph) / g('n')); R = [['π̂', ph], ['Crit Z', z], ['Lower', ph - e], ['Upper', ph + e]]; I.plot = { dist: 'z', crit: [-z, z] }; break; }
        case 5: { need(g('n') > 0 && g('π0') > 0 && g('π0') < 1, 'Need 0<π0<1, n>0'); const ph = g('x') / g('n'), z = (ph - g('π0')) / Math.sqrt(g('π0') * (1 - g('π0')) / g('n')), p = tail(z, Ncdf); R = [['π̂', ph], ['Test Z', z], ['P', p], ['Result', p < 0.05 ? 'Reject H0 (α=.05)' : 'Fail to reject']]; I.plot = { dist: 'z', stat: z }; break; }
        case 6: { const se = Math.sqrt(g('σ1') ** 2 / g('n1') + g('σ2') ** 2 / g('n2')); need(se > 0, 'Check σ and n'); const z = Ninv(1 - (1 - g('C')) / 2), d = g('x̄1') - g('x̄2'); R = [['Crit Z', z], ['Lower', d - z * se], ['Upper', d + z * se], ['Δx̄', d]]; I.plot = { dist: 'z', crit: [-z, z] }; break; }
        case 7: { const a = g('s1') ** 2 / g('n1'), b = g('s2') ** 2 / g('n2'), se = Math.sqrt(a + b); need(se > 0 && g('n1') >= 2 && g('n2') >= 2, 'Check s and n≥2'); const df = (a + b) ** 2 / (a * a / (g('n1') - 1) + b * b / (g('n2') - 1)), t = (g('x̄1') - g('x̄2')) / se, p = tail(t, (x) => Tcdf(x, df)); R = [['Test T', t], ['P', p], ['DF', df], ['Result', p < 0.05 ? 'Reject H0 (α=.05)' : 'Fail to reject']]; I.plot = { dist: 't', df, stat: t }; break; }
      }
    } catch (e) { I.msg = e.message; return; }
    I.res = R; I.msg = ''; this.app = 'inf'; this.sub = 'res';
    return name;
  };
  /* ---------- curve apps (Parametric / Polar) ---------- */
  const deg = (o) => o.mode.angle === 'DEGREE';
  P.curveInit = function (kind) {
    if (kind === 'par' && !this.par) this.par = { kind, rows: ['X1', 'Y1', 'X2', 'Y2', 'X3', 'Y3'], src: { X1: '', Y1: '' }, off: {}, sel: 0, rng: deg(this) ? { tmin: 0, tmax: 360, tstep: 5 } : { tmin: 0, tmax: 2 * Math.PI, tstep: 0.1 }, win: { xmin: -8, xmax: 8, ymin: -4, ymax: 4 }, trace: null, top: 0 };
    if (kind === 'pol' && !this.pol) this.pol = { kind, rows: ['R1', 'R2', 'R3', 'R4'], src: { R1: '' }, off: {}, sel: 0, rng: deg(this) ? { tmin: 0, tmax: 360, tstep: 2 } : { tmin: 0, tmax: 2 * Math.PI, tstep: 0.05 }, win: { xmin: -8, xmax: 8, ymin: -4, ymax: 4 }, trace: null, top: 0 };
    return kind === 'par' ? this.par : this.pol;
  };
  P.cEval = function (src, t) { const N = NS(); if (!this.cEnv) this.cEnv = new N.Env(null); this.cEnv.angle = deg(this) ? 'deg' : 'rad'; return this.cEnv.ev(N.parseN(src), new Map([['t', t], ['θ', t]])); };
  P.curves = function (A) {   // [{label, at(t) → [x, y]}]
    const out = [];
    if (A.kind === 'par') for (const k of [1, 2, 3]) { const xs = A.src['X' + k], ys = A.src['Y' + k]; if (xs && ys && !A.off['X' + k]) out.push({ label: 'X' + k + ',Y' + k, at: (t) => [this.cEval(xs, t), this.cEval(ys, t)] }); }
    else for (const k of [1, 2, 3, 4]) { const rs = A.src['R' + k]; if (rs && !A.off['R' + k]) out.push({ label: 'R' + k, at: (t) => { const r = this.cEval(rs, t), a = deg(this) ? t * Math.PI / 180 : t; return [r * Math.cos(a), r * Math.sin(a)]; } }); }
    return out;
  };
  const KTXT = { '+': '+', '-': '-', '*': '*', '/': '/', '^': '^', neg: '-', '.': '.', '(': '(', ')': ')', ',': ',', sin: 'sin(', cos: 'cos(', tan: 'tan(', asin: 'asin(', acos: 'acos(', atan: 'atan(', ln: 'ln(', log: 'log(', ex: 'e^(', tenx: '10^(', sqrt: 'sqrt(', sq: '^2', pi: 'π', ee: 'E', eq: '=', xrt: 'root(', cbrt: 'root(3,' };
  P.txtKey = function (ed, k, varName) {
    if (k === 'left') { ed.pos = Math.max(0, ed.pos - 1); return true; } if (k === 'right') { ed.pos = Math.min(ed.text.length, ed.pos + 1); return true; }
    if (k === 'del') { if (ed.pos > 0) { ed.text = ed.text.slice(0, ed.pos - 1) + ed.text.slice(ed.pos); ed.pos--; } return true; }
    let t = /^[0-9]$/.test(k) ? k : k === 'xt' ? varName : k.startsWith('L:') ? k.slice(2) : k.startsWith('T:') ? k.slice(2) : KTXT[k];
    if (t === undefined) return false;
    ed.text = ed.text.slice(0, ed.pos) + t + ed.text.slice(ed.pos); ed.pos += t.length; return true;
  };
  P.curveKey = function (k) {
    const A = this.app === 'par' ? this.par : this.pol, v = A.kind === 'par' ? 'T' : 'θ', s = this.sub;
    if (s === 'symb') {
      const row = A.rows[A.sel];
      if (A.ed) { if (k === 'exe' || k === 'up' || k === 'down') { if (A.ed.text) this.cEval(A.ed.text, 1); A.src[row] = A.ed.text; A.ed = null; if (k !== 'up') A.sel = Math.min(A.rows.length - 1, A.sel + 1); else A.sel = Math.max(0, A.sel - 1); return; } if (k === 'exit') { A.ed = null; return; } this.txtKey(A.ed, k, v); return; }
      if (k === 'up') A.sel = Math.max(0, A.sel - 1); else if (k === 'down') A.sel = Math.min(A.rows.length - 1, A.sel + 1);
      else if (k === 'f1' || k === 'exe') { const t = A.src[row] || ''; A.ed = { text: t, pos: t.length }; }
      else if (k === 'f2') { const key = A.kind === 'par' ? 'X' + row.slice(1) : row; A.off[key] = !A.off[key]; }
      else if (k === 'f3') { A.ed = A.ed || { text: A.src[row] || '', pos: (A.src[row] || '').length }; this.txtKey(A.ed, 'xt', v); }
      else if (k === 'del') A.src[row] = '';
      else { const ed = { text: '', pos: 0 }; if (this.txtKey(ed, k, v)) A.ed = ed; }
      return;
    }
    if (s === 'setup') {
      const F = [['tmin', 'rng'], ['tmax', 'rng'], ['tstep', 'rng'], ['xmin', 'win'], ['xmax', 'win'], ['ymin', 'win'], ['ymax', 'win']];
      if (A.sed) { if (k === 'exe' || k === 'up' || k === 'down') { const [f, o] = F[A.ssel]; const val = this.cEval(A.sed.text || '0', 0); if (f === 'tstep' && val <= 0) { this.err = 'Step must be > 0'; return; } A[o][f] = val; A.sed = null; A.ssel = (A.ssel + (k === 'up' ? 6 : 1)) % 7; return; } if (k === 'exit') { A.sed = null; return; } this.txtKey(A.sed, k, v); return; }
      A.ssel = A.ssel || 0;
      if (k === 'up') A.ssel = (A.ssel + 6) % 7; else if (k === 'down') A.ssel = (A.ssel + 1) % 7; else if (k === 'exit') this.sub = 'plot';
      else { const ed = { text: '', pos: 0 }; if (this.txtKey(ed, k, v)) A.sed = ed; }
      return;
    }
    if (s === 'plot') {
      const C = this.curves(A), w = A.win, zoom = (z) => { const cx = (w.xmin + w.xmax) / 2, cy = (w.ymin + w.ymax) / 2; A.win = { xmin: cx - (cx - w.xmin) * z, xmax: cx + (w.xmax - cx) * z, ymin: cy - (cy - w.ymin) * z, ymax: cy + (w.ymax - cy) * z }; };
      if (k === 'f1') zoom(0.5); else if (k === 'f2') zoom(2);
      else if (k === 'f3') A.trace = A.trace ? null : C.length ? { ci: 0, t: A.rng.tmin } : null;
      else if (k === 'f4') { A.win = { xmin: -8, xmax: 8, ymin: -4, ymax: 4 }; }
      else if (k === 'f6' || k === 'vwin') this.sub = 'setup';
      else if (A.trace && (k === 'left' || k === 'right')) { A.trace.t = Math.max(A.rng.tmin, Math.min(A.rng.tmax, A.trace.t + (k === 'left' ? -1 : 1) * A.rng.tstep)); }
      else if (A.trace && (k === 'up' || k === 'down')) A.trace.ci = (A.trace.ci + 1) % C.length;
      else if (!A.trace && ['left', 'right', 'up', 'down'].includes(k)) { const dx = (w.xmax - w.xmin) / 8, dy = (w.ymax - w.ymin) / 8, m = { left: [-dx, 0], right: [dx, 0], up: [0, dy], down: [0, -dy] }[k]; A.win = { xmin: w.xmin + m[0], xmax: w.xmax + m[0], ymin: w.ymin + m[1], ymax: w.ymax + m[1] }; }
      else if (k === 'exit') this.sub = 'symb';
      return;
    }
    if (s === 'num') { A.top = A.top || 0; if (k === 'down') A.top++; else if (k === 'up') A.top = Math.max(0, A.top - 1); else if (k === 'exit') this.sub = 'symb'; }
  };
  P.drawCurve = function () {
    const A = this.app === 'par' ? this.par : this.pol, v = A.kind === 'par' ? 'T' : 'θ', s = this.sub, ink = this.ink(), bg = [190, 198, 178];
    if (s === 'symb') {
      A.rows.forEach((r, i) => {
        const key = A.kind === 'par' ? 'X' + r.slice(1) : r, on = !A.off[key] && A.src[r], lab = (on ? '✓' : ' ') + r + '(' + v + ')=', sel = i === A.sel;
        if (sel && A.ed) this.text(0, i, (lab + A.ed.text).slice(-this.cols + 1) + '_');
        else this.text(0, i, (lab + (A.src[r] || '')).slice(0, this.cols).padEnd(this.cols), { inv: sel });
      });
      return this.fbar(['EDIT', 'CHK', v, '', '', '']);
    }
    if (s === 'setup') {
      const F = [['Tmin', A.rng.tmin], ['Tmax', A.rng.tmax], ['Tstep', A.rng.tstep], ['Xmin', A.win.xmin], ['Xmax', A.win.xmax], ['Ymin', A.win.ymin], ['Ymax', A.win.ymax]].map(([l, x]) => [A.kind === 'pol' ? l.replace('T', 'θ') : l, x]);
      F.forEach(([l, x], i) => { const sel = i === (A.ssel || 0); if (sel && A.sed) this.text(0, i, (l + ':' + A.sed.text + '_').slice(0, this.cols)); else this.text(0, i, (l + ': ' + fmt(x, 7)).padEnd(this.cols), { inv: sel }); });
      return this.fbar(['', '', '', '', '', '']);
    }
    if (s === 'plot') {
      const w = A.win, x0 = 0, y0 = this.top, W = this.W, H = this.H - 9 - this.top, X = (x) => (x - w.xmin) / (w.xmax - w.xmin) * (W - 1), Y = (y) => y0 + H - 1 - (y - w.ymin) / (w.ymax - w.ymin) * (H - 1);
      const ax = X(0), ay = Y(0); if (ay >= y0 && ay < y0 + H) this.rect(0, Math.round(ay), W, 1, ink); if (ax >= 0 && ax < W) this.rect(Math.round(ax), y0, 1, H, ink);
      const C = this.curves(A), n = Math.min(4000, Math.ceil((A.rng.tmax - A.rng.tmin) / A.rng.tstep));
      for (const c of C) { let prev = null; for (let i = 0; i <= n; i++) { const t = Math.min(A.rng.tmax, A.rng.tmin + i * A.rng.tstep); let p; try { p = c.at(t); } catch (e) { p = null; } if (!p || !isFinite(p[0]) || !isFinite(p[1])) { prev = null; continue; } const q = [X(p[0]), Y(p[1])]; if (prev && Math.abs(q[0] - prev[0]) < W && Math.abs(q[1] - prev[1]) < H) this.clipLine(prev, q, y0, y0 + H, ink); prev = q; } }
      if (A.trace && C[A.trace.ci]) { let p = [NaN, NaN]; try { p = C[A.trace.ci].at(A.trace.t); } catch (e) { /* undefined */ } const px = Math.round(X(p[0])), py = Math.round(Y(p[1])); for (let d = -3; d <= 3; d++) { if (py + d >= y0 && py + d < y0 + H) this.px(px, py + d, ink); this.px(px + d, py, ink); } this.rect(0, y0 + H - 8, W, 8, bg); this.textPx(1, y0 + H - 8, (v + ':' + fmt(A.trace.t, 5) + ' X:' + fmt(p[0], 5) + ' Y:' + fmt(p[1], 5)).slice(0, Math.floor(W / 6)), ink); }
      return this.fbar(['ZOOM+', 'ZOOM−', 'TRACE', 'DFLT', '', 'SETUP']);
    }
    if (s === 'num') {
      const C = this.curves(A), cols = A.kind === 'par' ? [v].concat(C.slice(0, 1).flatMap(() => ['X', 'Y'])) : [v].concat(C.slice(0, 2).map((c) => c.label)), cw = Math.floor(this.cols / cols.length);
      this.text(0, 0, cols.map((c) => c.padStart(cw - 1).slice(-(cw - 1))).join(' ').padEnd(this.cols), { inv: true });
      for (let r = 1; r < this.R; r++) {
        const t = A.rng.tmin + (A.top + r - 1) * A.rng.tstep, vals = [t];
        if (A.kind === 'par') { if (C[0]) { let p = [NaN, NaN]; try { p = C[0].at(t); } catch (e) { /* */ } vals.push(p[0], p[1]); } }
        else C.slice(0, 2).forEach((c, j) => { let rr = NaN; try { rr = this.cEval(A.src['R' + (A.rows.indexOf(c.label) + 1)] || A.src[c.label], t); } catch (e) { /* */ } vals.push(rr); });
        this.text(0, r, vals.map((x) => fmt(x, 6).padStart(cw - 1).slice(-(cw - 1))).join(' '));
      }
      return this.fbar(['', '', '', '', '', '']);
    }
  };
  P.clipLine = function (a, b, y0, y1, ink) { const n = Math.ceil(Math.max(Math.abs(b[0] - a[0]), Math.abs(b[1] - a[1]), 1)); for (let i = 0; i <= n; i++) { const x = a[0] + (b[0] - a[0]) * i / n, y = a[1] + (b[1] - a[1]) * i / n; if (y >= y0 && y < y1 && x >= 0 && x < this.W) this.px(Math.round(x), Math.round(y), ink); } };
  /* ---------- Inference views ---------- */
  P.infKey = function (k) {
    const I = this.inf, s = this.sub, names = TESTS[I.test][1];
    if (s === 'symb') { if (k === 'up') I.test = (I.test + TESTS.length - 1) % TESTS.length; else if (k === 'down') I.test = (I.test + 1) % TESTS.length; else if (k === 'exe' || k === 'f1' || k === 'num') { I.v = TESTS[I.test][2].slice(); I.sel = 0; I.res = null; this.sub = 'num'; } else if (/^[1-8]$/.test(k)) { I.test = +k - 1; I.v = TESTS[I.test][2].slice(); I.sel = 0; this.sub = 'num'; } return; }
    if (s === 'num') {
      if (I.ed) { if (k === 'exe' || k === 'up' || k === 'down') { I.v[I.sel] = this.cEval(I.ed.text || '0', 0); I.ed = null; I.sel = (I.sel + (k === 'up' ? names.length - 1 : 1)) % names.length; return; } if (k === 'exit') { I.ed = null; return; } this.txtKey(I.ed, k, 'X'); return; }
      if (k === 'up') I.sel = (I.sel + names.length - 1) % names.length; else if (k === 'down') I.sel = (I.sel + 1) % names.length;
      else if (names[I.sel] === 'Alt' && (k === 'left' || k === 'right' || k === 'exe' || k === 'f2')) I.v[I.sel] = (I.v[I.sel] + (k === 'left' ? 2 : 1)) % 3;
      else if (k === 'f1') this.infCompute();
      else if (k === 'exit') this.sub = 'symb';
      else { const ed = { text: '', pos: 0 }; if (this.txtKey(ed, k, 'X')) I.ed = ed; }
      return;
    }
    if (s === 'res') { if (k === 'f2' || k === 'plot') this.sub = 'plot'; else this.sub = 'num'; return; }
    if (s === 'plot') this.sub = I.res ? 'res' : 'num';
  };
  P.drawInf = function () {
    const I = this.inf, s = this.sub, ink = this.ink(), [name, names] = TESTS[I.test];
    if (s === 'symb') { TESTS.forEach(([n], i) => this.text(0, i, ((i + 1) + ' ' + n).padEnd(this.cols), { inv: i === I.test })); return this.fbar(['OK', '', '', '', '', '']); }
    if (s === 'num') {
      this.text(0, 0, name.padEnd(this.cols), { inv: true });
      names.forEach((n, i) => { const sel = i === I.sel, val = n === 'Alt' ? 'H1: ' + (I.test === 5 ? 'π' : I.test === 7 ? 'μ1' : 'μ') + ' ' + ALT[I.v[i]] + ' ' + (I.test === 5 ? 'π0' : I.test === 7 ? 'μ2' : 'μ0') : fmt(I.v[i], 8); if (sel && I.ed) this.text(0, i + 1, (n + ':' + I.ed.text + '_').slice(0, this.cols)); else this.text(0, i + 1, (n + ': ' + val).padEnd(this.cols).slice(0, this.cols), { inv: sel }); });
      if (I.msg) this.text(0, this.R - 1, I.msg.slice(0, this.cols));
      return this.fbar(['CALC', names[I.sel] === 'Alt' ? 'H1' : '', '', '', '', '']);
    }
    if (s === 'res') { this.text(0, 0, (name + ' results').padEnd(this.cols), { inv: true }); I.res.forEach(([k, v], i) => this.text(0, i + 1, (k + ': ' + (typeof v === 'number' ? fmt(v, 9) : v)).slice(0, this.cols))); return this.fbar(['OK', 'PLOT', '', '', '', '']); }
    if (s === 'plot') {
      const pl = I.plot || { dist: 'z' }, f = pl.dist === 't' ? (x) => Math.exp(lgamma((pl.df + 1) / 2) - lgamma(pl.df / 2)) / Math.sqrt(pl.df * Math.PI) * Math.pow(1 + x * x / pl.df, -(pl.df + 1) / 2) : (x) => Math.exp(-x * x / 2) / Math.sqrt(2 * Math.PI);
      const y0 = this.top, H = this.H - 9 - y0, W = this.W, X = (x) => (x + 4) / 8 * (W - 1), Y = (y) => y0 + H - 2 - y / 0.42 * (H - 6);
      this.rect(0, Math.round(Y(0)), W, 1, ink);
      let prev = null; for (let px = 0; px < W; px++) { const x = px / (W - 1) * 8 - 4, y = f(x), q = [px, Y(y)]; const shade = pl.crit ? x < pl.crit[0] || x > pl.crit[1] : pl.stat !== undefined && (ALT[I.v[TESTS[I.test][1].indexOf('Alt')]] === '<' ? x <= pl.stat : ALT[I.v[TESTS[I.test][1].indexOf('Alt')]] === '>' ? x >= pl.stat : Math.abs(x) >= Math.abs(pl.stat)); if (shade) for (let yy = Math.round(q[1]); yy < Math.round(Y(0)); yy += 2) this.px(px, yy, ink); if (prev) this.clipLine(prev, q, y0, y0 + H, ink); prev = q; }
      if (pl.stat !== undefined) { const sx = Math.round(X(Math.max(-4, Math.min(4, pl.stat)))); for (let yy = y0; yy < y0 + H; yy += 1) this.px(sx, yy, ink); this.textPx(Math.min(W - 60, Math.max(0, sx + 2)), y0 + 1, (pl.dist === 't' ? 'T=' : 'Z=') + fmt(pl.stat, 4), ink); }
      return this.fbar(['', '', '', '', '', '']);
    }
  };
  /* ---------- hooks into the HP-39 ---------- */
  const MINE = { par: 'Parametric', pol: 'Polar', inf: 'Inference' };
  const apps0 = P.apps; P.apps = function () { return apps0.call(this).map((a) => (a[1] === 'Parametric' ? ['9', 'Parametric', 'par', a[3]] : a[1] === 'Polar' ? ['A', 'Polar', 'pol', a[3]] : a[1] === 'Inference' ? ['B', 'Inference', 'inf', a[3]] : a)); };
  const view0 = P.view;
  P.view = function (v) {
    if (MINE[this.hpApp]) {
      this.app = this.hpApp;
      if (this.hpApp === 'inf') { this.inf = this.inf || { test: 0, v: TESTS[0][2].slice(), sel: 0 }; if (v === 'plot' && this.inf.res) this.sub = 'plot'; else if (v === 'num') { this.sub = 'num'; } else this.sub = 'symb'; return; }
      this.curveInit(this.hpApp); this.sub = v === 'vwin' ? 'setup' : v;
      if (v === 'plot' && !this.curves(this.hpApp === 'par' ? this.par : this.pol).length) { this.sub = 'symb'; this.err = 'Nothing to plot: enter and check a function'; }
      return;
    }
    return view0.call(this, v);
  };
  const title0 = P.title; P.title = function () { if (MINE[this.app]) return MINE[this.app] + ' ' + ({ symb: 'Symbolic View', plot: 'Plot', num: 'Numeric View', setup: 'Plot Setup', res: 'Results' }[this.sub] || ''); return title0.call(this); };
  const key0 = P.key;
  P.key = function (k) {
    if (MINE[this.app] && !this.pop) {
      if (this.err) { this.err = null; if (['exe', 'exit', 'ac'].includes(k)) return; }
      if (['home', 'apps', 'menu', 'symb', 'plot', 'num', 'views'].includes(k)) return key0.call(this, k);
      if (k === 'vwin' && this.app !== 'inf') { this.sub = 'setup'; return; }
      if (k === 'numset') return;
      if (k === 'ac') { if (this.app === 'inf') { if (this.inf.ed) this.inf.ed = null; return; } const A = this.app === 'par' ? this.par : this.pol; A.ed = null; A.sed = null; return; }
      try { return this.app === 'inf' ? this.infKey(k) : this.curveKey(k); } catch (e) { this.err = e.message || 'Syntax Error'; const A = this.app === 'par' ? this.par : this.app === 'pol' ? this.pol : null; if (A && A.ed) { /* keep the line */ } return; }
    }
    return key0.call(this, k);
  };
  const render0 = P.render;
  P.render = function () {
    if (this.hp && this.power && MINE[this.app]) {
      this.clear(); this.statusBar();
      if (this.app === 'inf') this.drawInf(); else this.drawCurve();
      if (this.err) this.box([String(this.err).slice(0, 30), 'Press [ESC]']);
      if (this.pop) this.drawPopup();
      return;
    }
    return render0.call(this);
  };
  if (isNode) module.exports = { HP39 }; else root.HP39 = HP39;
})(typeof self !== 'undefined' ? self : this);
