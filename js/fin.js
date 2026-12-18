/* Finance library shared by the financial simulators. Sign convention:
   money received is positive, money paid out is negative. */
(function (root) {
  class FinError extends Error {}
  const fail = (m = 'Error 5') => { throw new FinError(m); };
  const per = (iy, py, cy) => Math.pow(1 + iy / (100 * cy), cy / py) - 1;   // rate per payment period
  /* ---------- time value of money ---------- */
  function tvmF(n, i, pv, pmt, fv, bgn) {
    if (i === 0) return pv + pmt * n + fv;
    const g = Math.pow(1 + i, n);
    return pv * g + pmt * (1 + i * (bgn ? 1 : 0)) * (g - 1) / i + fv;
  }
  function tvm(solveFor, t) {   // t: {N, IY, PV, PMT, FV, PY, CY, BGN}
    const S = t.BGN ? 1 : 0, i = per(t.IY, t.PY, t.CY), n = t.N;
    const k = (x) => (Math.abs(x) < 1e-11 ? 0 : x);
    switch (solveFor) {
      case 'N': {
        if (i === 0) { if (t.PMT === 0) fail(); return -(t.PV + t.FV) / t.PMT; }
        const a = t.PMT * (1 + i * S), num = a - t.FV * i, den = a + t.PV * i;
        if (num / den <= 0) fail('Error 5');
        return Math.log(num / den) / Math.log(1 + i);
      }
      case 'PV': { if (i === 0) return k(-(t.PMT * n + t.FV)); const g = Math.pow(1 + i, n); return k(-(t.PMT * (1 + i * S) * (g - 1) / i + t.FV) / g); }
      case 'PMT': { if (i === 0) { if (n === 0) fail(); return k(-(t.PV + t.FV) / n); } const g = Math.pow(1 + i, n); if (g === 1) fail(); return k(-(t.PV * g + t.FV) * i / ((1 + i * S) * (g - 1))); }
      case 'FV': { if (i === 0) return k(-(t.PV + t.PMT * n)); const g = Math.pow(1 + i, n); return k(-(t.PV * g + t.PMT * (1 + i * S) * (g - 1) / i)); }
      case 'IY': {
        const f = (r) => tvmF(n, r, t.PV, t.PMT, t.FV, S);
        let r = solveRate(f, 0.01);
        return 100 * t.CY * (Math.pow(1 + r, t.PY / t.CY) - 1);
      }
    }
  }
  function solveRate(f, guess) {
    // bracket on (-0.99, 10) then Newton/secant with bisection fallback
    let lo = -0.999999, hi = 10, flo = f(lo), fhi = f(hi);
    let r = guess;
    for (let k = 0; k < 100; k++) {
      const h = 1e-7, fr = f(r), d = (f(r + h) - fr) / h;
      if (Math.abs(fr) < 1e-12) return r;
      let nr = d ? r - fr / d : NaN;
      if (!isFinite(nr) || nr <= -1) break;
      if (Math.abs(nr - r) < 1e-14) return nr;
      r = nr;
    }
    if (Math.sign(flo) === Math.sign(fhi)) {   // scan for a sign change
      let prev = lo, fp = flo; let found = false;
      for (let x = -0.99; x <= 10; x += 0.01) { const fx = f(x); if (Math.sign(fx) !== Math.sign(fp)) { lo = prev; hi = x; found = true; break; } prev = x; fp = fx; }
      if (!found) fail('Error 7');
    }
    for (let k = 0; k < 300; k++) { const m = (lo + hi) / 2, fm = f(m); if (Math.sign(fm) === Math.sign(f(lo))) lo = m; else hi = m; if (hi - lo < 1e-15) break; }
    return (lo + hi) / 2;
  }
  /* ---------- amortization ---------- */
  function amort(t, p1, p2, dec) {
    if (p1 < 1 || p2 < p1) fail();
    const i = per(t.IY, t.PY, t.CY), rnd = (x) => (dec === null || dec >= 9 ? x : Math.round(x * 10 ** dec) / 10 ** dec);
    let bal = rnd(t.PV), prn = 0, int = 0, carry = 0;
    for (let k = 1; k <= p2; k++) {
      let ip;
      if (t.BGN) { ip = carry; bal = rnd(bal + t.PMT); carry = rnd(bal * i); bal = rnd(bal + carry); }
      else { ip = rnd(bal * i); bal = rnd(bal + ip + t.PMT); }
      if (k >= p1) { prn += t.PMT + ip; int += -ip; }
    }
    if (t.BGN) bal = rnd(bal - carry);   // balance right after the p2 payment
    return { BAL: bal, PRN: rnd(prn), INT: rnd(int) };
  }
  /* ---------- cash flows ---------- */
  const expand = (cf) => { const out = [cf.CF0]; for (const c of cf.list) for (let k = 0; k < c.f; k++) out.push(c.v); return out; };
  function npv(cf, rate) { const r = rate / 100; return expand(cf).reduce((s, v, t) => s + v / Math.pow(1 + r, t), 0); }
  function irr(cf) {
    const flows = expand(cf);
    if (!flows.some((v) => v > 0) || !flows.some((v) => v < 0)) fail('Error 5');
    return 100 * solveRate((r) => flows.reduce((s, v, t) => s + v / Math.pow(1 + r, t), 0), 0.1);
  }
  function nfv(cf, rate) { const n = expand(cf).length - 1; return npv(cf, rate) * Math.pow(1 + rate / 100, n); }
  function payback(cf, rate, discounted) {
    const r = rate / 100, flows = expand(cf);
    let cum = flows[0];
    for (let t = 1; t < flows.length; t++) {
      const v = discounted ? flows[t] / Math.pow(1 + r, t) : flows[t];
      if (cum < 0 && cum + v >= 0) return t - 1 + (-cum) / v;
      cum += v;
    }
    fail('Error 5');
  }
  function mirr(cf, finRate, reinvRate) {
    const flows = expand(cf), n = flows.length - 1, f = finRate / 100, ri = reinvRate / 100;
    const pvNeg = flows.reduce((s, v, t) => s + (v < 0 ? v / Math.pow(1 + f, t) : 0), 0);
    const fvPos = flows.reduce((s, v, t) => s + (v > 0 ? v * Math.pow(1 + ri, n - t) : 0), 0);
    if (pvNeg === 0 || fvPos === 0) fail();
    return 100 * (Math.pow(fvPos / -pvNeg, 1 / n) - 1);
  }
  /* ---------- dates (MM.DDYY or DD.MMYY) ---------- */
  function parseDate(x, fmt = 'US') {
    const a = Math.abs(x), s = a.toFixed(4); const [ip, fp] = s.split('.');
    let m, d; if (fmt === 'US') { m = Number(ip); d = Number(fp.slice(0, 2)); } else { d = Number(ip); m = Number(fp.slice(0, 2)); }
    let y = Number(fp.slice(2, 4)); y += y < 50 ? 2000 : 1900;
    const dt = new Date(Date.UTC(y, m - 1, d));
    if (dt.getUTCMonth() !== m - 1 || dt.getUTCDate() !== d) fail('Error 6');
    return { y, m, d };
  }
  function fmtDate(o, fmt = 'US') { const yy = o.y % 100; return fmt === 'US' ? Number(o.m + '.' + String(o.d).padStart(2, '0') + String(yy).padStart(2, '0')) : Number(o.d + '.' + String(o.m).padStart(2, '0') + String(yy).padStart(2, '0')); }
  const dayNum = (o) => Date.UTC(o.y, o.m - 1, o.d) / 864e5;
  function days(d1, d2, basis) {
    if (basis === '360') {   // 30/360
      let D1 = Math.min(d1.d, 30), D2 = d2.d; if (D2 === 31 && D1 >= 30) D2 = 30;
      return (d2.y - d1.y) * 360 + (d2.m - d1.m) * 30 + (D2 - D1);
    }
    return dayNum(d2) - dayNum(d1);
  }
  function addDays(d1, n) { const t = new Date((dayNum(d1) + n) * 864e5); return { y: t.getUTCFullYear(), m: t.getUTCMonth() + 1, d: t.getUTCDate() }; }
  const weekday = (o) => ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'][new Date(dayNum(o) * 864e5).getUTCDay()];
  function addMonths(o, k) { const t = new Date(Date.UTC(o.y, o.m - 1 + k, 1)); const last = new Date(Date.UTC(t.getUTCFullYear(), t.getUTCMonth() + 1, 0)).getUTCDate(); return { y: t.getUTCFullYear(), m: t.getUTCMonth() + 1, d: Math.min(o.d, last) }; }
  /* ---------- bonds (SIA) ---------- */
  function bondSetup(b) {
    const sd = parseDate(b.SDT, b.fmt), rd = parseDate(b.RDT, b.fmt), M = b.freq;
    if (dayNum(rd) <= dayNum(sd)) fail('Error 6');
    let next = rd, k = 0;
    while (dayNum(addMonths(rd, -(12 / M) * (k + 1))) > dayNum(sd)) k++;
    next = addMonths(rd, -(12 / M) * k); const prev = addMonths(rd, -(12 / M) * (k + 1));
    const N = k + 1;
    let E, A, DSC;
    if (b.basis === '360') { E = 360 / M; A = days(prev, sd, '360'); DSC = E - A; }
    else { E = days(prev, next, 'ACT'); A = days(prev, sd, 'ACT'); DSC = E - A; }
    return { N, E, A, DSC, M };
  }
  function bondPrice(b, yld) {
    const { N, E, A, DSC, M } = bondSetup(b), C = b.CPN, RV = b.RV, Y = yld / 100;
    let p;
    if (N === 1) p = (RV + C / M) / (1 + (DSC / E) * (Y / M)) - (A / E) * (C / M);
    else { p = RV / Math.pow(1 + Y / M, N - 1 + DSC / E); for (let k = 1; k <= N; k++) p += (C / M) / Math.pow(1 + Y / M, k - 1 + DSC / E); p -= (A / E) * (C / M); }
    return { PRI: p, AI: (A / E) * (C / M) };
  }
  function bondYield(b, price) {
    let lo = -0.99 * 100 * b.freq, hi = 1000, f = (y) => bondPrice(b, y).PRI - price;
    for (let k = 0; k < 200; k++) { const m = (lo + hi) / 2; if (f(m) > 0) lo = m; else hi = m; }
    return (lo + hi) / 2;
  }
  function bondDuration(b, yld) {   // modified duration
    const h = 1e-4, p0 = bondPrice(b, yld).PRI + bondPrice(b, yld).AI, p1 = bondPrice(b, yld + h).PRI + bondPrice(b, yld + h).AI;
    return -(p1 - p0) / h / p0 * 100;
  }
  /* ---------- depreciation ---------- */
  function depr(d, yr) {   // d: {method, LIF, M01, DB, CST, SAL}
    const L = d.LIF, base = d.CST - d.SAL; if (L <= 0) fail();
    const f1 = (13 - (d.M01 || 1)) / 12;                       // share of the first year (M01 may be fractional)
    let rbv = d.CST, dep = 0;
    for (let y = 1; y <= yr; y++) {
      const share = y === 1 ? f1 : 1;
      if (d.method === 'SL') dep = Math.min(rbv - d.SAL, (base / L) * share);
      else if (d.method === 'SYD') { const sum = (L * (L + 1)) / 2, k = L - y + 1; dep = Math.min(rbv - d.SAL, Math.max(0, (base * k) / sum)); }
      else {
        let db = rbv * (d.DB / 100) / L * share;
        if (d.method === 'DBX') { const left = L - (y - 1) + (1 - f1); const sl = left > 0 ? (rbv - d.SAL) / left : 0; if (sl > db) db = sl; }
        dep = Math.max(0, Math.min(db, rbv - d.SAL));
      }
      rbv -= dep;
    }
    return { DEP: dep, RBV: rbv, RDV: rbv - d.SAL };
  }
  /* ---------- small solvers ---------- */
  const solve1 = (f, guess = 1) => { let a = guess, b = guess * 1.1 + 0.1; for (let k = 0; k < 100; k++) { const fa = f(a), fb = f(b); if (Math.abs(fb) < 1e-12) return b; if (fb === fa) break; const c = b - fb * (b - a) / (fb - fa); a = b; b = c; } if (!isFinite(b)) fail(); return b; };
  /* ---------- regressions ---------- */
  function regress(pts, kind) {    // pts: [{x,y}] → {a,b,r}
    const tx = (x) => (kind === 'LN' || kind === 'PWR' ? Math.log(x) : x), ty = (y) => (kind === 'EXP' || kind === 'PWR' ? Math.log(y) : y);
    const n = pts.length; if (n < 2) fail('Error 2');
    let sx = 0, sy = 0, sxx = 0, syy = 0, sxy = 0;
    for (const p of pts) { const X = tx(p.x), Y = ty(p.y); if (!isFinite(X) || !isFinite(Y)) fail('Error 2'); sx += X; sy += Y; sxx += X * X; syy += Y * Y; sxy += X * Y; }
    const b = (n * sxy - sx * sy) / (n * sxx - sx * sx), a0 = (sy - b * sx) / n, r = (n * sxy - sx * sy) / Math.sqrt((n * sxx - sx * sx) * (n * syy - sy * sy));
    if (kind === 'EXP') return { a: Math.exp(a0), b: Math.exp(b), r, f: (x) => Math.exp(a0) * Math.exp(b) ** x, inv: (y) => (Math.log(y) - a0) / b };
    if (kind === 'PWR') return { a: Math.exp(a0), b, r, f: (x) => Math.exp(a0) * x ** b, inv: (y) => Math.exp((Math.log(y) - a0) / b) };
    if (kind === 'LN') return { a: a0, b, r, f: (x) => a0 + b * Math.log(x), inv: (y) => Math.exp((y - a0) / b) };
    return { a: a0, b, r, f: (x) => a0 + b * x, inv: (y) => (y - a0) / b };
  }
  const api = { FinError, fail, per, tvm, tvmF, amort, npv, irr, nfv, payback, mirr, parseDate, fmtDate, days, addDays, weekday, bondPrice, bondYield, bondDuration, depr, solve1, regress };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Fin = api;
})(typeof self !== 'undefined' ? self : this);
