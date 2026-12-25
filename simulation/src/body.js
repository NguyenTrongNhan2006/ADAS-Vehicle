// Thân xe giao thông dạng loft. Đơn vị bản vẽ u: thế giới thực 1 u = 10 cm, sa bàn 1 u = 1 cm.
import {THREE, PI, V, M, std, add, box, cyl, grp, tube, clamp, lerp, smooth} from './core.js';
const cr = (p, t) => {
  const n = p.length - 1,
    x = clamp(t, 0, 1) * n,
    i = Math.min(n - 1, Math.floor(x)),
    f = x - i,
    a = p[Math.max(0, i - 1)],
    b = p[i],
    c = p[i + 1],
    d = p[Math.min(n, i + 2)];
  return [0, 1].map(
    k =>
      0.5 *
      (2 * b[k] + (c[k] - a[k]) * f + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * f * f + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * f * f * f),
  );
};
/* lưới mặt: xs = các mặt cắt theo x, sec(x) trả điểm điều khiển [y,z] từ mép dưới lên giữa nóc */
export function loft(xs, sec, mat, N = 26, capF = true, capB = true) {
  const p = [],
    ix = [],
    W = 2 * N + 1;
  xs.forEach(x => {
    const c = sec(x);
    for (let i = 0; i <= N; i++) {
      const [y, z] = cr(c, i / N);
      p.push(x, y, z);
    }
    for (let i = N; i >= 0; i--) {
      const [y, z] = cr(c, i / N);
      p.push(x, y, -z);
    }
  });
  const R = W + 1;
  for (let a = 0; a < xs.length - 1; a++)
    for (let i = 0; i < W; i++) {
      if (i == N) continue;
      const q = a * R + i,
        r = q + R;
      ix.push(q, r, q + 1, r, r + 1, q + 1);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setIndex(ix);
  g.computeVertexNormals();
  const n = g.attributes.normal;
  for (let a = 0; a < xs.length; a++) {
    const u = a * R + N,
      v = u + 1,
      x = n.getX(u) + n.getX(v),
      y = n.getY(u) + n.getY(v),
      l = Math.hypot(x, y) || 1;
    n.setXYZ(u, x / l, y / l, 0);
    n.setXYZ(v, x / l, y / l, 0);
  }
  const o = new THREE.Group();
  add(o, g, mat);
  const cap = (a, s) => {
    const sh = new THREE.Shape(),
      b = a * R;
    sh.moveTo(-p[b * 3 + 2] * s, p[b * 3 + 1]);
    for (let i = 1; i <= W; i++) sh.lineTo(-p[(b + i) * 3 + 2] * s, p[(b + i) * 3 + 1]);
    const m = add(o, new THREE.ShapeGeometry(sh), mat);
    m.rotation.y = (PI / 2) * s;
    m.position.x = xs[a];
  };
  if (capF) cap(xs.length - 1, 1);
  if (capB) cap(0, -1);
  return o;
}
/* các mặt cắt dày hơn quanh hốc bánh */
export function stations(x0, x1, arch, step = 1.1) {
  const s = new Set();
  for (let x = x0; x < x1; x += step) s.add(+x.toFixed(3));
  s.add(x1);
  for (const [c, r] of arch)
    for (let a = 0; a <= PI + 0.001; a += PI / 22) {
      const x = c - Math.cos(a) * r;
      if (x > x0 && x < x1) s.add(+x.toFixed(3));
    }
  return [...s].sort((a, b) => a - b).filter((v, i, A) => !i || v - A[i - 1] > 0.02);
}
export const archY = (x, arch, base, yc) => {
  let y = base;
  for (const [c, r] of arch) {
    const d = Math.abs(x - c);
    if (d < r) y = Math.max(y, yc + Math.sqrt(r * r - d * d));
  }
  return y;
};
/* khoang cabin: các vành quanh chu vi, cột sơn, còn lại là kính */
export function cabin(o, paint, glass, trim) {
  // o:{y0,y1,yr,xf:[a,b],xr:[a,b],hw:[a,b],pil:[..],bow}
  const rows = [0, 0.05, 0.12, 0.3, 0.5, 0.68, 0.8, 0.88, 0.94, 1, 1.06, 1.12],
    U = [];
  const seg = (k, n) => {
    for (let i = 0; i < n; i++) U.push([k, i / n]);
  };
  seg(0, 7);
  seg(1, 4);
  seg(2, 40);
  seg(3, 4);
  seg(4, 7);
  U.push([4, 1]);
  const half = U.length,
    p = [],
    rc = o.rc || 1.5;
  const pt = (v, [k, f]) => {
    const t = Math.min(v, 1),
      e = v > 1 ? (v - 1) / 0.12 : 0,
      y = v <= 1 ? lerp(o.y0, o.y1, v < 0.88 ? v : 0.88 + (v - 0.88) * 1) : o.y1 + (o.yr - o.y1) * Math.sin((e * PI) / 2);
    let q = smooth(0.84, 1, t) * 0.9 + e * 0;
    const xf = lerp(o.xf[0], o.xf[1], t) - q * 1.4,
      xr = lerp(o.xr[0], o.xr[1], t) + q * 0.7,
      hw = lerp(o.hw[0], o.hw[1], t) - q * 0.75;
    let x, z;
    const b = o.bow || 1;
    if (k == 0) {
      z = f * (hw - rc);
      x = xf - b * (z / hw) ** 2;
    } else if (k == 1) {
      const a = (f * PI) / 2;
      z = hw - rc + Math.sin(a) * rc;
      x = xf - b * ((hw - rc) / hw) ** 2 - rc * (1 - Math.cos(a)) * 1.25;
    } else if (k == 2) {
      const x1 = xf - b * ((hw - rc) / hw) ** 2 - rc * 1.25,
        x0 = xr + rc * 0.8;
      x = lerp(x1, x0, f);
      z = hw + 0.18 * Math.sin(f * PI);
    } else if (k == 3) {
      const a = (f * PI) / 2;
      z = hw - rc + Math.cos(a) * rc;
      x = xr + rc * 0.8 * (1 - Math.sin(a));
    } else {
      z = (1 - f) * (hw - rc);
      x = xr - 0.35 * (1 - (z / hw) ** 2) + 0.35 * (1 - ((hw - rc) / hw) ** 2);
    }
    if (e) {
      const s = 1 - 0.55 * e * e - 0.0;
      const cx = (xf + xr) / 2;
      x = cx + (x - cx) * (1 - 0.28 * e * e);
      z *= 1 - 0.3 * e * e;
    }
    return [x, y, z];
  };
  for (const v of rows) {
    for (const u of U) p.push(...pt(v, u));
    for (let i = half - 2; i > 0; i--) {
      const q = pt(v, U[i]);
      p.push(q[0], q[1], -q[2]);
    }
  }
  const R = 2 * half - 2,
    A = [],
    B = [];
  const isP = (v, j) => {
    if (v < 0.05 || v >= 0.88) return 1;
    const u = U[j < half - 1 ? j : R - 1 - j],
      [k, f] = u;
    if (k == 1 || k == 3) return 1;
    if (k == 2) return o.pil.some(([a, b]) => f >= a - 1e-6 && f < b - 1e-6) ? 2 : 0;
    return o.panel && k == 4 ? 1 : 0;
  };
  const T = [];
  for (let r = 0; r < rows.length - 1; r++)
    for (let j = 0; j < R; j++) {
      const a = r * R + j,
        b = r * R + ((j + 1) % R),
        t = isP(rows[r], j),
        L = t == 1 ? A : t == 2 ? T : B;
      L.push(a, a + R, b, b, a + R, b + R);
    }
  const top = p.length / 3;
  p.push((o.xf[1] + o.xr[1]) / 2, o.yr + 0.12, 0);
  const l = (rows.length - 1) * R;
  for (let j = 0; j < R; j++) A.push(l + j, top, l + ((j + 1) % R));
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setIndex([...A, ...B, ...T]);
  g.computeVertexNormals();
  g.addGroup(0, A.length, 0);
  g.addGroup(A.length, B.length, 1);
  g.addGroup(A.length + B.length, T.length, 2);
  const m = new THREE.Mesh(g, [paint, glass, trim]);
  m.castShadow = m.receiveShadow = true;
  return m;
}
/* bánh xe */
const rimM = std(0xc9ced3, 0.25, 0.95),
  rimD = std(0x22262a, 0.5, 0.6);
export function wheel(r, w, o = {}) {
  const g = new THREE.Group(),
    h = w / 2,
    ri = r * 0.66,
    pr = [
      [ri, -h * 0.92],
      [r * 0.9, -h],
      [r * 0.975, -h * 0.8],
      [r, -h * 0.55],
      [r, h * 0.55],
      [r * 0.975, h * 0.8],
      [r * 0.9, h],
      [ri, h * 0.92],
    ].map(([a, b]) => new THREE.Vector2(a, b));
  add(g, new THREE.LatheGeometry(pr, 40), M.rubber, 0, 0, 0, {rx: PI / 2});
  if (o.lug) {
    const n = 30,
      im = new THREE.InstancedMesh(box(r * 0.13, r * 0.05, w * 0.42, 0.03), M.rubber, n * 2),
      m = new THREE.Matrix4(),
      q = new THREE.Quaternion();
    for (let i = 0; i < n * 2; i++) {
      const a = ((i >> 1) / n) * 2 * PI + ((i % 2) * PI) / n,
        s = i % 2 ? 1 : -1;
      q.setFromEuler(new THREE.Euler(0, s * 0.25, a + PI / 2));
      m.compose(V(Math.cos(a) * r * 1.005, Math.sin(a) * r * 1.005, s * w * 0.26), q, V(1, 1, 1));
      im.setMatrixAt(i, m);
    }
    im.castShadow = true;
    g.add(im);
  }
  for (const s of [-1, 1]) {
    add(g, new THREE.TorusGeometry(ri * 0.97, ri * 0.07, 8, 36), rimM, 0, 0, s * h * 0.86);
  }
  add(g, cyl(ri * 0.95, w * 0.8, 30), rimD, 0, 0, 0, {rx: PI / 2});
  const f = o.out || 1,
    n = o.spoke || 6;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * 2 * PI,
      s = add(g, box(ri * 0.86, ri * 0.2, w * 0.12, 0.08), rimM, Math.cos(a) * ri * 0.52, Math.sin(a) * ri * 0.52, f * h * 0.88);
    s.rotation.z = a;
  }
  add(g, cyl(ri * 0.24, w * 0.2, 16), rimM, 0, 0, f * h * 0.92, {rx: PI / 2});
  if (o.lug)
    for (let i = 0; i < 6; i++) {
      const a = ((i + 0.5) / 6) * 2 * PI;
      add(g, cyl(0.09, 0.2, 6), M.dark, Math.cos(a) * ri * 0.16, Math.sin(a) * ri * 0.16, f * h * 1.03, {rx: PI / 2, cast: false});
    }
  return g;
}
export const paintM = (c, o = {}) =>
  new THREE.MeshPhysicalMaterial({
    color: c,
    roughness: 0.38,
    metalness: 0.45,
    clearcoat: 1,
    clearcoatRoughness: 0.06,
    envMapIntensity: 1.6,
    shadowSide: THREE.DoubleSide,
    ...o,
  });
