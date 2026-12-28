// Electric lines: camera facing ribbons, all drawn in one call per set.
import * as THREE from 'three';
import { TAIL } from './surfaces.js';

const LINE_FS = `uniform float time;varying float vU,vS,vSeed,vK,vOp,vDraw;varying vec3 vC;varying vec3 vPulse;varying float vFlow;
void main(){
  if(vU>vDraw||vOp<.004)discard;
  float s=abs(vS),wire=exp(-s*s*52.),halo=exp(-s*s*5.5)*(1.-s);
  float x=fract(vU*vPulse.x*vFlow-time*vPulse.y+vSeed);float tail=pow(x,vPulse.z),head=smoothstep(.93,1.,x);
  float ends=smoothstep(0.,.03,vU);float front=vDraw<1.?smoothstep(.10,0.,vDraw-vU):0.;
  float fl=1.;if(vK>.5){float q=floor(time*17.+vSeed*50.);fl=fract(sin(q*12.9898+vSeed*78.)*43758.5);fl=fl*fl*fl;}
  float e=(.20+tail*1.5+head*2.4+front*2.4);
  vec3 c=vC*(wire*(.55+e*1.2)+halo*(.10+e*.42));c+=vec3(1.,.96,.9)*wire*(head*1.8+tail*tail*.8+front*1.6);
  if(vK>.5)c=vC*(wire*2.2+halo*.6)*fl*(.25+tail*1.3)+vec3(1.)*wire*fl*tail;
  gl_FragColor=vec4(c*vOp*ends,1.);${TAIL}}`;
const HEAD = `uniform float time,px;varying float vU,vS,vSeed,vK,vOp,vDraw,vFlow;varying vec3 vC,vPulse;
float n1(float x){float i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(fract(sin(i*127.1)*43758.5),fract(sin((i+1.)*127.1)*43758.5),f)*2.-1.;}
vec3 crackle(vec3 p,float u,float len,float seed,float amp){float t=floor(time*20.)*3.7+seed*91.;float env=sin(3.14159*clamp(u,0.,1.));float f=u*len;return p+amp*env*vec3(n1(f*1.7+t)+.5*n1(f*4.3-t),n1(f*1.9+t+40.)+.5*n1(f*4.7-t+9.),n1(f*1.8+t+80.));}
void put(vec3 p,vec3 q,float side,float w){vec4 a=modelViewMatrix*vec4(p,1.),b=modelViewMatrix*vec4(q,1.);vec3 t=b.xyz-a.xyz;vec3 n=cross(t,-a.xyz);float l=length(n);n=l>1e-6?n/l:vec3(0,1,0);float hw=max(w,px*-a.z);a.xyz+=n*side*hw;gl_Position=projectionMatrix*a;}`;

