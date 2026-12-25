// Vật thể giao thông: dựng hình, hành vi, thêm, xoá, kéo thả.
import {THREE, scene, M, PI, V, std, texCanvas, add, box, cyl, grp, clamp, lerp, wrap, gauss} from './core.js';
import {trafficCar} from './body.js';
import {at, near, ds, LEN, LW, CROSS, crossDist, HALF, WALK, U, E} from './road.js';
/* kích thước gốc theo đơn vị bản vẽ u; nhân U của môi trường ra mét. Thế giới thực: ô tô 4,5 m, xe máy 1,9 m, người 1,7 m */
export const KIND = {
  car: {n: 'Ô tô', cls: 'ô tô', u: [45, 17.6, 15], v: [5, 0.95], grp: 'xe'},
  van: {n: 'Xe tải nhỏ', cls: 'xe tải', u: [54, 19, 26], v: [4.5, 0.8], grp: 'xe'},
  moto: {n: 'Xe máy', cls: 'xe máy', u: [19, 7, 17], v: [5.5, 1], grp: 'xe'},
  person: {n: 'Người đi bộ', cls: 'người đi bộ', u: [4.4, 4.4, 17], v: [1.3, 0.3], round: 1, grp: 'người'},
  cart: {n: 'Xe đẩy hàng', cls: 'xe đẩy', u: [15, 10, 14], v: [0.9, 0.2], grp: 'vật'},
  cone: {n: 'Cọc tiêu', cls: 'cọc tiêu', u: [5, 5, 9], v: [0, 0], round: 1, grp: 'vật'},
  block: {n: 'Rào chắn', cls: 'rào chắn', u: [4, 28, 11], v: [0, 0], grp: 'vật'},
  crate: {n: 'Thùng hàng rơi', cls: 'thùng hàng', u: [12, 12, 10], ur: [5, 5, 4.5], v: [0, 0], grp: 'vật'},
  low: {n: 'Vật thấp sát đất', cls: 'vật thấp', u: [2.4, 16, 2.2], ur: [1, 9, 0.4], v: [0, 0], grp: 'vật'},
};
const SG = [
  [2, 0, 1],
  [3, 0, 1],
  [4, 0, 1],
  [5, 1, 1],
  [10, 1, 0],
  [20, 1, 0],
  [30, 1, 0],
  [50, 1, 0],
  [0, 1, 1],
];
for (const [n, r, m] of SG)
  KIND['s' + n] = {
    n: n ? 'Biển ' + n : 'Hết giới hạn',
    sign: n,
    cls: n ? 'giới hạn ' + n : 'hết giới hạn',
    u: [3, 9, 30],
    v: [0, 0],
    grp: 'biển',
    env: [r, m],
  };
KIND.solid = {n: 'Vật cố định', cls: 'vật cố định', u: [1, 1, 1], v: [0, 0], grp: '', env: [0, 0]};
/* đổi kích thước mọi loại vật theo môi trường */
export function setKind() {
  const i = E.real ? 0 : 1;
  for (const k in KIND) {
    const o = KIND[k],
      d = (E.real && o.ur) || o.u;
    o.l = d[0] * U;
    o.w = d[1] * U;
    o.h = d[2] * U;
    o.sp = o.v[i];
    o.d = d;
    o.off = !!(o.env && !o.env[i]);
  }
}
export const MOVES = {stay: 'Đứng yên', lane: 'Chạy theo làn', cross: 'Đi ngang qua lại', dart: 'Băng qua khi xe tới gần'};
export const objs = [];
let uid = 1;
const root = grp(scene); // toạ độ mét; hình bên trong mỗi vật dùng u nên scale theo U
const skin = std(0xd9a27a, 0.8),
  hair = std(0x23201d, 0.9),
  PCOL = [0x1f77d0, 0xc23a2b, 0xf0f0ea, 0x3c7d5a, 0xe0a526, 0x6a4c93],
  CCOL = [0xb8322a, 0xe9e9e4, 0x2f3338, 0x2f6f7e, 0xc9b58a, 0x7d8790];