export const glassM = (o = {}) =>
  new THREE.MeshPhysicalMaterial({
    color: 0x11181d,
    roughness: 0.06,
    metalness: 0.1,
    clearcoat: 1,
    envMapIntensity: 2,
    shadowSide: THREE.DoubleSide,
    ...o,
  });
/* xe con đơn giản cho giao thông: hatchback / van */
export function trafficCar(kind, color) {
  const g = new THREE.Group(),
    van = kind == 'van',
    S = van ? {x0: -27, x1: 27, ax: [-16.5, 17], r: 3.5, w: 9.4, yb: 3} : {x0: -22.5, x1: 22.5, ax: [-13.6, 13.9], r: 3.2, w: 8.7, yb: 2.2};
  const arch = S.ax.map(a => [a, S.r + 0.75]),
    P = paintM(color),
    belt = van ? 12.5 : 9.2;
  const top = x =>
    van
      ? x > 18
        ? lerp(10.8, 9.2, (x - 18) / 9)
        : x > 12.5
          ? lerp(12.5, 10.8, (x - 12.5) / 5.5)
          : 12.5
      : x > 8.4
        ? lerp(9.2, 7.4, ((x - 8.4) / 14.1) ** 1.3)
        : x < -17.5
          ? lerp(9.4, 8.6, (-17.5 - x) / 5)
          : 9.3;
  const w = x => {
    const n = clamp((x - (S.x1 - 7)) / 7, 0, 1),
      b = clamp((S.x0 + 4 - x) / 4, 0, 1);
    return S.w - 2.4 * n ** 2.2 - 1.2 * b ** 2;
  };
  add(g, box(S.x1 - S.x0 - 7, van ? 6 : 5, 2 * S.w - 5.4), M.blackR, 0, van ? 6.2 : 5.4, 0);
  g.add(
    loft(
      stations(S.x0, S.x1, arch, 1.4),
      x => {
        const yb = archY(x, arch, S.yb + clamp((x - S.x1 + 4) / 4, 0, 1) * 0.9, S.r),
          t = top(x),
          W = w(x),
          m = lerp(yb, t, 0.55);
        return [
          [yb, W * 0.975],
          [lerp(yb, t, 0.2), W],
          [m, W + 0.1],
          [t - 1.1, W - 0.15],
          [t - 0.3, W - 0.9],
          [t, W - 2.2],
          [t + 0.25, W * 0.4],
          [t + 0.3, 0],
        ];
      },
      P,
      18,
    ),
  );
  if (van) {
    add(g, box(33.5, 14.5, 18.6, 0.5), std(0xf0f0ea, 0.5), -9.6, 18.2, 0);
    g.add(
      cabin(
        {
          y0: 12,
          y1: 22.5,
          yr: 23.6,
          xf: [19.8, 15.6],
          xr: [6.6, 7.2],
          hw: [8.7, 8.1],
          pil: [
            [0, 0.12],
            [0.8, 1],
          ],
          rc: 1.4,
          panel: 1,
        },
        P,
        glassM(),
        M.black,
      ),
    );
  } else
    g.add(
      cabin(
        {
          y0: 9,
          y1: 14.2,
          yr: 14.9,
          xf: [10.9, 3.2],
          xr: [-20.4, -15.4],
          hw: [7.9, 6.3],
          pil: [
            [0, 0.05],
            [0.45, 0.5],
            [0.86, 1],
          ],
          bow: 1.4,
        },
        P,
        glassM(),
        M.black,
      ),
    );
  const W = [];
  for (const a of S.ax)
    for (const s of [-1, 1]) {
      const q = wheel(S.r, 2.3, {out: s, spoke: 5});
      q.position.set(a, S.r, s * (S.w - 1.35));
      g.add(q);
      W.push(q);
    }
  const lamp = std(0xffffff, 0.2, 0, {emissive: 0xfff4da, emissiveIntensity: 0.5}),
    tail = std(0xb3120c, 0.3, 0, {emissive: 0xff2a12, emissiveIntensity: 0.5}),
    fy = van ? 8.3 : 6.3,
    fx = S.x1 - 1.7;
  for (const s of [-1, 1]) {
    add(g, box(2.2, 1.2, 3, 0.3), lamp, fx - 0.2, fy, s * (S.w - 2.6), {ry: -s * 0.45 * -1});
    add(g, box(0.7, van ? 3 : 1.6, 2.2, 0.2), tail, S.x0 + 0.22, van ? 11 : 7.4, s * (S.w - 2.2));
    add(g, box(1.2, 1, 1.4, 0.3), P, van ? 15.5 : 7.4, belt + 1.1, s * (S.w + 0.9));
  }
  add(g, box(0.5, 1.5, 7.4, 0.2), M.black, S.x1 + 0.02, fy - 1.2, 0);
  add(g, box(0.3, 1.1, 5, 0.1), M.white, S.x1 + 0.2, S.yb + 1.3, 0);
  add(g, box(0.3, 1.1, 5, 0.1), M.white, S.x0 - 0.1, van ? 5 : 5.2, 0);
  g.userData = {wheels: W, tail, paint: P};
  return g;
}
