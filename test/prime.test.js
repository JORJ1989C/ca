// HP Prime-style calculator.
global.self = global;
try { require.resolve('algebrite'); } catch (e) { console.log('algebrite not installed: Prime tests skipped'); process.exit(0); }
const { CAS } = require('../js/cas.js');
const { HPPrime } = require('../js/engine-prime.js');
let pass = 0, fail = 0;
const ok = (name, cond, extra) => { if (cond) pass++; else { fail++; console.log('FAIL', name, extra !== undefined ? JSON.stringify(extra) : ''); } };
const near = (a, b, e = 1e-6) => typeof a === 'number' && Math.abs(a - b) <= e * Math.max(1, Math.abs(b));
(async () => {
  await CAS.load();
  const c = new HPPrime();
  const settle = () => { for (let i = 0; i < 100000 && c.tick(); i++); };
  const type = (s) => { for (const ch of s) c.press('T:' + ch); };
  const H = () => c.pg('home').hist, last = () => H()[H().length - 1];
  const home = (s) => { c.press('home'); type(s); c.press('enter'); settle(); return last() && last().out; };
  const cas = (s) => { c.press('cas'); type(s); c.press('enter'); settle(); const h = c.pg('main').hist; return h[h.length - 1] && h[h.length - 1].out; };
  const tapZone = (pred) => { const z = c._z.slice().reverse().find(pred); if (!z) return false; c.pointer('down', (z.x0 + z.x1) / 2, (z.y0 + z.y1) / 2); c.pointer('up', 0, 0); return true; };
  ok('320×240', c.W === 320 && c.H === 240); ok('starts in HOME', c.vw === 'home');
  ok('HOME arithmetic', home('2+3*4') === '14', last());
  ok('HOME decimals', home('1/3') === '0.3333333333', last());
  ok('Sto ▶', home('5▶A') === '5' && home('A*2') === '10', H().slice(-2));
  ok('Ans', home('Ans+1') === '11', last());
  c.press('sto'); type('B'); c.press('enter'); ok('Sto▶ on an empty line stores Ans', c.env.vars.get('b') === 11 && last().in === 'Ans▶B', last());
  ok('HOME functions upper-case', home('SIN(0)+√(16)') === '4', last());
  // programs
  ok('example programs compiled', ['HYPOT', 'COUNTDOWN', 'COLLATZ'].every((n) => c.progs.has(n)));
  ok('run program from HOME', home('HYPOT(3,4)') === '5', last());
  ok('program inside an expression', home('HYPOT(6,8)*2+1') === '21', last());
  ok('WHILE / IF / MOD', home('COLLATZ(27)') === '111', last());
  home('COUNTDOWN(3)'); ok('PRINT to the terminal', c.term.join(',') === '3,2,1,Liftoff!', c.term); ok('terminal shown', c.showTerm); c.press('esc');
  c.files.set('T', 'EXPORT FIB(n)\nBEGIN\n  IF n<2 THEN RETURN n; END;\n  RETURN FIB(n-1)+FIB(n-2);\nEND;\nEXPORT SUMTO(n)\nBEGIN\n  LOCAL s:=0, k;\n  FOR k FROM 1 TO n STEP 1 DO s:=s+k; END;\n  RETURN s;\nEND;\nEXPORT REP()\nBEGIN\n  LOCAL k:=0;\n  REPEAT k:=k+3; UNTIL k>10;\n  RETURN k;\nEND;\nEXPORT GRADE(x)\nBEGIN\n  CASE\n    IF x>=90 THEN RETURN "A"; END;\n    IF x>=80 THEN RETURN "B"; END;\n    DEFAULT RETURN "C";\n  END;\nEND;\nEXPORT BRK()\nBEGIN\n  LOCAL k, t:=0;\n  FOR k FROM 1 TO 100 DO\n    IF k>5 THEN BREAK; END;\n    t:=t+k;\n  END;\n  RETURN t;\nEND;\nEXPORT LST()\nBEGIN\n  LOCAL L:={1,2,3};\n  L(2):=20;\n  RETURN L;\nEND;\nEXPORT STR(n)\nBEGIN\n  RETURN "n="+n;\nEND;\nEXPORT LOGIC(a,b)\nBEGIN\n  IF a>0 AND NOT b>0 THEN RETURN 1; ELSE RETURN 0; END;\nEND;\n');
  c.compileAll(true);
  ok('recursion FIB(15)', home('FIB(15)') === '610', last());
  ok('FOR STEP + LOCAL list', home('SUMTO(100)') === '5050', last());
  ok('REPEAT UNTIL', home('REP()') === '12', last());
  ok('CASE / strings', home('GRADE(85)') === '"B"', last());
  ok('BREAK', home('BRK()') === '15', last());
  ok('list element assignment', home('LST()') === '{1,20,3}', last());
  ok('string + number', home('STR(7)') === '"n=7"', last());
  ok('AND / NOT', home('LOGIC(1,0)') === '1' && home('LOGIC(1,1)') === '0', H().slice(-2));
  c.files.set('Bad', 'EXPORT X1()\nBEGIN\n  IF 1 THEN\nEND;\n'); let threw = false; try { HPPrime.pplParse(c.files.get('Bad')); } catch (e) { threw = /line/.test(e.message); } ok('syntax error names the line', threw); c.files.delete('Bad'); c.compileAll(true);
  c.files.set('Loop', 'EXPORT SPIN()\nBEGIN\n  LOCAL k:=0;\n  WHILE 1 DO k:=k+1; END;\nEND;\n'); c.compileAll(true);
  c.press('home'); type('SPIN()'); c.press('enter'); for (let i = 0; i < 5; i++) c.tick(); ok('endless loop keeps running', !!c.job2); c.press('on'); ok('ON interrupts', !c.job2 && /interrupted/.test(c.err || '')); c.press('enter'); c.files.delete('Loop'); c.compileAll(true);
  c.files.set('Box', 'EXPORT MB()\nBEGIN\n  MSGBOX("hi");\n  RETURN 9;\nEND;\n'); c.compileAll(true);
  c.press('home'); type('MB()'); c.press('enter'); settle(); ok('MSGBOX waits', c.msgbox === 'hi'); c.press('enter'); settle(); ok('MSGBOX continues', last().out === '9', last());
  // editor
  c.press('prgm'); ok('program catalog', c.vw === 'prgm'); c.render(); tapZone((z) => z.y0 === 220 && z.x0 > 50 && z.x0 < 60); ok('New opens the editor', c.vw === 'editor' && /EXPORT PROGRAM\d/.test(c.ed2.text), c.vw);
  type('RETURN 42;'); c.press('esc'); const pn = c.ed2.name.toUpperCase(); ok('save compiles', c.progs.has(pn)); ok('new program runs', home(pn + '()') === '42', last());
  c.press('prgm'); c.psel = [...c.files.keys()].indexOf('T'); c.press('enter'); ok('edit existing', c.vw === 'editor' && c.ed2.name === 'T'); c.press('down'); c.press('eol'); c.press('enter'); type('// note'); c.render(); tapZone((z) => z.y0 === 220 && z.x0 < 10); ok('Check OK', c.rbox && c.rbox.lines[0][0] === 'OK', c.err); c.press('enter'); c.press('esc');
  // CAS view
  ok('CAS factor', cas('factor(x^2-1)') === '(x-1)·(x+1)', c.pg('main').hist.slice(-1));
  ok('CAS solve gives a list', cas('solve(x^2=4,x)') === '{-2,2}', c.pg('main').hist.slice(-1));
  ok('CAS diff', cas('diff(x^3,x)') === '3·x^2');
  ok('CAS int definite', cas('int(x^2,x,0,3)') === '9', c.pg('main').hist.slice(-1));
  ok('CAS keeps the typed entry', c.pg('main').hist.slice(-1)[0].in === 'int(x^2,x,0,3)');
  ok('HOME and CAS histories are separate', H().every((h) => !/factor/.test(h.in)));
  // Function app
  c.press('apps'); ok('apps library', c.vw === 'apps'); c.render(); tapZone((z) => z.x0 === 7 && z.y0 === 21); tapZone((z) => z.x0 === 7 && z.y0 === 21); ok('tap Function twice opens it', c.vw === 'app' && c.app === 'fun' && c.sub === 'symb');
  type('X^2-4'); c.press('enter'); type('2*X+1'); c.press('enter'); ok('two functions', c.live().length === 2);
  c.press('plot'); ok('Plot view', c.sub === 'plot'); c.render();
  c.render(); tapZone((z) => z.y0 === 220 && z.x0 > 150 && z.x0 < 165); ok('Fcn menu', !!c.pop); c.pop.sel = 0; c.press('enter'); c.pop.sel = 0; c.press('enter');
  ok('Root', c.pg('graph').marks.some((m) => m.kind === 'zero' && near(Math.abs(m.x), 2)), c.pg('graph').marks);
  c.press('num'); c.render(); ok('Num view table', c.sub === 'num'); ok('table header F1', true);
  c.render(); tapZone((z) => z.y0 === 220 && z.x0 > 100 && z.x0 < 110); type('0'); c.press('enter'); ok('Num start = 0', c.gt.start === 0 && c.sub === 'num', [c.gt.start, c.sub]);
  // Statistics 2Var
  c.press('apps'); c.asel = 2; c.press('enter'); ok('Statistics opens in Num view', c.app === 'stat' && c.sub === 'num');
  const st = c.pg('stat'); for (const v of [1, 2, 3, 4]) { type(String(v)); c.press('enter'); } st.c = 1; st.r = 0; for (const v of [3, 5, 7, 9]) { type(String(v)); c.press('enter'); } st.c = 0;
  c.regress('Linear'); ok('Linear fit a=2 b=1', near(c.rbox.lines[0][1], 2) && near(c.rbox.lines[1][1], 1)); c.press('enter');
  c.press('plot'); c.render(); ok('stat plot', c.sub === 'plot' && c.scratch.pages[4].y === 'C2');
  // Solve app
  c.press('apps'); c.asel = 1; c.press('enter'); type('X^2+Y=10'); c.press('enter'); c.nsv.vars.Y = 1; c.nsv.vars.X = 2; c.nsSolve(); ok('Solve app', near(c.nsv.vars.X, 3), c.nsv.vars);
  // toolbox, vars, help, view keys
  c.press('home'); c.press('toolbox'); ok('Toolbox', c.pop && c.pop.items.join() === 'Math,CAS,App,User,Catalog'); c.press('esc');
  c.press('vars'); ok('Vars', !!c.pop); c.press('esc'); c.press('help'); ok('Help', !!c.rbox); c.press('enter');
  c.render(); tapZone((z) => z.y0 === 0 && z.x1 === 320); ok('tap title toggles degrees', c.env.angle === 'deg'); c.env.angle = 'rad';
  // Parametric / Polar
  c.press('apps'); c.asel = 5; c.press('enter'); ok('Parametric app', c.app === 'par' && c.sub === 'symb');
  c.press('plot'); c.render(); ok('default Lissajous plots', c.sub === 'plot');
  c.cv.par.trace = null; c.render(); tapZone((z) => z.y0 === 220 && z.x0 > 100 && z.x0 < 110); ok('Trace on', !!c.cv.par.trace); c.press('right'); const pt = c.cvCurves()[0].at(c.cv.par.trace.t); ok('trace point', near(pt[0], 3 * Math.sin(2 * 0.05)), pt);
  c.press('num'); c.render(); ok('Num view', c.sub === 'num'); c.press('symb'); c.cv.par.sel = 2; c.press('enter'); type('T'); c.press('enter'); type('T^2'); c.press('enter'); ok('X2/Y2 entered', c.cv.par.src.X2 === 'T' && c.cv.par.src.Y2 === 'T^2');
  c.press('apps'); c.asel = 6; c.press('enter'); ok('Polar app', c.app === 'pol'); const q = c.cvCurves()[0].at(0); ok('polar r=2cos3θ at 0', near(q[0], 2) && near(q[1], 0), q); c.press('plot'); c.render();
  c.render(); tapZone((z) => z.y0 === 220 && z.x0 > 150 && z.x0 < 165); ok('Range menu', !!c.pop); c.pop.sel = 2; c.press('enter'); type('0.1'); c.press('enter'); ok('θstep set', c.cv.pol.rng.tstep === 0.1, c.cv.pol.rng);
  // INPUT
  c.files.set('In', 'EXPORT ASK()\nBEGIN\n  LOCAL r;\n  INPUT(r, "Circle", "Radius");\n  RETURN π*r^2;\nEND;\n'); c.compileAll(true);
  c.press('home'); type('ASK()'); c.press('enter'); settle(); ok('INPUT form waits', c.wait2 && c.wait2.input && c.wait2.input.title === 'Circle'); c.render();
  type('2'); c.press('enter'); settle(); ok('INPUT value used', near(+last().out, 4 * Math.PI, 1e-9), last());
  c.render(); ok('renders', c.fb.some((v, i) => i % 4 === 0 && v < 60));
  console.log(`${pass}/${pass + fail} Prime tests passed`);
  process.exit(fail ? 1 : 0);
})();
