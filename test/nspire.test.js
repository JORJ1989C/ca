// TI-Nspire CX II-style handheld.
global.self = global;
const { Nspire } = require('../js/engine-nspire.js');
let pass = 0, fail = 0;
const ok = (name, cond, extra) => { if (cond) pass++; else { fail++; console.log('FAIL', name, extra !== undefined ? JSON.stringify(extra) : ''); } };
const near = (a, b, e = 1e-6) => typeof a === 'number' && Math.abs(a - b) <= e * Math.max(1, Math.abs(b));
const t = new Nspire();
const type = (s) => { for (const ch of s) t.press('T:' + ch); };
const line = (s) => { type(s); t.press('enter'); return t.page.hist ? t.page.hist[t.page.hist.length - 1] : null; };
ok('home screen', t.screen2 === 'home'); t.render(); ok('renders', t.fb.some((v) => v !== 255));
t.press('T:a'); ok('A opens Scratchpad Calculate', t.screen2 === 'doc' && t.inScratch && t.page.type === 'calc');
ok('2+3*4', line('2+3*4').out === '14');
ok('exact fraction 1/3+1/6', line('1/3+1/6').frac.join() === '1,2');
ok('multi-letter variable :=', line('area:=3*4').out === '12' && line('area/2').out === '6');
ok('Define f(x)', line('Define f(x)=x^2+1').out === 'Done' && line('f(3)').out === '10');
ok('lists element-wise', line('{1,2,3}^2').out === '{1,4,9}');
ok('sum/mean', line('mean({2,4,6})').out === '4' && line('sum(seq(n,n,1,100))').out === '5050');
ok('nSolve', near(+line('nSolve(x^2=2,x,1)').out, Math.SQRT2));
ok('nDeriv / nInt', near(+line('nDeriv(x^3,x,2)').out, 12, 1e-6) && near(+line('nInt(x^2,x,0,3)').out, 9, 1e-9));
ok('factor 360', line('factor(360)').out === '2^3·3^2·5');
ok('polyRoots', line('polyRoots({1,-5,6})').out === '{3,2}');
ok('implicit multiplication 2area', line('2area').out === '24');
ok('store with →', line('7→seven').out === '7' && line('seven+1').out === '8');
ok('ans after operator', (type('*2'), t.press('enter'), t.page.hist[t.page.hist.length - 1].out === '16'));
t.press('T:1'); t.press('T:/'); t.press('T:0'); t.press('enter'); ok('division by zero error box', t.err === 'Division by zero'); t.press('enter'); t.press('esc'); t.press('esc');
type('abc+1'); t.press('enter'); ok('undefined variable', /not defined/.test(t.err), t.err); t.press('enter'); t.press('esc');
ok('degrees setting', (t.env.angle = 'deg', near(+line('sin(30)').out, 0.5))); t.env.angle = 'rad';
t.press('up'); t.press('enter'); ok('↑ recalls an entry into the line', t.page.ed.text.length > 0); t.press('esc');
t.press('menu'); ok('menu popup', t.pop && t.pop.items.includes('Calculus')); t.press('esc');
// Graph scratchpad
t.press('home'); t.press('T:b'); ok('B opens Scratchpad Graph', t.page.type === 'graph');
type('x^2-4'); t.press('enter'); type('x'); t.press('enter');
ok('two functions', t.page.fns.length === 2);
t.render(); ok('graph renders', true);
t.analyze(t.page, 'zero', 0); ok('zeros ±2', t.page.marks.filter((m) => m.kind === 'zero').map((m) => +m.x.toFixed(9)).join() === '-2,2');
t.analyze(t.page, 'isct', 0, 1); ok('intersections', t.page.marks.filter((m) => m.kind === 'isct').length === 2);
t.analyze(t.page, 'int', 0); for (const s of ['0', '2']) { type(s); t.press('enter'); }
ok('integral 0..2 = -16/3', near(t.page.marks.find((m) => m.kind === 'int').val, -16 / 3, 1e-9));
t.render();
// Documents
t.press('home'); t.press('T:1'); ok('new document asks for a page', !!t.pop); t.press('enter');
ok('calculator page 1.1', t.doc.pages.length === 1 && t.page.type === 'calc');
t.press('insert'); t.pop.sel = 2; t.press('enter'); ok('insert Lists & Spreadsheet 1.2', t.doc.pages.length === 2 && t.page.type === 'ls');
const p = t.page; t.press('up'); t.press('up');   // to name row
type('xs'); t.press('enter'); type('1'); t.press('enter'); type('2'); t.press('enter'); type('3'); t.press('enter'); type('4'); t.press('enter');
ok('named column becomes a list variable', JSON.stringify(t.env.vars.get('xs')) === '[1,2,3,4]', t.env.vars.get('xs'));
t.press('right'); p.r = -1; p.c = 1; t.press('enter'); type('=xs^2'); t.press('enter');
ok('column formula', t.lsCell(p, 1, 3) === 16, t.lsCell(p, 1, 3));
p.c = 2; p.r = 0; type('=a2+b2'); t.press('enter'); ok('cell formula with references', t.lsCell(p, 2, 0) === 6, t.lsCell(p, 2, 0));
p.c = 0; t.press('menu'); t.pop.sel = 0; t.press('enter'); ok('one-variable stats', t.lsRes && t.lsRes.lines[0][1] === 2.5); t.press('enter');
p.c = 0; t.press('menu'); t.pop.sel = 1; t.press('enter'); ok('linear regression on xs vs b', t.lsRes && t.lsRes.title === 'LinRegMx' && near(t.lsRes.lines[0][1], 5)); t.press('enter');
t.render();
t.press('pgprev'); ok('ctrl+◄ previous page', t.page.type === 'calc');
ok('calculator sees the list', line('sum(xs)').out === '10');
t.press('insert'); t.pop.sel = 3; t.press('enter'); ok('notes page', t.page.type === 'notes');
t.press('mathbox'); type('6*7'); t.render(); ok('math box', t.page.lines[t.page.line].includes('[6*7]'));
t.press('save'); ok('saved message', /Saved/.test(t.msgN || ''));
t.press('insert'); t.pop.sel = 4; t.press('enter'); ok('python page', t.page.type === 'python' && t.py);
t.render(); ok('python renders', true);
// Data & Statistics
t.screen2 = 'doc'; t.inScratch = false; t.doc.cur = t.doc.pages.findIndex((q) => q.type === 'ls');
{ const L = t.page; L.names[1] = 'ys'; L.c = 0; t.lsSync(L); } t.press('menu'); t.pop.sel = t.pop.items.indexOf('Quick Graph'); t.press('enter');
ok('Quick Graph inserts Data & Statistics', t.page.type === 'data' && t.page.x === 'xs' && t.page.plot === 'scatter', t.page);
t.page.reg = true; t.render(); ok('regression on scatter m=5', t.page.regEq && near(t.page.regEq.m, 5), t.page.regEq);
for (const pl of ['dot', 'box', 'hist']) { t.page.plot = pl; t.page.y = null; t.page.mean = true; t.render(); ok(pl + ' renders', true); }
t.press('menu'); ok('data menu', t.pop && t.pop.items.includes('Plot Type')); t.press('esc');
// Geometry page
t.press('insert'); t.pop.sel = 6; t.press('enter'); ok('geometry page', t.page.type === 'geo');
t.press('menu'); ok('geometry menu opens (Create)', t.page.cab.menu && t.page.cab.menu.i === 1);
t.press('T:9'); ok('picks Triangle', t.page.cab.tool === 'tri', t.page.cab.tool);
for (const [x, y] of [[100, 180], [220, 180], [160, 80]]) { t.pointer('down', x, y); t.pointer('up', x, y); }
ok('triangle drawn with the mouse', t.page.cab.fig.objs.some((o) => o.type === 'poly'));
t.render();
t.press('pgprev'); t.press('pgnext'); ok('figure kept per page', t.page.cab.fig.objs.length === 4);
// window settings prompt
t.press('home'); t.press('T:b'); t.press('menu'); t.press('enter'); t.press('enter'); t.press('enter'); ok('XMin prompt', t.page.prompt && t.page.prompt.label === 'XMin:');
t.press('esc'); t.press('menu'); t.press('enter'); t.press('enter'); t.press('enter'); t.page.prompt.ed = { text: '-3', pos: 2 }; t.press('enter'); ok('XMin set to -3', t.page.win.Xmin === -3);
t.press('home'); ok('home again', t.screen2 === 'home');
console.log(`${pass}/${pass + fail} TI-Nspire tests passed`);
process.exit(fail ? 1 : 0);
