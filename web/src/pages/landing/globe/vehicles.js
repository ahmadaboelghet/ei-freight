// Aircraft and truck. Real proportions: 1 unit = 2.5 m, so a 20 ft container is 2.4 x 1.04 x 1.
import * as THREE from 'three';
import { mergeGeometries, toCreasedNormals } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { Builder, CH, ORANGE, smoothSurface } from './models.js';
import { drawTexture } from './surfaces.js';
import { drawLogo, decal, LOGO_W, LOGO_H } from './logo.js';

const NAVY = '#0a2445', BLUE = '#0b57d8', V2 = (x, y) => new THREE.Vector2(x, y);
const paint = (o = {}) => new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.32, metalness: 0.05, clearcoat: 1, clearcoatRoughness: 0.12, ...o });
const std = (o = {}) => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7, metalness: 0.1, ...o });
const put = (g, b, mat, cast = true) => { const m = new THREE.Mesh(b.geometry(), mat); m.castShadow = cast; m.receiveShadow = true; g.add(m); return m; };
// closed polygon with rounded corners; a point is [x, y, radius]
function poly(pts, r0 = 0.03) {
  const s = new THREE.Shape(), n = pts.length;
  pts.forEach((p, i) => { const a = V2(...pts[(i + n - 1) % n]), b = V2(p[0], p[1]), c = V2(...pts[(i + 1) % n]), r = p[2] ?? r0, u = a.sub(b), w = c.sub(b), k = Math.min(r, u.length() / 2, w.length() / 2); u.setLength(k).add(b); w.setLength(k).add(b); i ? s.lineTo(u.x, u.y) : s.moveTo(u.x, u.y); s.quadraticCurveTo(b.x, b.y, w.x, w.y); });
  s.closePath(); return s;
}
const box2 = (w, h, r) => poly([[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]], r);
function slab(shape, depth, bevel = 0.02, crease = 0.7) { // extruded along z and centred
  const g = new THREE.ExtrudeGeometry(shape, { depth: depth - bevel * 2, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel, bevelSegments: 4, curveSegments: 10 });
  g.translate(0, 0, -(depth - bevel * 2) / 2); return toCreasedNormals(g, crease);
}
const front = (g, tilt = 0) => { g.rotateY(Math.PI / 2); g.rotateZ(tilt); return g; }; // turn a panel to face +x
function arch(r0, r1, depth, a0 = 0, a1 = Math.PI) { const s = new THREE.Shape(); s.absarc(0, 0, r1, a0, a1, false); s.absarc(0, 0, r0, a1, a0, true); s.closePath(); return slab(s, depth, 0.004, 0.5); }

// ---------------------------------------------------------------- wheels
const WR = 0.2;
function wheelGeometry(double) {
  const tyre = new Builder(), lathe = p => { const g = new THREE.LatheGeometry(p.map(q => V2(...q)), 48); g.rotateX(Math.PI / 2); return g; };
  const T = [[0.122, 0.05], [0.15, 0.06], [0.182, 0.057], [0.196, 0.045], [WR, 0.03], [WR, 0.017], [0.194, 0.015], [0.194, 0.009], [WR, 0.007], [WR, -0.007], [0.194, -0.009], [0.194, -0.015], [WR, -0.017], [WR, -0.03], [0.196, -0.045], [0.182, -0.057], [0.15, -0.06], [0.122, -0.05]];
  tyre.add(lathe(T), '#14171c'); if (double) tyre.add(lathe(T), '#14171c', [0, 0, -0.13]);
  for (let i = 0; i < 44; i++) { const a = i / 44 * 6.2832; for (const z of [0.038, -0.038]) tyre.box(0.012, 0.01, 0.024, '#1d2128', [Math.cos(a) * WR, Math.sin(a) * WR, z], [0, 0, a + Math.PI / 2]); }
  const rim = new Builder(), al = '#b3bcc8';
  rim.add(lathe(double ? [[0.13, 0.052], [0.122, 0.056], [0.116, 0.05], [0.11, 0.0], [0.095, -0.022], [0.06, -0.026], [0.056, 0.012], [0.05, 0.03], [0.03, 0.034], [0.0001, 0.034]] : [[0.13, 0.052], [0.122, 0.056], [0.115, 0.05], [0.108, 0.026], [0.088, 0.042], [0.06, 0.05], [0.052, 0.066], [0.04, 0.074], [0.0001, 0.076]]), al);
  const hz = double ? -0.018 : 0.038, nz = double ? -0.018 : 0.052;
  for (let i = 0; i < 10; i++) { const a = i / 10 * 6.2832; rim.cyl(0.0125, 0.0125, 0.012, '#0c1016', [Math.cos(a) * 0.093, Math.sin(a) * 0.093, hz - (double ? 0 : 0.002)], [Math.PI / 2, 0, 0], 12).cyl(0.006, 0.006, 0.02, '#8d99a9', [Math.cos(a + 0.31) * 0.07, Math.sin(a + 0.31) * 0.07, nz], [Math.PI / 2, 0, 0], 6); }
  return [tyre.geometry(), rim.geometry()];
}

