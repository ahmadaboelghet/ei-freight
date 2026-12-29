// One continuous WebGL world behind the page: scroll position -> shot timeline -> camera, light and story.
// Story: every freight line on the planet runs into one orange processor, and one clean line leaves it for the client.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import * as MD from './models.js';
import * as SF from './surfaces.js';
import { buildPlane, buildTruck } from './vehicles.js';
import { R, CORE_AT, PORTS, PORT, NAMES, CAPS, CAP, CAP_NAMES, FAR, QUIET, LANES, ROUTE, lane, dir, at } from './places.js';
import { loadMaps, makeEarth, makeSpace } from './earth.js';
import { makeLines, makeBeam, makePorts, makeFleet, glowSprite } from './lines.js';
import { buildChip, buildToken, buildMinis, drawIcon, rim, spreadRim, CHIP } from './core.js';

const D = Math.PI / 180, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), QI = () => new THREE.Quaternion();
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), lerp = (a, b, t) => a + (b - a) * t;
const smooth = t => { t = clamp(t); return t * t * t * (t * (t * 6 - 15) + 10); };
const bump = (x, c, w = 0.62) => smooth(1 - Math.abs(x - c) / w);
const BLUE = '#4ea2ff', ICE = '#a9d4ff', AMBER = '#ff8a3c';

const C = CORE_AT, S = V(0, 31, 8), CS = 0.95, ES = 1.9; // the processor over Egypt, the quiet stage above the horizon, and its size in both places (ES: at the end)
// local frame on the ground: up, towards the processor, and to the right of it
const spot = (la, lo, h = 0) => { const n = dir(la, lo), f = V(0, 0, 1).addScaledVector(n, -n.z).normalize(); return { p: n.clone().multiplyScalar(R + h), n, f, s: V().crossVectors(f, n) }; };
const from = (o, f, n, s) => o.p.clone().addScaledVector(o.f, f).addScaledVector(o.n, n).addScaledVector(o.s, s), way = (o, f, n, s) => V().addScaledVector(o.f, f).addScaledVector(o.n, n).addScaledVector(o.s, s).normalize();
const SEA = spot(9.5, 63), AIR = spot(49, 5, 3.4), ROAD = spot(28.5, 28.7), ASIA = spot(22.5, 114);

const NIGHT = { sun: [-0.75, 0.25, -0.62], sunI: 2.2, day: 1, city: 1, bloom: 0.5, space: '#030a1c', env: 0.42, sunDisc: 0 };
// az/el in degrees around `look`, d = distance; shift = subject offset on screen (+ = away from the text side); `eye` replaces az/el/d.
const SHOTS = [
  { id: 'hero', look: [0, -0.4, 7], azF: 30, azL: 30, el: 17, d: 75, dL: 82, fov: 30, shift: 0.53, shiftL: 0.31, sy: -0.02, core: 'C', arcs: 1, lanes: 0.8, egypt: 1, ...NIGHT, m: { d: 112, sy: -0.35, box: [40, 27], look: [0, -2.6, 7] } },
  { id: 'mid0', look: [0, 31, 8], az: 0, el: 5, d: 34.5, fov: 34, shift: 0, sy: -0.27, core: 'away', links: 1, ...NIGHT, city: 0.8, bloom: 0.4, m: { d: 52, sy: -0.27 } },
  { id: 'mid1', look: [0, 31, 8], az: 0, el: 5, d: 34.5, fov: 34, shift: 0, sy: -0.27, core: 'S', links: 1, ...NIGHT, city: 0.8, m: { d: 52, sy: -0.27 } },
  { id: 'provide', look: [0, 30.6, 8], az: 0, el: 3, d: 42, fov: 34, shift: 0, sy: -0.06, core: 'S', links: 1, ...NIGHT, m: { d: 50, sy: 0.16 } },
  { id: 'why', look: [0, 0, 8], az: -16, el: 12, d: 76, fov: 34, shift: 0.5, sy: 0.84, core: 'C', arcs: 0.45, lanes: 0.3, egypt: 0.7, ...NIGHT, m: { d: 96, sy: 0.5 } },
  { id: 'how0', look: [0, -1.1, 24.2], az: -20, el: 8, d: 27, fov: 32, shift: 0.5, sy: 0, core: 'C', egypt: 0.3, ...NIGHT, city: 0.8, m: { d: 41, sy: 0.44, box: [9.4, 8.2] } },
  { id: 'how1', look: [0, 0, 9], az: 14, el: 20, d: 62, fov: 32, shift: 0.47, sy: 0, core: 'C', arcs: 1, lanes: 0.35, egypt: 1, ...NIGHT, m: { d: 98, sy: 0.4, box: [30, 25] } },
  { id: 'how2', look: [0, -0.5, 25.4], az: -9, el: 5, d: 20.5, fov: 32, shift: 0.47, sy: 0, core: 'P', ...NIGHT, city: 0.5, m: { d: 36, sy: 0.4, box: [10, 9] } },
  { id: 'how3', look: [0, -0.3, 25.8], az: 7, el: 5, d: 19.5, fov: 32, shift: 0.42, sy: 0, core: 'P', ...NIGHT, city: 0.42, m: { d: 29, sy: 0.38, box: [10.5, 9.4] } },
  { id: 'how4', look: [0, -1.5, 6], azF: 26, azL: 44, el: 6, d: 60, fov: 32, shift: 0.46, sy: 0, core: 'C', track: 1, lanes: 0.25, egypt: 1, ...NIGHT, m: { d: 88, sy: 0.42, box: [41, 24] } },
  { id: 'prov', eye: from(ASIA, -21, 8.6, -4.5), look: from(ASIA, 1, 1.1, 0).toArray(), up: ASIA.n, fov: 34, shift: -0.5, sy: -0.02, core: 'C', prov: 1, lanes: 0.4, egypt: 1, ...NIGHT, sun: way(ASIA, 0.75, -0.12, 0.6).toArray(), sunI: 3, m: { back: 1.75, sy: 0.5, box: [15, 11] } },
  { id: 'mode0', eye: from(SEA, -4.6, 1.15, 2.9), look: from(SEA, 0.5, 0.42, 0.1).toArray(), up: SEA.n, fov: 32, shift: 0.3, sy: 0.1, core: 'M0', sea: 1, lanes: 0, ...NIGHT, sun: way(SEA, 0.72, 0.06, -0.62).toArray(), sunL: way(SEA, 0.86, 0.05, -0.16).toArray(), sunI: 3.2, city: 0.9, bloom: 0.36, env: 0.6, sunDisc: 0.5, m: { back: 2.15, sy: 0.22, cx: 0.12 } },
  { id: 'mode1', eye: from(AIR, -5.0, 1.9, -2.7), look: from(AIR, 0.6, -0.25, 0.1).toArray(), up: AIR.n, fov: 32, shift: 0.3, sy: 0.1, core: 'M1', air: 1, ...NIGHT, sun: way(AIR, 0.7, 0.08, 0.66).toArray(), sunI: 2.6, city: 1, bloom: 0.36, env: 0.65, sunDisc: 0.5, m: { back: 1.75, sy: 0.24 } },
  { id: 'mode2', eye: from(ROAD, -2.75, 0.5, 1.02), look: from(ROAD, 0.25, 0.4, -0.13).toArray(), up: ROAD.n, fov: 34, shift: 0.34, sy: 0.1, core: 'M2', road: 1, ...NIGHT, sun: way(ROAD, 0.74, 0.15, -0.64).toArray(), sunL: way(ROAD, 0.86, 0.15, 0.02).toArray(), sunI: 3.6, city: 1, bloom: 0.36, env: 0.6, sunDisc: 0.5, m: { back: 2.1, sy: 0.22, cx: 0.26 } },
  { id: 'faq', look: [0, 0, 8], az: 12, el: 10, d: 74, fov: 34, shift: 0.5, sy: 0.5, core: 'C', arcs: 0.6, lanes: 0.4, egypt: 1, ...NIGHT, m: { d: 96, sy: 0.5 } },
  { id: 'end', look: [0, 31, 8], az: 0, el: 2.5, d: 40, fov: 32, shift: 0, sy: 0.3, core: 'E', end: 1, ...NIGHT, sun: [0.0, -0.4, -1], sunI: 2.6, city: 1, bloom: 0.4, sunDisc: 1, m: { d: 74, sy: 0.36 } }
];
const NUM = ['fov', 'shift', 'sy', 'sunI', 'day', 'city', 'bloom', 'env', 'sunDisc'], ON = ['egypt', 'arcs', 'lanes', 'links', 'track', 'prov', 'sea', 'air', 'road', 'end'];
SHOTS.forEach(s => { if (s.sunL) s.sunL = V(...s.sunL).normalize(); s.look = V(...s.look); if (s.m?.look) s.m.look = V(...s.m.look); s.sun = V(...s.sun).normalize(); s.space = new THREE.Color(s.space); ON.forEach(k => s[k] ??= 0); });
const IDX = Object.fromEntries(SHOTS.map((s, i) => [s.id, i]));
export { SHOTS, IDX };

const TOKENS = ['ship', 'house', 'truck', 'plane', 'ship', 'truck', 'house', 'plane', 'ship'];
const CLIENT = V(-6.9, 0, 0), PROV = TOKENS.map((_, i) => { const a = (i - 4) / 4 * 62 * D; return V(3.3 + Math.cos(a) * 4.2 + (i % 2) * 0.6, (i - 4) * 1.38, (i % 2 ? -0.6 : 0.4)); });

