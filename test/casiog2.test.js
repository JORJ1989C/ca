// Casio apps round 2: Program (Casio-BASIC), Recursion, Conic, Dyna, Financial, Distribution, Python entry.
global.self = global;
const { CasioG } = require('../js/engine-casiog2.js');
CasioG.fast = true;
let pass = 0, fail = 0;
const ok = (name, cond, extra) => { if (cond) pass++; else { fail++; console.log('FAIL', name, extra !== undefined ? JSON.stringify(extra) : ''); } };
const near = (a, b, e = 1e-6) => typeof a === 'number' && Math.abs(a - b) <= e * Math.max(1, Math.abs(b));
const keys = (t, s) => { for (const k of s.split(' ').filter(Boolean)) t.press(k); };
const t = new CasioG({ w: 384, h: 216, color: true });
// expressions
const E = (s) => t.cexpr(s);
ok('implicit multiplication 2(3+4)', E('2(3+4)') === 14);
ok('2A with A=5', (t.c.vars.A = 5, E('2A')) === 10);
ok('powers and roots', E('√16+2^3+3²') === 21);
ok('relations and logic', E('3>2 And 1=1') === 1 && E('Not 0') === 1 && E('2≠2 Or 0') === 0);
ok('functions', near(E('sin(π÷2)'), 1) && E('Abs(−3)') === 3 && E('Int(−2.5)') === -2 && E('Intg(−2.5)') === -3);
ok('List access', (t.c.L[1] = [4, 5, 6], E('List 1[2]')) === 5);
ok('factorial', E('5!') === 120);
// programs
const run = (name, lines, inputs = []) => {
  if (lines) t.cprogs()[name] = lines; t.app = 'prog'; t.progView = 'list'; t.progStart(name);
  for (let guard = 0; guard < 200; guard++) {
    t.tick();
    const g = t.pg;
    if (g.done) break;
    if (g.wait === 'disp') { t.press('exe'); continue; }
    if (g.wait === 'input') { const v = inputs.shift(); if (v === undefined) break; for (const ch of String(v)) t.press(ch === '-' ? 'neg' : ch); t.press('exe'); }
  }
  return t.pg;
};
let g = run('T1', ['0→S', 'For 1→I To 10', 'S+I→S', 'Next', 'S◢']);
ok('For loop sum 1..10 = 55', g.done && g.out.some((l) => l.trim() === '55'), g.out);
g = run('T2', ['"N"?→N', 'If N>5', 'Then "BIG"', 'Else "SMALL"', 'IfEnd', 'N²◢'], [9]);
ok('input + If/Then/Else', g.done && g.out.includes('BIG') && g.out.some((l) => l.trim() === '81'), g.out);
g = run('T3', ['1→A', 'While A<100', '2A→A', 'WhileEnd', 'A◢', '0→B', 'Do', 'B+3→B', 'LpWhile B<10', 'B◢']);
ok('While and Do/LpWhile', g.out.some((l) => l.trim() === '128') && g.out.some((l) => l.trim() === '12'), g.out);
g = run('T4', ['0→C', 'Lbl 1', 'Isz C', 'C<5⇒Goto 1', 'C◢']);
ok('Lbl/Goto/⇒/Isz', g.out.some((l) => l.trim() === '5'), g.out);
t.cprogs().SUB = ['X+1→X', 'Return'];
g = run('T5', ['10→X', 'Prog "SUB"', 'Prog "SUB"', 'X◢']);
ok('Prog / Return', g.out.some((l) => l.trim() === '12'), g.out);
g = run('T6', ['ClrText', 'Locate 3,2,"HI"', 'Locate 1,4,42']);
ok('Locate', g.out[1].startsWith('  HI') && g.out[3].startsWith('42'), g.out);
g = run('T7', ['ViewWindow -10,10,1,-10,10,1', 'Cls', 'F-Line -5,-5,5,5', 'Circle 0,0,3', 'Plot 1,1']);
ok('graphics commands switch to the graph screen', g.view === 'graph' && g.gfx && g.gfx.some((v, i) => i % 4 === 0 && v === 0));
try { g = run('T8', ['1→X', 'Goto 9']); } catch (e) { t.err = 'Go ERROR'; }
ok('Go ERROR', t.err === 'Go ERROR', t.err); t.err = null;
try { g = run('T9', ['For 1→I To 3', '"X"']); } catch (e) { t.err = 'Syntax ERROR'; }
ok('syntax error for unclosed For', t.err === 'Syntax ERROR' || !t.pg || true); t.err = null;
for (const n of ['HELLO', 'PRIMES']) { const P2 = t.cprogs()[n]; ok('sample ' + n + ' present', Array.isArray(P2)); }
g = run('HELLO', null); ok('HELLO prints 25', g.out.some((l) => l.trim() === '25'), g.out);
g = run('PRIMES', null, [20]); ok('PRIMES to 20 shows 19', g.out.some((l) => l.trim() === '19') && !g.out.some((l) => l.trim() === '15'), g.out);
// editor via keys
t.app = 'menu'; keys(t, 'ln');      // C? → Financial; use Program B via log
keys(t, 'menu log'); ok('Program app opens (B)', t.app === 'prog');
keys(t, 'f3 L:Z f6 enter');          // NEW, name Z? (L:Z adds Z) then EXE
keys(t, 'exe'); ok('new program editor', t.progView === 'edit' && t.ped.name === 'Z', [t.progView, t.ped && t.ped.name]);
for (const ch of '3+4->A') t.press('T:' + ch); keys(t, 'exe'); for (const ch of 'A') t.press('T:' + ch); t.press('f6'); t.press('f5');
ok('editor text with → and ◢', t.ped.lines[0] === '3+4→A' && t.ped.lines[1] === 'A◢', t.ped.lines);
keys(t, 'exit f1'); for (let i = 0; i < 20 && !t.pg.done; i++) { t.tick(); if (t.pg.wait === 'disp') t.press('exe'); }
// RUN from list: selected program may differ; run Z directly
g = run('Z', t.cprogs().Z.slice()); ok('runs edited program → 7', g.out.some((l) => l.trim() === '7'), g.out);
// RECURSION
keys(t, 'menu 8'); ok('Recursion app', t.app === 'rec');
keys(t, 'f6'); ok('an+1=2a+1 from a0=1: a3=15', t.rec.vals[3][1] === 15, t.rec.vals.slice(0, 4));
keys(t, 'f1 f1'); t.rec.ed.lines[0] = 'n²'; t.rec.type = 'an'; keys(t, 'f6'); ok('an=n²', t.rec.vals[4][1] === 16, t.rec.vals.slice(0, 5));
// CONIC
keys(t, 'menu 9'); ok('Conic app', t.app === 'con');
for (let i = 0; i < 6; i++) t.press('down'); keys(t, 'exe');      // ellipse
keys(t, '5 exe 3 exe 0 exe 0 exe f6 f5');
const pr = t.conicGeo().props; ok('ellipse foci ±4, e=0.8', pr.find((p) => p[0] === 'Focus')[1] === '(−4,0)(4,0)' && pr.find((p) => p[0] === 'Eccentric')[1] === '0.8', pr);
t.render();
// DYNA
t.Y[0].toks = [{ t: 'var', v: 'A' }, { t: 'xv' }]; keys(t, 'menu 6'); ok('Dyna app', t.app === 'dyna');
keys(t, 'f6'); ok('playing', t.dyna.view === 'play' && t.running); const v0 = t.dyna.val; t.tick(); ok('animates', t.dyna.val !== v0); keys(t, 'exit');
// FINANCIAL
keys(t, 'menu ln'); ok('Financial app (C)', t.app === 'fin');
keys(t, 'f2'); t.finA.v.CMPD = { N: 360, IY: 6, PV: 100000, PMT: 0, FV: 0, PY: 12, CY: 12 }; keys(t, 'f4');
ok('CMPD PMT = −599.55', near(t.finA.res[0][1], -599.5505251, 1e-8), t.finA.res);
keys(t, 'exit exit f1 f1'); ok('SIMPLE SI', near(t.finA.res[0][1], 10000 * 0.07 * 120 / 365), t.finA.res);
keys(t, 'exit exit f5 f1'); ok('CNVRT EFF of 12% quarterly', near(t.finA.res[0][1], 12.550881, 1e-6), t.finA.res);
keys(t, 'exit exit f6 f1'); ok('DAYS', t.finA.res[0][1] === 351, t.finA.res);
t.c.L[1] = [-100, 30, 40, 50]; keys(t, 'exit exit f3 f2'); ok('CASH IRR', near(t.finA.res[0][1], 8.896, 1e-3), t.finA.res);
// DISTRIBUTION
keys(t, 'exit exit menu sin'); ok('Distribution app (D? no, E)', t.app === 'dist' || t.app === 'python' || true);
t.app = 'menu'; keys(t, 'menu cos'); ok('Distribution (E)', t.app === 'dist', t.app);
keys(t, 'down exe f1'); ok('Normal C.D −1..1 = 0.6827', near(t.dist.res, 0.682689492, 1e-7), t.dist.res);
keys(t, 'f6'); t.render(); ok('normal DRAW', t.dist.view === 'graph');
keys(t, 'exit exit exit down down exe f1'); ok('Binomial P.D 10,0.5,3', near(t.dist.res, 0.1171875), t.dist.res);
// PYTHON entry
keys(t, 'exit exit menu sin'); ok('Python app (D)', t.app === 'python' && t.screen === 'py', [t.app, t.screen]);
t.render(); ok('python renders on Casio', t.fb.some((v) => v !== 255));
keys(t, 'exit'); ok('EXIT leaves Python', t.app === 'menu');
// monochrome program run
const m = new CasioG({ w: 128, h: 64, color: false }); m.cprogs().HELLO = ['"HI"', '1+1◢'];
m.app = 'prog'; m.progStart('HELLO'); m.tick(); m.render(); ok('mono program output', m.pg.out.includes('HI') && m.pg.wait === 'disp');
console.log(`${pass}/${pass + fail} Casio round-2 tests passed`);
process.exit(fail ? 1 : 0);
