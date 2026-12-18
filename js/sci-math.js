/* Shared math for the scientific simulators: angle modes, trig with exact
   zeros, factorial and combinatorics, DMS, polar/rectangular, one- and
   two-variable statistics, and number formatting (FLO / FIX / SCI / ENG). */
(function (root) {
  class SciError extends Error {}
  const err = (m = 'Error') => { throw new SciError(m); };
  const clean = (x) => (Math.abs(x) < 1e-13 ? 0 : Number(x.toPrecision(14)));
  const toRad = (x, m) => (m === 'RAD' ? x : m === 'GRAD' ? (x * Math.PI) / 200 : (x * Math.PI) / 180);
  const fromRad = (x, m) => (m === 'RAD' ? x : m === 'GRAD' ? (x * 200) / Math.PI : (x * 180) / Math.PI);
  const angUnit = (m) => (m === 'RAD' ? Math.PI : m === 'GRAD' ? 200 : 180);
  function trig(f, x, mode) {
    if (f === 'tan') { // tan of odd multiples of 90° is undefined
      const u = angUnit(mode) / 2, q = x / u;
      if (Math.abs(q - Math.round(q)) < 1e-12 && Math.round(q) % 2 !== 0) err();
    }
    const r = toRad(x, mode);
    const v = f === 'sin' ? Math.sin(r) : f === 'cos' ? Math.cos(r) : Math.tan(r);
    return clean(v);
  }
  function itrig(f, x, mode) {
    if ((f === 'asin' || f === 'acos') && Math.abs(x) > 1) err();
    const v = f === 'asin' ? Math.asin(x) : f === 'acos' ? Math.acos(x) : Math.atan(x);
    return clean(fromRad(v, mode));
  }
  function hyp(f, x) {
    switch (f) {
      case 'sinh': return Math.sinh(x); case 'cosh': return Math.cosh(x); case 'tanh': return Math.tanh(x);
      case 'asinh': return Math.asinh(x);
      case 'acosh': if (x < 1) err(); return Math.acosh(x);
      case 'atanh': if (Math.abs(x) >= 1) err(); return Math.atanh(x);
    }
  }
  function fact(n) {
    if (!Number.isInteger(n) || n < 0 || n > 69) err();
    let r = 1; for (let i = 2; i <= n; i++) r *= i; return r;
  }
  function nPr(n, r) { if (!Number.isInteger(n) || !Number.isInteger(r) || n < 0 || r < 0 || r > n) err(); let p = 1; for (let i = 0; i < r; i++) p *= n - i; return p; }
  function nCr(n, r) { if (!Number.isInteger(n) || !Number.isInteger(r) || n < 0 || r < 0 || r > n) err(); r = Math.min(r, n - r); let c = 1; for (let i = 1; i <= r; i++) c = (c * (n - r + i)) / i; return Math.round(c); }
  function log10(x) { if (x <= 0) err(); return clean(Math.log10(x)); }
  function ln(x) { if (x <= 0) err(); return clean(Math.log(x)); }
  function pow(x, y) {
    if (x < 0 && !Number.isInteger(y)) {
      const inv = 1 / y, k = Math.round(inv);        // odd roots of negatives
      if (Math.abs(inv - k) < 1e-12 && k % 2 !== 0) return -Math.pow(-x, y);
      err();
    }
    if (x === 0 && y < 0) err();
    if (x === 0 && y === 0) err();
    return Math.pow(x, y);
  }
  function xroot(x, y) { if (y === 0) err(); return pow(x, 1 / y); }   // y x√ x  (x-th root of y in TI order handled by caller)
  /* DMS */
  function toDMSdec(x) {                    // decimal degrees → D.MMSS
    const s = Math.sign(x) || 1; x = Math.abs(x);
    let d = Math.floor(x), mm = (x - d) * 60, m = Math.floor(mm + 1e-9), ss = (mm - m) * 60;
    ss = Math.round(ss * 1e6) / 1e6;
    if (ss >= 60) { ss -= 60; m++; } if (m >= 60) { m -= 60; d++; }
    return s * (d + m / 100 + ss / 10000);
  }
  function fromDMSdec(x) {                  // D.MMSS → decimal degrees
    const s = Math.sign(x) || 1; x = Math.abs(x);
    const d = Math.floor(x), rest = Math.round((x - d) * 1e10) / 1e10;
    const m = Math.floor(rest * 100 + 1e-9), ss = (rest * 100 - m) * 100;
    if (m >= 60 || ss >= 60 + 1e-6) err();
    return s * (d + m / 60 + ss / 3600);
  }
  function dmsParts(x) {
    const s = Math.sign(x) < 0 ? '-' : ''; x = Math.abs(x);
    let d = Math.floor(x), mm = (x - d) * 60, m = Math.floor(mm + 1e-9), ss = Math.round((mm - m) * 60 * 100) / 100;
    if (ss >= 60) { ss -= 60; m++; } if (m >= 60) { m -= 60; d++; }
    return `${s}${d}°${m}'${ss}"`;
  }
  /* polar / rectangular (angles in current mode) */
  const R2P = (x, y, mode) => ({ r: Math.hypot(x, y), t: clean(fromRad(Math.atan2(y, x), mode)) });
  const P2R = (r, t, mode) => ({ x: clean(r * Math.cos(toRad(t, mode))), y: clean(r * Math.sin(toRad(t, mode))) });

  /* statistics */
  class Stats {
    constructor() { this.clear(); }
    clear() { this.pts = []; }
    add(x, f = 1, y = null) { if (!Number.isInteger(f) || f < 0 || f > 99) err(); this.pts.push({ x, y, f }); }
    remove(x, f = 1, y = null) {
      const i = this.pts.findIndex((p) => p.x === x && p.y === y && p.f === f);
      if (i < 0) err(); this.pts.splice(i, 1);
    }
    get n() { return this.pts.reduce((a, p) => a + p.f, 0); }
    sum(fn) { return this.pts.reduce((a, p) => a + p.f * fn(p), 0); }
    vars() {
      const n = this.n;
      const Sx = this.sum((p) => p.x), Sx2 = this.sum((p) => p.x * p.x);
      const hasY = this.pts.some((p) => p.y !== null);
      const Sy = this.sum((p) => p.y ?? 0), Sy2 = this.sum((p) => (p.y ?? 0) ** 2), Sxy = this.sum((p) => p.x * (p.y ?? 0));
      const mx = n ? Sx / n : NaN, my = n ? Sy / n : NaN;
      const vx = n ? Sx2 - (Sx * Sx) / n : NaN, vy = n ? Sy2 - (Sy * Sy) / n : NaN, cxy = n ? Sxy - (Sx * Sy) / n : NaN;
      const b = vx ? cxy / vx : NaN, a = my - b * mx, r = vx && vy ? cxy / Math.sqrt(vx * vy) : NaN;
      const sd = (v, d) => (d > 0 ? Math.sqrt(Math.max(0, v) / d) : NaN);
      return { n, mx, Sx: sd(vx, n - 1), sx: sd(vx, n), sumx: Sx, sumx2: Sx2, my, Sy: sd(vy, n - 1), sy: sd(vy, n), sumy: Sy, sumy2: Sy2, sumxy: Sxy, a, b, r, hasY };
    }
  }

  /* formatting: returns {mant, exp} for a 7-segment display, or text */
  function format(x, o = {}) {
    const digits = o.digits || 10, mode = o.mode || 'FLO', fix = o.fix ?? null;
    if (!isFinite(x) || Math.abs(x) >= 1e100) err();
    if (x === 0) return { mant: fix !== null && fix > 0 && mode === 'FLO' ? (0).toFixed(Math.min(fix, digits - 1)) : '0', exp: null };
    if (Math.abs(x) < 1e-99) return { mant: '0', exp: null };
    const a = Math.abs(x), sign = x < 0 ? '-' : '';
    const sci = (engStep) => {
      let e = Math.floor(Math.log10(a)), m = a / 10 ** e;
      if (Number(m.toPrecision(digits)) >= 10) { m /= 10; e++; }
      if (engStep) { const k = ((e % 3) + 3) % 3; e -= k; m *= 10 ** k; }
      const intD = String(Math.floor(m)).length;
      let dec = fix !== null ? fix : digits - intD;
      dec = Math.min(dec, digits - intD);
      const rnd = (v, d) => (Math.round(v * 10 ** d * (1 + 1e-13)) / 10 ** d).toFixed(d);
      let s = rnd(Number(m.toPrecision(digits)), dec);
      if (Number(s) >= (engStep ? 1000 : 10)) { m /= engStep ? 1000 : 10; e += engStep ? 3 : 1; s = Number(m.toPrecision(digits)).toFixed(Math.max(0, dec)); }
      if (fix === null && s.includes('.')) s = s.replace(/0+$/, '').replace(/\.$/, '');
      return { mant: sign + s, exp: e };
    };
    if (mode === 'SCI') return sci(false);
    if (mode === 'ENG') return sci(true);
    // floating
    if (a >= 10 ** digits || a < 10 ** -(digits - 1)) {
      if (fix !== null && a < 1 && a >= 10 ** -(digits - 1)) { /* fall through to fixed */ } else return sci(false);
    }
    const intD = a < 1 ? 1 : Math.floor(Math.log10(a)) + 1;
    let dec = Math.max(0, digits - intD);
    if (fix !== null) dec = Math.min(dec, fix);
    let s = (Math.round(a * 10 ** dec) / 10 ** dec).toFixed(dec);
    if (Number(s) >= 10 ** digits) return sci(false);
    if (fix === null && s.includes('.')) s = s.replace(/0+$/, '').replace(/\.$/, '');
    if (fix === null && Number(s) === 0) return sci(false);
    return { mant: sign + s, exp: null };
  }

  const api = { SciError, err, clean, toRad, fromRad, trig, itrig, hyp, fact, nPr, nCr, log10, ln, pow, xroot, toDMSdec, fromDMSdec, dmsParts, R2P, P2R, Stats, format };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.SciMath = api;
})(typeof self !== 'undefined' ? self : this);
