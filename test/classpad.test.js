// ClassPad-style touchscreen CAS calculator.
global.self = global;
try { require.resolve('algebrite'); } catch (e) { console.log('algebrite not installed: ClassPad tests skipped'); process.exit(0); }
const { CAS } = require('../js/cas.js');
const { ClassPad } = require('../js/engine-classpad.js');
let pass = 0, fail = 0;
const ok = (name, cond, extra) => { if (cond) pass++; else { fail++; console.log('FAIL', name, extra !== undefined ? JSON.stringify(extra) : ''); } };
const near = (a, b, e = 1e-6) => typeof a === 'number' && Math.abs(a - b) <= e * Math.max(1, Math.abs(b));
(async () => {
  const c = new ClassPad();
  // typing ahead while the CAS loads: each entry keeps its own text
  c.openApp('main'); for (const ch of 'factor(x^2-1)') c.press('T:' + ch); c.press('exe'); for (const ch of 'expand((x+1)^2)') c.press('T:' + ch); c.press('exe'); for (const ch of 'x+') c.press('T:' + ch);
  ok('queued entries show …', c.pg('main').hist.length === 2 && c.pg('main').hist[0].out === '…');
  await CAS.load(); while (c.tick()) {}
  ok('queued entries answered in order', c.pg('main').hist.map((h) => h.out).join('|') === '(x-1)·(x+1)|x^2+2·x+1', c.pg('main').hist);
  ok('the line being typed is kept', c.pg('main').ed.text === 'x+', c.pg('main').ed.text);
  c.pg('main').hist = []; c.pg('main').ed = { text: '', pos: 0 }; c.openApp('menu'); c.render();
  const type = (s) => { for (const ch of s) c.press('T:' + ch); };
  const last = () => c.pg('main').hist[c.pg('main').hist.length - 1];
  const line = (s) => { type(s); c.press('exe'); return last() && last().out; };
  const tapZone = (pred) => { const z = c._z.slice().reverse().find(pred); if (!z) return false; c.pointer('down', (z.x0 + z.x1) / 2, (z.y0 + z.y1) / 2); c.pointer('up', 0, 0); return true; };
  const tapAt = (x, y) => { c.pointer('down', x, y); c.pointer('up', x, y); };
  ok('320×528 screen', c.W === 320 && c.HH === 528);
  ok('starts on the Menu', c.app === 'menu');
  ok('menu draws app tiles', c._z.length >= 8);
  // open Main by tapping its tile
  tapAt(10 + 46, 46 + 12 + 30); ok('tap Main tile opens Main', c.app === 'main', c.app);
  ok('factor', line('factor(x^2-5x+6)') === '(x-3)·(x-2)', last());
  ok('solve gives a ClassPad list', line('solve(x^2-4=0,x)') === '{x=-2,x=2}', last());
  ok('diff', line('diff(sin(x),x)') === 'cos(x)', last());
  ok('∫ definite', line('∫(x^2,x,0,3)') === '9', last());
  ok('lim', line('lim(sin(x)/x,x,0)') === '1', last());
  ok('Σ', line('Σ(k^2,k,1,10)') === '385', last());
  ok('Π', line('Π(k,k,1,5)') === '120', last());
  ok('combine', line('combine(1/x+1/(x+1))') === '(2·x+1)/(x·(x+1))', last());
  ok('re / im / conjg', line('re(3+4i)') === '3' && line('im(3+4i)') === '4' && line('conjg(3+4i)') === '3-4·i', c.pg('main').hist.slice(-3));
  ok('matrix det', line('det([[1,2],[3,4]])') === '-2', last());
  ok('mean of a list (numeric engine)', line('mean({1,2,3,4})') === '2.5', last());
  ok('Real: x^2+1=0 has no solution', line('solve(x^2+1=0,x)') === 'No Solution', last());
  c.cplx = true; ok('Complex mode: ±i', /i/.test(line('solve(x^2+1=0,x)')), last()); c.cplx = false;
  ok('history keeps the typed entry', last().in === 'solve(x^2+1=0,x)');
  // toolbar: Standard ⇄ Decimal, Interactive wrap
  ok('Standard toolbar button', tapZone((z) => z.y0 === 23 && z.x0 < 10)); ok('switches to Decimal', c.approxMode === true);
  ok('decimal answer', line('1/3') === '0.333333333333', last()); c.approxMode = false;
  type('x^2-9'); ok('Simp/solve toolbar', tapZone((z) => z.y0 === 23 && z.x0 > 70 && z.x0 < 90)); ok('toolbar solve wraps the entry', last().out === '{x=-3,x=3}', last());
  c.press('menu'); ok('menu key opens the menu bar', c.pop && c.pop.items.join() === 'Edit,Action,Interactive');
  c.pop.sel = 2; c.press('exe'); c.press('exe'); type('x^2+2x+1'); c.press('exe');
  // soft keyboard
  const before = c.pg('main').ed.text; ok('soft keyboard tab', tapZone((z) => z.y0 > 300 && z.y1 - z.y0 === 19 && z.x0 > 50 && z.x0 < 60)); ok('Math2 tab active', c.kbTab === 'Math2', c.kbTab);
  ok('soft key d/dx', tapZone((z) => z.y0 > 360 && z.y0 < 370 && z.x0 < 10)); ok('inserted diff(', c.pg('main').ed.text === before + 'diff(', c.pg('main').ed.text);
  c.press('clear');
  c.kbTab = 'abc'; c.render(); tapZone((z) => z.y0 > 400 && z.x0 > 280 && z.y0 < 450); ok('⇧ caps', c.caps === true); c.press('clear');
  // status bar toggles
  ok('tap Rad', tapZone((z) => z.y0 === 512 && z.x0 > 90 && z.x0 < 140)); ok('angle is Deg', c.env.angle === 'deg');
  ok('sin(30) in degrees', line('sin(30)') === '1/2', last()); c.env.angle = 'rad';
  // Graph & Table
  c.press('cpmenu'); c.press('T:3'); ok('Graph&Table opens', c.app === 'graph');
  type('x^2-4'); c.press('exe'); type('2x+1'); c.press('exe');
  ok('two functions', c.live().length === 2);
  tapZone((z) => z.y0 === 23 && z.x0 < 10); ok('Graph button shows the split graph', c.gt.view === 'graph' && c.gt.pane === 'gr');
  c.press('menu'); c.pop.sel = 2; c.press('exe'); c.pop.sel = 1; c.press('exe'); c.pop.sel = 0; c.press('exe'); c.pop.sel = 0; c.press('exe');
  ok('G-Solve Root', c.pg('graph').marks.some((m) => m.kind === 'zero' && near(Math.abs(m.x), 2)), c.pg('graph').marks);
  c.press('menu'); c.pop.sel = 2; c.press('exe'); c.pop.sel = 1; c.press('exe'); c.pop.sel = 3; c.press('exe');
  ok('G-Solve Intersect', c.pg('graph').marks.some((m) => m.kind === 'isct' && near(m.x, 1 + Math.sqrt(6), 1e-6)));
  tapZone((z) => z.y0 === 23 && z.x0 > 45 && z.x0 < 55); ok('Table view', c.gt.view === 'table'); c.render();
  c.gt.prompt = null; c.press('menu'); c.pop.sel = 3; c.press('exe'); c.pop.sel = 4; c.press('exe'); type('0'); c.press('exe'); ok('Table start', c.gt.start === 0, c.gt.start);
  c.press('swap'); ok('Swap pane', c.gt.pane === 'ed'); c.press('resize'); c.render(); ok('Resize full editor', c.gtLay().gr === false); c.press('resize');
  // tap the checkbox of y1 to deselect
  c.gt.pane = 'ed'; c.render(); tapZone((z) => z.x0 === 0 && z.x1 === 22 && z.y0 === 48); ok('checkbox tap deselects y1', c.pg('graph').fns[0].off === true);
  // Statistics
  c.press('cpmenu'); c.press('T:4'); ok('Statistics opens', c.app === 'stat');
  for (const v of [1, 2, 3, 4, 5]) { type(String(v)); c.press('exe'); }
  const st = c.pg('stat'); st.c = 1; st.r = 0; for (const v of [2.1, 3.9, 6.2, 7.8, 10.1]) { type(String(v)); c.press('exe'); } st.c = 0;
  c.oneVar(); ok('One-Variable mean', near(c.rbox.lines[0][1], 3)); ok('One-Variable sx', near(c.rbox.lines[4][1], Math.sqrt(2.5))); c.press('exe');
  c.regress('Linear'); ok('Linear Reg a', near(c.rbox.lines[0][1], 1.99, 1e-9), c.rbox.lines); ok('Linear Reg r>0.99', c.rbox.lines[2][1] > 0.99);
  c.render(); ok('Copy to Graph', tapZone((z) => z.x1 - z.x0 === 140)); ok('regression copied to y-editor', c.pg('graph').fns.filter(Boolean).length === 3); c.press('exe');
  c.regress('Quadratic'); ok('Quadratic Reg has a,b,c', c.rbox.lines.length === 4); c.press('exe');
  c.regress('Exponential'); ok('Exponential Reg', c.rbox.lines[0][1] > 0); c.press('exe');
  c.twoVar(); ok('Two-Variable n', c.rbox.lines[11][1] === 5); c.press('exe');
  c.statGraph('scatter'); c.render(); ok('StatGraph scatter', c.sa.view === 'graph' && c.scratch.pages[4].y === 'list2');
  c.statGraph('box'); c.render(); ok('MedBox', c.scratch.pages[4].plot === 'box');
  // Numeric solver
  c.press('cpmenu'); c.press('T:7'); ok('NumSolve opens', c.app === 'nsolve');
  type('x^2+y=10'); c.press('exe'); ok('variables found', c.nsv.order.join() === 'x,y');
  c.press('down'); c.press('exe'); c.press('clear'); c.nsv.ed = null; c.nsv.sel = 2; type('1'); c.press('exe');
  c.nsv.vars.x = 2; c.nsSolve(); ok('solves x²+1=10 from guess 2 → 3', near(c.nsv.vars.x, 3), c.nsv.vars);
  c.nsv.solveFor = 'y'; c.nsSolve(); ok('solve for y', near(c.nsv.vars.y, 1), c.nsv.vars);
  c.nsv.eq = { text: 'A*B=12', pos: 6 }; c.nsv.sel = 0; c.press('exe'); c.nsv.vars.B = 4; c.nsv.solveFor = 'A'; c.nsSolve(); ok('upper-case solver variables', near(c.nsv.vars.A, 3), c.nsv.vars);
  // Spreadsheet, eActivity, Geometry, Setup
  c.press('cpmenu'); c.press('T:5'); type('5'); c.press('exe'); ok('Spreadsheet cell', c.pg('sheet').cells['0,0'] === 5);
  c.press('cpmenu'); c.press('T:2'); type('hi'); c.render(); ok('eActivity typing', c.pg('eact').lines.join('').includes('hi'));
  c.press('cpmenu'); c.press('T:6'); c.render(); ok('Geometry opens with no keyboard', c.app === 'geo' && !c.kbShown());
  ok('tap in geometry', tapZone((z) => z.y0 === 46 && z.x1 === 320)); c.pointer('up', 100, 200);
  c.press('cpset'); ok('Setup', c.app === 'setup'); c.press('down'); c.press('exe'); ok('Setup toggles Decimal', c.approxMode); c.press('exe');
  // errors
  c.press('cpmenu'); c.press('T:1'); type('1/0+'); c.press('exe'); ok('syntax error shows a box', !!c.err, c.err); tapAt(5, 5); ok('tap dismisses error', !c.err);
  c.render(); ok('renders pixels', c.fb.some((v, i) => i % 4 === 0 && v < 100));
  console.log(`${pass}/${pass + fail} ClassPad tests passed`);
  process.exit(fail ? 1 : 0);
})();
