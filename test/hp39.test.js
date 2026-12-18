// HP 39gII-style exhibit.
global.self = global;
const { HP39 } = require('../js/engine-hp39.js');
let pass = 0, fail = 0;
const ok = (name, cond, extra) => { if (cond) pass++; else { fail++; console.log('FAIL', name, extra !== undefined ? JSON.stringify(extra) : ''); } };
const near = (a, b, e = 1e-6) => typeof a === 'number' && Math.abs(a - b) <= e * Math.max(1, Math.abs(b));
const keys = (t, s) => { for (const k of s.split(' ').filter(Boolean)) t.press(k); };
const t = new HP39();
ok('starts at HOME', t.app === 'run' && t.title() === 'HOME');
t.render(); ok('renders', t.fb.some((v, i) => i % 4 === 3 && v > 0));
keys(t, '2 * 2 1 exe'); ok('HOME 2×21=42', t.run.hist[0].val === 42);
keys(t, 'sin 3 0 ) exe'); ok('degrees by default: sin(30)=0.5', near(t.run.hist[1].val, 0.5));
keys(t, '1 / 3 exe'); ok('decimal results on HOME', !t.run.hist[2].frac || t.run.math === false);
keys(t, 'apps'); ok('Application Library', t.app === 'menu' && t.title() === 'Application Library');
keys(t, '1'); ok('Function Symbolic view', t.app === 'graph' && t.gr.view === 'list' && t.title() === 'Function Symbolic View', t.title());
ok('F1(X) names', t.fnName(0) === 'F1(X)' && t.fnName(9) === 'F0(X)');
keys(t, 'xt sq - 4 exe');
keys(t, 'plot'); ok('Plot view', t.gr.view === 'graph' && t.title() === 'Function Plot');
keys(t, 'f5 f1'); ok('FCN root ±2', t.gr.solv && t.gr.solv.pts.map((p) => +p[0].toFixed(9)).join() === '-2,2', t.gr.solv && t.gr.solv.pts);
keys(t, 'exit num'); ok('Numeric view', t.app === 'table' && t.tb.view === 'table');
keys(t, 'vwin'); ok('SHIFT PLOT = Plot Setup', t.app === 'graph' && t.gr.view === 'vwin' && t.title() === 'Function Plot Setup');
t.render(); keys(t, 'exit');
keys(t, 'views'); ok('VIEWS popup', !!t.pop); keys(t, 'exe'); ok('VIEWS → Plot', t.gr.view === 'graph');
// Stats 2Var
keys(t, 'apps 4 num'); ok('Stats 2Var numeric', t.app === 'stat' && t.st.view === 'list' && t.listName(1) === 'C1');
t.c.L[1] = [1, 2, 3, 4]; t.c.L[2] = [3, 5, 7, 9];
keys(t, 'f2'); ok('STATS 2Var', t.st.view === 'res' && t.st.title === '2-Variable');
keys(t, 'exit symb f1'); ok('SYMB fit linear: a=2 b=1', near(t.st.res.find((r) => r[0] === 'a')[1], 2) && near(t.st.res.find((r) => r[0] === 'b')[1], 1), t.st.res);
keys(t, 'plot'); ok('stats plot', t.st.view === 'graph'); t.render();
keys(t, 'apps 3 num f2'); ok('Stats 1Var', t.st.title === '1-Variable' && near(t.st.res[0][1], 2.5));
// Solve
keys(t, 'apps 2'); ok('Solve app', t.app === 'eqn' && t.eq.view === 'solver');
keys(t, 'xt sq eq 9 exe num'); keys(t, 'f6');
ok('Solve X²=9', t.eq.solver.res && near(Math.abs(t.c.vars.x), 3), t.eq.solver.res);
// Sequence
keys(t, 'apps 5 num'); ok('Sequence table', t.app === 'rec' && t.rec.view === 'table' && t.rec.vals[2][1] === 7, t.rec && t.rec.vals && t.rec.vals.slice(0, 3));
// Finance
keys(t, 'apps 6'); ok('Finance TVM', t.app === 'fin' && t.finA.view === 'CMPD');
t.finA.v.CMPD = { N: 360, IY: 6, PV: 100000, PMT: 0, FV: 0, PY: 12, CY: 12 }; keys(t, 'f4'); ok('PMT −599.55', near(t.finA.res[0][1], -599.5505251, 1e-8));
// Linear solver
keys(t, 'apps 7'); keys(t, 'f1'); ok('Linear Solver 2×2', t.eq.view === 'sim' && t.eq.n === 2);
keys(t, '2 exe 1 exe 5 exe 1 exe neg 1 exe 1 exe f1'); ok('2x+y=5, x−y=1 → x=2 y=1', t.eq.res && t.eq.res[0][1] === '2' && t.eq.res[1][1] === '1', t.eq.res);
// Triangle solver
keys(t, 'apps 8'); ok('Triangle Solver', t.app === 'tri');
keys(t, '3 exe 4 exe 5 exe f1');
ok('SSS 3-4-5: C=90°', near(t.tri.v.C, 90, 1e-9) && near(t.tri.v.A, 36.86989765, 1e-8) && near(t.tri.area, 6), t.tri.v);
keys(t, 'f2'); t.tri.v.a = 0; t.tri.v.A = 30; t.tri.v.B = 60; t.tri.v.c = 10; keys(t, 'f1');
ok('ASA: a=5, b=8.66', near(t.tri.v.a, 5, 1e-9) && near(t.tri.v.b, 8.660254038, 1e-9) && near(t.tri.v.C, 90), t.tri.v);
keys(t, 'f2'); Object.assign(t.tri.v, { b: 4, c: 3, A: 90 }); keys(t, 'f1');
ok('SAS: a=5', near(t.tri.v.a, 5, 1e-9), t.tri.v);
keys(t, 'f2'); Object.assign(t.tri.v, { a: 1, b: 5, A: 30 }); keys(t, 'f1'); ok('SSA impossible → No solution', t.tri.msg === 'No solution', t.tri.msg);
t.render(); ok('triangle renders', true);
keys(t, 'home'); ok('HOME key', t.app === 'run');
console.log(`${pass}/${pass + fail} HP 39gII tests passed`);
process.exit(fail ? 1 : 0);