// lines: [{ a: Vector3[], b?: Vector3[], color, width, seed, kind (0 wire, 1 spark), group, pulse: [count, speed, tail] }]
export function makeLines(lines, segs = 72, groups = 4) {
  const n = lines.length, V = (segs + 1) * 2, f = k => new Float32Array(n * V * k);
  const A = { pa: f(3), qa: f(3), pb: f(3), qb: f(3), col: f(3), pulse: f(3), dat: f(4), ext: f(4) }, idx = []; const c = new THREE.Color();
  const sample = pts => { const cv = new THREE.CatmullRomCurve3(pts, false, 'centripetal'); cv.arcLengthDivisions = 200; const s = cv.getSpacedPoints(segs); return { s, len: cv.getLength() }; };
  lines.forEach((l, i) => {
    const a = sample(l.a), b = l.b ? sample(l.b) : a; c.set(l.color);
    for (let j = 0; j <= segs; j++) {
      const k0 = Math.min(j, segs - 1), next = (s, o) => { const p = s[j], d = s[k0 + 1].clone().sub(s[k0]); o.copy(p).add(d); return o; }, na = next(a.s, new THREE.Vector3()), nb = next(b.s, new THREE.Vector3());
      for (let s = 0; s < 2; s++) { const v = (i * (segs + 1) + j) * 2 + s; a.s[j].toArray(A.pa, v * 3); na.toArray(A.qa, v * 3); b.s[j].toArray(A.pb, v * 3); nb.toArray(A.qb, v * 3); A.col.set([c.r, c.g, c.b], v * 3); A.pulse.set(l.pulse || [2, 0.3, 9], v * 3); A.dat.set([j / segs, s * 2 - 1, l.seed ?? (i * 0.618) % 1, l.width ?? 0.09], v * 4); A.ext.set([l.group || 0, l.kind || 0, b.len, l.amp ?? 0.12], v * 4); }
      if (j < segs) { const v = (i * (segs + 1) + j) * 2; idx.push(v, v + 1, v + 2, v + 1, v + 3, v + 2); }
    }
  });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(A.pa, 3)); for (const [k, s] of [['qa', 3], ['pb', 3], ['qb', 3], ['col', 3], ['pulse', 3], ['dat', 4], ['ext', 4]]) g.setAttribute(k, new THREE.BufferAttribute(A[k], s)); g.setIndex(idx);
  const m = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    uniforms: { time: { value: 0 }, px: { value: 0.001 }, mixT: { value: 1 }, op: { value: new Array(groups).fill(1) }, draw: { value: new Array(groups).fill(2) }, flow: { value: new Array(groups).fill(1) }, wide: { value: 1 } },
    vertexShader: `${HEAD}attribute vec3 qa,pb,qb,col,pulse;attribute vec4 dat,ext;uniform float mixT,wide;uniform float op[${groups}],draw[${groups}],flow[${groups}];
      void main(){vU=dat.x;vS=dat.y;vSeed=dat.z;vK=ext.y;vC=col;vPulse=pulse;int g=int(ext.x+.5);vOp=op[g];float d=draw[g];vDraw=d>=1.99?2.:clamp(d*1.6-fract(dat.z*7.31)*.6,0.,1.);if(vDraw>=1.)vDraw=2.;vFlow=flow[g];
      float k=clamp(mixT*1.5-fract(dat.z*5.7)*.5,0.,1.);k=k*k*(3.-2.*k);vec3 p=mix(position,pb,k),q=mix(qa,qb,k);
      if(ext.y>.5){p=crackle(p,dat.x,ext.z,dat.z,ext.w);q=crackle(q,dat.x+${(1 / segs).toFixed(5)},ext.z,dat.z,ext.w);}
      put(p,q,dat.y,dat.w*wide);}`,
    fragmentShader: LINE_FS
  });
  const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = 4; mesh.userData.u = m.uniforms; return mesh;
}

// One line whose ends move every frame.
export function makeBeam(color, { width = 0.08, pulse = [2, 0.4, 8], spark = false, segs = 48, amp = 0.06 } = {}) {
  const pos = [], dat = [], idx = []; for (let j = 0; j <= segs; j++) for (let s = 0; s < 2; s++) { pos.push(0, 0, 0); dat.push(j / segs, s * 2 - 1); if (j < segs && !s) { const v = j * 2; idx.push(v, v + 1, v + 2, v + 1, v + 3, v + 2); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('d2', new THREE.Float32BufferAttribute(dat, 2)); g.setIndex(idx); const v3 = () => ({ value: new THREE.Vector3() });
  const m = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: { time: { value: 0 }, px: { value: 0.001 }, a: v3(), b: v3(), c: v3(), d: v3(), col: { value: new THREE.Color(color) }, pul: { value: new THREE.Vector3(...pulse) }, w: { value: width }, op: { value: 1 }, draw: { value: 2 }, flow: { value: 1 }, seed: { value: Math.random() }, kind: { value: spark ? 1 : 0 }, amp: { value: amp } },
    vertexShader: `${HEAD}attribute vec2 d2;uniform vec3 a,b,c,d,col,pul;uniform float w,op,draw,flow,seed,kind,amp;vec3 bz(float t){float s=1.-t;return a*s*s*s+b*3.*s*s*t+c*3.*s*t*t+d*t*t*t;}
      void main(){vU=d2.x;vS=d2.y;vSeed=seed;vK=kind;vC=col;vPulse=pul;vOp=op;vDraw=draw>=1.?2.:draw;vFlow=flow;vec3 p=bz(d2.x),q=bz(d2.x+.01);if(kind>.5){float l=distance(a,d);p=crackle(p,d2.x,l,seed,amp);q=crackle(q,d2.x+.01,l,seed,amp);}put(p,q,d2.y,w);}`,
    fragmentShader: LINE_FS
  });
  const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = 4;
  mesh.userData = { u: m.uniforms, set(a, b, c, d) { m.uniforms.a.value.copy(a); m.uniforms.b.value.copy(b); m.uniforms.c.value.copy(c); m.uniforms.d.value.copy(d); } }; return mesh;
}

