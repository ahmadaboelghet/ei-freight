// Procedural models: everything is built in code, no external 3D files.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

export const CL = 2.4, CH = 1.04, CW = 1; // container length / height / width
export const ORANGE = '#ff641e'; // the core of the Spider mark

const M = new THREE.Matrix4(), E = new THREE.Euler(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), S = new THREE.Vector3();

// Collects coloured parts and merges them into one mesh.
export class Builder {
  constructor() { this.parts = []; }
  add(geo, color, pos = [0, 0, 0], rot = [0, 0, 0], scale = [1, 1, 1]) {
    let g = geo.index ? geo.toNonIndexed() : geo.clone();
    for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal' && k !== 'color') g.deleteAttribute(k);
    if (!g.attributes.normal) g.computeVertexNormals();
    if (!g.attributes.color) {
      const c = new THREE.Color(color), n = g.attributes.position.count, a = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; }
      g.setAttribute('color', new THREE.BufferAttribute(a, 3));
    }
    g.applyMatrix4(M.compose(P.set(...pos), Q.setFromEuler(E.set(...rot)), S.set(...scale)));
    g.morphAttributes = {};
    this.parts.push(g);
    return this;
  }
  box(w, h, d, color, pos, rot) { return this.add(new THREE.BoxGeometry(w, h, d), color, pos, rot); }
  round(w, h, d, r, color, pos, rot) { return this.add(new RoundedBoxGeometry(w, h, d, 3, r), color, pos, rot); }
  cyl(r1, r2, h, color, pos, rot, seg = 20) { return this.add(new THREE.CylinderGeometry(r1, r2, h, seg), color, pos, rot); }
  // straight beam between two points
  beam(a, b, t, color) {
    const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A), len = d.length();
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(1, 0, 0), d.normalize());
    const e = new THREE.Euler().setFromQuaternion(q), m = A.add(B).multiplyScalar(0.5);
    return this.box(len, t, t, color, [m.x, m.y, m.z], [e.x, e.y, e.z]);
  }
  geometry() { return mergeGeometries(this.parts, false); }
  mesh(opts = {}) {
    const m = new THREE.Mesh(this.geometry(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0.15, ...opts }));
    m.castShadow = m.receiveShadow = true;
    return m;
  }
}

