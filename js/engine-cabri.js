/* Cabri Jr-style interactive geometry for the TI-84 exhibits, written for this museum.
   Objects keep their definitions (point on, intersection, perpendicular, image under a
   transformation, measurement…) and are recomputed every frame, so dragging a point
   moves everything built from it. Cursor with the arrows, ENTER to pick or grab;
   F1–F5 open the File, Creation, Construction, Transformation and Measure menus. */
(function (root) {
  const isNode = typeof module !== 'undefined' && module.exports;
  const Ti84 = isNode ? require('./engine-apps84.js').Ti84 : root.Ti84;
  const P = Ti84.prototype;
  const store = {
    get(k) { try { const v = root.localStorage && root.localStorage.getItem(k); return v ? JSON.parse(v) : null; } catch (e) { return null; } },
    set(k, v) { try { if (root.localStorage) root.localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* storage unavailable */ } },
  };
  const SOFT = ['y=', 'window', 'zoom', 'trace', 'graph'];
  const EPS = 1e-9;

  /* ---------------- geometry ---------------- */
  const sub = (a, b) => ({ x: a.x - b.x, y: a.y - b.y }), add = (a, b) => ({ x: a.x + b.x, y: a.y + b.y }), mul = (a, k) => ({ x: a.x * k, y: a.y * k });
  const dot = (a, b) => a.x * b.x + a.y * b.y, crs = (a, b) => a.x * b.y - a.y * b.x, len = (a) => Math.hypot(a.x, a.y), dist = (a, b) => len(sub(a, b));
  const isPt = (g) => g && g.x !== undefined, isLin = (g) => g && ['line', 'seg', 'ray'].includes(g.kind), isCirc = (g) => g && g.kind === 'circ', isPoly = (g) => g && g.kind === 'poly';
  const isCurve = (g) => isLin(g) || isCirc(g) || isPoly(g);
  const inRange = (kind, t) => (kind === 'seg' ? t >= -EPS && t <= 1 + EPS : kind === 'ray' ? t >= -EPS : true);
  function lin(p, q, kind) { if (!p || !q) return null; const d = sub(q, p); return len(d) < EPS ? null : { kind, p, d }; }
  function edges(g) { return g.pts.map((p, i) => ({ kind: 'seg', p, d: sub(g.pts[(i + 1) % g.pts.length], p) })); }
  function intersect(A, B) {
    if (isPoly(A) || isPoly(B)) { const out = []; for (const a of isPoly(A) ? edges(A) : [A]) for (const b of isPoly(B) ? edges(B) : [B]) for (const p of intersect(a, b)) if (p) out.push(p); return [out[0] || null, out[1] || null]; }
    if (isLin(A) && isLin(B)) {
      const det = crs(A.d, B.d); if (Math.abs(det) < EPS) return [null, null];
      const w = sub(B.p, A.p), t = crs(w, B.d) / det, s = crs(w, A.d) / det;
      return [inRange(A.kind, t) && inRange(B.kind, s) ? add(A.p, mul(A.d, t)) : null, null];
    }
    if (isCirc(A) && isLin(B)) return intersect(B, A);
    if (isLin(A) && isCirc(B)) {
      const f = sub(A.p, B.c), a = dot(A.d, A.d), b = 2 * dot(f, A.d), c = dot(f, f) - B.r * B.r, D = b * b - 4 * a * c;
      if (D < -EPS) return [null, null];
      const sq = Math.sqrt(Math.max(0, D)), ts = [(-b - sq) / (2 * a), (-b + sq) / (2 * a)];
      return ts.map((t) => (inRange(A.kind, t) ? add(A.p, mul(A.d, t)) : null));
    }
    if (isCirc(A) && isCirc(B)) {
      const d = dist(A.c, B.c); if (d < EPS || d > A.r + B.r + EPS || d < Math.abs(A.r - B.r) - EPS) return [null, null];
      const a = (A.r * A.r - B.r * B.r + d * d) / (2 * d), h = Math.sqrt(Math.max(0, A.r * A.r - a * a)), m = add(A.c, mul(sub(B.c, A.c), a / d)), u = mul(sub(B.c, A.c), 1 / d);
      return [{ x: m.x + h * u.y, y: m.y - h * u.x }, { x: m.x - h * u.y, y: m.y + h * u.x }];
    }
    return [null, null];
  }
  function pointOn(g, t) {
    if (isLin(g)) { const tt = g.kind === 'seg' ? Math.max(0, Math.min(1, t)) : g.kind === 'ray' ? Math.max(0, t) : t; return add(g.p, mul(g.d, tt)); }
    if (isCirc(g)) return { x: g.c.x + g.r * Math.cos(t), y: g.c.y + g.r * Math.sin(t) };
    if (isPoly(g)) { const E = edges(g), L = E.map((e) => len(e.d)), tot = L.reduce((x, y) => x + y, 0); let s = (((t % 1) + 1) % 1) * tot; for (let i = 0; i < E.length; i++) { if (s <= L[i] || i === E.length - 1) return add(E[i].p, mul(E[i].d, L[i] ? Math.min(1, s / L[i]) : 0)); s -= L[i]; } }
    return null;
  }
  function project(g, p) {         // parameter of the nearest point on g
    if (isLin(g)) { let t = dot(sub(p, g.p), g.d) / dot(g.d, g.d); if (g.kind === 'seg') t = Math.max(0, Math.min(1, t)); if (g.kind === 'ray') t = Math.max(0, t); return t; }
    if (isCirc(g)) return Math.atan2(p.y - g.c.y, p.x - g.c.x);
    if (isPoly(g)) { const E = edges(g), L = E.map((e) => len(e.d)), tot = L.reduce((x, y) => x + y, 0); let best = Infinity, bt = 0, acc = 0; E.forEach((e, i) => { const t = Math.max(0, Math.min(1, dot(sub(p, e.p), e.d) / (dot(e.d, e.d) || 1))), q = add(e.p, mul(e.d, t)), d = dist(p, q); if (d < best) { best = d; bt = (acc + t * L[i]) / tot; } acc += L[i]; }); return bt; }
    return 0;
  }
  function distTo(g, p) {
    if (isPt(g)) return dist(g, p);
    if (isLin(g)) return dist(p, pointOn(g, project(g, p)));
    if (isCirc(g)) return Math.abs(dist(p, g.c) - g.r);
    if (isPoly(g)) return Math.min(...edges(g).map((e) => distTo(e, p)));
    return Infinity;
  }
  function mapGeom(G, T) {
    if (!G) return null;
    if (isPt(G)) return T.pt(G);
    if (isLin(G)) { const p = T.pt(G.p), q = T.pt(add(G.p, G.d)); return { kind: G.kind, p, d: sub(q, p) }; }
    if (isCirc(G)) return { kind: 'circ', c: T.pt(G.c), r: G.r * T.k };
    if (isPoly(G)) return { kind: 'poly', pts: G.pts.map(T.pt) };
    return null;
  }
  const shoelace = (pts) => Math.abs(pts.reduce((s, p, i) => s + crs(p, pts[(i + 1) % pts.length]), 0)) / 2;
  const fmt2 = (v) => (Math.abs(v) < 0.005 ? '0' : (Math.round(v * 100) / 100).toFixed(2).replace(/\.?0+$/, '')).replace('-', '−');

  /* ---------------- figure model ---------------- */
  const REF_KEYS = ['p', 'q', 'c', 'on', 'a', 'b', 'v', 'l', 's', 'src', 'r1', 'r2', 'pt', 'drv', 'n1', 'n2', 'o'];
  const refsOf = (o) => REF_KEYS.map((k) => o[k]).filter((x) => x !== undefined && x !== null).concat(o.pts || [], o.refs || []);
  P.cjCompute = function (o, get) {
    switch (o.type) {
      case 'pt': return { x: o.x, y: o.y };
      case 'pton': { const g = get(o.on); return isCurve(g) ? pointOn(g, o.t) : null; }
      case 'ptint': { const A = get(o.a), B = get(o.b); return isCurve(A) && isCurve(B) ? intersect(A, B)[o.k] : null; }
      case 'mid': { if (o.s) { const S = get(o.s); return isLin(S) ? add(S.p, mul(S.d, 0.5)) : null; } const a = get(o.a), b = get(o.b); return a && b ? mul(add(a, b), 0.5) : null; }
      case 'line': case 'seg': case 'ray': return lin(get(o.p), get(o.q), o.type);
      case 'circ': { const c = get(o.c), p = get(o.p); return c && p ? { kind: 'circ', c, r: dist(c, p) } : null; }
      case 'compass': { const c = get(o.c); let r; if (o.s) { const S = get(o.s); r = S ? len(S.d) : null; } else { const a = get(o.r1), b = get(o.r2); r = a && b ? dist(a, b) : null; } return c && r !== null && r > EPS ? { kind: 'circ', c, r } : null; }
      case 'poly': { const pts = o.pts.map(get); return pts.every(Boolean) ? { kind: 'poly', pts } : null; }
      case 'perp': case 'par': { const p = get(o.p), L = get(o.l); if (!p || !isLin(L)) return null; return { kind: 'line', p, d: o.type === 'perp' ? { x: -L.d.y, y: L.d.x } : L.d }; }
      case 'pbis': { let a, b; if (o.s) { const S = get(o.s); if (!isLin(S)) return null; a = S.p; b = add(S.p, S.d); } else { a = get(o.a); b = get(o.b); } if (!a || !b || dist(a, b) < EPS) return null; const d = sub(b, a); return { kind: 'line', p: mul(add(a, b), 0.5), d: { x: -d.y, y: d.x } }; }
      case 'abis': { const a = get(o.a), v = get(o.v), b = get(o.b); if (!a || !v || !b) return null; const u1 = sub(a, v), u2 = sub(b, v); if (len(u1) < EPS || len(u2) < EPS) return null; let d = add(mul(u1, 1 / len(u1)), mul(u2, 1 / len(u2))); if (len(d) < EPS) d = { x: -u1.y, y: u1.x }; return { kind: 'ray', p: v, d }; }
      case 'img': {
        const S = get(o.src); if (!S) return null;
        let T;
        if (o.kind === 'reflect') { const L = get(o.l); if (!isLin(L)) return null; T = { k: 1, pt: (p) => { const t = dot(sub(p, L.p), L.d) / dot(L.d, L.d), f = add(L.p, mul(L.d, t)); return sub(mul(f, 2), p); } }; }
        else if (o.kind === 'sym') { const c = get(o.c); if (!c) return null; T = { k: 1, pt: (p) => sub(mul(c, 2), p) }; }
        else if (o.kind === 'translate') { const a = get(o.a), b = get(o.b); if (!a || !b) return null; const v = sub(b, a); T = { k: 1, pt: (p) => add(p, v) }; }
        else if (o.kind === 'rotate') { const c = get(o.c), th = get(o.n1); if (!c || typeof th !== 'number') return null; const r = th * Math.PI / 180, co = Math.cos(r), si = Math.sin(r); T = { k: 1, pt: (p) => { const w = sub(p, c); return { x: c.x + w.x * co - w.y * si, y: c.y + w.x * si + w.y * co }; } }; }
        else if (o.kind === 'dilate') { const c = get(o.c), k = get(o.n1); if (!c || typeof k !== 'number') return null; T = { k: Math.abs(k), pt: (p) => add(c, mul(sub(p, c), k)) }; }
        return T ? mapGeom(S, T) : null;
      }
      case 'num': {
        const g = (id) => get(id);
        switch (o.kind) {
          case 'const': return o.v;
          case 'dist': { const a = g(o.a), b = g(o.b); return a && b ? dist(a, b) : null; }
          case 'len': { const G = g(o.o); return isLin(G) ? len(G.d) : isCirc(G) ? 2 * Math.PI * G.r : isPoly(G) ? edges(G).reduce((s, e) => s + len(e.d), 0) : null; }
          case 'area': { const G = g(o.o); return isCirc(G) ? Math.PI * G.r * G.r : isPoly(G) ? shoelace(G.pts) : null; }
          case 'angle': { const a = g(o.a), v = g(o.v), b = g(o.b); if (!a || !v || !b) return null; const u = sub(a, v), w = sub(b, v); if (len(u) < EPS || len(w) < EPS) return null; return Math.acos(Math.max(-1, Math.min(1, dot(u, w) / (len(u) * len(w))))) * 180 / Math.PI; }
          case 'slope': { const G = g(o.o); return isLin(G) && Math.abs(G.d.x) > EPS ? G.d.y / G.d.x : null; }
          case 'calc': { const a = g(o.n1), b = o.n2 !== undefined ? g(o.n2) : o.v; if (typeof a !== 'number' || typeof b !== 'number') return null; const r = o.op === '+' ? a + b : o.op === '−' ? a - b : o.op === '×' ? a * b : o.op === '÷' ? (b ? a / b : null) : Math.pow(a, b); return r === null || !isFinite(r) ? null : r; }
        }
        return null;
      }
      case 'coord': return get(o.o);
      case 'locus': return null;
    }
    return null;
  };
  P.cjEval = function () {
    const f = this.app.st.fig, by = {}; for (const o of f.objs) by[o.id] = o;
    const memo = new Map();
    const get = (id) => { if (memo.has(id)) return memo.get(id); memo.set(id, null); const o = by[id]; let v = null; if (o) { try { v = this.cjCompute(o, get); } catch (e) { v = null; } } memo.set(id, v); return v; };
    f.objs.forEach((o) => get(o.id));
    return { get, by };
  };

  /* ---------------- state, screen mapping ---------------- */
  P.cjNew = function () { return { objs: [], next: 1, axes: false }; };
  P.cjArea = function () { const sh = this.color ? 18 : 8, y0 = this.top, h = this.H - y0 - sh; return { x0: 0, y0, w: this.W, h, cx: this.W / 2, cy: y0 + h / 2, s: this.color ? 24 : 8 }; };
  P.cjToW = function (px, py) { const A = this.cjArea(); return { x: (px - A.cx) / A.s, y: (A.cy - py) / A.s }; };
  P.cjToS = function (p) { const A = this.cjArea(); return [A.cx + p.x * A.s, A.cy - p.y * A.s]; };
  P.cjState = function () {
    if (!this.appMem) this.appMem = {};
    if (!this.appMem.cabri) { const A = this.cjArea(); this.appMem.cabri = { fig: this.cjNew(), name: 'FIG1', cx: Math.round(A.cx), cy: Math.round(A.cy), tool: 'pointer', picks: [], grab: null, menu: null, msel: 0, undo: [], typing: null, prompt: '', arrow: { k: '', at: 0, step: 1 } }; }
    return this.appMem.cabri;
  };
  P.cjAdd = function (o) { const f = this.app.st.fig; o.id = f.next++; f.objs.push(o); return o.id; };
  P.cjSnap = function () { const s = this.app.st; s.undo.push(JSON.stringify(s.fig)); if (s.undo.length > 40) s.undo.shift(); };
  P.cjDelete = function (id) {
    const f = this.app.st.fig, gone = new Set([id]); let grew = true;
    while (grew) { grew = false; for (const o of f.objs) if (!gone.has(o.id) && refsOf(o).some((r) => gone.has(r))) { gone.add(o.id); grew = true; } }
    f.objs = f.objs.filter((o) => !gone.has(o.id));
  };

  /* ---------------- tools ---------------- */
  // slot codes: P point (made if needed), Pe existing point, L linear, C curve, O object, N number, Q point or segment, M point or measurable (segment, circle, polygon), A area (circle or polygon), On point-on, X anything (hide/clear)
  const TOOLS = {
    pointer: { label: 'Pointer', slots: [] },
    point: { label: 'Point', slots: ['P'] }, pointon: { label: 'Point on', slots: ['C'] }, inter: { label: 'Intersection', slots: ['C', 'C'] },
    line: { label: 'Line', slots: ['P', 'P'] }, seg: { label: 'Segment', slots: ['P', 'P'] }, ray: { label: 'Ray', slots: ['P', 'P'] }, circ: { label: 'Circle', slots: ['P', 'P'] },
    tri: { label: 'Triangle', slots: ['P', 'P', 'P'] }, poly: { label: 'Polygon', slots: ['P*'] },
    perp: { label: 'Perp.', slots: ['P', 'L'] }, par: { label: 'Parallel', slots: ['P', 'L'] }, pbis: { label: 'Perp. Bis.', slots: ['Q', 'P'] }, abis: { label: 'Angle Bis.', slots: ['P', 'P', 'P'] },
    mid: { label: 'Midpoint', slots: ['Q', 'P'] }, compass: { label: 'Compass', slots: ['Q', 'P', 'P'] }, locus: { label: 'Locus', slots: ['Pe', 'On'] },
    sym: { label: 'Symmetry', slots: ['O', 'P'] }, reflect: { label: 'Reflection', slots: ['O', 'L'] }, translate: { label: 'Translation', slots: ['O', 'P', 'P'] }, rotate: { label: 'Rotation', slots: ['O', 'P', 'N'] }, dilate: { label: 'Dilation', slots: ['O', 'P', 'N'] },
    dist: { label: 'D. & Length', slots: ['M', 'P'] }, area: { label: 'Area', slots: ['A'] }, angle: { label: 'Angle', slots: ['P', 'P', 'P'] }, slope: { label: 'Slope', slots: ['L'] },
    coord: { label: 'Coord. & Eq.', slots: ['O'] }, calc: { label: 'Calculate', slots: ['N', 'op', 'N'] }, hide: { label: 'Hide/Show', slots: ['X'] }, label: { label: 'Label', slots: ['Pe'] },
    clearobj: { label: 'Clear object', slots: ['X'] }, animate: { label: 'Animate', slots: ['On'] },
  };
  const MENUS = [
    ['F1', ['Undo', 'Animate', 'New', 'Open…', 'Save', 'Save as…', 'Quit']],
    ['F2', ['Pointer', 'Point', 'Point on', 'Intersection', 'Line', 'Segment', 'Ray', 'Circle', 'Triangle', 'Polygon']],
    ['F3', ['Perp.', 'Parallel', 'Perp. Bis.', 'Angle Bis.', 'Midpoint', 'Compass', 'Locus']],
    ['F4', ['Symmetry', 'Reflection', 'Translation', 'Rotation', 'Dilation']],
    ['F5', ['D. & Length', 'Area', 'Angle', 'Slope', 'Coord. & Eq.', 'Calculate', 'Hide/Show', 'Label', 'Show/Hide axes', 'Clear object', 'Clear all']],
  ];
  const toolByLabel = (l) => Object.keys(TOOLS).find((k) => TOOLS[k].label === l);
  // what the cursor is over, restricted to what a slot accepts
  P.cjHover = function (slot) {
    const s = this.app.st, E = this.cjEval(), here = this.cjToW(s.cx, s.cy), A = this.cjArea(), tol = (this.color ? 5 : 3) / A.s;
    let best = null, bd = Infinity;
    const want = (o, g) => {
      if (o.hidden && !(slot === 'X' && s.tool === 'hide')) return false;
      if (o.type === 'num' || o.type === 'coord') return slot === 'N' ? o.type === 'num' && typeof g === 'number' : slot === 'X' || slot === 'grab';
      if (o.type === 'locus') return slot === 'X';
      if (!g) return false;
      switch (slot) {
        case 'P': case 'Pe': case 'P*': return isPt(g);
        case 'On': return o.type === 'pton';
        case 'L': return isLin(g);
        case 'C': return isCurve(g);
        case 'O': return isPt(g) || isCurve(g);
        case 'Q': return isPt(g) || (isLin(g) && g.kind === 'seg');
        case 'M': return isPt(g) || (isLin(g) && g.kind === 'seg') || isCirc(g) || isPoly(g);
        case 'A': return isCirc(g) || isPoly(g);
        case 'X': case 'grab': return true;
        default: return false;
      }
    };
    for (const o of s.fig.objs) {
      const g = E.get(o.id); if (!want(o, g)) continue;
      let d;
      if (o.type === 'num' || o.type === 'coord') { const t = this.cjText(o, E), w = (t.length * 6 + 2) / A.s, h = 10 / A.s, p = this.cjToW(o.px, o.py); d = here.x >= p.x - 1 / A.s && here.x <= p.x + w && here.y >= p.y - 1 / A.s && here.y <= p.y + h ? 0 : Infinity; }
      else d = distTo(g, here) - (isPt(g) ? tol * 0.6 : 0);
      if (d < bd) { bd = d; best = o; }
    }
    return bd <= tol ? best : null;
  };
  P.cjSlotNow = function () { const s = this.app.st, T = TOOLS[s.tool], k = s.picks.length; return T.slots[0] === 'P*' ? 'P*' : T.slots[k]; };
  P.cjPickPoint = function () {  // returns an existing point under the cursor, a new point on the curve, or a new free point
    const s = this.app.st, h = this.cjHover('P'); if (h) return h.id;
    const c = this.cjHover('C'), w = this.cjToW(s.cx, s.cy);
    if (c) { const g = this.cjEval().get(c.id); return this.cjAdd({ type: 'pton', on: c.id, t: project(g, w) }); }
    return this.cjAdd({ type: 'pt', x: w.x, y: w.y });
  };
  P.cjEnter = function () {
    const s = this.app.st;
    if (s.tool === 'pointer') {
      if (s.grab) { s.grab = null; return; }
      const h = this.cjHover('grab');
      if (h && h.type !== 'locus') { this.cjSnap(); s.grab = { id: h.id }; }
      return;
    }
    const slot = this.cjSlotNow(); if (!slot || slot === 'op') return;
    const w = this.cjToW(s.cx, s.cy), E = this.cjEval();
    let id = null;
    if (slot === 'P' || slot === 'P*') { this.cjSnap(); id = this.cjPickPoint(); }
    else if (slot === 'N') { if (s.typing && s.typing.kind === 'num' && s.typing.buf) return this.cjTypedNumber(); const h = this.cjHover('N'); if (!h) { s.prompt = 'Pick a number or type one'; return; } id = h.id; }
    else { const h = this.cjHover(slot); if (!h) return; id = h.id; }
    if (slot === 'Q' && isLin(E.get(id))) s.picks.push({ seg: id }); else s.picks.push(id);
    this.cjAdvance(w);
  };
  P.cjTypedNumber = function () { const s = this.app.st, v = Number(s.typing.buf); s.typing = null; if (!isFinite(v)) return; this.cjSnap(); const id = this.cjAdd({ type: 'num', kind: 'const', v, px: s.cx + 6, py: s.cy - 4 }); s.picks.push(id); this.cjAdvance(this.cjToW(s.cx, s.cy)); };
  P.cjAdvance = function (w) {
    const s = this.app.st, T = TOOLS[s.tool], pk = s.picks, f = s.fig, E = this.cjEval();
    const done = () => { s.picks = []; s.prompt = ''; };
    const place = (o) => { o.px = s.cx + 6; o.py = s.cy - 6; return this.cjAdd(o); };
    if (s.tool === 'poly') { if (pk.length > 2 && pk[pk.length - 1] === pk[0]) { this.cjAdd({ type: 'poly', pts: pk.slice(0, -1) }); done(); } return; }
    // a segment picked for "Q" completes some tools at once
    const first = pk[0], segFirst = first && typeof first === 'object';
    if (segFirst && pk.length === 1) {
      if (s.tool === 'pbis') { this.cjSnap(); this.cjAdd({ type: 'pbis', s: first.seg }); return done(); }
      if (s.tool === 'mid') { this.cjSnap(); this.cjAdd({ type: 'mid', s: first.seg }); return done(); }
      if (s.tool === 'compass') { s.picks = [first, null]; return; }   // next pick is the center
    }
    if (s.tool === 'dist' && pk.length === 1 && !isPt(E.get(first))) { this.cjSnap(); place({ type: 'num', kind: 'len', o: first }); return done(); }
    if (s.tool === 'compass' && segFirst && pk.length === 3) { this.cjSnap(); this.cjAdd({ type: 'compass', s: first.seg, c: pk[2] }); return done(); }
    if (pk.length < T.slots.length) return;
    this.cjSnap();
    const [a, b, c] = pk;
    switch (s.tool) {
      case 'point': break;
      case 'pointon': { const g = E.get(a); this.cjAdd({ type: 'pton', on: a, t: project(g, w) }); break; }
      case 'inter': { const A = E.get(a), B = E.get(b); if (a === b) break; const two = isCirc(A) || isCirc(B) || isPoly(A) || isPoly(B); this.cjAdd({ type: 'ptint', a, b, k: 0 }); if (two) this.cjAdd({ type: 'ptint', a, b, k: 1 }); break; }
      case 'line': case 'seg': case 'ray': if (a !== b) this.cjAdd({ type: s.tool, p: a, q: b }); break;
      case 'circ': if (a !== b) this.cjAdd({ type: 'circ', c: a, p: b }); break;
      case 'tri': this.cjAdd({ type: 'poly', pts: [a, b, c] }); break;
      case 'perp': case 'par': this.cjAdd({ type: s.tool, p: a, l: b }); break;
      case 'pbis': this.cjAdd({ type: 'pbis', a, b }); break;
      case 'abis': this.cjAdd({ type: 'abis', a, v: b, b: c }); break;
      case 'mid': this.cjAdd({ type: 'mid', a, b }); break;
      case 'compass': this.cjAdd({ type: 'compass', r1: a, r2: b, c }); break;
      case 'locus': this.cjAdd({ type: 'locus', pt: a, drv: b }); break;
      case 'sym': this.cjAdd({ type: 'img', kind: 'sym', src: a, c: b }); break;
      case 'reflect': this.cjAdd({ type: 'img', kind: 'reflect', src: a, l: b }); break;
      case 'translate': this.cjAdd({ type: 'img', kind: 'translate', src: a, a: b, b: c }); break;
      case 'rotate': this.cjAdd({ type: 'img', kind: 'rotate', src: a, c: b, n1: c }); break;
      case 'dilate': this.cjAdd({ type: 'img', kind: 'dilate', src: a, c: b, n1: c }); break;
      case 'dist': place({ type: 'num', kind: 'dist', a, b }); break;
      case 'area': place({ type: 'num', kind: 'area', o: a }); break;
      case 'angle': place({ type: 'num', kind: 'angle', a, v: b, b: c }); break;
      case 'slope': place({ type: 'num', kind: 'slope', o: a }); break;
      case 'coord': place({ type: 'coord', o: a }); break;
      case 'calc': place({ type: 'num', kind: 'calc', n1: a, op: b, n2: c }); break;
      case 'hide': { const o = f.objs.find((x) => x.id === a); o.hidden = !o.hidden; break; }
      case 'clearobj': this.cjDelete(a); break;
      case 'label': { s.typing = { kind: 'label', id: a, buf: (f.objs.find((x) => x.id === a).label || '') }; break; }
      case 'animate': { const o = f.objs.find((x) => x.id === a); o.anim = o.anim ? 0 : 1; o.dir = 1; break; }
    }
    done();
    if (s.tool === 'point') { /* keep tool */ }
  };
  P.cjSetTool = function (t) { const s = this.app.st; s.tool = t; s.picks = []; s.grab = null; s.typing = null; s.prompt = ''; };
  P.cjMenuPick = function (label) {
    const s = this.app.st;
    s.menu = null;
    switch (label) {
      case 'Undo': if (s.undo.length) { s.fig = JSON.parse(s.undo.pop()); s.picks = []; } return;
      case 'Animate': return this.cjSetTool('animate');
      case 'New': this.cjSnap(); s.fig = this.cjNew(); s.name = 'FIG1'; return this.cjSetTool('pointer');
      case 'Open…': { const all = store.get('museum.cabri') || {}; const names = Object.keys(all); if (!names.length) { s.prompt = 'No saved figures'; return; } s.menu = { open: names, sel: 0 }; return; }
      case 'Save': { const all = store.get('museum.cabri') || {}; all[s.name] = s.fig; store.set('museum.cabri', all); s.prompt = 'Saved ' + s.name; return; }
      case 'Save as…': s.typing = { kind: 'name', buf: '' }; return;
      case 'Quit': this.screen = 'home'; this.app = null; return;
      case 'Show/Hide axes': s.fig.axes = !s.fig.axes; return;
      case 'Clear all': this.cjSnap(); s.fig.objs = []; return;
    }
    const t = toolByLabel(label); if (t) this.cjSetTool(t);
  };
  P.cjKey = function (k) {
    const s = this.app.st, f = SOFT.indexOf(k);
    if (s.menu) {
      const m = s.menu;
      if (m.open) {
        if (k === 'clear') { s.menu = null; return; }
        m.sel = this.listKey(k, m.open.length, m.sel, (i) => { const all = store.get('museum.cabri') || {}; this.cjSnap(); s.fig = all[m.open[i]]; s.name = m.open[i]; s.menu = null; this.cjSetTool('pointer'); });
        return;
      }
      const items = MENUS[m.i][1];
      if (k === 'clear' || f === m.i) { s.menu = null; return; }
      if (f >= 0) { s.menu = { i: f, sel: 0 }; return; }
      if (k === 'left' || k === 'right') { s.menu = { i: (m.i + (k === 'left' ? 4 : 1)) % 5, sel: 0 }; return; }
      m.sel = this.listKey(k, items.length, m.sel, (i) => this.cjMenuPick(items[i]));
      return;
    }
    if (s.typing) {
      const t = s.typing;
      if (k === 'enter') {
        if (t.kind === 'label') { const o = s.fig.objs.find((x) => x.id === t.id); if (o) o.label = t.buf.slice(0, 6); s.typing = null; return; }
        if (t.kind === 'name') { if (t.buf) s.name = t.buf.toUpperCase().slice(0, 8); s.typing = null; return this.cjMenuPick('Save'); }
        if (t.kind === 'num') return this.cjEnter();
      }
      if (k === 'del' || k === 'bksp') { t.buf = t.buf.slice(0, -1); return; }
      if (k === 'clear') { s.typing = null; return; }
      if (t.kind === 'num' && ['up', 'down', 'left', 'right'].includes(k)) { s.typing = null; return this.cjKey(k); }
      const ch = k.startsWith('L:') ? k.slice(2) : k.startsWith('T:') ? k.slice(2) : /^[0-9.]$/.test(k) ? k : k === 'neg' ? '-' : null;
      if (ch && ch !== 'θ') t.buf += t.kind === 'num' ? ch.replace(/[^0-9.\-]/g, '') : ch;
      return;
    }
    if (f >= 0) { s.menu = { i: f, sel: 0 }; return; }
    if (['left', 'right', 'up', 'down'].includes(k)) return this.cjMove(k);
    if (k === 'enter') return this.cjEnter();
    if (k === 'clear') { if (s.picks.length) s.picks = []; else this.cjSetTool('pointer'); s.grab = null; return; }
    if (k === 'del' && s.tool === 'pointer') { const h = this.cjHover('X'); if (h) { this.cjSnap(); this.cjDelete(h.id); } return; }
    // numbers for Rotation, Dilation, Calculate
    const slot = this.cjSlotNow();
    if (slot === 'op') { const op = { '+': '+', '-': '−', '*': '×', '/': '÷', '^': '^' }[k]; if (op) { s.picks.push(op); } return; }
    if (slot === 'N' && (/^[0-9.]$/.test(k) || k === 'neg')) { s.typing = { kind: 'num', buf: k === 'neg' ? '-' : k }; return; }
  };
  P.cjMove = function (k) {
    const s = this.app.st, A = this.cjArea(), now = Date.now(), ar = s.arrow;
    ar.step = ar.k === k && now - ar.at < 160 ? Math.min(this.color ? 10 : 4, ar.step + 1) : 1; ar.k = k; ar.at = now;
    const st = ar.step * (this.color ? 2 : 1), dx = k === 'left' ? -st : k === 'right' ? st : 0, dy = k === 'up' ? -st : k === 'down' ? st : 0;
    this.cjMoveTo(s.cx + dx, s.cy + dy);
  };
  P.cjMoveTo = function (px, py) {
    const s = this.app.st, A = this.cjArea();
    const nx = Math.max(0, Math.min(A.w - 1, px)), ny = Math.max(A.y0, Math.min(A.y0 + A.h - 1, py)), dx = nx - s.cx, dy = ny - s.cy;
    s.cx = nx; s.cy = ny;
    if (!s.grab) return;
    const o = s.fig.objs.find((x) => x.id === s.grab.id); if (!o) { s.grab = null; return; }
    const w = this.cjToW(nx, ny), E = this.cjEval();
    const moveFree = (id, ddx, ddy) => { const p = s.fig.objs.find((x) => x.id === id); if (p && p.type === 'pt') { p.x += ddx; p.y += ddy; return true; } return false; };
    if (o.type === 'pt') { o.x = w.x; o.y = w.y; }
    else if (o.type === 'pton') { const g = E.get(o.on); if (g) o.t = project(g, w); }
    else if (o.type === 'num' || o.type === 'coord') { o.px += dx; o.py += dy; }
    else { const ids = refsOf(o); const free = ids.filter((id) => { const p = s.fig.objs.find((x) => x.id === id); return p && p.type === 'pt'; }); if (free.length === ids.length) free.forEach((id) => moveFree(id, dx / A.s, -dy / A.s)); }
  };
  // mouse / touch on the screen
  P.pointer = function (kind, fx, fy) {
    if (this.screen !== 'app' || !this.app || this.app.id !== 'cabri') return false;
    const s = this.app.st; if (s.menu || s.typing) return false;
    if (kind === 'down') { this.cjMoveTo(Math.round(fx), Math.round(fy)); this.cjEnter(); this.render(); return true; }
    if (kind === 'move') { this.cjMoveTo(Math.round(fx), Math.round(fy)); this.render(); return true; }
    if (kind === 'up') { if (s.grab) { s.grab = null; this.render(); } return true; }
    return false;
  };

  /* ---------------- drawing ---------------- */
  P.cjText = function (o, E) {
    if (o.type === 'num') {
      const v = E.get(o.id), lab = o.kind === 'calc' ? '' : '';
      if (typeof v !== 'number') return '?';
      return lab + (o.kind === 'angle' ? fmt2(v) + '°' : fmt2(v));
    }
    const g = E.get(o.o);
    if (isPt(g)) return '(' + fmt2(g.x) + ',' + fmt2(g.y) + ')';
    if (isLin(g)) { if (Math.abs(g.d.x) < EPS) return 'x=' + fmt2(g.p.x); const m = g.d.y / g.d.x, b = g.p.y - m * g.p.x; return 'y=' + fmt2(m) + 'x' + (b < 0 ? '−' : '+') + fmt2(Math.abs(b)); }
    if (isCirc(g)) return '(x' + (g.c.x < 0 ? '+' : '−') + fmt2(Math.abs(g.c.x)) + ')²+(y' + (g.c.y < 0 ? '+' : '−') + fmt2(Math.abs(g.c.y)) + ')²=' + fmt2(g.r * g.r);
    return '?';
  };
  P.cjLine = function (x0, y0, x1, y1, col, th, dash) {
    const A = this.cjArea(), n = Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1));
    if (n > 4000) return;
    for (let k = 0; k <= n; k++) {
      if (dash && k % 6 > 2) continue;
      const x = Math.round(x0 + (x1 - x0) * k / n), y = Math.round(y0 + (y1 - y0) * k / n);
      if (y < A.y0 || y >= A.y0 + A.h || x < 0 || x >= this.W) continue;
      if (th > 1) this.rect(x, y, th, th, col); else this.px(x, y, col);
    }
  };
  P.cjDrawGeom = function (g, col, th, dash) {
    const A = this.cjArea();
    if (isLin(g)) {
      const far = (A.w + A.h) * 2 / A.s / len(g.d);
      const t0 = g.kind === 'line' ? -far : 0, t1 = g.kind === 'seg' ? 1 : far;
      const [x0, y0] = this.cjToS(add(g.p, mul(g.d, t0))), [x1, y1] = this.cjToS(add(g.p, mul(g.d, t1)));
      // clip long lines to the screen before stepping
      const cl = (a, b) => { const T = []; for (const [p, q, lo, hi] of [[a[0], b[0], -2, this.W + 2], [a[1], b[1], A.y0 - 2, A.y0 + A.h + 2]]) { const d = q - p; if (Math.abs(d) < 1e-9) { if (p < lo || p > hi) return null; continue; } let u0 = (lo - p) / d, u1 = (hi - p) / d; if (u0 > u1) [u0, u1] = [u1, u0]; T.push([u0, u1]); } let a0 = 0, a1 = 1; for (const [u0, u1] of T) { a0 = Math.max(a0, u0); a1 = Math.min(a1, u1); } return a0 <= a1 ? [a[0] + (b[0] - a[0]) * a0, a[1] + (b[1] - a[1]) * a0, a[0] + (b[0] - a[0]) * a1, a[1] + (b[1] - a[1]) * a1] : null; };
      const c = cl([x0, y0], [x1, y1]); if (c) this.cjLine(c[0], c[1], c[2], c[3], col, th, dash);
    } else if (isCirc(g)) {
      const [cx, cy] = this.cjToS(g.c), r = g.r * A.s, n = Math.max(24, Math.ceil(r * 1.6)); let prev = null;
      for (let k = 0; k <= n; k++) { const a = 2 * Math.PI * k / n, p = [cx + r * Math.cos(a), cy + r * Math.sin(a)]; if (prev) this.cjLine(prev[0], prev[1], p[0], p[1], col, th, dash); prev = p; }
    } else if (isPoly(g)) edges(g).forEach((e) => this.cjDrawGeom(e, col, th, dash));
  };
  P.cjDraw = function () {
    const s = this.app.st, A = this.cjArea(), E = this.cjEval(), C = this.color;
    const ink = C ? [0, 0, 0] : this.ink(), blue = C ? [0, 70, 200] : ink, red = C ? [210, 30, 30] : ink, gray = C ? [160, 160, 160] : ink, green = C ? [0, 130, 60] : ink;
    const slot = s.tool === 'pointer' ? 'grab' : this.cjSlotNow();
    const hov = s.menu || s.typing ? null : s.grab ? s.fig.objs.find((o) => o.id === s.grab.id) : slot && slot !== 'op' ? (this.cjHover(slot === 'P*' ? 'P' : slot) || (['P', 'P*'].includes(slot) ? this.cjHover('C') : null)) : null;
    if (s.fig.axes) {
      const [ox, oy] = this.cjToS({ x: 0, y: 0 }), axc = C ? [120, 120, 120] : ink;
      this.cjLine(0, oy, this.W - 1, oy, axc, 1); this.cjLine(ox, A.y0, ox, A.y0 + A.h - 1, axc, 1);
      for (let x = Math.ceil(-A.cx / A.s); x * A.s + A.cx < A.w; x++) this.cjLine(A.cx + x * A.s, oy - 2, A.cx + x * A.s, oy + 2, axc, 1);
      for (let y = Math.ceil((A.y0 - A.cy) / A.s); A.cy + y * A.s < A.y0 + A.h; y++) this.cjLine(ox - 2, A.cy + y * A.s, ox + 2, A.cy + y * A.s, axc, 1);
    }
    // loci first
    for (const o of s.fig.objs) if (o.type === 'locus' && !o.hidden) this.cjDrawLocus(o, green);
    for (const o of s.fig.objs) {
      const g = E.get(o.id); if (!g || isPt(g) || o.type === 'num' || o.type === 'coord') continue;
      if (o.hidden && s.tool !== 'hide') continue;
      const hot = hov && hov.id === o.id;
      this.cjDrawGeom(g, o.hidden ? gray : hot ? red : blue, hot && C ? 2 : 1, !!o.hidden || o.type === 'img' && false);
    }
    for (const o of s.fig.objs) {
      const g = E.get(o.id); if (!isPt(g) || (o.hidden && s.tool !== 'hide')) continue;
      const [x, y] = this.cjToS(g), hot = hov && hov.id === o.id, sz = C ? 2 : 1, col = o.hidden ? gray : hot ? red : o.type === 'pt' ? ink : C ? [140, 0, 160] : ink;
      if (y < A.y0 || y >= A.y0 + A.h) continue;
      this.rect(Math.round(x) - sz, Math.round(y) - sz, sz * 2 + 1, sz * 2 + 1, col);
      if (hot && C) { this.cjLine(x - 5, y - 5, x + 5, y - 5, red, 1); this.cjLine(x - 5, y + 5, x + 5, y + 5, red, 1); }
      if (o.label) this.textPx(Math.round(x) + 4, Math.round(y) - 10, o.label, ink);
    }
    for (const o of s.fig.objs) {
      if (o.type !== 'num' && o.type !== 'coord') continue;
      if (o.hidden && s.tool !== 'hide') continue;
      const hot = hov && hov.id === o.id, t = this.cjText(o, E);
      if (hot) this.rect(o.px - 1, o.py - 9, t.length * 6 + 2, 10, C ? [255, 230, 150] : ink);
      this.textPx(Math.round(o.px), Math.round(o.py) - 8, t, o.hidden ? gray : hot && !C ? [190, 198, 178] : ink);
    }
    // prompt
    let prompt = s.prompt;
    if (!prompt && s.typing) prompt = s.typing.kind === 'label' ? 'Label: ' + s.typing.buf + '_' : s.typing.kind === 'name' ? 'Save as: ' + s.typing.buf + '_' : 'Number: ' + s.typing.buf + '_';
    if (!prompt && hov) prompt = s.grab ? 'Moving' : 'THIS ' + this.cjKindName(hov, E) + '?';
    if (!prompt && slot === 'op') prompt = 'Press + − × ÷ ^';
    if (!prompt && slot === 'N') prompt = 'Pick a number or type one';
    const toolName = s.tool === 'pointer' ? '' : TOOLS[s.tool].label;
    this.textPx(2, A.y0 + 2, (toolName ? toolName + (prompt ? ': ' : '') : '') + (prompt || ''), C ? [36, 56, 104] : ink);
    // cursor
    const cx = s.cx, cy = s.cy, cc = C ? [0, 0, 0] : ink;
    if (s.grab) { this.cjLine(cx - 4, cy, cx + 4, cy, cc, 1); this.cjLine(cx, cy - 4, cx, cy + 4, cc, 1); this.rect(cx - 1, cy - 1, 3, 3, cc); }
    else { for (let i = 0; i < (C ? 9 : 5); i++) { this.cjLine(cx, cy + i, cx + Math.floor(i * 0.6), cy + i, cc, 1); } }
    if (s.menu) this.cjDrawMenu();
    this.appSoft(['F1', 'Create', 'Constr', 'Trans', 'Measure'].map((l, i) => (s.menu && s.menu.i === i ? '▼' + l : l)));
  };
  P.cjKindName = function (o, E) {
    if (o.type === 'num' || o.type === 'coord') return 'NUMBER';
    const g = E.get(o.id);
    return isPt(g) ? 'POINT' : isCirc(g) ? 'CIRCLE' : isPoly(g) ? (g.pts.length === 3 ? 'TRIANGLE' : 'POLYGON') : g && g.kind === 'seg' ? 'SEGMENT' : g && g.kind === 'ray' ? 'RAY' : 'LINE';
  };
  P.cjDrawLocus = function (o, col) {
    const s = this.app.st, f = s.fig, drv = f.objs.find((x) => x.id === o.drv); if (!drv) return;
    const save = drv.t, E0 = this.cjEval(), g = E0.get(drv.on); if (!g) return;
    const A = this.cjArea(), n = 160;
    let t0, t1;
    if (isCirc(g)) { t0 = 0; t1 = 2 * Math.PI; } else if (isPoly(g) || (isLin(g) && g.kind === 'seg')) { t0 = 0; t1 = 1; } else { const far = (A.w + A.h) / A.s / len(g.d); t0 = g.kind === 'ray' ? 0 : -far; t1 = far; }
    let prev = null;
    for (let i = 0; i <= n; i++) {
      drv.t = t0 + (t1 - t0) * i / n;
      const p = this.cjEval().get(o.pt);
      if (!isPt(p)) { prev = null; continue; }
      const q = this.cjToS(p);
      if (prev && Math.hypot(q[0] - prev[0], q[1] - prev[1]) < A.w / 3) this.cjLine(prev[0], prev[1], q[0], q[1], col, 1);
      prev = q;
    }
    drv.t = save;
  };
  P.cjDrawMenu = function () {
    const s = this.app.st, m = s.menu, items = m.open || MENUS[m.i][1], C = this.color;
    const w = Math.min(this.W - 4, (Math.max(...items.map((x) => x.length)) + 3) * 6 + 6), rowH = C ? 12 : 8, n = Math.min(items.length, Math.floor((this.H - this.top - (C ? 18 : 8)) / rowH) - 1);
    const x0 = m.open ? 4 : Math.min(this.W - w - 2, Math.round(m.i * this.W / 5)), y0 = this.top + 2, top = Math.max(0, m.sel - n + 1);
    const bg = C ? [250, 250, 250] : [190, 198, 178], ink = C ? [0, 0, 0] : this.ink();
    this.rect(x0 - 1, y0 - 1, w + 2, n * rowH + 2, ink); this.rect(x0, y0, w, n * rowH, bg);
    items.slice(top, top + n).forEach((t, j) => {
      const i = top + j, y = y0 + j * rowH;
      if (i === m.sel) this.rect(x0, y, w, rowH, C ? [36, 56, 104] : ink);
      this.textPx(x0 + 3, y + (C ? 3 : 1), ((i + 1) % 10 + ':' + t), i === m.sel ? (C ? [255, 255, 255] : bg) : ink);
    });
  };

  /* ---------------- hooks into the app framework ---------------- */
  const menusBase = P.menus;
  P.menus = function () {
    const m = menusBase.call(this);
    if (m.APPS) m.APPS[0].items = m.APPS[0].items.map((it) => (it.label === 'CabriJr' ? { label: it.label, act: () => { this.appOpen('cabri'); } } : it));
    return m;
  };
  const appStateBase = P.appState;
  P.appState = function (id) { if (id === 'cabri') return { st: this.cjState() }; return appStateBase.call(this, id); };
  const appKeyBase = P.appKey, appRenderBase = P.appRender, tickBase = P.tick, textBase = P.textMode;
  P.appKey = function (k) { if (this.app.id === 'cabri') { const r = this.cjKey(k); this.cjAnimCheck(); return r; } return appKeyBase.call(this, k); };
  P.appRender = function () { if (this.app.id === 'cabri') return this.cjDraw(); return appRenderBase.call(this); };
  P.textMode = function () { if (this.screen === 'app' && this.app && this.app.id === 'cabri') { const t = this.app.st.typing; return !!(t && t.kind !== 'num'); } return textBase ? textBase.call(this) : false; };
  P.cjAnimCheck = function () { if (this.screen !== 'app' || !this.app || this.app.id !== 'cabri') return; const any = this.app.st.fig.objs.some((o) => o.type === 'pton' && o.anim); if (any) this.running = true; };
  P.tick = function () {
    if (this.screen === 'app' && this.app && this.app.id === 'cabri' && !this.menu) {
      const s = this.app.st, E = this.cjEval(), A = this.cjArea(); let any = false;
      for (const o of s.fig.objs) {
        if (o.type !== 'pton' || !o.anim) continue; any = true;
        const g = E.get(o.on); if (!g) continue;
        if (isCirc(g)) o.t += 0.03;
        else if (isPoly(g)) o.t = (o.t + 0.004) % 1;
        else { const span = g.kind === 'seg' ? 1 : (A.w / A.s) / len(g.d) / 2, step = g.kind === 'seg' ? 0.008 : span / 120; o.t += step * o.dir; const lo = g.kind === 'line' ? -span : 0, hi = g.kind === 'seg' ? 1 : span; if (o.t > hi) { o.t = hi; o.dir = -1; } if (o.t < lo) { o.t = lo; o.dir = 1; } }
      }
      this.running = any; this.render(); return any;
    }
    return tickBase.call(this);
  };

  Ti84.cabri = { intersect, project, pointOn };
  if (isNode) module.exports = { Ti84 };
})(typeof self !== 'undefined' ? self : this);
