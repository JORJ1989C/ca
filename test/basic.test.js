const { BasicCalc } = require('../js/engine-basic.js');
let fails = 0, n = 0;
function run(opts, keys, expect, note) {
  const c = new BasicCalc(opts);
  for (const k of keys.split(' ').filter(Boolean)) c.press(k);
  const d = c.display();
  const got = (d.neg ? '-' : '') + d.text + (d.err ? ' E' : '');
  n++;
  if (got !== expect) { fails++; console.log('FAIL', note || keys, '=>', got, 'expected', expect, d.ann); }
  return c;
}
const ti = { style: 'ti', digits: 8 }, ca = { style: 'casio', digits: 8 }, dk = { style: 'desk', digits: 12 };
run(ti, '1 2 + 3 4 =', '46');
run(ti, '2 + 3 * 4 =', '20', 'chain is immediate');
run(ti, '1 / 3 =', '0.3333333');
run(ti, '2 / 3 =', '0.6666667');
run(ti, '5 + 2 = = =', '11', 'repeat equals');
run(ti, '3 * =', '9', 'square via x=');
run(ti, '9 9 9 9 9 9 9 9 + 1 =', '1 E', 'overflow');
run(ti, '1 / 0 =', '0 E', 'div zero');
run(ti, '2 0 0 + 1 0 %', '220', 'add-on percent');
run(ti, '2 0 0 - 1 0 %', '180', 'discount percent');
run(ti, '2 0 0 * 1 0 %', '20');
run(ti, '5 0 / 2 0 0 %', '25', 'ratio percent');
run(ti, '1 6 sqrt', '4');
run(ti, '2 sqrt', '1.4142136');
run(ti, '5 neg + 3 =', '-2');
run(ti, '5 mplus 3 mplus mrc', '8', 'memory');
run(ti, '5 mplus mrc mrc 2 + mrc =', '2', 'mrc twice clears');
run(ti, '2 + 3 mplus mrc', '5', 'M+ completes calc');
run(ti, '1 2 3 onc 4 =', '4', 'onc clears entry');
run(ti, '1 2 + 3 onc 4 =', '16', 'onc during second operand');
run(ti, '0 . 1 + 0 . 2 =', '0.3');
run(ti, '1 2 3 4 5 6 7 8 9', '12345678', 'digit limit');
run(ca, '2 * * 3 = 4 =', '8', 'casio K multiply: 2×4');
run(ca, '+ + 5 = ', '5');
run(ca, '1 0 + + 3 = 7 =', '10', 'casio K add constant 3: 7+3');
run(ca, '5 + 2 = =', '7', 'casio no repeat w/o K');
run(dk, '1 0 0 mu 2 0 =', '125', 'markup');
run(dk, '1 0 0 + 2 0 0 = 5 0 * 1 = gt', '350', 'grand total');
run(dk, 'set 8 rate 1 0 0 taxp', '108', 'tax plus');
run(dk, 'set 8 rate 1 0 8 taxm', '100', 'tax minus');
run(dk, 'set 8 rate 1 0 0 taxp taxp', '8', 'tax amount');
run(dk, '8 0 cost 2 0 mar sell', '100', 'sell from cost & margin');
run(dk, '8 0 cost 1 0 0 sell mar', '20', 'margin');
run(dk, '1 2 3 4 5 6 7 8 9 0 1 2 3', '123456789012', '12 digits');
{ const c = new BasicCalc(dk); c.dec = 2; for (const k of '1 / 3 ='.split(' ')) c.press(k); const d = c.display(); n++; if (d.text !== '0.33') { fails++; console.log('FAIL fixed2', d.text); } }
{ const c = new BasicCalc(dk); c.dec = 0; c.round = 'up'; for (const k of '1 0 / 3 ='.split(' ')) c.press(k); const d = c.display(); n++; if (d.text !== '4') { fails++; console.log('FAIL round up', d.text); } }
{ const c = new BasicCalc(dk); c.dec = 'ADD2'; for (const k of '1 2 3 4 + 5 0 ='.split(' ')) c.press(k); const d = c.display(); n++; if (d.text !== '12.84') { fails++; console.log('FAIL add2', d.text); } }
console.log(`${n - fails}/${n} basic tests passed`);
process.exit(fails ? 1 : 0);