function surface(rows, color) { // rows: array of arrays of [x,y,z]; builds a quad grid
  const pos = [];
  for (let i = 0; i < rows.length - 1; i++) for (let j = 0; j < rows[i].length - 1; j++) {
    const a = rows[i][j], b = rows[i][j + 1], c = rows[i + 1][j], d = rows[i + 1][j + 1];
    pos.push(...a, ...b, ...c, ...b, ...d, ...c);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  return g;
}

export function smoothSurface(rows) { // indexed version with shared normals
  const pos = [], idx = [], n = rows[0].length;
  rows.forEach(r => r.forEach(p => pos.push(...p)));
  for (let i = 0; i < rows.length - 1; i++) for (let j = 0; j < n - 1; j++) {
    const a = i * n + j; idx.push(a, a + 1, a + n, a + 1, a + n + 1, a + n);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  return g;
}

// ---------------------------------------------------------------- container
export function containerGeometry() {
  const b = new Builder(), L = CL, H = CH, W = CW, ribs = 15, dep = 0.035;
  const W0 = '#ffffff', D = '#b9bec6', K = '#8b919b';
  const span = L - 0.2, step = span / ribs, prof = [];
  for (let i = 0; i < ribs; i++) {
    const x = -span / 2 + i * step;
    prof.push([x, 0], [x + step * 0.3, 0], [x + step * 0.45, dep], [x + step * 0.85, dep]);
  }
  prof.push([span / 2, 0]);
  const zb = W / 2 - 0.045, y0 = -H / 2 + 0.08, y1 = H / 2 - 0.06;
  b.add(surface([prof.map(p => [p[0], y1, zb - dep + p[1]]), prof.map(p => [p[0], y0, zb - dep + p[1]])].map(r => r.slice().reverse())), W0);
  b.add(surface([prof.map(p => [p[0], y1, -zb + dep - p[1]]), prof.map(p => [p[0], y0, -zb + dep - p[1]])]), W0);
  b.add(surface([prof.map(p => [p[0], y1 + p[1] * 0.5, -W / 2 + 0.05]), prof.map(p => [p[0], y1 + p[1] * 0.5, W / 2 - 0.05])].map(r => r.slice().reverse())), W0);
  b.box(L - 0.1, 0.05, W - 0.08, K, [0, -H / 2 + 0.06, 0]);
  // frame
  for (const z of [-1, 1]) {
    b.box(L, 0.07, 0.07, D, [0, H / 2 - 0.035, z * (W / 2 - 0.035)]);
    b.box(L, 0.09, 0.07, D, [0, -H / 2 + 0.045, z * (W / 2 - 0.035)]);
    for (const x of [-1, 1]) {
      b.box(0.09, H, 0.08, D, [x * (L / 2 - 0.045), 0, z * (W / 2 - 0.04)]);
      for (const y of [-1, 1]) b.box(0.12, 0.09, 0.1, K, [x * (L / 2 - 0.055), y * (H / 2 - 0.04), z * (W / 2 - 0.045)]);
    }
  }
  for (const x of [-1, 1]) b.box(0.07, 0.07, W, D, [x * (L / 2 - 0.035), H / 2 - 0.035, 0]).box(0.07, 0.09, W, D, [x * (L / 2 - 0.035), -H / 2 + 0.045, 0]);
  b.box(0.03, H - 0.12, W - 0.12, W0, [L / 2 - 0.05, 0, 0]);           // door end
  b.box(0.03, H - 0.12, W - 0.12, W0, [-L / 2 + 0.05, 0, 0]);
  b.box(0.02, H - 0.14, 0.014, K, [L / 2 - 0.03, 0, 0]);
  for (const z of [-0.3, -0.13, 0.13, 0.3]) b.box(0.028, H - 0.14, 0.026, D, [L / 2 - 0.022, 0, z]);
  for (const z of [-0.215, 0.215]) b.box(0.03, 0.03, 0.17, K, [L / 2 - 0.018, -0.12, z]);
  return b.geometry();
}

// ---------------------------------------------------------------- ship (bow towards +x)
export const SHIP = { L: 47, beam: 8.8, deck: 2.6 };
export function buildShip() {
  const g = new THREE.Group(), b = new Builder(), glow = new Builder();
  const { L, beam, deck } = SHIP, HB = beam / 2;
  const navy = '#0c2c5c', red = '#8e2f22', white = '#eef3fa', grey = '#7f8ea3', dark = '#23344e';
  const deckBeam = s => HB * (s < 0.1 ? 0.86 + 1.4 * s : s > 0.8 ? Math.pow(Math.max(0, 1 - Math.pow((s - 0.8) / 0.2, 2.1)), 0.62) : 1);
  const waterBeam = s => HB * (s < 0.16 ? 0.35 + 0.65 * Math.sin((s / 0.16) * Math.PI / 2) : s > 0.72 ? Math.max(0, 1 - Math.pow((s - 0.72) / 0.28, 1.6)) : 1);
  const sheer = s => deck + (s > 0.8 ? Math.pow((s - 0.8) / 0.2, 1.5) * 1.5 : 0);
  const N = 60, bands = [[-1.6, 0.32, red], [0.32, 0.5, white], [0.5, 1, navy]];
  bands.forEach(([a, c, col], bi) => {
    const steps = bi === 2 ? 8 : 2;
    for (const side of [1, -1]) {
      const rows = [];
      for (let j = 0; j <= steps; j++) {
        const row = [];
        for (let i = 0; i <= N; i++) {
          const s = i / N, top = sheer(s) + 0.35;
          const y = bi === 2 ? 0.5 + (top - 0.5) * (j / steps) : a + (c - a) * (j / steps);
          const k = Math.min(1, Math.max(0, (y + 0.2) / (top + 0.2)));
          const half = waterBeam(s) + (deckBeam(s) - waterBeam(s)) * Math.pow(k, 0.75);
          const rake = s > 0.7 ? (s - 0.7) / 0.3 * (y - 0.4) * 1.0 : s < 0.05 ? (0.05 - s) / 0.05 * -(y - 0.4) * 0.35 : 0;
          row.push([(s - 0.5) * (L - 3) + rake, y, side * half]);
        }
        rows.push(side > 0 ? row : row.reverse());
      }
      b.add(smoothSurface(rows), col);
    }
  });
  // transom and deck
  const dr = [[], []];
  for (let i = 0; i <= N; i++) { const s = i / N, h = deckBeam(s) - 0.05, x = (s - 0.5) * (L - 3) + (s > 0.7 ? (s - 0.7) / 0.3 * (sheer(s) - 0.4) : 0); dr[0].push([x, sheer(s), -h]); dr[1].push([x, sheer(s), h]); }
  b.add(surface(dr.map(r => r.slice().reverse())), '#41566f'); b.add(surface(dr), '#41566f');
  b.box(0.2, 4, HB * 1.5, navy, [-(L - 3) / 2 - 0.05, 0.9, 0]);
  // hatch covers + lashing bridges
  for (let i = 0; i < 13; i++) {
    const x = -12.4 + i * 2.62 - 1.31;
    b.box(0.12, 3.2, 0.12, grey, [x, deck + 1.6, -4]).box(0.12, 3.2, 0.12, grey, [x, deck + 1.6, 4]);
    b.box(0.14, 0.12, 8.1, grey, [x, deck + 3.2, 0]).box(0.14, 0.12, 8.1, grey, [x, deck + 1.7, 0]);
  }
  b.box(31.6, 0.35, 7.9, dark, [1.9, deck + 0.18, 0]);
  // superstructure
  const sx = -16.6;
  b.round(3.3, 6.6, 7.6, 0.14, white, [sx, deck + 3.3, 0]);
  for (let i = 0; i < 5; i++) { b.box(3.5, 0.09, 7.9, '#cfd9e6', [sx, deck + 1.3 + i * 1.15, 0]); glow.box(3.36, 0.3, 6.6, '#a9d4ff', [sx, deck + 1.75 + i * 1.15, 0]); }
  b.round(2.7, 1.15, 9.6, 0.12, white, [sx + 0.25, deck + 7.2, 0]);
  glow.box(2.76, 0.42, 9.3, '#bfe0ff', [sx + 0.3, deck + 7.3, 0]);
  b.box(2.9, 0.1, 9.8, '#cfd9e6', [sx + 0.25, deck + 7.82, 0]);
  b.cyl(0.05, 0.08, 2.4, white, [sx, deck + 9, 0]).box(0.12, 0.12, 1.7, white, [sx, deck + 9.3, 0]).box(0.1, 0.24, 1.2, '#dbe4ef', [sx + 0.2, deck + 8.7, 0]);
  b.round(2.3, 4.2, 2.6, 0.2, navy, [sx - 3, deck + 4.2, 0]).box(2.36, 0.8, 2.66, ORANGE, [sx - 3, deck + 5, 0]);
  for (const z of [-0.6, 0, 0.6]) b.cyl(0.17, 0.17, 1, dark, [sx - 3, deck + 6.6, z]);
  b.round(3.8, 2, 7.2, 0.14, white, [sx - 2.9, deck + 1, 0]);
  for (const z of [-4.2, 4.2]) b.round(1.5, 0.5, 0.55, 0.22, ORANGE, [sx - 0.1, deck + 2.2, z]);
  // bow gear
  b.cyl(0.07, 0.12, 3.6, white, [19.2, deck + 2.5, 0]).box(0.1, 0.1, 1.2, white, [19.2, deck + 3.6, 0]);
  for (const z of [-0.8, 0.8]) b.cyl(0.34, 0.34, 0.5, grey, [18, deck + 0.7, z], [Math.PI / 2, 0, 0]);
  const hull = b.mesh({ side: THREE.DoubleSide, roughness: 0.42 });
  const win = new THREE.Mesh(glow.geometry(), new THREE.MeshStandardMaterial({ vertexColors: true, color: '#1b3556', roughness: 0.12, metalness: 0.7, emissive: '#5fb2ff', emissiveIntensity: 0.25 }));
  g.add(hull, win); g.userData.windows = win.material;
  return g;
}
// The client's container sits flush in the outer wall of the stack, on the side the camera sees.
export const HERO_SLOT = { bay: 8, row: 6, tier: 4 };
export const slotAt = ({ bay, row, tier }) => [-12.4 + bay * 2.62, SHIP.deck + 0.37 + CH / 2 + tier * (CH + 0.015), (row - 3) * 1.06];
export function shipSlots(count) { // stacking slots, bottom tiers first
  const out = [], H = HERO_SLOT;
  for (let tier = 0; tier < 7; tier++) for (let bay = 0; bay < 12; bay++) for (let row = 0; row < 7; row++) {
    const h = 5 + Math.round(1.4 * Math.sin(bay * 1.9 + 0.6)) - (bay > 9 ? bay - 9 : 0) - ((row === 0 || row === 6) && bay % 3 === 1 ? 1 : 0);
    if (tier < h && !(tier === H.tier && bay === H.bay && row === H.row)) out.push([...slotAt({ bay, row, tier }), tier]);
  }
  return out.slice(0, count);
}

// ---------------------------------------------------------------- ship-to-shore crane (boom along x)
export function buildCrane() {
  const g = new THREE.Group(), b = new Builder(), c1 = '#0f55c9', c2 = '#e8eef7', H = 13.5;
  for (const x of [-3.4, 3.4]) for (const z of [-4.5, 4.5]) {
    b.box(0.5, H, 0.5, c1, [x, H / 2, z]); b.box(1.8, 0.5, 0.7, '#1c2b42', [x, 0.25, z]);
  }
  for (const z of [-4.5, 4.5]) { b.box(7.3, 0.55, 0.45, c1, [0, 5.4, z]).box(7.3, 0.55, 0.45, c1, [0, H, z]); b.beam([-3.4, 5.6, z], [3.4, H - 0.2, z], 0.24, c1); }
  for (const x of [-3.4, 3.4]) b.box(0.45, 0.55, 9.4, c1, [x, H, 0]).box(0.45, 0.45, 9.4, c1, [x, 5.4, 0]);
  // boom
  for (const z of [-0.95, 0.95]) {
    b.box(31, 0.3, 0.26, c1, [4.5, H + 0.6, z]).box(31, 0.2, 0.2, c1, [4.5, H + 1.7, z]);
    for (let i = 0; i < 20; i++) { const x = -11 + i * 1.55; b.beam([x, H + 0.6, z], [x + 0.78, H + 1.7, z], 0.1, c2).beam([x + 0.78, H + 1.7, z], [x + 1.55, H + 0.6, z], 0.1, c2); }
  }
  for (let i = 0; i < 11; i++) b.box(0.12, 0.12, 2, c1, [-11 + i * 3.1, H + 1.7, 0]);
  b.beam([-3.4, H, -4.1], [0.6, H + 7.4, -0.5], 0.36, c1).beam([-3.4, H, 4.1], [0.6, H + 7.4, 0.5], 0.36, c1).beam([3.4, H, -4.1], [0.6, H + 7.4, -0.5], 0.36, c1).beam([3.4, H, 4.1], [0.6, H + 7.4, 0.5], 0.36, c1);
  b.box(0.7, 0.7, 1.7, ORANGE, [0.6, H + 7.5, 0]);
  for (const z of [-0.8, 0.8]) b.beam([0.6, H + 7.4, z * 0.6], [18.5, H + 1.8, z], 0.12, c2).beam([0.6, H + 7.4, z * 0.6], [11, H + 1.8, z], 0.12, c2).beam([0.6, H + 7.4, z * 0.6], [-10.5, H + 1.8, z], 0.12, c2);
  b.round(4, 1.9, 2.8, 0.12, c2, [-7.5, H + 2.7, 0]).box(4.05, 0.3, 2.85, ORANGE, [-7.5, H + 2.2, 0]);
  g.add(b.mesh({ roughness: 0.45, metalness: 0.2 }));
  const t = new Builder(); t.box(1.8, 0.45, 2.3, '#1c2b42', [0, H + 0.2, 0]).round(0.9, 0.9, 0.9, 0.08, c2, [1.5, H - 0.4, 0.9]);
  const trolley = t.mesh(); g.add(trolley);
  const sp = new Builder(); sp.box(2.3, 0.14, 0.24, ORANGE, [0, 0, 0]).box(0.14, 0.16, 1, ORANGE, [1.1, 0, 0]).box(0.14, 0.16, 1, ORANGE, [-1.1, 0, 0]).box(0.8, 0.3, 0.7, '#1c2b42', [0, 0.2, 0]);
  const spreader = sp.mesh(); spreader.rotation.y = Math.PI / 2; // along the container g.add(spreader);
  const cg = new THREE.CylinderGeometry(0.03, 0.03, 1, 6); cg.translate(0, -0.5, 0);
  const cm = new THREE.MeshStandardMaterial({ color: '#0d1829', roughness: 0.6 });
  const cables = [[-0.35, -0.3], [-0.35, 0.3], [0.35, -0.3], [0.35, 0.3]].map(([x, z]) => { const m = new THREE.Mesh(cg, cm); m.userData = { x, z }; g.add(m); return m; });
  g.userData.set = (x, y) => { // y = spreader height
    trolley.position.x = x; spreader.position.set(x, y, 0);
    cables.forEach(c => { c.position.set(x + c.userData.x, H, c.userData.z); c.scale.y = H - y - 0.3; });
  };
  return g;
}

// ---------------------------------------------------------------- phone
export function buildPhone() {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new RoundedBoxGeometry(3.5, 7.1, 0.34, 6, 0.17), new THREE.MeshPhysicalMaterial({ color: '#0b1b33', roughness: 0.22, metalness: 0.85, clearcoat: 1, clearcoatRoughness: 0.15 }));
  body.castShadow = true;
  const rr = (w, h, r) => { const s = new THREE.Shape(), x = -w / 2, y = -h / 2; s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r); s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h); s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r); s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y); return s; };
  // rounded silhouette: extrude instead of box so the corners are phone-like
  const ex = new THREE.ExtrudeGeometry(rr(3.5, 7.1, 0.56), { depth: 0.26, bevelEnabled: true, bevelThickness: 0.05, bevelSize: 0.05, bevelSegments: 4, curveSegments: 16 }); ex.translate(0, 0, -0.13);
  body.geometry = ex;
  const sg = new THREE.ShapeGeometry(rr(3.32, 6.92, 0.48), 16), p = sg.attributes.position, uv = [];
  for (let i = 0; i < p.count; i++) uv.push(p.getX(i) / 3.32 + 0.5, p.getY(i) / 6.92 + 0.5);
  sg.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  const screen = new THREE.Mesh(sg, new THREE.MeshBasicMaterial({ toneMapped: false, fog: false })); screen.position.z = 0.185;
  g.add(body, screen); g.userData.screen = screen;
  return g;
}

