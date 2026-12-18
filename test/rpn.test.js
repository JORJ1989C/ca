const { Rpn } = require('../js/engine-rpn.js');
let fails = 0, n = 0;
function chk(keys, expect, model = '15c', note) {
  const c = new Rpn(model); for (const k of keys.split(' ').filter(Boolean)) c.press(k);
  const d = c.display(); n++;
  const got = (d.neg ? '-' : '') + d.text + (d.exp !== null && d.exp !== undefined && d.exp !== '' ? ' E' + d.exp : '');
  if (got !== expect) { fails++; console.log('FAIL', note || keys, '=>', JSON.stringify(got), 'expected', expect, c.s); }
  return c;
}
chk('2 enter 3 add', '5.0000');
chk('3 enter 4 mul 5 add', '17.0000');
chk('5 enter 3 enter 2 mul add', '11.0000', '15c', 'stack');
chk('2 enter enter mul mul', '8.0000', '15c', 'enter duplicates');
chk('9 sqrt', '3.0000');
chk('3 0 sin', '0.5000');
chk('2 enter 1 0 pow', '1024.0000');
chk('fix 2 1 enter 3 div', '0.33');
chk('sci 3 1 2 3 4 5 enter', '1.235 E4');
chk('5 lastx', '0.0000', '15c', 'lastx after nothing = 0?');
chk('7 enter 2 sub lastx', '2.0000', '15c', 'LAST x');
chk('1 enter 2 enter 3 enter 4 rdn', '3.0000');
chk('1 enter 2 swap', '1.0000');
chk('5 sto 1 clx rcl 1', '5.0000');
chk('5 sto 1 3 stoadd 1 rcl 1', '8.0000');
chk('2 0 0 enter 1 5 pct', '30.0000');
chk('5 0 enter 7 5 dpct', '50.0000');
chk('5 fact', '120.0000');
chk('. 5 fact', '0.8862', '15c', 'gamma');
chk('1 2 chs enter', '-12.0000');
chk('1 eex 3 enter', '1000.0000');
chk('5 enter 2 comb', '10.0000');
chk('2 sigp 4 sigp 6 sigp mean', '4.0000');
chk('1 enter 2 sigp 2 enter 4 sigp 3 enter 6 sigp lr swap', '0.5000', '15c', 'slope in Y (x on y? check)');
// programming: f(x) = x² − 2, solve, integrate
const prog = 'prgm lbl A sq 2 sub rtn prgm ';
chk(prog + '1 enter 2 solve A', '1.4142');
chk(prog.replace('sq 2 sub', 'sq') + '0 enter 3 integ A', '9.0000');
chk('prgm lbl B 1 add rtn prgm 5 gsb B', '6.0000', '15c', 'subroutine');
chk('prgm lbl A 0 sto 1 lbl 1 rcl 1 1 add sto 1 5 swap xle gto 1 rcl 1 rtn prgm gsb A', '6.0000', '15c', 'loop with test');
chk('1 . 0 0 5 sto 2 prgm lbl C isg 2 gto C rcl 2 rtn prgm gsb C', '6.0050', '15c', 'ISG counter');
chk('2 enter 3 add', '5.0000', '35s');
chk('5 sto A clx rcl A', '5.0000', '35s');
console.log(`${n - fails}/${n} RPN tests passed`);
process.exit(fails ? 1 : 0);
