// Góc nhìn, camera trên xe, lớp vẽ 3D và luồng frame trên dây.
import {
  THREE,
  scene,
  camera,
  orbit,
  renderer,
  sun,
  hemi,
  shadowAt,
  shadowSize,
  st,
  $,
  PI,
  V,
  C,
  clamp,
  lerp,
  wrap,
  std,
  add,
  grp,
  texCanvas,
  calm,
} from './core.js';
import {town, at, LW, U, E, lampsOn} from './road.js';
import {car, wireRoot, wires, wheels, view, applyView, explode, parts, DIM, OFF} from './robot.js';
import {objs, KIND, pickRoot, obb} from './objects.js';
import {S, V_, PAR, FLT, refLat, hazardDist, camPos, rx} from './sim.js';
import {bus} from './can.js';
export const A = {
  view: 'chase',
  tab: 'drive',
  run: false,
  rate: 1,
  env: 'street',
  scen: 'city',
  sel: null,
  part: null,
  wire: null,
  lay: {pip: true, fov: true, lane: true, box: true, trail: false, lab: innerWidth > 560, wire: true},
  W: 1,
  H: 1,
};
export const studioView = () => A.view == 'hw' || A.view == 'can';
/* ---------- phòng xem phần cứng ---------- */
const studio = grp(scene);
studio.visible = false;
studio.scale.setScalar(0.01);
{
  const f = add(
    studio,
    new THREE.CircleGeometry(230, 72),
    std(0xffffff, 0.9, 0, {
      map: texCanvas(1024, 1024, (c, w) => {
        const g = c.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2);
        g.addColorStop(0, '#59636b');
        g.addColorStop(0.5, '#363d43');
        g.addColorStop(1, '#20262b');
        c.fillStyle = g;
        c.fillRect(0, 0, w, w);
        c.strokeStyle = '#ffffff14';
        for (let i = 0; i <= 46; i++) {
          const p = (i * w) / 46;
          c.beginPath();
          c.moveTo(p, 0);
          c.lineTo(p, w);
          c.moveTo(0, p);
          c.lineTo(w, p);
          c.stroke();
        }
      }),
    }),
    0,
    -0.02,
    0,
    {cast: false},
  );
  f.rotation.x = -PI / 2;
}
/* ---------- ánh sáng ---------- */
scene.fog = new THREE.FogExp2(0xbcd6e8, 0.002);
scene.background = new THREE.Color(0xbcd6e8);
const DARK = new THREE.Color(0x20262b),
  sky = new THREE.Color();
let dens = 0.002,
  envI = 0.4;
/* [trời, trong phòng, mật độ sương theo đơn vị bản vẽ, màu nắng, cường độ nắng, hemi, env] */
export function setLight(k) {
  const L = {
    day: [0xbcd6e8, 0xd8dcdc, 0.0002, 0xfff1dc, 2.5, 0.55, 0.4],
    dusk: [0xeab58f, 0xcdb49c, 0.0005, 0xffa869, 1.9, 0.42, 0.3],
    night: [0x0c121b, 0x11161c, 0.0009, 0x9db8e6, 0.8, 0.34, 0.16],
    fog: [0xcdd4d7, 0xcdd4d7, 0.0048, 0xffffff, 0.9, 1.0, 0.4],
  }[k];
  sky.set(L[E.real ? 0 : 1]);
  dens = (L[2] / U) * (E.real ? 1 : k == 'day' ? 0.2 : 1);
  sun.color.set(L[3]);
  sun.userData.i = L[4];
  hemi.userData.i = L[5];
  envI = L[6];
  lampsOn(k == 'night' ? 2.6 : k == 'dusk' ? 1.2 : 0);
  st.dirty = true;
}
const mood = s => {
  scene.background = s ? DARK : sky;
  scene.fog.color.copy(s ? DARK : sky);
  scene.fog.density = s ? 0 : dens;
  sun.intensity = s ? 2.4 : sun.userData.i;
  hemi.intensity = s ? 0.9 : hemi.userData.i;
  scene.environmentIntensity = s ? 0.62 : envI;
};
/* ---------- lớp vẽ trên đường ---------- */
const lay = grp(scene);
const basic = (c, o) =>
  new THREE.MeshBasicMaterial({
    color: c,
    transparent: true,
    opacity: o,
    depthWrite: false,
    side: THREE.DoubleSide,
    toneMapped: false,
    fog: false,
  });
const strip = (n, mat, y) => {
  const g = new THREE.BufferGeometry(),
    p = new Float32Array((n + 1) * 6),
    ix = [];
  for (let i = 0; i < n; i++) ix.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
  g.setAttribute('position', new THREE.BufferAttribute(p, 3));
  g.setIndex(ix);
  const m = new THREE.Mesh(g, mat);
  m.frustumCulled = false;
  m.renderOrder = 5;
  lay.add(m);
  return {
    m,
    set(s0, s1, f0, f1) {
      for (let i = 0; i <= n; i++) {
        const s = lerp(s0, s1, i / n),
          a = at(s, f0(s)),
          b = at(s, f1(s));
        p.set([a.x, y, a.z, b.x, y, b.z], i * 6);
      }
      g.attributes.position.needsUpdate = true;
    },
  };
};
const mL = basic(C.lka, 0.95),
  mF = basic(C.lka, 0.2),
  mA = basic(C.aeb, 0.2),
  edL = strip(40, mL, 0.004),
  edR = strip(40, mL, 0.004),
  fil = strip(40, mF, 0.003),
  aeb = strip(26, mA, 0.005);
