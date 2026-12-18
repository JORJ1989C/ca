/* Exact fractions with BigInt. Fractions are NOT auto-reduced, so the
   elementary calculator can show unsimplified results and simplify step by step. */
(function (root) {
  const abs = (a) => (a < 0n ? -a : a);
  function gcd(a, b) { a = abs(a); b = abs(b); while (b) { [a, b] = [b, a % b]; } return a; }
  function lcm(a, b) { return (abs(a) / gcd(a, b)) * abs(b); }
  function smallestFactor(n) {
    n = abs(n);
    if (n < 2n) return 1n;
    for (let p = 2n; p * p <= n; p += (p === 2n ? 1n : 2n)) if (n % p === 0n) return p;
    return n;
  }

  class Frac {
    constructor(n, d = 1n) {
      n = BigInt(n); d = BigInt(d);
      if (d === 0n) throw new Error('DIVIDE BY 0');
      if (d < 0n) { n = -n; d = -d; }
      this.n = n; this.d = d;
    }
    static of(x) { return x instanceof Frac ? x : new Frac(BigInt(x), 1n); }
    add(o) {
      if (this.d === o.d) return new Frac(this.n + o.n, this.d);
      const L = lcm(this.d, o.d);
      return new Frac(this.n * (L / this.d) + o.n * (L / o.d), L);
    }
    sub(o) { return this.add(new Frac(-o.n, o.d)); }
    mul(o) { return new Frac(this.n * o.n, this.d * o.d); }
    div(o) { if (o.n === 0n) throw new Error('DIVIDE BY 0'); return new Frac(this.n * o.d, this.d * o.n); }
    neg() { return new Frac(-this.n, this.d); }
    reduced() { const g = gcd(this.n, this.d) || 1n; return new Frac(this.n / g, this.d / g); }
    canSimplify() { return this.d !== 1n && gcd(this.n, this.d) > 1n; }
    /* One simplification step. With factor f, divide by f if it is common.
       Without, divide by the smallest common prime factor. Returns {frac, factor} or null. */
    simpStep(f) {
      const g = gcd(this.n, this.d);
      if (g <= 1n) return null;
      if (f !== undefined && f !== null) {
        f = BigInt(f);
        if (f <= 1n || this.n % f !== 0n || this.d % f !== 0n) return null;
        return { frac: new Frac(this.n / f, this.d / f), factor: f };
      }
      const p = smallestFactor(g);
      return { frac: new Frac(this.n / p, this.d / p), factor: p };
    }
    isInt() { return this.n % this.d === 0n; }
    toNumber() {
      // precise enough for display: scale before dividing
      const s = 10n ** 20n;
      const q = (this.n * s) / this.d;
      return Number(q) / 1e20;
    }
    cmp(o) { const a = this.n * o.d, b = o.n * this.d; return a < b ? -1 : a > b ? 1 : 0; }
    /* parts for mixed display: {sign, whole, num, den} */
    mixed() {
      const sign = this.n < 0n ? -1 : 1;
      const n = abs(this.n);
      return { sign, whole: n / this.d, num: n % this.d, den: this.d };
    }
  }
  const api = { Frac, gcd, lcm, smallestFactor };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.FracLib = api;
})(typeof self !== 'undefined' ? self : this);
