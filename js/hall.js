/* The 3D hall: every exhibit on its own desk. Each playable calculator is a real
   working unit (the same firmware as the main page) whose face is painted from its
   live DOM onto a texture, so keys, labels, styles and the display all match.
   Walk with WASD/arrows + mouse, touch, or a gamepad; pick a calculator up and use it. */
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { seeded, deskStyle, makeDesk, dressDesk, rugFor, lectern } from './hall-desks.js';

const M = window.Museum;
const PX = 0.00027;                 // metres per CSS pixel of the 2D calculator
const EYE = 1.6, REACH = 2.4, DESK_H = 0.75;
const $ = (s) => document.querySelector(s);

let H = null;                       // hall state once built

/* ---------------- painting a calculator face from its DOM ---------------- */
const colorList = (s) => s.match(/rgba?\([^)]+\)/g) || [];
const alphaOf = (c) => { const m = /rgba\([^)]*,\s*([\d.]+)\)/.exec(c || ''); return c === 'transparent' ? 0 : m ? +m[1] : 1; };
function radii(cs, w, h) {
  return ['borderTopLeftRadius', 'borderTopRightRadius', 'borderBottomRightRadius', 'borderBottomLeftRadius'].map((k) => {
    const v = (cs[k] || '0').split(' ')[0];
    return Math.max(0, Math.min(v.endsWith('%') ? parseFloat(v) / 100 * Math.min(w, h) : parseFloat(v) || 0, w / 2, h / 2));
  });
}
function rr(ctx, x, y, w, h, r) { ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(x, y, Math.max(0, w), Math.max(0, h), r); else ctx.rect(x, y, w, h); }
function shadowOf(cs) {
  if (!cs.boxShadow || cs.boxShadow === 'none') return null;
  const first = cs.boxShadow.split(/,(?![^(]*\))/)[0];
  if (/inset/.test(first)) return null;
  const col = (first.match(/rgba?\([^)]+\)/) || ['rgba(0,0,0,0.3)'])[0];
  const n = first.replace(/rgba?\([^)]+\)/, '').trim().split(/\s+/).map(parseFloat);
  return { col, x: n[0] || 0, y: n[1] || 0, blur: n[2] || 0 };
}
function drawText(ctx, node, cs, a) {
  const range = document.createRange(); range.selectNodeContents(node);
  const rects = [...range.getClientRects()].filter((r) => r.width > 0);
  if (!rects.length) return;
  let t = node.textContent.replace(/\s+/g, ' ').trim();
  if (cs.textTransform === 'uppercase') t = t.toUpperCase();
  ctx.globalAlpha = a; ctx.fillStyle = cs.color;
  ctx.font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
  try { ctx.letterSpacing = cs.letterSpacing === 'normal' ? '0px' : cs.letterSpacing; } catch (e) { /* older canvas */ }
  ctx.textBaseline = 'middle';
  if (rects.length === 1) { const r = rects[0]; ctx.fillText(t, r.left, r.top + r.height / 2, r.width + 2); return; }
  const words = t.split(' '); let wi = 0;
  for (const r of rects) {
    let line = '';
    while (wi < words.length) { const next = line ? line + ' ' + words[wi] : words[wi]; if (ctx.measureText(next).width > r.width + 2 && line) break; line = next; wi++; }
    ctx.fillText(line, r.left, r.top + r.height / 2);
  }
}
function drawSvg(ctx, svg, r, u, idx) {
  const cache = u.svgCache || (u.svgCache = []);
  const c = cache[idx] || (cache[idx] = {});
  const key = svg.outerHTML + '|' + getComputedStyle(u.el).getPropertyValue('--lcdInk');
  if (c.key !== key) {
    c.key = key;
    const clone = svg.cloneNode(true), src = svg.querySelectorAll('*'), dst = clone.querySelectorAll('*');
    const style = (s, d, n) => {
      d.setAttribute('fill', s.fill); d.setAttribute('stroke', s.stroke); d.setAttribute('opacity', s.opacity);
      if (s.fillOpacity) d.setAttribute('fill-opacity', s.fillOpacity);
      if (s.strokeWidth && s.stroke !== 'none') d.setAttribute('stroke-width', s.strokeWidth);
      if (n.tagName.toLowerCase() === 'text') { d.setAttribute('font-family', s.fontFamily); d.setAttribute('font-size', s.fontSize); d.setAttribute('font-weight', s.fontWeight); }
      if (s.display === 'none' || s.visibility === 'hidden') d.setAttribute('visibility', 'hidden');
    };
    style(getComputedStyle(svg), clone, svg);
    src.forEach((n, i) => style(getComputedStyle(n), dst[i], n));
    clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
    clone.setAttribute('width', r.width); clone.setAttribute('height', r.height);
    const img = new Image();
    img.onload = () => { if (c.key === key) { c.img = img; u.dirty = true; } };
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(new XMLSerializer().serializeToString(clone));
  }
  if (c.img) ctx.drawImage(c.img, r.left, r.top, r.width, r.height);
}
function paintEl(ctx, el, alpha, u, st) {
  const cs = getComputedStyle(el);
  if (cs.display === 'none' || cs.visibility === 'hidden') return;
  const a = alpha * parseFloat(cs.opacity || 1);
  if (a <= 0.01) return;
  const r = el.getBoundingClientRect();
  ctx.globalAlpha = a;
  const rad = radii(cs, r.width, r.height);
  const bgc = cs.backgroundColor, bgi = cs.backgroundImage;
  let grad = null;
  if (bgi && bgi !== 'none' && /gradient/.test(bgi)) {
    const cols = colorList(bgi);
    if (cols.length) {
      const horiz = /to right|90deg/.test(bgi);
      grad = horiz ? ctx.createLinearGradient(r.left, 0, r.right, 0) : ctx.createLinearGradient(0, r.top, 0, r.bottom);
      cols.forEach((c, i) => grad.addColorStop(cols.length === 1 ? 0 : i / (cols.length - 1), c));
    }
  }
  const hasBg = alphaOf(bgc) > 0;
  if ((grad || hasBg) && r.width > 0 && r.height > 0) {
    const sh = shadowOf(cs);
    ctx.save();
    if (sh) { ctx.shadowColor = sh.col; ctx.shadowOffsetX = sh.x * st.sc; ctx.shadowOffsetY = sh.y * st.sc; ctx.shadowBlur = sh.blur * st.sc; }
    ctx.fillStyle = hasBg ? bgc : grad; rr(ctx, r.left, r.top, r.width, r.height, rad); ctx.fill();
    if (hasBg && grad) { ctx.shadowColor = 'transparent'; ctx.fillStyle = grad; ctx.fill(); }
    ctx.restore(); ctx.globalAlpha = a;
  }
  const bw = parseFloat(cs.borderTopWidth) || 0;
  if (bw > 0 && cs.borderTopStyle !== 'none' && alphaOf(cs.borderTopColor) > 0) {
    ctx.strokeStyle = cs.borderTopColor; ctx.lineWidth = bw;
    rr(ctx, r.left + bw / 2, r.top + bw / 2, r.width - bw, r.height - bw, rad.map((x) => Math.max(0, x - bw / 2))); ctx.stroke();
  }
  const tag = el.tagName.toLowerCase();
  if (tag === 'canvas') {
    if (el.width && el.height && r.width && r.height) { ctx.imageSmoothingEnabled = !el.classList.contains('pix'); ctx.drawImage(el, r.left, r.top, r.width, r.height); ctx.imageSmoothingEnabled = true; }
    return;
  }
  if (tag === 'svg') { drawSvg(ctx, el, r, u, st.svg++); return; }
  for (const n of el.childNodes) {
    if (n.nodeType === 3) { if (n.textContent.trim()) drawText(ctx, n, cs, a); }
    else if (n.nodeType === 1) paintEl(ctx, n, a, u, st);
  }
}
function paintUnit(u) {
  const f = u.face, R = u.el.getBoundingClientRect(), sc = f.sc;
  const W = Math.max(2, Math.ceil(R.width * sc)), Hh = Math.max(2, Math.ceil(R.height * sc));
  if (f.canvas.width !== W || f.canvas.height !== Hh) { f.canvas.width = W; f.canvas.height = Hh; if (f.tex) { f.tex.dispose(); f.mesh.material.map = f.tex = makeTex(f.canvas); f.mesh.material.needsUpdate = true; } }
  const ctx = f.ctx;
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1; ctx.clearRect(0, 0, W, Hh);
  ctx.setTransform(sc, 0, 0, sc, -R.left * sc, -R.top * sc);
  paintEl(ctx, u.el, 1, u, { sc, svg: 0 });
  ctx.globalAlpha = 1;
  const mark = (b, fill, stroke) => { if (!b || !b.isConnected) return; const r = b.getBoundingClientRect(), cs = getComputedStyle(b); rr(ctx, r.left, r.top, r.width, r.height, radii(cs, r.width, r.height)); if (fill) { ctx.fillStyle = fill; ctx.fill(); } if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = 3; ctx.stroke(); } };
  mark(u.pressedEl, 'rgba(0,0,0,0.3)');
  if (u.cursorEl) mark(u.cursorEl, 'rgba(255,213,74,0.18)', '#ffd54a');
  if (f.tex) f.tex.needsUpdate = true;
  u.dirty = false;
}
function makeTex(canvas) {
  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = H ? H.renderer.capabilities.getMaxAnisotropy() : 4;
  t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true;
  return t;
}
function buttonAt(u, cx, cy) {
  for (const b of u.el.querySelectorAll('button')) { const r = b.getBoundingClientRect(); if (cx >= r.left && cx <= r.right && cy >= r.top && cy <= r.bottom && r.width) return b; }
  return null;
}
function uvToClient(u, uv) { const R = u.el.getBoundingClientRect(); return [R.left + uv.x * R.width, R.top + (1 - uv.y) * R.height]; }
function bodyColor(el) {
  const cs = getComputedStyle(el);
  if (alphaOf(cs.backgroundColor) > 0) return cs.backgroundColor;
  const c = colorList(cs.backgroundImage); return c[0] || '#333';
}

