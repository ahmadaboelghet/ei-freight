// The hero of this version: the orange core of the Spider mark as a processor, and the people it connects.
import * as THREE from 'three';
import SHIP from './svg/icon-ship.svg?raw'; import PLANE from './svg/icon-plane.svg?raw'; import TRUCK from './svg/icon-truck.svg?raw';
import { ORANGE } from './models.js';
import { drawLogo } from './logo.js';
import { drawTexture, rrect } from './surfaces.js';
import { glowSprite } from './lines.js';

const V = (x, y, z = 0) => new THREE.Vector3(x, y, z);
export const CHIP = 3.1, RIM = 1.42; // side of the processor, and how deep the lines go into it
// Lines enter the body of the processor itself, anywhere along its four sides: angle around it -> point just inside the edge.
export const rim = (a, k = 1) => { const c = Math.cos(a), s = Math.sin(a), m = RIM * k / Math.max(Math.abs(c), Math.abs(s)); return V(c * m, s * m, -0.13 * k); };
const H = Math.PI / 2, toS = a => { const t = ((a + H / 2) % (4 * H) + 4 * H) % (4 * H), k = Math.floor(t / H); return (k + (Math.tan(t - k * H - H / 2) + 1) / 2) / 4; }, toA = s => { s = ((s % 1) + 1) % 1 * 4; const k = Math.floor(s); return k * H + Math.atan((s - k) * 2 - 1); };
export function spreadRim(angles) { // keep the direction each line comes from, but never let two share a place
  const n = angles.length, o = angles.map((a, i) => [toS(a), i]).sort((x, y) => x[0] - y[0]), gap = 0.72 / n, home = o.map(x => x[0]);
  for (let k = 0; k < 400; k++) for (let i = 0; i < n; i++) { const j = (i + 1) % n, d = o[j][0] + (j ? 0 : 1) - o[i][0]; if (d < gap) { const e = (gap - d) / 2; o[i][0] -= e; o[j][0] += e; } else { o[i][0] += (home[i] - o[i][0]) * 0.01; } }
  const out = []; o.forEach(([s, i]) => out[i] = toA(s)); return out;
}
function plate(w, r, depth, bevel, segs = 6) { const s = squircle(w, r); return new THREE.ExtrudeGeometry(s, { depth: depth - bevel * 2, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel, bevelSegments: segs, curveSegments: 18 }).translate(0, 0, bevel); }

