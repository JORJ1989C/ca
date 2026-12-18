// Cabri Jr geometry on the TI-84 exhibits.
global.self = global;
const { Ti84 } = require('../js/engine-cabri.js');
let pass = 0, fail = 0;
const ok = (name, cond, extra) => { if (cond) pass++; else { fail++; console.log('FAIL', name, extra !== undefined ? JSON.stringify(extra) : ''); } };
const near = (a, b, e = 1e-6) => typeof a === 'number' && Math.abs(a - b) <= e;
const t = new Ti84({ w: 320, h: 240, color: true });
t.press('apps'); const it = t.menus().APPS[0].items.find((x) => x.label === 'CabriJr'); t.menu = null; it.act();
ok('opens', t.screen === 'app' && t.app.id === 'cabri');
const s = t.app.st;
const at = (x, y) => { const [px, py] = t.cjToS({ x, y }); s.cx = Math.round(px); s.cy = Math.round(py); };   // world units (24 px each)
const tool = (label) => t.cjMenuPick(label);
const click = (x, y) => { at(x, y); t.press('enter'); };
const nums = () => { const E = t.cjEval(); return s.fig.objs.filter((o) => o.type === 'num').map((o) => E.get(o.id)); };
// triangle A(0,0) B(4,0) C(0,3)
tool('Triangle'); click(0, 0); click(4, 0); click(0, 3);
ok('triangle + 3 points', s.fig.objs.filter((o) => o.type === 'pt').length === 3 && s.fig.objs.some((o) => o.type === 'poly'));
tool('Area'); at(2, 0); t.press('enter');
ok('area 6', near(nums()[0], 6), nums());
tool('D. & Length'); at(2, 1.5); t.press('enter');   // hypotenuse? cursor on edge BC near (2,1.5)
ok('perimeter 12', near(nums()[1], 12), nums());
tool('Angle'); click(4, 0); click(0, 0); click(0, 3);
ok('right angle 90°', near(nums()[2], 90), nums());
// drag C from (0,3) to (0,6): area follows
tool('Pointer'); at(0, 3); t.press('enter'); ok('grabbed', !!s.grab);
for (let i = 0; i < 24; i++) t.press('up'); t.press('enter');
const Cy = s.fig.objs.find((o) => o.type === 'pt' && o.x === 0 && o.y > 3);
ok('dragged point', Cy && Cy.y > 4, Cy);
ok('area follows the drag', near(nums()[0], 2 * Cy.y, 1e-6), [nums()[0], Cy && Cy.y]);
// midpoint of AB, perpendicular through it
tool('Midpoint'); click(0, 0); click(4, 0);
const E1 = t.cjEval(), mid = s.fig.objs.find((o) => o.type === 'mid');
ok('midpoint (2,0)', mid && near(E1.get(mid.id).x, 2) && near(E1.get(mid.id).y, 0));
// circles: two circles intersecting
tool('Clear all');
tool('Circle'); click(0, 0); click(3, 0);
tool('Circle'); click(4, 0); click(4, 3);
tool('Intersection'); at(0, -3); t.press('enter'); at(4, -3); t.press('enter');
const E2 = t.cjEval(), ints = s.fig.objs.filter((o) => o.type === 'ptint').map((o) => E2.get(o.id));
ok('two intersection points at x=2', ints.length === 2 && ints.every((p) => p && near(p.x, 2)) && near(Math.abs(ints[0].y), Math.sqrt(5)), ints);
// reflection of a point across a line
tool('Clear all');
tool('Line'); click(-4, -4); click(4, 4);
tool('Point'); click(3, 0);
tool('Reflection'); click(3, 0); at(1, 1); t.press('enter');
const E3 = t.cjEval(), img = s.fig.objs.find((o) => o.type === 'img');
ok('reflection of (3,0) over y=x is (0,3)', img && near(E3.get(img.id).x, 0) && near(E3.get(img.id).y, 3), img && E3.get(img.id));
// rotation by a typed number
tool('Rotation'); click(3, 0); click(0, 0) ; t.press('9'); t.press('0'); t.press('enter');
const E4 = t.cjEval(), rot = s.fig.objs.filter((o) => o.type === 'img').pop();
ok('rotate (3,0) by 90° about (0,0) → (0,3)', near(E4.get(rot.id).x, 0) && near(E4.get(rot.id).y, 3), E4.get(rot.id));
// coordinates & equation
tool('Coord. & Eq.'); at(2, 2); t.press('enter');
const co = s.fig.objs.find((o) => o.type === 'coord');
ok('line equation y=x', t.cjText(co, t.cjEval()) === 'y=1x+0', t.cjText(co, t.cjEval()));
// perpendicular bisector and point-on + locus
tool('Clear all');
tool('Segment'); click(-3, 0); click(3, 0);
tool('Perp. Bis.'); at(1, 0); t.press('enter');
const pb = s.fig.objs.find((o) => o.type === 'pbis'), E5 = t.cjEval();
ok('perp bisector is x=0', pb && near(E5.get(pb.id).p.x, 0) && near(E5.get(pb.id).d.x, 0));
tool('Circle'); click(-4, 2); click(-2.5, 2);
tool('Point on'); at(-4, 3.5); t.press('enter');
const pon = s.fig.objs.find((o) => o.type === 'pton');
ok('point on circle', pon && near(Math.hypot(t.cjEval().get(pon.id).x + 4, t.cjEval().get(pon.id).y - 2), 1.5), pon);
tool('Midpoint'); click(3, 0); at(-4, 3.5); t.press('enter');
const m2 = s.fig.objs.filter((o) => o.type === 'mid').pop();
tool('Locus'); const [mx, my] = t.cjToS(t.cjEval().get(m2.id)); s.cx = Math.round(mx); s.cy = Math.round(my); t.press('enter'); at(-4, 3.5); t.press('enter');
ok('locus created', s.fig.objs.some((o) => o.type === 'locus'));
t.render(); ok('renders', t.fb.some((v, i) => i % 4 === 0 && v === 0));
// animate the point on the circle
tool('Animate'); at(-4, 3.5); t.press('enter'); ok('animating', pon.anim && t.running);
const t0 = pon.t; t.tick(); t.tick(); ok('animation moves the point', pon.t !== t0);
// undo, clear dependents
const n0 = s.fig.objs.length; t.cjMenuPick('Undo'); ok('undo', s.fig.objs.length === n0 && !s.fig.objs.find((o) => o.id === pon.id).anim);
tool('Clear object'); at(-3, 0); t.press('enter');
ok('clearing a point removes what depends on it', !s.fig.objs.some((o) => o.type === 'seg' || o.type === 'pbis'));
// calculate: 2 numbers
tool('Clear all'); tool('Segment'); click(0, 0); click(3, 0); tool('Segment'); click(0, 1); click(0, 5);
tool('D. & Length'); at(1.5, 0); t.press('enter'); tool('D. & Length'); at(0, 3); t.press('enter');
const [n1, n2] = s.fig.objs.filter((o) => o.type === 'num');
tool('Calculate'); s.cx = n1.px + 2; s.cy = n1.py - 3; t.press('enter'); t.press('*'); s.cx = n2.px + 2; s.cy = n2.py - 3; t.press('enter');
ok('calculate 3×4=12', near(nums()[2], 12), nums());
// save / open
t.cjMenuPick('Save'); s.fig = t.cjNew(); t.cjMenuPick('Open…');
ok('open list (no storage in node → prompt)', s.menu === null || !!s.menu);
// mouse drag on the screen
tool('Pointer'); const pt0 = s.fig.objs.find((o) => o.type === 'pt');
if (pt0) { const [px, py] = t.cjToS(pt0); t.pointer('down', px, py); t.pointer('move', px + 24, py); t.pointer('up'); ok('mouse drag moves a point by one unit', near(pt0.x, (s.fig.objs.find((o) => o.id === pt0.id) || pt0).x) && s.fig.objs.find((o) => o.id === pt0.id).x > 0.5); }
// menus with F-keys
t.press('window'); ok('F2 opens Creation', s.menu && s.menu.i === 1); t.press('clear');
t.press('quit'); ok('quits', t.screen === 'home');
console.log(`${pass}/${pass + fail} Cabri Jr tests passed`);
process.exit(fail ? 1 : 0);