/* ---------------- canvas helpers for signs and materials ---------------- */
function textCanvas(w, h, paint) { const c = document.createElement('canvas'); c.width = w; c.height = h; paint(c.getContext('2d'), w, h); return c; }
function texFrom(canvas, repeat) { const t = new THREE.CanvasTexture(canvas); t.colorSpace = THREE.SRGBColorSpace; if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat[0], repeat[1]); } t.anisotropy = 8; return t; }
function woodCanvas(base, dark) {
  return textCanvas(512, 512, (g, w, h) => {
    g.fillStyle = base; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 8; i++) {
      const y = i * h / 8;
      g.fillStyle = `rgba(0,0,0,${0.04 + (i % 3) * 0.03})`; g.fillRect(0, y, w, h / 8);
      g.fillStyle = dark; g.fillRect(0, y, w, 2);
      g.fillRect(((i * 197) % w), y, 2, h / 8);
      for (let k = 0; k < 40; k++) { g.fillStyle = `rgba(60,30,10,${Math.random() * 0.06})`; g.fillRect(Math.random() * w, y + Math.random() * h / 8, 40 + Math.random() * 120, 1); }
    }
  });
}
function plateCanvas(ex, playable) {
  return textCanvas(1024, 256, (g, w, h) => {
    g.fillStyle = '#f4efe4'; g.fillRect(0, 0, w, h);
    g.fillStyle = playable ? '#2346d8' : '#8a8f99'; g.fillRect(0, 0, 18, h);
    g.fillStyle = '#16171a'; g.font = '700 66px system-ui, sans-serif'; g.textBaseline = 'top';
    let t = ex.model; while (g.measureText(t).width > w - 70 && t.length > 4) t = t.slice(0, -2) + '…'; g.fillText(t, 44, 36);
    g.font = '500 40px system-ui, sans-serif'; g.fillStyle = '#4a4d55';
    g.fillText(`${ex.brand} · ${M.catName(ex.cat)}`, 44, 126);
    g.font = '700 38px system-ui, sans-serif'; g.fillStyle = playable ? '#1f7a43' : '#8a5a00';
    g.fillText(playable ? 'Playable: pick it up' : `Simulator coming in Phase ${ex.phase}`, 44, 184);
  });
}
function bannerCanvas(title, sub) {
  return textCanvas(1024, 220, (g, w, h) => {
    g.fillStyle = '#1b2a5c'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#f2c94c'; g.fillRect(0, h - 14, w, 14);
    g.fillStyle = '#fff'; g.font = '800 86px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(title, w / 2, 86);
    g.font = '500 36px system-ui, sans-serif'; g.fillStyle = '#c9d3f5'; g.fillText(sub, w / 2, 160);
  });
}

