const { Ti84 } = require('../js/engine-graph.js');
let fails = 0, n = 0;
const ok = (got, exp, note) => { n++; if (got !== exp) { fails++; console.log('FAIL', note, '=>', JSON.stringify(got), 'expected', JSON.stringify(exp)); } };
const press = (t, keys) => { for (const k of keys.split(' ').filter(Boolean)) t.press(k); return t; };
const T = (s) => s.split('');
// helper: write a program directly as token lines
function prog(t, name, lines) { t.progs[name] = lines; }
const d = (s) => T(s).map((v) => ({ t: 'd', v }));
const v = (x) => ({ t: 'var', v: x }), op = (x) => ({ t: 'op', v: x }), cmd = (x) => ({ t: 'cmd', v: x }), q = { t: 'quote' };
let t = new Ti84();
ok(press(t, '3 R:> 2 enter').home.pop().text, '1', '3>2');
ok(press(new Ti84(), '2 R:= 3 enter').home.pop().text, '0', '2=3');
ok(press(new Ti84(), '1 R:< 2 test right enter 3 R:< 2 enter').home.pop().text, '0', '1<2 and 3<2');
// For loop summing 1..10
t = new Ti84();
prog(t, 'SUM', [[...d('0'), { t: 'stoarrow' }, v('S')], [cmd('For('), v('I'), { t: ',' }, ...d('1'), { t: ',' }, ...d('10'), { t: ')' }], [v('S'), op('+'), v('I'), { t: 'stoarrow' }, v('S')], [cmd('End')], [cmd('Disp '), v('S')]]);
t.startProgram('SUM');
ok(t.home.filter((h) => h.text === '55').length, 1, 'For loop sum');
// If/Then/Else and While
t = new Ti84();
prog(t, 'IFT', [[...d('5'), { t: 'stoarrow' }, v('A')], [cmd('If '), v('A'), op('>'), ...d('3')], [cmd('Then')], [cmd('Disp '), q, v('B'), v('I'), v('G'), q], [cmd('Else')], [cmd('Disp '), q, v('S'), v('M'), q], [cmd('End')], [...d('0'), { t: 'stoarrow' }, v('N')], [cmd('While '), v('N'), op('<'), ...d('3')], [v('N'), op('+'), ...d('1'), { t: 'stoarrow' }, v('N')], [cmd('End')], [cmd('Disp '), v('N')]]);
t.startProgram('IFT');
ok(t.home.map((h) => h.text).join('|'), 'BIG|3|Done', 'If/Then/Else and While');
// Input waits for the user
t = new Ti84();
prog(t, 'SQ', [[cmd('Input '), q, v('N'), q, { t: ',' }, v('X')], [cmd('Disp '), v('X'), { t: 'post', v: 'sq' }]]);
t.startProgram('SQ'); press(t, '7 enter');
ok(t.home.map((h) => h.text).includes('49'), true, 'Input then Disp');
// Menu and Goto
t = new Ti84();
prog(t, 'MNU', [[cmd('Menu('), q, v('M'), q, { t: ',' }, q, v('A'), q, { t: ',' }, v('A'), { t: ',' }, q, v('B'), q, { t: ',' }, v('B'), { t: ')' }], [cmd('Lbl '), v('A')], [cmd('Disp '), ...d('1')], [cmd('Stop')], [cmd('Lbl '), v('B')], [cmd('Disp '), ...d('2')]]);
t.startProgram('MNU'); press(t, '2');
ok(t.home.map((h) => h.text).join('|'), '2|Done', 'Menu choice 2');
// Repeat
t = new Ti84();
prog(t, 'REP', [[...d('1'), { t: 'stoarrow' }, v('K')], [cmd('Repeat '), v('K'), op('>'), ...d('100')], [v('K'), op('×'), ...d('2'), { t: 'stoarrow' }, v('K')], [cmd('End')], [cmd('Disp '), v('K')]]);
t.startProgram('REP');
ok(t.home[0].text, '128', 'Repeat');
// editor: create program by keys and run from home
t = new Ti84();
press(t, 'prgm right right enter L:P L:A enter');
press(t, 'prgm right right right right right right right right right right right right right right right right right right');   // stays in editor menu
press(t, 'clear');
t.menu = null;
t.insertTok({ t: 'cmd', v: 'Disp ' }); press(t, '6 * 7');
press(t, 'quit prgm enter enter');
ok(t.home.map((h) => h.text).includes('42'), true, 'edit, then run from PRGM EXEC');
// DRAW
t = new Ti84();
prog(t, 'DR', [[cmd('ClrDraw')], [cmd('Line('), ...d('0'), { t: ',' }, ...d('0'), { t: ',' }, ...d('5'), { t: ',' }, ...d('5'), { t: ')' }]]);
t.startProgram('DR');
ok(t.drawOps.length + ' ' + t.screen, '1 graph', 'Line( draws on the graph');
// Evo
t = new Ti84({ model: 'evo' });
ok(t.screen, 'evohome', 'Evo starts on icon home');
press(t, 'right enter');
ok(t.screen, 'graph', 'Evo icon opens Graph');
console.log(`${n - fails}/${n} TI-BASIC tests passed`); process.exit(fails ? 1 : 0);
