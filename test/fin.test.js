const { FinCalc, Fin12 } = require('../js/engine-fin.js');
let fails = 0, n = 0;
const ok = (c, got, exp, note) => { n++; if (got !== exp) { fails++; console.log('FAIL', note, '=>', got, 'expected', exp); } };
function ba(keys, style = 'ba') { const c = new FinCalc(style); for (const k of keys.split(' ').filter(Boolean)) c.press(k); return c; }
let c = ba('3 6 0 N 6 IY 1 0 0 0 0 0 PV 0 FV cpt PMT');
ok(c, c.display().lines[0], 'PMT*     -599.55', 'BA mortgage payment');
c = ba('2 + 3 * 4 =');
ok(c, c.display().lines[0].trim(), '20.00', 'chain math');
c = ba('3 6 0 N 6 IY 1 0 0 0 0 0 PV 0 FV cpt PMT ws:amort 1 enter down 1 2 enter down');
ok(c, c.display().lines[0], 'BAL=   98,772.00', 'amortization balance after 12');
c = ba('ws:cf 7 0 0 0 neg enter down 3 0 0 0 enter down down 5 0 0 0 enter down 4 enter down 4 0 0 0 enter ws:npv 2 0 enter down cpt');
ok(c, c.display().lines[0], 'NPV*    7,625.99', 'NPV');
c = ba('ws:cf 7 0 0 0 neg enter down 3 0 0 0 enter down down 5 0 0 0 enter down 4 enter down 4 0 0 0 enter ws:irr cpt');
ok(c, c.display().lines[0], 'IRR*       55.63', 'IRR');
c = ba('ws:date 6 . 0 1 0 3 enter down 1 0 . 2 4 0 3 enter down cpt');
ok(c, c.display().lines[0], 'DBD*      145.00', 'days between dates');
c = ba('ws:depr down 3 1 . 5 enter down 3 . 5 enter down down 1 0 0 0 0 0 0 enter down 0 enter down 1 enter down');
ok(c, c.display().lines[0], 'DEP=   25,132.28', 'SL depreciation');
c = ba('ws:profit 1 0 0 enter down 1 2 5 enter down cpt');
ok(c, c.display().lines[0], 'MAR*       20.00', 'profit margin');
c = ba('ws:iconv 1 2 enter down down 1 2 enter up cpt');
ok(c, c.display().lines[0], 'EFF*       12.68', 'nominal to effective');
c = ba('ws:brk 1 0 0 0 enter down 5 enter down 1 0 enter down 0 enter down cpt');
ok(c, c.display().lines[0], 'Q*        200.00', 'breakeven quantity');
// HP 10bII+ style: typed number stores, otherwise computes
c = ba('3 6 0 N 6 IY 1 0 0 0 0 0 PV 0 FV PMT', 'hp');
ok(c, c.display().lines[0], 'PMT*     -599.55', 'hp-style compute');
// menu style
c = ba('soft0 soft0 3 6 0 soft0 6 soft1 1 0 0 0 0 0 soft2 0 soft4 soft3', 'menu');
ok(c, c.display().lines[0].replace(/\s+/g, ' '), 'PMT= -599.55', '17bII+ menu TVM');
// HP 12C
function h(keys) { const c = new Fin12(); for (const k of keys.split(' ').filter(Boolean)) c.press(k); return c; }
c = h('3 6 0 n . 5 i 1 0 0 0 0 0 PV 0 FV PMT');
ok(c, c.display().text, '599.55', '12C payment magnitude');
ok(c, c.display().neg, true, '12C payment sign');
c = h('7 0 0 0 chs cf0 3 0 0 0 cfj 5 0 0 0 cfj 4 nj 4 0 0 0 cfj 2 0 i npv');
ok(c, c.display().text, '7,625.99'.replace(',', '') , '12C NPV');
c = h('2 0 enter 5 0 pctt');
ok(c, c.display().text, '250.00', '%T');
// regression: clearing must not wipe the TVM registers (the AOS t register shared a name with them)
c = new FinCalc('ba'); c.press('5'); c.press('FV'); c.clearAll(); c.press('3'); c.press('N');
ok(c, String(c.tv.N), '3', 'TVM still works after clear'); ok(c, String(c.tv.FV), '5', 'TVM values kept after clear');
c = new FinCalc('ba'); c.press('2'); c.press('xy'); c.press('7'); c.press('FV'); ok(c, String(c.tv.FV), '7', 'x↔y does not touch TVM');
// regression: %T with a zero base shows Error 5 on the display instead of throwing
c = h('0 enter 5 pctt'); ok(c, c.err, 'Error 5', '12C %T of zero shows Error 5');
console.log(`${n - fails}/${n} financial tests passed`); process.exit(fails ? 1 : 0);
