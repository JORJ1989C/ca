/* Desk styles and desk props for the 3D hall. Everything is chosen from a seed
   made from the exhibit id, so each desk looks the same on every visit. */
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

export function seeded(str) {
  let h = 2166136261 >>> 0;
  for (const c of str) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619) >>> 0; }
  if (!h) h = 1;
  return () => { h ^= h << 13; h >>>= 0; h ^= h >>> 17; h ^= h << 5; h >>>= 0; return (h % 1000003) / 1000003; };
}
const pick = (r, a) => a[Math.floor(r() * a.length) % a.length];

/* ---------- shared materials and textures ---------- */
const cache = {};
const memo = (k, f) => cache[k] || (cache[k] = f());
function canvasTex(w, h, paint, repeat) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; paint(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat[0], repeat[1]); }
  return t;
}
function woodTex(base, grain) {
  return canvasTex(512, 256, (g, w, h) => {
    g.fillStyle = base; g.fillRect(0, 0, w, h);
    let seed = base.length * 97; const r = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < 90; i++) { g.strokeStyle = grain; g.globalAlpha = 0.05 + r() * 0.12; g.lineWidth = 1 + r() * 2; g.beginPath(); const y = r() * h; g.moveTo(0, y); for (let x = 0; x <= w; x += 32) g.lineTo(x, y + Math.sin(x / 60 + i) * 4 * r()); g.stroke(); }
    g.globalAlpha = 1;
  });
}
const WOODS = { oak: ['#b98a56', '#6b4423'], walnut: ['#5e3b23', '#2e1a0e'], cherry: ['#8a4a2e', '#4a2112'], teak: ['#a0622d', '#5a3210'], maple: ['#d8b88a', '#9a7446'], ash: ['#c9b79a', '#8b7656'] };
const wood = (k) => memo('wood:' + k, () => new THREE.MeshStandardMaterial({ map: woodTex(WOODS[k][0], WOODS[k][1]), roughness: 0.55 }));
const solid = (color, rough = 0.6, metal = 0) => memo(`s:${color}:${rough}:${metal}`, () => new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal }));
const chrome = () => solid('#c9ccd1', 0.25, 0.9), brass = () => solid('#b8913a', 0.3, 0.85), blackMetal = () => solid('#25272b', 0.45, 0.6);
const glow = (color) => memo('glow:' + color, () => new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.9, roughness: 0.4 }));
const glass = () => memo('glass', () => new THREE.MeshStandardMaterial({ color: '#dff3ff', roughness: 0.05, metalness: 0.1, transparent: true, opacity: 0.16, depthWrite: false }));
const marble = () => memo('marble', () => new THREE.MeshStandardMaterial({ roughness: 0.25, map: canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#f1efe9'; g.fillRect(0, 0, w, h); for (let i = 0; i < 26; i++) { g.strokeStyle = `rgba(120,120,130,${0.05 + Math.random() * 0.12})`; g.lineWidth = 1 + Math.random() * 1.5; g.beginPath(); let x = Math.random() * w, y = 0; g.moveTo(x, y); while (y < h) { x += (Math.random() - 0.5) * 30; y += 16; g.lineTo(x, y); } g.stroke(); } }) }));
const geo = (k, f) => memo('g:' + k, f);
function mesh(g, m, x = 0, y = 0, z = 0, shadow = true) { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); if (shadow) { o.castShadow = true; o.receiveShadow = true; } return o; }
const box = (w, h, d, m, x, y, z) => mesh(geo(`box${w},${h},${d}`, () => new THREE.BoxGeometry(w, h, d)), m, x, y, z);
const cyl = (rt, rb, h, m, x, y, z, seg = 20) => mesh(geo(`cyl${rt},${rb},${h},${seg}`, () => new THREE.CylinderGeometry(rt, rb, h, seg)), m, x, y, z);

/* ---------- desk styles ---------- */
const STYLE_BY_CAT = {
  basic: ['classic', 'retro', 'round', 'classic', 'retro', 'executive'],
  scientific: ['lab', 'drafting', 'classic', 'retro', 'standing', 'round'],
  financial: ['executive', 'executive', 'classic', 'standing', 'round'],
  graphing: ['standing', 'lab', 'drafting', 'executive', 'classic', 'retro', 'round'],
};
export function deskStyle(ex, r) {
  if (/evo|prime|nspire-cx2$|cg100/.test(ex.id)) return 'pedestal';     // newest models get a showcase
  return pick(r, STYLE_BY_CAT[ex.cat] || ['classic', 'retro', 'lab']);
}
export function makeDesk(style, r) {
  const g = new THREE.Group();
  const D = { g, style, top: 0.75, tilt: 0, calc: [0, -0.06], hx: 0.6, hz: 0.38, plate: 'edge', front: 0.35, slots: [[-0.42, -0.16], [0.42, -0.16], [-0.4, 0.12], [0.38, 0.13], [-0.28, -0.24], [0.28, -0.24]] };
  switch (style) {
    case 'classic': {
      const w = pick(r, ['oak', 'walnut', 'cherry', 'maple']), lm = pick(r, [blackMetal(), wood(w), solid('#3a3f4a', 0.5, 0.3)]);
      g.add(box(1.15, 0.045, 0.7, wood(w), 0, 0.7275, 0));
      for (const [x, z] of [[-0.52, -0.3], [0.52, -0.3], [-0.52, 0.3], [0.52, 0.3]]) g.add(box(0.045, 0.705, 0.045, lm, x, 0.3525, z));
      if (r() < 0.6) { const side = r() < 0.5 ? -1 : 1; g.add(box(0.34, 0.5, 0.6, wood(w), side * 0.36, 0.45, 0)); for (const y of [0.33, 0.55]) { g.add(box(0.3, 0.005, 0.002, solid('#1d1d1d'), side * 0.36, y + 0.1, 0.301)); g.add(cyl(0.008, 0.008, 0.02, brass(), side * 0.36, y, 0.31)); g.children[g.children.length - 1].rotation.x = Math.PI / 2; } }
      break;
    }
    case 'retro': {
      const w = pick(r, ['teak', 'walnut', 'ash']), lc = pick(r, ['#e07b39', '#2f8f8a', '#c0392b', '#25272b', '#e3b505']);
      g.add(mesh(geo('retroTop', () => new RoundedBoxGeometry(1.12, 0.05, 0.64, 3, 0.022)), wood(w), 0, 0.725, 0));
      const lm = solid(lc, 0.35, 0.5);
      for (const [x, z] of [[-0.48, -0.25], [0.48, -0.25], [-0.48, 0.25], [0.48, 0.25]]) for (const k of [-1, 1]) { const leg = cyl(0.006, 0.006, 0.72, lm, x + k * 0.03, 0.36, z); leg.rotation.z = k * 0.045 * Math.sign(x); g.add(leg); }
      D.front = 0.32; D.hz = 0.36; break;
    }
    case 'lab': {
      g.add(box(1.1, 0.84, 0.6, solid('#ecece6', 0.7), 0, 0.42, 0));
      g.add(box(1.18, 0.04, 0.68, solid('#24262a', 0.35, 0.05), 0, 0.88, 0));
      for (const x of [-0.275, 0.275]) { g.add(box(0.5, 0.7, 0.004, solid('#dcdcd4', 0.6), x, 0.43, 0.302)); g.add(box(0.012, 0.12, 0.012, chrome(), x + (x < 0 ? 0.2 : -0.2), 0.62, 0.312)); }
      g.add(box(1.1, 0.06, 0.004, solid('#30a36a', 0.5), 0, 0.81, 0.302));
      D.top = 0.9; D.hx = 0.62; D.front = 0.34; break;
    }
    case 'drafting': {
      const a = 0.32, cm = pick(r, [chrome(), blackMetal(), solid('#2d6cdf', 0.35, 0.6)]), board = pick(r, [solid('#f4f1e6', 0.8), solid('#e9f0e6', 0.8), wood('maple')]);
      for (const x of [-0.45, 0.45]) { const l1 = box(0.035, 0.98, 0.035, cm, x, 0.47, -0.12); l1.rotation.x = 0.28; const l2 = box(0.035, 0.98, 0.035, cm, x, 0.47, 0.12); l2.rotation.x = -0.28; g.add(l1, l2); }
      g.add(box(0.95, 0.03, 0.03, cm, 0, 0.3, 0));
      const top = box(1.05, 0.03, 0.7, board, 0, 0.9, 0); top.rotation.x = a; g.add(top);
      const ledge = box(1.0, 0.025, 0.03, cm, 0, 0.9 - 0.35 * Math.sin(a) + 0.01, 0.35 * Math.cos(a) + 0.01); g.add(ledge);
      D.top = 0.9; D.tilt = a; D.boardT = 0.03; D.calc = [0, 0]; D.slots = []; D.plate = 'lectern'; D.hz = 0.4; break;
    }
    case 'pedestal': {
      g.add(mesh(geo('plinth', () => new RoundedBoxGeometry(0.56, 1.0, 0.56, 3, 0.012)), solid('#f3f1ec', 0.55), 0, 0.5, 0));
      g.add(box(0.6, 0.03, 0.6, solid('#2b2d31', 0.4, 0.3), 0, 0.015, 0));
      g.add(box(0.52, 0.012, 0.52, brass(), 0, 1.006, 0));
      const vit = mesh(geo('vitrine', () => new THREE.BoxGeometry(0.5, 0.36, 0.5)), glass(), 0, 1.19, 0, false); g.add(vit);
      D.top = 1.012; D.calc = [0, 0]; D.slots = []; D.plate = 'lectern'; D.hx = 0.32; D.hz = 0.32; break;
    }
    case 'round': {
      const topMat = r() < 0.5 ? marble() : wood(pick(r, ['oak', 'walnut']));
      g.add(cyl(0.48, 0.48, 0.035, topMat, 0, 0.7375, 0, 40));
      g.add(cyl(0.03, 0.03, 0.7, pick(r, [blackMetal(), brass(), chrome()]), 0, 0.37, 0));
      g.add(cyl(0.24, 0.26, 0.03, blackMetal(), 0, 0.015, 0, 32));
      D.front = 0.46; D.hx = 0.5; D.hz = 0.5; D.slots = [[-0.3, -0.12], [0.3, -0.12], [-0.24, 0.16], [0.26, 0.16], [0, -0.33]]; break;
    }
    case 'executive': {
      const w = pick(r, ['walnut', 'cherry']), leather = pick(r, ['#1f4d3a', '#5a1f24', '#1f2f4d']);
      g.add(box(1.3, 0.05, 0.76, wood(w), 0, 0.725, 0));
      g.add(box(0.95, 0.004, 0.5, solid(leather, 0.85), 0, 0.752, -0.04));
      for (const x of [-0.62, 0.62]) g.add(box(0.05, 0.7, 0.72, wood(w), x, 0.35, 0));
      g.add(box(1.2, 0.45, 0.03, wood(w), 0, 0.45, -0.33));
      D.hx = 0.68; D.hz = 0.4; D.front = 0.38; D.slots = [[-0.48, -0.18], [0.48, -0.18], [-0.48, 0.14], [0.48, 0.14], [-0.3, -0.28], [0.3, -0.28]]; D.lamp = true; break;
    }
    case 'standing': {
      const topM = pick(r, [solid('#f5f5f2', 0.5), wood('oak'), wood('ash'), solid('#2a2c31', 0.4)]), fr = pick(r, [blackMetal(), solid('#e8e8e8', 0.4, 0.4)]);
      g.add(mesh(geo('standTop', () => new RoundedBoxGeometry(1.2, 0.035, 0.66, 2, 0.012)), topM, 0, 0.982, 0));
      for (const x of [-0.5, 0.5]) { g.add(box(0.07, 0.94, 0.05, fr, x, 0.49, 0)); g.add(box(0.07, 0.03, 0.62, fr, x, 0.015, 0)); }
      g.add(box(0.95, 0.04, 0.04, fr, 0, 0.92, -0.18));
      D.top = 1.0; D.front = 0.33; break;
    }
  }
  return D;
}

/* ---------- props ---------- */
const PALETTE = ['#c0392b', '#2471a3', '#1e8449', '#b9770e', '#6c3483', '#17202a', '#d35400', '#117864', '#f4d03f', '#ecf0f1'];
const PROPS = {
  banker(r) { const g = new THREE.Group(); g.add(cyl(0.07, 0.08, 0.02, brass(), 0, 0.01, 0)); g.add(cyl(0.008, 0.008, 0.28, brass(), 0, 0.15, 0)); const sh = mesh(geo('bshade', () => new THREE.CylinderGeometry(0.075, 0.075, 0.28, 20, 1, true, 0, Math.PI)), glow('#1d6b45'), 0, 0.3, 0.03); sh.rotation.z = Math.PI / 2; sh.material.side = THREE.DoubleSide; g.add(sh); g.add(cyl(0.012, 0.012, 0.2, glow('#fff1c4'), 0, 0.28, 0.02)); g.children[g.children.length - 1].rotation.z = Math.PI / 2; return g; },
  archLamp(r) { const c = pick(r, ['#e74c3c', '#2c3e50', '#f1c40f', '#ecf0f1', '#16a085']), m = solid(c, 0.4, 0.4); const g = new THREE.Group(); g.add(cyl(0.06, 0.07, 0.02, m, 0, 0.01, 0)); const a1 = box(0.014, 0.28, 0.014, chrome(), 0, 0.15, -0.04); a1.rotation.x = -0.3; g.add(a1); const a2 = box(0.014, 0.25, 0.014, chrome(), 0, 0.33, 0.05); a2.rotation.x = 1.1; g.add(a2); const sh = mesh(geo('cone', () => new THREE.ConeGeometry(0.055, 0.09, 20, 1, true)), m, 0, 0.36, 0.16); sh.rotation.x = 2.4; sh.material.side = THREE.DoubleSide; g.add(sh); g.add(mesh(geo('bulb', () => new THREE.SphereGeometry(0.02, 12, 8)), glow('#fff4d0'), 0, 0.34, 0.18)); return g; },
  plant(r) {
    const g = new THREE.Group(), pot = pick(r, ['#c1663b', '#f2f2f2', '#23262b', '#6b8f71', '#d9b99b']);
    g.add(cyl(0.055, 0.042, 0.09, solid(pot, 0.8), 0, 0.045, 0)); g.add(cyl(0.05, 0.05, 0.005, solid('#3b2a1a', 1), 0, 0.088, 0));
    const leaf = solid(pick(r, ['#2e7d32', '#3f8f3f', '#4a7c3a', '#1b5e20']), 0.7), kind = Math.floor(r() * 3);
    if (kind === 0) { const b = mesh(geo('bush', () => new THREE.IcosahedronGeometry(0.09, 1)), leaf, 0, 0.16, 0); b.scale.set(1, 0.85, 1); g.add(b); }
    else if (kind === 1) for (let i = 0; i < 7; i++) { const l = box(0.018, 0.22 + r() * 0.12, 0.006, leaf, (r() - 0.5) * 0.05, 0.2, (r() - 0.5) * 0.05); l.rotation.set((r() - 0.5) * 0.35, r() * Math.PI, (r() - 0.5) * 0.35); g.add(l); }
    else for (let i = 0; i < 9; i++) { const c = mesh(geo('leafCone', () => new THREE.ConeGeometry(0.018, 0.08, 6)), leaf, 0, 0.11, 0); const a = i / 9 * Math.PI * 2; c.position.set(Math.cos(a) * 0.03, 0.12, Math.sin(a) * 0.03); c.rotation.set(Math.sin(a) * 0.7, 0, -Math.cos(a) * 0.7); g.add(c); }
    return g;
  },
  books(r) { const g = new THREE.Group(); let y = 0; const n = 2 + Math.floor(r() * 3); for (let i = 0; i < n; i++) { const h = 0.025 + r() * 0.02, b = box(0.16 + r() * 0.06, h, 0.22 + r() * 0.05, solid(pick(r, PALETTE), 0.75), (r() - 0.5) * 0.02, y + h / 2, (r() - 0.5) * 0.02); b.rotation.y = (r() - 0.5) * 0.4; g.add(b); y += h; } return g; },
  mug(r) { const g = new THREE.Group(), m = solid(pick(r, ['#ffffff', '#c0392b', '#2c3e50', '#f39c12', '#27ae60', '#8e44ad']), 0.4); g.add(cyl(0.038, 0.034, 0.09, m, 0, 0.045, 0)); g.add(cyl(0.033, 0.033, 0.003, solid('#3b2314', 0.2), 0, 0.082, 0)); const h = mesh(geo('handle', () => new THREE.TorusGeometry(0.024, 0.006, 8, 16)), m, 0.042, 0.048, 0); g.add(h); return g; },
  pencils(r) { const g = new THREE.Group(); g.add(cyl(0.032, 0.032, 0.095, pick(r, [chrome(), blackMetal(), solid('#2471a3', 0.5)]), 0, 0.0475, 0)); for (let i = 0; i < 5; i++) { const p = cyl(0.004, 0.004, 0.17, solid(pick(r, ['#f4d03f', '#c0392b', '#2471a3', '#1e8449', '#17202a']), 0.5), (r() - 0.5) * 0.03, 0.12, (r() - 0.5) * 0.03, 6); p.rotation.set((r() - 0.5) * 0.4, 0, (r() - 0.5) * 0.4); g.add(p); } return g; },
  notepad(r) { const g = new THREE.Group(); const pad = box(0.15, 0.012, 0.21, solid(pick(r, ['#f7dc6f', '#fdfefe', '#aed6f1']), 0.9), 0, 0.006, 0); pad.rotation.y = (r() - 0.5) * 0.6; g.add(pad); const pen = cyl(0.005, 0.005, 0.15, solid('#17202a', 0.3, 0.5), 0.05, 0.016, 0); pen.rotation.set(Math.PI / 2, 0, 0.4); g.add(pen); return g; },
  globe(r) { const g = new THREE.Group(); g.add(cyl(0.05, 0.06, 0.02, wood('walnut'), 0, 0.01, 0)); g.add(cyl(0.006, 0.006, 0.08, brass(), 0, 0.05, 0)); const s = mesh(geo('globe', () => new THREE.SphereGeometry(0.085, 32, 20)), memo('globeMat', () => new THREE.MeshStandardMaterial({ roughness: 0.5, map: canvasTex(256, 128, (c, w, h) => { c.fillStyle = '#2e86c1'; c.fillRect(0, 0, w, h); c.fillStyle = '#58a55c'; for (let i = 0; i < 14; i++) { c.beginPath(); c.ellipse(Math.random() * w, 20 + Math.random() * (h - 40), 8 + Math.random() * 24, 5 + Math.random() * 14, Math.random() * 3, 0, 7); c.fill(); } c.strokeStyle = 'rgba(255,255,255,.25)'; for (let x = 0; x < w; x += 32) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, h); c.stroke(); } }) })), 0, 0.17, 0); s.rotation.z = 0.41; g.add(s); const ring = mesh(geo('ring', () => new THREE.TorusGeometry(0.095, 0.004, 6, 40, Math.PI)), brass(), 0, 0.17, 0); ring.rotation.z = 0.41 + Math.PI / 2; g.add(ring); return g; },
  cube(r) { const c = mesh(geo('cube', () => new THREE.BoxGeometry(0.056, 0.056, 0.056)), memo('cubeMat', () => { const cols = ['#ffffff', '#f1c40f', '#e74c3c', '#e67e22', '#2980b9', '#27ae60']; return cols.map((col) => new THREE.MeshStandardMaterial({ roughness: 0.4, map: canvasTex(96, 96, (g) => { g.fillStyle = '#111'; g.fillRect(0, 0, 96, 96); for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) { g.fillStyle = Math.random() < 0.7 ? col : cols[Math.floor(Math.random() * 6)]; g.fillRect(3 + i * 31, 3 + j * 31, 28, 28); } }) })); }), 0, 0.028, 0); c.rotation.y = r() * 1.5; return c; },
  sliderule(r) { const t = mesh(geo('rule', () => new THREE.BoxGeometry(0.32, 0.008, 0.045)), memo('ruleMat', () => new THREE.MeshStandardMaterial({ roughness: 0.5, map: canvasTex(512, 64, (g, w, h) => { g.fillStyle = '#f4ecd0'; g.fillRect(0, 0, w, h); g.fillStyle = '#333'; for (let i = 1; i <= 100; i++) { const x = 10 + Math.log10(i) * (w - 20) / 2; g.fillRect(x, 0, 1, i % 10 ? 8 : 16); g.fillRect(x, h - (i % 10 ? 8 : 16), 1, 16); } g.fillStyle = '#d9cfa8'; g.fillRect(0, 22, w, 20); g.strokeStyle = '#b00'; g.strokeRect(200, 0, 14, h); }) })), 0, 0.004, 0); t.rotation.y = (r() - 0.5) * 0.5; return t; },
  abacus(r) { const g = new THREE.Group(), fw = wood('walnut'); g.add(box(0.2, 0.012, 0.012, fw, 0, 0.006, -0.06)); g.add(box(0.2, 0.012, 0.012, fw, 0, 0.006, 0.06)); g.add(box(0.012, 0.012, 0.13, fw, -0.1, 0.006, 0)); g.add(box(0.012, 0.012, 0.13, fw, 0.1, 0.006, 0)); g.add(box(0.2, 0.012, 0.008, fw, 0, 0.006, -0.025)); const bead = geo('bead', () => new THREE.SphereGeometry(0.009, 8, 6)); for (let i = 0; i < 6; i++) { const x = -0.075 + i * 0.03; g.add(cyl(0.0018, 0.0018, 0.12, chrome(), x, 0.007, 0, 6)); g.children[g.children.length - 1].rotation.x = Math.PI / 2; for (let k = 0; k < 4; k++) g.add(mesh(bead, solid(['#c0392b', '#f1c40f'][k % 2], 0.4), x, 0.007, 0.05 - k * 0.018 - (k > 0 && r() < 0.3 ? 0.012 : 0))); g.add(mesh(bead, solid('#2471a3', 0.4), x, 0.007, -0.045)); } g.scale.setScalar(1.2); return g; },
};
const PROP_NAMES = Object.keys(PROPS);
export function dressDesk(D, r) {
  if (D.lamp) { const l = PROPS.banker(r); l.position.set(D.slots[0][0], D.top, D.slots[0][1]); l.rotation.y = 0.3; D.g.add(l); D.slots = D.slots.slice(1); }
  const n = D.slots.length ? 1 + Math.floor(r() * Math.min(3, D.slots.length)) : 0;
  const slots = D.slots.slice().sort(() => r() - 0.5).slice(0, n), used = new Set();
  for (const [x, z] of slots) {
    let name = pick(r, PROP_NAMES); for (let k = 0; k < 4 && used.has(name); k++) name = pick(r, PROP_NAMES); used.add(name);
    if (name === 'banker' && D.lamp) name = 'mug';
    const o = PROPS[name](r); o.position.set(x, D.top, z); o.rotation.y += (r() - 0.5) * 1.2; D.g.add(o);
  }
}
export function rugFor(r, cat) {
  const tones = { basic: ['#b03a2e', '#f4d03f'], scientific: ['#1f618d', '#aed6f1'], financial: ['#145a32', '#d4ac0d'], graphing: ['#4a235a', '#f5b7b1'] }[cat] || ['#5d6d7e', '#d5d8dc'];
  const kind = Math.floor(r() * 3);
  const tex = canvasTex(256, 192, (g, w, h) => {
    g.fillStyle = tones[0]; g.fillRect(0, 0, w, h);
    g.strokeStyle = tones[1]; g.lineWidth = 6; g.strokeRect(10, 10, w - 20, h - 20); g.lineWidth = 2; g.strokeRect(22, 22, w - 44, h - 44);
    g.fillStyle = tones[1];
    if (kind === 0) for (let x = 34; x < w - 34; x += 18) g.fillRect(x, 34, 6, h - 68);
    else if (kind === 1) for (let i = 0; i < 6; i++) for (let j = 0; j < 4; j++) { g.beginPath(); g.moveTo(44 + i * 34, 44 + j * 34); g.lineTo(56 + i * 34, 32 + j * 34); g.lineTo(68 + i * 34, 44 + j * 34); g.lineTo(56 + i * 34, 56 + j * 34); g.fill(); }
    else { g.globalAlpha = 0.5; g.beginPath(); g.ellipse(w / 2, h / 2, w / 3, h / 3.4, 0, 0, 7); g.fill(); g.globalAlpha = 1; }
  });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 1.35), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.95 }));
  m.rotation.x = -Math.PI / 2; m.position.y = 0.003; m.receiveShadow = true;
  return m;
}
export function lectern(plateMat) {
  const g = new THREE.Group();
  g.add(cyl(0.02, 0.02, 0.9, blackMetal(), 0, 0.45, 0, 10));
  g.add(cyl(0.12, 0.13, 0.02, blackMetal(), 0, 0.01, 0, 24));
  const p = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.105), plateMat); p.position.set(0, 0.93, 0.01); p.rotation.x = -0.75; g.add(p);
  const back = box(0.44, 0.115, 0.012, blackMetal(), 0, 0.926, 0.004); back.rotation.x = -0.75; g.add(back);
  return g;
}