// ---------------------------------------------------------------- bridge section (road along x)
export function buildBridge() {
  const g = new THREE.Group(), b = new Builder(), len = 240;
  b.box(len, 0.5, 7, '#7e8ea5', [0, -0.32, 0]).box(len, 0.04, 6, '#2b3648', [0, -0.05, 0]);
  for (const z of [-3.3, 3.3]) { b.box(len, 0.36, 0.16, '#e6edf6', [0, 0.12, z]).box(len, 0.07, 0.07, '#e6edf6', [0, 0.52, z]); b.box(len, 0.05, 0.1, '#f4f7fb', [0, -0.02, z * 0.86]); }
  g.add(b.mesh({ roughness: 0.75, metalness: 0 }));
  // moving parts repeat every 24 units
  const m = new Builder();
  for (let i = -5; i <= 5; i++) {
    const x = i * 24;
    for (let k = 0; k < 8; k++) m.box(1.3, 0.02, 0.12, '#ffffff', [x + k * 3, -0.02, 0]);
    for (let k = 0; k < 12; k++) for (const z of [-3.3, 3.3]) m.box(0.06, 0.5, 0.08, '#cdd8e6', [x + k * 2, 0.3, z]);
  }
  const dashes = m.mesh({ roughness: 0.6 }); dashes.castShadow = false; g.add(dashes);
  const py = new Builder();
  for (let i = -1; i <= 1; i++) {
    const x = i * 72;
    // one cable plane on the far side, so nothing passes in front of the truck
    py.beam([x, -9, -4.6], [x, 24, -4.2], 1.0, '#f1f5fb').box(1.15, 1.6, 1.15, '#0b57d8', [x, 23.6, -4.2]);
    for (let k = 1; k <= 11; k++) for (const s of [-1, 1]) py.beam([x, 23 - k * 0.55, -4.1], [x + s * k * 3.1, 0.2, -3.5], 0.08, '#eef3fa');
  }
  const pylons = py.mesh({ roughness: 0.6 }); g.add(pylons);
  g.userData = { dashes, pylons };
  return g;
}
