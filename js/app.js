{
  const $ = (s, el = document) => el.querySelector(s);
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const store = {
    get(k, d) { try { const v = localStorage.getItem('calcmuseum.' + k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem('calcmuseum.' + k, JSON.stringify(v)); } catch (e) {} }
  };
  const PHASES = [
    ['Basic & elementary', 'Complete'], ['TI scientific', 'Complete'], ['Casio & HP scientific', 'Complete'],
    ['Financial', 'Complete'], ['TI-84 core', 'Complete'], ['TI-84 programming & apps', 'Complete'],
    ['Casio & HP graphing', 'Complete'], ['TI-Nspire CX II', 'Complete'], ['CAS models', 'Complete'], ['HP Prime & RPL', 'Next']
  ];
  const CATS = [['all', 'All'], ['graphing', 'Graphing'], ['scientific', 'Scientific'], ['financial', 'Financial'], ['basic', 'Basic & elementary']];
  const BRANDS = [['all', 'All makers'], ['TI', 'TI'], ['HP', 'HP'], ['Casio', 'Casio'], ['play', 'Playable now']];

  const hot = window.claude?.hot;
  let S = { exhibit: 'ti-15', theme: store.get('theme', 'museum'), match: store.get('match', false), cat: 'all', brand: 'all' };

  /* ---------------- themes ---------------- */
  function applyTheme() {
    const t = THEMES.find((x) => x.id === S.theme) || THEMES[0];
    const dark = document.documentElement.dataset.theme === 'dark' || (!document.documentElement.dataset.theme && matchMedia('(prefers-color-scheme: dark)').matches);
    const v = t.both || (dark ? t.dark : t.light);
    const r = document.documentElement.style;
    for (const k in v) r.setProperty('--' + k, v[k]);
    r.setProperty('--font', t.font); r.setProperty('--size', t.size || '16px');
    let link = document.getElementById('themefont');
    const href = 'https://fonts.googleapis.com/css2?family=' + t.fontUrl + '&display=swap';
    if (!link) { link = document.createElement('link'); link.id = 'themefont'; link.rel = 'stylesheet'; document.head.appendChild(link); }
    if (link.href !== href) link.href = href;
    $('#match').hidden = !t.dev;
    renderDevice();
  }
  function devStyleVars(el) {
    const t = THEMES.find((x) => x.id === S.theme);
    el.classList.remove('glow', 'outline');
    if (!S.match || !t || !t.dev) return;
    const d = t.dev;
    const map = { body: d.body, edge: d.edge, key: d.key, keyInk: d.keyInk, fn: d.fn, fnInk: d.fnInk, op: d.op, opInk: d.opInk, eq: d.eq, eqInk: d.eqInk, lcd: d.lcd, lcdInk: d.lcdInk, line: d.line, mem: d.fn, memInk: d.fnInk, clr: d.eq, clrInk: d.eqInk };
    for (const k in map) el.style.setProperty('--' + k, map[k]);
    if (d.glow) el.classList.add('glow');
    if (['blueprint', 'one-bit-dither', 'swiss-motion', 'instruction-manual'].includes(t.id)) el.classList.add('outline');
  }

  /* ---------------- device unit (one working calculator in any container) ---------------- */
  function makeUnit(id, mount) {
    const D = DEVICES[id];
    const u = { id, D, calc: D.make(), shift: false, mount, ticking: false, saveT: 0, onChange: null };
    const calc = u.calc;
    const keys = D.keys.map(([label, cmd, cls = '', sub, cmd2, sub3, cmd3]) =>
      `<button type="button" class="${cls}" data-cmd="${esc(cmd)}"${cmd2 ? ` data-cmd2="${esc(cmd2)}"` : ''}${cmd3 ? ` data-cmd3="${esc(cmd3)}"` : ''} aria-label="${esc(label)}${sub ? ', shifted ' + esc(sub) : ''}${sub3 ? ', g ' + esc(sub3) : ''}">${sub ? `<i>${esc(sub)}</i>` : ''}${esc(label)}${sub3 ? `<b>${esc(sub3)}</b>` : ''}</button>`).join('');
    const sw = (D.switches || []).map((s) => `<div class="switch"><span>${esc(s.label)}</span><div role="group" aria-label="${esc(s.label)}">${s.opts.map(([l, v]) =>
      `<button type="button" data-sw="${s.key}" data-val="${esc(JSON.stringify(v))}" aria-pressed="${calc[s.key] === v}">${esc(l)}</button>`).join('')}</div></div>`).join('');
    const strip = (D.strip || []).map(([l, c]) => `<button type="button" class="minikey" data-cmd="${c}">${l}</button>`).join('');
    const stripStyle = D.stripCols ? ` style="grid-template-columns:repeat(${D.stripCols},minmax(0,1fr))"` : '';
    const mini = (D.mini || []).map(([l, c]) => `<button type="button" class="minikey" data-cmd="${c}">${l}</button>`).join('');
    const annRow = `<div class="anns" id="anns">${D.annList.map((a) => `<span data-a="${esc(a)}">${esc(a)}</span>`).join('')}</div>`;
    const screen = D.screen === 'dots' ? annRow + `<canvas class="dots" id="dots"></canvas>`
      : D.screen === 'pixel' ? `<canvas class="pix" id="pix" width="${D.pw}" height="${D.ph}" style="aspect-ratio:${D.pw}/${D.ph}"></canvas>`
      : D.screen === 'dotsN' ? annRow + `<canvas class="dotsN" id="dots" style="aspect-ratio:${D.chars * 6 + 1}/${D.rows * 9 + 1}"></canvas>`
      : D.screen === 'dots2' ? annRow + `<canvas class="dots2" id="dots"></canvas>`
      : D.screen === 'dots4' ? annRow + `<canvas class="dots4" id="dots"></canvas>`
      : D.screen === 'mixed' ? annRow + `<canvas class="dots1" id="dots"></canvas><div id="seg"></div>`
      : `<div id="seg"></div>`;
    mount.innerHTML = `<div class="dev" data-skin="${D.skin}"${D.rpn ? ' data-rpn' : ''}${mount.id === 'mount' ? ' id="dev"' : ''}>
      <div class="brandrow"><span><span class="model">${esc(D.name)}</span></span>${D.solar ? '<span class="solar" aria-hidden="true"></span>' : ''}</div>
      <div class="bezel"><div class="lcd">${screen}</div></div>
      ${sw ? `<div class="switches">${sw}</div>` : ''}${mini ? `<div class="mini">${mini}</div>` : ''}${strip ? `<div class="strip"${stripStyle} aria-label="${D.rpn ? 'Register letters' : 'Place-value keys'}">${strip}</div>` : ''}
      <div class="keys${D.shift ? ' shifted' : ''}" style="grid-template-columns:repeat(${D.cols},minmax(0,1fr))">${keys}</div></div>`;
    const el = u.el = mount.querySelector('.dev');
    const q = (sel) => el.querySelector(sel);
    devStyleVars(el);
    u.click = (b) => {
      if (b.dataset.sw) { calc[b.dataset.sw] = JSON.parse(b.dataset.val); el.querySelectorAll(`[data-sw="${b.dataset.sw}"]`).forEach((x) => x.setAttribute('aria-pressed', x === b)); u.draw(); return; }
      if (b.dataset.cmd === '2nd') { u.shift = u.shift ? false : true; u.draw(); return; }
      if (b.dataset.cmd === 'f' || b.dataset.cmd === 'g') { u.shift = u.shift === b.dataset.cmd ? false : b.dataset.cmd; u.draw(); return; }
      if (b.dataset.cmd) { const c = u.shift === 'g' ? (b.dataset.cmd3 || b.dataset.cmd) : u.shift ? (b.dataset.cmd2 || b.dataset.cmd) : b.dataset.cmd; u.shift = false; u.press(c); }
    };
    el.addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) u.click(b); });
    const pix = q('#pix');
    if (pix) {      // mouse / touch on the screen (Cabri Jr)
      let down = false;
      const fbXY = (e) => { const r = pix.getBoundingClientRect(); return [(e.clientX - r.left) * D.pw / r.width, (e.clientY - r.top) * D.ph / r.height]; };
      pix.addEventListener('pointerdown', (e) => { if (calc.pointer && calc.pointer('down', ...fbXY(e))) { down = true; try { pix.setPointerCapture(e.pointerId); } catch (x) { /* ok */ } e.preventDefault(); u.draw(); if (calc.running && !u.ticking) { u.ticking = true; requestAnimationFrame(pump); } } });
      pix.addEventListener('pointermove', (e) => { if (down && calc.pointer('move', ...fbXY(e))) u.draw(); });
      const up = (e) => { if (down) { down = false; calc.pointer('up', ...fbXY(e)); u.draw(); } };
      pix.addEventListener('pointerup', up); pix.addEventListener('pointercancel', up);
    }
    const pump = () => { if (!calc.tick) { u.ticking = false; return; } const more = calc.tick(); u.draw(); if (more) requestAnimationFrame(pump); else u.ticking = false; };
    u.press = (cmd) => {
      calc.press(cmd); u.draw();
      if (calc.running && !u.ticking) { u.ticking = true; requestAnimationFrame(pump); }
      if (calc.persist) { clearTimeout(u.saveT); u.saveT = setTimeout(() => calc.persist(), 700); }
    };
    u.restyle = () => { el.removeAttribute('style'); devStyleVars(el); u.draw(); };
    u.draw = () => {
      const dev = D, shift = u.shift;
      const $ = (s) => q(s);
      const cs = getComputedStyle(el);
      const expText = (d) => (d.expRaw !== undefined && d.expRaw !== null ? (d.expNeg ? '-' : '') + d.expRaw : d.exp === null || d.exp === undefined ? '' : String(d.exp));
      if (dev.screen === 'seg') {
        const d = calc.display();
        const ann = (d.ann || []).concat(shift === 'f' ? ['f'] : shift === 'g' ? ['g'] : shift ? ['2nd'] : []);
        if (d.textMode && dev.rpn) { d.text = keycodes(d, dev); d.exp = null; }
        $('#seg').innerHTML = LCD.seg7({ digits: dev.digits, text: d.off ? '' : d.text, neg: d.neg, ann, annList: dev.annList, triads: dev.triads, off: d.off, expField: dev.expField, expText: d.off ? '' : expText(d) });
      } else if (dev.screen === 'pixel') {
        calc.shift = shift === 'g' ? 'alpha' : shift ? '2nd' : null; calc.render();
        const cv = $('#pix'), ctx = cv.getContext('2d'), img = ctx.createImageData(dev.pw, dev.ph);
        if (dev.pw < 200 || dev.mono) {   // monochrome: ink pixels over the LCD colour
          const ink = cs.getPropertyValue('--lcdInk').trim() || '#1d2416', m = /^#?([0-9a-f]{6})$/i.exec(ink), n = m ? parseInt(m[1], 16) : 0x1d2416;
          for (let i = 0; i < calc.fb.length; i += 4) { const on = calc.fb[i + 3] > 0 && calc.fb[i] + calc.fb[i + 1] + calc.fb[i + 2] < 400; img.data[i] = n >> 16; img.data[i + 1] = (n >> 8) & 255; img.data[i + 2] = n & 255; img.data[i + 3] = on ? 235 : 14; }
        } else img.data.set(calc.fb);
        ctx.putImageData(img, 0, 0);
      } else if (dev.screen === 'dotsN') {
        const d = calc.display();
        const ink = cs.getPropertyValue('--lcdInk').trim() || '#1d2416';
        const rows = []; for (let r = 0; r < dev.rows; r++) rows.push({ text: d.off ? '' : (d.lines[r] || ''), align: 'left' });
        LCD.dots($('#dots'), { cols: dev.chars, lines: rows }, { on: ink, off: hexA(ink, 0.07) });
        const ann = d.off ? [] : (d.ann || []).concat(shift ? ['2nd'] : []);
        el.querySelectorAll('#anns span').forEach((s) => s.classList.toggle('on', ann.includes(s.dataset.a)));
        if (dev.softRow) el.querySelectorAll('.keys .soft').forEach((b, j) => { b.textContent = (d.soft && d.soft[j]) || ''; });
      } else if (dev.screen === 'dots2') {
        const d = calc.display();
        const ink = cs.getPropertyValue('--lcdInk').trim() || '#1d2416';
        LCD.dots($('#dots'), { cols: dev.chars, lines: d.off ? [{ text: '' }, { text: '' }] : [{ text: d.l1, align: d.textMode ? 'left' : 'right' }, { text: d.l2, align: d.textMode ? 'left' : 'right' }] }, { on: ink, off: hexA(ink, 0.07) });
        const ann = d.off ? [] : (d.ann || []).concat(shift === 'f' ? ['f'] : shift === 'g' ? ['g'] : []);
        el.querySelectorAll('#anns span').forEach((s) => s.classList.toggle('on', ann.includes(s.dataset.a)));
      } else if (dev.screen === 'dots4') {
        const d = calc.display();
        const ink = cs.getPropertyValue('--lcdInk').trim() || '#1d2416';
        LCD.dots($('#dots'), { cols: dev.chars, lines: d.off ? [{ text: '' }, { text: '' }, { text: '' }, { text: '' }] : d.lines, inv: d.off ? [] : d.inv }, { on: ink, off: hexA(ink, 0.07) });
        const ann = d.off ? [] : (d.ann || []).concat(shift ? ['2nd'] : []);
        el.querySelectorAll('#anns span').forEach((s) => s.classList.toggle('on', ann.includes(s.dataset.a)));
      } else if (dev.screen === 'mixed') {
        const d = calc.display();
        const ink = cs.getPropertyValue('--lcdInk').trim() || '#1d2416';
        LCD.dots($('#dots'), { cols: dev.chars, lines: [{ text: d.off ? '' : d.l1, align: 'left' }], inv: d.off ? [] : d.inv }, { on: ink, off: hexA(ink, 0.07) });
        const l2 = d.off ? { text: '', neg: false, exp: null } : d.l2;
        $('#seg').innerHTML = LCD.seg7({ digits: dev.digits, text: l2.text, neg: l2.neg, off: d.off, expField: true, expText: d.off ? '' : expText(l2) });
        const ann = d.off ? [] : (d.ann || []).concat(shift ? ['2nd'] : []);
        el.querySelectorAll('#anns span').forEach((s) => s.classList.toggle('on', ann.includes(s.dataset.a)));
      } else {
        const d = calc.display();
        const ink = cs.getPropertyValue('--lcdInk').trim() || '#1d2416';
        LCD.dots($('#dots'), { cols: dev.chars, lines: [{ text: d.l1, align: 'left' }, { text: d.l2, align: 'right' }], inv: d.inv, counter: d.counter },
          { on: ink, off: hexA(ink, 0.07) });
        el.querySelectorAll('#anns span').forEach((s) => s.classList.toggle('on', d.ann.includes(s.dataset.a)));
      }
      if (u.onChange) u.onChange();
    };
    u.draw();
    return u;
  }
  function keycodes(d, dev) {        // 15C-style program line: 001-42.21.11
    if (d.prgLine === undefined) return d.text.replace(/[^0-9 .-]/g, ' ');
    const line = String(d.prgLine).padStart(3, '0');
    if (!d.prgIns) return line + '-';
    const codes = {};
    let col = 0, row = 1;
    dev.keys.forEach((k, i) => {
      const r = Math.floor(i / 10) + 1; let c = (i % 10) + 1;
      if (r === 4 && c >= 6) c += 1;
      const code = /^[0-9]$/.test(k[1]) ? k[1] : String(r) + String(c % 10);
      codes[k[1]] = codes[k[1]] || code; if (k[4]) codes['f:' + k[4]] = '42.' + code; if (k[6]) codes['g:' + k[6]] = '43.' + code;
    });
    const look = (c) => codes[c] || codes['f:' + c] || codes['g:' + c] || '';
    const ins = d.prgIns, parts = [look(ins.op)];
    if (ins.arg) { const a = String(ins.arg); parts.push(a.startsWith('.') ? '48.' + a.slice(1) : look(a) || a); }
    return line + '-' + parts.filter(Boolean).join('.');
  }
  function hexA(c, a) {
    const m = /^#?([0-9a-f]{6})$/i.exec(c.trim());
    if (!m) return `rgba(0,0,0,${a})`;
    const n = parseInt(m[1], 16); return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`;
  }
  let U = null;      // the unit on the main stage
  function buildDevice(id) { U = makeUnit(id, $('#mount')); }
  function renderDevice() { if (U) U.restyle(); if (window.Museum && window.Museum.onTheme) window.Museum.onTheme(); }
  new ResizeObserver(() => { if (U) U.draw(); }).observe(document.getElementById('mount'));

  /* keyboard */
  const KEYMAP = {
    pro36: null,
    s30xa: { Escape: 'onc', '^': 'pow', '(': '(', ')': ')', s: 'sin', c: 'cos', t: 'tan', l: 'log', n: 'ln', p: 'pi', e: 'ee', r: 'sqrt', q: 'sq', '!': 'fact' },
    mv4: { Escape: 'clear', Backspace: 'del', Delete: 'del', ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down', '^': '^', '(': '(', ')': ')', ',': ',', s: 'sin', c: 'cos', t: 'tan', l: 'log', n: 'ln', p: 'pi', e: 'ee', r: 'sqrt', q: 'sq', '-': '−', '*': '×', '/': '÷', a: 'ans', m: 'mode', x: 'xv', '|': 'nd' },
    h15c: { Enter: 'enter', '+': 'add', '-': 'sub', '*': 'mul', '/': 'div', Backspace: 'back', e: 'eex', n: 'chs', s: 'swap', r: 'rdn', Escape: 'clx' },
    s30x2: { Escape: 'clear', Backspace: 'del', Delete: 'del', ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down', '^': '^', '(': '(', ')': ')', ',': ',', s: 'sin', c: 'cos', t: 'tan', l: 'log', n: 'ln', p: 'pi', e: 'ee', r: 'sqrt', q: 'sq', '-': '−', '*': '×', '/': '÷', a: 'ans', m: 'mode' },
    b8: { Escape: 'onc', Delete: 'onc', r: 'sqrt' }, sv8: { Escape: 'cec', Delete: 'onac', r: 'sqrt', Backspace: 'back' },
    c8: { Escape: 'c', Delete: 'ac', r: 'sqrt' }, d12: { Escape: 'ce', Delete: 'ac', r: 'sqrt', Backspace: 'back' },
    ex15: { Escape: 'clear', Backspace: 'back', ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down', p: 'pi', '(': '(', ')': ')', '^': '^', '-': '−', '*': '×', '/': '÷', '?': 'ps', '<': 'ineq', '>': 'ineq', u: 'unit', n: 'n', d: 'd', m: 'mode', f: 'fmode', r: 'sqrt', s: 'simp', i: 'int' }
  };
  for (const id of ['ba2', 'h10b', 'h17b', 'fc200']) KEYMAP[id] = { Escape: 'onc', Backspace: 'back', ArrowUp: 'up', ArrowDown: 'down', '(': '(', ')': ')', '^': 'pow' };
  KEYMAP.h12c = KEYMAP.h15c;
  KEYMAP.g84ce = { Enter: 'enter', Escape: 'clear', Backspace: 'del', Delete: 'del', ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down', '^': '^', '(': '(', ')': ')', ',': ',', x: 'xt', s: 'sin', c: 'cos', t: 'tan', l: 'log', n: 'ln', p: 'pi', q: 'sq', '{': '{', '}': '}', y: 'y=', w: 'window', g: 'graph', r: 'trace', z: 'zoom', m: 'mode', '=': 'enter' };
  KEYMAP.g84 = KEYMAP.g84ce; KEYMAP.g84evo = Object.assign({}, KEYMAP.g84ce, { h: 'home' });
  KEYMAP.pro36 = KEYMAP.mv4; KEYMAP.h35s = KEYMAP.h15c;
  for (const id of ['c991', 'c991ex', 'c115', 'c82', 'c5800', 'h300']) KEYMAP[id] = Object.assign({}, KEYMAP.mv4, { Escape: 'clear', x: 'xv' });
  for (const id of ['c82ms', 'h10']) KEYMAP[id] = Object.assign({}, KEYMAP.s30x2, { Escape: 'clear' });
  KEYMAP.c260 = Object.assign({}, KEYMAP.s30xa, { Escape: 'onc' });
  KEYMAP.cg50 = { Enter: 'exe', Escape: 'exit', Backspace: 'del', Delete: 'del', ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down', '^': '^', '(': '(', ')': ')', ',': ',', x: 'xt', s: 'sin', c: 'cos', t: 'tan', l: 'log', n: 'ln', p: 'pi', q: 'sq', m: 'menu', '=': 'exe' };
  KEYMAP.c9750 = KEYMAP.cg50;
  KEYMAP.ns = { Enter: 'enter', Escape: 'esc', Backspace: 'del', ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down', PageUp: 'pgprev', PageDown: 'pgnext', F1: 'menu', F2: 'doc', F3: 'var', F4: 'catalog', Home: 'home', F6: 'scratch' };
  KEYMAP.nscx = KEYMAP.nscas = KEYMAP.ns;
  KEYMAP.prime = Object.assign({}, KEYMAP.ns, { Escape: 'esc', F1: 'sk1', F2: 'sk2', F3: 'sk3', F4: 'sk4', F5: 'sk5', F6: 'sk6' });
  KEYMAP.hp50 = KEYMAP.hp48 = Object.assign({}, KEYMAP.ns, { Escape: 'cancel', Backspace: 'del', Delete: 'delr', F1: 'f1', F2: 'f2', F3: 'f3', F4: 'f4', F5: 'f5', F6: 'f6', PageDown: 'nxt', PageUp: 'prev', Home: 'home', End: 'endl' });
  KEYMAP.cp400 = Object.assign({}, KEYMAP.ns, { Escape: 'clear', F1: 'cpmenu', F2: 'cpset', F3: 'resize', F4: 'swap', F5: 'kbd', Tab: 'tab' });
  KEYMAP.t89 = KEYMAP.v200 = Object.assign({}, KEYMAP.ns, { Escape: 'esc', F1: 'f1', F2: 'f2', F3: 'f3', F4: 'f4', F5: 'f5', F6: 'f6', Home: 'home' });
  KEYMAP.h39 = Object.assign({}, KEYMAP.cg50, { h: 'home', m: 'optn' });
  function unitKey(u, e) {      // keyboard → calculator; returns true when used
    if (!u || e.ctrlKey || e.metaKey || e.altKey) return false;
    const dev = u.D, calc = u.calc;
    if (e.key === '@' || (e.shiftKey && e.code === 'Digit2')) { if (dev.shift) { u.shift = dev.shift === 'fg' ? (u.shift === 'f' ? false : 'f') : !u.shift; u.draw(); return true; } return false; }
    if (dev.shift === 'fg' && (e.key === '[' || e.key === ']')) { const w = e.key === '[' ? 'f' : 'g'; u.shift = u.shift === w ? false : w; u.draw(); return true; }
    if (calc.textMode && calc.textMode()) {
      const tk = e.key.length === 1 ? 'T:' + e.key : { Backspace: 'bksp', Delete: 'del', Tab: 'T:  ', Home: 'bol', End: 'eol', Enter: 'enter', Escape: 'clear', ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down' }[e.key];
      if (tk) { u.press(tk); return true; }
    }
    const id = u.id, map = KEYMAP[id] || {};
    let k = e.key, cmd = map[k];
    if (!cmd) {
      if (/^[0-9]$/.test(k)) cmd = k;
      else if (k === '.' || k === ',') cmd = '.';
      else if (k === '+') cmd = '+';
      else if (k === '-') cmd = '-';
      else if (k === '*' || (k === 'x' && !['mv4', 'pro36'].includes(id))) cmd = (dev.screen || '').startsWith('dots') || dev.screen === 'mixed' ? '×' : '*';
      else if (k === '/') cmd = '/';
      else if (k === 'Enter' || k === '=') cmd = '=';
      else if (k === '%') cmd = '%';
    }
    if (!cmd) return false;
    const btn = u.el.querySelector(`[data-cmd="${CSS.escape(cmd)}"]`);
    if (!btn && !['onc', 'on', 'ac'].includes(cmd) && !u.calc.ns && !u.calc.t89 && !u.calc.cp && !u.calc.rpl) return false;
    if (btn) { btn.classList.add('down'); setTimeout(() => btn.classList.remove('down'), 90); u.pressedEl = btn; setTimeout(() => { if (u.pressedEl === btn) { u.pressedEl = null; if (u.onChange) u.onChange(); } }, 120); }
    u.press(cmd);
    return true;
  }
  addEventListener('keydown', (e) => {
    if (window.Museum && window.Museum.hallOpen) return;
    if (e.target.closest && e.target.closest('select,input,textarea')) return;
    if (unitKey(U, e)) e.preventDefault();
  });
  addEventListener('pagehide', () => { if (U && U.calc.persist) U.calc.persist(); });

  /* ---------------- stage ---------------- */
  const catName = (c) => (CATS.find((x) => x[0] === c) || [, c])[1];
  function showExhibit(id) {
    const ex = CATALOG.find((x) => x.id === id) || CATALOG.find((x) => x.id === 'ti-15');
    S.exhibit = ex.id; hot?.snapshot(() => S);
    const D = ex.sim ? DEVICES[ex.sim] : null;
    const specs = [['Maker', ex.brand], ['Type', catName(ex.cat)], ['Display', ex.display], ['Firmware', ex.fw], ['Operating system', ex.os]]
      .map(([a, b]) => `<dt>${a}</dt><dd>${esc(b)}</dd>`).join('');
    let body;
    if (D) {
      body = `<p class="sub">Playing: <b>${esc(D.name)}</b> — ${esc(D.cls)}. An original design with original firmware written for this museum; not the maker\u2019s software.</p>
        <dl class="specs">${specs}</dl>
        <h3>What this simulator does</h3><ul>${D.does.map((d) => `<li>${esc(d)}</li>`).join('')}</ul>
        <p class="kbd">Keyboard: digits, + − * /, Enter for =, Esc to clear, Delete for all clear, r for √.</p>`;
      buildDevice(ex.sim);
    } else {
      U = null;
      const playable = CATALOG.filter((x) => x.sim);
      $('#mount').innerHTML = `<div class="placeholder"><div><b>Phase ${ex.phase}</b>${esc(PHASES[ex.phase - 1][0])}<br>Its simulator is scheduled for this phase.</div></div>`;
      body = `<p class="sub">${esc(ex.notes)}</p><dl class="specs">${specs}</dl>
        <span class="badge later">Simulator in Phase ${ex.phase}</span>
        <h3>Playable now</h3><div class="tryline">${playable.map((p) => `<button type="button" data-go="${p.id}">${esc(p.model)}</button>`).join('')}</div>`;
    }
    $('#plaque').innerHTML = `<h2>${esc(ex.model)}</h2><details class="desc"${S.descOpen ? ' open' : ''}><summary>About this calculator</summary>${body}
      <p class="note">${D ? 'Report any result that differs from the real calculator, with the keys you pressed.' : ''}</p></details>`;
    $('#plaque .desc').addEventListener('toggle', (e) => { S.descOpen = e.target.open; });
    if (D) { const k = $('#plaque .kbd'); if (k && D.skin === 'ex15') k.textContent = 'Keyboard: digits, + − * / ^ ( ), Enter for =, Esc for CLEAR, Backspace for DEL, arrows for menus, u / n / d for fractions, s for Simp, i for Int÷, r for √, p for π, m for MODE, f for FRAC, ? for problem solving.'; }
    document.querySelectorAll('.card').forEach((c) => c.setAttribute('aria-current', c.dataset.id === ex.id));
  }
  $('#plaque').addEventListener('click', (e) => { const b = e.target.closest('[data-go]'); if (b) location.hash = b.dataset.go; });

  /* ---------------- collection ---------------- */
  function renderFilters() {
    $('#cats').innerHTML = CATS.map(([v, l]) => `<button type="button" data-cat="${v}" aria-pressed="${S.cat === v}">${l}</button>`).join('');
    $('#brands').innerHTML = BRANDS.map(([v, l]) => `<button type="button" data-brand="${v}" aria-pressed="${S.brand === v}">${l}</button>`).join('');
  }
  function visible() {
    return CATALOG.filter((x) => (S.cat === 'all' || x.cat === S.cat) && (S.brand === 'all' || (S.brand === 'play' ? x.sim : x.brand === S.brand)));
  }
  function renderGrid() {
    const v = visible();
    $('#count').textContent = `${v.length} of ${CATALOG.length} models shown · ${CATALOG.filter((x) => x.sim).length} playable`;
    $('#grid').innerHTML = v.map((x) => `<button type="button" class="card" data-id="${x.id}" aria-current="${x.id === S.exhibit}">
      <span class="b">${esc(x.brand)} · ${esc(catName(x.cat))}</span><span class="m">${esc(x.model)}</span>
      <span class="d">${esc(x.fw)}</span>${x.sim ? '<span class="badge">Playable</span>' : `<span class="badge later">Phase ${x.phase}</span>`}</button>`).join('');
  }
  $('#cats').addEventListener('click', (e) => { const b = e.target.closest('[data-cat]'); if (b) { S.cat = b.dataset.cat; renderFilters(); renderGrid(); } });
  $('#brands').addEventListener('click', (e) => { const b = e.target.closest('[data-brand]'); if (b) { S.brand = b.dataset.brand; renderFilters(); renderGrid(); } });
  $('#grid').addEventListener('click', (e) => {
    const c = e.target.closest('.card'); if (!c) return;
    if (location.hash === '#' + c.dataset.id) showExhibit(c.dataset.id); else location.hash = c.dataset.id;
    document.getElementById('stage').scrollIntoView({ behavior: 'smooth', block: 'start' });
  });
  $('#phases').innerHTML = PHASES.map(([n, s], i) => `<li class="${i === 9 ? 'now' : ''}"><b>${i + 1}. ${n}</b>${s}</li>`).join('');

  addEventListener('claude:export', (e) => e.detail.setRows('#grid', CATALOG.map((x) => ({ Maker: x.brand, Model: x.model, Type: catName(x.cat), Display: x.display, Firmware: x.fw, 'Operating system': x.os, Notes: x.notes, Simulator: x.sim ? 'Playable' : 'Phase ' + x.phase }))));

  /* ---------------- controls ---------------- */
  function step(d) {
    const v = visible(); if (!v.length) return;
    const i = v.findIndex((x) => x.id === S.exhibit);
    const nx = v[(i < 0 ? 0 : i + d + v.length) % v.length];
    location.hash = nx.id;
  }
  $('#prev').addEventListener('click', () => step(-1));
  $('#next').addEventListener('click', () => step(1));
  $('#theme').innerHTML = THEMES.map((t) => `<option value="${t.id}">${esc(t.name)}</option>`).join('');
  $('#theme').addEventListener('change', (e) => { S.theme = e.target.value; store.set('theme', S.theme); applyTheme(); hot?.snapshot(() => S); });
  $('#match').addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    S.match = b.dataset.m === '1'; store.set('match', S.match);
    $('#match').querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', x === b));
    renderDevice(); hot?.snapshot(() => S);
  });
  new MutationObserver(applyTheme).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', applyTheme);

  window.Museum = Object.assign(window.Museum || {}, { makeUnit, unitKey, catName, PHASES, esc, stageUnit: () => U });
  async function enterHall(auto) {
    const b = $('#hallBtn'); b.disabled = true; const t = b.textContent; b.textContent = 'Opening hall…';
    try { const m = await import('./hall.js'); await m.openHall(); }
    catch (err) {
      console.error(err);
      const h = $('#hall'); if (h) h.hidden = true; window.Museum.hallOpen = false; document.documentElement.style.overflow = '';
      if (!auto) alert('The 3D hall could not start: ' + (err && err.message ? err.message : err));
    }
    finally { b.disabled = false; b.textContent = t; }
  }
  $('#hallBtn').addEventListener('click', () => enterHall(false));
  /* ---------------- gamepad on the 2D page ---------------- */
  const pad = { prev: [], navT: 0, cur: null, on: false, hintT: 0 };
  const padKeys = () => (U ? [...U.el.querySelectorAll('button')].filter((x) => x.getBoundingClientRect().width > 0) : []);
  function padFocus(btn) {
    if (pad.cur) pad.cur.classList.remove('padfocus');
    pad.cur = btn || null;
    if (btn) { btn.classList.add('padfocus'); const r = btn.getBoundingClientRect(); if (r.top < 70 || r.bottom > innerHeight - 10) btn.scrollIntoView({ block: 'center', behavior: 'smooth' }); }
  }
  const padDefault = () => { const bs = padKeys(); return bs.find((x) => ['enter', '=', 'exe'].includes(x.dataset.cmd)) || bs[Math.floor(bs.length / 2)]; };
  function padMove(dx, dy) {
    if (!pad.cur) return padFocus(padDefault());
    const c = pad.cur.getBoundingClientRect(), cx = c.left + c.width / 2, cy = c.top + c.height / 2;
    let best = null, bs = Infinity;
    for (const x of padKeys()) {
      if (x === pad.cur) continue;
      const r = x.getBoundingClientRect(), ex = r.left + r.width / 2 - cx, ey = r.top + r.height / 2 - cy, along = ex * dx + ey * dy, across = Math.abs(ex * dy - ey * dx);
      if (along < 4) continue;
      const sc = along + across * 2.2; if (sc < bs) { bs = sc; best = x; }
    }
    if (best) padFocus(best);
  }
  function padPress(btn) { if (!btn || !U) return; btn.classList.add('down'); setTimeout(() => btn.classList.remove('down'), 110); U.click(btn); }
  function padFind(cmds) { const bs = padKeys(); for (const c of cmds) { const x = bs.find((y) => y.dataset.cmd === c); if (x) return x; } return null; }
  let padLast = performance.now();
  function padLoop(now) {
    requestAnimationFrame(padLoop);
    const dt = Math.min(0.1, (now - padLast) / 1000); padLast = now;
    const gp = navigator.getGamepads ? [...navigator.getGamepads()].filter(Boolean)[0] : null;
    if (!gp) { if (pad.on) { pad.on = false; padFocus(null); $('#padHint').hidden = true; } return; }
    const btns = gp.buttons.map((x) => x.pressed), down = (i) => btns[i] && !pad.prev[i];
    if (window.Museum.hallOpen) { pad.prev = btns; return; }
    const ax = gp.axes.map((v) => (Math.abs(v) < 0.2 ? 0 : v));
    const any = btns.some(Boolean) || ax.some((v) => Math.abs(v) > 0.5);
    if (!pad.on && !any) { pad.prev = btns; return; }
    if (!pad.on) { pad.on = true; $('#padHint').hidden = false; clearTimeout(pad.hintT); pad.hintT = setTimeout(() => { $('#padHint').hidden = true; }, 9000); }
    if (pad.cur && !pad.cur.isConnected) pad.cur = null;
    if (U && !pad.cur) padFocus(padDefault());
    let nx = 0, ny = 0;
    if (down(12)) ny = -1; else if (down(13)) ny = 1; else if (down(14)) nx = -1; else if (down(15)) nx = 1;
    pad.navT -= dt;
    if (!nx && !ny && (Math.abs(ax[0]) > 0.6 || Math.abs(ax[1]) > 0.6) && pad.navT <= 0) { if (Math.abs(ax[0]) > Math.abs(ax[1])) nx = Math.sign(ax[0]); else ny = Math.sign(ax[1]); pad.navT = 0.17; }
    if (Math.abs(ax[0]) < 0.3 && Math.abs(ax[1]) < 0.3) pad.navT = 0;
    if (nx || ny) padMove(nx, ny);
    if (down(0)) padPress(pad.cur);
    if (down(1)) padPress(padFind(['exit', 'clear', 'clx', 'ac', 'onc', 'cec', 'c', 'ce', 'back', 'onac']));
    if (down(2)) padPress(padFind(['2nd', 'f']));
    if (down(3)) padPress(padFind(['g']));
    if (down(4)) step(-1);
    if (down(5)) step(1);
    if (down(8)) { const d = $('#plaque .desc'); if (d) d.open = !d.open; }
    if (down(9)) enterHall(false);
    if (ax[3]) scrollBy(0, ax[3] * 900 * dt);
    pad.prev = btns;
  }
  requestAnimationFrame(padLoop);
  addEventListener('gamepadconnected', () => { $('#padHint').hidden = false; clearTimeout(pad.hintT); pad.hintT = setTimeout(() => { $('#padHint').hidden = true; }, 9000); });
  function start(saved) {
    S = Object.assign(S, saved || {});
    if (!THEMES.find((t) => t.id === S.theme)) S.theme = 'museum';
    $('#theme').value = S.theme;
    $('#match').querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', (x.dataset.m === '1') === !!S.match));
    renderFilters(); renderGrid();
    const h = location.hash.slice(1);
    showExhibit(CATALOG.some((x) => x.id === h) ? h : S.exhibit);
    applyTheme();
  }
  addEventListener('hashchange', () => { const h = location.hash.slice(1); if (CATALOG.some((x) => x.id === h)) showExhibit(h); });
  hot?.ready ? hot.ready((d) => { start(d); enterHall(true); }) : (start(hot?.data), enterHall(true));
}
