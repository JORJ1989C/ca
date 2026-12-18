// Bundled TI-84 apps: PlySmlt2, Conics, Inequalz, Transfrm, CelSheet.
global.self = global;
const { Ti84 } = require('../js/engine-apps84.js');
Ti84.appFast = true;
let pass = 0, fail = 0;
const ok = (name, cond, extra) => { if (cond) pass++; else { fail++; console.log('FAIL', name, extra !== undefined ? JSON.stringify(extra) : ''); } };
const near = (a, b, e = 1e-9) => Math.abs(a - b) <= e * Math.max(1, Math.abs(b));
const keys = (t, s) => { for (const k of s.split(' ').filter(Boolean)) t.press(k); };
const app = (t, label) => { t.press('apps'); const items = t.menus().APPS[0].items; const it = items.find((x) => x.label === label); t.menu = null; it.act(); t.render(); };

// ---------- math cores ----------
{
  const r = Ti84.polyRootsN([1, -6, 11, -6]).map((z) => z.re);
  ok('cubic roots 3,2,1', JSON.stringify(r) === '[3,2,1]', r);
  const q = Ti84.polyRootsN([1, 0, 1]);
  ok('x²+1 → ±i', q.every((z) => z.re === 0 && Math.abs(Math.abs(z.im) - 1) < 1e-12), q);
  const d5 = Ti84.polyRootsN([1, -15, 85, -225, 274, -120]).map((z) => z.re);
  ok('degree 5 roots 5..1', JSON.stringify(d5) === '[5,4,3,2,1]', d5);
  const d10 = Ti84.polyRootsN([1, 0, 0, 0, 0, 0, 0, 0, 0, 0, -1]);
  ok('x¹⁰−1: ten roots, two real', d10.length === 10 && d10.filter((z) => z.im === 0).length === 2, d10.filter((z) => z.im === 0));
  ok('zero root kept', Ti84.polyRootsN([1, -2, 0]).map((z) => z.re).join() === '2,0');
  const s1 = Ti84.solveSystem([[1, 1, 3], [1, -1, 1]], 2);
  ok('2×2 unique', s1.type === 'one' && s1.x.join() === '2,1', s1);
  const s2 = Ti84.solveSystem([[1, 1, 2], [2, 2, 4]], 2);
  ok('dependent → infinite', s2.type === 'many' && s2.lines[0] === 'X1=2−1X2', s2);
  const s3 = Ti84.solveSystem([[1, 1, 2], [1, 1, 3]], 2);
  ok('inconsistent → none', s3.type === 'none');
  const s4 = Ti84.solveSystem([[2, 1, -1, 8], [-3, -1, 2, -11], [-2, 1, 2, -3]], 3);
  ok('3×3 classic (2,3,−1)', s4.type === 'one' && s4.x.join() === '2,3,-1', s4);
}

// ---------- PlySmlt2 through the keys ----------
{
  const t = new Ti84({ w: 320, h: 240, color: true });
  app(t, 'PlySmlt2');
  ok('ply main', t.screen === 'app' && t.app.st.view === 'main');
  keys(t, '1');                       // POLY ROOT FINDER
  ok('poly mode', t.app.st.view === 'pmode' && t.app.st.order === 2);
  keys(t, 'graph');                   // NEXT
  keys(t, '1 enter neg 5 enter 6 enter trace');   // x²−5x+6, SOLVE (F5 is graph; trace=F4)
  ok('F4 is not solve', t.app.st.view === 'pcoef');
  keys(t, 'graph');
  ok('roots 3 and 2', t.app.st.view === 'psol' && t.app.st.roots.map((z) => z.re).join() === '3,2', t.app.st.roots);
  keys(t, 'trace'); ok('STO roots → L1', t.c.L[1].join() === '3,2');
  keys(t, 'window graph');           // MODE, order back
  keys(t, 'y= 2');                   // MAIN, SIMULT
  ok('smode', t.app.st.view === 'smode');
  keys(t, 'graph');
  keys(t, '1 enter 1 enter 3 enter 1 enter neg 1 enter 1 enter graph');   // x+y=3, x−y=1
  ok('system solution x=2 y=1', t.app.st.view === 'ssol' && t.app.st.sol.x.join() === '2,1', t.app.st.sol);
  keys(t, 'trace'); ok('RREF view', t.app.st.view === 'rref');
  t.render(); ok('renders', t.fb.some((v) => v !== 255));
  keys(t, 'quit'); ok('2nd QUIT leaves', t.screen === 'home');
  // monochrome model renders the app too
  const m = new Ti84({ w: 96, h: 64, color: false }); app(m, 'PlySmlt2'); keys(m, '1 graph'); m.render();
  ok('mono renders', m.fb.some((v, i) => i % 4 === 3 && v > 0));
}

