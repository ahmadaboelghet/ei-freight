// Real positions, seen from the platform: the hub (Egypt) is turned towards +z, north up.
import * as THREE from 'three';
export const R = 20, HUB = [27.4, 30.6], ALT = 3.2;
const D = Math.PI / 180;
const raw = (la, lo) => new THREE.Vector3(Math.cos(la * D) * Math.cos(lo * D), Math.sin(la * D), -Math.cos(la * D) * Math.sin(lo * D));
const hub = raw(...HUB), east = new THREE.Vector3(0, 1, 0).cross(hub).normalize(), north = hub.clone().cross(east);
export const TURN = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(east, north, hub)).invert();
export const dir = (la, lo) => raw(la, lo).applyQuaternion(TURN);
export const at = (la, lo, h = 0) => dir(la, lo).multiplyScalar(R + h);
export const CORE_AT = new THREE.Vector3(0, 0, R + ALT);
export const PORTS = [
  ['shanghai', 31.2, 121.8, 1], ['shenzhen', 22.5, 114, 1], ['busan', 35.1, 129, 0], ['tokyo', 35.6, 139.8, 1], ['singapore', 1.3, 103.8, 1], ['jakarta', -6.1, 106.9, 0], ['saigon', 10.7, 106.7, 0], ['mumbai', 18.9, 72.8, 0], ['colombo', 6.9, 79.8, 0], ['jeddah', 21.5, 39.2, 1], ['dubai', 25, 55.1, 1],
  ['rotterdam', 51.9, 4.5, 1], ['hamburg', 53.5, 10, 1], ['valencia', 39.4, -0.3, 0], ['genoa', 44.4, 8.9, 0], ['piraeus', 37.9, 23.6, 0], ['istanbul', 41, 28.9, 1], ['tangier', 35.9, -5.5, 0],
  ['klang', 3, 101.4, 0], ['durban', -29.9, 31, 0], ['qingdao', 36.1, 120.3, 0], ['santos', -24, -46.3, 0], ['newyork', 40.7, -74, 0], ['losangeles', 33.7, -118.3, 0], ['sydney', -33.9, 151.2, 0], ['perth', -32, 115.8, 0]
].map(([id, la, lo, big]) => ({ id, la, lo, big, n: dir(la, lo) }));
export const QUIET = new Set(['tokyo', 'saigon', 'klang', 'valencia', 'qingdao']); // ports with a light but no route of their own, to keep the picture readable
export const PORT = Object.fromEntries(PORTS.map((p, i) => [p.id, { ...p, i }]));
// Capitals: where the flight routes start and land.
export const CAPS = [
  ['riyadh', 24.7, 46.7], ['london', 51.5, -0.1], ['paris', 48.9, 2.4], ['madrid', 40.4, -3.7], ['rome', 41.9, 12.5], ['moscow', 55.8, 37.6], ['newdelhi', 28.6, 77.2], ['beijing', 39.9, 116.4], ['tokyo', 35.7, 139.7], ['bangkok', 13.8, 100.5], ['nairobi', -1.3, 36.8],
  ['washington', 38.9, -77], ['brasilia', -15.8, -47.9], ['pretoria', -25.7, 28.2]
].map(([id, la, lo]) => ({ id, la, lo, big: 0, n: dir(la, lo) }));
export const CAP = Object.fromEntries(CAPS.map((p, i) => [p.id, { ...p, i }]));
export const CAP_NAMES = { riyadh: ['Riyadh', 'الرياض'], london: ['London', 'لندن'], newdelhi: ['New Delhi', 'نيودلهي'], beijing: ['Beijing', 'بكين'], rome: ['Rome', 'روما'], moscow: ['Moscow', 'موسكو'], paris: ['Paris', 'باريس'], bangkok: ['Bangkok', 'بانكوك'], tokyo: ['Tokyo', 'طوكيو'], madrid: ['Madrid', 'مدريد'], nairobi: ['Nairobi', 'نيروبي'],
  washington: ['Washington', 'واشنطن'], brasilia: ['Brasília', 'برازيليا'], pretoria: ['Pretoria', 'بريتوريا'] };
// Only large, well known ports are named. Order = priority: where two names would touch, the first one stays.
export const NAMES = { shanghai: ['Shanghai', 'شنغهاي'], dubai: ['Dubai', 'دبي'], rotterdam: ['Rotterdam', 'روتردام'], singapore: ['Singapore', 'سنغافورة'], shenzhen: ['Shenzhen', 'شنتشن'], jeddah: ['Jeddah', 'جدة'], istanbul: ['Istanbul', 'إسطنبول'], hamburg: ['Hamburg', 'هامبورغ'], busan: ['Busan', 'بوسان'],
  newyork: ['New York', 'نيويورك'], losangeles: ['Los Angeles', 'لوس أنجلوس'], santos: ['Santos', 'سانتوس'], tangier: ['Tangier', 'طنجة'], durban: ['Durban', 'ديربان'], sydney: ['Sydney', 'سيدني'] };
export const FAR = new Set(['newyork', 'losangeles', 'santos', 'tangier', 'durban', 'sydney', 'washington', 'brasilia', 'pretoria']); // named only while the visitor turns the globe
// Main sea lanes as way points, kept on open water.
export const ROUTE = [[31.2, 122.2], [28, 122.6], [24.5, 119.4], [21.5, 116], [15, 112.5], [9, 109.6], [5, 106.4], [1.7, 104.8], [1.15, 103.6], [3.2, 100.4], [6.2, 96.5], [5.8, 90], [5.5, 80.6], [7.6, 73], [11.6, 58], [12.8, 50], [12.2, 45], [12.6, 43.3], [16, 41], [20, 38.6], [25, 35.4], [27.7, 34], [29.8, 32.6], [31.4, 32.35], [31.8, 30.6], [31.25, 29.85]];
export const LANES = [ROUTE, [[31.6, 32.2], [33.5, 28], [35, 20], [37.3, 11.2], [37.4, 5], [36, -3], [35.9, -5.8], [36.5, -9.6], [43, -10.4], [48.6, -6], [50, -2], [51, 1.4], [52, 3.9]], [[49.4, -5], [48, -20], [43, -45], [40.2, -70], [40.4, -73.7]], [[31, 122.6], [30.2, 131], [36, 145], [45, 170], [47, -170], [42, -140], [34, -121], [33.6, -118.5]],
  [[18.6, 72.4], [8, 68], [-10, 55], [-27, 50.5], [-35, 28], [-35.3, 18], [-22, 8], [0, -10], [15, -19], [28, -16.4], [36, -9.8]], [[-24.2, -46], [-21, -38], [-7, -33], [5, -28], [20, -20.5], [35.4, -8.4]], [[40, -73.4], [30, -74.4], [20, -74], [9.6, -79.8]], [[26.4, 56.4], [24.5, 59], [20, 66], [9, 75.6], [5.6, 80], [5.9, 94]], [[-4.2, 40], [3, 50], [12.4, 52]], [[-30, 31.5], [-12, 42], [3, 50.4], [12.6, 51.4]], [[35, 129.4], [32, 127], [28, 123.4]], [[-32, 115.2], [-20, 111], [-6.8, 104.4], [-5.8, 106]], [[35.4, 139.9], [33, 137], [29, 128], [22, 120.6], [20.6, 116.6]]];
export function lane(points, h = 0.04, n = 160) {
  const c = new THREE.CatmullRomCurve3(points.map(p => dir(...p)), false, 'centripetal'); return c.getSpacedPoints(n).map(p => p.normalize().multiplyScalar(R + h));
}