// ---------------------------------------------------------------- tractor, semi-trailer and 40 ft container (cab towards +x, container at the origin)
export const L40 = 4.8;
const FLOOR = -CH / 2 - 0.48, STEER = 3.07, DRIVE = 1.62, TRI = [-1.74, -1.22, -0.7], XB = 2.68, SX0 = 2.66, SX1 = 3.68, SY0 = 0.1, SY1 = 1.66;
// The cab is one smooth shell: a rounded plan, lofted upwards. Row: height, front, half width, corner radius.
const CAB = [[0.1, 3.565, 0.455, 0.12], [0.125, 3.6, 0.485, 0.13], [0.17, 3.63, 0.5, 0.14], [0.3, 3.645, 0.503, 0.15], [0.45, 3.65, 0.503, 0.15], [0.62, 3.648, 0.503, 0.155], [0.78, 3.64, 0.502, 0.16], [0.88, 3.625, 0.5, 0.165], [0.98, 3.597, 0.498, 0.17], [1.1, 3.56, 0.494, 0.175], [1.22, 3.52, 0.488, 0.18], [1.3, 3.49, 0.483, 0.185], [1.36, 3.455, 0.478, 0.19], [1.42, 3.4, 0.47, 0.2], [1.48, 3.32, 0.46, 0.2], [1.54, 3.21, 0.448, 0.2], [1.585, 3.08, 0.432, 0.2], [1.61, 2.94, 0.41, 0.2], [1.62, 2.8, 0.38, 0.19]];
function cabShell() { // -> [side geometry, front geometry], each with a flat projection for its painted texture
  const plan = ([, xf, hw, rc]) => { const p = [], b = 0.05, rx = rc * 1.15; for (let i = 0; i <= 3; i++) p.push([XB, lerp1(0, hw - b, i / 3)]); for (let i = 1; i <= 4; i++) { const a = i / 4 * Math.PI / 2; p.push([XB + b - Math.cos(a) * b, hw - b + Math.sin(a) * b]); } const xs = xf - 0.045 - rx; for (let i = 1; i <= 14; i++) p.push([lerp1(XB + b, xs, i / 14), hw]); for (let i = 1; i <= 16; i++) { const a = i / 16 * Math.PI / 2; p.push([xs + Math.sin(a) * rx, hw - rc + Math.cos(a) * rc]); } const z1 = hw - rc; for (let i = 1; i <= 8; i++) { const z = z1 * (1 - i / 8); p.push([xf - 0.045 * (z / z1) * (z / z1), z]); } return p; };
  const rows = []; for (let i = 0; i < CAB.length - 1; i++) { const n = 5; for (let k = 0; k < n; k++) { const t = k / n, at = j => CAB[Math.max(0, Math.min(CAB.length - 1, j))]; rows.push(CAB[0].map((_, c) => cat(at(i - 1)[c], at(i)[c], at(i + 1)[c], at(i + 2)[c], t))); } } rows.push(CAB[CAB.length - 1]);
  const half = rows.map(plan), n = half[0].length, split = 3 + 4 + 14 + 9, pos = [], idx = [], full = n * 2 - 1;
  half.forEach((p, i) => { for (let j = 0; j < full; j++) { const s = j < n ? 1 : -1, q = p[j < n ? j : full - 1 - j]; pos.push(q[0], FLOOR + rows[i][0], q[1] * s); } });
  for (let i = 0; i < half.length - 1; i++) for (let j = 0; j < full - 1; j++) { const a = i * full + j; idx.push(a, a + 1, a + full, a + 1, a + full + 1, a + full); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  const nm = g.attributes.normal, take = (cols, uvOf) => { const P = [], N = [], U = [], I = []; for (const [j0, j1] of cols) for (let i = 0; i < half.length - 1; i++) for (let j = j0; j < j1; j++) { const b = P.length / 3; for (const v of [i * full + j, i * full + j + 1, (i + 1) * full + j, (i + 1) * full + j + 1]) { P.push(pos[v * 3], pos[v * 3 + 1], pos[v * 3 + 2]); N.push(nm.getX(v), nm.getY(v), nm.getZ(v)); U.push(...uvOf(pos[v * 3], pos[v * 3 + 1] - FLOOR, pos[v * 3 + 2])); } I.push(b, b + 1, b + 2, b + 1, b + 3, b + 2); } const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); o.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); o.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); o.setIndex(I); return o; };
  const vy = y => (y - SY0) / (SY1 - SY0);
  return [take([[0, split], [full - 1 - split, full - 1]], (x, y) => [(x - SX0) / (SX1 - SX0), vy(y)]), take([[split, full - 1 - split]], (x, y, z) => [0.5 - z / 1.02, vy(y)])];
}
const lerp1 = (a, b, t) => a + (b - a) * t, cat = (a, b, c, d, t) => 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);
// one drawing, three uses: colour, roughness + metalness, light
const LOOK = {
  color: { paint: '#eef2f7', glass: '#070b12', black: '#15191f', plastic: '#2a3038', seam: '#8f9bab', chrome: '#cfd7e2', orange: ORANGE, navy: '#0a2445', lamp: '#f4f9ff', amber: '#ffb347' },
  pbr: { paint: '#00500a', glass: '#000c46', black: '#007a10', plastic: '#009a05', seam: '#00a000', chrome: '#0038e0', orange: '#00500a', navy: '#00500a', lamp: '#002010', amber: '#003010' },
  glow: { lamp: '#ffffff', amber: '#ff9a30' }
};
function cabMaps(draw, w, h) {
  const mk = mode => { const t = drawTexture(w, h, x => { const c = k => LOOK[mode][k] || '#000'; x.fillStyle = c('paint'); x.fillRect(0, 0, w, h); draw(x, c, mode); }); if (mode === 'pbr') t.colorSpace = THREE.NoColorSpace; return t; };
  const pbr = mk('pbr'); return { map: mk('color'), roughnessMap: pbr, metalnessMap: pbr, emissiveMap: mk('glow') };
}
const cabMat = o => new THREE.MeshPhysicalMaterial({ roughness: 1, metalness: 1, clearcoat: 0.9, clearcoatRoughness: 0.08, emissive: '#fff', emissiveIntensity: 2.6, ...o });
function drawSide(W, H) {
  const X = x => (x - SX0) / (SX1 - SX0) * W, Y = y => (1 - (y - SY0) / (SY1 - SY0)) * H, u = W / (SX1 - SX0);
  return (x, c, mode) => {
    const path = (pts, r = 14) => { x.beginPath(); pts.forEach((p, i) => { const a = pts[(i + pts.length - 1) % pts.length], b = pts[(i + 1) % pts.length]; if (!i) x.moveTo((X(a[0]) + X(p[0])) / 2, (Y(a[1]) + Y(p[1])) / 2); x.arcTo(X(p[0]), Y(p[1]), X(b[0]), Y(b[1]), p[2] ?? r); x.lineTo((X(p[0]) + X(b[0])) / 2, (Y(p[1]) + Y(b[1])) / 2); }); x.closePath(); };
    if (mode === 'color') { const g = x.createLinearGradient(0, Y(0.75), 0, Y(0.1)); g.addColorStop(0, 'rgba(70,86,110,0)'); g.addColorStop(1, 'rgba(70,86,110,.42)'); x.fillStyle = g; x.fillRect(0, 0, W, H); } // road dust and shade towards the ground
    // accent band that rises from the wheel arch to the roof
    x.fillStyle = c('navy'); path([[2.6, 0.2, 1], [2.86, 0.2, 1], [2.86, 0.62, 60], [2.79, 1.7, 1], [2.6, 1.7, 1]]); x.fill(); x.fillStyle = c('orange'); path([[2.86, 0.2, 1], [2.885, 0.2, 1], [2.885, 0.62, 60], [2.815, 1.7, 1], [2.79, 1.7, 1], [2.86, 0.62, 60]]); x.fill();
    // door, window, corner glass
    x.strokeStyle = c('seam'); x.lineWidth = 4.5; path([[2.93, 0.33], [2.93, 1.315, 26], [3.43, 1.315, 30], [3.535, 0.93], [3.545, 0.46], [3.33, 0.33, 30]]); x.stroke();
    x.strokeStyle = c('black'); x.lineWidth = 9; x.fillStyle = c('glass'); path([[2.965, 0.885], [2.965, 1.285, 22], [3.415, 1.285, 30], [3.505, 0.95, 18], [3.36, 0.86, 24]], 16); x.fill(); x.stroke();
    x.lineWidth = 7; x.beginPath(); x.moveTo(X(3.33), Y(1.285)); x.lineTo(X(3.372), Y(0.868)); x.stroke();
    if (mode === 'color') { const g = x.createLinearGradient(X(2.97), Y(1.28), X(3.4), Y(0.88)); g.addColorStop(0, 'rgba(120,150,190,.34)'); g.addColorStop(0.5, 'rgba(120,150,190,.06)'); g.addColorStop(1, 'rgba(120,150,190,.2)'); x.fillStyle = g; path([[2.975, 0.9], [2.975, 1.275, 22], [3.32, 1.275, 6], [3.36, 0.88, 6]], 14); x.fill(); }
    x.fillStyle = c('plastic'); x.beginPath(); x.roundRect(X(2.965), Y(0.8), 0.1 * u, 0.028 * u, 10); x.fill(); x.fillStyle = c('chrome'); x.beginPath(); x.roundRect(X(2.972), Y(0.794), 0.084 * u, 0.012 * u, 6); x.fill();
    // roof fairing joint, lower body in plastic, lamps
    x.strokeStyle = c('seam'); x.lineWidth = 4; x.beginPath(); x.moveTo(X(2.66), Y(1.38)); x.lineTo(X(3.5), Y(1.36)); x.stroke();
    x.fillStyle = c('plastic'); path([[2.6, 0.05, 1], [2.6, 0.315, 1], [3.3, 0.315, 1], [3.36, 0.235, 24], [3.75, 0.235, 1], [3.75, 0.05, 1]]); x.fill(); x.beginPath(); x.arc(X(STEER), Y(0.2), 0.272 * u, 0, 7); x.fill();
    x.fillStyle = c('black'); path([[3.43, 0.3, 10], [3.75, 0.3, 1], [3.75, 0.455, 1], [3.5, 0.43, 24]]); x.fill(); x.fillStyle = c('lamp'); path([[3.49, 0.396, 4], [3.75, 0.418, 1], [3.75, 0.432, 1], [3.5, 0.41, 4]], 4); x.fill();
    x.fillStyle = c('amber'); x.beginPath(); x.roundRect(X(3.425), Y(0.55), 0.07 * u, 0.014 * u, 6); x.fill();
    if (mode === 'color') { x.save(); drawLogo(x, X(3.045), Y(0.735), 0.17 * u, { mark: true, web: '#0a2445', core: ORANGE }); x.restore(); }
    x.globalCompositeOperation = 'destination-out'; x.beginPath(); x.arc(X(STEER), Y(0.2), 0.238 * u, 0, 7); x.fill(); x.fillRect(X(2.6), Y(0.2), X(STEER) - X(2.6), H); x.globalCompositeOperation = 'source-over'; // wheel arch
  };
}
function drawFront(W, H) {
  const X = z => (0.5 + z / 1.02) * W, Y = y => (1 - (y - SY0) / (SY1 - SY0)) * H, u = W / 1.02;
  return (x, c, mode) => {
    const box = (z0, y0, z1, y1, r = 12) => { x.beginPath(); x.roundRect(X(z0), Y(y1), (z1 - z0) * u, Y(y0) - Y(y1), r); }, trap = (a, b, y0, y1, r = 24) => { x.beginPath(); x.moveTo(X(0), Y(y1)); x.arcTo(X(b), Y(y1), X(a), Y(y0), r); x.arcTo(X(a), Y(y0), X(0), Y(y0), r); x.arcTo(X(-a), Y(y0), X(-b), Y(y1), r); x.arcTo(X(-b), Y(y1), X(0), Y(y1), r); x.closePath(); };
    if (mode === 'color') { const g = x.createLinearGradient(0, Y(0.7), 0, Y(0.1)); g.addColorStop(0, 'rgba(70,86,110,0)'); g.addColorStop(1, 'rgba(70,86,110,.42)'); x.fillStyle = g; x.fillRect(0, 0, W, H); }
    x.fillStyle = c('glass'); trap(0.505, 0.47, 0.885, 1.33, 34); x.fill(); x.strokeStyle = c('black'); x.lineWidth = 12; x.stroke();
    if (mode === 'color') { const g = x.createLinearGradient(X(-0.4), Y(1.3), X(0.3), Y(0.9)); g.addColorStop(0, 'rgba(130,160,200,.3)'); g.addColorStop(0.45, 'rgba(130,160,200,.05)'); g.addColorStop(0.7, 'rgba(130,160,200,.16)'); g.addColorStop(1, 'rgba(130,160,200,.02)'); x.fillStyle = g; trap(0.49, 0.455, 0.9, 1.315, 30); x.fill(); x.fillStyle = 'rgba(0,0,0,.55)'; box(-0.47, 0.885, 0.47, 0.935, 8); x.fill(); }
    x.strokeStyle = c('seam'); x.lineWidth = 4; x.beginPath(); x.moveTo(X(-0.51), Y(0.835)); x.lineTo(X(0.51), Y(0.835)); x.moveTo(X(-0.51), Y(1.375)); x.lineTo(X(0.51), Y(1.375)); x.stroke();
    x.fillStyle = c('black'); trap(0.3, 0.345, 0.335, 0.735, 40); x.fill(); x.strokeStyle = c('chrome'); x.lineWidth = 7; x.stroke();
    x.fillStyle = c('plastic'); box(-0.6, 0.05, 0.6, 0.235, 0); x.fill(); x.fillStyle = c('black'); box(-0.26, 0.125, 0.26, 0.21, 14); x.fill(); x.fillStyle = c('chrome'); box(-0.105, 0.24, 0.105, 0.29, 5); x.fill();
    for (const s of [1, -1]) { // lamp units
      x.save(); if (s < 0) { x.translate(W, 0); x.scale(-1, 1); } x.fillStyle = c('black'); x.beginPath(); x.moveTo(X(0.31), Y(0.3)); x.lineTo(X(0.6), Y(0.3)); x.lineTo(X(0.6), Y(0.46)); x.lineTo(X(0.335), Y(0.425)); x.closePath(); x.fill();
      x.fillStyle = c('lamp'); x.beginPath(); x.moveTo(X(0.338), Y(0.392)); x.lineTo(X(0.6), Y(0.424)); x.lineTo(X(0.6), Y(0.438)); x.lineTo(X(0.338), Y(0.406)); x.closePath(); x.fill(); for (const z of [0.365, 0.425]) { x.fillStyle = c('chrome'); x.beginPath(); x.arc(X(z), Y(0.35), 0.026 * u, 0, 7); x.fill(); x.fillStyle = c('lamp'); x.beginPath(); x.arc(X(z), Y(0.35), 0.018 * u, 0, 7); x.fill(); }
      x.fillStyle = c('lamp'); x.beginPath(); x.roundRect(X(0.35), Y(0.185), 0.07 * u, 0.022 * u, 8); x.fill(); x.restore();
    }
    if (mode === 'color') { const k = 0.082 * u, w = k * LOGO_W / LOGO_H; drawLogo(x, W / 2 - w / 2, Y(0.783) - k / 2 + 2, k, { web: '#0a2445', core: ORANGE, word: '#0a2445' }); }
  };
}
// Corrugated box; the paint is projected from the side, so the logo follows the ribs.
function box40() {
  const g = new THREE.Group(), a = L40 / 2, h = CH / 2, w = 0.488, N = 34, step = (L40 - 0.12) / N, d = 0.017, prof = []; for (let i = 0; i < N; i++) { const x = -a + 0.06 + i * step; prof.push([x, 0], [x + step * 0.3, 0], [x + step * 0.42, d], [x + step * 0.88, d]); } prof.push([a - 0.06, 0]);
  const P = [], U = [], y0 = -h + 0.055, y1 = h - 0.045; for (const s of [1, -1]) for (let i = 0; i < prof.length - 1; i++) { const [p, q] = s > 0 ? [prof[i], prof[i + 1]] : [prof[i + 1], prof[i]], v = ([x, z], y) => { P.push(x, y, s * (w - z)); U.push(s > 0 ? x / L40 + 0.5 : 0.5 - x / L40, (y + h) / CH); }; v(p, y0); v(q, y0); v(p, y1); v(q, y0); v(q, y1); v(p, y1); }
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); sg.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); sg.computeVertexNormals();
  const tex = drawTexture(2560, 556, (x, W, H) => { x.fillStyle = '#14345d'; x.fillRect(0, 0, W, H); const gr = x.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, 'rgba(255,255,255,.05)'); gr.addColorStop(0.6, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(0,0,0,.3)'); x.fillStyle = gr; x.fillRect(0, 0, W, H); for (let i = 0; i < 520; i++) { const p = Math.random(), l = 20 + Math.random() * 150; x.fillStyle = `rgba(${i % 3 ? '10,22,46' : '150,170,200'},${Math.random() * 0.07})`; x.fillRect(p * W, i % 2 ? 0 : H - l, 1 + Math.random() * 4, l); } drawLogo(x, W / 2 - 250 * LOGO_W / LOGO_H / 2, 140, 250, { core: ORANGE }); x.fillStyle = 'rgba(255,255,255,.85)'; x.font = '700 30px Inter,Arial,sans-serif'; x.direction = 'ltr'; x.textAlign = 'right'; x.fillText("40'", W - 70, 74); });
  const sides = new THREE.Mesh(sg, new THREE.MeshStandardMaterial({ map: tex, roughness: 0.5, metalness: 0.15 })); sides.castShadow = sides.receiveShadow = true; g.add(sides);
  const b = new Builder(), m = new Builder(), c = '#102c50', c2 = '#1b4270';
  for (const z of [1, -1]) { b.box(L40 - 0.06, 0.05, 0.03, c, [0, -h + 0.03, z * 0.482]).box(L40 - 0.06, 0.035, 0.03, c2, [0, h - 0.03, z * 0.482]); for (const x of [1, -1]) b.box(0.06, CH - 0.04, 0.05, c2, [x * (a - 0.03), 0, z * 0.474]); }
  b.box(L40 - 0.1, 0.012, 0.95, c, [0, h - 0.03, 0]).box(L40 - 0.1, 0.02, 0.95, '#1a2331', [0, -h + 0.04, 0]); for (let i = 0; i < 46; i++) b.box(0.045, 0.012, 0.9, c2, [-a + 0.12 + i * (L40 - 0.24) / 45, h - 0.02, 0]);
  b.box(0.02, CH - 0.08, 0.9, c, [a - 0.03, 0, 0]); for (let i = 0; i < 9; i++) b.box(0.02, CH - 0.12, 0.05, c2, [a - 0.014, 0, -0.4 + i * 0.1]);
  for (const s of [1, -1]) { b.box(0.024, CH - 0.1, 0.44, c, [-a + 0.02, 0, s * 0.225]); for (const y of [-0.36, -0.12, 0.12, 0.36]) b.box(0.012, 0.03, 0.4, c2, [-a + 0.004, y, s * 0.225]); for (const z of [0.12, 0.32]) { m.cyl(0.011, 0.011, CH - 0.08, '#b9c3cf', [-a - 0.008, 0, s * z], [0, 0, 0], 10).box(0.02, 0.02, 0.12, '#b9c3cf', [-a - 0.014, -0.08, s * (z - 0.04)]); } }
  for (const x of [1, -1]) for (const y of [1, -1]) for (const z of [1, -1]) b.box(0.075, 0.05, 0.068, '#33527f', [x * (a - 0.034), y * (h - 0.025), z * 0.468]);
  put(g, b, std({ roughness: 0.5, metalness: 0.15 })); put(g, m, std({ roughness: 0.35, metalness: 0.7 })); return g;
}
export function buildTruck() {
  const g = new THREE.Group(), y = v => FLOOR + v, wheels = [], matt = new Builder(), metal = new Builder(), body = new Builder(), lamp = new Builder(), red = new Builder(), dark = '#1a1f27', black = '#0e1116', frame = '#2b3440', steel = '#b4bdc9', white = '#eef2f7';
  g.add(box40());
  const [side, front_] = cabShell(), W = 1100, sm = new THREE.Mesh(side, cabMat({ ...cabMaps(drawSide(W, Math.round(W * (SY1 - SY0) / (SX1 - SX0))), W, Math.round(W * (SY1 - SY0) / (SX1 - SX0))), alphaTest: 0.5, side: THREE.DoubleSide })), fm = new THREE.Mesh(front_, cabMat(cabMaps(drawFront(W, Math.round(W * (SY1 - SY0) / 1.02)), W, Math.round(W * (SY1 - SY0) / 1.02)))); for (const m of [sm, fm]) { m.castShadow = m.receiveShadow = true; g.add(m); }
  body.box(0.26, 0.02, 0.8, white, [2.8, y(1.612), 0]).box(0.02, 1.2, 0.86, '#59636f', [XB + 0.012, y(0.98), 0]); matt.box(0.9, 0.05, 0.9, black, [3.15, y(0.44), 0]);
  // --- face: slats, visor, wipers, lenses
  for (let i = 0; i < 6; i++) matt.round(0.03, 0.026, 0.58 + i * 0.013, 0.008, '#39414c', [3.648, y(0.375 + i * 0.062), 0]); for (let i = 0; i < 6; i++) metal.box(0.006, 0.006, 0.57 + i * 0.013, steel, [3.664, y(0.389 + i * 0.062), 0]);
  const vis = new THREE.Shape(); vis.moveTo(0, 0); for (let i = 0; i <= 20; i++) { const z = -0.47 + i * 0.047; vis[i ? 'lineTo' : 'moveTo'](z, 0.1 - 0.075 * Math.pow(Math.abs(z / 0.47), 2.4)); } for (let i = 20; i >= 0; i--) { const z = -0.47 + i * 0.047; vis.lineTo(z, 0.03 - 0.085 * Math.pow(Math.abs(z / 0.47), 2.4)); } const vg = new THREE.ExtrudeGeometry(vis, { depth: 0.012, bevelEnabled: true, bevelThickness: 0.004, bevelSize: 0.004, bevelSegments: 2 }); vg.rotateX(-Math.PI / 2); vg.rotateY(-Math.PI / 2); vg.rotateZ(-0.32); matt.add(vg, black, [3.47, y(1.345), 0]);
  for (const z of [-0.24, 0.14]) matt.beam([3.632, y(0.868), z], [3.6, y(0.965), z + 0.27], 0.01, black).beam([3.628, y(0.9), z + 0.06], [3.59, y(1.0), z + 0.3], 0.007, black);
  for (const z of [-0.36, -0.18, 0, 0.18, 0.36]) lamp.round(0.03, 0.012, 0.045, 0.005, '#ffb35c', [3.36 - Math.abs(z) * 0.12, y(1.452), z]);
  for (const s of [1, -1]) {
    // mirrors, steps, side air guides
    matt.beam([3.44, y(1.27), s * 0.47], [3.55, y(1.25), s * 0.6], 0.018, dark).beam([3.52, y(0.93), s * 0.49], [3.555, y(0.96), s * 0.6], 0.016, dark); body.round(0.07, 0.2, 0.1, 0.03, white, [3.56, y(1.14), s * 0.62]).round(0.065, 0.095, 0.1, 0.028, white, [3.56, y(0.98), s * 0.62]); metal.box(0.004, 0.17, 0.08, '#8ea4bf', [3.524, y(1.14), s * 0.62]).box(0.004, 0.07, 0.08, '#8ea4bf', [3.526, y(0.98), s * 0.62]);
    metal.round(0.012, 0.4, 0.012, 0.005, steel, [2.945, y(0.6), s * 0.512]); for (const [h, x] of [[0.15, 3.42], [0.245, 3.4]]) metal.round(0.16, 0.012, 0.04, 0.004, '#7d8896', [x, y(h), s * 0.487]);
    body.add(slab(poly([[2.44, y(0.42), 0.02], [2.7, y(0.42), 0.01], [2.7, y(1.52), 0.01], [2.52, y(1.5), 0.05]]), 0.02, 0.008), '#0a2445', [0, 0, s * 0.484]);
    body.add(slab(poly([[1.92, y(0.115), 0.04], [2.8, y(0.115), 0.02], [2.8, y(0.385), 0.02], [1.92, y(0.385), 0.06]]), 0.03, 0.012), white, [0, 0, s * 0.482]); matt.box(0.86, 0.012, 0.034, '#8f9bab', [2.36, y(0.25), s * 0.483]); lamp.box(0.05, 0.014, 0.006, '#ffae45', [2.36, y(0.34), s * 0.5]);
    matt.add(arch(0.232, 0.262, 0.2, 0.05, Math.PI - 0.05), black, [STEER, y(0.2), s * 0.4]); matt.add(arch(0.228, 0.24, 0.27, 0.2, Math.PI - 0.2), dark, [DRIVE, y(0.2), s * 0.36]);
    // trailer: beams, legs, guard rails, lamps
    matt.add(slab(poly([[-2.36, y(0.33), 0.01], [0.9, y(0.33), 0.03], [1.12, y(0.405), 0.05], [2.36, y(0.405), 0.01], [2.36, y(0.465), 0.01], [-2.36, y(0.465), 0.01]]), 0.05, 0.004), frame, [0, 0, s * 0.2]); matt.box(L40 - 0.1, 0.045, 0.025, frame, [0, y(0.45), s * 0.475]);
    matt.box(0.05, 0.32, 0.05, '#4c5a6e', [0.98, y(0.27), s * 0.3]).box(0.13, 0.02, 0.13, '#4c5a6e', [0.98, y(0.105), s * 0.3]).beam([0.98, y(0.2), s * 0.3], [0.72, y(0.42), s * 0.22], 0.024, '#4c5a6e');
    for (const h of [0.17, 0.27]) metal.round(1.14, 0.035, 0.014, 0.006, '#c4ccd7', [0.24, y(h), s * 0.478]); for (const x of [-0.2, 0.24, 0.7]) matt.box(0.025, 0.3, 0.02, frame, [x, y(0.3), s * 0.465]); for (const x of [-2.2, -0.42, 0.24, 1.2, 2.1]) lamp.round(0.045, 0.018, 0.008, 0.004, '#ffae45', [x, y(0.445), s * 0.492]);
    for (const x of TRI) matt.add(arch(0.212, 0.222, 0.16, 0.5, Math.PI - 0.5), '#39434f', [x, y(0.2), s * 0.41]);
    red.round(0.02, 0.06, 0.2, 0.008, '#ff2a1c', [-2.41, y(0.32), s * 0.35]); matt.box(0.012, 0.17, 0.2, dark, [-2.1, y(0.18), s * 0.4]);
    metal.add(new THREE.CapsuleGeometry(0.085, 0.3, 6, 18), '#9aa5b2', [-2.05 + 1.6, y(0.33), s * 0.3], [0, 0, Math.PI / 2]);
  }
  for (let i = 0; i < 9; i++) matt.box(0.05, 0.05, 0.94, frame, [-2.3 + i * 0.57, y(0.44), 0]); matt.box(0.05, 0.1, 0.94, dark, [-2.37, y(0.33), 0]).round(0.04, 0.05, 0.94, 0.012, '#c4ccd7', [-2.38, y(0.18), 0]); metal.box(0.006, 0.05, 0.2, '#eef2f7', [-2.402, y(0.26), 0]);
  // --- chassis of the tractor
  for (const z of [-0.17, 0.17]) matt.box(2.2, 0.09, 0.045, frame, [2.35, y(0.32), z]); matt.box(0.7, 0.2, 0.6, black, [3.1, y(0.36), 0]).cyl(0.18, 0.19, 0.03, '#3a4454', [DRIVE + 0.05, y(0.392), 0], [0, 0, 0], 28);
  for (const x of [DRIVE, STEER, ...TRI]) matt.cyl(0.03, 0.03, 0.8, frame, [x, y(0.2), 0], [Math.PI / 2, 0, 0], 12);
  metal.cyl(0.04, 0.04, 0.5, '#8f9aa8', [2.6, y(0.75), 0.28], [0, 0, 0], 16); for (let i = 0; i < 3; i++) { const c = new THREE.CatmullRomCurve3([[2.66, 0.95], [2.58, 0.7], [2.48, 0.62], [2.41, 0.78]].map(p => new THREE.Vector3(p[0], y(p[1]), (i - 1) * 0.06))); red.add(new THREE.TubeGeometry(c, 20, 0.009, 6), ['#d5352b', '#2f77d8', '#e2b23a'][i]); }
  put(g, body, paint()); put(g, matt, std()); put(g, metal, std({ roughness: 0.32, metalness: 0.75 })); put(g, red, std({ roughness: 0.4, emissive: '#ff2a1c', emissiveIntensity: 0.25 })); put(g, lamp, new THREE.MeshBasicMaterial({ vertexColors: true, color: new THREE.Color(1.7, 1.65, 1.6) }), false);
  const [ws, wd] = [wheelGeometry(false), wheelGeometry(true)], tm = std({ roughness: 0.9, metalness: 0 }), rm = std({ roughness: 0.34, metalness: 0.65 });
  const axle = (x, geo) => { for (const s of [1, -1]) { const spin = new THREE.Group(), sd = new THREE.Group(); sd.rotation.y = s > 0 ? 0 : Math.PI; geo.forEach((q, i) => { const m = new THREE.Mesh(q, i ? rm : tm); m.castShadow = m.receiveShadow = true; sd.add(m); }); spin.add(sd); spin.position.set(x, y(WR), s * 0.425); g.add(spin); wheels.push(spin); } };
  axle(STEER, ws); axle(DRIVE, wd); TRI.forEach(x => axle(x, ws));
  g.userData = { wheels, floor: FLOOR, nose: 3.65 }; return g;
}

// ---------------------------------------------------------------- wide-body freighter (nose towards +x)
const R = 0.95, NOSE = 8.6, TAIL = -8.8;
function hull(x) { // radius y, radius z, centre height at a station
  if (x > 4.7) { const s = Math.max(0, (NOSE - x) / (NOSE - 4.7)), k = Math.pow(Math.max(0, 1 - Math.pow(1 - s, 2.15)), 0.57); return [R * k, R * k * 0.985, -0.25 * Math.pow(1 - s, 1.8)]; }
  if (x < -2.4) { const s = Math.min(1, (-2.4 - x) / (-2.4 - TAIL)), r = R * (1 - 0.9 * Math.pow(s, 1.6)); return [r, r * 0.96, (R - r) * 0.7]; }
  return [R, R * 0.985 + 0.0, 0];
}
function fuselage() {
  const xs = [], seg = 56; for (let i = 0; i <= 22; i++) xs.push(NOSE - (NOSE - 4.7) * Math.pow(i / 22, 1.9)); for (let i = 1; i <= 10; i++) xs.push(4.7 - 7.1 * i / 10); for (let i = 1; i <= 26; i++) xs.push(-2.4 - (-2.4 - TAIL) * i / 26);
  const pos = [], uv = [], idx = [], n = seg + 1;
  xs.forEach(x => { const [ry, rz, cy] = hull(x); for (let j = 0; j <= seg; j++) { const a = j / seg * Math.PI * 2; pos.push(x, cy + Math.cos(a) * ry, Math.sin(a) * rz); uv.push((NOSE - x) / (NOSE - TAIL), 1 - j / seg); } });
  for (let i = 0; i < xs.length - 1; i++) for (let j = 0; j < seg; j++) { const a = i * n + j; idx.push(a, a + 1, a + n, a + 1, a + n + 1, a + n); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  const nm = g.attributes.normal; for (let i = 0; i < xs.length; i++) { const a = i * n, b = a + seg, v = new THREE.Vector3().fromBufferAttribute(nm, a).add(new THREE.Vector3().fromBufferAttribute(nm, b)).normalize(); nm.setXYZ(a, v.x, v.y, v.z); nm.setXYZ(b, v.x, v.y, v.z); } // no seam along the top
  return g;
}
function livery() { // canvas: nose at the left edge, top of the fuselage at the top and bottom edges
  return drawTexture(3072, 1536, (x, W, H) => {
    const px = v => (NOSE - v) / (NOSE - TAIL) * W, side = fn => [1, -1].forEach(s => { x.save(); if (s < 0) { x.translate(0, H); x.scale(1, -1); } fn(s); x.restore(); }), ang = d => d / 360 * H;
    x.fillStyle = '#f8fafd'; x.fillRect(0, 0, W, H);
    side(() => { // belly colour that sweeps up into the tail, with an orange edge
      const sweep = (o) => { x.beginPath(); x.moveTo(px(7.4), ang(180)); x.bezierCurveTo(px(6), ang(134 + o), px(3), ang(126 + o), px(-1.5), ang(124 + o)); x.bezierCurveTo(px(-4.2), ang(120 + o), px(-4.9), ang(60 + o), px(-6.0), ang(o)); x.lineTo(W, ang(0)); x.lineTo(W, ang(180)); x.closePath(); x.fill(); };
      x.fillStyle = ORANGE; sweep(-6); x.fillStyle = NAVY; sweep(0);
      x.strokeStyle = 'rgba(60,80,110,.2)'; x.lineWidth = 2; for (let v = 6.2; v > -5; v -= 1.15) { x.beginPath(); x.moveTo(px(v), 0); x.lineTo(px(v), ang(180)); x.stroke(); }
      x.strokeStyle = 'rgba(50,72,105,.55)'; x.lineWidth = 4; const door = (a, b, c, d, r) => { x.beginPath(); x.roundRect(px(a), ang(c), px(b) - px(a), ang(d) - ang(c), r); x.stroke(); };
      door(6.35, 5.95, 62, 104, 14); door(-2.15, -3.75, 38, 100, 18); x.fillStyle = '#1a2a42'; x.beginPath(); x.roundRect(px(6.21), ang(72), 20, 34, 8); x.fill();
    });
    [1, -1].forEach(s => { // titles read correctly from both sides
      const h = 0.92, w = h * LOGO_W / LOGO_H, ky = (H / (Math.PI * 2 * R)) / (W / (NOSE - TAIL)), k = W / (NOSE - TAIL); x.save(); x.translate(px(3.35), s > 0 ? ang(69) : H - ang(69)); x.scale(s > 0 ? -1 : 1, s > 0 ? ky : -ky * -1);
      if (s < 0) x.scale(1, -1); drawLogo(x, -w * k / 2, -h * k / 2, h * k, { web: NAVY, word: NAVY, core: ORANGE }); x.restore();
    });
  });
}
function wing(st, foil = 18, tint) { // stations: [leading x, chord, thickness, y, z]; optional colour by chord position
  const g = smoothSurface(st.map(([lx, ch, th, y, z]) => Array.from({ length: foil * 2 + 1 }, (_, j) => { const w = j <= foil ? j / foil : 2 - j / foil, u = w * w * (3 - 2 * w) * 0.35 + w * w * 0.65, t = th * 2.6 * (Math.sqrt(u) - u) * (1 - 0.35 * u); return [lx - u * ch, y + t * (j <= foil ? 1 : -0.55), z]; })));
  if (tint) { const c = new THREE.Color(), a = []; st.forEach(() => { for (let j = 0; j <= foil * 2; j++) { const w = j <= foil ? j / foil : 2 - j / foil; c.set(tint(w)); a.push(c.r, c.g, c.b); } }); g.setAttribute('color', new THREE.Float32BufferAttribute(a, 3)); }
  return g;
}
function turn(p, seg = 40) { const g = new THREE.LatheGeometry(p.map(([x, r]) => V2(Math.max(r, 0.0001), x)), seg); g.rotateZ(-Math.PI / 2); return g; } // lathe around the x axis: [x, radius]
export function buildPlane() {
  const g = new THREE.Group(), skin = new Builder(), dark = new Builder(), chrome = new Builder(), glass = new Builder(), fans = [];
  const fus = new THREE.Mesh(fuselage(), new THREE.MeshPhysicalMaterial({ map: livery(), roughness: 0.3, metalness: 0.02, clearcoat: 1, clearcoatRoughness: 0.1, side: THREE.DoubleSide })); fus.castShadow = fus.receiveShadow = true; g.add(fus);
  const grey = u => u < 0.12 ? '#f3f6fa' : u > 0.8 ? '#bcc8d8' : '#d6dee9';
  // wing to body fairing
  skin.add(new THREE.SphereGeometry(1, 40, 20), NAVY, [0.5, -0.52, 0], [0, 0, 0], [3.5, 0.6, 1.1]);
  for (const z of [1, -1]) {
    skin.add(wing([[2.95, 4.4, 0.46, -0.5, 0], [2.42, 3.85, 0.44, -0.47, z * 0.8], [1.05, 2.45, 0.28, -0.3, z * 2.9], [-0.65, 1.5, 0.16, -0.03, z * 5.5], [-2.2, 0.76, 0.08, 0.28, z * 7.85], [-2.44, 0.62, 0.06, 0.38, z * 8.15]], 18, grey), '#fff');
    skin.add(wing([[-2.44, 0.62, 0.06, 0.38, z * 8.15], [-2.62, 0.54, 0.05, 0.52, z * 8.32], [-2.86, 0.44, 0.045, 0.82, z * 8.43], [-3.25, 0.26, 0.03, 1.36, z * 8.52]]), ORANGE);
    skin.add(wing([[-6.05, 1.95, 0.24, 0.4, 0], [-6.3, 1.8, 0.22, 0.44, z * 0.3], [-7.95, 0.72, 0.09, 0.74, z * 3.15], [-8.1, 0.6, 0.05, 0.76, z * 3.25]], 18, grey), '#fff');
    for (const [fz, fx, fy, k] of [[1.75, -1.35, -0.5, 1.15], [3.85, -1.35, -0.3, 1], [5.7, -2.0, -0.09, 0.8]]) skin.add(new THREE.SphereGeometry(1, 20, 12), '#c4cfdd', [fx, fy, z * fz], [0, 0, 0.05], [0.68 * k, 0.11 * k, 0.085 * k]);
    // engine: nacelle, chrome lip, fan, core, pylon
    const ex = 0.55, ey = -1.12, ez = z * 2.8, at = [ex, ey, ez];
    skin.add(turn([[0.02, 0.41], [0.5, 0.49], [1.1, 0.555], [1.65, 0.565], [2.0, 0.535]]), NAVY, at); skin.add(turn([[0.46, 0.4915], [0.56, 0.503]]), ORANGE, at, [0, 0, 0], [1, 1.004, 1.004]);
    chrome.add(turn([[2.0, 0.535], [2.12, 0.5], [2.16, 0.465], [2.12, 0.435], [1.98, 0.425]]), '#f1f5fa', at); dark.add(turn([[1.98, 0.425], [1.6, 0.43], [1.45, 0.43]]), '#5b6777', at).add(turn([[0.02, 0.41], [0.02, 0.27]]), '#1b222d', at);
    chrome.add(turn([[0.3, 0.29], [-0.15, 0.25], [-0.4, 0.2]]), '#8b95a3', at).add(turn([[-0.38, 0.13], [-0.62, 0.075], [-0.85, 0.01]]), '#79838f', at); dark.cyl(0.43, 0.43, 0.02, '#0a0e14', [ex + 1.5, ey, ez], [0, 0, Math.PI / 2], 32);
    const fan = new THREE.Group(), fb = new Builder(); for (let i = 0; i < 22; i++) { const a = i / 22 * 6.2832; fb.add(new THREE.BoxGeometry(0.014, 0.33, 0.1), '#4a5564', [0, Math.cos(a) * 0.255, Math.sin(a) * 0.255], [a, 0.75, 0]); } fb.add(turn([[-0.02, 0.115], [0.1, 0.09], [0.2, 0.045], [0.25, 0.001]], 24), '#e9eef5').box(0.05, 0.02, 0.05, '#20293a', [0.11, 0.075, 0], [0, 0, -0.6]);
    put(fan, fb, std({ roughness: 0.35, metalness: 0.7 }), false); fan.position.set(ex + 1.62, ey, ez); g.add(fan); fans.push(fan);
    skin.add(slab(poly([[1.75, -0.6, 0.05], [2.0, -0.68, 0.05], [1.35, -0.32, 0.15], [-0.7, -0.4, 0.05], [-0.35, -0.72, 0.1], [0.5, -0.72, 0.05]]), 0.1, 0.03), '#dbe3ee', [0, 0, ez]);
  }
  // fin (built flat, then stood up) and its dorsal fillet
  skin.add(wing([[-4.75, 3.35, 0.24, 0, 0.55], [-5.35, 2.75, 0.23, 0, 1.05], [-7.25, 1.3, 0.11, 0, 4.0], [-7.42, 1.1, 0.05, 0, 4.12]]), NAVY, [0, 0, 0], [-Math.PI / 2, 0, 0]);
  skin.add(wing([[-3.5, 2.4, 0.09, 0, 0.8], [-4.7, 1.4, 0.09, 0, 1.12], [-5.3, 0.8, 0.05, 0, 1.4]]), NAVY, [0, 0, 0], [-Math.PI / 2, 0, 0]);
  chrome.add(turn([[TAIL + 0.03, 0.09], [TAIL - 0.12, 0.06]], 20), '#7b8694', [0, 0.6, 0]);
  // flight deck glazing follows the nose surface
  const patch = (x0, x1, a0, a1, z, lift = 1.006, nx = 8, na = 8) => { const P = [], I = []; for (let i = 0; i <= nx; i++) for (let j = 0; j <= na; j++) { const u = i / nx, a = (a0 + (a1 - a0) * j / na) * Math.PI / 180, x = x0[0] + (x0[1] - x0[0]) * j / na + ((x1[0] + (x1[1] - x1[0]) * j / na) - (x0[0] + (x0[1] - x0[0]) * j / na)) * u, [ry, rz, cy] = hull(x); P.push(x, cy + ry * lift * Math.cos(a), rz * lift * Math.sin(a) * z); }
    const q = (i, j) => i * (na + 1) + j; for (let i = 0; i < nx; i++) for (let j = 0; j < na; j++) z > 0 ? I.push(q(i, j), q(i + 1, j + 1), q(i + 1, j), q(i, j), q(i, j + 1), q(i + 1, j + 1)) : I.push(q(i, j), q(i + 1, j), q(i + 1, j + 1), q(i, j), q(i + 1, j + 1), q(i, j + 1)); const m = new THREE.BufferGeometry(); m.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); m.setIndex(I); m.computeVertexNormals(); return m; };
  for (const z of [1, -1]) { glass.add(patch([7.3, 7.22], [7.82, 7.72], 2, 30, z), '#0b1524').add(patch([7.18, 7.02], [7.68, 7.42], 33, 56, z), '#0b1524').add(patch([6.98, 6.78], [7.36, 7.1], 59, 73, z), '#0b1524'); }
  put(g, skin, paint({ side: THREE.DoubleSide, roughness: 0.34 })); put(g, dark, std({ side: THREE.DoubleSide })); put(g, chrome, std({ roughness: 0.16, metalness: 0.95, side: THREE.DoubleSide })); put(g, glass, new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.04, metalness: 0.4, clearcoat: 1, side: THREE.DoubleSide }), false);
  const mk = drawTexture(512, 512, x => drawLogo(x, 16, 16, 480, { mark: true, core: ORANGE }));
  for (const s of [1, -1]) { const d = decal(mk, 1.5, 1.5); d.position.set(-7.12, 2.35, s * 0.125); d.rotation.x = -s * 0.03; if (s < 0) d.rotation.y = Math.PI; g.add(d); }
  const lights = new THREE.Group(); [['#ff3b30', -8.45], ['#30ff7a', 8.45]].forEach(([c, z]) => { const s = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(4) })); s.position.set(-2.5, 0.45, z); lights.add(s); }); g.add(lights);
  g.userData = { lights, fans }; return g;
}