// ---------- Conics ----------
{
  const t = new Ti84({ w: 320, h: 240, color: true });
  app(t, 'Conics');
  keys(t, '1 1');                     // CIRCLE, standard form
  ok('circle params', t.app.st.view === 'params' && t.app.st.type === 'circle');
  keys(t, '1 enter neg 2 enter 4 enter');   // H=1 K=-2 R=4
  keys(t, 'trace');                   // SOLVE
  const info = t.conicInfo();
  ok('circle center/radius', info.props[1] === '(1,−2)' && info.props[3] === '4', info.props);
  keys(t, 'graph'); t.render();
  const [px, py] = t.toPx(5, -2), i = (Math.round(py) * t.W + Math.round(px)) * 4;
  ok('circle drawn through (5,−2)', [0, 1, 2, -1, -2].some((d) => { const j = i + d * 4 * t.W; return t.fb[j] === 0 && t.fb[j + 1] === 80; }), [t.fb[i], t.fb[i + 1], t.fb[i + 2]]);
  keys(t, 'clear y=');                // back to params, MAIN
  keys(t, '3 2');                     // HYPERBOLA vertical form
  keys(t, '3 enter 4 enter 0 enter 0 enter trace');
  const h = t.conicInfo();
  ok('hyperbola foci (0,±5), e=5/3', h.props.includes('(0,−5)') && h.props.includes('(0,5)') && h.props.some((l) => l.startsWith('ECCENTRICITY 1.6666')), h.props);
  keys(t, 'y= 4 1 2 enter 1 enter 3 enter trace');   // parabola (Y−K)²=4P(X−H), P=2 H=1 K=3
  const pb = t.conicInfo();
  ok('parabola focus (3,3), directrix x=−1', pb.props[1] === 'FOCUS (3,3)' && pb.props[2] === 'DIRECTRIX X=−1', pb.props);
  keys(t, 'y= 2 1 5 enter 3 enter 0 enter 0 enter trace');  // ellipse A=5 B=3
  const el = t.conicInfo();
  ok('ellipse foci (±4,0) e=.8', el.props.includes('(−4,0)') && el.props.includes('(4,0)') && el.props.some((l) => l === 'ECCENTRICITY 0.8'), el.props);
}

// ---------- Inequalz ----------
{
  const t = new Ti84({ w: 320, h: 240, color: true });
  app(t, 'Inequalz'); keys(t, 'enter');   // splash → Y=
  ok('Y= after splash', t.screen === 'yeq' && t.ineq);
  keys(t, 'xt');                       // Y1 = X
  keys(t, 'left left');                // to the start, then onto "="
  ok('pick mode', t.ineq.pick, t.ycur);
  keys(t, 'trace');                    // F4 → >
  ok('relation >', t.ineq.rel[0] === '>');
  keys(t, 'right graph'); t.render();
  const px = (x, y) => { const [a, b] = t.toPx(x, y); const i = (Math.round(b) * t.W + Math.round(a)) * 4; return [t.fb[i], t.fb[i + 1], t.fb[i + 2]]; };
  const above = px(-5, 5), below = px(5, -5);
  ok('shaded above y=x, not below', above.join() !== '255,255,255' && below.join() === '255,255,255', [above, below]);
  // intersection of y>x and y<−x+2 (Y2)
  keys(t, 'y= down neg xt + 2 left left left left trace');
  t.ineq.rel[1] = '<';
  app(t, 'Inequalz'); keys(t, '1'); t.render();   // switch to intersection, show graph
  ok('intersection mode', t.ineq.mode === 'inter');
  ok('point in both shaded; point in one not', px(0, 0.5).join() !== '255,255,255' && px(-5, 8).join() === '255,255,255', [px(0, 0.5), px(-5, 8)]);
}