/* ---------------- building the hall ---------------- */
async function build() {
  const canvas = $('#hallCanvas');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#d9d2c4'); scene.fog = new THREE.Fog('#d9d2c4', 18, 42);
  const camera = new THREE.PerspectiveCamera(62, 1, 0.02, 80); camera.rotation.order = 'YXZ';
  H = { renderer, scene, camera, units: [], pickables: [], desks: [], keys: new Set(), mode: 'walk', held: null, anim: null, zoom: 1, tilt: [0, 0], pad: { prev: [], navT: 0 }, touch: { stick: null, look: null }, last: performance.now(), raf: 0 };

  // exhibits grouped by type
  const order = ['basic', 'scientific', 'financial', 'graphing'];
  const titles = { basic: ['Basic & elementary', 'Four-function, desk and classroom'], scientific: ['Scientific', 'TI, Casio and HP scientific and RPN'], financial: ['Financial', 'TVM, cash flows, bonds, depreciation'], graphing: ['Graphing', 'TI-84 family, Python, CAS and more'] };
  const exhibits = order.flatMap((c) => CATALOG.filter((x) => x.cat === c)).concat(CATALOG.filter((x) => !order.includes(x.cat)));
  const COLS = 6, DX = 2.2, DZ = 2.7;
  let row = 0, z0 = 0; const places = [];
  for (const cat of order.concat([...new Set(exhibits.map((x) => x.cat))].filter((c) => !order.includes(c)))) {
    const list = exhibits.filter((x) => x.cat === cat); if (!list.length) continue;
    const rows = Math.ceil(list.length / COLS);
    places.push({ banner: cat, z: -(row * DZ) - 0.2 });
    list.forEach((ex, i) => { const r = row + Math.floor(i / COLS), c = i % COLS, n = Math.min(COLS, list.length - Math.floor(i / COLS) * COLS); places.push({ ex, x: (c - (n - 1) / 2) * DX, z: -(r * DZ) - 1.4 }); });
    row += rows + 0.75;
  }
  void z0;
  const depth = row * DZ + 2, width = COLS * DX + 3;
  H.bounds = { x0: -width / 2 + 0.4, x1: width / 2 - 0.4, z0: -depth + 0.4, z1: 5.6 };

  // room
  const floorTex = texFrom(woodCanvas('#a87a4f', 'rgba(70,40,15,.55)'), [width / 2, (depth + 6) / 2]);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(width, depth + 6), new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.75 }));
  floor.rotation.x = -Math.PI / 2; floor.position.set(0, 0, (6 - depth) / 2); floor.receiveShadow = true; scene.add(floor);
  const wallMat = new THREE.MeshStandardMaterial({ color: '#ece6da', roughness: 0.95 });
  const wallH = 4.2, cz = (6 - depth) / 2, L = depth + 6;
  const wall = (w, x, z, ry) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, wallH), wallMat); m.position.set(x, wallH / 2, z); m.rotation.y = ry; m.receiveShadow = true; scene.add(m); };
  wall(width, 0, cz - L / 2, 0); wall(width, 0, cz + L / 2, Math.PI); wall(L, -width / 2, cz, Math.PI / 2); wall(L, width / 2, cz, -Math.PI / 2);
  const skirting = new THREE.MeshStandardMaterial({ color: '#3a3f4a' });
  for (const [w, x, z, ry] of [[width, 0, cz - L / 2 + 0.01, 0], [L, -width / 2 + 0.01, cz, Math.PI / 2], [L, width / 2 - 0.01, cz, -Math.PI / 2]]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, 0.14), skirting); m.position.set(x, 0.07, z); m.rotation.y = ry; scene.add(m); }
  const ceil = new THREE.Mesh(new THREE.PlaneGeometry(width, L), new THREE.MeshBasicMaterial({ color: '#e6e0d4' }));
  ceil.rotation.x = Math.PI / 2; ceil.position.set(0, wallH, cz); scene.add(ceil);
  const panelMat = new THREE.MeshBasicMaterial({ color: '#fffaf0' });
  for (let z = 4; z > -depth; z -= 3.2) for (const x of [-width / 4, width / 4]) { const p = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 0.5), panelMat); p.rotation.x = Math.PI / 2; p.position.set(x, wallH - 0.01, z); scene.add(p); }
  // title on the entrance wall facing in
  const title = new THREE.Mesh(new THREE.PlaneGeometry(6, 1.3), new THREE.MeshBasicMaterial({ map: texFrom(bannerCanvas('Calculator museum', 'Walk up to a desk, pick up a calculator and use it')) }));
  title.position.set(0, 2.9, cz - L / 2 + 0.02); scene.add(title);

  // lights
  scene.add(new THREE.HemisphereLight('#fffaf0', '#8c7a62', 1.25));
  const sun = new THREE.DirectionalLight('#fff3df', 1.6);
  sun.position.set(4, 9, 3); sun.target.position.set(0, 0, cz);
  sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -width / 2 - 2, right: width / 2 + 2, top: L / 2 + 2, bottom: -L / 2 - 2, near: 0.5, far: 40 });
  sun.shadow.bias = -0.0006; scene.add(sun, sun.target);

  // desks
  const legMat = new THREE.MeshStandardMaterial({ color: '#2b2d31', roughness: 0.4, metalness: 0.5 });
  const plateGeo = new THREE.PlaneGeometry(0.42, 0.105);
  const coverMat = new THREE.MeshStandardMaterial({ color: '#7d828c', roughness: 0.9 });
  const stage = $('#hallStage');
  let done = 0; const total = places.filter((p) => p.ex).length;
  for (const p of places) {
    if (p.banner) {
      const [t, s] = titles[p.banner] || [p.banner, ''];
      const b = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 0.9), new THREE.MeshBasicMaterial({ map: texFrom(bannerCanvas(t, s)) }));
      b.position.set(0, 3.15, p.z); scene.add(b);
      continue;
    }
    const rng = seeded(p.ex.id), Dk = makeDesk(deskStyle(p.ex, rng), rng);
    const desk = Dk.g; desk.position.set(p.x, 0, p.z); desk.rotation.y = (rng() - 0.5) * 0.08;
    dressDesk(Dk, rng);
    if (rng() < 0.4) desk.add(rugFor(rng, p.ex.cat));
    const playable = !!(p.ex.sim && DEVICES[p.ex.sim]);
    const plateMat = new THREE.MeshStandardMaterial({ map: texFrom(plateCanvas(p.ex, playable)), roughness: 0.6 });
    if (Dk.plate === 'lectern') { const l = lectern(plateMat); l.position.set(0, 0, Dk.hz + 0.2); desk.add(l); Dk.hz += 0.22; }
    else {
      const plate = new THREE.Mesh(plateGeo, plateMat); plate.position.set(0, Dk.top + 0.035, Dk.front - 0.06); plate.rotation.x = -Math.PI / 3.2; desk.add(plate);
      const pb = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.07, 0.03), legMat); pb.position.set(0, Dk.top + 0.025, Dk.front - 0.045); pb.rotation.x = -Math.PI / 3.2 + Math.PI / 2; desk.add(pb);
    }
    desk.traverse((o) => { if (o.isMesh && o.material && !o.material.transparent && o.geometry.type !== 'PlaneGeometry') { o.castShadow = true; o.receiveShadow = true; } });
    scene.add(desk); desk.updateMatrixWorld(true);
    H.desks.push({ x: p.x, z: p.z, hx: Dk.hx, hz: Dk.hz, style: Dk.style, id: p.ex.id });
    // where the calculator sits, in world space
    const seat = new THREE.Vector3(Dk.calc[0], Dk.top, Dk.calc[1]).applyMatrix4(desk.matrixWorld);
    if (!playable) {
      const cover = new THREE.Mesh(new RoundedBoxGeometry(0.1, 0.03, 0.19, 3, 0.008), coverMat);
      cover.position.copy(seat).add(new THREE.Vector3(0, 0.015, 0)); cover.rotation.y = desk.rotation.y; cover.castShadow = true; scene.add(cover);
      continue;
    }
    const slot = document.createElement('div'); slot.className = 'slot'; stage.appendChild(slot);
    const u = M.makeUnit(p.ex.sim, slot);
    u.ex = p.ex; u.face = { sc: 1.3, canvas: document.createElement('canvas') }; u.face.ctx = u.face.canvas.getContext('2d');
    u.onChange = () => { u.dirty = true; };
    const R = u.el.getBoundingClientRect(), w = R.width * PX, h = R.height * PX, d = 0.017;
    const group = new THREE.Group();
    const body = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 3, Math.min(0.007, w * 0.08)), new THREE.MeshStandardMaterial({ color: new THREE.Color(bodyColor(u.el)), roughness: 0.5, metalness: 0.05 }));
    body.castShadow = true; body.receiveShadow = true;
    paintUnit(u);
    u.face.tex = makeTex(u.face.canvas);
    const face = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: u.face.tex, transparent: true, alphaTest: 0.4, roughness: 0.42, metalness: 0 }));
    face.position.z = d / 2 + 0.0004; u.face.mesh = face;
    group.add(body, face);
    if (Dk.tilt) {       // lies on the tilted drafting board
      const t = Dk.tilt, n = new THREE.Vector3(0, Math.cos(t), Math.sin(t));
      group.rotation.set(-Math.PI / 2 + t, desk.rotation.y, 0, 'YXZ');
      group.position.copy(new THREE.Vector3(Dk.calc[0], Dk.top, Dk.calc[1]).add(n.multiplyScalar(Dk.boardT / 2 + d / 2 + 0.001)).applyMatrix4(desk.matrixWorld));
    } else {
      const TILT = 0.5;   // display stand: the face leans back toward the visitor
      group.rotation.set(-Math.PI / 2 + TILT, desk.rotation.y, 0, 'YXZ');
      const back = new THREE.Vector3(0, 0, -1).applyAxisAngle(new THREE.Vector3(0, 1, 0), desk.rotation.y);
      group.position.copy(seat).add(new THREE.Vector3(0, (h / 2) * Math.sin(TILT) + (d / 2) * Math.cos(TILT) + 0.004, 0));
      const stand = new THREE.Mesh(new THREE.BoxGeometry(w * 0.7, (h / 2) * Math.sin(TILT) * 1.6, 0.03), legMat);
      stand.position.copy(seat).add(new THREE.Vector3(0, (h / 2) * Math.sin(TILT) * 0.8, 0)).add(back.multiplyScalar((h / 2) * Math.cos(TILT) * 0.55));
      stand.rotation.y = desk.rotation.y; stand.castShadow = true; scene.add(stand);
    }
    scene.add(group);
    u.group = group; u.size = [w, h, d]; u.home = { pos: group.position.clone(), quat: group.quaternion.clone() };
    body.userData.unit = face.userData.unit = u; face.userData.face = true;
    H.pickables.push(body, face); H.units.push(u);
    done++;
    if (done % 4 === 0) { $('#hallLoading').textContent = `Setting up the hall… ${done} of ${total} calculators`; await new Promise((r) => setTimeout(r, 0)); }
  }
  H.start = { x: 0, z: 4.2 };
  H.pos = new THREE.Vector3(H.start.x, EYE, H.start.z); H.yaw = 0; H.pitch = -0.12;
  M.onTheme = () => { if (!H) return; for (const u of H.units) { u.restyle(); u.group.children[0].material.color.set(bodyColor(u.el)); u.dirty = true; } };
  bindInput();
}

