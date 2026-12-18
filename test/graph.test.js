const { Ti84 } = require('../js/engine-graph.js');
const num = (v) => (v && v.toNumber ? v.toNumber() : v);
let fails = 0, n = 0;
const ok = (got, exp, note) => { n++; if (got !== exp) { fails++; console.log('FAIL', note, '=>', JSON.stringify(got), 'expected', JSON.stringify(exp)); } };
const run = (keys, o) => { const t = new Ti84(o); for (const k of keys.split(' ').filter(Boolean)) t.press(k); return t; };
const lastRes = (t) => t.home[t.home.length - 1] && t.home[t.home.length - 1].text;
ok(lastRes(run('2 + 3 * 4 enter')), '14', 'home eval');
ok(lastRes(run('5 sto L:A enter 2 * L:A enter')), '10', 'store variable');
ok(lastRes(run('{ 1 , 2 , 3 } * 2 enter')), '{2 4 6}', 'list arithmetic');
ok(lastRes(run('{ 3 , 1 , 2 } sto L1 enter list right right 3 L1 ) enter')), '2', 'mean(L1)');
ok(lastRes(run('distr down enter neg 1 , 1 ) enter')), '0.682689492', 'normalcdf(-1,1)');
ok(lastRes(run('distr down down enter . 9 7 5 ) enter')), '1.959963985', 'invNorm(.975)');
ok(lastRes(run('sin pi / 6 ) enter')), '0.5', 'sin(π/6) radian');
ok(lastRes(run('( 1 + i ) ^ 2 enter')), '2i', 'complex');
// graph & calc
let t = run('y= xt sq - 4 graph calc 2');   // zero
t.calcOp.marks = []; t.trace.px = 170; t.press('enter'); t.trace.px = 300; t.press('enter'); t.press('enter');
ok(t.calcOp.done.label + ' ' + t.calcOp.done.x, 'Zero 2', 'zero of x²−4');
t = run('y= xt sq - 4 graph calc 3'); t.trace.px = 100; t.press('enter'); t.trace.px = 220; t.press('enter'); t.press('enter');
ok(t.calcOp.done.label + ' ' + Math.round(t.calcOp.done.y * 1e6) / 1e6, 'Minimum -4', 'minimum');
t = run('y= xt sq graph calc 7'); t.trace.px = Math.round((0 + 10) / 20 * 319); t.press('enter'); t.trace.px = Math.round((3 + 10) / 20 * 319); t.press('enter');
ok(Math.abs(t.calcOp.done.v - 27 * (t.fromPxX(t.trace.px) ** 3) / 27 / 3 * 1) < 1, true, 'integral approx');
t = run('y= xt sq enter 2 * xt + 3 graph calc 5'); t.press('enter'); t.press('enter'); t.trace.px = Math.round((3 + 10) / 20 * 319); t.press('enter');
ok(t.calcOp.done.label + ' ' + t.calcOp.done.x, 'Intersection 3', 'intersect x² and 2x+3');
// table
t = run('y= xt sq table');
ok(t.evalY(0, 3), 9, 'table eval');
// stats
t = run('stat enter 1 enter 2 enter 3 enter right 2 enter 4 enter 6 enter quit stat right 4');
ok(t.resLines.join('|').includes(' a=2'), true, 'LinReg a=2');
t = run('stat enter 1 enter 2 enter 3 enter 4 enter right 1 enter 4 enter 9 enter 1 6 enter quit stat right 5');
ok(t.resLines[2], ' a=1', 'QuadReg a=1');
t = run('stat enter 2 enter 4 enter 4 enter 4 enter 5 enter 5 enter 7 enter 9 enter quit stat right enter');
ok(t.resLines[4], ' Sx=2.138089935', '1-var Sx');
// mode
ok(lastRes(run('mode down down right enter quit sin 3 0 ) enter')), '0.5', 'degree mode');
// mono screen
t = run('2 + 2 enter', { w: 96, h: 64, color: false });
ok(t.cols + 'x' + t.rows, '16x8', 'mono text grid');

// ---- round 2 ----
t = run('mode down down down right enter quit y= cos xt ) enter sin xt ) graph trace');
ok(t.gmode + ' ' + t.activeEq().length, 'par 1', 'parametric mode with one pair');
ok(Math.round(t.pointsFor(0)[12][1] * 1e6) / 1e6, 0, 'x=cos(T) at T=π/2');
t = run('mode down down down right right enter quit y= 2 graph');
ok(Math.round(Math.hypot(t.pointsFor(0)[5][1], t.pointsFor(0)[5][2]) * 1e9) / 1e9, 2, 'polar r=2 circle');
t = new Ti84(); for (const k of 'mode down down down right right right enter quit y='.split(' ')) t.press(k); t.EQ.seq[0].toks = [{ t: 'useq' }, { t: 'op', v: '×' }, { t: 'd', v: '2' }]; t.EQ.seq[0].init = '1';
ok(t.seqVals(0).map((p) => p[1]).slice(0, 4).join(','), '1,2,4,8', 'sequence u(n)=2u(n−1)');
t = run('[ [ 1 , 2 ] [ 3 , 4 ] ] enter');
ok(lastRes(t), '[1 2][3 4]', 'matrix literal');
t = run('matrix right right enter 2 enter 2 enter 4 enter 7 enter 2 enter 6 enter quit matrix right enter matrix enter ) enter');
ok(lastRes(t), '10', 'matrix editor + det');
t = run('math 9 L:X sq - 2 enter 1 solvekey');
ok(Math.round(num(t.c.vars.X) * 1e9) / 1e9, 1.414213562, 'Solver');
t = run('apps enter enter 3 6 0 enter 6 enter 1 0 0 0 0 0 enter solvekey');
ok(Math.round(t.tvm.PMT * 100) / 100, -599.55, 'TVM Solver payment');
t = run('apps enter down down down down down down enter 1 0 , neg 1 0 0 , { 3 0 , 4 0 , 5 0 } ) enter');
ok(lastRes(t), '-2.103681443', 'npv(10,-100,{30,40,50})'.length ? lastRes(t) : '');
t = run('apps enter down down down down down down down down down down down down enter 6 , 1 2 ) enter');
ok(lastRes(t), '6.167781186', '▸Eff(6,12)');
t = run('y= xt sq graph zoom enter left left left left left left left left left left up up up up up up up up up up enter right right right right right right right right right right right right right right right right right right right right down down down down down down down down down down down down down down down down down down down down enter');
ok(t.win.Xmax < 10 && t.win.Xmin > -10, true, 'ZBox shrinks window');
console.log(`${n - fails}/${n} graphing tests passed`); process.exit(fails ? 1 : 0);
