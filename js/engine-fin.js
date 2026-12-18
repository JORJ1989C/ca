/* Original firmware for the financial simulators.
   FinCalc: algebraic financial calculator with worksheets. One worksheet table
   drives three styles:
     'ba'   – BA II Plus class: one line, ↑↓ through a worksheet, ENTER stores,
              CPT computes, 2nd SET toggles settings, 2nd QUIT leaves
     'hp'   – HP 10bII+ class: TVM keys store a number you just typed, otherwise
              compute; other worksheets as in 'ba'
     'menu' – HP 17bII+ class: two-line display with six soft keys under a menu tree
     'list' – Casio FC-200V class: four-line list of a mode's variables, EXE stores,
              SOLVE computes the highlighted one
   Fin12: RPN financial calculator (HP 12C class) built on the RPN engine. */
(function (root) {
  const isNode = typeof module !== 'undefined' && module.exports;
  const F = isNode ? require('./fin.js') : root.Fin;
  const M = isNode ? require('./sci-math.js') : root.SciMath;
  const { Aos } = isNode ? require('./engine-aos.js') : root;
  const { Rpn } = isNode ? require('./engine-rpn.js') : root;
  const num = (v) => (typeof v === 'object' && v && v.toNumber ? v.toNumber() : v);

  function commas(s) { const neg = s.startsWith('-'); s = s.replace('-', ''); const [a, b] = s.split('.'); const r = a.replace(/\B(?=(\d{3})+(?!\d))/g, ','); return (neg ? '-' : '') + r + (b !== undefined ? '.' + b : ''); }

  class FinCalc extends Aos {
    constructor(style = 'ba', opts = {}) {
      super();
      this.style = style; this.fix = 2; this.pro = !!opts.pro; this.width = opts.width || 16;
      this.mem = new Array(10).fill(0);
      this.tv = { N: 0, IY: 0, PV: 0, PMT: 0, FV: 0, PY: 12, CY: 12, BGN: false };
      this.cf = { CF0: 0, list: [] }; this.v = { I: 0, RI: 0, P1: 1, P2: 1, SDT: 1.0124, CPN: 0, RDT: 12.3124, RV: 100, basis: 'ACT', freq: 2, YLD: 0, PRI: 0,
        method: 'SL', LIF: 1, M01: 1, DB: 200, CST: 0, SAL: 0, YR: 1, OLD: 0, NEW: 0, PCH: 0, PD: 1, NOM: 0, EFF: 0, ICY: 1, DT1: 1.0124, DT2: 1.0124, DBD: 0, dbasis: 'ACT',
        SEL: 0, MAR: 0, MU: 0, FC: 0, VC: 0, P: 0, PFT: 0, Q: 0, DYS: 0, SI: 0, SFV: 0, smplBasis: 365, TOTAL: 0, PART: 0, PT: 0, PRICE: 0, MC: 0, MP: 0, chain: true, dfmt: 'US' };
      this.data = []; this.regKind = 'LIN'; this.ws = null; this.cpt = false; this.label = null; this.lastFin = false;
      this.menuPath = style === 'menu' ? ['MAIN'] : null; this.page = 0;
      this.out = {};
    }
    /* ------------- worksheet table ------------- */
    wsDef(id) {
      const T = this.tv, V = this.v, me = this;
      const tv = (k, label) => ({ k, label, type: 'in', get: () => T[k], set: (x) => { T[k] = x; }, cpt: () => { T[k] = F.tvm(k, T); return T[k]; } });
      const vv = (k, label, type = 'in', cpt) => ({ k, label, type, get: () => V[k], set: (x) => { V[k] = x; }, cpt });
      const out = (k, label, f) => ({ k, label, type: 'out', get: () => { try { return f(); } catch (e) { return NaN; } } });
      const set = (k, label, opts) => ({ k, label, type: 'set', opts, get: () => V[k], set: (x) => { V[k] = x; } });
      switch (id) {
        case 'tvm': return { title: 'TVM', vars: [tv('N', 'N'), tv('IY', 'I/Y'), tv('PV', 'PV'), tv('PMT', 'PMT'), tv('FV', 'FV'), { k: 'PY', label: 'P/Y', type: 'in', get: () => T.PY, set: (x) => { if (x <= 0) F.fail(); T.PY = x; T.CY = x; } }, { k: 'CY', label: 'C/Y', type: 'in', get: () => T.CY, set: (x) => { if (x <= 0) F.fail(); T.CY = x; } }, { k: 'BGN', label: 'MODE', type: 'set', opts: ['END', 'BGN'], get: () => (T.BGN ? 'BGN' : 'END'), set: (x) => { T.BGN = x === 'BGN'; } }] };
        case 'py': return { title: 'P/Y', vars: this.wsDef('tvm').vars.slice(5, 7) };
        case 'bgn': return { title: 'BGN', vars: [this.wsDef('tvm').vars[7]] };
        case 'cf': {
          const vars = [{ k: 'CF0', label: 'CFo', type: 'in', get: () => me.cf.CF0, set: (x) => { me.cf.CF0 = x; } }];
          me.cf.list.forEach((c, j) => { const n = String(j + 1).padStart(2, '0'); vars.push({ k: 'C' + n, label: 'C' + n, type: 'in', get: () => c.v, set: (x) => { c.v = x; } }, { k: 'F' + n, label: 'F' + n, type: 'in', get: () => c.f, set: (x) => { if (!Number.isInteger(x) || x < 1 || x > 9999) F.fail(); c.f = x; } }); });
          const n = String(me.cf.list.length + 1).padStart(2, '0');
          vars.push({ k: 'C' + n, label: 'C' + n, type: 'in', get: () => 0, set: (x) => { me.cf.list.push({ v: x, f: 1 }); } });
          return { title: 'CF', vars };
        }
        case 'npv': return { title: 'NPV', vars: [vv('I', 'I'), out('NPV', 'NPV', () => F.npv(me.cf, V.I)), out('NFV', 'NFV', () => F.nfv(me.cf, V.I)), out('PB', 'PB', () => F.payback(me.cf, V.I, false)), out('DPB', 'DPB', () => F.payback(me.cf, V.I, true))] };
        case 'irr': return { title: 'IRR', vars: [out('IRR', 'IRR', () => F.irr(me.cf)), vv('RI', 'RI'), out('MOD', 'MOD', () => F.mirr(me.cf, V.I, V.RI))] };
        case 'amort': { const a = () => F.amort(T, V.P1, V.P2, me.fix); return { title: 'AMORT', vars: [vv('P1', 'P1'), vv('P2', 'P2'), out('BAL', 'BAL', () => a().BAL), out('PRN', 'PRN', () => a().PRN), out('INT', 'INT', () => a().INT)] }; }
        case 'bond': {
          const b = () => ({ SDT: V.SDT, RDT: V.RDT, CPN: V.CPN, RV: V.RV, freq: V.freq, basis: V.basis, fmt: V.dfmt });
          return { title: 'BOND', vars: [vv('SDT', 'SDT'), vv('CPN', 'CPN'), vv('RDT', 'RDT'), vv('RV', 'RV'), set('basis', 'DAYS', ['ACT', '360']), { k: 'freq', label: 'CPN/Y', type: 'set', opts: ['2/Y', '1/Y'], get: () => V.freq + '/Y', set: (x) => { V.freq = Number(x[0]); } },
            vv('YLD', 'YLD', 'in', () => { V.YLD = F.bondYield(b(), V.PRI); return V.YLD; }), vv('PRI', 'PRI', 'in', () => { V.PRI = F.bondPrice(b(), V.YLD).PRI; return V.PRI; }), out('AI', 'AI', () => F.bondPrice(b(), V.YLD).AI)].concat(me.pro ? [out('DUR', 'DUR', () => F.bondDuration(b(), V.YLD))] : []) };
        }
        case 'depr': { const d = () => F.depr({ method: V.method, LIF: V.LIF, M01: V.M01, DB: V.DB, CST: V.CST, SAL: V.SAL }, V.YR);
          return { title: 'DEPR', vars: [set('method', 'METHOD', ['SL', 'SYD', 'DB', 'DBX']), vv('LIF', 'LIF'), vv('M01', 'M01'), vv('DB', 'DB%'), vv('CST', 'CST'), vv('SAL', 'SAL'), vv('YR', 'YR'), out('DEP', 'DEP', () => d().DEP), out('RBV', 'RBV', () => d().RBV), out('RDV', 'RDV', () => d().RDV)] }; }
        case 'dpct': return { title: 'Δ%', vars: [
          vv('OLD', 'OLD', 'in', () => (V.OLD = V.NEW / Math.pow(1 + V.PCH / 100, V.PD))), vv('NEW', 'NEW', 'in', () => (V.NEW = V.OLD * Math.pow(1 + V.PCH / 100, V.PD))),
          vv('PCH', '%CH', 'in', () => { if (!V.OLD) F.fail(); return (V.PCH = 100 * (Math.pow(V.NEW / V.OLD, 1 / V.PD) - 1)); }), vv('PD', '#PD', 'in', () => (V.PD = Math.log(V.NEW / V.OLD) / Math.log(1 + V.PCH / 100)))] };
        case 'iconv': return { title: 'ICONV', vars: [vv('NOM', 'NOM', 'in', () => (V.NOM = 100 * V.ICY * (Math.pow(1 + V.EFF / 100, 1 / V.ICY) - 1))), vv('EFF', 'EFF', 'in', () => (V.EFF = 100 * (Math.pow(1 + V.NOM / (100 * V.ICY), V.ICY) - 1))), vv('ICY', 'C/Y')] };
        case 'date': {
          const d1 = () => F.parseDate(V.DT1, V.dfmt), d2 = () => F.parseDate(V.DT2, V.dfmt);
          return { title: 'DATE', vars: [vv('DT1', 'DT1', 'in', () => (V.DT1 = F.fmtDate(F.addDays(d2(), -V.DBD), V.dfmt))), vv('DT2', 'DT2', 'in', () => (V.DT2 = F.fmtDate(F.addDays(d1(), V.DBD), V.dfmt))),
            vv('DBD', 'DBD', 'in', () => (V.DBD = F.days(d1(), d2(), V.dbasis === '360' ? '360' : 'ACT'))), set('dbasis', 'DAYS', ['ACT', '360']), out('DOW', 'DAY', () => F.weekday(d2()))] };
        }
        case 'profit': return { title: 'PROFIT', vars: [vv('CST', 'CST', 'in', () => (V.CST = V.SEL * (1 - V.MAR / 100))), vv('SEL', 'SEL', 'in', () => (V.SEL = V.CST / (1 - V.MAR / 100))), vv('MAR', 'MAR', 'in', () => { if (!V.SEL) F.fail(); return (V.MAR = 100 * (V.SEL - V.CST) / V.SEL); })].concat(me.pro ? [vv('MU', 'MU', 'in', () => { if (!V.CST) F.fail(); return (V.MU = 100 * (V.SEL - V.CST) / V.CST); })] : []) };
        case 'brk': return { title: 'BRKEVN', vars: [
          vv('FC', 'FC', 'in', () => (V.FC = V.P * V.Q - V.VC * V.Q - V.PFT)), vv('VC', 'VC', 'in', () => (V.VC = (V.P * V.Q - V.FC - V.PFT) / V.Q)), vv('P', 'P', 'in', () => (V.P = (V.PFT + V.FC + V.VC * V.Q) / V.Q)),
          vv('PFT', 'PFT', 'in', () => (V.PFT = V.P * V.Q - V.FC - V.VC * V.Q)), vv('Q', 'Q', 'in', () => { if (V.P === V.VC) F.fail(); return (V.Q = (V.FC + V.PFT) / (V.P - V.VC)); })] };
        case 'smpl': return { title: 'SMPL', vars: [vv('DYS', 'Dys'), vv('IY', 'I%', 'in'), { k: 'SPV', label: 'PV', type: 'in', get: () => V.SPV ?? 0, set: (x) => { V.SPV = x; } }, set('smplBasis', 'Days', [365, 360]),
          out('SI', 'SI', () => -(V.SPV ?? 0) * (V.IY || 0) / 100 * V.DYS / V.smplBasis), out('SFV', 'SFV', () => -(V.SPV ?? 0) * (1 + (V.IY || 0) / 100 * V.DYS / V.smplBasis))] };
        case 'pctt': return { title: '%TOTL', vars: [vv('TOTAL', 'TOTAL', 'in', () => (V.TOTAL = V.PART / (V.PT / 100))), vv('PART', 'PART', 'in', () => (V.PART = V.TOTAL * V.PT / 100)), vv('PT', '%T', 'in', () => (V.PT = 100 * V.PART / V.TOTAL))] };
        case 'muc': return { title: 'MU%C', vars: [vv('CST', 'COST', 'in', () => (V.CST = V.PRICE / (1 + V.MC / 100))), vv('PRICE', 'PRICE', 'in', () => (V.PRICE = V.CST * (1 + V.MC / 100))), vv('MC', 'M%C', 'in', () => (V.MC = 100 * (V.PRICE - V.CST) / V.CST))] };
        case 'mup': return { title: 'MU%P', vars: [vv('CST', 'COST', 'in', () => (V.CST = V.PRICE * (1 - V.MP / 100))), vv('PRICE', 'PRICE', 'in', () => (V.PRICE = V.CST / (1 - V.MP / 100))), vv('MP', 'M%P', 'in', () => (V.MP = 100 * (V.PRICE - V.CST) / V.PRICE))] };
        case 'data': {
          const vars = [];
          me.data.forEach((d, j) => { const n = String(j + 1).padStart(2, '0'); vars.push({ k: 'X' + n, label: 'X' + n, type: 'in', get: () => d.x, set: (x) => { d.x = x; } }, { k: 'Y' + n, label: 'Y' + n, type: 'in', get: () => d.y, set: (x) => { d.y = x; } }); });
          const n = String(me.data.length + 1).padStart(2, '0');
          vars.push({ k: 'X' + n, label: 'X' + n, type: 'in', get: () => 0, set: (x) => { me.data.push({ x, y: 1 }); } });
          return { title: 'DATA', vars };
        }
        case 'stat': {
          const S = () => { const s = new M.Stats(); for (const d of me.data) s.add(d.x, 1, d.y); return s.vars(); };
          const R = () => F.regress(me.data, me.regKind);
          const vars = [{ k: 'kind', label: 'REG', type: 'set', opts: ['LIN', 'LN', 'EXP', 'PWR', '1-V'], get: () => me.regKind, set: (x) => { me.regKind = x; } }, out('n', 'n', () => S().n), out('mx', 'x̄', () => S().mx), out('Sx', 'Sx', () => S().Sx), out('sx', 'σx', () => S().sx)];
          if (me.regKind !== '1-V') vars.push(out('my', 'ȳ', () => S().my), out('Sy', 'Sy', () => S().Sy), out('sy', 'σy', () => S().sy), out('a', 'a', () => R().a), out('b', 'b', () => R().b), out('r', 'r', () => R().r),
            { k: 'XP', label: "X'", type: 'in', get: () => V.XP ?? 0, set: (x) => { V.XP = x; }, cpt: () => (V.XP = R().inv(V.YP ?? 0)) }, { k: 'YP', label: "Y'", type: 'in', get: () => V.YP ?? 0, set: (x) => { V.YP = x; }, cpt: () => (V.YP = R().f(V.XP ?? 0)) });
          vars.push(out('sumx', 'Σx', () => S().sumx), out('sumx2', 'Σx²', () => S().sumx2));
          return { title: 'STAT', vars };
        }
        case 'memws': return { title: 'MEM', vars: me.mem.map((_, j) => ({ k: 'M' + j, label: 'M' + j, type: 'in', get: () => me.mem[j], set: (x) => { me.mem[j] = x; } })) };
        case 'format': return { title: 'FORMAT', vars: [{ k: 'DEC', label: 'DEC', type: 'in', get: () => (me.fix === null ? 9 : me.fix), set: (x) => { if (!Number.isInteger(x) || x < 0 || x > 9) F.fail(); me.fix = x === 9 ? null : x; } },
          { k: 'ANG', label: 'ANGLE', type: 'set', opts: ['DEG', 'RAD'], get: () => me.angle, set: (x) => { me.angle = x; } }, set('dfmt', 'DATE', ['US', 'EUR']), { k: 'chain', label: 'CALC', type: 'set', opts: ['Chn', 'AOS'], get: () => (V.chain ? 'Chn' : 'AOS'), set: (x) => { V.chain = x === 'Chn'; } }] };
      }
      return null;
    }
    /* ------------- keys ------------- */
    reduce(p) { return super.reduce(this.v && this.v.chain ? 0 : p); }
    entryOrX() { const had = !!this.entry; this.commit(); return { had, v: num(this.x) }; }
    key(k) {
      const tvmKeys = ['N', 'IY', 'PV', 'PMT', 'FV'];
      if (k === 'cpt') { if (this.ws && this.style !== 'menu') return this.wsKey('cpt'); this.cpt = true; return; }
      if (k === 'quit') { this.ws = null; this.cpt = false; this.label = null; return; }
      if (k === 'clrtvm') { Object.assign(this.tv, { N: 0, IY: 0, PV: 0, PMT: 0, FV: 0 }); this.label = null; return; }
      if (k === 'clrwork') { if (this.ws) this.clearWs(this.ws.id); return; }
      if (k.startsWith('ws:')) { this.openWs(k.slice(3)); return; }
      if (k === 'back') { if (this.entry) { const e = this.entry; if (e.exp !== null) e.exp = e.exp.slice(0, -1) || null; else e.buf = e.buf.slice(0, -1); if (!e.buf && e.exp === null) { this.entry = null; this.x = 0; } } return; }
      if (k === 'cquit') { if (this.ws) { this.ws = null; return; } return super.key('onc'); }
      if (k === 'reset') { const fresh = new this.constructor(this.style, { pro: this.pro, width: this.width }); Object.assign(this, fresh); return; }
      if (k === 'main' && this.style === 'menu') { this.menuPath = ['MAIN']; this.page = 0; return; }
      if (k === 'enter' && this.style === 'menu') { const top = this.menuPath[this.menuPath.length - 1]; if (top === 'SUM') { this.soft(0); return; } }
      if (k === 'xpy') { this.commit(); this.setX(num(this.x) * this.tv.PY); return; }       // ×P/Y
      if (k === 'divpy') { this.commit(); this.setX(num(this.x) / this.tv.PY); return; }
      if (k === 'bgnTog') { this.tv.BGN = !this.tv.BGN; return; }
      if (tvmKeys.includes(k) && !this.ws) return this.tvmKey(k);
      if (this.ws && ['up', 'down', '=', 'enter', 'set', 'ins', 'del'].includes(k)) return this.wsKey(k);
      if (/^[0-9.]$/.test(k) || k === 'neg' || k === 'ee') { this.label = null; this.lastFin = false; }
      if (['+', '-', '*', '/', 'pow', '='].includes(k)) { this.label = null; this.lastFin = false; }
      if (k === 'sto' || k === 'rcl') { this.pend = k + 'X'; return; }
      return super.key(k);
    }
    press(k) {
      if (k === 'onoff') { if (!this.power) { this.power = true; this.clearAll(); } else this.power = false; return; }
      if (this.pend === 'stoX' || this.pend === 'rclX') {
        const p = this.pend; this.pend = null;
        if (/^[0-9]$/.test(k)) { this.commit(); if (p === 'stoX') this.mem[Number(k)] = num(this.x); else { this.setX(this.mem[Number(k)]); } return; }
      }
      if (this.style === 'menu' && /^soft[0-5]$/.test(k)) { try { this.soft(Number(k[4])); } catch (e) { this.err = true; } return; }
      if (this.style === 'menu' && k === 'exit') { if (this.menuPath.length > 1) this.menuPath.pop(); this.page = 0; this.label = null; return; }
      if (this.style === 'menu' && (/^[0-9.]$/.test(k) || k === 'neg')) this.typedSince = true;
      return super.press(k);
    }
    tvmKey(k) {
      const L = { N: 'N', IY: 'I/Y', PV: 'PV', PMT: 'PMT', FV: 'FV' }[k];
      const computeNow = this.style === 'ba' ? this.cpt : (!this.entry && this.lastFin);
      if (computeNow) {
        this.cpt = false; this.commit();
        const r = F.tvm(k, this.tv); this.tv[k] = r; this.setX(r); this.label = { text: L, star: true };
      } else {
        const { v } = this.entryOrX(); this.tv[k] = v; this.label = { text: L, star: false }; this.setX(v);
      }
      this.lastFin = true;
    }
    openWs(id) {
      if (this.style === 'menu') { return; }
      const def = this.wsDef(id); if (!def) return;
      this.commit(); this.ws = { id, i: 0 }; this.cpt = false; this.entry = null; this.label = null;
    }
    clearWs(id) {
      const V = this.v;
      if (id === 'cf') this.cf = { CF0: 0, list: [] };
      else if (id === 'data') this.data = [];
      else if (id === 'tvm') this.key('clrtvm');
      else for (const v of this.wsDef(id).vars) if (v.type === 'in' && v.set && !['PY', 'CY'].includes(v.k)) { try { v.set(id === 'amort' ? 1 : 0); } catch (e) {} }
      void V; if (this.ws) this.ws.i = 0;
    }
    curVars() { return this.wsDef(this.ws.id).vars.filter(Boolean); }
    wsKey(k) {
      const vars = this.curVars(), v = vars[Math.min(this.ws.i, vars.length - 1)];
      if (k === 'down') { this.commitEntryTo(null); this.ws.i = (this.ws.i + 1) % vars.length; this.cpt = false; this.entry = null; return; }
      if (k === 'up') { this.ws.i = (this.ws.i - 1 + vars.length) % vars.length; this.cpt = false; this.entry = null; return; }
      if (k === 'set' && v.type === 'set') { const o = v.opts, cur = v.get(); const j = o.findIndex((x) => String(x) === String(cur)); v.set(o[(j + 1) % o.length]); return; }
      if ((k === '=' || k === 'enter') && v.type === 'in') { if (!this.entry) return; this.commit(); v.set(num(this.x)); this.entry = null; this.lastStored = v.k; return; }
      if (k === 'cpt') {
        this.cpt = false;
        if (v.cpt) { const r = v.cpt(); if (!isFinite(r)) F.fail(); this.starKey = v.k; this.setX(r); }
        else if (v.type === 'out') { const r = v.get(); if (typeof r === 'number' && !isFinite(r)) F.fail(); this.starKey = v.k; }
        return;
      }
      if (k === 'del' && this.ws.id === 'cf') { const j = Math.floor((this.ws.i - 1) / 2); if (j >= 0 && j < this.cf.list.length) this.cf.list.splice(j, 1); return; }
      if (k === 'ins' && this.ws.id === 'cf') { const j = Math.max(0, Math.floor((this.ws.i - 1) / 2)); this.cf.list.splice(j, 0, { v: 0, f: 1 }); return; }
    }
    commitEntryTo() {}
    /* menu style (17bII+): six soft keys */
    menuTree() {
      return {
        MAIN: ['FIN', 'BUS', 'SUM', 'TIME', 'CALC', 'MEM'],
        FIN: ['TVM', 'ICNV', 'CFLO', 'BOND', 'DEPRC'], BUS: ['%CHG', '%TOTL', 'MU%C', 'MU%P', 'BRKEV'],
        map: { TVM: 'tvm', ICNV: 'iconv', CFLO: 'cf', BOND: 'bond', DEPRC: 'depr', '%CHG': 'dpct', '%TOTL': 'pctt', 'MU%C': 'muc', 'MU%P': 'mup', BRKEV: 'brk', SUM: 'data', TIME: 'date', CALC: 'cfcalc', MEM: 'memws', STAT: 'stat' }
      };
    }
    softKeys() {
      const tree = this.menuTree(), top = this.menuPath[this.menuPath.length - 1];
      if (tree[top]) return tree[top].map((l) => ({ label: l, kind: 'menu' }));
      const id = tree.map[top] || top;
      if (id === 'cfcalc') return [{ label: 'I%', v: this.wsDef('npv').vars[0] }, { label: 'NPV', v: this.wsDef('npv').vars[1] }, { label: 'NFV', v: this.wsDef('npv').vars[2] }, { label: 'IRR%', v: this.wsDef('irr').vars[0] }];
      if (id === 'data') return [{ label: 'INPUT', kind: 'act', act: 'sumin' }, { label: 'CLEAR', kind: 'act', act: 'sumclr' }].concat(this.wsDef('stat').vars.filter((v) => ['n', 'mx', 'Sx', 'a', 'b', 'r'].includes(v.k)).map((v) => ({ label: v.label.toUpperCase(), v })));
      const vars = this.wsDef(id).vars.filter((v) => v && v.type !== 'set');
      const pages = []; for (let j = 0; j < vars.length; j += 5) pages.push(vars.slice(j, j + 5));
      const pg = pages[this.page % Math.max(1, pages.length)] || [];
      const keys = pg.map((v) => ({ label: v.label.replace('I/Y', 'I%YR'), v }));
      if (id === 'tvm' || pages.length > 1 || this.wsDef(id).vars.some((v) => v.type === 'set')) keys.push({ label: pages.length > 1 ? 'MORE' : 'OTHER', kind: 'more' });
      return keys;
    }
    soft(j) {
      const keys = this.softKeys(), s = keys[j]; if (!s) return;
      if (s.kind === 'menu') { this.menuPath.push(s.label); this.page = 0; this.lastFin = false; return; }
      if (s.kind === 'more') {
        const top = this.menuPath[this.menuPath.length - 1], id = this.menuTree().map[top];
        const sets = this.wsDef(id).vars.filter((v) => v && v.type === 'set');
        if (s.label === 'OTHER' && sets.length) { for (const v of sets) { const o = v.opts, cur = v.get(); v.set(o[(o.findIndex((x) => String(x) === String(cur)) + 1) % o.length]); } this.msg = sets.map((v) => v.label + ' ' + v.get()).join(' '); return; }
        this.page++; return;
      }
      if (s.kind === 'act') {
        if (s.act === 'sumin') { this.commit(); this.data.push({ x: num(this.x), y: 1 }); this.msg = 'ITEM(' + this.data.length + ')=' + num(this.x); this.entry = null; this.setX(this.data.length); return; }
        if (s.act === 'sumclr') { this.data = []; this.msg = 'CLEARED'; return; }
      }
      const v = s.v;
      if (this.entry || (!this.lastFin && v.type === 'in' && this.style === 'menu' && this.typedSince)) {
        this.commit(); v.set(num(this.x)); this.label = { text: s.label, star: false }; this.lastFin = true; this.typedSince = false; return;
      }
      const r = v.cpt ? v.cpt() : v.get();
      if (typeof r === 'number') { if (!isFinite(r)) F.fail(); this.setX(r); }
      this.label = { text: s.label, star: true }; this.lastFin = true;
    }
    /* list style (FC-200V): */
    listKey(k) { return this.wsKey(k); }
    /* ------------- display ------------- */
    fmtNum(x) {
      if (typeof x === 'string') return x;
      if (!isFinite(x)) return 'Error';
      let f; try { f = M.format(x, { digits: 10, mode: this.notation, fix: this.fix }); } catch (e) { return 'Error'; }
      return commas(f.mant) + (f.exp !== null ? 'E' + f.exp : '');
    }
    curText() {
      if (this.entry) { const d = super.display(); return (d.neg ? '-' : '') + d.text + (d.exp !== null && d.exp !== undefined ? 'E' + (d.expRaw ?? d.exp) : ''); }
      return this.fmtNum(num(this.x));
    }
    display() {
      if (!this.power) return { off: true, lines: [], ann: [] };
      const ann = [];
      if (this.tv.BGN) ann.push('BGN');
      if (this.cpt) ann.push('CPT');
      if (this.angle === 'RAD') ann.push('RAD');
      const W = this.width;
      const lr = (a, b) => { const sp = Math.max(1, W - a.length - b.length); return (a + ' '.repeat(sp) + b).slice(0, W); };
      if (this.err) return { lines: ['Error'], ann };
      if (this.style === 'menu') {
        const keys = this.softKeys();
        let top = this.msg ? this.msg : this.label ? lr(this.label.text + '=', this.curText()) : this.curText().padStart(W);
        this.msg = null;
        return { lines: [top, keys.map((s) => s.label.slice(0, 5)).join(' ')], ann, soft: keys.map((s) => s.label) };
      }
      if (this.ws) {
        const vars = this.curVars(), i = Math.min(this.ws.i, vars.length - 1), v = vars[i];
        const val = (vv) => { const g = vv.get(); return typeof g === 'number' ? this.fmtNum(g) : String(g); };
        if (v.type === 'set') ann.push('SET');
        if (v.type === 'in' && !this.entry) ann.push('ENTER');
        if (this.style === 'list') {
          const first = Math.max(0, Math.min(i - 1, vars.length - 4));
          const lines = vars.slice(first, first + 4).map((vv, j) => { const cur = first + j === i; return lr((cur ? '▸' : ' ') + vv.label, cur && this.entry ? this.curText() : val(vv)); });
          return { lines, ann, title: this.wsDef(this.ws.id).title };
        }
        const shown = this.entry ? this.curText() : val(v);
        return { lines: [lr(v.label + (this.starKey === v.k ? '*' : '='), shown)], ann };
      }
      if (this.label) return { lines: [lr(this.label.text + (this.label.star ? '*' : '='), this.curText())], ann };
      return { lines: [this.curText().padStart(W)], ann };
    }
  }

  /* ---------------- HP 12C class ---------------- */
  class Fin12 extends Rpn {
    constructor() {
      super('12c'); this.dmode = 'FIX'; this.dn = 2; this.fr = { n: 0, i: 0, PV: 0, PMT: 0, FV: 0 }; this.BGN = false; this.cf = { CF0: 0, list: [] }; this.lastFinOp = false; this.dmy = false;
      this.regNames = ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9', '.0', '.1', '.2', '.3', '.4', '.5', '.6', '.7', '.8', '.9']; for (const r of this.regNames) this.reg[r] = 0;
    }
    exec(ins, inProg) {
      const op = ins.op, fin = ['n', 'i', 'PV', 'PMT', 'FV'];
      const t = () => ({ N: this.fr.n, IY: this.fr.i, PV: this.fr.PV, PMT: this.fr.PMT, FV: this.fr.FV, PY: 1, CY: 1, BGN: this.BGN });
      const map = { n: 'N', i: 'IY', PV: 'PV', PMT: 'PMT', FV: 'FV' };
      if (op.startsWith('fix:')) { this.endEntry(); this.dmode = 'FIX'; this.dn = Number(op.slice(4)); return; }
      if (fin.includes(op)) {
        if (this.lastFinOp && !this.entry) { this.endEntry(); let r = F.tvm(map[op], t()); if (op === 'n') r = Math.ceil(r - 1e-9); this.fr[op] = r; this.newVal2(r); }
        else { this.endEntry(); this.fr[op] = this.x; this.lift = true; }
        this.lastFinOp = true; return;
      }
      this.lastFinOp = false;
      const D = (v) => M.clean(v);
      switch (op) {
        case 'beg': this.BGN = true; return;
        case 'end': this.BGN = false; return;
        case 'x12': this.endEntry(); this.fr.n = this.x * 12; this.lift = true; this.lastFinOp = true; return;
        case 'd12': this.endEntry(); this.fr.i = this.x / 12; this.lift = true; this.lastFinOp = true; return;
        case 'cf0': this.endEntry(); this.cf = { CF0: this.x, list: [] }; this.lift = true; return;
        case 'cfj': this.endEntry(); if (this.cf.list.length >= 20) F.fail('Error 6'); this.cf.list.push({ v: this.x, f: 1 }); this.lift = true; return;
        case 'nj': this.endEntry(); { const l = this.cf.list[this.cf.list.length - 1]; if (!l || !Number.isInteger(this.x) || this.x < 1 || this.x > 99) F.fail('Error 6'); l.f = this.x; } this.lift = true; return;
        case 'npv': this.endEntry(); { const r = F.npv(this.cf, this.fr.i); this.fr.PV = r; this.newVal2(r); } return;
        case 'irr': this.endEntry(); { const r = F.irr(this.cf); this.fr.i = r; this.newVal2(r); } return;
        case 'amort': {
          this.endEntry(); const k = this.x; if (!Number.isInteger(k) || k < 1) F.fail('Error 5');
          const a = F.amort({ ...t(), PV: this.fr.PV }, 1, k, this.dn); this.fr.PV = a.BAL; this.fr.n += k;
          this.s = [D(a.INT), D(a.PRN), k, this.s[3]]; this.lift = true; return;
        }
        case 'int': {   // simple interest: n days, i annual %, PV → X=360-day interest, Y=-PV, Z=365-day interest
          this.endEntry(); const i360 = -this.fr.PV * this.fr.i / 100 * this.fr.n / 360, i365 = -this.fr.PV * this.fr.i / 100 * this.fr.n / 365;
          this.s = [D(i360), D(-this.fr.PV), D(i365), this.s[1]]; this.lift = true; return;
        }
        case 'price': case 'ytm': {
          this.endEntry(); const fmt = this.dmy ? 'EUR' : 'US';
          const b = { SDT: this.s[1], RDT: this.x, CPN: this.fr.PMT, RV: 100, freq: 2, basis: 'ACT', fmt };
          if (op === 'price') { const p = F.bondPrice(b, this.fr.i); this.fr.PV = -p.PRI; this.s = [D(p.PRI), D(p.AI), this.s[2], this.s[3]]; }
          else { const y = F.bondYield(b, -this.fr.PV); this.fr.i = y; this.s = [D(y), this.s[1], this.s[2], this.s[3]]; }
          this.lift = true; return;
        }
        case 'sl': case 'soyd': case 'db': {
          this.endEntry(); const yr = this.x;
          const d = F.depr({ method: op === 'sl' ? 'SL' : op === 'soyd' ? 'SYD' : 'DB', LIF: this.fr.n, M01: 1, DB: this.fr.i, CST: this.fr.PV, SAL: this.fr.FV }, yr);
          this.s = [D(d.DEP), D(d.RDV), this.s[1], this.s[2]]; this.lift = true; return;
        }
        case 'date': { this.endEntry(); const fmt = this.dmy ? 'EUR' : 'US'; const d = F.addDays(F.parseDate(this.s[1], fmt), this.x); this.s = [F.fmtDate(d, fmt), this.s[2], this.s[3], this.s[3]]; this.msg2 = F.weekday(d); this.lift = true; return; }
        case 'ddys': { this.endEntry(); const fmt = this.dmy ? 'EUR' : 'US'; const a = F.parseDate(this.s[1], fmt), b = F.parseDate(this.x, fmt); this.s = [F.days(a, b, 'ACT'), F.days(a, b, '360'), this.s[2], this.s[3]]; this.lift = true; return; }
        case 'dmy': this.dmy = true; return;
        case 'mdy': this.dmy = false; return;
        case 'pctt': this.endEntry(); if (this.s[1] === 0) F.fail(); this.setX(this.x / this.s[1] * 100); return;
        case 'xw': { const s = this.stats.pts; const w = s.reduce((a, p) => a + p.y, 0); if (!w) F.fail('Error 2'); this.newVal2(s.reduce((a, p) => a + p.x * p.y, 0) / w); return; }
        case 'rclfin': return;
        case 'clfin': this.fr = { n: 0, i: 0, PV: 0, PMT: 0, FV: 0 }; return;
        case 'xhat': { const v = this.stats.vars(); if (v.n < 2) F.fail('Error 2'); this.endEntry(); this.lastx = this.x; this.s = [D((this.x - v.a) / v.b), D(v.r), this.s[1], this.s[2]]; this.lift = true; return; }
      }
      return super.exec(ins, inProg);
    }
    newVal2(v) { this.endEntry(); this.lastx = this.s[0]; this.s[0] = M.clean(v); this.lift = true; }
    assemble(k) {
      if (this.pend && this.pend.op === 'gto' && /^[0-9]$/.test(k)) { this.pend.buf = (this.pend.buf || '') + k; if (this.pend.buf.length < 2) return null; const arg = this.pend.buf; this.pend = null; return { op: 'gtoline', arg }; }
      return super.assemble(k);
    }
    findLabel(l) { return super.findLabel(l); }
  }
  // GTO nn on the 12C jumps to a line number
  const baseExec = Rpn.prototype.exec;
  Fin12.prototype.execLine = function (ins, inProg) {
    if (ins.op === 'gtoline') { const n = Number(ins.arg); if (n > this.prog.length) F.fail('Error 4'); this.pc = n; return; }
    return baseExec.call(this, ins, inProg);
  };
  const finExec = Fin12.prototype.exec;
  Fin12.prototype.exec = function (ins, inProg) { if (ins.op === 'gtoline') return this.execLine(ins, inProg); return finExec.call(this, ins, inProg); };

  const api = { FinCalc, Fin12 };
  if (isNode) module.exports = api; else Object.assign(root, api);
})(typeof self !== 'undefined' ? self : this);