/* vùng nhìn của camera, gắn vào xe; car dùng cm nên nhóm này nhân 100 để viết bằng mét */
const fg = grp(car);
fg.scale.setScalar(100);
const fov = new THREE.Mesh(new THREE.BufferGeometry(), basic(0x35c65a, 0.13)),
  fovE = new THREE.LineSegments(
    new THREE.BufferGeometry(),
    new THREE.LineBasicMaterial({color: 0x2fbf55, transparent: true, opacity: 0.9, toneMapped: false, fog: false}),
  );
fov.renderOrder = 4;
fg.add(fov, fovE);
fov.frustumCulled = fovE.frustumCulled = false;
export const BLIND = () => {
  const a = Math.atan((Math.tan((PAR.fov * PI) / 360) * 9) / 16) + (DIM.pitch * PI) / 180;
  return DIM.cam[1] / Math.tan(a) - (DIM.nose - DIM.cam[0]);
};
export const SEE = () => (E.real ? 9 : 3.3);
export function buildFov() {
  const h = (PAR.fov * PI) / 360,
    R = SEE(),
    r = BLIND() + (DIM.nose - DIM.cam[0]),
    n = 40,
    p = [],
    ix = [],
    e = [],
    c = DIM.cam[0];
  for (let i = 0; i <= n; i++) {
    const a = lerp(-h, h, i / n);
    p.push(c + r, 0.002, Math.tan(a) * r, c + Math.cos(a) * R, 0.002, Math.sin(a) * R);
    if (i < n) ix.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
  }
  const P = i => [p[i * 3], 0.003, p[i * 3 + 2]];
  e.push(...P(0), ...P(1), ...P(2 * n), ...P(2 * n + 1));
  for (let i = 0; i < n; i++) e.push(...P(i * 2), ...P(i * 2 + 2), ...P(i * 2 + 1), ...P(i * 2 + 3));
  fov.geometry.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  fov.geometry.setIndex(ix);
  fovE.geometry.setAttribute('position', new THREE.Float32BufferAttribute(e, 3));
}
const cube = new THREE.BoxGeometry(1, 1, 1),
  edges = new THREE.EdgesGeometry(cube),
  pool = [];
for (let i = 0; i < 14; i++) {
  const g = grp(lay),
    c = new THREE.MeshBasicMaterial({transparent: true, opacity: 0.13, depthWrite: false, toneMapped: false, fog: false}),
    l = new THREE.LineBasicMaterial({toneMapped: false, fog: false});
  g.add(new THREE.Mesh(cube, c), new THREE.LineSegments(edges, l));
  g.userData = {c, l};
  g.visible = false;
  pool.push(g);
}
const trail = new THREE.Points(
  new THREE.BufferGeometry(),
  new THREE.PointsMaterial({color: 0xffffff, size: 0.024, toneMapped: false, fog: false}),
);
trail.frustumCulled = false;
lay.add(trail);
/* vòng chọn và núm xoay, cỡ núm theo khoảng nhìn */
export const ring = grp(lay);
{
  const r = add(ring, new THREE.RingGeometry(0.95, 1, 64), basic(0xf5b800, 1), 0, 0.006, 0, {cast: false, rx: -PI / 2});
  ring.userData.r = r;
  const k = add(
    ring,
    new THREE.SphereGeometry(1, 20, 14),
    new THREE.MeshBasicMaterial({color: 0xf5b800, toneMapped: false, fog: false}),
    0,
    0,
    0,
    {cast: false},
  );
  ring.userData.k = k;
  ring.visible = false;
}
const NF = DIM.nose - DIM.xf;
export const colorOf = k => (k.sign != null ? C.tsr : k.grp == 'người' ? '#ff8f1f' : k.grp == 'xe' ? '#4aa3ff' : '#d9dfe4');
function layers() {
  const w = !studioView() && A.view != 'cam' && A.view != 'scale',
    L = A.lay,
    real = E.real;
  lay.visible = w;
  fov.visible = fovE.visible = w && L.fov && A.view != 'driver' && !FLT.vision && !FLT.cam;
  const c = V_.cur,
    ok = V_.okL && !FLT.vision;
  edL.m.visible = edR.m.visible = fil.m.visible = L.lane && ok;
  if (L.lane && w) {
    const a = S.s + NF,
      b = S.s + (real ? 14 : 1.9),
      t = real ? 0.035 : 0.008,
      h = LW / 2 - (real ? 0.1 : 0.014);
    edL.set(
      a,
      b,
      s => refLat(s) - h - t,
      s => refLat(s) - h + t,
    );
    edR.set(
      a,
      b,
      s => refLat(s) + h - t,
      s => refLat(s) + h + t,
    );
    fil.set(
      a,
      b,
      s => refLat(s) - h,
      s => refLat(s) + h,
    );
    mF.opacity = real ? 0.09 : 0.2;
    mL.color.set(PAR.lka ? C.lka : '#9aa4ab');
    mF.color.copy(mL.color);
  }
  const hz = rx[0x080] && rx[0x080].ok && rx[0x080].d.hazard;
  aeb.m.visible = (L.lane && !FLT.vision && PAR.aeb && S.v > 0.04) || hz;
  if (aeb.m.visible) {
    const n = S.s + NF;
    aeb.set(
      n,
      n + hazardDist(),
      s => refLat(s) - DIM.half - 0.022,
      s => refLat(s) + DIM.half + 0.022,
    );
    mA.opacity = hz ? 0.6 : 0.24;
  }
  const m = real ? 0.05 : 0.015;
  let i = 0;
  if (L.box && c && !FLT.vision && !FLT.cam)
    for (const d of c.dets) {
      if (i >= pool.length || !d.use || objs.indexOf(d.o) < 0) continue;
      const g = pool[i++],
        k = d.k,
        col = c.hz && c.hz.id == d.id ? C.aeb : colorOf(k);
      g.visible = true;
      g.userData.c.color.set(col);
      g.userData.l.color.set(col);
      if (k.sign != null) {
        g.position.set(d.o.px, 26 * U, d.o.pz);
        g.scale.set(2 * U, 10 * U, 10 * U);
      } else {
        g.position.set(d.o.px, k.h / 2 + m / 4 + (d.o.gy || 0), d.o.pz);
        g.scale.set(k.l + m, k.h + m / 2, k.w + m);
      }
      g.rotation.y = -d.o.ph;
    }
  for (; i < pool.length; i++) pool[i].visible = false;
  trail.visible = L.trail;
  if (L.trail) {
    const n = S.trail.length / 2,
      p = new Float32Array(n * 3);
    for (let q = 0; q < n; q++) {
      p[q * 3] = S.trail[q * 2];
      p[q * 3 + 1] = 0.006;
      p[q * 3 + 2] = S.trail[q * 2 + 1];
    }
    trail.geometry.setAttribute('position', new THREE.BufferAttribute(p, 3));
  }
  const o = A.sel;
  ring.visible = !!o && A.tab == 'env';
  if (ring.visible) {
    const k = KIND[o.t],
      D = camera.position.distanceTo(orbit.target),
      q = D * 0.011,
      r = Math.max(k.l, k.w) * 0.62 + q * 1.3;
    ring.position.set(o.px, 0, o.pz);
    ring.userData.r.scale.setScalar(r);
    const s = ring.userData.k;
    s.scale.setScalar(q);
    s.position.set(Math.cos(o.ph) * (r + q * 1.3), q, Math.sin(o.ph) * (r + q * 1.3));
  }
}
/* ---------- luồng frame chạy trên dây ---------- */
const W = Object.fromEntries(wires.map(w => [w.id, w])),
  tr = (a, b) => {
    const p = [];
    for (let i = 0; i <= 8; i++) {
      const x = lerp(a, b, i / 8);
      p.push(V(x, W.trunk.p[0][2] + OFF[2], W.trunk.p[0][3]));
    }
    return p;
  },
  sam = (id, rev) => {
    const p = W[id].curve.getPoints(22);
    return rev ? p.reverse() : p;
  };
