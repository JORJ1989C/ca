// CP-400 Program app.
global.self = global;
const { ClassPad } = require('../js/engine-cpprog.js');
let pass = 0, fail = 0;
const ok = (name, cond, extra) => { if (cond) pass++; else { fail++; console.log('FAIL', name, extra !== undefined ? JSON.stringify(extra) : ''); } };
const c = new ClassPad();
const type = (s) => { for (const ch of s) c.press('T:' + ch); };
ok('Program tile in the menu', ClassPad.APPS.some((a) => a[0] === 'prog'));
c.press('cpmenu'); c.press('T:9'); ok('Program app opens', c.app === 'prog'); c.render();
c.cpInitProg(); ok('samples', [...c.cpf.keys()].join() === 'sumsq,collatz,countdown');
c.cpAskRun('sumsq'); ok('asks for parameters', c.pa.prompt && /sumsq\(n\)/.test(c.pa.prompt.label)); type('10'); c.press('exe');
ok('sumsq(10) = 385', c.pa.ret === 385 && c.pa.out[0] === 'sum=385', [c.pa.ret, c.pa.out]); c.render();
c.press('exe'); c.pa.sel = 1; c.cpAskRun('collatz'); type('27'); c.press('exe'); ok('While/If/Else collatz(27)=111', c.pa.ret === 111, c.pa.ret);
c.press('exe'); c.cpAskRun('countdown'); type('3'); c.press('exe'); ok('Do/LpWhile + Message', c.pa.out.join(',') === '3,2,1,Liftoff!', c.pa.out);
c.press('exe');
// new program via the editor
c.cpf.set('fact', { params: 'n', src: "Local r,k:1⇒r:For n⇒k To 1 Step -1:r*k⇒r:Next:Return r" }); c.cpCompile();
c.cpAskRun('fact'); type('10'); c.press('exe'); ok('one-line program with Step -1', c.pa.ret === 3628800, [c.pa.ret, c.err, c.pa.view, c.app]); c.press('exe');
c.cpf.set('brk', { params: '', src: "Local s,k\n0⇒s\nFor 1⇒k To 100\n  If k>4\n  Then\n    Break\n  IfEnd\n  s+k⇒s\nNext\nReturn s" }); c.cpCompile(); c.cpAskRun('brk'); ok('Break', c.pa.ret === 10, c.pa.ret); c.press('exe');
c.cpf.set('loop', { params: '', src: "While 1\nWhileEnd" }); c.cpCompile(); try { c.cpAskRun('loop'); } catch (e) { c.err = e.message; } ok('endless loop stopped', /too many steps/.test(c.err || ''), c.err); c.err = null; c.cpf.delete('loop'); c.cpCompile();
c.cpf.set('bad', { params: '', src: "If 1\nThen\nPrint 2" }); let threw = false; try { c.cpCompile('bad'); } catch (e) { threw = /Syntax/.test(e.message); } ok('Check finds missing IfEnd', threw); c.cpf.delete('bad'); c.cpCompile();
// editor keys
c.cpEdit('sumsq'); ok('editor open', c.pa.view === 'edit'); c.press('down'); c.press('exe'); type("' hi"); c.press('esc'); ok('edit saved', /' hi/.test(c.cpf.get('sumsq').src)); c.cpAskRun('sumsq'); type('3'); c.press('exe'); ok('still runs', c.pa.ret === 14, c.pa.ret); c.press('exe');
// call from Main
c.press('cpmenu'); c.press('T:1'); type('sumsq(4)+1'); c.press('exe'); const h = c.pg('main').hist; ok('program called in Main', h[h.length - 1].out === '31', h[h.length - 1]);
c.render(); ok('renders', true);
console.log(`${pass}/${pass + fail} CP-400 Program tests passed`);
process.exit(fail ? 1 : 0);
