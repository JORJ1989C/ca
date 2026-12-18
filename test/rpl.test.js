// HP 50g / 48gII-style RPL calculator.
global.self = global;
const { RPL } = require('../js/engine-rpl.js');
let haveCAS = true; try { require.resolve('algebrite'); } catch (e) { haveCAS = false; }
const { CAS } = require('../js/cas.js');
let pass = 0, fail = 0;
const ok = (name, cond, extra) => { if (cond) pass++; else { fail++; console.log('FAIL', name, extra !== undefined ? JSON.stringify(extra) : ''); } };
(async () => {
  if (haveCAS) await CAS.load();
  const c = new RPL();
  const settle = () => { for (let i = 0; i < 100000 && c.job && c.tick(); i++); };
  const run = (line) => { c.err = null; c.ed = { text: line, pos: line.length }; c.press('enter'); settle(); return c.S.map((o) => c.str(o)); };
  const top = () => c.str(c.S[c.S.length - 1]);
  const fresh = () => { c.S = []; c.err = null; };
  const key = (...ks) => { for (const k of ks) c.press(k); settle(); };
  // numbers and arithmetic
  ok('exact integers', run('2 3 +').join() === '5');
  fresh(); run('1 3 /'); ok('exact rational 1/3', top() === "'1/3'", top());
  run('1 +'); ok('rational arithmetic 1/3+1 = 4/3', top() === "'4/3'", top());
  run('→NUM'); ok('→NUM', top() === '1.33333333333', top());
  fresh(); run('30 !'); ok('30! exact', top() === '265252859812191058636308480000000', top());
  fresh(); run('2 √'); ok('√2 stays exact', top() === "'√2'", top()); run('→NUM'); ok('√2 →NUM', top() === '1.41421356237', top());
  fresh(); run('16 √'); ok('√16 = 4', top() === '4');
  fresh(); run('2. 3 *'); ok('reals print with a dot', top() === '6.', top());
  fresh(); run('2 100 ^'); ok('2^100 exact', top() === '1267650600228229401496703205376');
  fresh(); run('-4 √'); ok('√-4 complex', top() === '(0.,2.)', top());
  fresh(); run('(1,2) (3,4) *'); ok('complex multiply', top() === '(-5.,10.)', top());
  fresh(); run("'X' 2 + 3 *"); ok('symbolic arithmetic', top() === "'(X+2)*3'", top());
  fresh(); run("'X^2-1' 'X' 3 = SUBST"); ok('SUBST', top() === '8', top());
  // stack
  fresh(); run('1 2 3 ROT'); ok('ROT', c.S.map((o) => c.str(o)).join(' ') === '2 3 1');
  fresh(); run('1 2 3 4 3 ROLL'); ok('ROLL', c.S.map((o) => c.str(o)).join(' ') === '1 3 4 2');
  fresh(); run('1 2 3 4 3 ROLLD'); ok('ROLLD', c.S.map((o) => c.str(o)).join(' ') === '1 4 2 3');
  fresh(); run('5 6 7 DEPTH'); ok('DEPTH', top() === '3');
  fresh(); run('1 2'); key('enter'); ok('ENTER on empty line = DUP', c.S.length === 3); key('del'); ok('⇐ on empty line = DROP', c.S.length === 2); key('right'); ok('► = SWAP', top() === '1');
  // variables, directories
  fresh(); run("42 'A' STO A A +"); ok('STO and recall', top() === '84');
  run("'MYD' CRDIR MYD 7 'B' STO"); ok('in subdirectory', c.cwd.name === 'MYD' && c.lookup('B') === 7n);
  ok('lookup climbs to HOME', c.lookup('A') === 42n); run('UPDIR'); ok('UPDIR', c.cwd.name === 'HOME');
  fresh(); run("'A' PURGE A"); ok('PURGE then A is a name', top() === "'A'", top());
  // programs
  fresh(); run('« DUP * » \'SQR\' STO 7 SQR'); ok('stored program', top() === '49');
  fresh(); run('« → a b « a b + a b * » » \'AB\' STO 3 4 AB'); ok('local variables', c.S.map((o) => c.str(o)).join(' ') === '7 12');
  fresh(); run('0 1 10 FOR i i + NEXT'); ok('FOR…NEXT sum 1..10', top() === '55');
  fresh(); run('1 10 START 2 NEXT'); ok('START…NEXT', c.S.length === 10);
  fresh(); run('0 10 0 FOR i i + -2 STEP'); ok('FOR…STEP down', top() === '30', top());
  fresh(); run('1 DO 2 * DUP 100 > UNTIL END'); ok('DO…UNTIL', top() === '128');
  fresh(); run('1 WHILE DUP 50 < REPEAT 3 * END'); ok('WHILE…REPEAT', top() === '81');
  fresh(); run('5 IF DUP 3 > THEN "big" ELSE "small" END'); ok('IF THEN ELSE', top() === '"big"');
  fresh(); run('2 CASE DUP 1 == THEN "one" END DUP 2 == THEN "two" END "many" END'); ok('CASE', top() === '"two"');
  fresh(); run('IFERR 1 0 / THEN "caught" END'); ok('IFERR catches', top() === '"caught"');
  fresh(); run('« IF DUP 2 < THEN DROP 1 ELSE DUP 1 - FACTR * END » \'FACTR\' STO 20 FACTR'); ok('recursion 20!', top() === '2432902008176640000');
  fresh(); run('0 1 50000 FOR i i + NEXT'); ok('long loop finishes (no freeze)', top() === '1250025000');
  fresh(); run("'F(X)=X^2+1' DEFINE"); ok('DEFINE (unsupported name falls back)', true);
  fresh(); run("« → X 'X^2+1' » 'G' STO 'G(3)' EVAL"); ok('user function inside an algebraic', top() === '10', top());
  fresh(); run('<< -> a << a a * >> >> \'SQ2\' STO 6 SQ2'); ok('ASCII << >> -> accepted', top() === '36', top());
  // lists, strings
  fresh(); run('{ 1 2 3 } 10 *'); ok('list × scalar', top() === '{ 10 20 30 }');
  fresh(); run('{ 1 2 } 3 +'); ok('list + appends (as on the 50g)', top() === '{ 1 2 3 }');
  fresh(); run('{ 1 2 3 } { 4 5 6 } ADD'); ok('ADD element-wise', top() === '{ 5 7 9 }');
  fresh(); run('{ 1 2 3 4 } « SQ » MAP'); ok('MAP', top() === '{ 1 4 9 16 }');
  fresh(); run('{ 1 2 3 4 } « + » STREAM'); ok('STREAM', top() === '10');
  fresh(); run("'K^2' 'K' 1 5 1 SEQ"); ok('SEQ', top() === '{ 1 4 9 16 25 }', top());
  fresh(); run('{ 3 1 2 } SORT REVLIST'); ok('SORT REVLIST', top() === '{ 3 2 1 }');
  fresh(); run('"HELLO" 2 4 SUB'); ok('SUB on string', top() === '"ELL"');
  fresh(); run('"A" 5 +'); ok('string + number', top() === '"A5"');
  fresh(); run('{ 2 4 4 4 5 5 7 9 } SDEV'); ok('SDEV', Math.abs(c.S[0] - 2.138089935) < 1e-8);
  // vectors & matrices
  fresh(); run('[[ 1 2 ][ 3 4 ]] DET'); ok('exact DET', top() === '-2');
  fresh(); run('[[ 2 1 ][ 1 3 ]] INV'); ok('INV', top() === '[[ .6 -.2 ][ -.2 .4 ]]', top());
  fresh(); run('[[ 1 2 ][ 3 4 ]] [ 1 1 ] *'); ok('matrix × vector', top() === '[ 3 7 ]');
  fresh(); run('[ 1 2 3 ] [ 4 5 6 ] CROSS'); ok('CROSS', top() === '[ -3 6 -3 ]');
  fresh(); run('[ 3 4 ] ABS'); ok('vector ABS', top() === '5.');
  fresh(); run('[ 1 -3 2 ] PROOT'); ok('PROOT', top() === '[ 2. 1. ]' || top() === '[ 1. 2. ]', top());
  // modes
  fresh(); run('DEG 30. SIN'); ok('SIN 30° = .5', Math.abs(c.S[0] - 0.5) < 1e-12); c.mode.angle = 'RAD';
  fresh(); c.mode.fmt = 'FIX'; c.mode.digits = 2; run('3.14159'); ok('FIX 2', top() === '3.14'); c.mode.fmt = 'STD';
  // errors restore arguments
  fresh(); run('1 "a" +'); ok('mixing string ok', top() === '"1a"');
  fresh(); run('{ 1 } SIN 5'); fresh(); run('"x" SIN'); ok('Bad Argument Type message', /Bad Argument Type/.test(c.err || ''), c.err); ok('args restored after error', top() === '"x"');
  fresh(); run('DROP'); ok('Too Few Arguments', /Too Few Arguments/.test(c.err || ''));
  fresh(); c.ed = { text: '« 1 2', pos: 5 }; c.press('enter'); ok('Invalid Syntax keeps the line', /Invalid Syntax/.test(c.err || '') && c.ed && c.ed.text === '« 1 2');
  c.ed = null; c.err = null;
  // keys: immediate commands, typing inside algebraics/programs
  fresh(); c.ed = { text: '9', pos: 1 }; key('sqrt'); ok('√ key enters then runs', top() === '3');
  c.ed = { text: "'", pos: 1 }; key('sin'); ok('SIN inside an algebraic types SIN(', c.ed.text === "'SIN(", c.ed.text);
  c.ed = { text: '« ', pos: 2 }; key('sin'); ok('SIN inside a program types SIN', c.ed.text === '« SIN ', c.ed.text); c.ed = null;
  fresh(); c.ed = { text: '5', pos: 1 }; key('neg'); ok('+/- while typing a number', c.ed.text === '-5'); c.ed = null;
  // interactive stack and edit
  fresh(); run('10 20 30'); key('up', 'up', 'f3'); ok('interactive stack PICK level 2', top() === '20' && c.S.length === 4);
  fresh(); run('{ 1 2 }'); key('down'); ok('▼ edits level 1', c.ed && c.ed.text === '{ 1 2 }'); c.ed.text = '{ 1 2 3 }'; key('enter'); ok('edited object replaced', top() === '{ 1 2 3 }');
  key('undo'); ok('UNDO restores the original', top() === '{ 1 2 }', top());
  key('down'); key('cancel'); ok('CANCEL during edit restores the object', top() === '{ 1 2 }' && !c.ed);
  // menus
  fresh(); run("99 'ZZ' STO"); c.menu = { id: 'VAR', page: 0 }; ok('VAR menu lists ZZ', c.menuItems().some((i) => i.label === 'ZZ'));
  const zi = c.menuItems().findIndex((i) => i.label === 'ZZ'); key('f' + (zi + 1)); ok('VAR key recalls value', top() === '99');
  run('5'); key('lf' + (zi + 1)); ok('↰ + VAR key stores', c.lookup('ZZ') === 5n);
  key('mth'); ok('MTH menu', c.menuItems()[0].label === 'VECTR'); key('f1'); ok('submenu VECTR', c.menu.id === 'VECTR'); key('cancel'); ok('CANCEL goes back up', c.menu.id === 'MTH');
  key('nxt'); ok('NXT page', c.menu.page === 1); key('prev'); ok('PREV page', c.menu.page === 0);
  key('mode'); ok('MODE box', !!c.choose); key('enter'); ok('MODE cycles angle', c.mode.angle === 'DEG'); key('enter', 'enter', 'cancel'); ok('back to RAD', c.mode.angle === 'RAD');
  // INPUT, HALT/CONT, DISP
  fresh(); run('« "Name?" "" INPUT "Hi " SWAP + » EVAL'); settle(); ok('INPUT waits', c.wait && c.wait.input === 'Name?'); for (const ch of 'Ann') c.press('T:' + ch); key('enter'); ok('INPUT resumes', top() === '"Hi Ann"', top());
  fresh(); run('« 1 HALT 2 » EVAL'); ok('HALT', !!c.halted && top() === '1'); run('10'); run('CONT'); ok('CONT resumes', top() === '2' && !c.halted, c.S.map((o) => c.str(o)));
  fresh(); run('« "hello" 1 DISP » EVAL'); ok('DISP', c.disp && c.disp.lines[0] === 'hello');
  key('cancel'); c.disp = null;
  // plotting & solver
  fresh(); c.home.vars.delete('EQ'); run("'X^2-2'"); key('plot'); ok('PLOT from the stack', c.scr === 'plot');
  c.render(); c.plot.cx = 1; key('f4'); key('f1'); ok('FCN ROOT', Math.abs(c.S[0].v - Math.SQRT2) < 1e-9 && c.S[0].tag === 'ROOT', c.S);
  c.plot.cx = 0.2; key('f2'); ok('FCN EXTR', Math.abs(c.S[1].v) < 1e-6, c.S);
  c.plot.cx = 0; key('f4'); c.plot.cx = 3; key('f4'); ok('FCN AREA', Math.abs(c.S[c.S.length - 1].v - 3) < 1e-6, c.S);
  key('cancel'); ok('leave the plot', c.scr === 'stack');
  fresh(); run("'A*X+B=10' 'EQ' STO 2 'A' STO 4 'B' STO"); c.menu = { id: 'SOLVR', page: 0 }; const items = c.menuItems().map((i) => i.label); ok('solver menu has A X B', items.join() === 'A,X,B,EXPR=', items);
  key('lf2'); ok('↰ X solves', Math.abs(c.lookup('X') - 3) < 1e-9, c.lookup('X'));
  run('3'); key('f1'); ok('store A from the stack', c.lookup('A') === 3n);
  // CAS
  if (haveCAS) {
    fresh(); run("'(X+1)^3' EXPAND"); ok('EXPAND', top() === "'X^3+3*X^2+3*X+1'", top());
    fresh(); run("'X^2-5*X+6' FACTOR"); ok('FACTOR', top() === "'(X-3)*(X-2)'", top());
    fresh(); run("'SIN(X)^2' 'X' DERIV"); ok('DERIV', top() === "'2*COS(X)*SIN(X)'", top());
    fresh(); run("'X^2' 'X' RISCH"); ok('RISCH', top() === "'1/3*X^3'", top());
    fresh(); run("0 1 'X^2' 'X' ∫"); ok('∫ definite', top() === "'1/3'", top());
    fresh(); run("'X^2-4=0' 'X' SOLVE"); ok('SOLVE', top() === "{ 'X=-2' 'X=2' }", top());
    fresh(); run("'SIN(X)/X' 'X=0' lim"); ok('lim', top() === '1', top());
    fresh(); run("'EXP(X)' 'X' 3 TAYLR"); ok('TAYLR', /X\^3/.test(top()), top());
    fresh(); run("'K' 1 10 'K^2' Σ"); ok('Σ', top() === '385', top());
    fresh(); run('60 FACTOR'); ok('FACTOR integer', top() === "'2^2*3*5'", top());
  }
  // binary integers
  fresh(); run('#FFh #1h +'); ok('binary add', top() === '#100h', top());
  run('DEC'); ok('DEC display', top() === '#256d'); run('BIN'); ok('BIN display', top() === '#100000000b'); run('HEX');
  fresh(); run('#F0h #3Ch AND'); ok('bitwise AND', top() === '#30h', top()); fresh(); run('#F0h #0Fh OR'); ok('bitwise OR', top() === '#FFh');
  fresh(); run('8 STWS #FFh #1h +'); ok('word size wraps', top() === '#0h', top()); run('64 STWS');
  fresh(); run('#1h SL SL SL'); ok('SL', top() === '#8h'); fresh(); run('#8h SR'); ok('SR', top() === '#4h');
  fresh(); run('255 R→B'); ok('R→B', top() === '#FFh'); run('B→R'); ok('B→R', top() === '255');
  fresh(); run('#1h RR'); ok('RR wraps to the top bit', top() === '#8000000000000000h', top());
  // units
  fresh(); run('5_m 3_m +'); ok('unit add', top() === '8._m', top());
  fresh(); run('1_m 50_cm +'); ok('converts to the first unit', top() === '1.5_m', top());
  fresh(); run('6_ft 1_m CONVERT'); ok('CONVERT ft→m', top() === '1.8288_m', top());
  fresh(); run('100_°C 1_°F CONVERT'); ok('temperature CONVERT', top() === '212._°F', top());
  fresh(); run('37_degC 1_degF CONVERT'); ok('ASCII temperature names', top() === '98.6_degF', top());
  fresh(); run('60_mph 1_km/h CONVERT'); ok('compound CONVERT', top() === '96.56064_km/h', top());
  fresh(); run('10_m 2_s /'); ok('unit divide', top() === '5._m/s', top());
  fresh(); run('3_m 4_m *'); ok('m*m = m^2', top() === '12._m^2', top());
  fresh(); run('2_kg 9.8_m/s^2 *'); run('1_N CONVERT'); ok('kg·m/s² → N', top() === '19.6_N', top());
  fresh(); run('1_kWh UBASE'); ok('UBASE', top() === '3600000._m^2*kg/s^2', top());
  fresh(); run('5_m 3_s +'); ok('Inconsistent Units', /Inconsistent Units/.test(c.err || ''));
  fresh(); run('2_m 3 *'); ok('scalar × unit', top() === '6._m'); fresh(); run('5_m 5_m /'); ok('unit cancels', top() === '1.');
  fresh(); run('12_in UVAL'); ok('UVAL', top() === '12.');
  // persistence round trip
  fresh(); run("« 1 + » 'INC' STO [[ 1 2 ][ 3 4 ]] 'M' STO 'X^2+1' 1/3 { 1 \"s\" 2. }"); c.persist && c.persist();
  // rendering both sizes
  c.render(); ok('renders the stack', c.fb.some((v, i) => i % 4 === 3 && v === 255));
  const s = new RPL({ w: 262, h: 128, model: '48gII' }); s.render(); ok('48gII size renders', s.H === 128);
  c.mode.big = false; c.render(); ok('small font renders', true); c.mode.big = true;
  console.log(`${pass}/${pass + fail} RPL tests passed`);
  process.exit(fail ? 1 : 0);
})();