const RT_ = {
  0x080: () => [...sam('csi'), ...sam('spi'), ...sam('txV'), ...sam('stV'), ...tr(1.8, -0.5), ...sam('stC', 1), ...sam('fd', 1)],
  0x200: () => [...sam('fd'), ...sam('stC'), ...tr(-0.5, 4.0), ...sam('stB', 1), ...sam('bx', 1)],
  0x280: () => [...sam('bx'), ...sam('stB'), ...tr(4.0, -0.5), ...sam('stC', 1), ...sam('fd', 1)],
  srv: () => sam('srv'),
  pwm: () => [...sam('pwm'), ...sam('mL')],
  pc: () => [...sam('stU'), ...tr(7.4, -0.5), ...sam('stC', 1), ...sam('fd', 1)],
};
RT_[0x100] = RT_[0x180] = RT_[0x080];
const CC = {0x080: C.aeb, 0x100: C.lka, 0x180: C.tsr, 0x200: C.central, 0x280: C.bcm, srv: C.lka, pwm: '#e8ebee', pc: C.can},
  pk = [],
  pkG = grp(wireRoot.parent);
let paths = {},
  pkey = '';
for (let i = 0; i < 36; i++) {
  const m = add(pkG, new THREE.SphereGeometry(0.42, 14, 10), new THREE.MeshBasicMaterial({toneMapped: false, fog: false}), 0, 0, 0, {
    cast: false,
    recv: false,
  });
  m.visible = false;
  pk.push({m, on: false});
}
const lastPk = {};
export function packet(id, wall) {
  if (!pkG.visible || wall - (lastPk[id] || 0) < (id == 'srv' || id == 'pwm' ? 420 : 260)) return;
  lastPk[id] = wall;
  const f = pk.find(p => !p.on);
  if (!f) return;
  const key = OFF[2] + '';
  if (key != pkey) {
    paths = {};
    pkey = key;
  }
  const P = paths[id] || (paths[id] = new THREE.CatmullRomCurve3(RT_[id](), false, 'centripetal'));
  f.on = true;
  f.t = 0;
  f.P = P;
  f.id = id;
  f.dur = id == 'srv' || id == 'pwm' ? 0.6 : 1.25;
  f.m.material.color.set(CC[id]);
}
function packets(dt) {
  for (const p of pk) {
    if (!p.on) {
      p.m.visible = false;
      continue;
    }
    p.t += dt / p.dur;
    if (p.t >= 1) {
      p.on = false;
      p.m.visible = false;
      continue;
    }
    p.m.visible = true;
    p.P.getPoint(p.t, p.m.position);
    p.m.scale.setScalar(p.id == 'srv' || p.id == 'pwm' ? 0.75 : 1.1);
  }
}
/* ---------- góc nhìn ---------- */
let anchor = null,
  tw = null;
/* toạ độ mét theo hệ của xe. Góc theo sau đặt máy quay gần xe, không phóng to xe */
const REL = {
    chase: {o: [-0.92, 0.4, 0.24], t: [0.34, 0.09, 0], f: 44, rot: 1},
    top: {o: [-0.01, 5.6, 0], t: [0.4, 0, 0], f: 36},
    hw: {o: [0.42, 0.34, 0.44], t: [0, 0.062, 0], f: 30, rot: 1},
    can: {o: [0.08, 0.5, 0.42], t: [0, 0.055, 0], f: 32, rot: 1},
    scale: {f: 40, rot: 1},
  },
  rel = v =>
    v == 'scale'
      ? (d => ({o: [4.5, 1.35, d], t: [4.5, 1.35 + d * 0.02, 0], f: 40, rot: 1}))(Math.max(6, 5.35 / ((0.364 * A.W) / A.H)))
      : v == 'top' && E.real
        ? {o: [-0.01, 24, 0], t: [1.6, 0, 0], f: 36}
        : REL[v];
