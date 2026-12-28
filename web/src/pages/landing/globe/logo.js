// The Spider logo, read from the approved SVG files so the 3D scene never redraws it by hand.
import * as THREE from 'three';
import LOGO from './svg/spider-horizontal-reverse.svg?raw';
const tag = id => LOGO.match(new RegExp(`<[a-z]+ id="${id}"[^>]*>`))[0], num = (t, k) => parseFloat(t.match(new RegExp(` ${k}="([^"]+)"`))[1]);
const part = id => new Path2D(tag(id).match(/ d="([^"]+)"/)[1]), square = id => { const t = tag(id), p = new Path2D(); p.roundRect(num(t, 'x'), num(t, 'y'), num(t, 'width'), num(t, 'height'), num(t, 'rx')); return p; };
export const LOGO_W = 546, LOGO_H = 132, MARK = 132; // artboard, and the mark inside it
let P = null;
export function drawLogo(x, left, top, h, { web = '#fff', core = '#fff', word = '#fff', mark = false } = {}) {
  P ||= { web: part('Network'), core: square('Core'), word: part('Spider'), dot: square('i-dot') }; const k = h / (mark ? MARK : LOGO_H);
  x.save(); x.translate(left, top); x.scale(k, k); x.fillStyle = web; x.fill(P.web, 'evenodd'); x.fillStyle = core; x.fill(P.core);
  if (!mark) { x.fill(P.dot); x.fillStyle = word; x.fill(P.word, 'evenodd'); } x.restore();
}
// flat sticker with the logo, for painted 3D surfaces
export function decal(tex, w, h, o = {}) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: tex, transparent: true, roughness: 0.45, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, ...o })); return m;
}
