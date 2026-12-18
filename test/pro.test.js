const { Pro } = require('../js/engine-pro.js');
let fails = 0, n = 0;
function chk(keys, expect, note, line = 3) {
  const c = new Pro(); for (const k of keys.split(' ').filter(Boolean)) c.press(k);
  const d = c.display(); n++; const got = d.lines[line].text.trim();
  if (got !== expect) { fails++; console.log('FAIL', note || keys, '=>', d.lines.map((l) => l.text), 'expected', JSON.stringify(expect)); }
  return c;
}
chk('2 + 3 × 4 =', '14');
chk('( 3 + 4 ii ) × ( 1 − 2 ii ) =', '11-2i', 'complex multiply');
chk('( 1 + ii ) ^ 2 =', '2i');
chk('cplx right right right right right = 3 + 4 ii ) =', '5', 'abs of complex');
chk('mode down down down right right = 1 + ii =', '1.414213562∠45', 'polar form');
chk('calc = xv sq , 3 ) =', '6', 'derivative of x² at 3');
chk('calc right = xv sq , 0 , 3 ) =', '9', 'integral of x² 0..3');
chk('calc right right = xv sq − 2 , 1 ) =', '1.414213562', 'solve x²−2=0');
chk('poly = 1 = neg 3 = 2 =', 'x1=2', 'poly roots', 0);
chk('poly = 1 = 0 = 1 =', 'x1=i', 'complex roots', 0);
chk('poly right = 1 = neg 6 = 1 1 = neg 6 =', 'x1=3', 'cubic', 0);
chk('sys = 1 = 1 = 3 = 1 = neg 1 = 1 =', 'x=2', '2×2 system', 0);
chk('matm right right right right right right right right right right right right = 2 2 1 = 2 = 3 = 4 = clear matm right right right right right right = matm = ) =', '-2', 'det [A]');
chk('matm right right right right right right right right right right right right = 2 2 1 = 2 = 3 = 4 = clear matm = inv =', '[-2 1][1.5 -0.5]', 'inverse');
chk('matm right right right right right right right right right right right right right right right = 3 1 = 0 = 0 = clear matm right right right right right right right right right right right right right right right right = 3 0 = 1 = 0 = clear matm right right right right right right right right right right = matm right right right = , matm right right right right = ) =', '[0 0 1]', 'cross product');
chk('const = × 2 =', '599584916', 'constant c');
chk('1 0 conv = =', '25.4', 'in▸cm');
chk('1 0 0 conv ' + 'right '.repeat(30) + '= =', '37.77777778', '°F▸°C');
chk('mode down down down down right = 1 5 + 1 =', '16h', 'hex');
chk('mode down down down down right = 1 2 base down = 6 =', '2h'.length ? '2h' : '', 'hex and');
chk('mode down down down down right right = 1 0 1 + 1 =', '110b', 'binary');
console.log(`${n - fails}/${n} TI-36X Pro-class tests passed`);
process.exit(fails ? 1 : 0);
