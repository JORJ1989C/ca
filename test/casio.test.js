const { CasioPro, CasioMv, CasioEos } = require('../js/engine-casio.js');
let fails = 0, n = 0;
function last(c) { const d = c.display(); return d.lines ? d.lines[3].text.trim() : (d.l2.neg ? '-' : '') + d.l2.text; }
function chk(Cls, keys, expect, note) { const c = new Cls(); for (const k of keys.split(' ').filter(Boolean)) c.press(k); n++; const g = last(c); if (g !== expect) { fails++; console.log('FAIL', note || keys, '=>', g, 'expected', expect); } return c; }
chk(CasioPro, '2 + 3 = mplus 4 = mplus rcl right right right right right right right right = =', '9', 'M+ then recall M');
chk(CasioPro, 'rcl = sq + 1 casiocalc 3 =', '10', 'CALC asks for A');
chk(CasioPro, 'xv sq − 2 casiosolve', '1.414213562', 'SOLVE for x');
chk(CasioPro, 'xv sq eqs 9 casiosolve', '3', 'SOLVE left = right');
chk(CasioMv, '1 nd 2 + 1 nd 3 =', '5/6');
chk(CasioEos, '5 mplus 5 mplus rcl right right right right right right right right = =', '10', 'M on two-line');
console.log(`${n - fails}/${n} Casio-variant tests passed`); process.exit(fails ? 1 : 0);