export function buildChip() {
  const g = new THREE.Group();
  // board: deep blue with fine traces and a row of gold contacts along every side
  const S = CHIP, tex = drawTexture(1024, 1024, (x, w) => {
    x.fillStyle = '#0a2445'; x.fillRect(0, 0, w, w); x.lineWidth = 2.4;
    for (let k = 0; k < 4; k++) { x.save(); x.translate(w / 2, w / 2); x.rotate(k * H); for (let i = -14; i <= 14; i++) { const p = i * 29; x.strokeStyle = 'rgba(120,175,245,.42)'; x.beginPath(); x.moveTo(p, 400); x.lineTo(p, 512); x.stroke(); x.fillStyle = i % 7 === 0 ? '#ffd58a' : '#e2b463'; x.beginPath(); x.roundRect(p - 8, 474, 16, 40, 5); x.fill(); } x.restore(); }
  });
  const sub = new THREE.Mesh(plate(S, 0.245, 0.17, 0.035, 4), new THREE.MeshPhysicalMaterial({ color: '#0d2347', roughness: 0.42, metalness: 0.1, clearcoat: 0.5 })); sub.position.z = -0.25; g.add(sub);
  const tg = new THREE.ShapeGeometry(squircle(S - 0.09, 0.2), 14), tp = tg.attributes.position, tu = []; for (let i = 0; i < tp.count; i++) tu.push(tp.getX(i) / S + 0.5, tp.getY(i) / S + 0.5); tg.setAttribute('uv', new THREE.Float32BufferAttribute(tu, 2));
  const top = new THREE.Mesh(tg, new THREE.MeshStandardMaterial({ map: tex, roughness: 0.35, metalness: 0.35, emissive: '#fff', emissiveMap: tex, emissiveIntensity: 0.3 })); top.position.z = -0.078; g.add(top);
  // light metal frame, brushed
  const brush = drawTexture(512, 512, (x, w) => { x.fillStyle = '#cfcfcf'; x.fillRect(0, 0, w, w); for (let i = 0; i < 2600; i++) { x.fillStyle = `rgba(${i % 2 ? '255,255,255' : '90,90,90'},${Math.random() * 0.16})`; x.fillRect(Math.random() * w - 90, Math.random() * w, 60 + Math.random() * 240, 1); } }); brush.colorSpace = THREE.NoColorSpace; brush.wrapS = brush.wrapT = THREE.RepeatWrapping; brush.repeat.set(0.4, 0.4);
  const frame = new THREE.Mesh(plate(2.56, 0.24, 0.2, 0.06, 8), new THREE.MeshPhysicalMaterial({ color: '#ccd6e3', roughness: 0.5, roughnessMap: brush, metalness: 0.5, envMapIntensity: 0.75, clearcoat: 0.2, clearcoatRoughness: 0.4, emissive: '#b9cdea', emissiveIntensity: 0.06 })); frame.position.z = -0.08; g.add(frame);
  // a calm ring of light between the frame and the lid
  const ringM = new THREE.MeshBasicMaterial({ color: '#ffd9b0' }), ring = new THREE.Mesh(plate(2.14, 0.19, 0.05, 0.012, 2), ringM); ring.position.z = 0.092; g.add(ring);
  // the orange core of the mark: a touch deeper than #FF641E, because the light and the tone mapping lift it back to the brand orange
  const lidM = new THREE.MeshPhysicalMaterial({ color: '#ff560c', roughness: 0.55, metalness: 0, envMapIntensity: 0.4, clearcoat: 0.25, clearcoatRoughness: 0.35, emissive: '#ff5a14', emissiveIntensity: 0.12 });
  const lid = new THREE.Mesh(plate(2.04, 0.162, 0.22, 0.07, 10), lidM); lid.position.z = 0.07; g.add(lid);
  const etch = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 1.5), new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, map: drawTexture(768, 768, x => drawLogo(x, 36, 36, 696, { mark: true, web: '#0a2445', core: '#0a2445' })) })); etch.position.z = 0.295; g.add(etch);
  const halo = glowSprite('#ffa565', 6.6, 0.26); halo.position.z = -0.5; g.add(halo);
  const light = new THREE.PointLight('#ffb27a', 6, 14, 1.7); light.position.z = -1.2; g.add(light);
  g.traverse(o => { if (o.isMesh) o.frustumCulled = false; });
  g.userData = { lidM, ringM, halo, light, set(power, beat, sc) { lidM.emissiveIntensity = 0.03 + 0.1 * power + beat * 0.05 * power; ringM.color.setRGB(1, 0.74, 0.46).multiplyScalar(0.35 + power * (1.1 + beat * 0.5)); halo.material.opacity = (0.3 + 0.7 * power) * (0.82 + beat * 0.18); light.intensity = 6 * power * sc; } }; return g;
}