const toW = (p, h, x, z) => V(x + Math.cos(h) * p[0] - Math.sin(h) * p[2], p[1], z + Math.sin(h) * p[0] + Math.cos(h) * p[2]);
const effMode = () => (A.view == 'hw' ? view.pick : 'ext');
export function setView(v, now) {
  A.view = v;
  const m = effMode();
  view.mode = m;
  const e = m == 'exp' ? (view.want ?? 1) : 0;
  if (e != view.ex) explode(e);
  applyView();
  const fix = v == 'cam' || v == 'driver';
  orbit.enabled = !fix;
  orbit.maxPolarAngle = studioView() ? PI * 0.985 : PI * 0.495;
  orbit.minDistance = studioView() ? 0.05 : 0.22;
  orbit.maxDistance = E.real ? 160 : 16;
  if (!fix) {
    const r = rel(v),
      h = r.rot ? S.h : 0,
      k = v == 'scale' ? 1 : clamp(1.25 / (A.W / A.H), 1, 1.9),
      big = v == 'hw' && m == 'exp' ? 1.3 : 1;
    fly(
      toW([r.o[0] * k * big, r.o[1] * k * big + (big > 1 ? view.ex * 0.07 : 0), r.o[2] * k * big], h, S.cx, S.cz),
      toW([r.t[0], r.t[1] + (big > 1 ? view.ex * 0.075 : 0), r.t[2]], h, S.cx, S.cz),
      r.f,
      now,
    );
    if (v == 'top' && A.tab == 'env' && !tw) camera.position.y *= 1.2;
  }
  st.dirty = true;
}
function fly(o, t, f, now) {
  if (f) {
    camera.fov = f;
    camera.updateProjectionMatrix();
  }
  if (calm || now) {
    camera.position.copy(o);
    orbit.target.copy(t);
    tw = null;
  } else tw = {t: 0, p0: camera.position.clone(), q0: orbit.target.clone(), p1: o, q1: t};
  anchor = {x: S.cx, z: S.cz, h: S.h};
}
/* góc nhìn kỹ thuật trong phòng xem phần cứng: hướng nhìn theo hệ của xe */
export const ANG = {
  iso: ['Góc 3/4', [1, 0.75, 1.05]],
  front: ['Trước', [1, 0.16, 0]],
  back: ['Sau', [-1, 0.2, 0]],
  left: ['Trái', [0, 0.16, -1]],
  right: ['Phải', [0, 0.16, 1]],
  top: ['Trên', [-0.002, 1, 0]],
  bottom: ['Dưới', [-0.002, -1, 0]],
};
export function angle(k) {
  const d = ANG[k][1],
    n = Math.hypot(...d),
    y = 0.072 + view.ex * 0.075,
    z = clamp(1.25 / (A.W / A.H), 1, 1.9) * (k == 'front' || k == 'back' ? 0.68 : k == 'iso' ? 0.74 : 0.8) * (1 + view.ex * 0.25);
  fly(toW([(d[0] / n) * z, y + (d[1] / n) * z, (d[2] / n) * z], S.h, S.cx, S.cz), toW([0, y, 0], S.h, S.cx, S.cz), 30);
}
export const camO = new THREE.PerspectiveCamera(40, 16 / 9, 0.02, 900);
function aimO() {
  camO.fov = (2 * Math.atan((Math.tan((PAR.fov * PI) / 360) * 9) / 16) * 180) / PI;
  camO.updateProjectionMatrix();
  const c = camPos(),
    p = (DIM.pitch * PI) / 180 - S.pitch;
  camO.position.set(c.x, c.y, c.z);
  camO.up.set(0, 1, 0);
  camO.lookAt(c.x + Math.cos(S.h) * Math.cos(p) * 100, c.y - Math.sin(p) * 100, c.z + Math.sin(S.h) * Math.cos(p) * 100);
  camO.updateMatrixWorld();
}
const RT = new THREE.WebGLRenderTarget(640, 360, {type: THREE.HalfFloatType, samples: 2}),
  qs = new THREE.Scene(),
  qc = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1),
  qm = new THREE.MeshBasicMaterial({map: RT.texture, depthTest: false, depthWrite: false});