const signTex = n =>
  texCanvas(256, 256, (c, w) => {
    c.clearRect(0, 0, w, w);
    const r = w / 2;
    c.fillStyle = '#fbfbf8';
    c.beginPath();
    c.arc(r, r, r - 3, 0, 7);
    c.fill();
    if (n) {
      c.strokeStyle = '#d3201c';
      c.lineWidth = 31;
      c.beginPath();
      c.arc(r, r, r - 20, 0, 7);
      c.stroke();
      c.fillStyle = '#121416';
      c.font = `800 ${n > 9 ? 124 : 150}px Barlow,Arial`;
      c.textAlign = 'center';
      c.fillText(n, r, r + (n > 9 ? 44 : 53));
    } else {
      c.strokeStyle = '#15181b';
      c.lineWidth = 9;
      c.beginPath();
      c.arc(r, r, r - 9, 0, 7);
      c.stroke();
      c.lineWidth = 11;
      for (let i = -2; i <= 2; i++) {
        c.beginPath();
        c.moveTo(r - 66 + i * 15, r + 72 + i * 9);
        c.lineTo(r + 66 + i * 15, r - 72 + i * 9);
        c.stroke();
      }
    }
  });
const ST = {};
function person(col) {
  const g = new THREE.Group(),
    sh = std(col, 0.85),
    pt = std(0x2d3847, 0.9),
    L = [];
  for (const s of [-1, 1]) {
    const l = grp(g, 0, 8.2, s * 0.95);
    add(l, new THREE.CapsuleGeometry(0.82, 5.8, 4, 10), pt, 0, -3.7, 0);
    add(l, box(2.4, 0.9, 1.3, 0.3), M.blackR, 0.45, -7.6, 0);
    L.push(l);
  }
  add(g, new THREE.CapsuleGeometry(1.75, 4.0, 6, 16), sh, 0, 11.0, 0).scale.set(0.8, 1, 1.12);
  for (const s of [-1, 1]) {
    const a = grp(g, 0, 13.2, s * 2.25);
    add(a, new THREE.CapsuleGeometry(0.55, 4.2, 4, 8), sh, 0, -2.1, 0);
    add(a, new THREE.SphereGeometry(0.62, 10, 8), skin, 0, -4.9, 0);
    L.push(a);
  }
  add(g, cyl(0.6, 1, 10), skin, 0, 14.6, 0);
  add(g, new THREE.SphereGeometry(1.45, 18, 14), skin, 0, 15.9, 0);
  const h = add(g, new THREE.SphereGeometry(1.55, 18, 14, 0, PI * 2, 0, PI * 0.55), hair, -0.12, 16.05, 0);
  h.rotation.z = 0.25;
  g.userData.legs = L;
  return g;
}
function moto(col) {
  const g = new THREE.Group(),
    P = std(col, 0.35, 0.3),
    W = [];
  for (const x of [-6.4, 6.4]) {
    const w = grp(g, x, 2.9, 0);
    add(w, new THREE.TorusGeometry(2.35, 0.5, 10, 30), M.rubber);
    add(w, cyl(0.5, 1, 14), M.alu, 0, 0, 0, {rx: PI / 2});
    for (let i = 0; i < 5; i++) add(w, box(4, 0.22, 0.22), M.alu, 0, 0, 0, {rz: (i * PI) / 5});
    W.push(w);
  }
  add(g, box(7.5, 2.2, 2.2, 0.7), P, -3.2, 6.2, 0, {rz: 0.08});
  add(g, box(5.6, 0.9, 2.3, 0.4), M.blackR, -3.4, 7.9, 0);
  add(g, box(3.6, 2.4, 1.9, 0.6), M.dark, 0.1, 3.9, 0);
  add(g, box(1.2, 5.6, 2.6, 0.5), P, 4.3, 6.4, 0, {rz: 0.35});
  add(g, cyl(0.26, 6.8, 8), M.steel, 5.4, 5.7, 0, {rz: 0.42});
  add(g, cyl(0.24, 6, 8), M.black, 3.6, 9.6, 0, {rx: PI / 2});
  add(g, new THREE.SphereGeometry(0.85, 14, 10), std(0xfff6de, 0.2, 0, {emissive: 0xfff0c8, emissiveIntensity: 0.8}), 5.2, 8.2, 0);
  add(g, box(0.5, 0.7, 1.4, 0.1), std(0xb3120c, 0.3, 0, {emissive: 0xff2a12, emissiveIntensity: 0.6}), -7.1, 7, 0);
  const r = person(PCOL[(col * 7) % 6]);
  r.position.set(-2.4, -0.3, 0);
  r.scale.setScalar(0.92);
  r.userData.legs.forEach((l, i) => {
    l.rotation.z = i < 2 ? 1.15 : 0.95;
  });
  g.add(r);
  add(r, new THREE.SphereGeometry(1.95, 18, 14, 0, PI * 2, 0, PI * 0.62), P, 0, 16.2, 0);
  g.userData = {wheels: W};
  return g;
}
function mesh(o) {
  const k = KIND[o.t],
    g = grp(root),
    c = (o.col ??= (o.id * 5) % 6);
  let b;
  if (o.t == 'car' || o.t == 'van') b = trafficCar(o.t, o.t == 'van' ? [0x3d7a53, 0xa8432f, 0x8a8f94][c % 3] : CCOL[c]);
  else if (o.t == 'moto') b = moto(CCOL[c]);
  else if (o.t == 'person') b = person(PCOL[c]);
  else if (o.t == 'cart') {
    b = new THREE.Group();
    const m = std(0xd98b2b, 0.6);
    add(b, box(14, 1, 9, 0.3), M.dark, 0, 3.2, 0);
    add(b, box(6.5, 6, 7.6, 0.2), std(0xc59a62, 0.9), 2.6, 6.7, 0);
    add(b, box(5.4, 4, 7.2, 0.2), std(0xa87c47, 0.9), -3.6, 5.7, 0);
    for (const s of [-1, 1]) {
      add(b, cyl(0.3, 10, 8), m, -6.6, 8.4, s * 4);
      for (const x of [-5, 5]) add(b, cyl(1.4, 0.8, 16), M.rubber, x, 1.4, s * 3.6, {rx: PI / 2});
    }
    add(b, cyl(0.35, 8.6, 8), m, -6.6, 13.4, 0, {rx: PI / 2});
  } else if (o.t == 'cone') {
    b = new THREE.Group();
    const m = std(0xf0531c, 0.6);
    add(b, box(5.2, 0.5, 5.2, 0.2), M.blackR, 0, 0.25, 0);
    add(b, cyl(1.9, 8, 24, 0.45), m, 0, 4.4, 0);
    add(b, cyl(1.32, 1.3, 24, 1.08), M.white, 0, 5.2, 0, {cast: false}).scale.set(1.03, 1, 1.03);
    add(b, cyl(0.92, 0.8, 24, 0.76), M.white, 0, 6.9, 0, {cast: false}).scale.set(1.04, 1, 1.04);
  } else if (o.t == 'block') {
    b = new THREE.Group();
    const m = std(0xffffff, 0.6, 0, {
        map: texCanvas(512, 64, (c, w, h) => {
          c.fillStyle = '#f6f5ef';
          c.fillRect(0, 0, w, h);
          c.fillStyle = '#d3301f';
          for (let i = -1; i < 10; i++) {
            c.beginPath();
            c.moveTo(i * 64, h);
            c.lineTo(i * 64 + 32, h);
            c.lineTo(i * 64 + 64, 0);
            c.lineTo(i * 64 + 32, 0);
            c.fill();
          }
        }),
      }),
      s = [m, m, M.white, M.white, m, m];
    for (const y of [4.2, 8.6]) {
      const q = add(b, box(28, 3, 0.8), [M.white, M.white, M.white, M.white, m, m], 0, y, 0);
      q.rotation.y = PI / 2;
    }
    for (const z of [-11, 11]) {
      add(b, box(0.8, 11, 0.8), M.dark, 0, 5.5, z);
      add(b, box(7, 0.8, 1.6, 0.2), M.dark, 0, 0.4, z);
    }
    for (const z of [-11, 11])
      add(b, new THREE.SphereGeometry(0.9, 14, 10), std(0xffa51f, 0.3, 0, {emissive: 0xff8a00, emissiveIntensity: 0.9}), 0, 11.6, z);
  } else if (o.t == 'crate') {
    b = new THREE.Group();
    const m = std(0xb98a52, 0.9),
      e = std(0x8f6636, 0.9);
    b.scale.setScalar(k.d[0] / 12);
    add(b, box(11.4, 9.4, 11.4), m, 0, 4.8, 0);
    for (const s of [-1, 1])
      for (const y of [0.8, 8.8])
        for (const q of [0, 1]) add(b, box(q ? 0.9 : 12.2, 1.4, q ? 12.2 : 0.9), e, q ? s * 5.7 : 0, y, q ? 0 : s * 5.7);
  } else if (o.t == 'low') {
    b = new THREE.Group();
    const [l, w, h] = k.d;
    add(b, box(l, h, w, Math.min(l, h) * 0.12), std(0x9b7a55, 0.9), 0, h / 2, 0);
    for (const q of [-0.36, -0.12, 0.12, 0.36])
      add(b, box(l * 1.01, h * 1.01, w * 0.06), std(0xe8c52a, 0.7), 0, h / 2, w * q, {cast: false});
  } else {
    b = new THREE.Group();
    const n = k.sign;
    add(b, cyl(0.55, 30, 14), M.alu, 0, 15, 0);
    const t = (ST[n] ||= std(0xffffff, 0.45, 0, {map: signTex(n), transparent: true})),
      d = add(b, new THREE.CircleGeometry(4.6, 40), t, -0.75, 26, 0, {cast: false});
    d.rotation.y = -PI / 2;
    add(b, cyl(4.6, 0.3, 40), M.gray, -0.52, 26, 0, {rz: PI / 2});
  }
  g.scale.setScalar(U);
  g.add(b);
  b.traverse(m => {
    if (m.isMesh) m.userData.obj = o.id;
  });
  o.g = g;
  o.b = b;
  return g;
}
const ground = o => {
  const n = near(o.px, o.pz);
  return E.real && n && Math.abs(n.q) > HALF + 0.5 * U && n.q < WALK ? 1.1 * U : 0;
};
export function put(o) {
  o.g.position.set(o.px, o.y || 0, o.pz);
  o.g.rotation.y = -o.ph;
}
/* o: {t,x,z,r,mv,v,a,lane} — px,pz,ph là vị trí tức thời */
export function make(o) {
  o = {mv: 'stay', a: 7 * (E.real ? 1 : 0.1), ...o};
  const k = KIND[o.t];
  o.id = uid++;
  o.v ??= k.sp;
  o.r ??= 0;
  o.vx = o.vz = 0;
  mesh(o);
  home(o);
  objs.push(o);
  return o;
}
export function home(o) {
  o.px = o.x;
  o.pz = o.z;
  o.ph = o.r;
  o.q = 0;
  o.dir = 1;
  o.go = false;
  o.cur = 0;
  o.vx = o.vz = 0;
  o.et = 0;
  o.vset = null;
  if (o.mv == 'lane') {
    const n = near(o.x, o.z, null, 9, o.r);
    o.lane = o.lane || (n.o >= 0 ? 1 : -1);
    o.s = n.s;
    lanePos(o);
  } else {
    o.lane = 0;
    o.gy = o.y = ground(o);
  }
  put(o);
}
const lanePos = o => {
  const p = at(o.s, (o.lane * LW) / 2);
  o.px = p.x;
  o.pz = p.z;
  o.ph = o.lane > 0 ? p.h : wrap(p.h + PI);
};
export function drop(o) {
  const i = objs.indexOf(o);
  if (i < 0) return;
  objs.splice(i, 1);
  root.remove(o.g);
}
export const clearAll = () => {
  for (const o of [...objs]) drop(o);
};
export const obb = o => {
  const k = KIND[o.t];
  return {x: o.px, z: o.pz, h: o.ph, a: k.sign != null ? 0.6 * U : k.l / 2, b: k.sign != null ? 0.6 * U : k.w / 2, round: k.round};
};
/* giao nhau giữa hai hình chữ nhật xoay (SAT) */
export function hit(A, B, m = 0) {
  const ax = [
      [Math.cos(A.h), Math.sin(A.h)],
      [-Math.sin(A.h), Math.cos(A.h)],
      [Math.cos(B.h), Math.sin(B.h)],
      [-Math.sin(B.h), Math.cos(B.h)],
    ],
    dx = B.x - A.x,
    dz = B.z - A.z;
  for (const [x, z] of ax) {
    const r = o => o.a * Math.abs(Math.cos(o.h) * x + Math.sin(o.h) * z) + o.b * Math.abs(-Math.sin(o.h) * x + Math.cos(o.h) * z);
    if (Math.abs(dx * x + dz * z) > r(A) + r(B) + m) return false;
  }
  return true;
}
/* một bước mô phỏng cho giao thông; ego là hộp của robot. Quãng nhìn trước tính theo U, gia tốc theo môi trường */
export function stepObjs(dt, t, ego) {
  const real = E.real,
    BR = real ? 6 : 3.3,
    BC = real ? 4 : 2,
    AC = real ? 1.6 : 0.9;
  for (const o of objs) {
    const k = KIND[o.t],
      x0 = o.px,
      z0 = o.pz;
    if (o.ev)
      for (const e of o.ev)
        if (!e.done && t >= e.t) {
          e.done = 1;
          o.vset = e.v;
        }
    const vt = o.vset ?? o.v,
      hl = k.l / 2;
    if (o.mv == 'lane') {
      let want = vt,
        me = obb(o);
      const kv = real ? 2.0 : 2.2;
      for (const q0 of [8, 20, 34, 50, 68]) {
        const d = hl + q0 * U,
          p = at(o.s + o.lane * d, (o.lane * LW) / 2),
          P = {x: p.x, z: p.z, h: p.h, a: 7 * U, b: k.w / 2 + U};
        let blk = !o.blind && hit(P, ego.box);
        if (!blk)
          for (const q of objs)
            if (q != o && KIND[q.t].sign == null && q.t != 'low' && hit(P, obb(q))) {
              blk = true;
              break;
            }
        if (blk) {
          want = Math.min(want, Math.max(0, (d - hl - 16 * U) * kv));
          break;
        }
      }
      if (!o.rude && CROSS.length) {
        const d =
          Math.min(
            ...CROSS.map(c => {
              const q = ds(o.s, c) * o.lane;
              return q > 0 ? q : 1e9;
            }),
          ) - hl;
        if (d > 38 * U && d < 95 * U) {
          const mine = CROSS.reduce((a, c) => (Math.abs(ds(o.s, c)) < Math.abs(ds(o.s, a)) ? c : a));
          const busy = (s, l) => {
            const c = CROSS.find(c => c != mine),
              q = ds(s, c) * l;
            return q > -55 * U && q < (real ? 60 : 130) * U;
          };
          if (
            (busy(ego.s, 1) && ego.v > 0.05) ||
            objs.some(
              q =>
                q != o &&
                q.mv == 'lane' &&
                busy(q.s, q.lane) &&
                (Math.abs(
                  ds(
                    q.s,
                    CROSS.find(c => c != mine),
                  ),
                ) <
                  60 * U ||
                  q.id < o.id),
            )
          )
            want = Math.min(want, Math.max(0, (d - 44 * U) * kv));
        }
      }
      o.cur += clamp(want - o.cur, -(want < o.cur - 0.01 ? BR : BC) * dt, AC * dt);
      if (want == 0 && o.cur < 0.02) o.cur = 0;
      o.s = (o.s + o.lane * o.cur * dt + LEN) % LEN;
      lanePos(o);
      const u = o.b.userData.wheels;
      if (u) for (const w of u) w.rotation.z -= (o.cur * dt) / (3.3 * U);
      if (o.b.userData.tail) o.b.userData.tail.emissiveIntensity = want < o.cur - 0.03 || o.cur < 0.02 ? 2 : 0.5;
    } else if (o.mv == 'cross' || o.mv == 'dart') {
      let run = vt;
      if (o.mv == 'dart' && !o.go) {
        run = 0;
        const n = near(o.x, o.z, null),
          d = ds(ego.s, n.s);
        if (ego.v > 0.1 && d > 0 && d < (o.trig || 1.2) + ego.v * 0.35) o.go = true;
      }
      if (o.mv == 'dart' && o.q >= o.a) run = 0;
      if (run && o.mv == 'cross' && !o.rude) {
        const c = Math.cos(o.r) * o.dir,
          s = Math.sin(o.r) * o.dir,
          m = real ? 0.5 : 0.09,
          N = {x: o.px + c * (hl + m), z: o.pz + s * (hl + m), h: 0, a: m * 0.66, b: m * 0.66};
        if (hit(N, ego.box)) run = 0;
      }
      o.cur += clamp(run - o.cur, -2 * dt * (real ? 2 : 1), (real ? 2.2 : 1.2) * dt);
      const st = o.cur * dt;
      if (o.mv == 'cross') {
        o.q += st * o.dir;
        if (Math.abs(o.q) > o.a / 2) {
          o.q = clamp(o.q, -o.a / 2, o.a / 2);
          o.dir *= -1;
        }
      } else o.q = Math.min(o.a, o.q + st);
      o.px = o.x + Math.cos(o.r) * o.q;
      o.pz = o.z + Math.sin(o.r) * o.q;
      const th = o.dir > 0 ? o.r : wrap(o.r + PI);
      o.ph = wrap(o.ph + clamp(wrap(th - o.ph), -7 * dt, 7 * dt));
    }
    o.vx = (o.px - x0) / dt;
    o.vz = (o.pz - z0) / dt;
    const L = o.b.userData.legs;
    if (L) {
      const sp = Math.hypot(o.vx, o.vz),
        w = sp > 0.02 ? Math.sin(t * (real ? 6 : 9)) : 0;
      L[0].rotation.z = w * 0.5;
      L[1].rotation.z = -w * 0.5;
      L[2].rotation.z = -w * 0.4;
      L[3].rotation.z = w * 0.4;
      if (sp > 0.02 && ((t * 20) | 0) % 4 == 0) o.gy = ground(o);
      o.y = o.gy || 0;
    }
    put(o);
  }
}
export const pickRoot = root;
export const save = () =>
  objs.map(({t, x, z, r, mv, v, a, col, lane, trig, rude, blind, ev}) => ({
    t,
    x,
    z,
    r,
    mv,
    v,
    a,
    col,
    lane,
    trig,
    rude,
    blind,
    ev: ev?.map(e => ({t: e.t, v: e.v})),
  }));