export class World {
  constructor(canvas, { reduced = false } = {}) {
    this.canvas = canvas; this.reduced = reduced; this.T = this.goal = this.time = this.auth = 0; this.intro = reduced ? 1 : 0; this.authOn = false; this.orbit = { yaw: 0, tilt: 0, toYaw: 0, toTilt: 0, held: false }; this.pointer = V(); this.pt = V(); this.rtlSign = 1;
    const small = this.small = Math.min(innerWidth, innerHeight) < 600;
    const r = this.renderer = new THREE.WebGLRenderer({ canvas, antialias: small, powerPreference: 'high-performance' }); r.toneMapping = THREE.NeutralToneMapping; r.toneMappingExposure = 1;
    this.dprMax = 1.25; this.dpr = Math.min(devicePixelRatio || 1, this.dprMax);
    this.slowFrames = 0; this.bloomDisabled = false;
    const sc = this.scene = new THREE.Scene(), pm = new THREE.PMREMGenerator(r); sc.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; pm.dispose();
    this.camera = new THREE.PerspectiveCamera(32, 1, 0.1, 400); if (!small) { r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap; r.shadowMap.autoUpdate = false; }
    this.sun = new THREE.DirectionalLight('#fff', 3); this.key = new THREE.DirectionalLight('#dbe9ff', 1); sc.add(this.sun, this.sun.target, this.key, this.key.target);
    if (!small) { const s = this.sun, c = s.shadow.camera; s.castShadow = true; s.shadow.mapSize.set(2048, 2048); c.left = c.bottom = -1.5; c.right = c.top = 1.5; c.near = 0.5; c.far = 14; s.shadow.bias = -0.0004; s.shadow.normalBias = 0.0025; s.shadow.radius = 3; } // only the vehicles cast, so it is drawn only while one is on screen
  }
  async load() { this.maps = await loadMaps(this.renderer); this.build(); }
  build() {
    const sc = this.scene; this.lineSets = []; const reg = this.reg = m => { this.lineSets.push(m); return m; };
    sc.add(this.space = makeSpace(), this.earth = makeEarth(this.maps, this.small));
    sc.add(this.chip = buildChip());
    // ---- blue = sea, from the ports; orange = air, from the capitals. Each route has two lanes side by side, one coming in and one going out.
    const defs = [], PAIR = new Set(Object.keys(NAMES)), routes = [...PORTS.map((p, i) => ({ p, air: false, i })).filter(r => !QUIET.has(r.p.id)), ...CAPS.map((p, i) => ({ p, air: true, i }))].flatMap(r => (r.air || PAIR.has(r.p.id) ? [-1, 1] : [0]).map(side => ({ ...r, side, out: side ? side > 0 : r.i % 2 === 1 }))), ways = spreadRim(routes.map(r => Math.atan2(r.p.n.y, r.p.n.x) + r.side * 0.03)); this.flights = [];
    routes.forEach(({ p, air, side, out, i }, k0) => {
      const tip = rim(ways[k0], CS).add(C), tn = tip.clone().normalize(), ang = p.n.angleTo(tn), hi = air ? 1.5 + ang * 2.1 + (i % 3) * 0.35 : 0.45 + ang * 1.25 + (i % 3) * 0.25, q = QI(), full = QI().setFromUnitVectors(p.n, tn), sideways = V().crossVectors(p.n, tn).normalize(), pts = [];
      for (let k = 0; k <= 30; k++) { const t = k / 30, e = t * t * (3 - 2 * t); q.identity().slerp(full, t); pts.push(p.n.clone().applyQuaternion(q).multiplyScalar(R + 0.03 + lerp(0, tip.length() - R, e) + Math.sin(Math.PI * Math.pow(t, 0.82)) * hi).addScaledVector(sideways, side * Math.sin(Math.PI * t) * (0.2 + ang * 0.36))); }
      if (out) pts.reverse();
      const o = { a: pts, group: (air ? 2 : 0) + (out ? 1 : 0), pulse: [1.2 + ang * 0.6, air ? 0.3 + (i % 3) * 0.05 : 0.17 + (i % 3) * 0.04, 7] };
      defs.push({ ...o, seed: (k0 * 0.618) % 1, color: air ? (out ? '#ffa566' : '#ff7a2a') : (out ? '#86c2ff' : '#3f97ff'), width: side ? 0.105 : 0.075 });
      if (side && !out) defs.push({ ...o, seed: (k0 * 0.37 + 0.2) % 1, color: air ? '#ffb27a' : '#8fc6ff', width: 0.06, kind: 1, amp: 0.1 });
      if (air) { const s = new THREE.CatmullRomCurve3(pts, false, 'centripetal').getSpacedPoints(80); this.flights.push({ s, ph: (k0 * 0.618) % 1, sp: 0.62 / (3 + ang * R), k: p.id === 'riyadh' ? 0.8 : 1 }); }
    });
    sc.add(this.arcs = reg(makeLines(defs, 72)));
    sc.add(this.lanes = reg(makeLines(LANES.map((l, i) => ({ a: lane(l), color: i % 3 ? '#3d8df0' : '#5fb0ff', width: 0.07, seed: i * 0.31, pulse: [9, 0.05, 26] })), 150)));
    // small planes on the flight routes and small ships on the sea lanes, always in both directions
    this.voyages = LANES.flatMap((l, i) => { const s = lane(l, 0.1, 200), len = s.reduce((a, p, j) => a + (j ? p.distanceTo(s[j - 1]) : 0), 0), n = Math.max(1, Math.round(len / 13)); return [1, -1].flatMap(dirn => Array.from({ length: n }, (_, j) => ({ s: dirn > 0 ? s : [...s].reverse(), ph: (j + (dirn > 0 ? 0 : 0.5) + i * 0.27) / n % 1, sp: 0.34 / len, k: 1 }))); });
    sc.add(this.planes = makeFleet('plane', this.flights.length, '#fff1e6'), this.ships = makeFleet('ship', this.voyages.length, '#d6eaff'));
    sc.add(this.ports = makePorts(PORTS, R)); this.portT = this.ports.userData.u;
    sc.add(this.caps = makePorts(CAPS, R)); this.capT = this.caps.userData.u; CAPS.forEach((_, i) => this.caps.userData.act(i, 1)); this.capT.size.value = 1.05;
    const tagOf = (id, n, name, air) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, depthWrite: false, depthTest: false, sizeAttenuation: false })); s.userData = { id, n, name, air, spot: 0 }; s.position.copy(n).multiplyScalar(R + 0.12); s.renderOrder = 7; sc.add(s); return s; }, seaTags = Object.keys(NAMES).map(id => tagOf(id, PORT[id].n, NAMES[id], false)), airTags = Object.keys(CAP_NAMES).map(id => tagOf(id, CAP[id].n, CAP_NAMES[id], true));
    this.labels = []; for (let i = 0; i < Math.max(seaTags.length, airTags.length); i++) this.labels.push(...[seaTags[i], airTags[i]].filter(Boolean)); // ports and capitals take turns, so both stay visible
    this.home = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, depthWrite: false, depthTest: false, sizeAttenuation: false })); this.home.renderOrder = 8; this.home.position.copy(C).add(V(0, -CHIP * CS / 2 - 0.12, 0)); this.home.center.set(0.5, 1.25); sc.add(this.home);
    this.buildStage(reg); this.buildOffers(); this.buildTrack(reg); this.buildProviders(); this.buildModes(); this.buildEnd(); this.buildComposer(); this.resize();
  }
  buildStage(reg) {
    const g = this.stage = new THREE.Group(), side = this.side = new THREE.Group(); g.add(side); this.scene.add(g); let seed = 11; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const defs = []; this.webs = [];
    PROV.forEach((p, i) => { for (let k = 0; k < 3; k++) {
      const mess = [p.clone()], n = 6; for (let j = 1; j < n; j++) { const t = j / n; mess.push(V(lerp(p.x, CLIENT.x, t) + (rnd() - 0.5) * 5.4, lerp(p.y, 0, t) + (rnd() - 0.5) * 7.4 * Math.sin(Math.PI * t) + (rnd() - 0.5) * 1.5, (rnd() - 0.5) * 6)); } mess.push(CLIENT.clone());
      const y = clamp(p.y * 0.2, -0.9, 0.9), z = (k - 1) * 0.05, neat = [p.clone(), V(p.x - 1.5, p.y * 0.86, p.z * 0.6), V(3.1, y * 1.6, 0), V(1.7, y, z), V(0, y * 0.2, z), V(-1.7, z, z), V(-4, (k - 1) * 0.07, z), CLIENT.clone()];
      defs.push({ a: mess, b: neat, color: k === 1 ? '#7fb6ff' : k ? '#5e8fd0' : '#c3d6f2', width: 0.085, seed: rnd(), pulse: [1.6, 0.26, 7] }); this.webs.push([new THREE.CatmullRomCurve3(mess), new THREE.CatmullRomCurve3(neat)]);
    } });
    defs.push({ a: [CLIENT, V(-4, 0, 0), V(-1.7, 0, 0)], color: AMBER, width: 0.26, group: 1, pulse: [1.4, 0.5, 6], seed: 0.1 }, { a: [CLIENT, V(-4, 0, 0), V(-1.7, 0, 0)], color: '#ffc08f', width: 0.1, kind: 1, amp: 0.2, group: 1, pulse: [1, 0.6, 5], seed: 0.63 });
    side.add(this.links = reg(makeLines(defs, 90)));
    this.client = buildToken('user', true); g.add(this.client); this.provs = TOKENS.map(k => { const t = buildToken(k); g.add(t); return t; });
    this.minis = buildMinis(this.small ? 26 : 40); side.add(this.minis); this.miniSeed = Array.from({ length: this.minis.count }, () => [Math.floor(rnd() * 27), rnd(), 0.05 + rnd() * 0.07, rnd()]);
    this.tags = [0, 1].map(() => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, depthWrite: false })); s.renderOrder = 7; g.add(s); return s; });
    // step 1: the request on its way
    this.req = SF.makeCard(3.4, 4.1, 0.26, '#f4f8ff'); g.add(this.req); this.reqBeam = reg(makeBeam(AMBER, { width: 0.2, pulse: [1.6, 0.55, 6] })); this.reqSpark = reg(makeBeam('#ffc08f', { width: 0.08, spark: true, amp: 0.12 })); g.add(this.reqBeam, this.reqSpark);
  }
  buildOffers() {
    const g = this.off = new THREE.Group(); g.position.copy(C); this.scene.add(g); this.slabs = [0, 1, 2].map(() => { const c = SF.makeCard(2.7, 3.5, 0.26, '#f4f8ff'); g.add(c); return c; });
    this.slabBeams = [0, 1, 2].map(i => { const b = makeBeam(i === 1 ? AMBER : BLUE, { width: 0.14, pulse: [1.3, 0.5, 6] }); g.add(b); this.lineSets.push(b); return b; });
    this.scan = new THREE.Mesh(new THREE.PlaneGeometry(1, 0.9), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { op: { value: 0 } }, vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'uniform float op;varying vec2 u;void main(){float e=smoothstep(0.,.06,u.x)*smoothstep(1.,.94,u.x);gl_FragColor=vec4(vec3(1.,.42,.12)*(pow(u.y,3.)*.5+smoothstep(.97,1.,u.y)*2.)*op*e,1.);}' })); this.scan.renderOrder = 8; g.add(this.scan);
    const s = new THREE.Shape(), hw = 1.46, hh = 1.86, r = 0.34; s.moveTo(-hw + r, -hh); s.lineTo(hw - r, -hh); s.quadraticCurveTo(hw, -hh, hw, -hh + r); s.lineTo(hw, hh - r); s.quadraticCurveTo(hw, hh, hw - r, hh); s.lineTo(-hw + r, hh); s.quadraticCurveTo(-hw, hh, -hw, hh - r); s.lineTo(-hw, -hh + r); s.quadraticCurveTo(-hw, -hh, -hw + r, -hh);
    this.halo = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(s.getSpacedPoints(120).map(p => V(p.x, p.y, 0)), true), 160, 0.035, 8, true), new THREE.MeshBasicMaterial({ color: new THREE.Color(MD.ORANGE).multiplyScalar(2.2), transparent: true })); g.add(this.halo);
    const tick = this.tick = new THREE.Group(), disc = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.14, 40), new THREE.MeshStandardMaterial({ color: MD.ORANGE, roughness: 0.3, emissive: MD.ORANGE, emissiveIntensity: 0.3 })); disc.rotation.x = Math.PI / 2; const b = new MD.Builder(); b.box(0.2, 0.075, 0.06, '#0c2447', [-0.12, -0.05, 0.09], [0, 0, -0.785]).box(0.4, 0.075, 0.06, '#0c2447', [0.07, 0.02, 0.09], [0, 0, 0.785]); tick.add(disc, b.mesh()); g.add(tick);
  }
  buildTrack(reg) {
    const g = this.track = new THREE.Group(); this.scene.add(g); const pts = lane(ROUTE, 0.07, 240); this.path = new THREE.CatmullRomCurve3(pts);
    g.add(this.trackBase = reg(makeLines([{ a: pts, color: BLUE, width: 0.12, pulse: [7, 0.05, 20] }], 230)), this.trackDone = reg(makeLines([{ a: lane(ROUTE, 0.09, 240), color: AMBER, width: 0.24, pulse: [3, 0.2, 7], seed: 0 }], 230)));
    this.trackShip = MD.buildShip(); this.trackShip.add(this.cargo(230)); this.trackShip.scale.setScalar(0.044); g.add(this.trackShip); this.trackBeam = reg(makeBeam(AMBER, { width: 0.12, pulse: [2, 0.5, 7] })); this.trackSpark = reg(makeBeam('#ffc08f', { width: 0.07, spark: true, amp: 0.1 })); g.add(this.trackBeam, this.trackSpark);
    this.pins = [0, 0.3, 0.62, 1].map((u, i) => { const p = this.path.getPointAt(u), n = p.clone().normalize(), o = new THREE.Group(), end = i % 3 === 0, m = new THREE.MeshStandardMaterial({ color: '#fff', roughness: 0.3, emissive: '#2f86ff', emissiveIntensity: 0.6 }), h = end ? 1.7 : 0.9; const st = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, h, 8), m), ball = new THREE.Mesh(new THREE.SphereGeometry(end ? 0.27 : 0.17, 24, 16), m); st.position.y = h / 2; ball.position.y = h; o.add(st, ball); o.position.copy(p); o.quaternion.setFromUnitVectors(V(0, 1, 0), n); o.userData = { u, m }; g.add(o); return o; });
  }
  buildProviders() { // price columns at the ports: the better the offer, the more lines arrive
    const g = this.provG = new THREE.Group(); this.scene.add(g); this.towers = [['shenzhen', 1, 3.6], ['shanghai', 0, 2.2], ['saigon', 2, 1.8]].map(([id, offer, h], i) => {
      const n = PORT[id].n, win = i === 0, o = new THREE.Group(); o.position.copy(n).multiplyScalar(R); o.quaternion.setFromUnitVectors(V(0, 1, 0), n);
      const col = new THREE.Mesh(new THREE.CylinderGeometry(win ? 0.2 : 0.13, win ? 0.26 : 0.17, 1, 40, 1, true).translate(0, 0.5, 0), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { c: { value: new THREE.Color(win ? '#ff641e' : '#3f8dff') }, time: { value: 0 }, op: { value: 1 } }, vertexShader: 'varying vec2 u;varying vec3 n,v;void main(){u=uv;n=normalize(normalMatrix*normal);vec4 m=modelViewMatrix*vec4(position,1.);v=normalize(-m.xyz);gl_Position=projectionMatrix*m;}', fragmentShader: 'uniform vec3 c;uniform float time,op;varying vec2 u;varying vec3 n,v;void main(){float f=pow(clamp(1.-abs(dot(n,v)),0.,1.),1.6);float r=smoothstep(.07,.0,abs(fract(u.y*5.-time*.7)-.5)-.02);gl_FragColor=vec4(c*(.35+f*1.6+r*.8)*(.25+.75*u.y)*op,1.);}' })); col.renderOrder = 5; o.add(col);
      const token = buildToken(['plane', 'truck', 'ship'][i]); token.scale.setScalar(win ? 0.95 : 0.72); o.add(token); if (win) { token.userData.body.material.color.set(MD.ORANGE); token.userData.body.material.emissive.set('#ff4a08'); token.userData.halo.material.color.set('#ff641e'); }
      const tag = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, depthWrite: false })); tag.renderOrder = 8; o.add(tag); g.add(o);
      const l = makeBeam(win ? AMBER : BLUE, { width: win ? 0.2 : 0.1, pulse: [2, 0.45, 7] }), sp = makeBeam(win ? '#ffc08f' : '#a9d4ff', { width: 0.08, spark: true, amp: 0.12 }); this.scene.add(l, sp); this.lineSets.push(l, sp); return { o, col, token, tag, n, h, offer, win, l, sp };
    });
    const w = this.towers[0]; this.newLines = ['mumbai', 'busan', 'jakarta', 'perth', 'tokyo', 'colombo', 'singapore'].map((id, i) => { const b = makeBeam(i % 2 ? ICE : BLUE, { width: 0.1, pulse: [2, 0.42, 7] }), a = at(PORT[id].la, PORT[id].lo, 0.05), e = w.n.clone().multiplyScalar(R + 0.05), k = 1.6 + a.distanceTo(e) * 0.3; b.userData.set(a, a.clone().normalize().multiplyScalar(R + k), e.clone().normalize().multiplyScalar(R + k + 1), e); this.scene.add(b); this.lineSets.push(b); return b; });
  }
  cargo(count) { // containers appear here only as what the ship carries
    const pal = ['#0b4db0', '#123a74', '#2f8be6', '#e9eff8', '#8fa3bd', '#5bb4f0', '#c9d6e8', '#ff641e'], slots = MD.shipSlots(count), m = new THREE.InstancedMesh(MD.containerGeometry(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.46, metalness: 0.2 }), slots.length), c = new THREE.Color(), x = new THREE.Matrix4();
    slots.forEach((s, i) => { m.setMatrixAt(i, x.makeTranslation(s[0], s[1], s[2])); m.setColorAt(i, c.set(pal[(i * 7 + (i * i) % 11) % pal.length])); }); m.frustumCulled = false; return m;
  }
  buildModes() {
    const sc = this.scene, travel = (o, side, toward, h) => { // great circle through the spot, crossing the view
      const f = o.s.clone().multiplyScalar(side).addScaledVector(o.f, toward).normalize(), ax = V().crossVectors(o.n, f).normalize(); return u => { const q = QI().setFromAxisAngle(ax, u / R), n = o.n.clone().applyQuaternion(q), t = f.clone().applyQuaternion(q); return { p: n.clone().multiplyScalar(h), n, t }; };
    };
    const strip = (fn, a, b, n, w0, w1, lift) => { const pos = [], uv = [], idx = []; for (let i = 0; i <= n; i++) { const e = fn(lerp(a, b, i / n)), s = V().crossVectors(e.t, e.n), w = lerp(w0, w1, i / n); for (const k of [-1, 1]) { const p = e.p.clone().addScaledVector(s, k * w / 2).addScaledVector(e.n, lift); pos.push(p.x, p.y, p.z); uv.push((k + 1) / 2, lerp(a, b, i / n)); } if (i < n) { const v = i * 2; idx.push(v, v + 1, v + 2, v + 1, v + 3, v + 2); } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g; };
    const vis = (o, k) => { o.userData.k = k; sc.add(o); return o; };
    this.follow = {}; const defs = []; [-1, 1].forEach(s => [-1, 0, 1].forEach((k, i) => { // long quiet lines that pass through the processor from one horizon to the other
      const y = k * 0.62, a = [V(s * 72, -20 + k * 3.4, -30), V(s * 40, -6.5 + k * 3, -17), V(s * 20, 0.4 + k * 2.3, -8), V(s * 9, 1.4 + k * 1.4, -2.8), V(s * 3.6, y * 1.25 + 0.25, -0.6), V(s * 1.42, y, -0.13)];
      defs.push({ a: s > 0 ? a.reverse() : a, color: k ? BLUE : ICE, width: k ? 0.07 : 0.1, seed: i * 0.31, pulse: [3, 0.3, 8] }); })); this.chip.add(this.farLines = this.reg(makeLines(defs, 110)));
    this.trips = {};
    // sea
    { const g = vis(new THREE.Group(), 'sea'), fn = travel(SEA, -1, -0.5, R + 0.004), ship = MD.buildShip(); ship.add(this.cargo(250)); ship.scale.setScalar(0.05); g.add(ship);
      const wake = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, uniforms: { time: { value: 0 }, op: { value: 1 } }, vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `uniform float time,op;varying vec2 u;float h(vec2 p){return fract(sin(dot(p,vec2(12.9,78.2)))*43758.5);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}void main(){float x=1.-u.x,y=abs(u.y-.5)*2.;float a=.13+x*.85;float f=n(vec2(u.x*46.+time*3.,u.y*30.))*.6+n(vec2(u.x*110.+time*6.,u.y*80.))*.4;float arm=smoothstep(.13,.0,abs(y-a))*(1.-x);float mid=smoothstep(.17+x*.1,.02,y)*pow(max(1.-x,0.),1.4);float al=(arm*.6*smoothstep(.3,.75,f)+mid*smoothstep(.2,.8,f)*.95)*smoothstep(0.,.03,x+.02);gl_FragColor=vec4(vec3(.85,.93,1.),al*op);${SF.TAIL}}` })); wake.renderOrder = 1; g.add(wake);
      const beam = makeBeam(AMBER, { width: 0.045, pulse: [3, 0.4, 8] }), sp = makeBeam('#ffc08f', { width: 0.035, spark: true, amp: 0.05 }), lane_ = new THREE.Mesh(strip(u => fn(u), -9, 16, 120, 0.05, 0.05, 0.006), this.laneMat(BLUE)); lane_.renderOrder = 3; g.add(beam, sp, lane_); this.lineSets.push(beam, sp); this.trips.sea = { g, o: ship, wake, beam, sp, fn, lane: lane_, v: 0.05, lift: 0, top: 0.1, len: 9 }; }
    // air
    { const g = vis(new THREE.Group(), 'air'), fn = travel(AIR, 1, 0.55, R + 3.4), pl = buildPlane(); pl.scale.setScalar(0.165); g.add(pl); const beam = makeBeam(AMBER, { width: 0.045, pulse: [3, 0.45, 8] }), sp = makeBeam('#ffc08f', { width: 0.035, spark: true, amp: 0.05 }), l = new THREE.Mesh(strip(u => fn(u), -10, 14, 120, 0.05, 0.05, -0.02), this.laneMat(BLUE)); l.renderOrder = 3; g.add(beam, sp, l); this.lineSets.push(beam, sp); this.trips.air = { g, o: pl, beam, sp, fn, lane: l, v: 0.09, lift: 0, top: 0.0, len: 9 }; }
    // road
    { const g = vis(new THREE.Group(), 'road'), fn = travel(ROAD, -1, -0.95, R + 0.012), tr = buildTruck(), k = 0.2; tr.scale.setScalar(k); g.add(tr);
      const tex = SF.drawTexture(256, 512, (x, w, h) => { x.fillStyle = '#141d2c'; x.fillRect(0, 0, w, h); for (let i = 0; i < 5200; i++) { x.fillStyle = `rgba(${i % 2 ? '190,210,240' : '0,0,0'},${Math.random() * 0.07})`; x.fillRect(Math.random() * w, Math.random() * h, 2, 3); } x.fillStyle = '#e8eef8'; x.fillRect(10, 0, 6, h); x.fillRect(w - 16, 0, 6, h); for (let i = 0; i < 2; i++) x.fillRect(w / 2 - 3, i * 256 + 40, 6, 130); }); tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(1, 1.1); tex.anisotropy = 8;
      const road = new THREE.Mesh(strip(fn, -9, 16, 200, 0.72, 0.72, 0), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.7, metalness: 0, side: THREE.DoubleSide, emissive: '#fff', emissiveMap: tex, emissiveIntensity: 0.07, transparent: true })); road.receiveShadow = true; g.add(road);
      // sand on both sides, blending into the planet
      const sand = SF.drawTexture(1024, 1024, (x, w, h) => { x.fillStyle = '#7d6345'; x.fillRect(0, 0, w, h); for (let i = 0; i < 150; i++) { const a = Math.random() * w, b = Math.random() * h, q = 30 + Math.random() * 130, d = i % 2 ? '158,126,88' : '74,56,38'; for (const oy of [-h, 0, h]) { const gr = x.createRadialGradient(a, b + oy, 0, a, b + oy, q); gr.addColorStop(0, `rgba(${d},.3)`); gr.addColorStop(1, `rgba(${d},0)`); x.fillStyle = gr; x.fillRect(a - q, b + oy - q, q * 2, q * 2); } } for (let i = 0; i < 26000; i++) { x.fillStyle = `rgba(${i % 2 ? '214,180,134' : '38,28,20'},${Math.random() * 0.24})`; const z = 1 + Math.random() * 2.2; x.fillRect(Math.random() * w, Math.random() * h, z, z); } }); sand.wrapT = THREE.RepeatWrapping; sand.repeat.set(1, 0.2); sand.anisotropy = 8;
      const edge = SF.drawTexture(256, 4, (x, w, h) => { const gr = x.createLinearGradient(0, 0, w, 0); [[0, 0], [0.2, 0.55], [0.38, 1], [0.62, 1], [0.8, 0.55], [1, 0]].forEach(([p, v]) => gr.addColorStop(p, `rgb(${v * 255},${v * 255},${v * 255})`)); x.fillStyle = gr; x.fillRect(0, 0, w, h); });
      const soil = new THREE.Mesh(strip(fn, -9, 16, 200, 5, 5, -0.007), new THREE.MeshStandardMaterial({ map: sand, alphaMap: edge, roughness: 1, metalness: 0, side: THREE.DoubleSide, transparent: true })); soil.receiveShadow = true; soil.renderOrder = -1; g.add(soil);
      const post = new MD.Builder(), lamp = [], N = 44; for (let i = 0; i < N; i++) { const e = fn(-8.6 + i * 0.62), s = V().crossVectors(e.t, e.n), side = 1, b = e.p.clone().addScaledVector(s, side * 0.41), t = b.clone().addScaledVector(e.n, 0.62), a = t.clone().addScaledVector(s, -side * 0.12); post.beam(b.toArray(), t.toArray(), 0.0065, '#8b98aa').beam(t.toArray(), a.toArray(), 0.005, '#8b98aa'); lamp.push(a.x, a.y, a.z); }
      for (let i = 0; i < 190; i++) { const e = fn(-8.8 + i * 0.13), e2 = fn(-8.8 + (i + 1) * 0.13), pt = (q, h) => q.p.clone().addScaledVector(V().crossVectors(q.t, q.n), 0.392).addScaledVector(q.n, h).toArray(); post.beam(pt(e, 0.056), pt(e2, 0.056), 0.009, '#b9c4d1').beam(pt(e, 0.042), pt(e2, 0.042), 0.009, '#9aa6b5').beam(pt(e, -0.01), pt(e, 0.062), 0.006, '#7d8896'); } const posts = post.mesh({ roughness: 0.5, transparent: true }); g.add(posts);
      const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.Float32BufferAttribute(lamp, 3)); const lm = new THREE.PointsMaterial({ map: glowSprite('#fff', 1).material.map, color: new THREE.Color(3, 2.2, 1.3), size: 0.17, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }); const lp = new THREE.Points(lg, lm); lp.frustumCulled = false; g.add(lp);
      const sh = new THREE.Mesh(new THREE.PlaneGeometry(9, 2).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#000', transparent: true, opacity: 0.45, depthWrite: false, map: null, alphaMap: glowSprite('#fff', 1).material.map })); sh.position.set(0.5, -MD.CH / 2 - 0.468, 0); tr.add(sh);
      const pool = new THREE.Mesh(new THREE.PlaneGeometry(5.4, 2.6).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ffe2b4', transparent: true, opacity: 0.3, depthWrite: false, blending: THREE.AdditiveBlending, alphaMap: glowSprite('#fff', 1).material.map })); pool.position.set(tr.userData.nose + 2.1, -MD.CH / 2 - 0.462, 0); tr.add(pool); for (const z of [1, -1]) { const h = glowSprite('#fff0d2', 0.62, 0.8); h.position.set(tr.userData.nose + 0.03, -MD.CH / 2 - 0.12, z * 0.4); tr.add(h); }
      const beam = makeBeam(AMBER, { width: 0.04, pulse: [3, 0.4, 8] }), sp = makeBeam('#ffc08f', { width: 0.03, spark: true, amp: 0.04 }), l = new THREE.Mesh(strip(fn, -9, 16, 160, 0.05, 0.05, 0.012), this.laneMat(AMBER)); l.position.set(0, 0, 0); l.renderOrder = 3; g.add(beam, sp); this.lineSets.push(beam, sp); this.trips.road = { g, o: tr, beam, sp, fn, v: 0.11, lift: (0.48 + MD.CH / 2) * k, top: 0.0, len: 9, side: 0.17, k, fade: [road.material, posts.material, lm, sh.material, soil.material] }; }
  }
  laneMat(c) { return this.lm = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { c: { value: new THREE.Color(c) }, time: { value: 0 }, op: { value: 1 } }, vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'uniform vec3 c;uniform float time,op;varying vec2 u;void main(){float s=abs(u.x-.5)*2.,x=fract(u.y*.7-time*.5),p=pow(x,7.);float e=smoothstep(-9.,-6.,u.y)*smoothstep(16.,11.,u.y);gl_FragColor=vec4((c*exp(-s*s*5.)*(.35+p*2.2)+vec3(1.)*exp(-s*s*26.)*p*1.4)*op*e,1.);}' }); }
  buildEnd() { // the story in one picture, as a loop: orange requests go one way, light offers come back the other way, between the client, the processor and the providers
    const g = this.endG = new THREE.Group(); g.position.copy(S); this.scene.add(g);
    const token = (k, me) => { const t = buildToken(k, me); g.add(t); return t; }, tag = () => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, depthWrite: false })); s.renderOrder = 7; g.add(s); return s; };
    this.endClient = token('user', true); this.endProvs = ['ship', 'house', 'plane', 'truck', 'ship', 'house', 'plane'].map(k => token(k)); this.endTag = tag(); this.endTag2 = tag();
    const beam = (c, o) => { const b = makeBeam(c, o); g.add(b); this.lineSets.push(b); return b; };
    this.endAsk = [beam(AMBER, { width: 0.26, pulse: [1.2, 0.42, 6] }), beam('#ffc08f', { width: 0.09, spark: true, amp: 0.12, pulse: [1, 0.6, 5] })]; this.endGet = [beam(ICE, { width: 0.2, pulse: [1.3, 0.38, 6] }), beam(BLUE, { width: 0.13, pulse: [1.3, 0.34, 6] })];
    this.endAsks = [1, 5]; this.endLinks = this.endProvs.map((_, i) => this.endAsks.includes(i) ? beam(AMBER, { width: 0.18, pulse: [1.3, 0.36, 6] }) : beam(i % 2 ? BLUE : ICE, { width: 0.14, pulse: [1.3, 0.34, 6] }));
    // cards: [way, start]; ways 0-2 are the client side, 3-9 the providers
    this.endCards = [[0, 0.05], [0, 0.55], [1, 0.0], [1, 0.36], [1, 0.7], [3, 0.1], [4, 0.15], [4, 0.65], [5, 0.5], [6, 0.8], [7, 0.3], [8, 0.4], [8, 0.9], [9, 0.62]]; g.add(this.endMinis = buildMinis(this.endCards.length, this.endCards.map(([w]) => (w === 0 || this.endAsks.includes(w - 3) ? 3 : 4))));
  }
  frameEnd(ek, t, zoom) {
    const g = this.endG, rs = this.rtlSign, still = this.reduced, o = smooth((ek - 0.3) / 0.5); g.visible = o > 0.004; if (!g.visible) return; const cam = this.camera, port = this.port;
    const c = smooth((ek - 0.55) / 0.4), half = cam.position.distanceTo(S) * Math.tan(cam.fov * D / 2) * cam.aspect / zoom, far = Math.min(12.2, Math.max(half - (port ? 1.5 : 1.9), 5.6)), e = 1.42 * ES, w = port ? 1 : 1.08, x0 = -(far - 1.02 * w), bow = lerp(0.9, 2.1, clamp((far - 5.6) / 5));
    this.endClient.position.set(-far * rs, still ? 0 : Math.sin(t * 0.9) * 0.08, 0); this.endClient.rotation.set(0, (still ? 0 : Math.sin(t * 0.5) * 0.14) + 0.12 * rs, 0); this.endClient.scale.setScalar(Math.max(0.001, c * w)); const th = port ? 1.4 : 0.95, tag = (s, x, y) => { s.position.set(x, y, 0.3); s.scale.set(th * s.userData.k, th, 1); s.material.opacity = smooth(c * 1.6 - 0.6); }; tag(this.endTag, (Math.min(far, half - th * this.endTag.userData.k / 2 - 0.25)) * -rs, -1.95 * w);
    const P = (x, y, z) => V(x * rs, y, z), ways = this._ew ||= Array.from({ length: 10 }, () => [V(), V(), V(), V()]); // two lanes that never cross: out along the top, back along the bottom
    [[x0, 0.42 * w, -e, 1.25, bow], [-e, -0.95, x0, -0.3 * w, -bow], [-e, -1.75, x0, -0.62 * w, -bow * 1.45]].forEach(([ax, ay, bx, by, h], i) => { ways[i][0].copy(P(ax, ay, 0)); ways[i][1].copy(P(lerp(ax, bx, 0.33), h, 0.2)); ways[i][2].copy(P(lerp(ax, bx, 0.67), h, 0.2)); ways[i][3].copy(P(bx, by, i ? 0 : -0.26)); if (i) ways[i][0].z = -0.26; });
    // providers stand in two staggered columns; every line ends exactly at its company
    const ps = port ? 1.2 : 1.12, gap = port ? 1.52 : 1.42, cx = Math.min(far + 0.35, half - 0.75 * ps); this.endProvs.forEach((p, i) => { const k = i - 3, x = cx - (i % 2 ? 0 : port ? 2.05 : 2.7), y = -k * gap, bob = still ? 0 : Math.sin(t * 0.8 + i) * 0.06, q = smooth(c * 1.5 - Math.abs(k) * 0.12); p.position.copy(P(x, y + bob, 0)); p.rotation.set(0, (still ? 0 : Math.sin(t * 0.45 + i * 1.3) * 0.14) - 0.1 * rs, 0); p.scale.setScalar(Math.max(0.001, q * ps));
      const W = ways[3 + i], ye = -k / 3 * 1.15 * ES, xi = x - 0.62 * ps, l = xi - e, a = [P(xi, y + bob, 0.05), P(xi - l * 0.42, y + bob, 0.1), P(e + l * 0.42, ye, 0), P(e, ye, -0.26)]; if (this.endAsks.includes(i)) a.reverse(); a.forEach((v, j) => W[j].copy(v)); });
    tag(this.endTag2, Math.min(cx - (port ? 1.02 : 1.35), half - th * this.endTag2.userData.k / 2 - 0.25) * rs, -3 * gap - 0.72 * ps - th * 0.62);
    const dr = still ? 2 : c > 0.97 ? 2 : c; this.endAsk.forEach((b, i) => { b.userData.set(...ways[0]); b.userData.u.op.value = c * (i ? 0.7 : 1); b.userData.u.draw.value = dr; }); this.endGet.forEach((b, i) => { b.userData.set(...ways[i + 1]); b.userData.u.op.value = c; b.userData.u.draw.value = dr; }); this.endLinks.forEach((b, i) => { b.userData.set(...ways[i + 3]); b.userData.u.op.value = c * 0.9; b.userData.u.draw.value = dr; });
    const m = this.endMinis, M = this._em ||= new THREE.Matrix4(), p = V(); m.material.uniforms.op.value = c; this.endCards.forEach(([wy, ph], i) => { const u = ((still ? 0 : t * 0.085) + ph) % 1, q = ways[wy], s = 1 - u; p.set(0, 0, 0).addScaledVector(q[0], s * s * s).addScaledVector(q[1], 3 * s * s * u).addScaledVector(q[2], 3 * s * u * u).addScaledVector(q[3], u * u * u);
      const k = (wy < 3 ? 0.92 : 0.78) * smooth(clamp(Math.min(u, 1 - u) * 9)); M.makeScale(Math.max(k, 0.0001), 1, 1).setPosition(p.x, p.y, p.z + 0.3); m.setMatrixAt(i, M); }); m.instanceMatrix.needsUpdate = true;
  }
  buildComposer() {
    if (this.small) return; const t = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 0 }); this.composer = new EffectComposer(this.renderer, t);
    this.composer.addPass(new RenderPass(this.scene, this.camera)); this.bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), 0.5, 0.55, 1.0); { const m = this.bloom.materialHighPassFilter, k = 'vec4 texel = texture2D( tDiffuse, vUv );'; if (!m.fragmentShader.includes(k)) throw new Error('Bloom shader changed'); m.fragmentShader = m.fragmentShader.replace(k, 'vec4 texel = max(vec4(0.), min(texture2D( tDiffuse, vUv ), vec4(40.)));'); } /* one invalid pixel must never spread over the whole picture */ this.composer.addPass(this.bloom); this.composer.addPass(new OutputPass());
  }
  // texts drawn inside the 3D scene, in the current language
  setCopy(c) {
    this.copy = c; this.rtlSign = c.rtl ? -1 : 1; if (!this.chip) return; const F = SF.FONT(), rtl = c.rtl, dirn = rtl ? 'rtl' : 'ltr';
    const chip = (s, text, o = {}) => { const px = o.px || 44, x0 = document.createElement('canvas').getContext('2d'); x0.font = `700 ${px}px ${F}`; const ic = o.icon ? px * 1.35 : 0, w = Math.ceil(x0.measureText(text).width) + px * 1.6 + ic, h = px * 2; const tex = SF.drawTexture(w, h, x => { x.fillStyle = o.bg || 'rgba(6,20,48,.82)'; rrect2(x, 2, 2, w - 4, h - 4, h / 2); x.fill(); if (!o.bg) { x.strokeStyle = o.tint || 'rgba(150,200,255,.55)'; x.lineWidth = 3; x.stroke(); } if (ic) drawIcon(x, o.icon, rtl ? w - px * 1.15 : px * 1.15, h / 2, px * 1.12, o.tint, 1.9); x.fillStyle = o.fg || '#fff'; x.font = `700 ${px}px ${F}`; x.textAlign = 'center'; x.direction = o.ltr ? 'ltr' : dirn; x.fillText(text, w / 2 + (rtl ? -1 : 1) * ic / 2, h / 2 + px * 0.36); }, s.material.map); s.material.map = tex; s.material.needsUpdate = true; s.userData.k = w / h; return w / h; }, rrect2 = SF.rrect;
    this.labels.forEach(s => chip(s, s.userData.name[rtl ? 1 : 0], { icon: s.userData.air ? 'plane' : 'ship', tint: s.userData.air ? '#ff8a3c' : '#5fb0ff' })); chip(this.home, rtl ? 'مصر' : 'Egypt', { bg: '#ff641e', fg: '#0a2445' });
    [c.client, c.providers].forEach((t, i) => { const k = chip(this.tags[i], t, i ? { bg: '#1f4677' } : { bg: '#e3eaf2', fg: '#0a2445' }); this.tags[i].scale.set(0.92 * k, 0.92, 1); }); this.endTag.userData.k = chip(this.endTag, c.client, { bg: '#e3eaf2', fg: '#0a2445' }); this.endTag2.userData.k = chip(this.endTag2, c.providers, { bg: '#1f4677' });
    this.towers.forEach(t => { const k = chip(t.tag, c.offers[t.offer][1], { ltr: true, px: 56, bg: t.win ? '#ff641e' : 'rgba(10,36,69,.92)', fg: t.win ? '#0a2445' : '#fff' }), h = t.win ? 0.82 : 0.6; t.tag.scale.set(h * k, h, 1); });
    this.req.userData.set(SF.drawTexture(850, 1025, (x, w, h) => { // the freight request: route, cargo, Incoterm
      const e = p => rtl ? w - p : p, st = rtl ? 'right' : 'left'; x.fillStyle = '#f8fbff'; x.fillRect(0, 0, w, h); x.fillStyle = '#0a2445'; x.fillRect(0, 0, w, 196); x.direction = dirn; x.textAlign = st; x.fillStyle = '#fff'; x.font = `700 66px ${F}`; x.fillText(c.freightRequest, e(64), 122);
      ['route', 'box', 'doc'].forEach((id, i) => { const y = 250 + i * 246; x.fillStyle = '#e8f0fc'; SF.rrect(x, 44, y, w - 88, 206, 38); x.fill(); const bx = rtl ? w - 76 - 134 : 76; x.fillStyle = ['#1f4677', '#0a2445', '#ff641e'][i]; SF.rrect(x, bx, y + 36, 134, 134, 36); x.fill(); if (id === 'doc') drawIcon(x, 'doc', bx + 67, y + 103, 92, '#0a2445', 1.6); else { x.save(); x.translate(bx + 67, y + 103); x.strokeStyle = '#fff'; x.lineWidth = 8; x.lineCap = x.lineJoin = 'round'; x.beginPath(); if (i === 0) { x.arc(-26, 22, 10, 0, 7); x.moveTo(-14, 20); x.bezierCurveTo(30, 16, -34, -16, 14, -20); x.moveTo(36, -22); x.arc(26, -22, 10, 0, 7); } else { x.rect(-36, -24, 72, 48); for (const k of [-16, 0, 16]) { x.moveTo(k, -11); x.lineTo(k, 11); } } x.stroke(); x.restore(); } x.fillStyle = '#0a2445'; x.textAlign = st; x.font = `700 60px ${F}`; x.fillText(c.chips[i], e(246), y + 124); });
    }, this.req.userData.face.material.map));
    this.slabs.forEach((k, i) => { const o = c.offers[i]; k.userData.set(SF.drawTexture(810, 1050, (x, w, h) => { x.fillStyle = '#f8fbff'; x.fillRect(0, 0, w, h); x.direction = dirn; const e = p => rtl ? w - p : p, st = rtl ? 'right' : 'left', en = rtl ? 'left' : 'right'; x.textAlign = st; x.fillStyle = '#1f4677'; x.font = `700 46px ${F}`; x.fillText(o[0], e(64), 116); x.fillStyle = '#0a2445'; x.font = `800 124px ${F}`; x.fillText(o[1], e(58), 288); x.fillStyle = '#4d6b92'; x.font = `600 38px ${F}`; x.fillText(c.heads[0], e(64), 356); [1, 2, 3].forEach((r, j) => { const y = 470 + j * 172; x.fillStyle = '#dbe6f5'; x.fillRect(60, y - 58, w - 120, 3); x.textAlign = st; x.fillStyle = '#4d6b92'; x.font = `600 40px ${F}`; x.fillText(c.heads[r], e(64), y + 48); x.textAlign = en; x.fillStyle = '#0a2445'; x.font = `700 48px ${F}`; x.fillText(o[r + 1], e(w - 64), y + 50); }); }, k.userData.face.material.map)); });
  }
  resize() {
    const w = innerWidth, h = this.canvas.clientHeight || innerHeight; this.w = w; /* the canvas keeps the tall height of a phone screen, so the picture never stretches or jumps when the address bar hides */ this.h = h; this.port = w / h < 0.85; this.renderer.setPixelRatio(this.dpr); this.renderer.setSize(w, h, false); if (this.composer) { this.composer.setPixelRatio(this.dpr); this.composer.setSize(w, h); } this.camera.aspect = w / h;
  }
  tune(dt) { // runs before drawing: changing the size clears the picture; lower the resolution when the device cannot keep up
    this.ft = lerp(this.ft || 16, dt * 1000, 0.05); this.tn = (this.tn || 0) + 1; if (this.tn > 90 && this.ft > 27 && this.dpr > 0.8) { this.dpr = Math.max(0.8, this.dpr - 0.25); this.resize(); this.tn = 0; }
  }
  eyeOf(s, t) { const rs = this.rtlSign; // camera position of one shot
    const m = this.port && s.m || {}, sw = this.reduced ? 0 : Math.sin(t * 0.13) * 1.8, fit = this.port ? 1 : clamp(1.62 / this.camera.aspect, 0.94, 1.45); let look = m.look || s.look, up = s.up || V(0, 1, 0), e;
    const f = this.follow[s.id]; if (f) look = look.clone().add(f);
    if (s.eye) { e = s.eye.clone(); if (f) e.add(f); e.sub(look).multiplyScalar((m.back || 1) * fit); e.applyAxisAngle(up, (sw * 1.2 + this.pt.x * 3) * D); }
    else { const az = ('azF' in s ? (this.port || rs < 0 ? s.azF : s.azL ?? s.azF) : s.az * this.rtlSign) + sw + this.pt.x * 3.5, el = clamp(s.el - this.pt.y * 2.4, -20, 80), d = (m.d || (rs > 0 && !this.port && s.dL) || s.d) * fit; e = V(Math.sin(az * D) * Math.cos(el * D), Math.sin(el * D), Math.cos(az * D) * Math.cos(el * D)).multiplyScalar(d); }
    return { eye: e.add(look), look, up };
  }
  corePose(k, t, o) {
    o.q.identity(); o.s = 1; const w = this.reduced ? 0 : 1, rs = this.rtlSign;
    if (k === 'C') { o.p.copy(C); o.s = CS; }
    else if (k === 'S') { o.p.copy(S).add(V(0, Math.sin(t * 0.7) * 0.06 * w, 0)); o.q.setFromEuler(new THREE.Euler(-this.pt.y * 0.12, this.pt.x * 0.2 + Math.sin(t * 0.4) * 0.1 * w, 0)); o.s = 1.05; }
    else if (k === 'away') { o.p.copy(S).add(V(0, 26, -10)); o.q.setFromEuler(new THREE.Euler(0.4, t * 0.3, 0)); o.s = 0.7; }
    else if (k === 'P') { o.p.copy(C).add(V(0, -3.35, 0.9)); o.q.setFromEuler(new THREE.Euler(-1.12, 0, Math.sin(t * 0.3) * 0.12 * w)); o.s = 1.05; }
    else if (k[0] === 'M') { // the processor hangs over the horizon, clear of the vehicle and of the texts, in every layout
      const s = SHOTS[IDX['mode' + k[1]]], e = this.eyeOf(s, t), m = this.port && s.m || {}, z = e.eye.clone().sub(e.look).normalize(), x = V().crossVectors(e.up, z).normalize(), y = V().crossVectors(z, x), L = this.port ? 17 : 9, h = L * Math.tan((m.fov ?? s.fov) * D / 2), nx = this.port ? -0.06 * rs - (m.cx || 0) : -0.14 * rs, ny = this.port ? (this.h < 700 ? 0.43 : 0.5) : 0.54;
      o.p.copy(e.eye).addScaledVector(z, -L).addScaledVector(x, (nx - (this.port ? 0 : s.shift) * rs) * h * this.camera.aspect).addScaledVector(y, (ny - (m.sy ?? s.sy)) * h); o.q.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z)).multiply(QI().setFromEuler(new THREE.Euler(-0.12, Math.sin(t * 0.35) * 0.1 * w - 0.14 * rs, 0))); o.s = 0.064 * h * (this.port ? 0.62 : 1); }
    else { o.p.copy(S); o.q.setFromEuler(new THREE.Euler(Math.sin(t * 0.45) * 0.03 * w - 0.2 - this.pt.y * 0.08, Math.sin(t * 0.32) * 0.08 * w + this.pt.x * 0.14 + 0.16, 0)); /* this side keeps the orange true to the brand: the other one catches a white reflection */ o.s = ES; }
    return o;
  }
  frame(dt) {
    this.tune(dt); dt = Math.min(dt, 0.05); const still = this.reduced; if (!still) this.time += dt; const t = this.time;
    if (still) this.T = Math.round(this.goal); else this.T += (this.goal - this.T) * (1 - Math.exp(-dt * 5)); if (Math.abs(this.goal - this.T) < 0.0002) this.T = this.goal;
    this.intro = Math.min(1, this.intro + dt / 4.2); this.auth += ((this.authOn ? 1 : 0) - this.auth) * (1 - Math.exp(-dt * 4)); this.pt.lerp(this.pointer, 1 - Math.exp(-dt * 3));
    const T = clamp(this.T, 0, SHOTS.length - 1), i = Math.min(SHOTS.length - 2, Math.floor(T)), f = smooth(T - i), A = SHOTS[i], B = SHOTS[i + 1], rs = this.rtlSign, c = this.cur ||= {}, near = id => clamp(1 - Math.abs(T - IDX[id]));
    NUM.forEach(k => { const g = s => this.port && k === 'shift' ? (s.m?.cx || 0) * rs : this.port && s.m && k in s.m ? s.m[k] : k === 'shift' && rs > 0 && 'shiftL' in s ? s.shiftL : s[k]; c[k] = lerp(g(A), g(B), f); }); ON.forEach(k => c[k] = lerp(A[k], B[k], f)); const sn = s => rs > 0 && s.sunL || s.sun; c.sun = (c.sun || V()).copy(sn(A)).lerp(sn(B), f).normalize(); // left-to-right pages keep the sun away from the processor
    this.frameModes(c, t, dt);
    // ---- camera: turns around the planet, never through it
    const cam = this.camera, a = this.eyeOf(A, t), b = this.eyeOf(B, t), ra = a.eye.length(), rb = b.eye.length(), da = a.eye.clone().normalize(), db = b.eye.clone().normalize(), q = QI().setFromUnitVectors(da, db), arc = da.angleTo(db), eye = da.applyQuaternion(QI().slerp(q, f)).multiplyScalar(lerp(ra, rb, f) + Math.sin(f * Math.PI) * arc * 5.5), look = a.look.clone().lerp(b.look, f), up = a.up.clone().lerp(b.up, f).normalize();
    const inn = (1 - smooth(this.intro / 0.9)) * (T < 1 ? 1 : 0); if (inn > 0) { eye.sub(look).multiplyScalar(1 + inn * 0.55).applyAxisAngle(V(0, 1, 0), inn * 0.9 * rs).add(look); } if (this.auth > 0.001) eye.sub(look).multiplyScalar(1 - this.auth * 0.14).add(look);
    // the visitor can turn the planet in the first scene; it is one rigid turn of camera, light and all, so everything stays attached to it
    const ob = this.orbit, ow = T < 1 ? 1 - smooth(T / 0.75) : 0, ok = still ? 1 : 1 - Math.exp(-dt * (ob.held ? 22 : 5)); if (T > 0.98) ob.yaw = ob.tilt = ob.toYaw = ob.toTilt = 0; ob.yaw += (ob.toYaw - ob.yaw) * ok; ob.tilt += (ob.toTilt - ob.tilt) * ok; ob.on = ow * smooth((Math.abs(ob.yaw) + Math.abs(ob.tilt)) / 0.5);
    if (ow > 0 && (ob.yaw || ob.tilt)) { const side = V().crossVectors(up, eye.clone().sub(look)).normalize(), turn = QI().setFromAxisAngle(V(0, 1, 0), -ob.yaw * ow).multiply(QI().setFromAxisAngle(side, -ob.tilt * ow)); for (const v of [eye, look, up, c.sun]) v.applyQuaternion(turn); }
    // portrait: each scene is sized and centred in the part of the screen the texts leave free
    const view = (s, e) => { const m = this.port && s.m, r = m && m.box && this.free && this.free[s.id]; if (!r) return [1, (m && 'sy' in m ? m.sy : s.sy) * this.h / 2]; const u = this.h / (2 * e.eye.distanceTo(e.look) * Math.tan((m.fov ?? s.fov) * D / 2)), room = Math.max(110, r[1] - r[0]); return [clamp(Math.min(this.w * 0.95 / (m.box[0] * u), room / (m.box[1] * u)), 0.3, 2.6), this.h / 2 - (r[0] + r[1]) / 2]; };
    const va = view(A, a), vb = view(B, b), ek = near('end'); let zoom = Math.exp(lerp(Math.log(va[0]), Math.log(vb[0]), f)), oy = lerp(va[1], vb[1], f);
    if (ek > 0 && this.endTop) { const head = 70, top = Math.min(this.endTop, this.h), room = Math.max(150, top - head), dist = eye.distanceTo(look), px = 9.2 / (2 * dist * Math.tan(c.fov * D / 2)) * this.h, fitPx = Math.min(px, this.w * (this.port ? 0.42 : 0.62), room * (this.port ? 0.7 : 0.74)); zoom = lerp(1, fitPx / px, ek); oy = lerp(oy, this.h / 2 - top + room / 2 + (this.port ? 0.85 : 0.55) * fitPx / 9.2, ek); } // the closing mark always stays whole
    const midD = !this.port && this.midText ? Math.min(1, near('mid0') + near('mid1')) : 0; if (midD > 0) { const u = this.h / (2 * eye.distanceTo(look) * Math.tan(c.fov * D / 2)), top = this.midText + 30, z = Math.min(1, (this.h * 0.965 - top) / (13.9 * u)), mid = Math.max(this.h * 0.635, top + 6.5 * u * z); zoom = lerp(zoom, z, midD); oy = lerp(oy, this.h / 2 - mid, midD); } // the diagram always starts below the last line of its text
    const midK = this.port && this.midText ? Math.min(1, near('mid0') + near('mid1')) : 0; if (midK > 0) { const top = this.midText + 18, room = Math.max(140, this.h * 0.93 - top), z = Math.min(1, room / (this.h * 0.55)); if (z < 1) { zoom = lerp(zoom, z, midK); oy = lerp(oy, this.h * (0.5 + 0.017 * z) - top - room / 2, midK); } } // small phones: the diagram stays under the text
    const pvK = this.port && this.headBottom ? near('provide') * (T > IDX.provide ? 1 : smooth(near('provide'))) : 0; if (pvK > 0) oy = lerp(oy, this.h * 0.5 - (clamp(this.headBottom, 76, this.h * 0.38) + 14 + this.h * 0.29), pvK); // it follows the section title, then rests under the header
    cam.position.copy(eye); cam.up.copy(up); cam.lookAt(look); cam.fov = c.fov; cam.zoom = zoom; cam.near = clamp((eye.length() - R) * 0.03, 0.02, 0.5); cam.setViewOffset(this.w, this.h, -c.shift * rs * this.w / 2, oy, this.w, this.h); cam.updateMatrixWorld();
    // ---- light, sky, planet
    const cast = Math.max(c.sea, c.road, c.air); this.sun.position.copy(look).addScaledVector(c.sun, 7); if (!this.small) { this.sun.shadow.intensity = smooth(cast * 1.4); if (cast > 0.02) this.renderer.shadowMap.needsUpdate = true; } this.sun.target.position.copy(look); this.sun.intensity = c.sunI; this.sun.color.set('#ffe3c2'); this.key.position.copy(eye).add(V(0, 6, 0)); this.key.target.position.copy(look); this.key.intensity = 0.9 - ek * 0.35; this.scene.environmentIntensity = c.env;
    const eu = this.earth.userData, u = eu.mat.uniforms, close = Math.max(c.sea, c.road, c.air * 0.6); u.sun.value.copy(c.sun); u.time.value = t; u.cloudT.value = -t * 0.00035 + 0.03; u.day.value = c.day; u.city.value = c.city * (T < 1 ? smooth(this.intro * 1.8) : 1); eu.cm.uniforms.op.value = 1 - smooth(close * 1.25) * (c.air > 0.5 ? 0.15 : 1); eu.cloud.visible = eu.cm.uniforms.op.value > 0.02;
    const su = this.space.material.uniforms; su.sun.value.copy(c.sun); su.sunI.value = c.sunDisc; su.time.value = t;
    // ---- processor
    const pa = this.corePose(A.core, t, this._a ||= { p: V(), q: QI() }), pb = this.corePose(B.core, t, this._b ||= { p: V(), q: QI() }), cf = A.core === B.core ? f : smooth((T - i - 0.08) / 0.8), ch = this.chip, uu = ch.userData;
    ch.position.copy(pa.p).lerp(pb.p, cf); if (A.core !== B.core && pa.p.distanceTo(pb.p) > 6) { const l = lerp(pa.p.length(), pb.p.length(), cf); ch.position.normalize().multiplyScalar(l); } ch.quaternion.copy(pa.q).slerp(pb.q, cf); let sc = lerp(pa.s, pb.s, cf); if (this.port) sc *= 1 - smooth((near('mid0') - 0.8) / 0.2); const boot = T < 1 ? smooth((this.intro - 0.18) / 0.3) : 1; ch.scale.setScalar(Math.max(0.001, sc * lerp(0.2, 1, boot)));
    const beat = 0.5 + 0.5 * Math.sin(t * 1.6), power = T < 1 ? smooth((this.intro - 0.5) / 0.35) : 1; uu.set(power, beat, sc);
    u.core.value.copy(ch.position); u.coreI.value = power; u.eg.value = c.egypt * (T < 1 ? smooth((this.intro - 0.1) / 0.3) : 1);
    // ---- lines
    const home = clamp(1 - ch.position.distanceTo(C) / 1.6), P = this.dpr * 1.25 / (this.h * this.dpr) * 2 * Math.tan(cam.fov * D / 2) / zoom; this.lineSets.forEach(m => { const l = m.userData.u; l.time.value = t; l.px.value = P * 0.62; });
    const io = T < 1 ? this.intro : 1, set = (m, op, draw = 2) => { const l = m.userData.u; if (Array.isArray(l.op.value)) { l.op.value[0] = op; l.draw.value[0] = draw; } else { l.op.value = op; l.draw.value = draw; } m.visible = op > 0.004; };
    const out = bump(T, IDX.how1, 0.7), arcOp = Math.max(c.arcs, c.track * 0.1, c.prov * 0.16, Math.max(c.sea, c.air, c.road) * 0.3) * home; set(this.arcs, arcOp, 2); { const a = this.arcs.userData.u, grow = io < 1 ? smooth((io - 0.42) / 0.55) : 2, back = arcOp * (1 - 0.72 * out); a.op.value = [back, arcOp, back, arcOp]; a.draw.value = [grow, grow, grow, grow]; } // step 2 shows the request going out, so what comes in steps back
    this.frameFleets(arcOp * (io < 1 ? smooth((io - 0.8) / 0.2) : 1), c.lanes * (T < 1 ? smooth(io * 2 - 0.6) : 1) * home, t, zoom); this.arcs.userData.u.wide.value = 1 - 0.55 * Math.max(c.sea, c.air, c.road);
    set(this.lanes, c.lanes * (T < 1 ? smooth(io * 2 - 0.2) : 1) * 0.75); this.portT.time.value = t; this.portT.op.value = Math.max(c.arcs, c.track * 0.5, c.prov * 0.8, 0.0) * smooth(io * 2.2 - 0.3); this.ports.visible = this.portT.op.value > 0.01; this.capT.time.value = t; this.capT.op.value = this.portT.op.value * 0.85; this.caps.visible = this.ports.visible;
    PORTS.forEach((p, k) => this.ports.userData.act(k, out * (k % 3 === 0 ? smooth(clamp(Math.sin(t * 0.9 - k * 0.35) * 2 + 0.9)) : 0)));
    const md = Math.max(c.sea, c.air, c.road); set(this.farLines, smooth((md - 0.55) / 0.45) * 0.8); this.farLines.userData.u.wide.value = this.port ? 0.6 : 1; eu.am.uniforms.power.value = 1 - 0.62 * md; u.air0.value = 1 - 0.6 * md;
    const hl = near('hero'), how1 = bump(T, IDX.how1, 0.5) * 0.9, lo = Math.max(hl * smooth((io - 0.75) / 0.25), how1), cn = cam.position, pp = 1 / (2 * Math.tan(cam.fov * D / 2) / zoom) * this.h;
    const taken = [], put = (x, y, w, h) => { if (taken.some(r => Math.abs(r[0] - x) < (r[2] + w) / 2 + 5 && Math.abs(r[1] - y) < (r[3] + h) / 2 + 4)) return false; taken.push([x, y, w, h]); return true; };
    if (lo > 0.01) { const v = V().copy(ch.position).project(cam), q = CHIP * CS * pp / cn.distanceTo(C) * 0.92; if (home > 0.5) { const x = (v.x + 1) / 2 * this.w, y = (1 - v.y) / 2 * this.h; taken.push([x, y, q, q], [x, y + q / 2 + 26, 74, 38]); } }
    if (!this.port && this.textBoxes && T < IDX.mid0) taken.push(...this.textBoxes);
    const win = this.port && this.free ? this.free[T < IDX.mid0 ? 'hero' : 'how1'] : null, top = win ? win[0] + 22 : 84, low = win ? win[1] - 4 : this.h - 78;
    // each name tries four places around its point (above, below, either side) and keeps the one it has while that still fits
    const SPOT = this._spots ||= [[0.5, -0.42], [0.5, 1.42], [-0.12, 0.5], [1.12, 0.5]], px = this.port ? 22 : 25; let left = this.port ? 8 : 99; // a phone shows only the first eight that fit
    this.labels.forEach(s => { const o = s.userData, v = V().copy(s.position).project(cam), face = o.n.dot(V().copy(cn).sub(s.position).normalize()), k = px / this.h * 2 * Math.tan(cam.fov * D / 2) / zoom, w = px * o.k, far = FAR.has(o.id), X = (v.x + 1) / 2 * this.w, Y = (1 - v.y) / 2 * this.h; let ok = -1;
      if (lo > 0.01 && (!far || ob.on > 0.3) && face > 0.13) for (let j = 0; j < 4 && ok < 0; j++) { const at_ = (o.spot + j) % 4, [cx, cy] = SPOT[at_], x = X + (0.5 - cx) * w, y = Y + (cy - 0.5) * px; if (x - w / 2 > 10 && x + w / 2 < this.w - 10 && y > top && y < low && (left > 0 || o.a > 0.5) && put(x, y, w, px)) { ok = at_; left--; } }
      if (ok >= 0 && ok !== o.spot) { if (o.a > 0.06) { o.a = lerp(o.a, 0, still ? 1 : 1 - Math.exp(-dt * 12)); } else o.spot = ok; } else o.a = lerp(o.a || 0, ok >= 0 ? 1 : 0, still ? 1 : 1 - Math.exp(-dt * 7));
      const q = (o.a || 0) * lo * (far ? ob.on : 1); s.material.opacity = q; s.visible = q > 0.01; s.scale.set(k * o.k, k, 1); s.center.set(...SPOT[o.spot]); });
    { const s = this.home, o = Math.max(hl * smooth((io - 0.6) / 0.25), bump(T, IDX.how1, 0.5), bump(T, IDX.how4, 0.5)) * home * smooth((V().copy(cn).normalize().z + 0.12) / 0.2), k = (this.port ? 27 : 32) / this.h * 2 * Math.tan(cam.fov * D / 2) / zoom; s.material.opacity = o; s.visible = o > 0.01; s.scale.set(k * s.userData.k, k, 1); }
    this.frameStage(c, T, t); this.frameOffers(T - IDX.how0, t); this.frameTrack(c.track, t); this.frameProviders(c.prov, t);
    this.frameEnd(ek, t, zoom);
    if (!this.bloomDisabled && this.bloom) {
      if (dt > 0.028) { this.slowFrames++; if (this.slowFrames >= 12) this.bloomDisabled = true; }
      else { this.slowFrames = Math.max(0, this.slowFrames - 1); }
    }
    if (this.bloom && !this.bloomDisabled) { this.bloom.strength = c.bloom; this.composer.render(dt); } else this.renderer.render(this.scene, cam);
  }
  frameStage(c, T, t) {
    const g = this.stage, on = Math.max(c.links, bump(T, IDX.how0, 0.9)); g.visible = on > 0.01; if (!g.visible) return; const rs = this.rtlSign, port = this.port, w = this.reduced ? 0 : 1, O = T > IDX.why ? C : S; g.position.copy(O);
    const rot = port ? -Math.PI / 2 : 0; this.side.rotation.z = port ? -Math.PI / 2 : 0; this.side.scale.set(port ? 1 : rs, 1, 1); const place = v => port ? V(v.y, -v.x, v.z) : V(v.x * rs, v.y, v.z);
    const order = smooth((T - IDX.mid0 - 0.2) / 0.75), show = c.links, l = this.links.userData.u; l.mixT.value = order; l.op.value[0] = show * lerp(0.62, 0.72, order); l.op.value[1] = show * smooth((order - 0.7) / 0.3); this.links.visible = show > 0.01; l.wide.value = port ? 1.1 : 1;
    const h0 = bump(T, IDX.how0, 0.85), cp = place(CLIENT), hp = V(-5.6 * rs, -4.1, 3.6); if (port) hp.set(-4.1 * rs, -3.1, 3.2); const k0 = smooth(T - IDX.why); this.client.position.copy(cp).lerp(hp, k0); this.client.position.y += Math.sin(t * 0.9) * 0.08 * w; this.client.rotation.set(0, Math.sin(t * 0.5) * 0.16 * w + k0 * -0.2 * rs, 0); this.client.scale.setScalar(Math.max(0.001, Math.max(show, h0) * lerp(1, 0.72, k0)));
    this.provs.forEach((p, i) => { p.position.copy(place(PROV[i])); p.position.y += Math.sin(t * 0.8 + i) * 0.07 * w; p.rotation.set(0, Math.sin(t * 0.45 + i * 1.3) * 0.18 * w, 0); p.scale.setScalar(Math.max(0.001, show)); });
    this.tags[0].position.copy(cp).add(port ? V(2.5 * rs, 0, 0.3) : V(0, -1.75, 0.3)); this.tags[1].position.copy(port ? V(0, -8.95, 0.3) : V(5.4 * rs, -6.75, 0.3)); this.tags.forEach(s => { s.material.opacity = smooth(show * 1.4 - 0.4); s.visible = s.material.opacity > 0.01; });
    // messages: a storm at first, then a few documents in one orderly line
    const m = this.minis, M = this._mm ||= new THREE.Matrix4(), kind = m.userData.kind; m.visible = show > 0.01; m.material.uniforms.op.value = show; let dirty = false; if (m.visible) { this.miniSeed.forEach(([w3, ph, sp, r], i) => { const doc = i < 7, e = smooth(clamp(order * 1.7 - r * 0.7)), [a, b] = this.webs[w3], u = (ph + t * sp * lerp(1, 1.5, order)) % 1, p = a.getPoint(u), nk = doc && e > 0.5 ? 3 : i % 3; if (kind.array[i] !== nk) { kind.array[i] = nk; dirty = true; } let s = 0.62; if (e > 0) { const u2 = doc ? (i / 7 + t * 0.06) % 1 : u; p.lerp(b.getPoint(u2), e); s = doc ? 0.62 * (1 - bump(u2, 0.52, 0.13)) : 0.62 * (1 - e); } s *= smooth(clamp(Math.min(u, 1 - u) * 9)) || 0; M.makeScale(Math.max(s, 0.0001), 1, 1).setPosition(p.x, p.y, p.z + 0.35); m.setMatrixAt(i, M); }); m.instanceMatrix.needsUpdate = true; if (dirty) kind.needsUpdate = true; }
    // step 1
    const r = this.req, e = h0; r.visible = this.reqBeam.visible = this.reqSpark.visible = e > 0.02; if (r.visible) { const p0 = this.client.position, p3 = this.chip.position.clone().sub(O).add(rim(-2.2 * 1, CS).multiply(V(rs, 1, 1))), u = this.reduced ? 0.4 : 0.5 + Math.sin(t * 0.55) * 0.05, mid = p0.clone().lerp(p3, 0.5); const b1 = p0.clone().lerp(p3, 0.33).add(V(0, 0.9, 0.7)), b2 = p0.clone().lerp(p3, 0.7).add(V(0, 0.9, 0.4)); this.reqBeam.userData.set(p0, b1, b2, p3); this.reqSpark.userData.set(p0, b1, b2, p3); this.reqBeam.userData.u.op.value = e; this.reqSpark.userData.u.op.value = e; const s = 1 - u, pt = V().addScaledVector(p0, s * s * s).addScaledVector(b1, 3 * s * s * u).addScaledVector(b2, 3 * s * u * u).addScaledVector(p3, u * u * u); r.position.copy(pt).add(V(0, 0.55, 0.5)); r.rotation.set(-0.05, (-0.42 + Math.sin(t * 0.5) * 0.08) * rs, 0.03 * rs); r.scale.setScalar(lerp(0.4, port ? 0.56 : 0.74, smooth(e))); r.userData.fade(smooth(e * 1.4)); }
  }
  frameOffers(k, t) {
    const g = this.off, rs = this.rtlSign, sv = smooth(clamp((k - 1.35) / 0.55)) * smooth(clamp((3.65 - k) / 0.5)), pick = smooth(clamp((k - 2.3) / 0.6)); g.visible = sv > 0.01; if (!g.visible) return; const base = this.chip.position.clone().sub(C);
    this.slabs.forEach((s, i) => { const o = (i - 1) * rs, mid = i === 1, e = smooth(clamp(sv * 1.5 - Math.abs(i - 1) * 0.25)); s.position.set(o * lerp(3.05, 3.6, pick) * lerp(0.2, 1, e), 1.0 + Math.sin(t * 0.7 + i * 1.7) * 0.08 - (1 - e) * 4.4 + (mid ? pick * 0.1 : 0), 2.4 + (mid ? 0.35 + pick * 2.2 : -Math.abs(o) * 0.3 - pick * 1.9)); s.rotation.set(0, -o * lerp(0.32, 0.5, pick) + Math.sin(t * 0.4 + i) * 0.03, 0); s.scale.setScalar(lerp(0.3, 1, e)); s.userData.fade(e * (mid ? 1 : lerp(1, 0.5, pick)));
      const b = this.slabBeams[i], foot = s.position.clone().add(V(0, -1.75, 0)); b.userData.set(base, base.clone().add(V(o * 0.8, 1.2, 0.8)), foot.clone().add(V(0, -1, 0)), foot); b.userData.u.op.value = e * (mid ? 1 : 1 - pick * 0.75); b.visible = e > 0.02;
      if (mid) { this.halo.position.copy(s.position); this.halo.position.z += 0.05; this.halo.rotation.copy(s.rotation); this.halo.material.opacity = e * pick; this.halo.visible = pick > 0.02 && e > 0.02; this.tick.position.copy(s.position).add(V(1.2 * rs, 1.62, 0.28)); this.tick.scale.setScalar(Math.max(0.001, smooth(pick * 1.6 - 0.5) * e)); this.tick.visible = this.halo.visible; } });
    const sc = this.reduced ? 0.5 : (t * 0.28) % 1, a = sv * (1 - pick) * smooth(Math.min(sc, 1 - sc) * 8); this.scan.visible = a > 0.01; this.scan.material.uniforms.op.value = a; this.scan.scale.set(9.6, 1, 1); this.scan.position.set(0, 1.0 + 1.7 - sc * 3.5 - 0.0, 3.35); // the review passes over every offer
  }
  frameTrack(k, t) {
    const g = this.track; g.visible = k > 0.01; if (!g.visible) return; const u = this.reduced ? 0.6 : 0.04 + 0.92 * smooth((t * 0.05) % 1), p = this.path.getPointAt(u), n = p.clone().normalize(), d = this.path.getTangentAt(u); d.addScaledVector(n, -d.dot(n)).normalize(); const s = this.trackShip; s.position.copy(n).multiplyScalar(R + 0.06); s.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(d, n, V().crossVectors(d, n))); s.scale.setScalar(0.062 * Math.max(0.01, k));
    this.trackBase.userData.u.op.value[0] = k * 0.9; const v = this.trackDone.userData.u; v.op.value[0] = k; v.draw.value[0] = Math.min(1.98, u * 0.625 + 0.0); const up = s.position.clone().addScaledVector(n, 0.45), e = this.chip.position.clone().add(rim(Math.atan2(up.y - C.y, up.x), CS)), len = up.distanceTo(e); for (const b of [this.trackBeam, this.trackSpark]) { b.userData.set(up, up.clone().addScaledVector(n, len * 0.42), e.clone().addScaledVector(n, len * 0.25), e); b.userData.u.op.value = k * 0.95; }
    this.pins.forEach(o => { const on = u >= o.userData.u - 0.02; o.userData.m.emissive.set(on ? '#ff641e' : '#2f86ff'); o.userData.m.color.set(on ? '#ffc6a5' : '#b9d8ff'); o.scale.setScalar(Math.max(0.001, k)); });
  }
  frameProviders(k, t) {
    const g = this.provG; g.visible = k > 0.01; const grow = this.reduced ? 1 : smooth((k - 0.35) / 0.6), cq = this.camera.quaternion;
    this.towers.forEach((w, i) => { w.l.visible = w.sp.visible = g.visible; if (!g.visible) return; const h = Math.max(0.05, w.h * smooth(grow * 1.4 - i * 0.14)); w.col.scale.y = h; w.col.material.uniforms.time.value = t; w.col.material.uniforms.op.value = k; const inv = w.o.quaternion.clone().invert(); w.token.position.y = h + 0.75 + Math.sin(t * 0.8 + i) * 0.06; w.token.quaternion.copy(inv).multiply(cq); w.tag.position.y = h + (w.win ? 1.95 : 1.65) + Math.sin(t * 0.8 + i) * 0.06; w.tag.material.opacity = smooth(grow * 1.6 - 0.6); w.token.visible = grow > 0.02;
      const a = this.chip.position.clone().add(rim(0.12 - i * 0.22, CS)), e = w.n.clone().multiplyScalar(R + h + 0.4), L = a.distanceTo(e); for (const b of [w.l, w.sp]) { b.userData.set(a, a.clone().normalize().multiplyScalar(a.length() + L * 0.22), e.clone().normalize().multiplyScalar(R + h + L * 0.3), e); b.userData.u.op.value = k * (w.win ? 1 : 0.6); } });
    this.newLines.forEach((b, i) => { const e = k * smooth(clamp((this.reduced ? 1 : grow) * 1.8 - 0.5 - i * 0.07)); b.visible = e > 0.01; b.userData.u.op.value = e * 0.85; b.userData.u.draw.value = e > 0.98 ? 2 : e; });
  }
  frameModes(c, t, dt) {
    for (const [id, k] of [['mode0', 'sea'], ['mode1', 'air'], ['mode2', 'road']]) {
      const o = this.trips[k], on = c[k]; o.g.visible = on > 0.02; if (!o.g.visible) { o.u = 0; delete this.follow[id]; continue; } o.u = (o.u || 0) + (this.reduced ? 0 : dt * o.v * Math.max(0, 1 - o.u / o.len)); const e = o.fn(o.u), s = V().crossVectors(e.t, e.n), v = o.o, p0 = o.fn(0).p;
      v.position.copy(e.p).addScaledVector(e.n, o.lift).addScaledVector(s, o.side || 0); v.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(e.t, e.n, s)); this.follow[id] = e.p.clone().sub(p0);
      if (k === 'sea') { v.quaternion.multiply(QI().setFromEuler(new THREE.Euler(Math.sin(t * 0.6) * 0.012, 0, Math.sin(t * 0.45) * 0.008))); v.position.addScaledVector(e.n, -0.04 + Math.sin(t * 0.8) * 0.004); const w = o.wake; w.scale.set(3.6, 1.15, 1); w.position.copy(e.p).addScaledVector(e.n, 0.008).addScaledVector(e.t, -0.72); w.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(e.t, s.clone().negate(), e.n)); w.material.uniforms.time.value = t; }
      if (k === 'air') { v.quaternion.multiply(QI().setFromEuler(new THREE.Euler(Math.sin(t * 0.4) * 0.05 - 0.05, 0, 0.03))); v.userData.fans.forEach(f => f.rotation.x += dt * 9); v.userData.lights.visible = (t % 1.2) < 0.14; }
      if (k === 'road') { const q = smooth((on - 0.72) / 0.25); o.g.visible = q > 0.01; o.fade.forEach((m, i) => m.opacity = q * (i === 3 ? 0.45 : 1)); v.scale.setScalar(Math.max(0.001, o.k * q)); } // seen from space there is no road
      if (k === 'road') v.userData.wheels.forEach(w => w.rotation.z -= dt * 14);
      if (o.lane) { o.lane.material.uniforms.time.value = t; o.lane.material.uniforms.op.value = on; }
      const m = this.corePose('M' + id[4], t, this._m ||= { p: V(), q: QI() }), a = v.position.clone().addScaledVector(e.n, o.top), b = rim(-Math.PI / 2 - 0.3 * this.rtlSign, m.s).applyQuaternion(m.q).add(m.p), ca = a.distanceTo(this.camera.position), cb = b.distanceTo(this.camera.position), dn = V(0, -1, 0).applyQuaternion(m.q); for (const x of [o.beam, o.sp]) { x.userData.set(b, b.clone().addScaledVector(dn, cb * 0.07), a.clone().addScaledVector(e.n, ca * (k === 'air' ? 0.1 : 0.2) * (this.port ? 0.5 : 1)), a); x.userData.u.op.value = on * (x === o.beam ? 0.75 : this.port ? 0.25 : 0.5); }
    }
  }
  frameFleets(air, sea, t, zoom) { // glyphs lie along their route and stay readable from any side
    const M = this._fm ||= new THREE.Matrix4(), cam = this.camera.position, grow = clamp(cam.length() / 75, 0.55, 1.5) / Math.sqrt(zoom) * (this.port ? 1.35 : 1), p = V(), d = V(), n = V(), s = V();
    [[this.planes, this.flights, air, 0.62, 0.02], [this.ships, this.voyages, sea, 0.66, 0.16]].forEach(([m, list, op, size, off]) => { m.visible = op > 0.03; if (!m.visible) return; m.material.opacity = Math.min(1, op * 1.15);
      list.forEach((o, i) => { const u = (o.ph + t * o.sp) % 1, x = u * (o.s.length - 1), a = Math.min(o.s.length - 2, Math.floor(x)); p.copy(o.s[a]).lerp(o.s[a + 1], x - a); d.copy(o.s[a + 1]).sub(o.s[a]).normalize(); if (m === this.ships) n.copy(p).normalize(); else n.copy(cam).sub(p).normalize(); n.addScaledVector(d, -n.dot(d)).normalize(); s.crossVectors(n, d); const k = Math.max(0.0001, size * grow * o.k * smooth(clamp(Math.min(u, 1 - u) * 7))); p.addScaledVector(s, -off).addScaledVector(n, 0.03); M.makeBasis(d, s, n).scale(V(k, k, k)).setPosition(p); m.setMatrixAt(i, M); }); m.instanceMatrix.needsUpdate = true; });
  }
  hits(px, py) { // is this point of the screen on the planet?
    const o = this.camera.position, d = V(px / this.w * 2 - 1, 1 - py / this.h * 2, 0.5).unproject(this.camera).sub(o).normalize(), b = o.dot(d); return b < 0 && o.lengthSq() - b * b < (R + 0.8) ** 2;
  }
  grab(on) { this.orbit.held = on; }
  spin(dx, dy) { // pixels -> angle, so the ground stays under the finger
    const o = this.orbit, k = 1 / (R * this.h / (2 * Math.tan(this.camera.fov * D / 2) * Math.max(8, this.camera.position.length() - R * 0.7)) * this.camera.zoom); o.toYaw += dx * k; o.toTilt = clamp(o.toTilt + dy * k, -0.95, 0.75);
  }
  spinHome() { const o = this.orbit, full = Math.round(o.yaw / (Math.PI * 2)) * Math.PI * 2; o.yaw -= full; o.toYaw = 0; o.toTilt = 0; }
  anchor(id) { return id === 'hero' ? from(ASIA, -5, 0, -1.2) : from(ASIA, 0, this.towers[0].h + 0.2, 0.9); }
  project(v, out) { v.project(this.camera); out.x = (v.x + 1) / 2 * this.w; out.y = (1 - v.y) / 2 * this.h; out.z = v.z; return out; }
}