qs.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), qm));
export const Q = {d: 2, n: 0, sum: 0, sh: Math.min(renderer.capabilities.maxTextureSize, innerWidth > 900 ? 4096 : 2048)};
export function adapt(ms) {
  if (ms > 250) return;
  Q.sum += ms;
  if (++Q.n < 70) return;
  const a = Q.sum / Q.n;
  Q.n = Q.sum = 0;
  if (a > 30) {
    if (Q.sh > 2048) {
      Q.sh = 2048;
      st.dirty = true;
    } else if (Q.d > 0.75) {
      Q.d = Math.min(Q.d, devicePixelRatio || 1);
      Q.d = Q.d > 1.5 ? 1.5 : Q.d > 1 ? 1 : 0.75;
      resize();
    }
  }
}
export function resize() {
  const r = $('stage').getBoundingClientRect(),
    d = Math.min(devicePixelRatio || 1, Q.d);
  A.W = Math.max(2, r.width);
  A.H = Math.max(2, r.height);
  renderer.setPixelRatio(d);
  renderer.setSize(A.W, A.H, false);
  camera.aspect = A.W / A.H;
  camera.updateProjectionMatrix();
  const o = $('ov');
  o.width = A.W * d;
  o.height = A.H * d;
  A.d = d;
  const p = $('pip').getBoundingClientRect(),
    s = $('stage').getBoundingClientRect();
  A.pip = $('pip').offsetParent ? {x: p.left - s.left, y: p.top - s.top, w: p.width, h: p.height} : null;
  st.dirty = true;
}
export const camRect = () => {
  const a = 16 / 9,
    w = Math.min(A.W, A.H * a),
    h = w / a;
  return {x: (A.W - w) / 2, y: (A.H - h) / 2, w, h};
};
const worldOn = on => {
  town.visible = pickRoot.visible = on;
  studio.visible = !on;
};
function onboard() {
  const k = [lay.visible, car.visible, studio.visible];
  worldOn(true);
  mood(false);
  lay.visible = car.visible = false;
  renderer.render(scene, camO);
  [lay.visible, car.visible, studio.visible] = k;
}
let pipT = 0;
export function render(dt, wall) {
  const v = A.view,
    stu = studioView();
  if (v == 'scale');
  else if (anchor && A.hold) anchor = {x: S.cx, z: S.cz, h: S.h};
  else if (anchor && !tw) {
    const r = REL[v];
    if (r) {
      const dx = S.cx - anchor.x,
        dz = S.cz - anchor.z,
        jump = Math.hypot(dx, dz) > 1.2;
      let dh = 0;
      if (r.rot) {
        dh = stu || jump ? wrap(S.h - anchor.h) : wrap(S.h - anchor.h) * Math.min(1, dt * 3.2);
      }
      const T0 = orbit.target,
        o = camera.position.clone().sub(T0),
        q = T0.clone().sub(V(anchor.x, 0, anchor.z)),
        c = Math.cos(dh),
        s = Math.sin(dh),
        R = p => V(p.x * c - p.z * s, p.y, p.x * s + p.z * c);
      T0.copy(R(q)).add(V(S.cx, 0, S.cz));
      camera.position.copy(R(o)).add(T0);
      anchor = {x: S.cx, z: S.cz, h: wrap(anchor.h + dh)};
    }
  }
  if (tw) {
    tw.t = Math.min(1, tw.t + dt / 0.55);
    const k = tw.t * tw.t * (3 - 2 * tw.t);
    camera.position.lerpVectors(tw.p0, tw.p1, k);
    orbit.target.lerpVectors(tw.q0, tw.q1, k);
    if (tw.t >= 1) tw = null;
  }
  if (v == 'driver') {
    camera.fov = clamp((58 / (A.W / A.H)) * 1.25, 40, 74);
    camera.updateProjectionMatrix();
    camera.up.set(0, 1, 0);
    camera.position.copy(toW([-0.3, 0.265, 0], S.h, S.cx, S.cz));
    camera.lookAt(toW([0.6, E.real ? 0.1 : 0.05, 0], S.h, S.cx, S.cz));
  } else if (v != 'cam') orbit.update(dt);
  studio.position.set(S.cx, 0, S.cz);
  pkG.visible = stu && view.mode != 'chas' && view.wires;
  packets(dt);
  layers();
  aimO();
  /* vùng bóng: trong phòng phần cứng chỉ quanh xe; ngoài đường trải về phía trước xe */
  const D = camera.position.distanceTo(orbit.target),
    real = E.real,
    half = stu
      ? 0.34 + view.ex * 0.2
      : v == 'scale'
        ? 8
        : v == 'cam' || v == 'driver'
          ? real
            ? 14
            : 2.6
          : v == 'top'
            ? clamp(D * 0.62, real ? 6 : 1.2, real ? 70 : 9)
            : clamp(D * (real ? 7 : 2.4), real ? 6 : 1.6, real ? 70 : 9),
    ah = stu || v == 'top' ? 0 : v == 'scale' ? 4 : half * 0.72,
    cx = v == 'top' || v == 'chase' ? orbit.target.x : S.cx,
    cz = v == 'top' || v == 'chase' ? orbit.target.z : S.cz,
    sx = cx + Math.cos(S.h) * ah,
    sz = cz + Math.sin(S.h) * ah;
  camera.near = stu ? 0.02 : clamp(D * 0.03, 0.03, 0.6);
  camera.far = real ? 900 : 60;
  camera.updateProjectionMatrix();
  const pip = A.pip && v != 'cam';
  if (pip && (wall - pipT > 48 || !A.run)) {
    pipT = wall;
    renderer.setRenderTarget(RT);
    renderer.setViewport(0, 0, 640, 360);
    renderer.setScissorTest(false);
    renderer.shadowMap.needsUpdate = false;
    mood(false);
    renderer.clear();
    onboard();
    renderer.setRenderTarget(null);
  }
  renderer.setScissorTest(false);
  renderer.setViewport(0, 0, A.W, A.H);
  shadowSize(half > 3 ? Q.sh : 2048);
  shadowAt(sx, sz, +half.toPrecision(1), stu ? 3 : real ? 110 : 14);
  renderer.shadowMap.needsUpdate = true;
  if (v == 'cam') {
    renderer.setClearColor(0x14171a);
    renderer.clear();
    const r = camRect();
    renderer.setViewport(r.x, A.H - r.y - r.h, r.w, r.h);
    renderer.setScissor(r.x, A.H - r.y - r.h, r.w, r.h);
    renderer.setScissorTest(true);
    onboard();
    renderer.setScissorTest(false);
  } else {
    worldOn(!stu);
    mood(stu);
    renderer.clear();
    renderer.render(scene, camera);
    if (pip) {
      const p = A.pip,
        y = A.H - p.y - p.h;
      renderer.setViewport(p.x, y, p.w, p.h);
      renderer.setScissor(p.x, y, p.w, p.h);
      renderer.setScissorTest(true);
      renderer.clearDepth();
      renderer.render(qs, qc);
      renderer.setScissorTest(false);
    }
  }
  drawOv(v == 'cam' ? camRect() : pip ? A.pip : null, v == 'cam');
  if (v == 'scale') drawScale();
  else if (v == 'top') drawHere();
}
/* ---------- lớp nhận dạng 2D trên ảnh camera ---------- */
const nf = (v, d = 1) => (Math.abs(v) < 0.5 * 10 ** -d ? 0 : v).toFixed(d).replace('.', ',');
function drawOv(r, full) {
  const x = $('ov').getContext('2d');
  x.setTransform(A.d, 0, 0, A.d, 0, 0);
  x.clearRect(0, 0, A.W, A.H);
  if (!r) return;
  x.save();
  x.translate(r.x, r.y);
  x.beginPath();
  x.rect(0, 0, r.w, r.h);
  x.clip();
  const F = full ? 15 : 12,
    font = (w, s = F) => (x.font = `${w} ${s}px Barlow,Arial`),
    lab = (t, X, Y, bg, fg = '#fff') => {
      font(700);
      const w = x.measureText(t).width + 10;
      X = clamp(X, 2, r.w - w - 2);
      Y = clamp(Y, F + 6, r.h - 4);
      x.fillStyle = bg;
      x.fillRect(X, Y - F - 4, w, F + 7);
      x.fillStyle = fg;
      x.fillText(t, X + 5, Y - 2);
    };
  if (FLT.cam || FLT.vision) {
    x.fillStyle = '#0b0d0f';
    x.fillRect(0, 0, r.w, r.h);
    x.fillStyle = '#fff';
    x.textAlign = 'center';
    font(700, full ? 26 : 14);
    x.fillText(FLT.cam ? 'Camera bị che' : 'Vision ECU mất nguồn', r.w / 2, r.h / 2);
    x.restore();
    return;
  }
  const c = V_.cur,
    P = (X, Y, Z) => {
      const q = V(X, Y, Z).applyMatrix4(camO.matrixWorldInverse);
      if (q.z > -0.03) return null;
      q.applyMatrix4(camO.projectionMatrix);
      return [((q.x + 1) / 2) * r.w, ((1 - q.y) / 2) * r.h];
    };
  if (c) {
    if (c.lane.ok && V_.okL && A.lay.lane) {
      x.lineWidth = full ? 5 : 3;
      x.lineJoin = 'round';
      for (const e of [-1, 1]) {
        x.strokeStyle = PAR.lka ? C.lka : '#c3cbd1';
        x.setLineDash(c.lane.cross ? [8, 7] : []);
        x.beginPath();
        let m = 0;
        const far = SEE() * 1.3;
        for (let d = NF + BLIND(); d < far; d += far / 38) {
          const s = S.s + d,
            q = at(s, refLat(s) + e * (LW / 2)),
            p = P(q.x, 0.002, q.z);
          if (p) m++ ? x.lineTo(...p) : x.moveTo(...p);
        }
        x.stroke();
      }
      x.setLineDash([]);
    }
    if (A.lay.box)
      for (const d of c.dets) {
        if (objs.indexOf(d.o) < 0) continue;
        const k = d.k,
          o = d.o,
          b = obb(o),
          q = [],
          y0 = k.sign != null ? 21.2 * U : o.gy || 0,
          y1 = k.sign != null ? 30.8 * U : k.h + (o.gy || 0),
          a = k.sign != null ? 0.5 * U : b.a,
          w = k.sign != null ? 4.8 * U : b.b;
        for (const i of [-1, 1])
          for (const j of [-1, 1])
            for (const y of [y0, y1]) {
              const p = P(
                o.px + Math.cos(o.ph) * a * i - Math.sin(o.ph) * w * j,
                y,
                o.pz + Math.sin(o.ph) * a * i + Math.cos(o.ph) * w * j,
              );
              if (p) q.push(p);
            }
        if (q.length < 4) continue;
        const X = q.map(p => p[0]),
          Y = q.map(p => p[1]),
          l = Math.max(1, Math.min(...X)),
          R = Math.min(r.w - 1, Math.max(...X)),
          t = Math.max(1, Math.min(...Y)),
          B = Math.min(r.h - 1, Math.max(...Y));
        if (R <= l || B <= t) continue;
        const hz = c.hz && c.hz.id == d.id,
          col = !d.use ? '#c3cbd1' : hz ? C.aeb : colorOf(k);
        x.strokeStyle = col;
        x.lineWidth = hz ? 4 : 2.4;
        x.setLineDash(d.use ? [] : [5, 4]);
        x.strokeRect(l, t, R - l, B - t);
        x.setLineDash([]);
        if (full || d.use)
          lab(
            `${k.cls} ${Math.round(d.conf * 100)} %${full ? ` · ${nf(d.dist, 2)} m` : ''}`,
            l,
            t - 2,
            col,
            k.sign != null || !d.use || (k.sign == null && k.grp == 'vật') ? '#15181b' : '#fff',
          );
      }
    if (full) {
      const L = c.lane,
        rows = [
          ['Lane offset', V_.okL ? `${L.off > 0 ? '+' : ''}${nf(L.off / 10)} cm` : 'không hợp lệ'],
          ['Heading error', V_.okL ? `${L.psi > 0 ? '+' : ''}${nf(L.psi)}°` : 'không hợp lệ'],
          ['Tin cậy làn', Math.round(L.conf * 100) + ' %'],
          ['Tuổi mẫu', Math.round(V_.age) + ' ms'],
        ],
        Y = r.h - rows.length * 22 - 16;
      x.fillStyle = '#14171ad9';
      x.fillRect(12, Y - 8, 226, rows.length * 22 + 14);
      rows.forEach(([a, b], i) => {
        font(500);
        x.fillStyle = '#c3cbd1';
        x.fillText(a, 22, Y + 13 + i * 22);
        font(700);
        x.fillStyle = '#fff';
        x.textAlign = 'right';
        x.fillText(b, 228, Y + 13 + i * 22);
        x.textAlign = 'left';
      });
    }
  }
  if (full) {
    font(500, 14);
    const t = 'Kết quả tính từ cảnh 3D cộng nhiễu, không chạy mô hình AI',
      w = x.measureText(t).width;
    x.fillStyle = '#14171ad9';
    x.fillRect(r.w - w - 26, 10, w + 18, 24);
    x.fillStyle = '#fff';
    x.fillText(t, r.w - w - 17, 27);
  }
  x.restore();
}
/* ---------- cảnh so sánh tỷ lệ: đo bounding box thật của mesh ---------- */
const pr = (X, Y, Z) => {
  const q = V(X, Y, Z).project(camera);
  return q.z > 1 ? null : [((q.x + 1) / 2) * A.W, ((1 - q.y) / 2) * A.H];
};
export function bbox(root, yaw = 0, skip = null) {
  root.updateWorldMatrix(true, true);
  const q = new THREE.Matrix4().makeRotationY(yaw),
    m = new THREE.Matrix4(),
    v = V(),
    lo = V(1e9, 1e9, 1e9),
    hi = V(-1e9, -1e9, -1e9);
  root.traverse(o => {
    if (!o.isMesh || (skip && skip(o))) return;
    for (let p = o; p; p = p.parent) if (!p.visible) return;
    const P = o.geometry.attributes.position;
    if (!P) return;
    const n = o.isInstancedMesh ? o.count : 1,
      I = new THREE.Matrix4();
    for (let j = 0; j < n; j++) {
      m.multiplyMatrices(q, o.matrixWorld);
      if (o.isInstancedMesh) {
        o.getMatrixAt(j, I);
        m.multiply(I);
      }
      for (let i = 0; i < P.count; i++) {
        v.fromBufferAttribute(P, i).applyMatrix4(m);
        lo.min(v);
        hi.max(v);
      }
    }
  });
  return {lo, hi, l: hi.x - lo.x, h: hi.y - lo.y, w: hi.z - lo.z};
}
export const robotBox = () => bbox(car, S.h, o => o == fov || o.parent == pkG);
let sc = null;
export const scaleReset = () => {
  sc = null;
};
export function scaleData() {
  if (sc) return sc;
  const it = [{n: 'Robot', b: robotBox(), x: S.cx, z: S.cz, h: S.h, c: '#f5b800'}];
  for (const o of objs)
    it.push({
      n: {person: 'Người trưởng thành', moto: 'Xe máy, người lái', car: 'Ô tô'}[o.t] || KIND[o.t].n,
      b: bbox(o.g || o.b, o.ph),
      x: o.px,
      z: o.pz,
      h: o.ph,
      c: '#fff',
      o,
    });
  return (sc = it);
}
function drawScale() {
  const x = $('ov').getContext('2d'),
    I = scaleData(),
    F = clamp(A.W / 90, 12, 16);
  x.save();
  x.setTransform(A.d, 0, 0, A.d, 0, 0);
  x.lineWidth = 2;
  const tag = (t, X, Y, c, al = 'center', w = 700) => {
    x.font = `${w} ${F}px Barlow,Arial`;
    const W = x.measureText(t).width + 12,
      L = al == 'center' ? X - W / 2 : al == 'right' ? X - W : X;
    x.fillStyle = '#14171ae6';
    x.fillRect(L, Y - F - 3, W, F + 9);
    x.fillStyle = c;
    x.textAlign = 'left';
    x.fillText(t, L + 6, Y + 1);
  };
  const seg = (a, b, c) => {
    if (!a || !b) return;
    x.strokeStyle = c;
    x.beginPath();
    x.moveTo(...a);
    x.lineTo(...b);
    x.stroke();
    for (const p of [a, b]) {
      x.beginPath();
      const dx = b[0] - a[0],
        dy = b[1] - a[1],
        l = Math.hypot(dx, dy) || 1;
      x.moveTo(p[0] - (dy / l) * 6, p[1] + (dx / l) * 6);
      x.lineTo(p[0] + (dy / l) * 6, p[1] - (dx / l) * 6);
      x.stroke();
    }
  };
  const ax = [Math.cos(S.h), Math.sin(S.h)],
    W = (u, y, q) => pr(S.cx + ax[0] * u - ax[1] * q, y, S.cz + ax[1] * u + ax[0] * q);
  for (const k of I) {
    const u = (k.x - S.cx) * ax[0] + (k.z - S.cz) * ax[1],
      side = Math.abs(Math.sin(k.h - S.h)) > 0.7,
      L = side ? k.b.w : k.b.l,
      D = (side ? k.b.l : k.b.w) / 2,
      u0 = u - L / 2,
      u1 = u + L / 2,
      g = 0.14;
    const a = W(u0, 0.0, D + g),
      b = W(u1, 0.0, D + g);
    seg(a, b, k.c);
    if (a && b) tag(`${side ? 'rộng' : 'dài'} ${nf(L, 2)} m`, (a[0] + b[0]) / 2, a[1] + F + 12, k.c, 'center', 600);
    const c = W(u0 - 0.1, 0, 0),
      d = W(u0 - 0.1, k.b.h, 0);
    seg(c, d, k.c);
    if (c && d) {
      tag(
        `cao ${nf(k.b.h, 2)} m`,
        k.n == 'Robot' ? (a[0] + b[0]) / 2 : c[0] - 6,
        k.n == 'Robot' ? d[1] - 10 : (c[1] + d[1]) / 2,
        k.c,
        k.n == 'Robot' ? 'center' : 'right',
        600,
      );
    }
    const t = W(u, k.b.h, 0);
    if (t) tag(k.n, t[0], t[1] - (k.n == 'Robot' ? F + 22 : 12), k.c);
  }
  const p = W(4.32, 0, -S.o),
    q = W(4.32, 0, LW - S.o);
  seg(p, q, '#35cfe3');
  if (p && q) tag(`làn ${nf(LW, 1)} m`, q[0], q[1] + F + 34, '#35cfe3');
  x.restore();
}
/* robot rất nhỏ khi nhìn từ trên xuống phố thật: khoanh vị trí bằng vòng tròn cỡ điểm ảnh cố định */
function drawHere() {
  const a = pr(S.cx, 0.05, S.cz),
    b = pr(S.cx + Math.cos(S.h) * DIM.nose, 0.05, S.cz + Math.sin(S.h) * DIM.nose);
  if (!a || !b) return;
  const r = Math.hypot(a[0] - b[0], a[1] - b[1]);
  if (r > 26) return;
  const x = $('ov').getContext('2d');
  x.save();
  x.setTransform(A.d, 0, 0, A.d, 0, 0);
  x.strokeStyle = '#f5b800';
  x.lineWidth = 2.5;
  x.beginPath();
  x.arc(a[0], a[1], 26, 0, 7);
  x.stroke();
  const h = Math.atan2(b[1] - a[1], b[0] - a[0]);
  x.fillStyle = '#f5b800';
  x.beginPath();
  x.moveTo(a[0] + Math.cos(h) * 37, a[1] + Math.sin(h) * 37);
  for (const s of [2.6, -2.6]) x.lineTo(a[0] + Math.cos(h) * 29 + Math.cos(h + s) * 8, a[1] + Math.sin(h) * 29 + Math.sin(h + s) * 8);
  x.fill();
  x.font = '700 14px Barlow,Arial';
  const w = x.measureText('Robot 34 cm').width + 12;
  x.fillStyle = '#14171ae6';
  x.fillRect(a[0] - w / 2, a[1] + 32, w, 22);
  x.fillStyle = '#f5b800';
  x.fillText('Robot 34 cm', a[0] - w / 2 + 6, a[1] + 48);
  x.restore();
}
/* ---------- nhãn linh kiện ---------- */
const LB = {},
  SHORT = {
    pi: 'Raspberry Pi 5',
    cam: 'Camera Module 3',
    mcp: 'MCP2515',
    snV: 'SN65HVD230 Vision',
    snC: 'SN65HVD230 Central',
    snB: 'SN65HVD230 BCM',
    h7: 'STM32H743ZI',
    f1: 'STM32F103',
    hmi: 'Nút, hiển thị',
    usb: 'USB-CAN-FD',
    rA: '120 Ω',
    rB: '120 Ω',
    motL: 'Motor trái',
    motR: 'Motor phải',
    servo: 'Servo lái',
    bat: 'Pin',
    pdb: 'Phân phối nguồn',
    bms: 'BMS',
    fuse: 'Cầu chì',
    msw: 'Công tắc chính',
    drv: 'Driver motor',
    buck: 'DC-DC Pi 5',
    bk2: 'DC-DC MCU, CAN',
    bec: 'Nguồn servo',
    stop: 'Nút ngắt',
    imu: 'IMU',
    enc: 'Encoder',
  };