/* ---------------- input ---------------- */
function bindInput() {
  const canvas = $('#hallCanvas');
  addEventListener('resize', resize);
  $('#hallExit').addEventListener('click', closeHall);
  $('#hallDrop').addEventListener('click', putDown);
  $('#hallTouchPick').addEventListener('click', () => { if (H.aim) pickUp(H.aim.u); });
  document.addEventListener('pointerlockchange', () => { H.locked = document.pointerLockElement === canvas; updateHud(); });
  addEventListener('keydown', (e) => {
    if (!M.hallOpen) return;
    if (H.mode === 'held') {
      if (e.key === 'Tab') { e.preventDefault(); putDown(); return; }
      if (H.anim) return;
      if (M.unitKey(H.held, e)) { e.preventDefault(); H.usingPad = false; }
      return;
    }
    const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    if (['w', 'a', 's', 'd', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Shift', ' '].includes(k)) { H.keys.add(k); e.preventDefault(); }
    if (k === 'e' && H.aim) pickUp(H.aim.u);
    H.usingPad = false; updateHud();
  }, true);
  addEventListener('keyup', (e) => { const k = e.key.length === 1 ? e.key.toLowerCase() : e.key; H.keys.delete(k); });
  addEventListener('blur', () => H.keys.clear());
  canvas.addEventListener('mousemove', (e) => {
    if (H.mode === 'walk' && H.locked) { H.yaw -= e.movementX * 0.0022; H.pitch = Math.max(-1.45, Math.min(1.45, H.pitch - e.movementY * 0.0022)); }
    if (H.mode === 'held' && !H.anim) { const hit = rayFace(e.clientX, e.clientY); const b = hit ? buttonAt(hit.u, ...uvToClient(hit.u, hit.uv)) : null; if (b !== H.held.cursorEl) { H.held.cursorEl = b; H.held.dirty = true; } canvas.style.cursor = b ? 'pointer' : 'default'; }
  });
  canvas.addEventListener('wheel', (e) => { if (H.mode === 'held') { e.preventDefault(); H.zoom = Math.max(0.55, Math.min(1.8, H.zoom * (e.deltaY > 0 ? 0.92 : 1.08))); } }, { passive: false });
  // pointer: mouse clicks, touch walking/looking/tapping
  canvas.addEventListener('pointerdown', (e) => {
    H.usingTouch = e.pointerType === 'touch'; H.usingPad = false; updateHud();
    if (e.pointerType === 'mouse') {
      if (e.button !== 0) return;
      if (H.mode === 'held') { if (!H.anim) { const hit = rayFace(e.clientX, e.clientY); if (hit) pressAt(hit.u, hit.uv); } return; }
      if (!H.locked) { canvas.requestPointerLock && canvas.requestPointerLock(); return; }
      if (H.aim && H.aim.uv) pressAt(H.aim.u, H.aim.uv);
      return;
    }
    canvas.setPointerCapture(e.pointerId);
    const t = H.touch, info = { id: e.pointerId, x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, t: performance.now() };
    if (H.mode === 'walk' && e.clientX < innerWidth * 0.4 && e.clientY > innerHeight * 0.45 && !t.stick) { t.stick = info; t.stick.cx = e.clientX; t.stick.cy = e.clientY; const s = $('#hallStick'); s.hidden = false; s.style.left = (e.clientX - 60) + 'px'; s.style.top = (e.clientY - 60) + 'px'; s.style.bottom = 'auto'; }
    else if (!t.look) t.look = info;
  });
  canvas.addEventListener('pointermove', (e) => {
    const t = H.touch;
    if (t.stick && e.pointerId === t.stick.id) { t.stick.x = e.clientX; t.stick.y = e.clientY; const dx = Math.max(-50, Math.min(50, e.clientX - t.stick.cx)), dy = Math.max(-50, Math.min(50, e.clientY - t.stick.cy)); $('#hallStick i').style.transform = `translate(${dx}px,${dy}px)`; }
    else if (t.look && e.pointerId === t.look.id) {
      const dx = e.clientX - t.look.x, dy = e.clientY - t.look.y; t.look.x = e.clientX; t.look.y = e.clientY;
      if (H.mode === 'walk') { H.yaw -= dx * 0.005; H.pitch = Math.max(-1.45, Math.min(1.45, H.pitch - dy * 0.005)); }
    }
  });
  const end = (e) => {
    const t = H.touch;
    if (t.stick && e.pointerId === t.stick.id) { t.stick = null; $('#hallStick i').style.transform = ''; }
    else if (t.look && e.pointerId === t.look.id) {
      const tap = performance.now() - t.look.t < 300 && Math.hypot(e.clientX - t.look.sx, e.clientY - t.look.sy) < 12;
      t.look = null;
      if (tap) {
        const hit = rayAny(e.clientX, e.clientY);
        if (H.mode === 'held') { if (hit && hit.u === H.held && hit.uv) pressAt(hit.u, hit.uv); }
        else if (hit && hit.dist < REACH + 1) pickUp(hit.u);
      }
    }
  };
  canvas.addEventListener('pointerup', end); canvas.addEventListener('pointercancel', end);
  addEventListener('gamepadconnected', () => { H.usingPad = true; updateHud(); });
  addEventListener('gamepaddisconnected', () => updateHud());
}
const ray = new THREE.Raycaster();
function rayFrom(cx, cy) { const r = $('#hallCanvas').getBoundingClientRect(); ray.setFromCamera(new THREE.Vector2(((cx - r.left) / r.width) * 2 - 1, -((cy - r.top) / r.height) * 2 + 1), H.camera); }
function first(objs) { const hits = ray.intersectObjects(objs, false); const h = hits[0]; return h ? { u: h.object.userData.unit, uv: h.object.userData.face ? h.uv : null, dist: h.distance } : null; }
function rayAny(cx, cy) { rayFrom(cx, cy); return first(H.pickables); }
function rayFace(cx, cy) { if (!H.held) return null; rayFrom(cx, cy); const h = first([H.held.face.mesh]); return h && h.uv ? h : null; }
function pressAt(u, uv) {
  const [cx, cy] = uvToClient(u, uv), b = buttonAt(u, cx, cy);
  if (b) return clickKey(u, b);
  const pix = u.el.querySelector('#pix');
  if (pix && u.calc.pointer) { const r = pix.getBoundingClientRect(); if (cx >= r.left && cx <= r.right && cy >= r.top && cy <= r.bottom) { const fx = (cx - r.left) * u.D.pw / r.width, fy = (cy - r.top) * u.D.ph / r.height; if (u.calc.pointer('down', fx, fy)) { u.calc.pointer('up', fx, fy); u.draw(); } } }
}
function clickKey(u, b) {
  u.click(b); u.pressedEl = b; u.dirty = true;
  clearTimeout(u.pressT); u.pressT = setTimeout(() => { u.pressedEl = null; u.dirty = true; }, 130);
  if (navigator.vibrate && H.usingTouch) navigator.vibrate(8);
}

/* ---------------- pick up / put down ---------------- */
function heldPose() {
  const u = H.held, [w, h] = u.size, cam = H.camera;
  const tan = Math.tan(THREE.MathUtils.degToRad(cam.fov / 2));
  const dist = Math.max((h / 0.8) / (2 * tan), (w / 0.8) / (2 * tan * cam.aspect)) / H.zoom;
  const pos = new THREE.Vector3(0, dist * tan * 0.04, -dist).applyQuaternion(cam.quaternion).add(cam.position);
  const q = cam.quaternion.clone().multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(H.tilt[0], H.tilt[1], 0)));
  return { pos, quat: q };
}
function pickUp(u) {
  if (H.mode !== 'walk' || !u) return;
  H.mode = 'held'; H.held = u; H.zoom = 1; H.tilt = [0, 0];
  if (document.pointerLockElement) document.exitPointerLock();
  u.face.sc = 2.6; u.dirty = true;
  H.anim = { t: 0, dur: 0.45, from: { pos: u.group.position.clone(), quat: u.group.quaternion.clone() }, to: 'held' };
  if (H.usingPad) { u.cursorEl = defaultKey(u); }
  updateHud();
}
function putDown() {
  if (H.mode !== 'held' || !H.held) return;
  const u = H.held; u.cursorEl = null; u.dirty = true;
  H.anim = { t: 0, dur: 0.4, from: { pos: u.group.position.clone(), quat: u.group.quaternion.clone() }, to: 'home', u };
  H.mode = 'walk'; H.held = null; $('#hallCanvas').style.cursor = '';
  updateHud();
}
function defaultKey(u) {
  const bs = [...u.el.querySelectorAll('.keys button')]; const enter = bs.find((b) => ['enter', '=', 'exe'].includes(b.dataset.cmd));
  return enter || bs[Math.floor(bs.length / 2)] || null;
}
function moveCursor(u, dx, dy) {
  const bs = [...u.el.querySelectorAll('button')].filter((b) => b.getBoundingClientRect().width);
  if (!u.cursorEl) { u.cursorEl = defaultKey(u); u.dirty = true; return; }
  const c = u.cursorEl.getBoundingClientRect(), cx = c.left + c.width / 2, cy = c.top + c.height / 2;
  let best = null, bs2 = Infinity;
  for (const b of bs) {
    if (b === u.cursorEl) continue;
    const r = b.getBoundingClientRect(), x = r.left + r.width / 2 - cx, y = r.top + r.height / 2 - cy;
    const along = x * dx + y * dy, across = Math.abs(x * dy - y * dx);
    if (along < 4) continue;
    const score = along + across * 2.2;
    if (score < bs2) { bs2 = score; best = b; }
  }
  if (best) { u.cursorEl = best; u.dirty = true; }
}

