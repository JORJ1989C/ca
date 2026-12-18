/* Every model in the collection. Firmware = latest version found (or "fixed ROM").
   phase = when its simulator is scheduled; sim = id of a playable simulator. */
(function (root) {
  const C = (id, brand, model, cat, display, fw, os, notes, phase, sim = null) => ({ id, brand, model, cat, display, fw, os, notes, phase, sim });
  const FIXED = 'Fixed ROM, not updatable';
  const list = [
    // ---------- TI graphing ----------
    C('ti-84-evo', 'TI', 'TI-84 Evo', 'graphing', 'Color, 319×209 graph area', 'OS 7.1', 'TI-84 Evo OS (icon home screen)', '156 MHz, 3.5 MB user memory, Python, USB-C, about $160 (2026). No CAS.', 6, 'g84evo'),
    C('ti-84-ce', 'TI', 'TI-84 Plus CE / CE Python', 'graphing', 'Color, 320×240', '5.8.5', 'TI-OS (CE edition), ASM removed since 5.6', '48 MHz, 3 MB. Only the Python edition runs Python. No CAS.', 5, 'g84ce'),
    C('ti-84-ce-t', 'TI', 'TI-84 Plus CE-T Python', 'graphing', 'Color, 320×240', '5.8.5', 'TI-OS (CE edition)', 'European variant of the CE.', 6, 'g84ce'),
    C('ti-84-plus', 'TI', 'TI-84 Plus', 'graphing', 'Monochrome, 96×64', '2.55MP (from memory)', 'TI-OS (Z80)', '15 MHz, 480 KB. AAA batteries. No Python.', 6, 'g84'),
    C('ti-83-plus', 'TI', 'TI-83 Plus', 'graphing', 'Monochrome, 96×64', '1.19 (from memory)', 'TI-OS (Z80)', 'Predecessor of the TI-84 Plus.', 6, 'g84'),
    C('ti-83-pce', 'TI', 'TI-83 Premium CE', 'graphing', 'Color, 320×240', 'CE-family 5.x', 'TI-OS (CE edition)', 'French-market CE model.', 6, 'g84ce'),
    C('ti-82-adv', 'TI', 'TI-82 Advanced Python', 'graphing', 'CE-based', 'CE-family 5.x', 'TI-OS', 'Regional entry model.', 6, 'g84ce'),
    C('ti-nspire-cx2', 'TI', 'TI-Nspire CX II', 'graphing', 'Color, 320×240, touchpad', 'OS 5.4 (check for newer)', 'TI-Nspire OS (documents; TI-BASIC, Lua, Python)', 'Python, 3D graphing, geometry, spreadsheets. No CAS.', 8, 'nscx'),
    C('ti-nspire-cx2-cas', 'TI', 'TI-Nspire CX II CAS', 'graphing', 'Color, 320×240, touchpad', 'OS 5.4', 'TI-Nspire OS with CAS', 'Symbolic algebra. Not allowed on the ACT.', 9, 'nscas'),
    C('ti-nspire-cx', 'TI', 'TI-Nspire CX / CX CAS', 'graphing', 'Color, 320×240', '4.5.x (from memory)', 'TI-Nspire OS', 'The 2011 generation.', 8, 'nscx'),
    C('ti-89t', 'TI', 'TI-89 Titanium', 'graphing', 'Monochrome, 160×100', 'AMS 3.10 (from memory)', 'AMS (68k)', 'Classic CAS calculator.', 9, 't89'),
    C('ti-92p', 'TI', 'TI-92 Plus', 'graphing', 'Monochrome, 240×128, QWERTY', 'AMS 2.09 (from memory)', 'AMS (68k)', 'CAS with a QWERTY keyboard.', 9, 'v200'),
    C('ti-v200', 'TI', 'Voyage 200', 'graphing', 'Monochrome, 240×128, QWERTY', 'AMS 3.10 (from memory)', 'AMS (68k)', 'Successor of the TI-92 Plus.', 9, 'v200'),
    // ---------- HP graphing ----------
    C('hp-prime', 'HP', 'HP Prime (G1 / G2)', 'graphing', 'Color multi-touch, 320×240', '2.4 build 15515 (beta 2.4.15714)', 'HP Prime OS (HP PPL, CAS, Python)', 'Touch screen and CAS. Algebraic, textbook and RPN entry.', 10, 'prime'),
    C('hp-50g', 'HP', 'HP 50g', 'graphing', 'Monochrome, 131×80', 'Final ROM (not verified)', 'RPL', 'RPN/RPL programmable, discontinued.', 10, 'hp50'),
    C('hp-48gii', 'HP', 'HP 48gII', 'graphing', 'Monochrome, 131×64', 'Final ROM (not verified)', 'RPL', 'RPL programmable, discontinued.', 10, 'hp48'),
    C('hp-39gii', 'HP', 'HP 39gII / 39gs / 40gs', 'graphing', 'Monochrome', 'Not verified', 'HP classroom OS', 'Older classroom graphers.', 7, 'h39'),
    // ---------- Casio graphing ----------
    C('casio-cg50', 'Casio', 'fx-CG50 / GRAPH90+ E', 'graphing', 'Color, 384×216', 'OS 3.81', 'Casio OS + add-ins', '3D graphing, MicroPython. No CAS.', 7, 'cg50'),
    C('casio-cg100', 'Casio', 'fx-CG100 / GRAPH MATH+', 'graphing', 'Color', 'OS 2.10', 'Casio OS (ClassWiz-style)', 'Newest color graphing line.', 7, 'cg50'),
    C('casio-9750g3', 'Casio', 'fx-9750GIII / 9860GIII', 'graphing', 'Monochrome, 128×64', '3.x (not verified)', 'Casio OS', 'Budget graphing with Python.', 7, 'c9750'),
    C('casio-9860g2', 'Casio', 'fx-9860GII / 9750GII / 7400GII', 'graphing', 'Monochrome, 128×64', '2.08 (9860GII)', 'Casio OS', 'Previous generation.', 7, 'c9750'),
    C('casio-cg20', 'Casio', 'fx-CG10 / fx-CG20', 'graphing', 'Color, 384×216', 'Not verified', 'Casio OS', 'Predecessors of the fx-CG50.', 7, 'cg50'),
    C('casio-cp400', 'Casio', 'fx-CP400 ClassPad II / fx-CG500', 'graphing', 'Color touch, stylus', 'CAS OS 2.01.7003', 'ClassPad OS', 'Stylus touch panel and CAS.', 9, 'cp400'),
    C('casio-cp330', 'Casio', 'ClassPad 330 PLUS', 'graphing', 'Monochrome touch, 160×240', '3.10.7000', 'ClassPad OS', 'Older CAS with stylus.', 9, 'cp400'),
    // ---------- scientific ----------
    C('ti-36x-pro', 'TI', 'TI-36X Pro', 'scientific', 'Multi-line, textbook', FIXED, 'None', 'Solver, matrices, vectors, complex numbers, base-n.', 2, 'pro36'),
    C('ti-30xs', 'TI', 'TI-30XS MultiView', 'scientific', '4-line, textbook', FIXED, 'None', 'Exact fractions, entry history. No solver.', 2, 'mv4'),
    C('ti-34', 'TI', 'TI-34 MultiView', 'scientific', '4-line', FIXED, 'None', 'Like the 30XS, aimed at middle school.', 2, 'mv4'),
    C('ti-30x-iis', 'TI', 'TI-30X IIS', 'scientific', '2-line', FIXED, 'None', 'Standard scientific, solar plus battery.', 2, 's30x2'),
    C('ti-30xa', 'TI', 'TI-30Xa', 'scientific', '1-line', FIXED, 'None', 'Simplest TI scientific.', 2, 's30xa'),
    C('hp-35s', 'HP', 'HP 35s', 'scientific', '2-line', FIXED, 'None', 'Programmable, algebraic and RPN, integration, solver.', 3, 'h35s'),
    C('hp-300s', 'HP', 'HP 300s+ / SmartCalc 300s+', 'scientific', '2-line, textbook', FIXED, 'None', 'Budget student scientific.', 3, 'h300'),
    C('hp-10s', 'HP', 'HP 10s+ / 30s', 'scientific', '2-line', FIXED, 'None', 'Entry-level scientific.', 3, 'h10'),
    C('hp-15c', 'HP', 'HP 15C Collector\u2019s Edition', 'scientific', '1-line', FIXED, 'None', 'Programmable RPN classic, reissued.', 3, 'h15c'),
    C('casio-991cw', 'Casio', 'fx-991CW / fx-570CW', 'scientific', 'High-res ClassWiz', FIXED, 'None', 'Calculus, complex, vectors, matrices, spreadsheet.', 3, 'c991'),
    C('casio-82cw', 'Casio', 'fx-350CW / 82CW / 83GT CW / 85GT CW', 'scientific', 'High-res ClassWiz', FIXED, 'None', 'Entry-level CW models.', 3, 'c82'),
    C('casio-991ex', 'Casio', 'fx-991EX / fx-570EX', 'scientific', 'High-res ClassWiz', FIXED, 'None', 'Spreadsheet mode. Replaced by the CW in the US.', 3, 'c991ex'),
    C('casio-115es', 'Casio', 'fx-991ES Plus / 115ES Plus / 300ES Plus', 'scientific', 'Natural textbook display', FIXED, 'None', 'Standard student line.', 3, 'c115'),
    C('casio-82ms', 'Casio', 'fx-82MS / 85MS / 991MS', 'scientific', '2-line', FIXED, 'None', 'Older MS generation.', 3, 'c82ms'),
    C('casio-260', 'Casio', 'fx-260 Solar', 'scientific', '1-line', FIXED, 'None', 'Basic solar scientific.', 3, 'c260'),
    C('casio-5800p', 'Casio', 'fx-5800P', 'scientific', 'Dot matrix, 4 lines', FIXED + ' (user programs separate)', 'None', 'Programmable scientific.', 3, 'c5800'),
    // ---------- financial ----------
    C('ti-ba2', 'TI', 'BA II Plus / Professional', 'financial', '1-line', FIXED, 'None', 'TVM, NPV/IRR, amortization, bonds, depreciation.', 4, 'ba2'),
    C('hp-12c', 'HP', 'HP 12C / 12C Platinum', 'financial', '1-line', FIXED, 'None', '120+ functions, programmable RPN; Platinum adds algebraic.', 4, 'h12c'),
    C('hp-10bii', 'HP', 'HP 10bII+', 'financial', '1-line, 12 digits', '128 KB flash, not user-updatable', 'None', '100+ functions, algebraic entry.', 4, 'h10b'),
    C('hp-17bii', 'HP', 'HP 17bII+', 'financial', '2-line alphanumeric', FIXED, 'None', 'Menu-driven financial with solver.', 4, 'h17b'),
    C('casio-fc200v', 'Casio', 'FC-100V / FC-200V', 'financial', 'Natural display', FIXED + ' (from memory)', 'None', 'Financial with natural display.', 4, 'fc200'),
    // ---------- basic & elementary ----------
    C('ti-108', 'TI', 'TI-108', 'basic', '1-line, 8 digits', FIXED, 'None', 'School four-function with memory, % and √.', 1, 'b8'),
    C('ti-1795', 'TI', 'TI-1795 SV', 'basic', 'Large 8-digit display', FIXED, 'None', 'Big-display desk/pocket model, 4-key memory.', 1, 'sv8'),
    C('ti-15', 'TI', 'TI-15 Explorer', 'basic', '2-line dot matrix', FIXED, 'None', 'Grades 3–5: fractions, Int÷, constants, problem solving.', 1, 'ex15'),
    C('ti-73', 'TI', 'TI-73 Explorer', 'basic', 'Monochrome graphing, 96×64', 'Flash OS (not verified)', 'TI-73 OS', 'Grades 5–8 graphing. Simulated with the TI-84 family.', 6, 'g84'),
    C('hp-officecalc', 'HP', 'HP OfficeCalc 100 II', 'basic', '12-digit desktop', FIXED, 'None', 'Desktop: grand total, markup, tax, decimal switch.', 1, 'd12'),
    C('casio-hs8va', 'Casio', 'HS-8VA and basic models', 'basic', '8-digit', FIXED, 'None', 'Pocket basic with constants and memory.', 1, 'c8')
  ];
  if (typeof module !== 'undefined' && module.exports) module.exports = list; else root.CATALOG = list;
})(typeof self !== 'undefined' ? self : this);