// ---------- Transfrm ----------
{
  const t = new Ti84({ w: 320, h: 240, color: true });
  app(t, 'Transfrm'); keys(t, 'enter');
  keys(t, 'L:A xt sq + L:C');          // Y1 = AX²+C
  t.c.vars.A = 1; t.c.vars.C = 0;
  keys(t, 'graph');
  ok('graph with panel', t.screen === 'graph' && t.tf);
  keys(t, 'right right');              // A += 2 (step 1)
  ok('A changed by step', t.c.vars.A === 3, t.c.vars.A);
  keys(t, 'down down right');          // select C, +1
  ok('C changed', t.c.vars.C === 1);
  ok('graph uses new values', near(t.evalY(0, 2), 13), t.evalY(0, 2));
  app(t, 'Transfrm'); keys(t, '1 clear');  // Step cycles: 1→2
  ok('step cycles', t.tf.step === 2, t.tf.step);
  app(t, 'Transfrm'); keys(t, '2 3');   // play slow, continue to graph
  ok('play mode', t.tf.play === 'slow' && t.screen === 'graph', [t.tf.play, t.screen]);
  keys(t, 'enter'); ok('playing', t.tf.playing && t.running);
  const c0 = t.c.vars.C; t.tick(); t.tick();
  ok('animation advances C', t.c.vars.C > c0, [c0, t.c.vars.C]);
  keys(t, 'enter'); ok('paused', !t.tf.playing);
}

// ---------- CelSheet ----------
{
  const t = new Ti84({ w: 320, h: 240, color: true });
  app(t, 'CelSheet');
  ok('cel grid', t.app.st.view === 'grid' && t.textMode());
  const type = (s) => { for (const ch of s) t.press(ch === '\n' ? 'enter' : 'T:' + ch); };
  type('10\n20\n30\n');                // A1..A3
  ok('A3 is 30', t.celValue('A3') === 30);
  type('=sum(a1:a3)\n');               // A4
  ok('sum range', t.celValue('A4') === 60, t.app.st.cells.A4);
  keys(t, 'right up up up up');         // B1
  type('=a1*2+1\n=mean(A1:A3)\n=b1/0\n"Total\n=a5\n');
  ok('formula with refs', t.celValue('B1') === 21);
  ok('mean', t.celValue('B2') === 20);
  ok('divide by zero error', t.celValue('B3').err === 'ERR', t.celValue('B3'));
  ok('text cell', t.celValue('B4').text === 'Total');
  t.app.st.cells.C1 = '=C2'; t.app.st.cells.C2 = '=C1';
  ok('circular ref', t.celValue('C1').err === 'REF', t.celValue('C1'));
  t.app.st.cc = 0; t.app.st.cr = 0; t.app.st.cells.D1 = '=A1^2'; t.app.st.cc = 3;
  const menu = t.celMenu(); menu[1].act();   // fill down
  ok('fill down adjusts refs', t.app.st.cells.D3 === '=A3^2' && t.celValue('D3') === 900, t.app.st.cells.D3);
  t.c.L[1] = [1, 2, 3]; t.celMenu()[2].act();
  ok('import L1 → A', t.celValue('A2') === 2);
  t.app.st.cells.F1 = '5'; t.app.st.cells.F2 = '=F1*3'; t.celMenu()[3].act();
  ok('export F → L6', t.c.L[6].join() === '5,15', t.c.L[6]);
  t.render(); ok('cel renders', t.fb.some((v) => v !== 255));
  keys(t, 'graph'); ok('menu opens', t.app.st.view === 'menu');
  keys(t, '7'); ok('quit', t.screen === 'home');
}
console.log(`${pass}/${pass + fail} TI-84 app tests passed`);
process.exit(fail ? 1 : 0);