/* ---------------- frame loop ---------------- */
function pollPad(dt) {
  const pads = navigator.getGamepads ? [...navigator.getGamepads()].filter(Boolean) : [];
  const gp = pads[0]; $('#hallPad').hidden = !gp;
  if (!gp) return { mx: 0, my: 0 };
  const dz = (v) => (Math.abs(v) < 0.16 ? 0 : v);
  const btn = (i) => !!(gp.buttons[i] && gp.buttons[i].pressed);
  const was = H.pad.prev, now = gp.buttons.map((b) => b.pressed);
  const down = (i) => now[i] && !was[i];
  H.pad.prev = now;
  const any = now.some(Boolean) || gp.axes.some((a) => Math.abs(a) > 0.3);
  if (any && !H.usingPad) { H.usingPad = true; H.usingTouch = false; updateHud(); }
  const ax = gp.axes.map(dz);
  if (down(9) || down(8)) { closeHall(); return { mx: 0, my: 0 }; }
  if (H.mode === 'held' && H.held && !H.anim) {
    const u = H.held;
    if (down(1)) { putDown(); return { mx: 0, my: 0 }; }
    // navigation: d-pad, or left stick with repeat
    let nx = 0, ny = 0;
    if (down(12)) ny = -1; else if (down(13)) ny = 1; else if (down(14)) nx = -1; else if (down(15)) nx = 1;
    H.pad.navT -= dt;
    if (!nx && !ny && (Math.abs(ax[0]) > 0.6 || Math.abs(ax[1]) > 0.6) && H.pad.navT <= 0) {
      if (Math.abs(ax[0]) > Math.abs(ax[1])) nx = Math.sign(ax[0]); else ny = Math.sign(ax[1]);
      H.pad.navT = 0.16;
    }
    if (Math.abs(ax[0]) < 0.3 && Math.abs(ax[1]) < 0.3) H.pad.navT = 0;
    if (nx || ny) moveCursor(u, nx, ny);
    if (down(0)) { if (!u.cursorEl) u.cursorEl = defaultKey(u); if (u.cursorEl) clickKey(u, u.cursorEl); }
    if (down(2)) { const b = u.el.querySelector('[data-cmd="2nd"],[data-cmd="f"]'); if (b) clickKey(u, b); }
    if (down(3)) { const b = u.el.querySelector('[data-cmd="g"]'); if (b) clickKey(u, b); }
    const lt = gp.buttons[6] ? gp.buttons[6].value : 0, rt = gp.buttons[7] ? gp.buttons[7].value : 0;
    if (lt > 0.1 || rt > 0.1) H.zoom = Math.max(0.55, Math.min(1.8, H.zoom * (1 + (rt - lt) * dt * 1.6)));
    H.tilt = [THREE.MathUtils.lerp(H.tilt[0], ax[3] * 0.45, 0.15), THREE.MathUtils.lerp(H.tilt[1], -ax[2] * 0.55, 0.15)];
    return { mx: 0, my: 0 };
  }
  // walking
  H.yaw -= ax[2] * 2.4 * dt; H.pitch = Math.max(-1.45, Math.min(1.45, H.pitch - ax[3] * 1.8 * dt));
  if (down(0) && H.aim) pickUp(H.aim.u);
  if (down(7) && H.aim && H.aim.uv) pressAt(H.aim.u, H.aim.uv);
  H.run = btn(10) || btn(4);
  return { mx: ax[0], my: ax[1] };
}
function collide(p) {
  const b = H.bounds;
  p.x = Math.max(b.x0, Math.min(b.x1, p.x)); p.z = Math.max(b.z0, Math.min(b.z1, p.z));
  for (const d of H.desks) {
    const hx = d.hx + 0.28, hz = d.hz + 0.28, dx = p.x - d.x, dz = p.z - d.z;
    if (Math.abs(dx) < hx && Math.abs(dz) < hz) { const px = hx - Math.abs(dx), pz = hz - Math.abs(dz); if (px < pz) p.x = d.x + Math.sign(dx || 1) * hx; else p.z = d.z + Math.sign(dz || 1) * hz; }
  }
}
function frame(now) {
  H.raf = requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - H.last) / 1000); H.last = now;
  const pad = pollPad(dt);
  if (!M.hallOpen) return;
  // movement
  if (H.mode === 'walk') {
    let mx = pad.mx, my = pad.my; const k = H.keys;
    if (k.has('w') || k.has('ArrowUp')) my -= 1; if (k.has('s') || k.has('ArrowDown')) my += 1;
    if (k.has('a') || k.has('ArrowLeft')) mx -= 1; if (k.has('d') || k.has('ArrowRight')) mx += 1;
    const st = H.touch.stick; if (st) { mx += Math.max(-1, Math.min(1, (st.x - st.cx) / 50)); my += Math.max(-1, Math.min(1, (st.y - st.cy) / 50)); }
    const len = Math.hypot(mx, my); if (len > 1) { mx /= len; my /= len; }
    const speed = (k.has('Shift') || H.run ? 4.6 : 2.6) * dt;
    const sin = Math.sin(H.yaw), cos = Math.cos(H.yaw);
    H.pos.x += (mx * cos + my * sin) * speed; H.pos.z += (-mx * sin + my * cos) * speed;
    collide(H.pos);
  }
  const cam = H.camera;
  cam.position.copy(H.pos); cam.rotation.set(H.pitch, H.yaw, 0);
  cam.updateMatrixWorld();
  // aiming at a calculator
  H.aim = null;
  if (H.mode === 'walk') {
    ray.setFromCamera(new THREE.Vector2(0, 0), cam);
    const h = first(H.pickables);
    if (h && h.dist < REACH) H.aim = h;
  }
  // pick up / put down animation
  if (H.anim) {
    const a = H.anim; a.t = Math.min(1, a.t + dt / a.dur);
    const e = a.t < 0.5 ? 2 * a.t * a.t : 1 - Math.pow(-2 * a.t + 2, 2) / 2;
    const u = a.to === 'held' ? H.held : a.u, to = a.to === 'held' ? heldPose() : u.home;
    u.group.position.lerpVectors(a.from.pos, to.pos, e); u.group.quaternion.slerpQuaternions(a.from.quat, to.quat, e);
    if (a.t >= 1) { if (a.to === 'home') { u.face.sc = 1.3; u.dirty = true; } H.anim = null; }
  } else if (H.mode === 'held') { const p = heldPose(); H.held.group.position.copy(p.pos); H.held.group.quaternion.copy(p.quat); }
  // repaint calculator faces that changed (the one in hand first)
  let budget = 2;
  if (H.held && H.held.dirty) paintUnit(H.held);
  for (const u of H.units) { if (!u.dirty) continue; if (budget-- <= 0) break; paintUnit(u); }
  updateAimHud();
  H.renderer.render(H.scene, cam);
}
function keyName(b) { return b ? (b.getAttribute('aria-label') || b.textContent).split(',')[0].trim() : ''; }
function updateAimHud() {
  const cross = $('#hallCross'), pr = $('#hallPrompt');
  const aim = H.aim;
  cross.hidden = H.mode !== 'walk';
  cross.classList.toggle('hot', !!aim);
  if (H.mode === 'walk' && aim) {
    const key = aim.uv ? buttonAt(aim.u, ...uvToClient(aim.u, aim.uv)) : null;
    const how = H.usingPad ? 'A: pick up' + (key ? ' · RT: press ' + keyName(key) : '') : H.usingTouch ? 'Tap it or press Pick up' : 'E: pick up' + (key ? ' · click: press ' + keyName(key) : '');
    const txt = aim.u.ex.model + ' — ' + how;
    if (pr.textContent !== txt) pr.textContent = txt;
    pr.hidden = false;
  } else pr.hidden = true;
  $('#hallTouchPick').hidden = !(H.usingTouch && H.mode === 'walk' && aim);
}
function updateHud() {
  if (!H) return;
  const held = H.mode === 'held';
  $('#hallHeldBar').hidden = !held; $('#hallDrop').textContent = H.usingPad ? 'Put down (B)' : H.usingTouch ? 'Put down' : 'Put down (Tab)'; $('#hallHint').classList.toggle('up', held);
  let t;
  if (held) t = H.usingPad ? `${H.held.ex.model}: D-pad or left stick choose a key · A press · X 2nd/SHIFT/f · Y ALPHA/g · LT/RT zoom · right stick tilt · B put down`
    : H.usingTouch ? `${H.held.ex.model}: tap the keys · Put down when done`
      : `${H.held.ex.model}: click its keys or type on your keyboard · wheel zooms · Tab puts it down`;
  else t = H.usingPad ? 'Left stick walk · right stick look · L3 or LB run · aim at a calculator: A picks it up, RT presses the key under the dot · Start exits'
    : H.usingTouch ? 'Drag the lower left to walk · drag elsewhere to look · tap a calculator to pick it up'
      : H.locked ? 'WASD or arrows walk · Shift runs · aim at a calculator: E picks it up, click presses the key under the dot · Esc frees the mouse'
        : 'Click the view to look around with the mouse · WASD or arrows walk · a gamepad works too';
  $('#hallHint').textContent = t;
  $('#hallStick').hidden = !(H.usingTouch && !held);
  if (H.usingTouch && !H.touch.stick) { const s = $('#hallStick'); s.style.left = ''; s.style.top = ''; s.style.bottom = ''; }
}
function resize() {
  if (!H) return;
  const w = innerWidth, h = innerHeight;
  H.renderer.setSize(w, h, false); H.camera.aspect = w / h; H.camera.updateProjectionMatrix();
}

/* ---------------- open / close ---------------- */
export async function openHall() {
  const root = $('#hall');
  root.hidden = false; M.hallOpen = true; document.documentElement.style.overflow = 'hidden';
  $('#hallLoading').hidden = false;
  if (!H) { await document.fonts.ready; await build(); }
  resize(); updateHud();
  $('#hallLoading').hidden = true;
  H.last = performance.now();
  cancelAnimationFrame(H.raf); H.raf = requestAnimationFrame(frame);
}
function closeHall() {
  if (!H) return;
  if (H.mode === 'held' && H.held) { const u = H.held; u.group.position.copy(u.home.pos); u.group.quaternion.copy(u.home.quat); u.face.sc = 1.3; u.cursorEl = null; u.dirty = true; H.mode = 'walk'; H.held = null; H.anim = null; }
  if (document.pointerLockElement) document.exitPointerLock();
  cancelAnimationFrame(H.raf);
  $('#hall').hidden = true; M.hallOpen = false; document.documentElement.style.overflow = '';
  H.keys.clear();
  for (const u of H.units) if (u.calc.persist) u.calc.persist();
}
export const _debug = () => H;