// ---------------------------------------------------------------- people and companies as key caps
const paths = s => [...s.matchAll(/ d="([^"]+)"/g)].map(m => m[1]);
const ICON = {
  ship: paths(SHIP), plane: paths(PLANE), truck: paths(TRUCK),
  user: ['M10 9.6A3.4 3.4 0 1 0 10 2.8A3.4 3.4 0 1 0 10 9.6Z', 'M3.2 17.2C3.2 13.6 6.1 11.9 10 11.9S16.8 13.6 16.8 17.2'],
  house: ['M2.6 16.8V7.4L10 3.2L17.4 7.4V16.8', 'M5.8 16.8V10.4H14.2V16.8', 'M5.8 13.5H14.2'],
  mail: ['M2.8 5H17.2V15.4H2.8Z', 'M3 5.6L10 11L17 5.6'], phone: ['M4.2 3.2H7.2L8.7 7L6.8 8.3C7.7 10.3 9.6 12.3 11.7 13.2L13 11.3L16.8 12.8V15.8C16.8 16.6 16.1 17.2 15.3 17.1C8.7 16.5 3.6 11.3 2.9 4.7C2.8 3.9 3.4 3.2 4.2 3.2Z'], chat: ['M3 4H17V13.4H9.4L5.6 16.8V13.4H3Z', 'M6.4 7.3H13.6M6.4 10.1H11.4'], doc: ['M5 2.8H12L15.4 6.2V17.2H5Z', 'M7.6 9H12.8M7.6 11.6H12.8M7.6 14.2H10.8']
};
export function drawIcon(x, id, cx, cy, size, color, width = 1.5) { x.save(); x.translate(cx - size / 2, cy - size / 2); x.scale(size / 20, size / 20); x.strokeStyle = color; x.lineWidth = width; x.lineCap = x.lineJoin = 'round'; ICON[id].forEach(d => x.stroke(new Path2D(d))); x.restore(); }
function squircle(w, r) { const s = new THREE.Shape(), a = w / 2; s.moveTo(-a + r, -a); s.lineTo(a - r, -a); s.quadraticCurveTo(a, -a, a, -a + r); s.lineTo(a, a - r); s.quadraticCurveTo(a, a, a - r, a); s.lineTo(-a + r, a); s.quadraticCurveTo(-a, a, -a, a - r); s.lineTo(-a, -a + r); s.quadraticCurveTo(-a, -a, -a + r, -a); return s; }
export function buildToken(icon, client) {
  const g = new THREE.Group(), w = client ? 2 : 1.25, body = new THREE.Mesh(new THREE.ExtrudeGeometry(squircle(w, w * 0.16), { depth: 0.24, bevelEnabled: true, bevelThickness: 0.07, bevelSize: 0.07, bevelOffset: -0.07, bevelSegments: 5, curveSegments: 14 }), new THREE.MeshPhysicalMaterial({ color: client ? '#e3eaf2' : '#1f4677', roughness: 0.28, metalness: 0.12, clearcoat: 0.8, clearcoatRoughness: 0.2, emissive: client ? '#9db2cc' : '#1f4677', emissiveIntensity: client ? 0.04 : 0.16 })); body.position.z = -0.12; g.add(body);
  const face = new THREE.Mesh(new THREE.PlaneGeometry(w * 0.74, w * 0.74), new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, map: drawTexture(256, 256, x => drawIcon(x, icon, 128, 128, 200, client ? '#0a2445' : '#ffffff', 1.55)) })); face.position.z = 0.2; g.add(face);
  const halo = glowSprite(client ? '#bcd9ff' : '#2f86ff', w * 2.3, client ? 0.16 : 0.28); halo.position.z = -0.4; g.add(halo); g.userData = { body, face, halo }; return g;
}
export function buildMinis(n, kinds) { // the e-mails, calls, chats and documents
  const ids = ['mail', 'phone', 'chat', 'doc', 'doc'], tex = drawTexture(1280, 256, x => ids.forEach((id, i) => { const cx = i * 256 + 128; x.fillStyle = i === 3 ? '#ff641e' : '#e6eefb'; rrect(x, cx - 92, 36, 184, 184, 26); x.fill(); drawIcon(x, id, cx, 128, 124, '#0a2445', 1.7); }));
  const geo = new THREE.PlaneGeometry(1, 1), kind = new Float32Array(n); for (let i = 0; i < n; i++) kind[i] = kinds ? kinds[i] : i % 3; geo.setAttribute('kind', new THREE.InstancedBufferAttribute(kind, 1));
  const mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { map: { value: tex }, op: { value: 1 } }, vertexShader: 'attribute float kind;varying vec2 u;void main(){u=vec2((uv.x+kind)/5.,uv.y);vec4 c=modelViewMatrix*instanceMatrix*vec4(0.,0.,0.,1.);float s=length(instanceMatrix[0].xyz);gl_Position=projectionMatrix*(c+vec4(position.xy*s,0.,0.));}', fragmentShader: 'uniform sampler2D map;uniform float op;varying vec2 u;void main(){vec4 c=texture2D(map,u);gl_FragColor=vec4(c.rgb,c.a*op);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' });
  const m = new THREE.InstancedMesh(geo, mat, n); m.frustumCulled = false; m.renderOrder = 6; m.userData = { kind: geo.attributes.kind }; return m;
}
