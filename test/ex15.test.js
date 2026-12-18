const { Ex15 } = require('../js/engine-ex15.js');
let fails = 0, n = 0;
function chk(keys, expect, setup, note, field = 'l2') {
  const c = new Ex15();
  if (setup) setup(c);
  for (const k of keys.split(' ').filter(Boolean)) c.press(k);
  const d = c.display();
  n++;
  const got = d[field];
  if (got !== expect) { fails++; console.log('FAIL', note || keys, '=> l1:', JSON.stringify(d.l1), 'l2:', JSON.stringify(d.l2), 'expected', JSON.stringify(expect), d.ann); }
  return c;
}
// arithmetic & EOS
chk('2 + 3 × 4 =', '14', null, 'order of operations');
chk('( 2 + 3 ) × 4 =', '20');
chk('1 ÷ 3 =', '0.333333333');
chk('6 ÷ 3 =', '2');
chk('2 ^ 1 0 =', '1024');
chk('sqrt 1 6 ) =', '4');
chk('sqrt 2 ) =', '1.414213562');
chk('neg 2 + 5 =', '3');
chk('2 pi =', '6.283185307', null, 'implied multiplication with π');
chk('2 5 % × 8 0 =', '20');
chk('5 ÷ 0 =', '÷0 Error');
chk('2 + =', 'Syn Error');
chk('2 + = clear', '', null, 'clear restores entry');
chk('1 0 ^ 1 0 0 . 5 =', 'Overflow');
chk('1 2 3 4 5 6 7 8 9 × 1 0 0 0 0 =', '1.234568E12', null, 'sci notation');
// fractions
chk('1 n 2 d + 1 n 4 d =', '3/4');
chk('2 d 3 n =', '1u1/2', null, 'denominator first');
chk('1 n 6 d + 1 n 3 d =', '3/6', null, 'unsimplified (manual simp)');
chk('1 n 6 d + 1 n 3 d = simp =', '1/2', null, 'Simp smallest factor');
chk('4 unit 1 2 n 1 8 d = simp =', '4u6/9', null, 'manual example step 1');
chk('4 unit 1 2 n 1 8 d = simp = simp =', '4u2/3', null, 'manual example step 2');
chk('4 unit 1 2 n 1 8 d = simp = fac', 'Fac=2');
chk('4 unit 1 2 n 1 8 d = simp = fac fac', '4u6/9', null, 'Fac twice restores');
chk('6 n 1 2 d = simp 3 =', '2/4');
chk('6 n 1 2 d = simp 5 =', 'Arith Error', null, 'not a common factor');
chk('7 n 4 d =', '1u3/4');
chk('7 n 4 d = abc', '7/4');
chk('1 unit 1 n 2 d × 2 =', '3');
chk('3 n 4 d = fd', '0.75');
chk('3 n 4 d = fd fd', '3/4');
chk('0 . 2 5 = fd', '25/100');
chk('3 n 4 d = topct', '75%');
chk('1 n 2 0 0 1 d =', '0.00049975', null, 'denominator over 1000 → decimal');
chk('6 ÷ 4 =', '1u2/4', (c) => { c.div = 'frac'; }, 'division as fraction');
chk('1 n 6 d + 1 n 3 d =', '1/2', (c) => { c.simp = 'auto'; }, 'auto simp');
chk('fmode down right = 1 n 6 d + 1 n 3 d =', '1/2', null, 'fraction menu sets auto');
chk('mode right = 6 ÷ 4 =', '1u2/4', null, 'mode menu division n/d');
// int division
chk('1 7 int 5 =', '3r2');
chk('1 7 int 5 = + 1 =', '4', null, 'later calculations use quotient');
chk('neg 7 int 2 =', 'Arith Error');
// rounding
chk('round p001 1 ÷ 3 =', '0.33');
chk('round p001 2 =', '2.00', null, 'pads zeros');
chk('round p10 1 2 3 4 =', '1230');
chk('round p001 round . 1 ÷ 4 =', '0.25', null, 'remove fix');
// memory
chk('2 + 3 = sto = clear 1 0 + mrc =', '15', null, 'store and recall');
{ const c = chk('5 sto = mrc mrc', '5'); n++; if (c.mem !== null) { fails++; console.log('FAIL mrc twice clears'); } }
// Op
chk('op1 + 3 op1 5 op1', '8', null, 'Op1 define and apply');
chk('op1 + 3 op1 5 op1 op1 op1', '14', null, 'Op1 repeat');
chk('op1 + 3 op1 5 op1 op1 op1', '3', null, 'counter', 'counter');
chk('op2 × 2 op2 3 op2', '6');
chk('op1 + 3 op1 5 op1', '5 Op1', (c) => { c.opShow = false; }, 'hidden Op', 'l1');
chk('op1 3 op1', 'Op Error', null, 'Op needs operator');
chk('op1 + 3 op1 mode down down = mode op1', 'Op1', null, 'cleared Op1 starts definition again', 'l1');
// history
chk('2 + 3 = up =', '5', null, 'history recall');
// place value
chk('3 4 5 6 place 5', 'Tens');
chk('3 4 5 4 place 4 4', 'Hundreds', null, 'repeat digit moves left');
chk('3 4 5 6 place p100', '4 Hundreds', null, '-1- mode');
chk('3 4 5 6 place p100', '34', (c) => { c.pvMode = '11-'; }, '11- mode counts');
chk('1 2 . 3 4 place p001', '4', null, '-1- hundredths');
// problem solving manual
const man = (keys) => 'ps mode right = ' + keys;
chk(man('3 + 4 = 7 ='), 'Yes');
chk(man('3 + 4 = 8 ='), 'No');
chk(man('8 ineq 5 ='), 'No');
chk(man('8 ineq ineq 5 ='), 'Yes', null, 'ineq twice is >');
chk(man('ps + ps = 5 ='), '6 Solutions');
chk(man('ps × ps = 2 4 ='), '8 Solutions');
chk(man('9 ÷ ps = 2 ='), '0 Solutions');
chk(man('5 + ps = 7 = 2 ='), 'Yes');
chk(man('5 + ps = 7 = 1 ='), 'No  >1');
// problem solving auto
{ const c = new Ex15(); for (const k of ['ps', '=']) c.press(k); const p = c.ps.prob; const want = p.miss === 'op' ? p.op : String(p[p.miss]); for (const ch of want) c.press(ch); c.press('='); n++; if (c.display().l2 !== 'Yes') { fails++; console.log('FAIL auto', c.display(), p); } }
{ const c = new Ex15(); c.press('ps'); c.press('='); for (let i = 0; i < 3; i++) { for (const ch of '9999') c.press(ch); c.press('='); } n++; if (c.display().l2 !== 'No' || c.ps.fb !== 'shown') { fails++; console.log('FAIL auto 3 tries', c.display()); } }
chk('ps mode right = ps ps 5', '', null, 'ps twice exits', 'l2');
// power
chk('5 on on', '', null, 'on toggles power; entry kept', 'l2');
console.log(`${n - fails}/${n} elementary tests passed`);
process.exit(fails ? 1 : 0);
