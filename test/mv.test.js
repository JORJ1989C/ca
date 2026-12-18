const { Mv } = require('../js/engine-mv.js');
let fails = 0, n = 0;
function run(keys, setup) { const c = new Mv(); if (setup) setup(c); for (const k of keys.split(' ').filter(Boolean)) c.press(k); return c; }
function chk(keys, line, expect, note) {
  const c = run(keys); const d = c.display(); n++;
  const got = d.lines[line].text.trim();
  if (got !== expect) { fails++; console.log('FAIL', note || keys, '=>', d.lines.map((l) => l.text), 'expected line', line, JSON.stringify(expect)); }
  return c;
}
chk('2 + 3 =', 3, '5');
chk('2 + 3 =', 2, '2+3');
chk('1 nd 2 + 1 nd 3 =', 3, '5/6');
chk('3 usep 1 nd 2 × 2 =', 3, '7');
chk('7 nd 4 =', 3, '1u3/4');
chk('3 nd 4 = toggle', 3, '0.75');
chk('2 + 3 = 4 × 5 =', 1, '5', 'history kept');
chk('mathm right right = 1 2 , 1 8 ) =', 3, '36', 'lcm');
chk('mathm right right right = 1 2 , 1 8 ) =', 3, '6', 'gcd');
chk('mathm = 2 7 ) =', 3, '3', 'cube root');
chk('mathm right right right right right right right right right right right = 1 7 , 5 ) =', 3, '2', 'mod');
chk('5 = sto right = 2 rcl right = =', 3, '10', 'variable y');
chk('data 2 = 4 = 4 = 5 = 7 = clear stat = down down = down', 0, 'ẋ=4.4', '1-var mean via data editor');
chk('data 2 = 4 = 4 = 5 = 7 = clear stat = down down = down down down down down down down down', 0, 'Med=4', 'median');
chk('data 1 = 2 = 3 = right 2 = 4 = 6 = clear stat right = down down down = down down down down down down down down down down down down down', 0, 'a=2', '2-var slope');
chk('table xv sq = 0 = 1 =', 2, '1      1', 'table row');
chk('table xv sq = 0 = 1 = down down down', 3, '3      9', 'table scroll');
chk('mode down right = 1 2 3 4 5 =', 3, '1.2345E4', 'SCI mode');
console.log(`${n - fails}/${n} MultiView-class tests passed`);
process.exit(fails ? 1 : 0);
