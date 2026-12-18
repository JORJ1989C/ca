/* Shared computer-algebra layer for the CAS exhibits. The symbolic engine is Algebrite
   (MIT licence, loaded from jsDelivr on first use). This file translates TI-style input
   (solve, zeros, cSolve, factor, expand, derivative, integral, limit, comDenom, approx…)
   into Algebrite, pretty-prints the answers (√, π, e^, ·) and adds numeric fallbacks
   where Algebrite has no symbolic method (transcendental equations, limits). */
(function (root) {
  const isNode = typeof module !== 'undefined' && module.exports;
  const CAS = { ready: false, error: null, A: null, bases: ['vendor/algebrite/algebrite.bundle-for-browser.js', 'https://cdn.jsdelivr.net/npm/algebrite@1.4.0/dist/algebrite.bundle-for-browser.js'] };
  let loading = null;
  CAS.load = function () {
    if (CAS.ready) return Promise.resolve(CAS.A);
    if (loading) return loading;
    loading = (async () => {
      if (CAS.loader) CAS.A = await CAS.loader();
      else if (isNode) CAS.A = require('algebrite');
      else {
        let last = null;
        for (const src of CAS.bases) { try { await new Promise((res, rej) => { const s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = () => rej(new Error('could not load the CAS')); document.head.appendChild(s); }); if (root.Algebrite) { last = null; break; } } catch (e) { last = e; } }
        if (last) throw last;
        CAS.A = root.Algebrite;
      }
      if (!CAS.A || !CAS.A.run) throw new Error('CAS failed to start');
      CAS.ready = true; return CAS.A;
    })();
    loading.catch((e) => { CAS.error = e.message; loading = null; });
    return loading;
  };
  class CasError extends Error {}
  CAS.CasError = CasError;

  /* ---------- helpers ---------- */
  function splitArgs(s) {     // top-level comma split
    const out = []; let d = 0, cur = '';
    for (const ch of s) { if ('([{'.includes(ch)) d++; if (')]}'.includes(ch)) d--; if (ch === ',' && d === 0) { out.push(cur); cur = ''; } else cur += ch; }
    out.push(cur); return out.map((x) => x.trim());
  }
  function rewrite(src, fn) {   // rewrite every name(args) call, innermost first
    let out = '', i = 0;
    while (i < src.length) {
      const m = /^[A-Za-zΣ∫][A-Za-z0-9_]*\(/.exec(src.slice(i));
      if (m && (i === 0 || !/[A-Za-z0-9_]/.test(src[i - 1]))) {
        const name = m[0].slice(0, -1); let j = i + m[0].length, d = 1;
        while (j < src.length && d) { if (src[j] === '(') d++; else if (src[j] === ')') d--; j++; }
        const inner = src.slice(i + m[0].length, d ? j : j - 1);
        const args = inner.trim() ? splitArgs(rewrite(inner, fn)) : [];
        out += fn(name, args); i = j; continue;
      }
      out += src[i++];
    }
    return out;
  }
  const splitEq = (s) => { let d = 0; for (let i = 0; i < s.length; i++) { const c = s[i]; if ('([{'.includes(c)) d++; if (')]}'.includes(c)) d--; if (c === '=' && d === 0 && s[i - 1] !== '=' && s[i + 1] !== '=' && !'<>!:'.includes(s[i - 1])) return [s.slice(0, i), s.slice(i + 1)]; } return null; };
  function prep(src, opt) {
    let s = src.replace(/[×·]/g, '*').replace(/÷/g, '/').replace(/−/g, '-').replace(/π/g, 'pi').replace(/√\(/g, 'sqrt(').replace(/√([A-Za-z0-9.]+)/g, 'sqrt($1)')
      .replace(/²/g, '^2').replace(/³/g, '^3').replace(/ℯ\^\(/g, 'exp(').replace(/\be\^\(/g, 'exp(').replace(/\be\^([A-Za-z0-9.]+)/g, 'exp($1)').replace(/Π\(/g, 'product(').replace(/≠/g, '!=').replace(/∞/g, 'infinity').replace(/\bans\b/gi, 'last');
    const deg = opt && opt.angle === 'deg';
    s = rewrite(s, (name, a) => {
      const n = name.toLowerCase(), A = a.join(',');
      switch (n) {
        case 'ln': return 'log(' + A + ')';
        case 'log': return a.length > 1 ? '(log(' + a[0] + ')/log(' + a[1] + '))' : '(log(' + a[0] + ')/log(10))';
        case 'derivative': case 'd': return a.length >= 3 ? 'subst((' + a[2] + '),' + a[1] + ',d(' + a[0] + ',' + a[1] + '))' : 'd(' + (a[1] ? a[0] + ',' + a[1] : a[0] + ',x') + ')';
        case 'integral': case '∫': return a.length >= 4 ? 'defint(' + a[0] + ',' + a[1] + ',' + a[2] + ',' + a[3] + ')' : 'integral(' + a[0] + ',' + (a[1] || 'x') + ')';
        case 'nint': return 'float(defint(' + A + '))';
        case 'nderiv': return 'float(subst((' + a[2] + '),' + a[1] + ',d(' + a[0] + ',' + a[1] + ')))';
        case 'comdenom': return 'rationalize(' + A + ')';
        case 'propfrac': return 'simplify(' + A + ')';
        case 'ncr': return 'choose(' + A + ')';
        case 'npr': return '(' + a[0] + ')!/((' + a[0] + ')-(' + a[1] + '))!';
        case 'root': return '(' + a[0] + ')^(1/(' + a[1] + '))';
        case 'asin': return 'arcsin(' + A + ')'; case 'acos': return 'arccos(' + A + ')'; case 'atan': return 'arctan(' + A + ')';
        case 'sin': case 'cos': case 'tan': return deg ? n + '((' + A + ')*pi/180)' : n + '(' + A + ')';
        case 'σ': case 'Σ': return 'sum(' + A + ')';
        default: return name + '(' + A + ')';
      }
    });
    return s;
  }
  function pretty(r) {
    let s = String(r).replace(/\.\.\./g, '');
    const matrix = s.startsWith('[[');
    if (!matrix) s = s.replace(/\[/g, '{').replace(/\]/g, '}');
    for (let k = 0; k < 3; k++) s = s.replace(/(\d+|[A-Za-z]\w*|\([^()]*\))\^\(1\/2\)/g, (m, g) => '√' + (g.startsWith('(') ? g : '(' + g + ')'));
    s = s.replace(/exp\(/g, 'e^(').replace(/\blog\(/g, 'ln(').replace(/\bpi\b/g, 'π').replace(/\*/g, '·').replace(/\binfinity\b/g, '∞');
    return s;
  }
  /* numeric evaluation of an Algebrite result in JavaScript (full double precision) */
  function numeric(expr) {
    const js = String(expr).replace(/\.\.\./g, '').replace(/\^/g, '**').replace(/\bpi\b/g, 'Math.PI').replace(/\bexp\(/g, 'Math.exp(').replace(/\blog\(/g, 'Math.log(').replace(/\bsqrt\(/g, 'Math.sqrt(')
      .replace(/\b(sin|cos|tan|abs)\(/g, 'Math.$1(').replace(/\barc(sin|cos|tan)\(/g, 'Math.a$1(');
    if (/[A-Za-z_]/.test(js.replace(/Math\.[A-Za-z0-9]+/g, ""))) return NaN;
    try { const v = Function('"use strict";return (' + js + ')')(); return typeof v === 'number' ? v : NaN; } catch (e) { return NaN; }
  }
  function compile(expr, v) {   // Algebrite result → JS function of v
    let js = String(expr).replace(/\.\.\./g, '').replace(/\^/g, '**').replace(/\bpi\b/g, 'Math.PI').replace(/\bexp\(/g, 'Math.exp(').replace(/\blog\(/g, 'Math.log(').replace(/\bsqrt\(/g, 'Math.sqrt(')
      .replace(/\b(sin|cos|tan|abs)\(/g, 'Math.$1(').replace(/\barc(sin|cos|tan)\(/g, 'Math.a$1(').replace(/\b(sinh|cosh|tanh)\(/g, 'Math.$1(');
    const left = js.replace(/Math\.[a-z0-9A-Z]+/g, '').replace(new RegExp('\\b' + v + '\\b', 'g'), '');
    if (/[A-Za-z_]/.test(left)) return null;
    try { const f = Function(v, '"use strict";return (' + js + ')'); return (x) => { try { const y = f(x); return typeof y === 'number' ? y : NaN; } catch (e) { return NaN; } }; } catch (e) { return null; }
  }
  const fmt = (v) => { if (!isFinite(v)) return String(v); if (Math.abs(v) < 1e-13) return '0'; const t = String(+v.toPrecision(12)); return t.includes('e') ? (+v.toPrecision(10)).toExponential(9).replace(/\.?0+e/, 'E').replace('e', 'E').replace('E+', 'E') : t; };
  function numSolve(f, lo = -100, hi = 100) {
    const out = [], N = 4000;
    let px = lo, pv = f(px);
    for (let k = 1; k <= N; k++) {
      const x = lo + (hi - lo) * k / N, v = f(x);
      if (isFinite(pv) && isFinite(v) && (pv === 0 || pv * v < 0) && Math.abs(v - pv) < 1e3) {
        let a = px, b = x, fa = pv; for (let it = 0; it < 80; it++) { const m = (a + b) / 2, fm = f(m); if ((fa <= 0) === (fm <= 0)) { a = m; fa = fm; } else b = m; }
        const r = (a + b) / 2; if (!out.length || Math.abs(r - out[out.length - 1]) > 1e-9) out.push(Math.abs(r) < 1e-12 ? 0 : r);
      }
      px = x; pv = v;
    }
    return out;
  }
  CAS.run = function (s) {
    const A = CAS.A, r = A.run(s);
    const st = /Stop:\s*(.*)$/m.exec(r);
    if (st) { const msg = st[1].replace(/^\w+: /, ''); throw new CasError(/syntax|expected/i.test(msg) ? 'Syntax error' : msg.charAt(0).toUpperCase() + msg.slice(1)); }
    return r;
  };
  /* evaluate one line of input → { out, frac, approx, numeric } */
  CAS.evaluate = function (input, opt = {}) {
    let src = input.trim();
    if (!src) return { out: '' };
    // Define f(x)=…, name:=…, expr→name
    let m;
    if ((m = /^Define\s+(.+)$/i.exec(src))) { const eq = splitEq(m[1]); if (!eq) throw new CasError('Syntax error'); CAS.run(prep(eq[0], opt) + '=' + prep(eq[1], opt)); return { out: 'Done', define: [eq[0].trim(), eq[1].trim()] }; }
    if ((m = /^([A-Za-z]\w*(?:\([^)]*\))?)\s*:=\s*(.+)$/.exec(src))) { CAS.run(prep(m[1], opt) + '=' + prep(m[2], opt)); const v = CAS.run(m[1].replace(/\(.*$/, '')); return { out: m[1].includes('(') ? 'Done' : pretty(v), define: [m[1], m[2]] }; }
    if ((m = /^(.+)→\s*([A-Za-z]\w*)$/.exec(src))) { CAS.run(m[2] + '=' + prep(m[1], opt)); return { out: pretty(CAS.run(m[2])), define: [m[2], m[1]] }; }
    if (/^DelVar\s+/i.test(src)) { for (const n of src.slice(6).split(',')) CAS.run(n.trim() + '=quote(' + n.trim() + ')'); return { out: 'Done' }; }
    // top-level special forms
    if ((m = /^(solve|csolve|zeros|czeros|nsolve|limit|approx|exact)\((.*)\)$/i.exec(src))) {
      const f = m[1].toLowerCase(), a = splitArgs(m[2]), v = (a[1] || 'x').trim();
      if (f === 'approx') { const r = CAS.run(prep(a[0], opt)), n = numeric(r); return { out: isFinite(n) ? fmt(n) : pretty(CAS.run('float(' + prep(a[0], opt) + ')')), approx: true }; }
      if (f === 'exact') return { out: pretty(CAS.run(prep(a[0], opt))) };
      const eq = splitEq(a[0]), poly = eq ? '(' + eq[0] + ')-(' + eq[1] + ')' : a[0];
      const P = prep(poly, opt);
      if (f === 'limit') {
        const at = numeric(CAS.run(prep(a[2] || '0', opt))), dir = a[3] ? numeric(CAS.run(prep(a[3], opt))) : 0;
        const fx = compile(CAS.run(prep(a[0], opt)), v); if (!fx) throw new CasError('limit needs a numeric expression');
        const val = (x) => fx(x);
        if (!isFinite(at)) { const big = at > 0 ? 1e8 : -1e8, y = val(big); return { out: Math.abs(y) > 1e7 ? (y > 0 ? '∞' : '−∞') : fmtExact(y) }; }
        const side = (s) => { let last = NaN; for (const h of [1e-3, 1e-5, 1e-7]) last = val(at + s * h); return last; };
        const L = dir < 0 ? side(-1) : side(1), R = dir > 0 ? side(1) : side(-1);
        if (!dir && Math.abs(L - R) > 1e-4 * Math.max(1, Math.abs(L))) return { out: 'undef' };
        return { out: Math.abs(L) > 1e6 ? (L > 0 ? '∞' : '−∞') : fmtExact((L + R) / 2) };
      }
      if (f === 'nsolve') { const g = compile(CAS.run(P), v); if (!g) throw new CasError('Argument error'); const r = numSolve(g, -100, 100); if (!r.length) throw new CasError('No solution found'); return { out: v + '=' + fmt(r[0]) }; }
      let roots = null;
      try { const r = CAS.run('roots(' + P + ',' + v + ')'); roots = r.startsWith('[') ? splitArgs(r.slice(1, -1)) : [r]; } catch (e) { roots = null; }
      const complex = f === 'csolve' || f === 'czeros';
      if (roots) {
        const keep = roots.filter((x) => complex || !/\bi\b/.test(x)).map(pretty);
        if (f === 'zeros' || f === 'czeros') return { out: '{' + keep.join(',') + '}' };
        return { out: keep.length ? keep.map((x) => v + '=' + x).join(' or ') : 'false' };
      }
      // not a polynomial: numeric roots on [-100, 100]
      const g = compile(CAS.run(P), v); if (!g) throw new CasError('Cannot solve this equation');
      const rs = numSolve(g, opt.lo ?? -10, opt.hi ?? 10).slice(0, 12);
      if (f === 'zeros' || f === 'czeros') return { out: '{' + rs.map(fmt).join(',') + '}', approx: true };
      return { out: rs.length ? rs.map((x) => v + '=' + fmt(x)).join(' or ') : 'false', approx: true };
    }
    const P = prep(src, opt);
    const r = CAS.run(opt.approx ? 'float(' + P + ')' : P);
    if (r === '') return { out: 'Done' };
    if (opt.approx) { const n = numeric(CAS.run(P)); return { out: isFinite(n) ? fmt(n) : pretty(r), approx: true }; }
    const fr = /^(-?\d+)\/(\d+)$/.exec(r);
    return { out: pretty(r), frac: fr ? [+fr[1], +fr[2]] : null };
  };
  function fmtExact(y) { for (let q = 1; q <= 64; q++) { const p = Math.round(y * q); if (Math.abs(y - p / q) < 1e-6) return q === 1 ? String(p) : p + '/' + q; } return fmt(+y.toPrecision(8)); }
  CAS.pretty = pretty; CAS.prep = prep; CAS.numeric = numeric;

  /* ================= TI-Nspire CX II CAS ================= */
  const Nspire = isNode ? require('./engine-nspire.js').Nspire : root.Nspire;
  if (Nspire) {
    class NspireCAS extends Nspire {
      constructor(o) { super(o); this.cas = true; this.render(); }
      menuCalc(ed) {
        const cats = {
          'Actions': ['Define ', 'DelVar ', ':=', '→', 'Clear History'],
          'Algebra': ['solve(', 'factor(', 'expand(', 'zeros(', 'cSolve(', 'cZeros(', 'simplify(', 'comDenom(', 'nSolve(', 'taylor('],
          'Calculus': ['derivative(', 'integral(', 'limit(', 'sum(', 'product(', 'nDeriv(', 'nInt('],
          'Number': ['approx(', 'exact(', 'factor(', 'gcd(', 'lcm(', 'mod(', 'isprime(', 'abs('],
          'Probability': ['!', 'nCr(', 'nPr('],
          'Matrix': ['[[1,2],[3,4]]', 'det(', 'inv(', 'transpose('],
          'Trig': ['sin(', 'cos(', 'tan(', 'arcsin(', 'arccos(', 'arctan('],
        };
        this.popup(Object.keys(cats), (c) => this.popup(cats[c], (t) => { if (t === 'Clear History') { this.page.hist = []; return; } ed.text = ed.text.slice(0, ed.pos) + t + ed.text.slice(ed.pos); ed.pos += t.length; }));
      }
      calcRun(p, approx) {
        const src = p.ed.text.trim(); if (!src) return;
        if (!CAS.ready) {
          (this.casQ = this.casQ || []).push({ p, approx, src }); this.casQueue = true; this.running = true; p.loading = true;
          p.hist.push({ in: src, out: '…', pending: true }); p.ed.text = ''; p.ed.pos = 0;
          CAS.load().catch(() => {});
          return;
        }
        p.loading = false;
        let r;
        try { r = CAS.evaluate(src, { approx: approx || this.approxMode, angle: this.env.angle }); }
        catch (e) { if (e instanceof CasError) throw new Nspire.NErr(e.message); throw e; }
        if (r.define) { try { this.env.run(Nspire.parseN('Define ' + r.define[0] + '=' + r.define[1])); } catch (e) { /* symbolic only */ } }
        p.hist.push({ in: src, out: r.out, frac: r.frac || null }); if (p.hist.length > 80) p.hist.shift();
        p.ed.text = ''; p.ed.pos = 0;
      }
      tick() {
        if (this.casQueue) {
          if (CAS.ready || CAS.error) {
            for (const q of this.casQ.splice(0)) {
              const keep = q.p.ed, i = q.p.hist.findIndex((h) => h.pending && h.in === q.src); if (i >= 0) q.p.hist.splice(i, 1);
              q.p.ed = { text: q.src, pos: q.src.length }; q.p.loading = false; const n0 = q.p.hist.length;
              try { if (CAS.error) throw new Error('CAS could not load (' + CAS.error + ')'); this.calcRun(q.p, q.approx); } catch (e) { this.err = e.message; }
              if (i >= 0 && q.p.hist.length > n0) q.p.hist.splice(i, 0, q.p.hist.pop());
              q.p.ed = keep;
            }
            this.casQueue = null; this.running = false; this.render(); return false;
          }
          this.render(); return true;
        }
        return super.tick();
      }
      drawCalc(p) {
        super.drawCalc(p);
        if (p.loading) this.sText(6, this.H - 34, 'Loading the CAS (first use)…', [200, 60, 0]);
      }
    }
    NspireCAS.CAS = CAS;
    if (isNode) module.exports = { CAS, NspireCAS }; else { root.NspireCAS = NspireCAS; }
  } else if (isNode) module.exports = { CAS };
  root.CAS = CAS;
})(typeof self !== 'undefined' ? self : this);
