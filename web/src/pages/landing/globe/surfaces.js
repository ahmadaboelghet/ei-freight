// Textures drawn on canvas and the floating cards.
import * as THREE from 'three';
export const TAIL = '\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n';
// ---------------------------------------------------------------- canvas cards
const rtl = () => document.documentElement.dir === 'rtl';
export const FONT = () => 'Alexandria, "IBM Plex Sans Arabic", sans-serif';
export function rrect(x, a, b, w, h, r) { x.beginPath(); x.roundRect(a, b, w, h, r); }
export function drawTexture(w, h, draw, old) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); x.direction = rtl() ? 'rtl' : 'ltr'; x.textBaseline = 'alphabetic'; draw(x, w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; if (old) old.dispose(); return t;
}
// Floating slab: thin rounded body with a drawn face.
export function makeCard(w, h, r = 0.18, body = '#dfe9f7') {
  const s = new THREE.Shape(), x = -w / 2, y = -h / 2;
  s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r); s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h); s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r); s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y);
  const g = new THREE.Group(), geo = new THREE.ExtrudeGeometry(s, { depth: 0.07, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.02, bevelSegments: 3, curveSegments: 12 });
  const edge = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: body, roughness: 0.5, metalness: 0, envMapIntensity: 0.6, transparent: true })); edge.castShadow = true;
  const fg = new THREE.ShapeGeometry(s, 12), p = fg.attributes.position, uv = []; for (let i = 0; i < p.count; i++) uv.push(p.getX(i) / w + .5, p.getY(i) / h + .5); fg.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  const face = new THREE.Mesh(fg, new THREE.MeshBasicMaterial({ transparent: true, color: new THREE.Color(0.8, 0.83, 0.88), fog: false })); face.position.z = 0.094;
  g.add(edge, face); g.userData = { face, edge, set: t => { face.material.map = t; face.material.needsUpdate = true; }, fade: o => { face.material.opacity = o; edge.material.opacity = o; g.visible = o > 0.01; } };
  return g;
}
