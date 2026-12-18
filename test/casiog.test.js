// Casio-style graphing OS: RUN-MATRIX, GRAPH, TABLE, STAT, EQUATION.
global.self = global;
const { CasioG } = require('../js/engine-casiog.js');
let pass = 0, fail = 0;
const ok = (name, cond, extra) => { if (cond) pass++; else { fail++; console.log('FAIL', name, extra !== undefined ? JSON.stringify(extra) : ''); } };
const near = (a, b, e = 1e-6) => typeof a === 'number' && Math.abs(a - b) <= e * Math.max(1, Math.abs(b));
const keys = (t, s) => { for (const k of s.split(' ').filter(Boolean)) t.press(k); };
for (const [W, HH, color] of [[384, 216, true], [128, 64, false]]) {
  const t = new CasioG({ w: W, h: HH, color }); const tag = color ? 'CG ' : 'mono ';
  ok(tag + 'starts in main menu', t.app === 'menu');
  t.render(); ok(tag + 'menu renders', t.fb.some((v, i) => i % 4 === 3 && v > 0));
  keys(t, '1'); ok(tag + 'RUN-MAT', t.app === 'run');
  keys(t, '1 / 3 + 1 / 6 exe');
  const h = t.run.hist[t.run.hist.length - 1];
  ok(tag + 'fraction result 1/2', h.frac && h.frac.join() === '1,2', h);
  keys(t, 'fd'); ok(tag + 'S⇔D toggles', h.dec);
  keys(t, '* 4 exe'); ok(tag + 'Ans inserted automatically', near(t.run.hist[t.run.hist.length - 1].val, 2));
  keys(t, '2 sq + 3 sq exe'); ok(tag + '2²+3²=13', t.run.hist[t.run.hist.length - 1].val === 13);
  keys(t, '5 sto L:A exe L:A * 2 exe'); ok(tag + 'store to A', t.run.hist[t.run.hist.length - 1].val === 10);
  keys(t, 'ac 5 f2 f1 exe'); ok(tag + 'PROB x!: 5!=120', t.run.hist[t.run.hist.length - 1].val === 120, t.run.hist[t.run.hist.length - 1]);
  keys(t, '1 / 0 exe'); ok(tag + 'Math ERROR box', t.err === 'Math ERROR', t.err);
  keys(t, 'exit'); ok(tag + 'EXIT clears error', !t.err);
  keys(t, 'ac ac 2 + + exe'); ok(tag + 'Syntax ERROR', t.err === 'Syntax ERROR', t.err); keys(t, 'exit');
  t.render();
  // GRAPH
  keys(t, 'menu 5'); ok(tag + 'GRAPH list', t.app === 'graph' && t.gr.view === 'list');
  keys(t, 'xt sq - 4 exe');           // Y1 = X²−4
  keys(t, 'xt exe');                  // Y2 = X
  ok(tag + 'Y1 stored', t.ctext(t.Y[0].toks) === 'X²−4', t.ctext(t.Y[0].toks));
  keys(t, 'f6'); ok(tag + 'DRAW', t.gr.view === 'graph'); t.render();
  keys(t, 'f5 f1');                   // G-SOLV ROOT
  ok(tag + 'roots ±2', t.gr.solv && t.gr.solv.pts.length === 2 && near(t.gr.solv.pts[0][0], -2) && near(t.gr.solv.pts[1][0], 2), t.gr.solv);
  keys(t, 'exit f5 f3'); ok(tag + 'min at (0,−4)', near(t.gr.solv.pts[0][0], 0, 1e-5) && near(t.gr.solv.pts[0][1], -4, 1e-6), t.gr.solv.pts);
  keys(t, 'exit f5 f5'); const is = t.gr.solv.pts.map((p) => p[0]);
  ok(tag + 'intersections of X²−4 and X', is.length === 2 && near(is[0], (1 - Math.sqrt(17)) / 2) && near(is[1], (1 + Math.sqrt(17)) / 2), is);
  keys(t, 'exit f5 f6 f3 0 exe 2 exe'); ok(tag + '∫0..2 (X²−4) = −16/3', near(t.gr.solv.val, -16 / 3, 1e-8), t.gr.solv);
  keys(t, 'exit f5 f6 f1 3 exe'); ok(tag + 'Y-CAL X=3 → 5', near(t.gr.solv.pts[0][1], 5));
  keys(t, 'exit f1 right right'); ok(tag + 'trace', t.gr.trace && t.gr.trace.px > 0); t.render(); keys(t, 'exit');
  keys(t, 'f2 f2'); ok(tag + 'zoom in halves window', near(t.win.Xmax - t.win.Xmin, (t.win0.Xmax - t.win0.Xmin) / 2));
  keys(t, 'f2 f6'); ok(tag + 'zoom original', t.win.Xmax === t.win0.Xmax);
  keys(t, 'f3 f3 exit'); ok(tag + 'V-Window standard', t.win.Xmin === -10 && t.win.Ymax === 10);
  keys(t, 'f3 1 0 0 exe exit'); ok(tag + 'V-Window edit Xmin', t.win.Xmin === 100 || t.err, t.win.Xmin); keys(t, 'f3 f1 exit');
  // TABLE
  keys(t, 'menu 7 f5 neg 2 exe 2 exe 1 exe exit f6');
  ok(tag + 'table rows −2..2', t.tb.view === 'table' && t.tRowsC().join() === '-2,-1,0,1,2', t.tRowsC());
  t.render();
  // STAT
  keys(t, 'menu 2'); ok(tag + 'STAT', t.app === 'stat');
  t.c.L[1] = [1, 2, 3, 4, 5]; t.c.L[2] = [2.1, 3.9, 6.2, 7.8, 10.1];
  keys(t, 'f2 f1'); ok(tag + '1-VAR mean 3', t.st.res[0][1] === 3 && t.st.res.find((r) => r[0] === 'Med')[1] === 3);
  keys(t, 'exit f2 f3 f1'); const a = t.st.res.find((r) => r[0] === 'a')[1], b = t.st.res.find((r) => r[0] === 'b')[1];
  ok(tag + 'linear regression a≈1.99 b≈0.05', near(a, 1.99, 1e-9) && near(b, 0.05, 1e-9), t.st.res);
  ok(tag + 'r close to 1', t.st.res.find((r) => r[0] === 'r')[1] > 0.99);
  keys(t, 'f1 exit'); ok(tag + 'COPY → Y1', near(t.evalY(0, 10), 19.95, 1e-9), t.ctext(t.Y[0].toks));
  keys(t, 'f6'); t.render(); ok(tag + 'stat graph', t.st.view === 'graph'); keys(t, 'exit exit');
  t.c.L[2] = [3, 12, 27, 48, 75]; keys(t, 'f2 f3 f6'); ok(tag + 'power fit 3x²', near(t.st.res.find((r) => r[0] === 'a')[1], 3, 1e-9) && near(t.st.res.find((r) => r[0] === 'b')[1], 2, 1e-9), t.st.res);
  keys(t, 'exit'); t.st.c = 3; t.st.r = 0; keys(t, '7 exe 8 exe'); ok(tag + 'list editor entry', t.c.L[3].join() === '7,8', t.c.L[3]);
  // EQUATION
  keys(t, 'menu xt'); ok(tag + 'EQUATION via X,θ,T = A', t.app === 'eqn');
  keys(t, 'f1 f1');                   // 2 unknowns
  keys(t, '1 exe 1 exe 3 exe 1 exe neg 1 exe 1 exe f1');
  ok(tag + 'simultaneous x=2 y=1', t.eq.res && t.eq.res[0][1] === '2' && t.eq.res[1][1] === '1', t.eq.res);
  keys(t, 'exit exit exit f2 f2');    // degree 3
  keys(t, '1 exe neg 6 exe 1 1 exe neg 6 exe f1');
  ok(tag + 'cubic roots 3,2,1', t.eq.res && t.eq.res.map((r) => r[1]).join() === '3,2,1', t.eq.res);
  keys(t, 'exit exit exit f3 xt sq eq 2 exe f6');
  ok(tag + 'solver X²=2 → √2', t.eq.solver.res && near(Math.abs(t.c.vars.x), Math.SQRT2, 1e-9), t.eq.solver.res);
  t.render(); ok(tag + 'renders after everything', true);
  keys(t, 'menu 9'); ok(tag + 'not-yet app shows a message', !!t.msg); keys(t, 'exit');
}
console.log(`${pass}/${pass + fail} Casio graphing tests passed`);
process.exit(fail ? 1 : 0);