export function labels() {
  const show = studioView() && A.lay.lab,
    box = $('labels');
  const L = [];
  for (const id in SHORT) {
    let e = LB[id];
    const p = parts[id],
      vis =
        show &&
        p.g.visible &&
        (A.hot ? A.hot.has(id) : view.mode == 'exp' || !/^(sn|r[AB]|buck|bk2|bec|pdb|motL|fuse|bms|imu|enc|mcp)/.test(id));
    if (!vis) {
      if (e) e.hidden = true;
      continue;
    }
    if (!e) {
      e = LB[id] = document.createElement('div');
      e.className = 'lb';
      e.style.setProperty('--c', p.c);
      e.textContent = SHORT[id];
      box.append(e);
    }
    const q = new THREE.Box3().setFromObject(p.g),
      v = V((q.min.x + q.max.x) / 2, q.max.y + 0.003, (q.min.z + q.max.z) / 2).project(camera);
    if (v.z > 1) {
      e.hidden = true;
      continue;
    }
    L.push({e, x: ((v.x + 1) / 2) * A.W, y: ((1 - v.y) / 2) * A.H - 4, w: SHORT[id].length * 7.4 + 18});
  }
  L.sort((a, b) => b.y - a.y);
  const P = [];
  for (const l of L) {
    for (let n = 0; n < 12; n++) {
      const h = P.find(p => Math.abs(p.x - l.x) < (p.w + l.w) / 2 && Math.abs(p.y - l.y) < 25);
      if (!h) break;
      l.y = h.y - 26;
    }
    P.push(l);
    l.e.hidden = l.x < 20 || l.x > A.W - 20 || l.y < 30 || l.y > A.H;
    l.e.style.transform = `translate(${l.x.toFixed(1)}px,${l.y.toFixed(1)}px) translate(-50%,-100%)`;
  }
}
