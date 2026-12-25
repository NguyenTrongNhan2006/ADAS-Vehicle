// Lõi 3D dùng chung. World unit: 1 = 1 mét. Trục: x = đầu xe, y = lên, z = bên phải xe.
import * as THREE from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
export {THREE};
export const $ = id => document.getElementById(id),
  PI = Math.PI,
  V = (x, y, z) => new THREE.Vector3(x, y, z);
export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v),
  lerp = (a, b, t) => a + (b - a) * t,
  wrap = a => {
    a = (a + PI) % (2 * PI);
    return a < 0 ? a + PI : a - PI;
  },
  smooth = (a, b, x) => {
    x = clamp((x - a) / (b - a), 0, 1);
    return x * x * (3 - 2 * x);
  };
export const gauss = () => Math.sqrt(-2 * Math.log(1 - Math.random())) * Math.cos(2 * PI * Math.random());
export const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
/* màu theo phác thảo trong repo: Vision xanh lá, điều khiển xanh dương, CAN cam */
export const C = {
  vision: '#2b9a46',
  central: '#1f77d0',
  bcm: '#8456d6',
  can: '#f0600c',
  act: '#6b747d',
  lka: '#12b5cb',
  tsr: '#f5b800',
  aeb: '#e8322e',
};

export const renderer = new THREE.WebGLRenderer({canvas: $('cv'), antialias: true, powerPreference: 'high-performance'});
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.shadowMap.autoUpdate = false;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1;
renderer.autoClear = false;
export const scene = new THREE.Scene();
const pm = new THREE.PMREMGenerator(renderer);
scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.4;
export const camera = new THREE.PerspectiveCamera(38, 1, 0.03, 900);
export const orbit = new OrbitControls(camera, renderer.domElement);
orbit.enableDamping = true;
orbit.dampingFactor = 0.1;
orbit.minDistance = 0.06;
orbit.maxDistance = 160;
orbit.maxPolarAngle = PI * 0.495;
export const sun = new THREE.DirectionalLight(0xfff1dc, 2.5);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.radius = 2.5;
sun.shadow.bias = -0.0005;
export const hemi = new THREE.HemisphereLight(0xcfe3f5, 0x75705f, 0.55);
scene.add(sun, sun.target, hemi);
export const SUN = V(-0.36, 0.79, -0.5).normalize();
/* vùng bóng đổ bám theo tâm nhìn; half = nửa cạnh (m), far = khoảng cách nguồn sáng, đủ cao hơn nhà cửa */
export function shadowAt(x, z, half, D) {
  const c = sun.shadow.camera;
  if (c.right != half || c.far != D * 2) {
    c.left = c.bottom = -half;
    c.right = c.top = half;
    c.near = D * 0.01;
    c.far = D * 2;
    sun.shadow.normalBias = half / 900;
    sun.shadow.bias = (-half * 0.0006) / (D * 2);
    c.updateProjectionMatrix();
  }
  const q = half / 64;
  x = Math.round(x / q) * q;
  z = Math.round(z / q) * q;
  sun.target.position.set(x, 0, z);
  sun.position.copy(SUN).multiplyScalar(D).add(sun.target.position);
}
export function shadowSize(n) {
  if (sun.shadow.mapSize.x == n) return;
  sun.shadow.mapSize.set(n, n);
  if (sun.shadow.map) {
    sun.shadow.map.dispose();
    sun.shadow.map = null;
  }
}
export const std = (color, roughness = 0.6, metalness = 0, o = {}) => new THREE.MeshStandardMaterial({color, roughness, metalness, ...o});
export const M = {
  black: std(0x141619, 0.45),
  blackR: std(0x1c1f22, 0.85),
  rubber: std(0x16181a, 0.94),
  steel: std(0xc3c8cd, 0.3, 1),
  alu: std(0xaeb4ba, 0.42, 0.9),
  dark: std(0x3a4047, 0.55, 0.5),
  brass: std(0xc9a24b, 0.3, 1),
  white: std(0xf1f0ea, 0.6),
  gray: std(0x858c93, 0.6),
  red: std(0xc92a22, 0.5),
  yellow: std(0xf2b90c, 0.5),
  blue: std(0x1f5fae, 0.5),
  green: std(0x2f9a4c, 0.55),
  pcbG: std(0x2c7a35, 0.55),
  pcbB: std(0x174f9c, 0.5),
  chrome: std(0xdfe3e6, 0.12, 1),
  print: std(0xe9e7e0, 0.8),
};
export const texCanvas = (w, h, draw, o = {}) => {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  if (o.rep) {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
  }
  return t;
};
export const add = (p, geo, mat, x = 0, y = 0, z = 0, o = {}) => {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.castShadow = o.cast !== false;
  m.receiveShadow = o.recv !== false;
  if (o.rx) m.rotation.x = o.rx;
  if (o.ry) m.rotation.y = o.ry;
  if (o.rz) m.rotation.z = o.rz;
  p.add(m);
  return m;
};
export const box = (w, h, d, r = 0) => (r ? new RoundedBoxGeometry(w, h, d, 2, r) : new THREE.BoxGeometry(w, h, d));
export const cyl = (r, h, n = 20, r2 = r) => new THREE.CylinderGeometry(r2, r, h, n);
export const grp = (p, x = 0, y = 0, z = 0) => {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  p.add(g);
  return g;
};
export const tube = (pts, r, mat, p, seg = 0, o = {}) => {
  const c = new THREE.CatmullRomCurve3(pts, false, 'centripetal');
  return add(p, new THREE.TubeGeometry(c, seg || pts.length * 8, r, 8), mat, 0, 0, 0, o);
};
export const st = {dirty: true};
