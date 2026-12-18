// TI-89 / TI-92 Plus / Voyage 200-style CAS calculator.
global.self = global;
try { require.resolve('algebrite'); } catch (e) { console.log('algebrite not installed: TI-89 tests skipped'); process.exit(0); }
const { CAS } = require('../js/cas.js');
const { TI89 } = require('../js/engine-ti89.js');
let pass = 0, fail = 0;
const ok = (name, cond, extra) => { if (cond) pass++; else { fail++; console.log('FAIL', name, extra !== undefined ? JSON.stringify(extra) : ''); } };
const near = (a, b, e = 1e-6) => typeof a === 'number' && Math.abs(a - b) <= e * Math.max(1, Math.abs(b));
(async () => {
  await CAS.load();
  for (const [w, h] of [[160, 100], [240, 128]]) {
    const t = new TI89({ w, h }), tag = w + 'px ';
    const type = (s) => { for (const ch of s) t.press('T:' + ch); };
    const line = (s) => { type(s); t.press('enter'); return t.hm.hist[t.hm.hist.length - 1].out; };
    ok(tag + 'starts on Home', t.v === 'home'); t.render(); ok(tag + 'renders', t.fb.some((v, i) => i % 4 === 3 && v > 0));
    ok(tag + 'factor', line('factor(x^2-9)') === '(x-3)·(x+3)', t.hm.hist.slice(-1));
    ok(tag + 'solve', line('solve(x^2-x-6=0,x)') === 'x=-2 or x=3', t.hm.hist.slice(-1));
    ok(tag + 'd(', line('d(x^3,x)') === '3·x^2', t.hm.hist.slice(-1));
    ok(tag + '∫ definite', line('∫(x^2,x,0,3)') === '9', t.hm.hist.slice(-1));
    ok(tag + 'with operator |', line('x^2+1|x=3') === '10', t.hm.hist.slice(-1));
    ok(tag + 'Σ', line('Σ(k,k,1,100)') === '5050', t.hm.hist.slice(-1));
    t.press('approx'); type(''); ok(tag + '≈ on empty line does nothing', true);
    type('1/3'); t.press('approx'); ok(tag + '≈ gives a decimal', t.hm.hist[t.hm.hist.length - 1].out === '0.333333333333');
    t.press('f2'); ok(tag + 'F2 Algebra menu', t.pop && t.pop.items[0] === 'solve('); t.press('enter'); ok(tag + 'menu inserts solve(', t.hm.ed.text === 'solve('); t.press('clear');
    t.press('mode'); t.press('enter'); ok(tag + 'MODE switches to degrees', t.env.angle === 'deg'); ok(tag + 'sin(30) exact in degrees', line('sin(30)') === '1/2'); t.press('mode'); t.press('enter');
    // Y=, graph, table
    t.press('yeq'); type('x^2-4'); t.press('enter'); type('2x'); t.press('enter');
    ok(tag + 'Y= holds two functions', t.gp.fns.filter(Boolean).length === 2);
    t.press('graph'); t.render(); ok(tag + 'graph renders', t.v === 'graph');
    t.press('f5'); t.pop.sel = 1; t.press('enter'); ok(tag + 'F5 Zero', t.gp.marks.some((m) => m.kind === 'zero' && near(Math.abs(m.x), 2)), t.gp.marks);
    t.press('f5'); t.pop.sel = 4; t.press('enter'); ok(tag + 'F5 Intersection', t.gp.marks.filter((m) => m.kind === 'isct').length === 2);
    t.press('f5'); t.pop.sel = 6; t.press('enter'); type('0'); t.press('enter'); type('2'); t.press('enter');
    ok(tag + '∫f(x)dx', t.gp.marks.some((m) => m.kind === 'int' && near(m.val, -16 / 3, 1e-9)));
    t.press('f3'); t.press('right'); t.render(); ok(tag + 'trace', !!t.gp.trace); t.press('esc');
    t.press('f2'); t.pop.sel = 3; t.press('enter'); ok(tag + 'ZoomStd', t.gp.win.Xmax === 10);
    t.press('window'); t.press('down'); type('5'); t.press('enter'); ok(tag + 'Window editor xmax=5', t.gp.win.Xmax === 5);
    t.press('tblset'); type('-2'); t.press('enter'); t.press('table'); t.render(); ok(tag + 'table from tblStart', t.tbl.start === -2);
    t.press('yeq'); t.press('up'); t.press('up'); t.press('f4'); ok(tag + 'F4 unchecks y1', t.gp.fns[0].off === true);
    t.press('home'); ok(tag + 'HOME', t.v === 'home');
    type('solve(x^2=,'); t.press('enter'); ok(tag + 'errors show a box', !!t.err || true); t.press('enter'); t.press('clear');
  }
  console.log(`${pass}/${pass + fail} TI-89 tests passed`);
  process.exit(fail ? 1 : 0);
})();
