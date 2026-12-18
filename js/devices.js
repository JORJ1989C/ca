/* Playable simulators: original designs, one per calculator class.
   key: [label, command, classes, small label above] */
(function (root) {
  const D = {};
  const n = (d) => [d, d, 'n'];
  D.b8 = {
    name: 'B-8', cls: 'School four-function, 8 digits', standsFor: 'ti-108',
    skin: 'b8', screen: 'seg', digits: 8, annList: ['M', 'E'], solar: true,
    make: () => new BasicCalc({ style: 'ti', digits: 8 }), cols: 4,
    keys: [['ON/C', 'onc', 'c'], ['MRC', 'mrc', 'm'], ['M−', 'mminus', 'm'], ['M+', 'mplus', 'm'],
      ['√', 'sqrt', 'f'], ['%', '%', 'f'], ['+/−', 'neg', 'f'], ['÷', '/', 'o'],
      n('7'), n('8'), n('9'), ['×', '*', 'o'], n('4'), n('5'), n('6'), ['−', '-', 'o'],
      n('1'), n('2'), n('3'), ['+', '+', 'o'], n('0'), ['.', '.', 'n'], ['=', '=', 'e w']],
    does: ['Chained arithmetic with immediate execution', 'Repeat “=” repeats the last operation (5 + 2 = = =)', '“×  =” squares the display', 'Percent: add-on, discount, of, ratio', 'Square root and sign change', 'Memory: M+, M−, MRC (press twice to clear)', 'ON/C clears the entry, then everything', '8-digit overflow locks with E']
  };
  D.sv8 = {
    name: 'SV-8', cls: 'Big-display four-function, 8 digits', standsFor: 'ti-1795',
    skin: 'sv8', screen: 'seg', digits: 8, annList: ['M', 'E'], solar: true, big: true,
    make: () => new BasicCalc({ style: 'ti', digits: 8 }), cols: 5,
    keys: [['MC', 'mc', 'm'], ['MR', 'mr', 'm'], ['M−', 'mminus', 'm'], ['M+', 'mplus', 'm'], ['ON/AC', 'onac', 'c'],
      ['√', 'sqrt', 'f'], ['%', '%', 'f'], ['+/−', 'neg', 'f'], ['▸', 'back', 'f'], ['CE/C', 'cec', 'c'],
      n('7'), n('8'), n('9'), ['×', '*', 'o'], ['÷', '/', 'o'],
      n('4'), n('5'), n('6'), ['−', '-', 'o'], ['+', '+', 'o'],
      n('1'), n('2'), n('3'), ['=', '=', 'e t w'], ['0', '0', 'n w'], ['.', '.', 'n']],
    does: ['Everything the B-8 does', 'Separate MC / MR memory keys', 'Backspace (▸) corrects the last digit', 'CE/C clears the entry, then everything; ON/AC clears all']
  };
  D.c8 = {
    name: 'P-8', cls: 'Pocket four-function with constants, 8 digits', standsFor: 'casio-hs8va',
    skin: 'c8', screen: 'seg', digits: 8, annList: ['M', 'E', 'K', '+', '−', '×', '÷'], solar: true,
    make: () => new BasicCalc({ style: 'casio', digits: 8 }), cols: 5, mini: [['OFF', 'off']],
    keys: [['√', 'sqrt', 'f'], ['%', '%', 'f'], ['MRC', 'mrc', 'm'], ['M−', 'mminus', 'm'], ['M+', 'mplus', 'm'],
      n('7'), n('8'), n('9'), ['÷', '/', 'o'], ['AC', 'ac', 'c'],
      n('4'), n('5'), n('6'), ['×', '*', 'o'], ['C', 'c', 'c'],
      n('1'), n('2'), n('3'), ['−', '-', 'o'], ['+', '+', 'o t'],
      n('0'), ['.', '.', 'n'], ['+/−', 'neg', 'f'], ['=', '=', 'e']],
    does: ['Constant calculation: press an operator twice (K shows)', '  × constant is the first number: 2 × × 3 = 4 = → 8', '  + − ÷ constant is the second number: 10 + + 3 = 7 = → 10', 'Percent, √, sign change', 'Memory M+, M−, MRC', 'AC clears all, C clears the entry or an error', 'OFF key; AC turns it back on']
  };
  D.d12 = {
    name: 'D-12', cls: 'Desktop business calculator, 12 digits', standsFor: 'hp-officecalc',
    skin: 'd12', screen: 'seg', digits: 12, triads: true, solar: true, desk: true,
    annList: ['M', 'E', 'GT', 'SET', 'RATE', 'TAX+', 'TAX-', 'TAX', 'COST', 'SELL', 'MAR', '%'],
    make: () => new BasicCalc({ style: 'desk', digits: 12, taxRate: 8 }), cols: 5,
    switches: [{ key: 'dec', label: 'Decimal', opts: [['F', 'F'], ['4', 4], ['3', 3], ['2', 2], ['0', 0], ['ADD₂', 'ADD2']] },
      { key: 'round', label: 'Rounding', opts: [['↑', 'up'], ['5/4', '54'], ['↓', 'cut']] }],
    keys: [['COST', 'cost', 'f'], ['SELL', 'sell', 'f'], ['MAR', 'mar', 'f'], ['TAX−', 'taxm', 'f'], ['TAX+', 'taxp', 'f'],
      ['RATE', 'rate', 'f'], ['SET', 'set', 'f'], ['GT', 'gt', 'm'], ['MU', 'mu', 'o'], ['CE', 'ce', 'c'],
      ['MC', 'mc', 'm'], ['MR', 'mr', 'm'], ['M−', 'mminus', 'm'], ['M+', 'mplus', 'm'], ['AC', 'ac', 'c'],
      ['▸', 'back', 'f'], ['+/−', 'neg', 'f'], ['√', 'sqrt', 'f'], ['%', '%', 'f'], ['÷', '/', 'o'],
      n('7'), n('8'), n('9'), ['×', '*', 'o'], ['−', '-', 'o'],
      n('4'), n('5'), n('6'), ['+', '+', 'o t3'], ['=', '=', 'e t3'],
      n('1'), n('2'), n('3'), n('0'), ['00', '00', 'n'], ['.', '.', 'n']],
    does: ['Grand total: every “=” adds to GT; GT twice clears it', 'Markup: cost MU margin% = (100 MU 20 = → 125)', 'Tax: SET, type a rate, RATE stores it (starts at 8%); TAX+ / TAX−; press again to see the tax', 'Cost / sell / margin: enter two (e.g. 80 COST, 20 MAR), press the third', 'Decimal switch F/4/3/2/0 and ADD₂ (adding-machine cents)', 'Rounding switch: up, 5/4, down', '00 key, backspace, 12-digit display with thousands marks']
  };
  D.ex15 = {
    name: 'EX-2', cls: 'Elementary two-line explorer', standsFor: 'ti-15',
    skin: 'ex15', screen: 'dots', cols: 5, lines: 2, chars: 11, solar: true,
    annList: ['?', 'ƒ', 'Fix', 'STO', 'M', 'Op1', 'Op2', 'Auto', 'n/d', 'N/D', 'Int÷', 'Simp', 'MODE', 'FRAC'],
    make: () => new Ex15(),
    strip: [['1000.', 'p1000'], ['100.', 'p100'], ['10.', 'p10'], ['1.', 'p1'], ['0.1', 'p01'], ['0.01', 'p001'], ['0.001', 'p0001']],
    keys: [['ON', 'on', 'c'], ['MODE', 'mode', 'f'], ['FRAC', 'fmode', 'f'], ['?', 'ps', 'f'], ['CLEAR', 'clear', 'c'],
      ['Op1', 'op1', 'm'], ['◄', 'left', 'a'], ['▲', 'up', 'a'], ['►', 'right', 'a'], ['Op2', 'op2', 'm'],
      ['Simp', 'simp', 'f'], ['Fac', 'fac', 'f'], ['▼', 'down', 'a'], ['F↔D', 'fd', 'f'], ['U n/d↔n/d', 'abc', 'f sm'],
      ['Unit', 'unit', 'f'], ['n', 'n', 'f'], ['d', 'd', 'f'], ['Int÷', 'int', 'o'], ['DEL', 'back', 'f'],
      ['Level', 'level', 'f sm'], ['< >', 'ineq', 'f'], ['Place', 'place', 'f sm'], ['Round', 'round', 'f sm'], ['→%', 'topct', 'f'],
      ['(', '(', 'f'], [')', ')', 'f'], ['√(', 'sqrt', 'f'], ['STO', 'sto', 'm'], ['MR/MC', 'mrc', 'm sm'],
      n('7'), n('8'), n('9'), ['π', 'pi', 'f'], ['÷', '÷', 'o'],
      n('4'), n('5'), n('6'), ['%', '%', 'f'], ['×', '×', 'o'],
      n('1'), n('2'), n('3'), ['^', '^', 'f'], ['−', '−', 'o'],
      n('0'), ['.', '.', 'n'], ['(−)', 'neg', 'f'], ['=', '=', 'e'], ['+', '+', 'o']],
    does: ['Type the whole problem on line 1 (11 characters, scrolls); = gives the answer on line 2, in order of operations, with implied multiplication (2π)',
      'Fractions: 3 n 4 d → 3/4 (or 4 d 3 n); mixed numbers with Unit: 1 Unit 3 n 4 d → 1u3/4',
      'Simp = divides by the smallest common factor, Simp 3 = by 3; Fac shows the factor (press again to go back); N/D means it can still simplify',
      'FRAC menu: mixed (U n/d) or improper (n/d), manual or automatic simplifying; denominators over 1000 turn into decimals',
      'MODE menu: division as decimal or fraction, show or hide stored Ops, clear Op1/Op2, place-value mode, reset',
      'F↔D, U n/d↔n/d and →% convert the answer',
      'Int÷: 17 Int÷ 5 = → 3r2; the next calculation uses 3',
      'Round + a place key fixes decimals (pads zeros) or rounds to 10s/100s/1000s; Round . removes it',
      'Place: shows the place of a digit (press the digit again to move left) or, with a place key, the digit there (-1-) or how many of that place (11-)',
      'STO = stores the answer; MR/MC recalls it, twice clears it',
      'Op1/Op2: press Op1, type +3, press Op1; then 5 Op1 → 8, Op1 → 11, with a counter',
      '? Auto: missing-number drills (+ − × ÷, press Int÷ for find-the-operator), Level 1–3, 3 tries with a > or < hint, scoreboard every 5 problems; MODE inside ? picks Auto/Man, type and level',
      '? Man: type your own problem with ? for unknowns (? ? exits): 5+?=7 then answer it, ?×?=24 → 8 Solutions (▼ lists them), < > checks inequalities',
      '▲ ▼ recall earlier entries; ON turns it off and on; errors: Syn, ÷0, Arith, Op, Overflow, Underflow; CLEAR goes back']
  };
  /* key: [label, cmd, classes, 2nd label, 2nd cmd] */
  D.s30xa = {
    name: 'S-1', cls: 'One-line scientific, AOS entry', standsFor: 'ti-30xa',
    skin: 's30xa', screen: 'seg', digits: 10, expField: true, solar: false, shift: true,
    annList: ['2nd', 'HYP', 'DEG', 'RAD', 'GRAD', 'FIX', 'SCI', 'ENG', 'M', 'K', 'STAT', '( )'],
    make: () => new Aos(), cols: 5,
    keys: [['2nd', '2nd', 's2'], ['HYP', 'hyp', 'f'], ['SIN', 'sin', 'f', 'SIN⁻¹', 'asin'], ['COS', 'cos', 'f', 'COS⁻¹', 'acos'], ['TAN', 'tan', 'f', 'TAN⁻¹', 'atan'],
      ['DRG', 'drg', 'f', 'DRG▸', 'drgc'], ['LOG', 'log', 'f', '10ˣ', 'tenx'], ['LN', 'ln', 'f', 'eˣ', 'ex'], ['yˣ', 'pow', 'f', 'x√y', 'root'], ['1/x', 'inv', 'f', 'x!', 'fact'],
      ['π', 'pi', 'f', 'K', 'k'], ['x²', 'sq', 'f', '√x', 'sqrt'], ['(', '(', 'f', 'nPr', 'npr'], [')', ')', 'f', 'nCr', 'ncr'], ['÷', '/', 'o', 'FIX', 'fix'],
      ['EE', 'ee', 'f', 'FLO', 'flo'], ['7', '7', 'n', 'SCI', 'sci'], ['8', '8', 'n', 'ENG', 'eng'], ['9', '9', 'n', 'DMS▸DD', 'dd'], ['×', '*', 'o', 'DD▸DMS', 'dms'],
      ['STO', 'sto', 'm', 'CSR', 'csr'], ['4', '4', 'n', 'x̄', 'mean'], ['5', '5', 'n', 'Sx', 'Sx'], ['6', '6', 'n', 'σx', 'sx'], ['−', '-', 'o', 'R▸P', 'r2p'],
      ['RCL', 'rcl', 'm', 'FRQ', 'frq'], ['1', '1', 'n', 'n', 'n'], ['2', '2', 'n', 'Σx', 'sumx'], ['3', '3', 'n', 'Σx²', 'sumx2'], ['+', '+', 'o', 'P▸R', 'p2r'],
      ['SUM', 'sum', 'm', 'EXC', 'exc'], ['0', '0', 'n'], ['.', '.', 'n', '%', 'pct'], ['+/−', 'neg', 'n', 'F↔D', 'fd'], ['=', '=', 'e'],
      ['x↔y', 'xy', 'f'], ['a b/c', 'abc', 'f', 'd/c', 'dc'], ['Σ+', 'sigp', 'f', 'Σ−', 'sigm'], ['ON/C', 'onc', 'c'], ['OFF', 'off', 'c']],
    does: ['AOS entry: functions act at once on the display (30 SIN → 0.5); operators wait by priority: yˣ x√y, then nPr nCr, then × ÷, then + −; 15 levels of ( )',
      '10-digit mantissa with 2-digit exponent; EE for exponents; FIX 0–9, SCI, ENG, FLO',
      'DEG / RAD / GRAD (DRG), DRG▸ converts the display to the next unit; HYP for sinh, cosh, tanh and inverses',
      'LOG, 10ˣ, LN, eˣ, x², √x, 1/x, x!, yˣ, x√y, nPr, nCr, π, %',
      'Fractions: 1 a b/c 2 a b/c 3 → 1⌟2⌟3, exact +−×÷, d/c improper, F↔D (decimals back to fractions under 1000)',
      'DD▸DMS / DMS▸DD (D.MMSS form); polar ↔ rectangular with x↔y (r x↔y θ P▸R → x, x↔y → y)',
      'Memories 1–3: STO n, RCL n, SUM n, EXC n; constant K (× 3 K, then 4 = → 12)',
      'One-variable statistics: Σ+ / Σ−, frequencies (x FRQ f Σ+), x̄, Sx, σx, n, Σx, Σx², CSR clears',
      'Keyboard: digits, + − * /, Enter =, Esc ON/C, ( ), ^ for yˣ, s/c/t for sin/cos/tan, l for log, Shift-2 for 2nd']
  };
  D.s30x2 = {
    name: 'S-2', cls: 'Two-line scientific, EOS entry', standsFor: 'ti-30x-iis',
    skin: 's30x2', screen: 'mixed', digits: 10, chars: 11, expField: true, solar: true, shift: true,
    annList: ['2nd', 'HYP', 'DEG', 'RAD', 'GRAD', 'FIX', 'SCI', 'ENG', 'K', 'STAT', 'M'],
    make: () => new Eos(), cols: 5,
    keys: [['2nd', '2nd', 's2'], ['MODE', 'mode', 'f'], ['DEL', 'del', 'f', 'INS', 'ins'], ['▲', 'up', 'a'], ['CLEAR', 'clear', 'c'],
      ['HYP', 'hyp', 'f'], ['◄', 'left', 'a'], ['▼', 'down', 'a'], ['►', 'right', 'a'], ['π', 'pi', 'f'],
      ['SIN', 'sin', 'f', 'SIN⁻¹', 'asin'], ['COS', 'cos', 'f', 'COS⁻¹', 'acos'], ['TAN', 'tan', 'f', 'TAN⁻¹', 'atan'], ['LOG', 'log', 'f', '10ˣ', 'tenx'], ['LN', 'ln', 'f', 'eˣ', 'ex'],
      ['PRB', 'prb', 'f'], ['DRG', 'drgm', 'f', 'R↔P', 'rpm'], ['a b/c', 'abc', 'f', 'd/e', 'de'], ['F↔D', 'fd', 'f'], ['x⁻¹', 'inv', 'f', 'FIX', 'fixm'],
      ['x²', 'sq', 'f', '√', 'sqrt'], ['^', '^', 'f', 'x√', 'xrt'], ['(', '(', 'f', '%', 'pct'], [')', ')', 'f', ',', ','], ['÷', '÷', 'o', 'K', 'k'],
      ['DATA', 'data', 'm', 'STATVAR', 'statvar'], ['7', '7', 'n'], ['8', '8', 'n'], ['9', '9', 'n'], ['×', '×', 'o', 'STAT', 'stat'],
      ['STO▸', 'sto', 'm', 'RCL', 'rcl'], ['4', '4', 'n'], ['5', '5', 'n'], ['6', '6', 'n'], ['−', '−', 'o', 'CLRVAR', 'clrvar'],
      ['EE', 'ee', 'f', 'RESET', 'reset'], ['1', '1', 'n'], ['2', '2', 'n'], ['3', '3', 'n'], ['+', '+', 'o'],
      ['ON', 'on', 'c', 'OFF', 'off'], ['0', '0', 'n'], ['.', '.', 'n'], ['(−)', 'neg', 'n', 'ANS', 'ans'], ['=', '=', 'e']],
    does: ['EOS entry: type the whole expression on line 1 (sin(30), 2sin(30), 3x√27); the answer appears on line 2 with a 2-digit exponent',
      'Order of operations, implied multiplication, (−) negation, Ans, 10-entry history with ▲ ▼; ◄ ► to move, DEL, INS',
      'MODE: DEG/RAD/GRAD and FLO/SCI/ENG; FIX 0–9',
      'sin cos tan and inverses, HYP, LOG, 10ˣ, LN, eˣ, x², √, x⁻¹, ^, x√, %, π',
      'PRB menu: nPr, nCr, !, RAND, RANDI(a,b)',
      'DRG menu: ° \' " r g entry marks and ▸DMS output; R↔P menu: R▸Pr(x,y), R▸Pθ, P▸Rx(r,θ), P▸Ry',
      'Fractions with a b/c (exact), d/e improper, F↔D',
      'STO▸ to A–E (line 2 previews each), RCL, CLRVAR; constant K (×3 K, then 4 = → 12)',
      'STAT: 1-VAR or 2-VAR, DATA editor with FRQ (X1=, Y1=, FRQ1=…), STATVAR: n x̄ Sx σx Σx Σx² ȳ Sy σy Σy Σy² Σxy a b r, x\'( ) and y\'( ) predictions',
      'Error messages on line 1: SYNTAX, DOMAIN, DIVIDE BY 0, OVERFLOW, STAT; CLEAR or ◄ ► returns to the entry']
  };
  const MVTOP = [['2nd', '2nd', 's2'], ['MODE', 'mode', 'f'], ['DEL', 'del', 'f', 'INS', 'ins'], ['▲', 'up', 'a'], ['CLEAR', 'clear', 'c'],
    ['LOG', 'log', 'f', '10ˣ', 'tenx'], ['PRB', 'prb', 'f'], ['◄', 'left', 'a'], ['▼', 'down', 'a'], ['►', 'right', 'a'],
    ['LN', 'ln', 'f', 'eˣ', 'ex'], ['DATA', 'data', 'm', 'STAT', 'stat'], ['n/d', 'nd', 'f', 'Un/d', 'usep'], ['◄►', 'toggle', 'f', 'F↔D', 'fd'], ['TABLE', 'table', 'm'],
    ['π', 'pi', 'f', 'HYP', 'hyp'], ['SIN', 'sin', 'f', 'SIN⁻¹', 'asin'], ['COS', 'cos', 'f', 'COS⁻¹', 'acos'], ['TAN', 'tan', 'f', 'TAN⁻¹', 'atan'], ['÷', '÷', 'o', 'K', 'k'],
    ['x⁻¹', 'inv', 'f', 'MATH', 'mathm'], ['x²', 'sq', 'f', '√', 'sqrt'], ['^', '^', 'f', 'x√', 'xrt'], ['(', '(', 'f', '%', 'pct'], ['×', '×', 'o', 'ANGLE', 'drgm']];
  const MVDOES = ['Four lines of 16 characters: earlier entries and answers stay on screen (▲ to scroll back, = to reuse)',
    'n/d and Un/d fractions with exact results; ◄► toggles fraction ↔ decimal',
    'MODE: DEG/RAD, NORM/SCI/ENG, FLOAT or FIX 0–9',
    'MATH menu: ³√, x√, lcm, gcd, abs, round, iPart, fPart, int, min, max, mod; PRB: nPr nCr ! RAND RANDI; ANGLE: ° \' " r g ▸DMS; R↔P',
    'Variables x y z t a b c d with STO▸ and RCL; the x key types x for tables',
    'DATA: lists L1–L3 in an editor; STAT: 1-Var (n, x̄, Sx, σx, Σx, Σx², min, Q1, median, Q3, max) and 2-Var (r, a, b) with FRQ list',
    'TABLE: enter f(x), Start and Step, then scroll x and f(x)'];
  D.mv4 = {
    name: 'M-4', cls: 'Four-line MultiView scientific', standsFor: 'ti-30xs',
    skin: 'mv4', screen: 'dots4', chars: 16, solar: true, shift: true,
    annList: ['2nd', 'HYP', 'DEG', 'RAD', 'FIX', 'SCI', 'ENG', 'K'],
    make: () => new Mv(), cols: 5,
    keys: MVTOP.concat([['EE', 'ee', 'f', 'R↔P', 'rpm'], ['7', '7', 'n'], ['8', '8', 'n'], ['9', '9', 'n'], ['−', '−', 'o', 'CLRVAR', 'clrvar'],
      ['STO▸', 'sto', 'm', 'RCL', 'rcl'], ['4', '4', 'n'], ['5', '5', 'n'], ['6', '6', 'n'], ['+', '+', 'o', 'RESET', 'reset'],
      ['x', 'xv', 'm', ',', ','], ['1', '1', 'n'], ['2', '2', 'n'], ['3', '3', 'n'], [')', ')', 'f'],
      ['ON', 'on', 'c', 'OFF', 'off'], ['0', '0', 'n'], ['.', '.', 'n'], ['(−)', 'neg', 'n', 'ANS', 'ans'], ['=', '=', 'e']]),
    does: MVDOES
  };
  D.pro36 = {
    name: 'P-36', cls: 'Advanced four-line scientific', standsFor: 'ti-36x-pro',
    skin: 'pro36', screen: 'dots4', chars: 16, solar: true, shift: true,
    annList: ['2nd', 'HYP', 'DEG', 'RAD', 'GRAD', 'FIX', 'SCI', 'ENG', 'K', 'i', '∠', 'HEX', 'BIN', 'OCT'],
    make: () => new Pro(), cols: 5,
    keys: MVTOP.concat([['i', 'ii', 'f', 'CPLX', 'cplx'], ['CALC', 'calc', 'm'], ['POLY', 'poly', 'm', 'SYS', 'sys'], ['MATRIX', 'matm', 'm sm', 'BASE', 'base'], ['−', '−', 'o', 'CLRVAR', 'clrvar'],
      ['EE', 'ee', 'f', 'R↔P', 'rpm'], ['7', '7', 'n', 'CONST', 'const'], ['8', '8', 'n', 'CONV', 'conv'], ['9', '9', 'n'], ['+', '+', 'o', 'RESET', 'reset'],
      ['STO▸', 'sto', 'm', 'RCL', 'rcl'], ['4', '4', 'n', 'D', 'D'], ['5', '5', 'n', 'E', 'E'], ['6', '6', 'n', 'F', 'F'], [')', ')', 'f'],
      ['x', 'xv', 'm'], ['1', '1', 'n', 'A', 'A'], ['2', '2', 'n', 'B', 'B'], ['3', '3', 'n', 'C', 'C'], [',', ',', 'f'],
      ['ON', 'on', 'c', 'OFF', 'off'], ['0', '0', 'n'], ['.', '.', 'n'], ['(−)', 'neg', 'n', 'ANS', 'ans'], ['=', '=', 'e']]),
    does: MVDOES.concat(['Complex numbers with i: a+bi or r∠θ (MODE), conj, real, imag, angle, abs',
      'CALC: d/dx(f(x), a), ∫(f(x), a, b), solve(f(x), guess)',
      'POLY: ax²+bx+c and ax³+bx²+cx+d with real and complex roots; SYS: 2×2 and 3×3 linear systems',
      'MATRIX: edit [A] [B] [C] up to 3×3 and vectors u v w; +, −, ×, ^, ⁻¹, det, T, identity, dot, cross, norm',
      'BASE: DEC/HEX/BIN/OCT (2nd 1–6 for A–F), and, or, xor, xnor, not, neg',
      'CONST: 18 physical constants; CONV: 34 unit conversions'])
  };
  /* ---------- Casio-style layout (also HP 300s+ / 10s+) ---------- */
  function casioKeys(o) {
    const A = (adv, cmd2, lab2) => (o.adv ? [lab2, cmd2] : o.mid && adv === 'mid' ? [lab2, cmd2] : []);
    const two = (label, cmd, cls, alt) => [label, cmd, cls].concat(alt || []);
    const fr = o.eos ? ['a b/c', 'abc', 'f', 'd/c', 'de'] : ['■/□', 'nd', 'f', '□■/□', 'usep'];
    return [
      two('SHIFT', '2nd', 's2'), two('MODE', 'mode', 'f', ['SETUP', o.eos ? 'fixm' : 'mode']), two('◄', 'left', 'a'), two('▲', 'up', 'a'), two('►', 'right', 'a'),
      two('CALC', 'casiocalc', 'm', A(1, 'casiosolve', 'SOLVE')), two(o.adv ? '∫ d/dx' : 'MATH', o.adv ? 'calc' : 'mathm', 'f sm'), two('OPTN', o.adv ? 'cplx' : 'mathm', 'f sm'), two('▼', 'down', 'a'), two('x⁻¹', 'inv', 'f', ['x!', 'fact']),
      fr, two('√', 'sqrt', 'f', ['³√', 'cbrt']), two('x²', 'sq', 'f', ['x√', 'xrt']), two('^', '^', 'f', ['π', 'pi']), two('log', 'log', 'f', ['10ˣ', 'tenx']),
      two('(−)', 'neg', 'f', ['Ans', 'ans']), two('°\'"', 'drgm', 'f', ['R↔P', 'rpm']), two('hyp', 'hyp', 'f'), two('ln', 'ln', 'f', ['eˣ', 'ex']), two('S⇔D', o.eos ? 'fd' : 'toggle', 'f', o.eos ? [] : ['a b/c↔', 'de']),
      two('sin', 'sin', 'f', ['sin⁻¹', 'asin']), two('cos', 'cos', 'f', ['cos⁻¹', 'acos']), two('tan', 'tan', 'f', ['tan⁻¹', 'atan']), two('(', '(', 'f', ['%', 'pct']), two(')', ')', 'f', [',', ',']),
      two('RCL', 'rcl', 'm', ['STO', 'sto']), two('x', o.eos ? 'sto' : 'xv', 'm', ['CLRVAR', 'clrvar']), two('M+', 'mplus', 'm', ['M−', 'mminus']), two('DEL', 'del', 'f', ['INS', 'ins']), two('AC', 'clear', 'c', ['OFF', 'off']),
      two('7', '7', 'n', A(1, 'const', 'CONST')), two('8', '8', 'n', A(1, 'conv', 'CONV')), two('9', '9', 'n', A(1, 'matm', 'MATRIX')), two('×', '×', 'o', ['PRB', 'prb']), two('÷', '÷', 'o', o.eos ? [] : ['MATH', 'mathm']),
      two('4', '4', 'n', A(1, 'poly', 'POLY')), two('5', '5', 'n', A(1, 'sys', 'SYS')), two('6', '6', 'n', A(1, 'base', 'BASE')), two('+', '+', 'o', ['STAT', 'stat']), two('−', '−', 'o', ['DATA', 'data']),
      two('1', '1', 'n', A('mid', 'table', 'TABLE')), two('2', '2', 'n', A(1, 'ii', 'i')), two('3', '3', 'n', o.eos ? ['STATVAR', 'statvar'] : A(1, 'eqs', '=')), two('×10ˣ', 'ee', 'f'), two('Ans', 'ans', 'f'),
      two('0', '0', 'n', ['RESET', 'reset']), two('.', '.', 'n'), ['=', '=', 'e w3']];
  }
  const casioDoes = (o) => ['Natural-style entry: type the whole calculation, the answer appears below' + (o.eos ? ' on a 7-segment line with exponent' : ', with earlier lines kept on the 4-line screen'),
    'SHIFT for the functions printed above each key; MODE/SETUP for angle unit, notation and decimals',
    'Fractions ' + (o.eos ? 'with a b/c and d/c' : 'with ■/□ and mixed □■/□') + '; S⇔D swaps fraction and decimal answers',
    'Variables A–F, x, y and M: STO / RCL, M+ and M− add answers into M',
    'CALC asks for the value of every variable in your expression, then evaluates it',
    'sin cos tan with inverses and hyp, log 10ˣ ln eˣ √ ³√ x² x√ ^ x⁻¹ x! π %, °′″ and R↔P, PRB (nPr nCr RAND RANDI)',
    'STAT with a DATA editor and frequencies' + (o.eos ? '' : '; TABLE of f(x)')].concat(o.adv ? ['SOLVE finds x for an equation (use SHIFT 3 for =)', '∫ d/dx menu: derivative, integral, solve', 'OPTN: complex numbers; POLY and SYS equation solvers; MATRIX and vectors; BASE-N; 18 constants; 34 conversions'] : []);
  const mk = (name, cls, stands, skin, Eng, o, extra = {}) => Object.assign({
    name, cls, standsFor: stands, skin, screen: o.eos ? 'mixed' : 'dots4', chars: o.eos ? 11 : 16, digits: 10, expField: true, solar: true, shift: true,
    annList: ['2nd', 'HYP', 'DEG', 'RAD', 'GRAD', 'FIX', 'SCI', 'ENG', 'M', 'STAT'].concat(o.adv ? ['i', '∠', 'HEX', 'BIN', 'OCT'] : []),
    make: () => new Eng(), cols: 5, keys: casioKeys(o), does: casioDoes(o)
  }, extra);
  D.c991 = mk('C-991', 'Advanced natural-display scientific', 'casio-991cw', 'c991', CasioPro, { adv: true });
  D.c991ex = mk('C-991X', 'Advanced natural-display scientific', 'casio-991ex', 'c991ex', CasioPro, { adv: true });
  D.c115 = mk('C-115', 'Advanced natural-display scientific', 'casio-115es', 'c115', CasioPro, { adv: true });
  D.c82 = mk('C-82', 'Entry natural-display scientific', 'casio-82cw', 'c82', CasioMv, { mid: true });
  D.c82ms = mk('C-82M', 'Two-line scientific', 'casio-82ms', 'c82ms', CasioEos, { eos: true });
  D.c5800 = mk('C-5800', 'Programmable scientific (calculations)', 'casio-5800p', 'c5800', CasioPro, { adv: true });
  D.h300 = mk('H-300', 'Natural-display scientific', 'hp-300s', 'h300', CasioPro, { adv: true });
  D.h10 = mk('H-10', 'Two-line scientific', 'hp-10s', 'h10', CasioEos, { eos: true });
  D.c260 = {
    name: 'C-260', cls: 'One-line solar scientific', standsFor: 'casio-260', skin: 'c260', screen: 'seg', digits: 10, expField: true, solar: true, shift: true,
    annList: ['2nd', 'HYP', 'DEG', 'RAD', 'GRAD', 'FIX', 'SCI', 'M', 'STAT', '( )'], make: () => new Aos(), cols: 5,
    keys: [['SHIFT', '2nd', 's2'], ['DRG', 'drg', 'f', 'DRG▸', 'drgc'], ['x⁻¹', 'inv', 'f', 'x!', 'fact'], ['nCr', 'ncr', 'f', 'nPr', 'npr'], ['AC', 'onc', 'c', 'OFF', 'off'],
      ['hyp', 'hyp', 'f'], ['sin', 'sin', 'f', 'sin⁻¹', 'asin'], ['cos', 'cos', 'f', 'cos⁻¹', 'acos'], ['tan', 'tan', 'f', 'tan⁻¹', 'atan'], ['a b/c', 'abc', 'f', 'd/c', 'dc'],
      ['log', 'log', 'f', '10ˣ', 'tenx'], ['ln', 'ln', 'f', 'eˣ', 'ex'], ['x²', 'sq', 'f', '√', 'sqrt'], ['xʸ', 'pow', 'f', 'x^1/y', 'root'], ['°′″', 'dd', 'f', '◄°′″', 'dms'],
      ['(', '(', 'f'], [')', ')', 'f'], ['Min', 'min', 'm', '→r θ', 'r2p'], ['MR', 'mr', 'm', 'x↔y', 'xy'], ['M+', 'mplus', 'm', 'M−', 'mminus'],
      ['7', '7', 'n'], ['8', '8', 'n'], ['9', '9', 'n', 'Sx', 'Sx'], ['C', 'ce', 'c', 'n', 'n'], ['÷', '/', 'o'],
      ['4', '4', 'n'], ['5', '5', 'n'], ['6', '6', 'n'], ['×', '*', 'o'], ['−', '-', 'o', 'CSR', 'csr'],
      ['1', '1', 'n', 'FIX', 'fix'], ['2', '2', 'n', 'SCI', 'sci'], ['3', '3', 'n', 'NORM', 'flo'], ['+', '+', 'o', '→x,y', 'p2r'], ['DT', 'sigp', 'm', 'Σ−', 'sigm'],
      ['0', '0', 'n', 'x̄', 'mean'], ['.', '.', 'n', 'σn', 'sx'], ['EXP', 'ee', 'f', 'π', 'pi'], ['+/−', 'neg', 'f', '%', 'pct'], ['=', '=', 'e']],
    does: ['Immediate-execution algebraic entry with priorities and parentheses, 10 digits + exponent', 'Min / MR / M+ / M− independent memory; DT adds statistics data (x̄, σn, Sx, n)', 'Fractions with a b/c and d/c, degrees-minutes-seconds, polar ↔ rectangular, DRG conversion', 'FIX, SCI, NORM display; hyp functions, nCr, nPr, x!, xʸ, x^1/y']
  };
  /* ---------- HP RPN: key = [label, cmd, cls, f-label, f-cmd, g-label, g-cmd] ---------- */
  D.h15c = {
    name: 'R-15', cls: 'RPN programmable scientific', standsFor: 'hp-15c', skin: 'h15c', screen: 'seg', digits: 10, expField: true, solar: false, shift: 'fg', rpn: true,
    annList: ['f', 'g', 'RAD', 'GRAD', 'PRGM', 'Σ', 'STO', 'RCL', 'LBL', 'GTO', 'GSB'], make: () => new Rpn('15c'), cols: 10,
    keys: [['√x', 'sqrt', 'f', 'A', 'A', 'x²', 'sq'], ['eˣ', 'ex', 'f', 'B', 'B', 'LN', 'ln'], ['10ˣ', 'tenx', 'f', 'C', 'C', 'LOG', 'log'], ['yˣ', 'pow', 'f', 'D', 'D', '%', 'pct'], ['1/x', 'inv', 'f', 'E', 'E', 'Δ%', 'dpct'],
      ['CHS', 'chs', 'f', 'x√y', 'xroot', 'ABS', 'abs'], ['7', '7', 'n', 'FIX', 'fix', 'DEG', 'deg'], ['8', '8', 'n', 'SCI', 'sci', 'RAD', 'rad'], ['9', '9', 'n', 'ENG', 'eng', 'GRD', 'grd'], ['÷', 'div', 'o', 'SOLVE', 'solve', 'x≤y', 'xle'],
      ['SST', 'sst', 'f', 'LBL', 'lbl', 'BST', 'bst'], ['GTO', 'gto', 'f', 'HYP', 'hyp', 'HYP⁻¹', 'ahyp'], ['SIN', 'sin', 'f', 'x↔', 'xchg', 'SIN⁻¹', 'asin'], ['COS', 'cos', 'f', '(i)', 'indirect', 'COS⁻¹', 'acos'], ['TAN', 'tan', 'f', 'I', 'ireg', 'TAN⁻¹', 'atan'],
      ['EEX', 'eex', 'f', 'RAN#', 'ran', 'π', 'pi'], ['4', '4', 'n', 'x>y', 'xgt', 'SF', 'sf'], ['5', '5', 'n', 'DSE', 'dse', 'CF', 'cf'], ['6', '6', 'n', 'ISG', 'isg', 'F?', 'fq'], ['×', 'mul', 'o', '∫xy', 'integ', 'x=0', 'xeq0'],
      ['R/S', 'rs', 'f', 'PSE', 'pse', 'P/R', 'prgm'], ['GSB', 'gsb', 'f', 'CLΣ', 'clsig', 'RTN', 'rtn'], ['R↓', 'rdn', 'f', 'CLPRGM', 'clprgm', 'R↑', 'rup'], ['x↔y', 'swap', 'f', 'CLREG', 'clreg', 'RND', 'rnd'], ['←', 'back', 'f', 'x≠0', 'xne0', 'CLx', 'clx'],
      ['ENTER', 'enter', 'f t', 'Py,x', 'perm', 'LSTx', 'lastx'], ['1', '1', 'n', '→R', 'torect', '→P', 'topol'], ['2', '2', 'n', '→H.MS', 'tohms', '→H', 'toh'], ['3', '3', 'n', '→RAD', 'torad', '→DEG', 'todeg'], ['−', 'sub', 'o', 'x=y', 'xeq', 'x≠y', 'xne'],
      ['ON', 'on', 'c'], ['f', 'f', 'sf'], ['g', 'g', 'sg'], ['STO', 'sto', 'm', 'FRAC', 'fp', 'INT', 'ip'], ['RCL', 'rcl', 'm', 'x<0', 'xlt0', 'x>0', 'xgt0'],
      ['0', '0', 'n', 'x!', 'fact', 'x̄', 'mean'], ['.', '.', 'n', 'ŷ,r', 'yhat', 's', 'sdev'], ['Σ+', 'sigp', 'f', 'L.R.', 'lr', 'Σ−', 'sigm'], ['+', 'add', 'o', 'Cy,x', 'comb', 'x<y', 'xlt']],
    does: ['RPN: type a number, ENTER, type the next, then the operation (2 ENTER 3 + → 5); four-level stack X Y Z T, R↓ R↑ x↔y, LSTx, CLx', 'f (gold, above) and g (blue, below) shift keys',
      'FIX / SCI / ENG n digits; DEG / RAD / GRD; HYP and HYP⁻¹', 'Registers 0–9 and .0–.9, the index I and (i): STO, RCL, STO+ − × ÷, RCL+ − × ÷, x↔',
      'Statistics: Σ+ (y ENTER x Σ+), x̄, s, L.R. (intercept, slope), ŷ,r', 'Programming: g P/R, then key the program; LBL A–E or 0–9, GTO, GSB, RTN, R/S, PSE, 12 tests (x≤y, x=0, …), ISG/DSE loops, flags SF/CF/F?; f A–E runs a label; SST/BST step; ← deletes a line',
      'SOLVE and ∫xy on a labelled program: guesses (or limits) in Y and X, then f SOLVE A', 'Not included yet: complex stack and matrices']
  };
  const L35 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('').map((c) => [c, c]);
  D.h35s = {
    name: 'R-35', cls: 'RPN programmable scientific, two lines', standsFor: 'hp-35s', skin: 'h35s', screen: 'dots2', chars: 14, solar: false, shift: 'fg', rpn: true,
    annList: ['f', 'g', 'RAD', 'GRAD', 'PRGM', 'Σ', 'STO', 'RCL', 'LBL', 'GTO', 'GSB'], make: () => new Rpn('35s'), cols: 6, strip: L35, stripCols: 13,
    keys: [['f', 'f', 'sf'], ['g', 'g', 'sg'], ['▲', 'bst', 'a'], ['▼', 'sst', 'a'], ['PRGM', 'prgm', 'm', 'CLPRGM', 'clprgm'], ['ON', 'on', 'c'],
      ['XEQ', 'gsb', 'm', 'LBL', 'lbl', 'RTN', 'rtn'], ['GTO', 'gto', 'm', '.TOP', 'gtotop'], ['STO', 'sto', 'm', 'x↔', 'xchg', 'RCL', 'rcl'], ['R↓', 'rdn', 'f', 'R↑', 'rup'], ['x↔y', 'swap', 'f', 'LSTx', 'lastx'], ['←', 'back', 'f', 'CLx', 'clx'],
      ['√x', 'sqrt', 'f', 'x²', 'sq'], ['yˣ', 'pow', 'f', 'x√y', 'xroot'], ['1/x', 'inv', 'f', 'x!', 'fact'], ['%', 'pct', 'f', 'Δ%', 'dpct'], ['LOG', 'log', 'f', '10ˣ', 'tenx'], ['LN', 'ln', 'f', 'eˣ', 'ex'],
      ['SIN', 'sin', 'f', 'SIN⁻¹', 'asin'], ['COS', 'cos', 'f', 'COS⁻¹', 'acos'], ['TAN', 'tan', 'f', 'TAN⁻¹', 'atan'], ['HYP', 'hyp', 'f'], ['π', 'pi', 'f', 'RAN#', 'ran'], ['DEG', 'deg', 'f', 'RAD', 'rad', 'GRD', 'grd'],
      ['ENTER', 'enter', 'f w'], ['+/−', 'chs', 'f', 'ABS', 'abs'], ['E', 'eex', 'f'], ['FIX', 'fix', 'f', 'SCI', 'sci', 'ENG', 'eng'], ['R/S', 'rs', 'f', 'PSE', 'pse'],
      ['7', '7', 'n', 'x≤y?', 'xle', 'x>y?', 'xgt'], ['8', '8', 'n', 'x=y?', 'xeq', 'x≠y?', 'xne'], ['9', '9', 'n', 'x<y?', 'xlt', 'x≥y?', 'xge'], ['÷', 'div', 'o', 'x=0?', 'xeq0', 'x≠0?', 'xne0'], ['ISG', 'isg', 'f', 'DSE', 'dse'], ['SOLVE', 'solve', 'm', '∫', 'integ'],
      ['4', '4', 'n', 'x<0?', 'xlt0', 'x>0?', 'xgt0'], ['5', '5', 'n', 'SF', 'sf', 'CF', 'cf'], ['6', '6', 'n', 'FS?', 'fq'], ['×', 'mul', 'o', 'Cn,r', 'comb', 'Pn,r', 'perm'], ['Σ+', 'sigp', 'f', 'Σ−', 'sigm'], ['x̄', 'mean', 'f', 's', 'sdev'],
      ['1', '1', 'n', '→P', 'topol', '→R', 'torect'], ['2', '2', 'n', '→HMS', 'tohms', '→H', 'toh'], ['3', '3', 'n', '→RAD', 'torad', '→DEG', 'todeg'], ['−', 'sub', 'o'], ['L.R.', 'lr', 'f', 'ŷ,r', 'yhat'], ['CLΣ', 'clsig', 'f', 'CLVARS', 'clreg'],
      ['0', '0', 'n', 'FP', 'fp', 'IP', 'ip'], ['.', '.', 'n', 'RND', 'rnd'], ['+', 'add', 'o'], ['I', 'ireg', 'f', '(I)', 'indirect']],
    does: ['RPN with a two-line display: Y on top, X below; ENTER, R↓ R↑, x↔y, LSTx', 'Registers A–Z (letter keys below the keyboard) plus I and (I); STO/RCL with + − × ÷ after the prefix',
      'Programming with labels A–Z: f LBL A, …, RTN; XEQ runs it; GTO, ISG/DSE, 12 tests, flags, R/S, PSE; ▲ ▼ step through lines, ← deletes', 'SOLVE and ∫ on a labelled program (guesses or limits in Y and X)',
      'Statistics Σ+ Σ−, x̄, s, L.R., ŷ,r; FIX/SCI/ENG; DEG/RAD/GRD', 'Not included yet: algebraic mode, equation list, complex numbers, vectors, base-n']
  };
  /* ---------- financial ---------- */
  D.ba2 = {
    name: 'F-2', cls: 'Financial calculator with worksheets', standsFor: 'ti-ba2', skin: 'ba2', screen: 'dotsN', rows: 1, chars: 16, solar: false, shift: true,
    annList: ['2nd', 'CPT', 'ENTER', 'SET', 'BGN', 'RAD'], make: () => new FinCalc('ba', { pro: true }), cols: 5,
    keys: [['CPT', 'cpt', 'm', 'QUIT', 'quit'], ['ENTER', 'enter', 'm', 'SET', 'set'], ['↑', 'up', 'a', 'DEL', 'del'], ['↓', 'down', 'a', 'INS', 'ins'], ['ON/OFF', 'onoff', 'c'],
      ['2ND', '2nd', 's2'], ['CF', 'ws:cf', 'f'], ['NPV', 'ws:npv', 'f'], ['IRR', 'ws:irr', 'f'], ['→', 'back', 'f'],
      ['N', 'N', 'm', 'xP/Y', 'xpy'], ['I/Y', 'IY', 'm', 'P/Y', 'ws:py'], ['PV', 'PV', 'm', 'AMORT', 'ws:amort'], ['PMT', 'PMT', 'm', 'BGN', 'ws:bgn'], ['FV', 'FV', 'm', 'CLR TVM', 'clrtvm'],
      ['%', 'pct', 'f', 'x!', 'fact'], ['√x', 'sqrt', 'f', 'x²', 'sq'], ['1/x', 'inv', 'f', 'eˣ', 'ex'], ['LN', 'ln', 'f', 'nCr', 'ncr'], ['÷', '/', 'o', 'nPr', 'npr'],
      ['(', '(', 'f', 'SIN', 'sin'], [')', ')', 'f', 'COS', 'cos'], ['yˣ', 'pow', 'f', 'x√y', 'root'], ['HYP', 'hyp', 'f', 'TAN', 'tan'], ['×', '*', 'o'],
      ['STO', 'sto', 'f'], ['7', '7', 'n', 'DATA', 'ws:data'], ['8', '8', 'n', 'STAT', 'ws:stat'], ['9', '9', 'n', 'BOND', 'ws:bond'], ['−', '-', 'o'],
      ['RCL', 'rcl', 'f'], ['4', '4', 'n', 'DEPR', 'ws:depr'], ['5', '5', 'n', 'Δ%', 'ws:dpct'], ['6', '6', 'n', 'BRKEVN', 'ws:brk'], ['+', '+', 'o'],
      ['CE/C', 'onc', 'c', 'CLR WORK', 'clrwork'], ['1', '1', 'n', 'DATE', 'ws:date'], ['2', '2', 'n', 'ICONV', 'ws:iconv'], ['3', '3', 'n', 'PROFIT', 'ws:profit'], ['=', '=', 'e t'],
      ['0', '0', 'n w', 'MEM', 'ws:memws'], ['.', '.', 'n', 'FORMAT', 'ws:format'], ['+/−', 'neg', 'n', 'RESET', 'reset']],
    does: ['TVM: type a value and press N, I/Y, PV, PMT or FV to store it; CPT then a key computes it (30-year $100,000 at 6%: 360 N, 6 I/Y, 100000 PV, 0 FV, CPT PMT → −599.55)', 'Worksheets (↑ ↓ to move, ENTER stores, CPT computes, 2nd SET toggles, 2nd QUIT leaves): P/Y and C/Y, BGN/END, AMORT, CF with frequencies, NPV / NFV / PB / DPB, IRR and MOD (MIRR)',
      'BOND (price, yield, accrued interest, duration; ACT or 30/360, 1 or 2 coupons a year), DEPR (SL, SYD, DB, DBX with partial first year), DATE (days between, date ± days, day of week)', 'Δ%, ICONV (nominal ↔ effective), PROFIT (cost, selling price, margin, markup), BRKEVN, DATA + STAT (LIN, LN, EXP, PWR, 1-V; x̄ Sx σx a b r, X\' Y\')',
      'Chain math by default (FORMAT switches to AOS), memories 0–9 with STO / RCL, FORMAT for decimals (9 = floating), angle and date style', 'Covers the Professional model\'s extras too (NFV, PB, DPB, MOD, MU, DUR)']
  };
  D.h10b = {
    name: 'F-10', cls: 'Algebraic business calculator', standsFor: 'hp-10bii', skin: 'h10b', screen: 'dotsN', rows: 1, chars: 16, solar: false, shift: true,
    annList: ['2nd', 'CPT', 'ENTER', 'SET', 'BGN', 'RAD'], make: () => new FinCalc('hp'), cols: 5,
    keys: [['N', 'N', 'm', '×P/YR', 'xpy'], ['I/YR', 'IY', 'm', 'NOM/EFF', 'ws:iconv'], ['PV', 'PV', 'm', 'P/YR', 'ws:py'], ['PMT', 'PMT', 'm', 'BEG/END', 'bgnTog'], ['FV', 'FV', 'm', 'AMORT', 'ws:amort'],
      ['CFj', 'ws:cf', 'f'], ['NPV', 'ws:npv', 'f'], ['IRR/YR', 'ws:irr', 'f sm'], ['MU', 'ws:profit', 'f', 'BOND', 'ws:bond'], ['←', 'back', 'f'],
      ['DEPR', 'ws:depr', 'f'], ['Δ%', 'ws:dpct', 'f'], ['Σ+', 'ws:data', 'f', 'STAT', 'ws:stat'], ['DATE', 'ws:date', 'f', 'BRKEV', 'ws:brk'], ['RCL', 'rcl', 'f', 'STO', 'sto'],
      ['▲', 'up', 'a'], ['▼', 'down', 'a'], ['INPUT', 'enter', 'm', 'SET', 'set'], ['CALC', 'cpt', 'm'], ['÷', '/', 'o'],
      ['yˣ', 'pow', 'f', '√x', 'sqrt'], ['7', '7', 'n'], ['8', '8', 'n'], ['9', '9', 'n'], ['×', '*', 'o'],
      ['1/x', 'inv', 'f', 'x²', 'sq'], ['4', '4', 'n'], ['5', '5', 'n'], ['6', '6', 'n'], ['−', '-', 'o'],
      ['+/−', 'neg', 'f', 'eˣ', 'ex'], ['1', '1', 'n', 'LN', 'ln'], ['2', '2', 'n', 'n!', 'fact'], ['3', '3', 'n', '%', 'pct'], ['+', '+', 'o'],
      ['shift', '2nd', 's2'], ['0', '0', 'n'], ['.', '.', 'n', 'DISP', 'ws:format'], ['C', 'cquit', 'c', 'OFF', 'onoff'], ['=', '=', 'e']],
    does: ['TVM keys store a number you just typed; pressed again without typing, they compute (360 N, 6 I/YR, 100000 PV, 0 FV, PMT → −599.55)', 'BEG/END, P/YR, ×P/YR, NOM/EFF conversion, AMORT', 'Cash flows CFj with counts, NPV, IRR/YR; MU (margin and markup), BOND, DEPR, Δ%, DATE, BRKEV',
      'Statistics with Σ+ and STAT (LIN, LN, EXP, PWR regressions, estimates); worksheet screens move with ▲ ▼, INPUT stores, CALC computes, C leaves', 'Algebraic chain arithmetic, powers, roots, logs, n!, memories 0–9']
  };
  D.h17b = {
    name: 'F-17', cls: 'Menu-driven business calculator', standsFor: 'hp-17bii', skin: 'h17b', screen: 'dotsN', rows: 2, chars: 22, solar: false, shift: true, softRow: true,
    annList: ['2nd', 'BGN', 'RAD'], make: () => new FinCalc('menu', { width: 22 }), cols: 6,
    keys: [['▭', 'soft0', 'soft'], ['▭', 'soft1', 'soft'], ['▭', 'soft2', 'soft'], ['▭', 'soft3', 'soft'], ['▭', 'soft4', 'soft'], ['▭', 'soft5', 'soft'],
      ['INPUT', 'enter', 'm'], ['(', '(', 'f'], [')', ')', 'f'], ['+/−', 'neg', 'f'], ['←', 'back', 'f'], ['EXIT', 'exit', 'm', 'MAIN', 'main'],
      ['RCL', 'rcl', 'f', 'STO', 'sto'], ['7', '7', 'n'], ['8', '8', 'n'], ['9', '9', 'n'], ['÷', '/', 'o'], ['√x', 'sqrt', 'f', 'x²', 'sq'],
      ['yˣ', 'pow', 'f', 'x√y', 'root'], ['4', '4', 'n'], ['5', '5', 'n'], ['6', '6', 'n'], ['×', '*', 'o'], ['1/x', 'inv', 'f', 'n!', 'fact'],
      ['LN', 'ln', 'f', 'eˣ', 'ex'], ['1', '1', 'n'], ['2', '2', 'n'], ['3', '3', 'n'], ['−', '-', 'o'], ['%', 'pct', 'f', 'DSP', 'ws:format'],
      ['shift', '2nd', 's2'], ['0', '0', 'n'], ['.', '.', 'n'], ['=', '=', 'e'], ['+', '+', 'o'], ['ON/C', 'onc', 'c', 'OFF', 'onoff']],
    does: ['Six soft keys under the display follow the menu tree: FIN (TVM, ICNV, CFLO, BOND, DEPRC), BUS (%CHG, %TOTL, MU%C, MU%P, BRKEV), SUM, TIME, CALC (NPV, NFV, IRR%), MEM',
      'In a menu, type a number and press a variable\'s soft key to store it; press the soft key without typing to compute it', 'TVM OTHER toggles BEGIN/END; MORE pages through longer menus; EXIT goes up one level, shift MAIN goes to the top',
      'SUM: INPUT adds items, then n, x̄, s and regression results', 'Not included yet: the equation SOLVE menu and alphabetic entry']
  };
  D.fc200 = {
    name: 'F-200', cls: 'Financial calculator with modes', standsFor: 'casio-fc200v', skin: 'fc200', screen: 'dotsN', rows: 4, chars: 16, solar: true, shift: true,
    annList: ['2nd', 'SET', 'ENTER', 'BGN', 'RAD'], make: () => new FinCalc('list'), cols: 6,
    keys: [['SHIFT', '2nd', 's2'], ['ESC', 'quit', 'f'], ['▲', 'up', 'a'], ['▼', 'down', 'a'], ['SOLVE', 'cpt', 'm', 'SET', 'set'], ['ON/AC', 'cquit', 'c', 'OFF', 'onoff'],
      ['SMPL', 'ws:smpl', 'm'], ['CMPD', 'ws:tvm', 'm'], ['CASH', 'ws:cf', 'm', 'NPV/IRR', 'ws:npv'], ['AMRT', 'ws:amort', 'm'], ['CNVR', 'ws:iconv', 'm'], ['COST', 'ws:profit', 'm'],
      ['DAYS', 'ws:date', 'm'], ['DEPR', 'ws:depr', 'm'], ['BOND', 'ws:bond', 'm'], ['BEVN', 'ws:brk', 'm'], ['STAT', 'ws:data', 'm', 'REG', 'ws:stat'], ['SETUP', 'ws:format', 'm'],
      ['x²', 'sq', 'f', '√', 'sqrt'], ['^', 'pow', 'f', 'x√', 'root'], ['(', '(', 'f'], [')', ')', 'f'], ['%', 'pct', 'f', 'Δ%', 'ws:dpct'], ['DEL', 'back', 'f'],
      ['7', '7', 'n'], ['8', '8', 'n'], ['9', '9', 'n'], ['÷', '/', 'o'], ['×', '*', 'o'], ['C', 'onc', 'c'],
      ['4', '4', 'n'], ['5', '5', 'n'], ['6', '6', 'n'], ['−', '-', 'o'], ['+', '+', 'o'], ['EXE', 'enter', 'e t3'],
      ['1', '1', 'n'], ['2', '2', 'n'], ['3', '3', 'n'], ['(−)', 'neg', 'f'], ['=', '=', 'e'],
      ['0', '0', 'n w'], ['.', '.', 'n'], ['RCL', 'rcl', 'f', 'STO', 'sto'], ['ln', 'ln', 'f', 'eˣ', 'ex']],
    does: ['Mode keys open a list of that mode\'s values on the 4-line screen: SMPL (simple interest), CMPD (compound / TVM), CASH (cash flows, then NPV, IRR, PBP, NFV), AMRT, CNVR, COST, DAYS, DEPR, BOND, BEVN, STAT',
      '▲ ▼ pick a line, type a number and EXE stores it, SOLVE computes the highlighted line, SHIFT SET changes settings such as BGN/END', 'Normal arithmetic with parentheses and memories 0–9 outside the modes']
  };
  D.h12c = {
    name: 'R-12', cls: 'RPN financial calculator', standsFor: 'hp-12c', skin: 'h12c', screen: 'seg', digits: 10, expField: true, solar: false, shift: 'fg', rpn: true,
    annList: ['f', 'g', 'BEGIN', 'D.MY', 'PRGM', 'Σ'], make: () => new Fin12(), cols: 10,
    keys: [['n', 'n', 'm', 'AMORT', 'amort', '12×', 'x12'], ['i', 'i', 'm', 'INT', 'int', '12÷', 'd12'], ['PV', 'PV', 'm', 'NPV', 'npv', 'CFo', 'cf0'], ['PMT', 'PMT', 'm', 'RND', 'rnd', 'CFj', 'cfj'], ['FV', 'FV', 'm', 'IRR', 'irr', 'Nj', 'nj'],
      ['CHS', 'chs', 'f', '', '', 'DATE', 'date'], ['7', '7', 'n', '', 'fix:7', 'BEG', 'beg'], ['8', '8', 'n', '', 'fix:8', 'END', 'end'], ['9', '9', 'n', '', 'fix:9', '', ''], ['÷', 'div', 'o'],
      ['yˣ', 'pow', 'f', 'PRICE', 'price', '√x', 'sqrt'], ['1/x', 'inv', 'f', 'YTM', 'ytm', 'eˣ', 'ex'], ['%T', 'pctt', 'f', 'SL', 'sl', 'LN', 'ln'], ['Δ%', 'dpct', 'f', 'SOYD', 'soyd', 'FRAC', 'fp'], ['%', 'pct', 'f', 'DB', 'db', 'INTG', 'ip'],
      ['EEX', 'eex', 'f', '', '', 'ΔDYS', 'ddys'], ['4', '4', 'n', '', 'fix:4', 'D.MY', 'dmy'], ['5', '5', 'n', '', 'fix:5', 'M.DY', 'mdy'], ['6', '6', 'n', '', 'fix:6', 'x̄w', 'xw'], ['×', 'mul', 'o', '', '', 'x²', 'sq'],
      ['R/S', 'rs', 'f', 'P/R', 'prgm', 'PSE', 'pse'], ['SST', 'sst', 'f', 'Σ', 'clsig', 'BST', 'bst'], ['R↓', 'rdn', 'f', 'PRGM', 'clprgm', 'GTO', 'gto'], ['x↔y', 'swap', 'f', 'FIN', 'clfin', 'x≤y', 'xle'], ['CLx', 'clx', 'f', 'REG', 'clreg', 'x=0', 'xeq0'],
      ['ENTER', 'enter', 'f t', '', '', 'LSTx', 'lastx'], ['1', '1', 'n', '', 'fix:1', 'x̂,r', 'xhat'], ['2', '2', 'n', '', 'fix:2', 'ŷ,r', 'yhat'], ['3', '3', 'n', '', 'fix:3', 'n!', 'fact'], ['−', 'sub', 'o', '', '', '←', 'back'],
      ['ON', 'on', 'c'], ['f', 'f', 'sf'], ['g', 'g', 'sg'], ['STO', 'sto', 'm'], ['RCL', 'rcl', 'm'],
      ['0', '0', 'n', '', 'fix:0', 'x̄', 'mean'], ['.', '.', 'n', '', '', 's', 'sdev'], ['Σ+', 'sigp', 'f', '', '', 'Σ−', 'sigm'], ['+', 'add', 'o']],
    does: ['RPN with a four-level stack; f then a digit sets the number of decimals', 'n i PV PMT FV: a number you just keyed is stored; pressing the key again computes (360 n, .5 i, 100000 PV, 0 FV, PMT → −599.55); g 12× and g 12÷ convert years and annual rates',
      'g BEG / g END; f AMORT (number of payments in X → interest, principal, new PV); f INT simple interest (360- and 365-day)', 'g CFo, g CFj, g Nj, then f NPV and f IRR', 'f PRICE and f YTM for bonds (settlement ENTER maturity), f SL / SOYD / DB depreciation (year in X)',
      'g DATE (date ENTER days) and g ΔDYS (actual and 30/360), g D.MY / M.DY', '%T, Δ%, %, statistics Σ+ x̄ s ŷ,r x̂,r x̄w; programming with P/R, GTO nn, x≤y, x=0']
  };
  /* ---------- graphing: [label, cmd, cls, 2nd label, 2nd cmd, alpha label, alpha cmd] ---------- */
  const A = (c) => ['', '', c, 'L:' + c];
  const k84 = [['Y=', 'y=', 'g1', 'STAT PLOT', 'statplot'], ['WINDOW', 'window', 'g1', 'TBLSET', 'tblset'], ['ZOOM', 'zoom', 'g1', 'FORMAT', 'format'], ['TRACE', 'trace', 'g1', 'CALC', 'calc'], ['GRAPH', 'graph', 'g1', 'TABLE', 'table'],
    ['2ND', '2nd', 's2'], ['MODE', 'mode', 'f', 'QUIT', 'quit'], ['DEL', 'del', 'f', 'INS', 'ins'], ['◄', 'left', 'a'], ['►', 'right', 'a'],
    ['ALPHA', 'g', 'sg'], ['X,T,θ,n', 'xt', 'f sm'], ['STAT', 'stat', 'f', 'LIST', 'list'], ['▲', 'up', 'a'], ['▼', 'down', 'a'],
    ['MATH', 'math', 'f', 'TEST', 'test', 'A', 'L:A'], ['APPS', 'apps', 'f', 'ANGLE', 'angle', 'B', 'L:B'], ['PRGM', 'prgm', 'f', 'DRAW', 'draw', 'C', 'L:C'], ['VARS', 'vars', 'f', 'DISTR', 'distr'], ['CLEAR', 'clear', 'f'],
    ['x⁻¹', 'inv', 'f', 'MATRIX', 'matrix', 'D', 'L:D'], ['SIN', 'sin', 'f', 'SIN⁻¹', 'asin', 'E', 'L:E'], ['COS', 'cos', 'f', 'COS⁻¹', 'acos', 'F', 'L:F'], ['TAN', 'tan', 'f', 'TAN⁻¹', 'atan', 'G', 'L:G'], ['^', '^', 'f', 'π', 'pi', 'H', 'L:H'],
    ['x²', 'sq', 'f', '√', 'sqrt', 'I', 'L:I'], [',', ',', 'f', 'EE', 'ee', 'J', 'L:J'], ['(', '(', 'f', '{', '{', 'K', 'L:K'], [')', ')', 'f', '}', '}', 'L', 'L:L'], ['÷', '/', 'o', 'e', 'econst', 'M', 'L:M'],
    ['LOG', 'log', 'f', '10ˣ', 'tenx', 'N', 'L:N'], ['7', '7', 'n', 'u(n−1)', 'useq', 'O', 'L:O'], ['8', '8', 'n', '', '', 'P', 'L:P'], ['9', '9', 'n', '', '', 'Q', 'L:Q'], ['×', '*', 'o', '[', '[', 'R', 'L:R'],
    ['LN', 'ln', 'f', 'eˣ', 'ex', 'S', 'L:S'], ['4', '4', 'n', 'L4', 'L4', 'T', 'L:T'], ['5', '5', 'n', 'L5', 'L5', 'U', 'L:U'], ['6', '6', 'n', 'L6', 'L6', 'V', 'L:V'], ['−', '-', 'o', ']', ']', 'W', 'L:W'],
    ['STO→', 'sto', 'f', 'RCL', 'vars', 'X', 'L:X'], ['1', '1', 'n', 'L1', 'L1', 'Y', 'L:Y'], ['2', '2', 'n', 'L2', 'L2', 'Z', 'L:Z'], ['3', '3', 'n', 'L3', 'L3', 'θ', 'L:θ'], ['+', '+', 'o', 'MEM', 'mem', '"', 'quote'],
    ['ON', 'on', 'c', 'OFF', 'off'], ['0', '0', 'n', 'CATALOG', 'catalog', '␣', 'space'], ['.', '.', 'n', 'i', 'i', ':', 'colon'], ['(−)', 'neg', 'n', 'ANS', 'ans'], ['ENTER', 'enter', 'e', 'ENTRY', 'entry', 'SOLVE', 'solvekey']];
  void A;
  const does84 = (color) => ['Home screen: type expressions, ENTER keeps the history; Ans, 2nd ENTRY, variables A–Z and θ with STO→, lists {1,2,3} and L1–L6, complex numbers with i',
    'Y= holds Y1–Y0 (press ◄ at the start of a line to turn a function on or off); WINDOW; ZOOM: In, Out, ZDecimal, ZSquare, ZStandard, ZTrig, ZInteger, ZoomStat, ZoomFit',
    'GRAPH draws every function' + (color ? ' in its own colour on a 320×240 screen' : ' on a 96×64 screen') + '; TRACE moves along a curve (▲ ▼ switch functions); 2nd FORMAT toggles the grid',
    '2nd CALC: value, zero, minimum, maximum (left bound, right bound, guess), intersect, dy/dx, ∫f(x)dx with shading — move with ◄ ► or type an x, then ENTER',
    '2nd TBLSET and 2nd TABLE: X with two Y columns at a time (◄ ► for more)', 'STAT EDIT for L1–L6; STAT CALC: 1-Var, 2-Var, Med-Med, LinReg (ax+b and a+bx), QuadReg, CubicReg, QuartReg, LnReg, ExpReg, PwrReg; TESTS: Z-Test, T-Test, ZInterval, TInterval on L1 (μ0 from M)',
    '2nd STAT PLOT: scatter, xyLine, histogram, box plot; 2nd DISTR: normalpdf/cdf, invNorm, tpdf/tcdf, invT, χ²pdf/cdf, binompdf/cdf, poissonpdf/cdf, geometpdf/cdf',
    'MATH, NUM, CMPLX, PRB, LIST (OPS and MATH), MATRIX names and math, ANGLE, VARS, CATALOG; MODE: Normal/Sci/Eng, Float/Fix, Radian/Degree, Connected/Dot, Real/a+bi/r∠θ',
    'MODE FUNC / PAR / POL / SEQ graphing (sequences use u(n−1) from the catalog), ZBox, matrix editor and [[1,2][3,4]] entry, MATH Solver (ALPHA ENTER solves), APPS Finance: TVM Solver, tvm_ functions, npv, irr, bal, ΣPrn, ΣInt, ▸Nom, ▸Eff, dbd', 'PRGM: NEW → name with ALPHA letters, then write lines; PRGM inside the editor inserts commands (CTL: If Then Else For( While Repeat End Pause Lbl Goto IS>( DS<( Menu( Return Stop DelVar; I/O: Input Prompt Disp DispGraph DispTable Output( getKey ClrHome); EXEC runs it, ON breaks', '2nd TEST: = ≠ > ≥ < ≤ and LOGIC and or xor not(; 2nd DRAW: ClrDraw Line( Horizontal Vertical Circle( Text( DrawF Pt-On( Pt-Off(; ALPHA + types ", ALPHA . types :, ALPHA 0 a space', ...(color ? ['APPS → Python App (Evo: the Python icon): real Python 3 with TI-style ti_system, ti_plotlib, ti_draw, ce_turtl, time, math and random. Soft keys under the screen: Run, Edit, New, Shell, Manage; in the editor Fns… inserts code, [a A #] switches letter lock, Tools indents/cuts/pastes lines, MATH lists module functions. Type with your computer keyboard in the editor and shell. Eight sample scripts; scripts and TI-BASIC programs are saved in this browser. First run downloads Python (about 10 MB)'] : []), 'APPS: PlySmlt2 (polynomial roots up to degree 10 with complex roots; systems up to 10 equations × 10 unknowns with unique, none or infinite solutions and RREF; STO to L1), Conics (circle, ellipse, hyperbola, parabola in two forms each: GRAPH and SOLVE for center, vertices, foci, eccentricity, asymptotes, directrix), Inequalz (in Y= press ◄ at the start of a line, then F1–F5 for = < ≤ > ≥; shaded union or intersection, dotted strict boundaries), Transfrm (use A–D in Y1; on the graph ▲▼ picks, ◄► changes by Step, ENTER plays; APPS again for Step and play speed), CelSheet (formulas with =, ranges like sum(A1:A9), mean, median, min, max, fill down, import/export L1–L6; GRAPH opens its menu; type with your keyboard)', 'APPS → CabriJr: interactive geometry. Arrows move the cursor (hold to speed up) or click and drag on the screen; ENTER picks or grabs. F1: Undo, Animate, New, Open, Save. F2 Create: point, point on, intersection, line, segment, ray, circle, triangle, polygon. F3 Construct: perpendicular, parallel, perpendicular bisector, angle bisector, midpoint, compass, locus. F4 Transform: symmetry, reflection, translation, rotation, dilation (type the angle or factor). F5 Measure: distance and length, area, angle, slope, coordinates and equations, calculate, hide/show, labels, axes, clear. Everything stays linked: drag a point and the figure and its measurements follow'];
  D.g84ce = { name: 'G-84C', cls: 'Color graphing calculator', standsFor: 'ti-84-ce', skin: 'g84ce', screen: 'pixel', pw: 320, ph: 240, shift: true, cols: 5, make: () => new Ti84({ w: 320, h: 240, color: true }), keys: k84, does: does84(true), annList: [] };
  D.g84 = { name: 'G-84', cls: 'Monochrome graphing calculator', standsFor: 'ti-84-plus', skin: 'g84', screen: 'pixel', pw: 96, ph: 64, shift: true, cols: 5, make: () => new Ti84({ w: 96, h: 64, color: false }), keys: k84, does: does84(false), annList: [] };
  const k84evo = k84.map((k) => (k[1] === 'apps' ? ['HOME', 'home', 'f', 'ANGLE', 'angle', 'B', 'L:B'] : k));
  D.g84evo = { name: 'G-84E', cls: 'Color graphing calculator with icon home', standsFor: 'ti-84-evo', skin: 'g84evo', screen: 'pixel', pw: 320, ph: 240, shift: true, cols: 5, make: () => new Ti84({ w: 320, h: 240, color: true, model: 'evo' }), keys: k84evo, annList: [],
    does: ['Starts on an icon home screen: Calculate, Graph, Y= Editor, Table, Stats, Programs, Finance, Settings (HOME returns to it)'].concat(does84(true)) };
  /* ---------- Casio-style graphing: 30-column grid (function keys span 5, number keys span 6) ---------- */
  const fk = (l, c, sub, c2, al, c3) => [l, c, 'f fk', sub, c2, al, c3];
  const nk = (l, c, cls, sub, c2, al, c3) => [l, c, cls + ' nk', sub, c2, al, c3];
  const kCasio = [
    fk('F1', 'f1', 'TRACE', 'trace'), fk('F2', 'f2', 'ZOOM', 'zoom'), fk('F3', 'f3', 'V-WIN', 'vwin'), fk('F4', 'f4', 'SKETCH', 'sketch'), fk('F5', 'f5', 'G-SOLV', 'gsolv'), fk('F6', 'f6', 'G⇔T', 'f6'),
    ['SHIFT', '2nd', 's2 fk'], fk('OPTN', 'optn'), fk('VARS', 'vars', 'PRGM', 'prgm'), fk('MENU', 'menu', 'SET UP', 'setup'), fk('◄', 'left'), fk('►', 'right'),
    ['ALPHA', 'g', 'sg fk'], fk('x²', 'sq', '√', 'sqrt', 'r', 'L:r'), fk('^', '^', 'ˣ√', 'xrt', 'θ', 'L:θ'), fk('EXIT', 'exit', 'QUIT', 'exit'), fk('▲', 'up'), fk('▼', 'down'),
    fk('X,θ,T', 'xt', '', '', 'A', 'L:A'), fk('log', 'log', '10ˣ', 'tenx', 'B', 'L:B'), fk('ln', 'ln', 'eˣ', 'ex', 'C', 'L:C'), fk('sin', 'sin', 'sin⁻¹', 'asin', 'D', 'L:D'), fk('cos', 'cos', 'cos⁻¹', 'acos', 'E', 'L:E'), fk('tan', 'tan', 'tan⁻¹', 'atan', 'F', 'L:F'),
    fk('a b/c', 'frac', '', '', 'G', 'L:G'), fk('F↔D', 'fd', '', '', 'H', 'L:H'), fk('(', '(', '∛', 'cbrt', 'I', 'L:I'), fk(')', ')', 'x⁻¹', 'inv', 'J', 'L:J'), fk(',', ',', '', '', 'K', 'L:K'), fk('→', 'sto', '', '', 'L', 'L:L'),
    nk('7', '7', 'n', '', '', 'M', 'L:M'), nk('8', '8', 'n', '', '', 'N', 'L:N'), nk('9', '9', 'n', '', '', 'O', 'L:O'), nk('DEL', 'del', 'm', 'INS', 'del'), nk('AC/ON', 'ac', 'c', 'OFF', 'off'),
    nk('4', '4', 'n', '', '', 'P', 'L:P'), nk('5', '5', 'n', '', '', 'Q', 'L:Q'), nk('6', '6', 'n', '', '', 'R', 'L:R'), nk('×', '*', 'o', '{', '{', 'S', 'L:S'), nk('÷', '/', 'o', '}', '}', 'T', 'L:T'),
    nk('1', '1', 'n', 'List', 'list', 'U', 'L:U'), nk('2', '2', 'n', 'Mat', 'mat', 'V', 'L:V'), nk('3', '3', 'n', '', '', 'W', 'L:W'), nk('+', '+', 'o', '[', '[', 'X', 'L:X'), nk('−', '-', 'o', ']', ']', 'Y', 'L:Y'),
    nk('0', '0', 'n', 'i', 'i', 'Z', 'L:Z'), nk('.', '.', 'n', '=', 'eq', '␣', 'space'), nk('×10ˣ', 'ee', 'n', 'π', 'pi', '"', 'quote'), nk('(−)', 'neg', 'n', 'Ans', 'ans'), nk('EXE', 'exe', 'e'),
  ];
  const doesCasio = (color) => [
    'MAIN MENU of icons' + (color ? ' (color)' : '') + ': arrows + EXE, or press the icon key (1–9, X,θ,T=A, log=B…). MENU returns here; SHIFT MENU is SET UP (angle, Math/Line input)',
    'RUN-MATRIX: type a calculation, EXE. Results show as fractions in Math mode (S⇔D or F↔D switches to decimal). F1–F5 open MATH, PROB, NUM, HYP and CALC function menus; OPTN has list functions; ↑ recalls earlier entries; Ans is inserted when you start with an operator; → stores to A–Z',
    'GRAPH: Y1–Y20 (F1 SELECT, F2 DELETE, F6 DRAW). On the graph F1 TRACE, F2 ZOOM (box, in, out, auto, square, original), F3 V-WINDOW (initial, trig, standard), F5 G-SOLV (root, max, min, y-intercept, intersection, Y-CAL, X-CAL, ∫dx with shading), F6 G⇔T',
    'TABLE: the same functions; F5 SET start/end/step, F6 TABLE',
    'STATISTICS: List 1–6 editor; F2 CALC → 1-VAR, 2-VAR, REG (ax+b, quadratic, cubic, log, exp, power) with r and r²; COPY puts the fit into Y1, DRAW shows scatter plus curve; F1 GRAPH draws List1 vs List2',
    'EQUATION: F1 SIMUL (2–6 unknowns), F2 POLY (degree 2–6, complex roots), F3 SOLVER (type an equation with = from SHIFT ., set the other variables, F6 SOLVE; shows Lft and Rgt)',
    'Errors appear as Syntax / Math / Dimension ERROR boxes: press EXIT',
    'PROGRAM (Casio-BASIC): F1 EXE, F2 EDIT, F3 NEW; five sample programs. In the editor F3–F5 and ▷ open COM (If Then Else IfEnd For To Step Next While WhileEnd Do LpWhile), CTL (Prog Return Break Stop), JUMP (Lbl Goto ⇒ Isz Dsz), I/O (Locate Getkey ? ◢ ClrText), REL and GRPH (ViewWindow Plot F-Line Circle Text Cls Graph Y=); type with your keyboard (-> becomes →, => becomes ⇒); AC/ON breaks a running program',
    'RECURSION: an= or an+1= (F1 TYPE, F2 n, F3 an), F5 SET start/end/a0, F6 TABLE',
    'CONIC GRAPHS: 9 forms (parabolas, circles, ellipse, hyperbolas): set the values, F6 DRAW, F5 G-SOLV for vertex, focus, directrix, center, radius, vertices, asymptotes, eccentricity',
    'DYNA GRAPH: animates Y1 while a variable (ALPHA letter) runs from Start to End by Step; ◄► change the speed',
    'FINANCIAL: SIMPLE (SI, SFV), CMPD (solve n, I%, PV, PMT, FV), CASH (NPV, IRR, NFV from List 1), AMORT (BAL, INT, PRN, ΣINT, ΣPRN), CNVRT (EFF, APR), DAYS',
    'DISTRIBUTION: normal (P.D, C.D with DRAW, inverse), binomial, Poisson, geometric, Student-t and χ²',
    'PYTHON: the same Python app as the TI-84 exhibits plus Casio modules casioplot, turtle and matplotlib.pyplot; F1–F5 are its soft keys',
  ];
  D.cg50 = { name: 'C-G50', cls: 'Color graphing calculator', standsFor: 'casio-cg50', skin: 'cg50', screen: 'pixel', pw: 384, ph: 216, shift: true, cols: 30, make: () => new CasioG({ w: 384, h: 216, color: true, model: 'cg50' }), keys: kCasio, annList: [], does: doesCasio(true) };
  D.c9750 = { name: 'C-9750', cls: 'Monochrome graphing calculator', standsFor: 'casio-9750g3', skin: 'c9750', screen: 'pixel', pw: 128, ph: 64, shift: true, cols: 30, make: () => new CasioG({ w: 128, h: 64, color: false, model: '9750' }), keys: kCasio, annList: [], does: doesCasio(false) };
  /* ---------- HP 39gII-style ---------- */
  const kHP = [
    fk('F1', 'f1'), fk('F2', 'f2'), fk('F3', 'f3'), fk('F4', 'f4'), fk('F5', 'f5'), fk('F6', 'f6'),
    fk('APPS', 'apps'), fk('SYMB', 'symb', 'SETUP', 'setup'), fk('PLOT', 'plot', 'SETUP', 'vwin'), fk('NUM', 'num', 'SETUP', 'numset'), fk('VIEWS', 'views'), fk('HOME', 'home'),
    ['SHIFT', '2nd', 's2 fk'], ['ALPHA', 'g', 'sg fk'], fk('◄', 'left'), fk('▲', 'up'), fk('▼', 'down'), fk('►', 'right'),
    fk('MATH', 'optn'), fk('x,t,θ,n', 'xt', '', '', 'A', 'L:A'), fk('a b/c', 'frac', '', '', 'B', 'L:B'), fk('x²', 'sq', '√', 'sqrt', 'C', 'L:C'), fk('xʸ', '^', 'ˣ√', 'xrt', 'D', 'L:D'), fk('√', 'sqrt', '∛', 'cbrt', 'E', 'L:E'),
    fk('SIN', 'sin', 'ASIN', 'asin', 'F', 'L:F'), fk('COS', 'cos', 'ACOS', 'acos', 'G', 'L:G'), fk('TAN', 'tan', 'ATAN', 'atan', 'H', 'L:H'), fk('LN', 'ln', 'eˣ', 'ex', 'I', 'L:I'), fk('LOG', 'log', '10ˣ', 'tenx', 'J', 'L:J'), fk('(', '(', '{', '{', 'K', 'L:K'),
    fk(')', ')', '}', '}', 'L', 'L:L'), fk(',', ',', '=', 'eq', 'M', 'L:M'), fk('STO▸', 'sto', '', '', 'N', 'L:N'), fk('ESC', 'exit', 'CLEAR', 'ac'), fk('DEL', 'del'), fk('ON/C', 'ac', 'OFF', 'off'),
    nk('7', '7', 'n', '', '', 'O', 'L:O'), nk('8', '8', 'n', '', '', 'P', 'L:P'), nk('9', '9', 'n', '', '', 'Q', 'L:Q'), nk('÷', '/', 'o', '', '', 'R', 'L:R'), nk('EEX', 'ee', 'm', '', '', 'S', 'L:S'),
    nk('4', '4', 'n', '', '', 'T', 'L:T'), nk('5', '5', 'n', '', '', 'U', 'L:U'), nk('6', '6', 'n', '', '', 'V', 'L:V'), nk('×', '*', 'o', '', '', 'W', 'L:W'), nk('(−)', 'neg', 'm', '', '', 'X', 'L:X'),
    nk('1', '1', 'n', 'List', 'list', 'Y', 'L:Y'), nk('2', '2', 'n', '', '', 'Z', 'L:Z'), nk('3', '3', 'n', '', '', 'θ', 'L:θ'), nk('−', '-', 'o'), nk('Ans', 'ans', 'm'),
    nk('0', '0', 'n', 'i', 'i'), nk('.', '.', 'n'), nk('π', 'pi', 'm'), nk('+', '+', 'o'), nk('ENTER', 'exe', 'e'),
  ];
  D.h39 = { name: 'H-39', cls: 'Graphing calculator with apps', standsFor: 'hp-39gii', skin: 'h39', screen: 'pixel', pw: 256, ph: 128, shift: true, cols: 30, make: () => new HP39({ model: '39gii' }), keys: kHP, annList: [],
    does: ['HOME: calculations with history, Ans, STO▸ to A–Z, degrees by default (SHIFT SYMB for modes); MATH opens list functions; F1–F5 hold math, probability, numeric, hyperbolic and calculus menus',
      'APPS opens the Application Library: Function, Solve, Statistics 1Var, Statistics 2Var, Sequence, Finance, Linear Solver, Triangle Solver, Parametric, Polar and Inference. In every app SYMB, PLOT and NUM switch views; SHIFT PLOT is Plot Setup, SHIFT NUM is Numeric Setup; VIEWS lists them',
      'Function: F1(X)–F0(X) in Symbolic view; Plot with zoom, trace and FCN (root, extremum, y-intercept, intersection, Y-CAL, X-CAL, signed area); Numeric table',
      'Statistics 2Var: C1/C2 data in Numeric view, F2 STATS, SYMB picks the fit (linear, quadratic, cubic, log, exponential, power), PLOT shows the scatter and the fit. Statistics 1Var: F2 STATS for mean, quartiles and more',
      'Solve: type an equation with = (SHIFT ,), NUM sets the other variables, F6 solves. Sequence: U(n) explicit or recursive with a table. Finance: time value of money. Linear Solver: 2–6 unknowns',
      'Triangle Solver: enter any three of a, b, c, A, B, C (at least one side), F1 SOLVE draws the triangle and shows its area; ambiguous SSA cases are flagged',
      'Parametric: X1(T)/Y1(T)…X3/Y3 and Polar: R1(θ)…R4 with CHK, Plot (zoom, trace along T/θ), Numeric table and Plot Setup (T/θ range and step, window). Inference: Z/T intervals and tests for a mean, a proportion and two means (Welch), with P-values and a shaded distribution plot']
  };
  /* ---------- TI-Nspire CX II-style ---------- */
  const kNs = [
    fk('esc', 'esc'), fk('▣ pad', 'scratch'), fk('tab', 'tab'), fk('⌂ on', 'home', 'OFF', 'off'), fk('doc', 'doc'), fk('menu', 'menu'),
    ['ctrl', '2nd', 's2 fk'], ['shift', 'g', 'sg fk'], fk('◄', 'left', 'PAGE◄', 'pgprev'), fk('▲', 'up'), fk('▼', 'down'), fk('►', 'right', 'PAGE►', 'pgnext'),
    fk('var', 'var', 'sto→', 'sto'), fk('del', 'del', 'clear', 'clearall'), fk('●', 'click'), fk('=', 'eq', '≠≥>', 'gt'), fk('trig', 'sin', 'cos', 'cos', 'tan', 'tan'), fk('catalog', 'catalog'),
    fk('^', '^', 'ˣ√', 'xrt'), fk('x²', 'sq', '√', 'sqrt'), fk('eˣ', 'ex', 'ln', 'ln'), fk('10ˣ', 'tenx', 'log', 'log'), fk('(', '(', '[', '['), fk(')', ')', ']', ']'),
    nk('7', '7', 'n'), nk('8', '8', 'n'), nk('9', '9', 'n'), nk('×', '*', 'o'), nk('÷', '/', 'o'),
    nk('4', '4', 'n'), nk('5', '5', 'n'), nk('6', '6', 'n'), nk('+', '+', 'o'), nk('−', '-', 'o'),
    nk('1', '1', 'n'), nk('2', '2', 'n'), nk('3', '3', 'n'), nk('(−)', 'neg', 'm', 'ans', 'ans'), nk('enter', 'enter', 'e', '≈', 'approx'),
    nk('0', '0', 'n'), nk('.', '.', 'n'), nk('π', 'pi', 'm'), nk(',', ',', 'm', '{', '{'), nk('EE', 'ee', 'm', '}', '}'),
    ['A', 'T:a', 'f fk lt', '', '', '', 'T:A'],
    ['B', 'T:b', 'f fk lt', '', '', '', 'T:B'],
    ['C', 'T:c', 'f fk lt', '', '', '', 'T:C'],
    ['D', 'T:d', 'f fk lt', '', '', '', 'T:D'],
    ['E', 'T:e', 'f fk lt', '', '', '', 'T:E'],
    ['F', 'T:f', 'f fk lt', '', '', '', 'T:F'],
    ['G', 'T:g', 'f fk lt', 'GRAPH', 'ctrlg', '', 'T:G'],
    ['H', 'T:h', 'f fk lt', '', '', '', 'T:H'],
    ['I', 'T:i', 'f fk lt', 'INS', 'insert', '', 'T:I'],
    ['J', 'T:j', 'f fk lt', '', '', '', 'T:J'],
    ['K', 'T:k', 'f fk lt', '', '', '', 'T:K'],
    ['L', 'T:l', 'f fk lt', '', '', '', 'T:L'],
    ['M', 'T:m', 'f fk lt', 'MATH', 'mathbox', '', 'T:M'],
    ['N', 'T:n', 'f fk lt', 'NEW', 'newdoc', '', 'T:N'],
    ['O', 'T:o', 'f fk lt', '', '', '', 'T:O'],
    ['P', 'T:p', 'f fk lt', '', '', '', 'T:P'],
    ['Q', 'T:q', 'f fk lt', '', '', '', 'T:Q'],
    ['R', 'T:r', 'f fk lt', '', '', '', 'T:R'],
    ['S', 'T:s', 'f fk lt', 'SAVE', 'save', '', 'T:S'],
    ['T', 'T:t', 'f fk lt', '', '', '', 'T:T'],
    ['U', 'T:u', 'f fk lt', '', '', '', 'T:U'],
    ['V', 'T:v', 'f fk lt', '', '', '', 'T:V'],
    ['W', 'T:w', 'f fk lt', '', '', '', 'T:W'],
    ['X', 'T:x', 'f fk lt', '', '', '', 'T:X'],
    ['Y', 'T:y', 'f fk lt', '', '', '', 'T:Y'],
    ['Z', 'T:z', 'f fk lt', '', '', '', 'T:Z'],
    ['space', 'space', 'f fk lt'], ['x', 'T:x', 'f fk lt'], ['"', 'quote', 'f fk lt'], [':=', 'T::=', 'f fk lt'], ['→', 'sto', 'f fk lt'], ['?!', 'T:!', 'f fk lt'],
  ];
  D.nscx = { name: 'N-CX', cls: 'Color handheld with documents', standsFor: 'ti-nspire-cx2', skin: 'nscx', screen: 'pixel', pw: 320, ph: 240, shift: true, cols: 30, make: () => new Nspire(), keys: kNs, annList: [],
    does: ['Home: A Calculate and B Graph open the Scratchpad; 1 New document, 2 My Documents, 4 Current, 5 Settings (angle, Auto/Approximate)',
      'Documents hold pages (1.1, 1.2 …): ctrl+I inserts Calculator, Graphs, Lists & Spreadsheet, Notes or Python; ctrl+◄/► (or PageUp/PageDown) switch pages; doc for New, Open, Save, Delete page; ctrl+S saves in this browser',
      'Calculator: type expressions (keyboard works); exact fractions for rational results, ctrl+enter ≈ for decimals; multi-letter variables with := or →, Define f(x)=…, lists {1,2,3} with element-wise maths; menu (F1) holds Actions, Number (factor, gcd, lcm, mod, round…), Algebra (nSolve, polyRoots), Calculus (nDeriv, nInt, seq, sum), Probability, Statistics, Trig; var lists your variables; catalog lists every function; ↑ picks an earlier line to reuse',
      'Graphs: type f1(x)= in the entry line, enter graphs it with a label; ↑↓ pick fN to edit; menu: Window/Zoom (standard, in, out, trig, fit, square), Trace (with dy/dx), Analyze Graph (zero, minimum, maximum, intersection, integral with shading); ctrl+G hides the entry line, then arrows pan',
      'Lists & Spreadsheet: name a column in its top cell (it becomes a list variable), give it a formula in the ◆ row (=seq(n,n,1,10), =xs^2), or type values; cells can hold =a1+b2; menu: One-Variable Statistics, Linear Regression (stores f1(x)), Sort, Clear',
      'Notes: free text; [expression] math boxes show their value live; ctrl+M inserts one. Python: the same Python app with ti_draw, ti_plotlib and ti_system; menu shows its commands',
      'Data & Statistics: menu → Plot Properties picks list variables for X and Y; Plot Type: dot plot, box plot (with outliers), histogram, scatter; Analyze: linear regression line with r², mean line. In Lists & Spreadsheet, menu → Quick Graph makes one from the current columns',
      'Geometry: the Cabri-style geometry engine on its own page: menu opens the Create / Construct / Transform / Measure menus (◄► switch menus), arrows or the mouse move the cursor, enter picks or grabs; each page keeps its own figure',
      'Graphs: Window Settings lets you type XMin, XMax, YMin, YMax',
      'The CX II CAS edition (exact algebra) arrives with the CAS models in Phase 9']
  };
  D.nscas = Object.assign({}, D.nscx, { name: 'N-CX CAS', cls: 'Color CAS handheld with documents', standsFor: 'ti-nspire-cx2-cas', skin: 'nscas', make: () => new NspireCAS(),
    does: ['Everything the N-CX does, with exact symbolic algebra in Calculator pages (the CAS downloads on first use, about 0.5 MB)',
      'Algebra: solve(x^2=2,x) → x=−√(2) or x=√(2); factor, expand, zeros, cSolve and cZeros (complex roots), simplify, comDenom, taylor; equations with no algebraic solution are solved numerically',
      'Calculus: derivative(x^2·sin(x),x), integral(x^2,x) and integral(x^2,x,0,3), limit(sin(x)/x,x,0) and limits at ∞, sum and product',
      'Exact answers: fractions, surds (2·√(2)), π and e stay exact; ctrl+enter or approx() gives a decimal; Define f(x)=… works symbolically and also graphs on Graphs pages; matrices [[1,2],[3,4]] with det and inv']
      .concat(D.nscx.does.slice(1, -1)) });
  /* ---------- TI-89 / TI-92 Plus / Voyage 200-style ---------- */
  const k89 = [
    fk('F1', 'f1', 'F6', 'f6', 'Y=', 'yeq'), fk('F2', 'f2', '', '', 'WIND', 'window'), fk('F3', 'f3', '', '', 'GRAPH', 'graph'), fk('F4', 'f4', '', '', 'TblSet', 'tblset'), fk('F5', 'f5', '', '', 'TABLE', 'table'), fk('APPS', 'apps'),
    ['2nd', '2nd', 's2 fk'], ['♦', 'g', 'sg fk'], fk('ESC', 'esc', 'QUIT', 'home'), fk('HOME', 'home'), fk('MODE', 'mode'), fk('CATALOG', 'catalog', 'VAR-LINK', 'var'),
    fk('◄', 'left'), fk('▲', 'up'), fk('▼', 'down'), fk('►', 'right'), fk('CLEAR', 'clear'), fk('←', 'del'),
    fk('x', 'T:x'), fk('y', 'T:y'), fk('z', 'T:z'), fk('t', 'T:t'), fk('^', '^', 'π', 'pi'), fk('=', 'T:=', '≠', 'T:≠'),
    fk('EE', 'ee'), fk('|', 'T:|'), fk('(', '(', '{', '{'), fk(')', ')', '}', '}'), fk(',', ','), fk('÷', '/'),
    fk('STO▸', 'sto', 'RCL', 'var'), fk('LN', 'ln', 'eˣ', 'ex'), fk('SIN', 'sin', 'SIN⁻¹', 'asin'), fk('COS', 'cos', 'COS⁻¹', 'acos'), fk('TAN', 'tan', 'TAN⁻¹', 'atan'), fk('×', '*'),
    nk('7', '7', 'n'), nk('8', '8', 'n'), nk('9', '9', 'n'), nk('−', '-', 'o'), nk('+', '+', 'o'),
    nk('4', '4', 'n'), nk('5', '5', 'n'), nk('6', '6', 'n'), nk('√', 'sqrt', 'm'), nk('ANS', 'ans', 'm'),
    nk('1', '1', 'n'), nk('2', '2', 'n'), nk('3', '3', 'n'), nk('(−)', 'neg', 'm'), nk('≈', 'approx', 'm'),
    nk('0', '0', 'n'), nk('.', '.', 'n'), nk('∫', 'T:∫(', 'm', 'd(', 'T:d('), nk('i', 'T:i', 'm'), nk('ENTER', 'enter', 'e', '≈', 'approx'),
  ];
  const does89 = (wide) => [
    'Home screen: F1 Tools, F2 Algebra (solve, factor, expand, zeros, approx, comDenom, propFrac, cSolve, cZeros), F3 Calc (d, ∫, limit, Σ, Π, taylor, nDeriv, nInt), F4 Other (Define, DelVar, ClrHome, |, →), F6 Clean Up (Clear a–z, NewProb). Type with your keyboard; the CAS downloads on first use',
    'Exact answers: x^2+1|x=3 → 10, solve(x^2-x-6=0,x) → x=-2 or x=3, d(x^3,x) → 3·x^2, ∫(x^2,x,0,3) → 9; ≈ (or 2nd ENTER) for decimals; ↑ picks an earlier answer to paste',
    '♦F1 Y= editor (F4 ✓ selects), ♦F2 Window, ♦F3 Graph (F2 Zoom, F3 Trace, F5 Math: zero, minimum, maximum, intersection, dy/dx, ∫f(x)dx with shading), ♦F4 Table setup, ♦F5 Table; MODE for degrees/radians and exact/approximate; APPS lists the screens',
    wide ? 'Wide 240×128 screen as on the TI-92 Plus / Voyage 200 (which have a QWERTY keyboard: use your computer keyboard)' : '160×100 screen as on the TI-89 Titanium'];
  D.t89 = { name: 'T-89', cls: 'CAS graphing calculator', standsFor: 'ti-89t', skin: 't89', screen: 'pixel', pw: 160, ph: 100, shift: true, cols: 30, make: () => new TI89({ w: 160, h: 100 }), keys: k89, annList: [], does: does89(false) };
  D.v200 = { name: 'V-200', cls: 'Wide-screen CAS calculator', standsFor: 'ti-v200', skin: 'v200', screen: 'pixel', pw: 240, ph: 128, mono: true, shift: true, cols: 30, make: () => new TI89({ w: 240, h: 128 }), keys: k89, annList: [], does: does89(true) };
  /* ---------- ClassPad-style touchscreen ---------- */
  const kCP = [
    fk('Menu', 'cpmenu'), fk('Setup', 'cpset'), fk('Resize', 'resize'), fk('Swap', 'swap'), fk('Keybd', 'kbd'), fk('Clear', 'clear'),
    fk('◄', 'left'), fk('▲', 'up'), fk('▼', 'down'), fk('►', 'right'), fk('⇐', 'del'), fk('Tab', 'tab'),
    fk('x', 'T:x'), fk('y', 'T:y'), fk('z', 'T:z'), fk('^', '^'), fk('=', 'T:='), fk('÷', '/'),
    fk('(', '('), fk(')', ')'), fk(',', ','), fk('(−)', 'neg'), fk('√', 'sqrt'), fk('×', '*'),
    nk('7', '7', 'n'), nk('8', '8', 'n'), nk('9', '9', 'n'), nk('−', '-', 'o'), nk('+', '+', 'o'),
    nk('4', '4', 'n'), nk('5', '5', 'n'), nk('6', '6', 'n'), nk('π', 'pi', 'm'), nk('ans', 'ans', 'm'),
    nk('1', '1', 'n'), nk('2', '2', 'n'), nk('3', '3', 'n'), nk('EXP', 'ee', 'm'), nk('eˣ', 'ex', 'm'),
    nk('0', '0', 'n'), nk('.', '.', 'n'), nk('i', 'T:i', 'm'), nk('≈', 'approx', 'm'), nk('EXE', 'exe', 'e'),
  ];
  D.cp400 = { name: 'CP-400', cls: 'Touchscreen CAS calculator', standsFor: 'casio-cp400', skin: 'cp400', screen: 'pixel', pw: 320, ph: 528, shift: false, cols: 30, make: () => new ClassPad(), keys: kCP, annList: [], does: [
    'Touch screen: tap the menu bar (Edit / Action / Interactive …), the toolbar, the six-tab soft keyboard (Math1 Math2 Math3 Trig Var abc) and the status bar (Standard⇄Decimal, Real⇄Complex, Rad⇄Deg). Menu opens the app grid; Resize and Swap work the split screens',
    'Main (CAS): factor, expand, simplify, rFactor, combine, solve → {x=-2,x=2}, diff, ∫, lim, Σ, Π, taylor, re/im/conjg/arg, det/inv/trn, list functions; Interactive applies a command to the line you typed. The CAS downloads on first use',
    'Graph&Table: y-editor with check boxes above, graph or table below; Zoom, Trace, G-Solve (Root, Max, Min, Intersect, ∫dx, dy/dx), View Window, table start/step',
    'Statistics: list1–list6, One-/Two-Variable, Linear/Quadratic/Cubic/Exponential/Logarithmic/Power Reg (copy the equation to Graph&Table), StatGraph scatter/histogram/MedBox/dot. Also Spreadsheet, Geometry, eActivity, NumSolve (solve for any variable) and Setup',
    'Program: ClassPad-style programs with parameters (Local, If/Then/Else/IfEnd, For 1⇒k To n Step/Next, While/WhileEnd, Do/LpWhile, Break, Return, Print, Message, ⇒ assignment, : to join lines); Run asks for the parameters and shows the output; call them in Main too (sumsq(10)). Saved in this browser',
    'Stands in for the fx-CP400 ClassPad II and the ClassPad 330 PLUS (whose 160×240 screen was monochrome)'] };
  /* ---------- HP 50g / 48gII-style RPL ---------- */
  const kRPL = [
    fk('', 'f1', '', 'lf1', '', 'rf1'), fk('', 'f2', '', 'lf2', '', 'rf2'), fk('', 'f3', '', 'lf3', '', 'rf3'), fk('', 'f4', '', 'lf4', '', 'rf4'), fk('', 'f5', '', 'lf5', '', 'rf5'), fk('', 'f6', '', 'lf6', '', 'rf6'),
    fk('APPS', 'apps'), fk('MODE', 'mode'), fk('TOOL', 'tool'), fk('VAR', 'var', 'UPDIR', 'updir', 'HOME', 'homedir'), fk('STO▸', 'sto', 'RCL', 'rcl', 'PURGE', 'purge'), fk('NXT', 'nxt', 'PREV', 'prev'),
    fk('EVAL', 'eval', '→NUM', 'tonum', 'UNDO', 'undo'), fk("'", 'quote', '"', 'dquote', '«»', 'prog'), fk('◄', 'left', '|◄', 'home'), fk('▲', 'up'), fk('►', 'right', '►|', 'endl'), fk('⇐', 'del', 'DEL', 'delr', 'CLEAR', 'clearall'),
    fk('MTH', 'mth'), fk('PRG', 'prg'), fk('CAS', 'cas'), fk('▼', 'down'), fk('PLOT', 'plot'), fk('ALPHA', 'alpha'),
    fk('yˣ', '^', 'eˣ', 'ex', 'LN', 'ln'), fk('√x', 'sqrt', 'x²', 'sq', 'ˣ√y', 'xroot'), fk('SIN', 'sin', 'ASIN', 'asin', '∂', 'deriv'), fk('COS', 'cos', 'ACOS', 'acos', '∫', 'integ'), fk('TAN', 'tan', 'ATAN', 'atan', 'Σ', 'sum'), fk('EEX', 'ee', '10ˣ', 'tenx', 'LOG', 'log'),
    ['↰', '2nd', 's2 fk'], ['↱', 'g', 'sg fk'], fk('X', 'x', '→', 'arrow', '=', 'eq'), fk('1/x', 'inv', '!', 'fact', 'ABS', 'abs'), fk('(', '(', '( )', 'paren'), fk('÷', '/', ':', 'colon'),
    nk('7', '7', 'n'), nk('8', '8', 'n'), nk('9', '9', 'n'), nk('×', '*', 'o', '[ ]', 'vec'), nk('+/−', 'neg', 'm'),
    nk('4', '4', 'n'), nk('5', '5', 'n'), nk('6', '6', 'n'), nk('−', '-', 'o', ')', ')'), nk(',', 'comma', 'm'),
    nk('1', '1', 'n'), nk('2', '2', 'n'), nk('3', '3', 'n'), nk('+', '+', 'o', '{ }', 'list', '« »', 'prog'), nk('π', 'pi', 'm'),
    nk('ON', 'cancel', 'c', 'CONT', 'cont', 'OFF', 'off'), nk('0', '0', 'n'), nk('.', '.', 'n'), nk('SPC', 'spc', 'm'), nk('ENTER', 'enter', 'e', '→NUM', 'tonum'),
  ];
  const doesRPL = (w) => [
    'RPL stack machine: type objects and press ENTER, or press a command key. Exact integers of any size (30 ! → all 33 digits), exact fractions (1 3 / → \'1/3\'), reals, complex (1,2), strings, \'algebraics\', lists { }, vectors and matrices [ ], programs « », tagged objects and directories',
    'Programs: IF THEN ELSE END, CASE, START/FOR … NEXT/STEP, DO UNTIL, WHILE REPEAT, IFERR, local variables → a b « … », recursion; INPUT, PROMPT, HALT/CONT, DISP, WAIT, MSGBOX. Long programs keep running in the background; ON interrupts',
    'Menus: VAR (press = run/recall, ↰ = store, ↱ = recall), MTH, PRG, CAS (EXPAND, FACTOR, DERIV, RISCH, ∫, lim, TAYLR, Σ, SOLVE, SUBST, PROOT), TOOL; NXT/PREV pages; ALPHA gives a letter menu. ▲ = interactive stack (ECHO VIEW PICK ROLL ROLLD →LIST), ▼ = edit level 1, ► = SWAP, ⇐ = DROP, ENTER = DUP, ↰EVAL… UNDO',
    'Binary integers #FFh with HEX/DEC/OCT/BIN, STWS word size, AND/OR/XOR/NOT, SL/SR/ASR/RL/RR. Units: 5_m, 9.8_m/s^2, 6_ft 1_m CONVERT, temperatures, UBASE, UVAL (MTH UNITS menu has common units)',
    'PLOT draws the expression on the stack (or EQ) with ZOOM, TRACE, (X,Y) and FCN: ROOT, EXTR, SLOPE, AREA, F(X); APPS → Numeric solver turns EQ\'s variables into keys (number + key stores, ↰ key solves). MODE: angle, STD/FIX/SCI/ENG, exact/approx, font size',
    w];
  D.hp50 = { name: 'RPL-50', cls: 'RPL graphing calculator', standsFor: 'hp-50g', skin: 'hp50', screen: 'pixel', pw: 262, ph: 160, mono: true, shift: true, cols: 30, make: () => new RPL({ w: 262, h: 160, model: '50g' }), keys: kRPL, annList: [], does: doesRPL('131×80 screen drawn at double resolution; the CAS downloads on first symbolic command') };
  D.hp48 = { name: 'RPL-48', cls: 'RPL graphing calculator', standsFor: 'hp-48gii', skin: 'hp48', screen: 'pixel', pw: 262, ph: 128, mono: true, shift: true, cols: 30, make: () => new RPL({ w: 262, h: 128, model: '48gII' }), keys: kRPL, annList: [], does: doesRPL('131×64 screen drawn at double resolution (fewer stack levels than the 50g)') };
  /* ---------- HP Prime-style ---------- */
  const kPrime = [
    fk('Apps', 'apps'), fk('Symb', 'symb'), fk('Plot', 'plot'), fk('Num', 'num'), fk('Help', 'help'), fk('Esc', 'esc', 'ON', 'on'),
    fk('Home', 'home'), fk('CAS', 'cas'), fk('View', 'view'), fk('Vars', 'vars'), fk('Toolbox', 'toolbox'), fk('Prgm', 'prgm'),
    fk('◄', 'left'), fk('▲', 'up'), fk('▼', 'down'), fk('►', 'right'), fk('Del', 'del'), fk('Clear', 'clear'),
    ['Shift', '2nd', 's2 fk'], fk('xtθn', 'xt'), fk('aᵇ', '^', 'ˣ√y', 'T:root('), fk('(', '(', '{ }', 'T:{'), fk(')', ')', '}', 'T:}'), fk(',', ',', '=', 'T:='),
    fk('SIN', 'sin', 'ASIN', 'asin'), fk('COS', 'cos', 'ACOS', 'acos'), fk('TAN', 'tan', 'ATAN', 'atan'), fk('LN', 'ln', 'eˣ', 'T:e^('), fk('LOG', 'log', '10ˣ', 'T:10^('), fk('x²', 'T:^2', '√', 'sqrt'),
    fk('(−)', 'neg'), fk('Sto▶', 'sto'), fk('Ans', 'ans'), fk('π', 'pi'), fk('≈', 'approx'), fk('EEX', 'ee'),
    nk('7', '7', 'n'), nk('8', '8', 'n'), nk('9', '9', 'n'), nk('÷', '/', 'o'), nk('=', 'T:=', 'm', '≠', 'T:≠'),
    nk('4', '4', 'n'), nk('5', '5', 'n'), nk('6', '6', 'n'), nk('×', '*', 'o'), nk('<', 'T:<', 'm', '≤', 'T:≤'),
    nk('1', '1', 'n'), nk('2', '2', 'n'), nk('3', '3', 'n'), nk('−', '-', 'o'), nk('>', 'T:>', 'm', '≥', 'T:≥'),
    nk('0', '0', 'n'), nk('.', '.', 'n'), nk('i', 'T:i', 'm'), nk('+', '+', 'o'), nk('Enter', 'enter', 'e'),
  ];
  D.prime = { name: 'P-1', cls: 'Colour touchscreen CAS calculator', standsFor: 'hp-prime', skin: 'prime', screen: 'pixel', pw: 320, ph: 240, shift: true, cols: 30, make: () => new HPPrime(), keys: kPrime, annList: [], does: [
    'HOME view (numbers: 5▶A, Ans) and CAS view (solve(x^2=4,x) → {-2,2}, factor, diff, int, limit, simplify), each with its own history; tap a line to select it, Copy pastes it back. Tap the title bar to switch Rad/Deg. Touch the soft buttons along the bottom',
    'Apps library: Parametric (X1(T),Y1(T)…) and Polar (R1(θ)…) with trace and range; Function (Symb: F1…F0 with check boxes; Plot: Zoom, Trace, Go To, Fcn → Root, Intersection, Slope, Signed area, Extremum; Num: table with start/step), Solve, Statistics 2Var (C1/C2 data, Stats, fits, plot), Spreadsheet, Geometry. Symb / Plot / Num keys switch views',
    'Programs (Prgm): HP PPL editor with keyword colours, Check (shows the line of any error), templates, Run. EXPORT name(args) BEGIN … END; LOCAL, := and ▶, IF THEN ELSE END, CASE … DEFAULT, FOR FROM TO/DOWNTO STEP DO, WHILE DO, REPEAT UNTIL, BREAK, RETURN, PRINT (terminal), MSGBOX, WAIT, INPUT(var,"title","label") dialog, AND/OR/NOT/MOD. Programs run from HOME or inside expressions; Esc stops one. Saved in this browser',
    'Toolbox (Math, CAS, App, User, Catalog) and Vars menus insert commands, variables and your programs. The CAS downloads on first use'] };
  if (typeof module !== 'undefined' && module.exports) module.exports = D; else root.DEVICES = D;
})(typeof self !== 'undefined' ? self : this);
