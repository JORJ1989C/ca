// Python app tests. Needs the pyodide npm package (npm install pyodide@314.0.8); skips otherwise.
global.self = global;
global.LCD = require('../js/lcd.js').LCD || require('../js/lcd.js');
const { Ti84 } = require('../js/engine-python.js');
let loadPyodide;
try { ({ loadPyodide } = require('pyodide')); } catch (e) { console.log('pyodide not installed: Python tests skipped'); process.exit(0); }
Ti84.pyLoader = () => loadPyodide();
Ti84.pyFast = true;

let pass = 0, fail = 0;
const ok = (name, cond, extra) => { if (cond) pass++; else { fail++; console.log('FAIL', name, extra !== undefined ? JSON.stringify(extra) : ''); } };
const settle = (t) => { for (let i = 0; i < 100000 && t.tick(); i++); };
const typeIn = (t, s) => { for (const ch of s) t.press(ch === '\n' ? 'enter' : 'T:' + ch); };
function script(t, name, lines) { t.pyState().files[name] = lines; }
const text = (t) => t.py.out.join('\n');

(async () => {
  await Ti84.pyLoad();
  const t = new Ti84({ w: 320, h: 240, color: true });
  t.press('apps');
  const items = t.menus().APPS[0].items.map((i) => i.label);
  ok('APPS lists Python App', items.includes('Python App'), items);
  t.key('python'); ok('opens app', t.screen === 'py' && t.py.scr === 'files');

  // print + input (replay)
  script(t, 'T1', ['print("A", 2 + 3)', 'n = input("Name? ")', 'print("Hi,", n)', 'x = int(input("x? "))', 'print(x * 2)']);
  t.pyRunFile('T1'); settle(t);
  ok('input waits', t.py.play && t.py.play.wait === 'input');
  ok('first output', text(t).includes('A 5'), t.py.out);
  typeIn(t, 'Ada\n'); settle(t);
  ok('second prompt', t.py.play && t.py.play.wait === 'input' && text(t).includes('Hi, Ada'), t.py.out);
  typeIn(t, '21\n'); settle(t);
  ok('finished', !t.py.play && text(t).includes('42'), t.py.out);
  ok('output not duplicated by replay', text(t).split('A 5').length === 2, t.py.out);

  // shell
  t.py.scr = 'shell'; typeIn(t, '2+3\n'); settle(t);
  ok('shell eval', t.py.out.includes('5'), t.py.out.slice(-4));
  typeIn(t, 'a=4\n'); settle(t); typeIn(t, 'a*a\n'); settle(t);
  ok('shell state', t.py.out.includes('16'));
  typeIn(t, 'x\n'); settle(t);
  ok('shell sees last script globals', t.py.out.includes('21'), t.py.out.slice(-4));

  Ti84.pyFast = false; typeIn(t, '7*6\nb=1\n'); Ti84.pyFast = true;
  ok('type-ahead after Enter keeps every key', t.py.out.includes('42') && t.py.out.includes('>>> b=1'), t.py.out.slice(-4));
  // errors and imports
  script(t, 'T2', ['print(1/0)']); t.pyRunFile('T2'); settle(t);
  ok('traceback', /ZeroDivisionError/.test(text(t)) && /T2\.py", line 1/.test(text(t)), t.py.out.slice(-4));
  script(t, 'T3', ['import os']); t.pyRunFile('T3'); settle(t);
  ok('unknown module', /no module named 'os'/.test(text(t)));
  script(t, 'T4', ['for i in range(3)', '  print(i)']); t.pyRunFile('T4'); settle(t);
  ok('syntax error', /SyntaxError/.test(text(t)));

  // ti_system lists and wait_key
  t.c.L[3] = [7, 8];
  script(t, 'T5', ['from ti_system import *', 'store_list("1", [3, 1, 2])', 'print(recall_list("3"))', 'k = wait_key()', 'print("key", k)']);
  t.pyRunFile('T5'); settle(t);
  ok('recall_list', text(t).includes('[7.0, 8.0]') || text(t).includes('[7, 8]'), t.py.out.slice(-3));
  ok('wait_key waits', t.py.play && t.py.play.wait === 'key');
  t.press('enter'); settle(t);
  ok('wait_key code', text(t).includes('key 5'), t.py.out.slice(-3));
  ok('store_list → L1', JSON.stringify(t.c.L[1]) === '[3,1,2]', t.c.L[1]);

  // disp_at / disp_clr
  script(t, 'T6', ['from ti_system import *', 'disp_clr()', 'disp_at(3, "MID", "center")']);
  t.pyRunFile('T6'); settle(t);
  ok('disp_at row', t.py.out.some((l) => l.trim() === 'MID' && l.startsWith('  ')), t.py.out);

  // ti_draw pixels
  const px = (x, y) => { const g = t.py.gfx, i = ((y + t.top) * t.W + x) * 4; return [g[i], g[i + 1], g[i + 2]]; };
  script(t, 'T7', ['from ti_draw import *', 'clear()', 'set_color(0, 0, 255)', 'fill_rect(10, 10, 20, 20)', 'set_color(255, 0, 0)', 'fill_circle(100, 100, 10)', 'show_draw()']);
  t.pyRunFile('T7'); settle(t);
  ok('show_draw pauses on graphics', t.py.play && t.py.play.wait === 'show' && t.py.view === 'gfx');
  ok('fill_rect blue', px(15, 15).join() === '0,0,255', px(15, 15));
  ok('fill_circle red', px(100, 100).join() === '255,0,0', px(100, 100));
  t.press('clear'); settle(t); ok('back to shell', !t.py.play && t.py.view === 'text');

  // ti_plotlib sample and turtle sample run without errors
  for (const n of ['SINE', 'REGRESS', 'SHAPES', 'SPIRAL']) {
    t.pyRunFile(n); settle(t);
    ok(n + ' reaches its show/end pause', t.py.play && ['show', 'end'].includes(t.py.play.wait), [t.py.play && t.py.play.wait, t.py.out.slice(-3)]);
    t.press('clear'); settle(t); if (t.py.play) { t.press('clear'); settle(t); }
  }
  script(t, 'T8', ['import ti_plotlib as plt', 'print(plt.lin_reg([1, 2, 3], [2, 4, 6]))']);
  t.pyRunFile('T8'); settle(t); t.press('clear'); settle(t);
  ok('lin_reg returns slope/intercept', text(t).includes('(2.0, 0.0)'), t.py.out.slice(-3));

  // BOUNCE (escape loop) ends; CLEAR stops a running script
  t.pyRunFile('BOUNCE'); settle(t); if (t.py.play) { t.press('clear'); settle(t); }
  ok('escape() loop ends', !t.py.play);

  // editor: new file, typing, auto-indent, run
  t.py.scr = 'files'; t.press('window'); ok('editor open', t.py.scr === 'edit');
  t.py.scr = 'files'; t.press('zoom'); typeIn(t, 'ab1'); t.press('enter');
  ok('new file', t.py.scr === 'edit' && t.py.ed.name === 'AB1', t.py.ed);
  typeIn(t, 'for i in range(2):\nprint(i*10)');
  ok('auto-indent', t.py.files.AB1[1] === '  print(i*10)', t.py.files.AB1);
  t.press('trace'); settle(t);
  ok('run from editor', text(t).includes('10') && t.py.scr === 'shell', t.py.out.slice(-3));
  t.press('graph'); ok('files', t.py.scr === 'files');
  // keypad typing in # mode and alpha lock
  t.pyEdit('AB1'); t.py.ed.line = 1; t.py.ed.pos = t.py.files.AB1[1].length; t.press('enter');
  t.press('L:P'); t.press('L:R'); t.press('7'); ok('alpha one-shot lower', t.py.files.AB1[2].trim() === 'pr7', t.py.files.AB1[2]);
  t.press('window'); t.press('7'); ok('alpha lock a', t.py.files.AB1[2].trim() === 'pr7o', t.py.files.AB1[2]);

  // timeout guard
  script(t, 'T9', ['while True:', '  pass']); t.pyRunFile('T9'); settle(t);
  ok('runaway loop stopped', /ran over 5 seconds/.test(text(t)));

  // render smoke
  t.render(); ok('renders', t.fb.some((v) => v !== 255));
  console.log(`${pass}/${pass + fail} Python tests passed`);
  process.exit(fail ? 1 : 0);
})();