// Rings of light lying on the ground at each port.
export function makePorts(ports, R) {
  const base = new THREE.PlaneGeometry(1, 1), g = new THREE.InstancedBufferGeometry(); g.index = base.index; g.setAttribute('position', base.attributes.position); g.setAttribute('uv', base.attributes.uv);
  const n = new Float32Array(ports.length * 3), k = new Float32Array(ports.length * 3); ports.forEach((p, i) => { p.n.toArray(n, i * 3); k.set([(i * 0.618) % 1, p.big ? 1 : 0.72, 0], i * 3); });
  g.setAttribute('nn', new THREE.InstancedBufferAttribute(n, 3)); const act = new THREE.InstancedBufferAttribute(k, 3); act.setUsage(THREE.DynamicDrawUsage); g.setAttribute('kk', act); g.instanceCount = ports.length;
  const m = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { time: { value: 0 }, op: { value: 1 }, size: { value: 1.7 } },
    vertexShader: `attribute vec3 nn,kk;uniform float size;varying vec2 u;varying vec3 k;void main(){u=uv*2.-1.;k=kk;vec3 e=normalize(cross(vec3(0,1,0),nn)),f=cross(nn,e);vec3 p=nn*${(R + 0.05).toFixed(2)}+(e*position.x+f*position.y)*size*kk.y*(1.+kk.z*.7);gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}`,
    fragmentShader: `uniform float time,op;varying vec2 u;varying vec3 k;void main(){float d=length(u),t=fract(time*.42+k.x);float dot_=smoothstep(.11,.05,d)*1.6+exp(-d*d*38.)*.8;float ring=smoothstep(.05,.0,abs(d-t*.92))*(1.-t)*1.1;vec3 c=mix(vec3(.42,.72,1.),vec3(1.,.42,.10),k.z);gl_FragColor=vec4((c*(dot_+ring*(1.+k.z))+vec3(1.)*smoothstep(.07,.02,d))*op*step(d,1.),1.);${TAIL}}`
  });
  const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = 3; mesh.userData = { u: m.uniforms, act: (i, v) => { if (k[i * 3 + 2] !== v) { k[i * 3 + 2] = v; act.needsUpdate = true; } } }; return mesh;
}
export function glowSprite(color, size, power = 1) {
  const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'), gr = x.createRadialGradient(64, 64, 0, 64, 64, 64); for (let i = 0; i <= 20; i++) { const u = i / 20; gr.addColorStop(u, `rgba(255,255,255,${(Math.exp(-u * u * 5.2) * Math.pow(1 - u, 1.4)).toFixed(4)})`); } x.fillStyle = gr; x.fillRect(0, 0, 128, 128);
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), color: new THREE.Color(color).multiplyScalar(power), blending: THREE.AdditiveBlending, transparent: true, depthWrite: false })); s.scale.setScalar(size); s.renderOrder = 2; return s;
}

// Little planes and ships seen from above, nose along +x, drawn in one call per fleet.
export function makeFleet(kind, count, color) {
  const s = new THREE.Shape(), P = kind === 'plane'
    ? [[0.5, 0], [0.42, 0.055], [0.14, 0.06], [-0.1, 0.46], [-0.21, 0.46], [-0.1, 0.06], [-0.33, 0.05], [-0.42, 0.18], [-0.5, 0.18], [-0.45, 0]]
    : [[0.5, 0], [0.34, 0.1], [0.2, 0.14], [-0.44, 0.14], [-0.5, 0.09], [-0.5, 0]];
  P.forEach(([x, y], i) => i ? s.lineTo(x, y) : s.moveTo(x, y)); P.slice(1, -1).reverse().forEach(([x, y]) => s.lineTo(x, -y)); s.closePath();
  const m = new THREE.InstancedMesh(new THREE.ShapeGeometry(s), new THREE.MeshBasicMaterial({ color, transparent: true, depthWrite: false, side: THREE.DoubleSide }), count); m.frustumCulled = false; m.renderOrder = 6; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); return m;
}
