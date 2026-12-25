// Môi trường. World unit: 1 = 1 mét. Mạng đường và cảnh vật được mô tả bằng đơn vị bản vẽ u rồi nhân U (m/u):
// thế giới thực U = 0,1 (1 u = 10 cm), sa bàn U = 0,01 (1 u = 1 cm). Hàm xuất ra ngoài nhận và trả mét.
import {THREE, scene, M, PI, V, std, texCanvas, add, box, cyl, grp, clamp, wrap, lerp} from './core.js';
import {trafficCar} from './body.js';
const deg = PI / 180,
  SA = 30 * deg,
  SR = 135,
  SL = 4 * SR * Math.sin(SA),
  G8 = (() => {
    const W1 = 600,
      D1 = 430,
      W2 = 700,
      D2 = 470,
      R = [120, 170, 120, 130, 150, 120],
      q = (W2 - R[3] - R[4] - SL) / 2;
    return [
      ['L', W1 - R[0]],
      ['A', R[0], 90],
      ['L', D1 - R[0] - R[1]],
      ['A', R[1], 90],
      ['L', W1 - R[1] - R[2]],
      ['A', R[2], 90],
      ['L', D1 - R[2]],
      ['L', D2 - R[3]],
      ['A', R[3], -90],
      ['L', q],
      ['A', SR, 30],
      ['A', SR, -60],
      ['A', SR, 30],
      ['L', q],
      ['A', R[4], -90],
      ['L', D2 - R[4] - R[5]],
      ['A', R[5], -90],
      ['L', W2 - R[5]],
    ];
  })();
export const ENVS = {
  street: {n: 'Đường phố', real: true, U: 0.1, LW: 35, HALF: 40, WALK: 62, path: G8, cross: 7, sb: [10, 12]},
  campus: {
    n: 'Trường học, bãi đỗ',
    real: true,
    U: 0.1,
    LW: 30,
    HALF: 33,
    WALK: 45,
    path: [
      ['L', 300],
      ['A', 110, 90],
      ['L', 110],
      ['A', 110, 90],
      ['L', 270],
      ['A', 140, 90],
      ['L', 80],
      ['A', 110, 90],
    ],
  },
  mini: {n: 'Sa bàn ADAS', real: false, U: 0.01, LW: 36, HALF: 40, WALK: 44, path: G8, cross: 7, sb: [10, 12]},
};
export let ENV = '',
  E = null,
  U = 1,
  LW = 0,
  HALF = 0,
  WALK = 0,
  LEN = 0,
  SEG = [],
  CROSS = [],
  SBEND = [0, 0],
  solids = [],
  town = null;
let segs = [],
  L = 0;
const built = {};
const posU = (g, d) => {
  const h = g.h + g.k * d;
  return g.k
    ? {x: g.x + (Math.sin(h) - Math.sin(g.h)) / g.k, z: g.z - (Math.cos(h) - Math.cos(g.h)) / g.k, h}
    : {x: g.x + Math.cos(g.h) * d, z: g.z + Math.sin(g.h) * d, h};
};
function trace(path) {
  const out = [];
  let x = 0,
    z = 0,
    h = 0,
    s = 0;
  for (const [t, a, b] of path) {
    const g = t == 'L' ? {s, n: a, x, z, h, k: 0} : {s, n: Math.abs(b) * deg * a, x, z, h, k: Math.sign(b) / a};
    out.push(g);
    const e = posU(g, g.n);
    x = e.x;
    z = e.z;
    h = e.h;
    s += g.n;
  }
  return [out, s];
}
const mod = (s, n) => ((s % n) + n) % n;
const find = s => {
  let a = 0,
    b = segs.length - 1;
  while (a < b) {
    const m = (a + b + 1) >> 1;
    segs[m].s <= s ? (a = m) : (b = m - 1);
  }
  return segs[a];
};
function atU(s, off = 0) {
  s = mod(s, L);
  const g = find(s),
    p = posU(g, s - g.s);
  return {x: p.x - Math.sin(p.h) * off, z: p.z + Math.cos(p.h) * off, h: wrap(p.h), k: g.k};
}
const dsU = (a, b) => {
  let d = mod(b - a, L);
  return d > L / 2 ? d - L : d;
};
function nearU(x, z, hint = null, win = 90, head = null) {
  let best = null;
  for (const g of segs) {
    let d, o, q;
    const c = Math.cos(g.h),
      s = Math.sin(g.h);
    if (!g.k) {
      d = clamp((x - g.x) * c + (z - g.z) * s, 0, g.n);
      const px = g.x + c * d,
        pz = g.z + s * d;
      o = -(x - px) * s + (z - pz) * c;
      q = Math.hypot(x - px, z - pz);
    } else {
      const r = 1 / g.k,
        cx = g.x - s * r,
        cz = g.z + c * r,
        R = Math.abs(r),
        a = Math.atan2(z - cz, x - cx),
        a0 = Math.atan2(g.z - cz, g.x - cx);
      let da = mod((a - a0) * Math.sign(g.k), 2 * PI);
      if (da * R > g.n) da = da * R - g.n < 2 * PI * R - da * R ? g.n / R : 0;
      d = da * R;
      const p = posU(g, Math.min(d, g.n - 1e-6));
      q = Math.hypot(x - p.x, z - p.z);
      o = -(x - p.x) * Math.sin(p.h) + (z - p.z) * Math.cos(p.h);
    }
    const S = g.s + d;
    if (hint != null && Math.abs(dsU(hint, S)) > win) continue;
    if (head != null && Math.abs(Math.cos(head - (g.h + g.k * d))) < 0.5) continue;
    if (!best || q < best.q) best = {s: S, o, q};
  }
  return best;
}
/* giao diện mét */
export function at(s, off = 0) {
  const p = atU(s / U, off / U);
  p.x *= U;
  p.z *= U;
  p.k /= U;
  return p;
}
export function near(x, z, hint = null, win = 9, head = null) {
  const b = nearU(x / U, z / U, hint == null ? null : hint / U, win / U, head);
  if (b) {
    b.s *= U;
    b.o *= U;
    b.q *= U;
  }
  return b;
}
export const ds = (a, b) => dsU(a / U, b / U) * U;
export const crossDist = s => (CROSS.length ? Math.min(...CROSS.map(c => Math.abs(ds(s, c)))) : 1e9);

/* ---------- vật liệu chung ---------- */
const noise = (c, w, h, n, a, cols, m = 2.2) => {
  for (let i = 0; i < n; i++) {
    c.fillStyle = cols[i % cols.length];
    c.globalAlpha = a * Math.random();
    const r = Math.random() * m + 0.4;
    c.fillRect(Math.random() * w, Math.random() * h, r, r);
  }
  c.globalAlpha = 1;
};
const asphT = (fine = 0) =>
  texCanvas(
    1024,
    1024,
    (c, w, h) => {
      c.fillStyle = '#50545a';
      c.fillRect(0, 0, w, h);
      noise(c, w, h, fine ? 90000 : 60000, fine ? 0.34 : 0.4, ['#2f3236', '#7c8188', '#3c4045', '#9a9ea4'], fine ? 3.2 : 2.2);
    },
    {rep: 1},
  );
const paveT = () =>
  texCanvas(
    512,
    512,
    (c, w, h) => {
      c.fillStyle = '#c4beb2';
      c.fillRect(0, 0, w, h);
      noise(c, w, h, 5000, 0.25, ['#a49d90', '#e2ddd2']);
      c.strokeStyle = '#9d9688';
      c.lineWidth = 3;
      for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) c.strokeRect(i * 64 + (j % 2) * 32, j * 64, 64, 64);
    },
    {rep: 1},
  );
const grassT = () =>
  texCanvas(
    512,
    512,
    (c, w, h) => {
      c.fillStyle = '#6f8f4c';
      c.fillRect(0, 0, w, h);
      noise(c, w, h, 14000, 0.35, ['#5d7d3d', '#87a45c', '#68874a', '#7a9853']);
    },
    {rep: 1},
  );
const mk = c => std(c, 0.7, 0, {polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8}),
  white = mk(0xf3f3ee),
  yel = mk(0xf4bd1b);
const facade = (() => {
  let F;
  return () =>
    (F ||= [
      ['#efe3c8', '#b98f4e'],
      ['#d9e4e6', '#4d7d88'],
      ['#f0cdb4', '#b45c3a'],
      ['#e7e7e1', '#707880'],
      ['#cfdcc0', '#5f7f4b'],
      ['#f2dd9b', '#b57e15'],
    ].map(([a, b], k) =>
      [3, 4, 5, 6, 7, 8].map(n => {
        const fl = n - 1;
        return std(0xffffff, 0.85, 0, {
          map: texCanvas(512, 128 * fl, c => {
            const w = 256,
              h = 64 * fl;
            c.scale(2, 2);
            c.fillStyle = a;
            c.fillRect(0, 0, w, h);
            for (let i = 0; i < fl; i++) {
              const y = h - 64 * (i + 1);
              if (!i) {
                c.fillStyle = '#4b525a';
                c.fillRect(18, y + 16, 220, 48);
                c.fillStyle = '#cfd8dd';
                for (let q = 0; q < 11; q++) c.fillRect(20 + q * 20, y + 18, 17, 46);
                c.fillStyle = b;
                c.fillRect(0, y + 2, w, 13);
              } else {
                const m = k % 2 ? 3 : 2,
                  ww = k % 2 ? 54 : 86;
                for (let q = 0; q < m; q++) {
                  const x = (w - m * ww - (m - 1) * 18) / 2 + q * (ww + 18);
                  c.fillStyle = '#fff';
                  c.fillRect(x - 4, y + 8, ww + 8, 42);
                  c.fillStyle = '#3b5160';
                  c.fillRect(x, y + 12, ww, 34);
                  c.fillStyle = '#7d97a5';
                  c.fillRect(x + 3, y + 14, ww * 0.4, 12);
                }
                c.fillStyle = b;
                c.fillRect(10, y + 50, w - 20, 4);
                for (let q = 0; q < 16; q++) c.fillRect(12 + q * 15.5, y + 36, 2, 16);
              }
            }
          }),
        });
      }),
    ));
})();
const rng = a => () => {
  a = (a * 16807) % 2147483647;
  return a / 2147483647;
};

/* ---------- dựng một môi trường, toạ độ u trong nhóm có scale U ---------- */
function build(k) {
  const e = ENVS[k],
    g = grp(scene),
    sol = [],
    H = e.HALF,
    Wk = e.WALK;
  g.scale.setScalar(e.U);
  const lamps = [];
  const tex = e.real ? 14 : 180,
    ptex = e.real ? 32 : 40,
    asph = std(0xffffff, 0.92, 0, {map: asphT(e.real), polygonOffset: true, polygonOffsetFactor: -1}),
    pave = std(0xffffff, 0.88, 0, {map: paveT()}),
    curbM = std(0xe4e1d8, 0.8);
  const mesh = (p, N, uv, ix, mat) => {
    const G = new THREE.BufferGeometry();
    G.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
    G.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
    G.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    G.setIndex(ix);
    const m = new THREE.Mesh(G, mat);
    m.receiveShadow = true;
    g.add(m);
    return m;
  };
  const ribbon = (s0, s1, a, b, y, mat, T = tex, y2 = y) => {
    const n = Math.max(1, Math.ceil((s1 - s0) / 5)),
      p = [],
      u = [],
      ix = [],
      N = [];
    if (a > b) [a, b] = [b, a];
    for (let i = 0; i <= n; i++) {
      const s = lerp(s0, s1, i / n);
      [
        [a, y],
        [b, y2],
      ].forEach(([o, Y]) => {
        const q = atU(s, o);
        p.push(q.x, Y, q.z);
        N.push(0, 1, 0);
        u.push(q.x / T, q.z / T);
      });
      if (i < n) {
        const k = i * 2;
        ix.push(k, k + 1, k + 2, k + 1, k + 3, k + 2);
      }
    }
    return mesh(p, N, u, ix, mat);
  };
  const wallR = (s0, s1, o, h, mat, sg) => {
    const n = Math.max(1, Math.ceil((s1 - s0) / 5)),
      p = [],
      u = [],
      ix = [],
      N = [];
    for (let i = 0; i <= n; i++) {
      const q = atU(lerp(s0, s1, i / n), o);
      for (const y of [0, h]) {
        p.push(q.x, y, q.z);
        N.push(Math.sin(q.h) * sg, 0, -Math.cos(q.h) * sg);
        u.push(0, 0);
      }
      if (i < n) {
        const k = i * 2;
        ix.push(k, k + 1, k + 2, k + 1, k + 3, k + 2);
      }
    }
    return mesh(p, N, u, ix, mat);
  };
  const curbS = std(0xd8d4c9, 0.85, 0, {side: THREE.DoubleSide}),
    flat = (w, d, mat, x, y, z, T) => {
      const G = new THREE.PlaneGeometry(w, d);
      if (T) {
        const q = G.attributes.uv,
          P = G.attributes.position;
        for (let i = 0; i < q.count; i++) q.setXY(i, (P.getX(i) + x) / T, (z - P.getY(i)) / T);
      }
      const m = add(g, G, mat, x, y, z, {cast: false, rx: -PI / 2});
      return m;
    };
  const c8 = e.cross != null,
    a = c8 ? segs[e.cross].s : 0,
    GAP = 64,
    runs = c8
      ? [
          [GAP, a - GAP],
          [a + GAP, L - GAP],
        ]
      : [[0, L]];
  ribbon(0, L, -H, H, 0, asph);
  for (const s of [-1, 1])
    for (const [p, q] of runs) {
      if (e.real) {
        ribbon(p, q, s * H, s * Wk, 1.1, pave, ptex);
        ribbon(p, q, s * (H - 0.1), s * (H + 1.6), 1.16, curbM);
        wallR(p, q, s * H, 1.16, curbS, s);
      } else {
        ribbon(p, q, s * H, s * (H + 3), 1.2, std(0xf2f0e8, 0.8));
        wallR(p, q, s * H, 1.2, curbS, s);
        wallR(p, q, s * (H + 3), 1.2, curbS, -s);
      }
      ribbon(p, q, s * (e.LW + 1) - 0.6, s * (e.LW + 1) + 0.6, 0.06, white);
    }
  const dash = (p, q, solid, mat = yel) => {
    if (solid) {
      ribbon(p, q, -0.6, 0.6, 0.07, mat);
      return;
    }
    const st = e.real ? 60 : 26,
      on = e.real ? 30 : 13;
    for (let s = p; s < q - 10; s += st) ribbon(s, Math.min(s + on, q), -0.6, 0.6, 0.07, mat);
  };
  if (c8) {
    for (const [p, q] of [
      [66, a - 66],
      [a + 66, L - 66],
    ]) {
      dash(p, p + 70, 1);
      dash(q - 70, q, 1);
    }
    const b = e.sb,
      s0 = segs[b[0]].s,
      s1 = segs[b[1]].s + segs[b[1]].n;
    dash(136, a - 136);
    dash(a + 136, s0 - 30);
    dash(s0 - 30, s1 + 30, 1);
    dash(s1 + 30, L - 136);
    const f = 24,
      put = (sh, y, mat, sx, sz, T) => {
        const G = new THREE.ShapeGeometry(sh, 16),
          P = G.attributes.position,
          q = G.attributes.uv,
          N = G.attributes.normal;
        for (let i = 0; i < P.count; i++) {
          const x = P.getX(i) * sx,
            z = P.getY(i) * sz;
          P.setXYZ(i, x, y, z);
          q.setXY(i, x / T, z / T);
          N.setXYZ(i, 0, 1, 0);
        }
        const I = G.index.array;
        if (sx * sz > 0) for (let i = 0; i < I.length; i += 3) [I[i + 1], I[i + 2]] = [I[i + 2], I[i + 1]];
        const m = new THREE.Mesh(G, mat);
        m.receiveShadow = true;
        g.add(m);
      };
    for (const sx of [-1, 1])
      for (const sz of [-1, 1]) {
        const w = e.real ? Wk : H + 3,
          S = new THREE.Shape(),
          T = new THREE.Shape();
        if (e.real) {
          S.moveTo(H + f, H);
          S.absarc(H + f, H + f, f, -PI / 2, -PI, true);
          S.lineTo(w, H + f);
          S.lineTo(w, w);
          S.lineTo(H + f, w);
          S.closePath();
          put(S, 1.1, pave, sx, sz, ptex);
        }
        T.moveTo(H, H);
        T.lineTo(H + f, H);
        T.absarc(H + f, H + f, f, -PI / 2, -PI, true);
        T.closePath();
        put(T, 0, asph, sx, sz, tex);
        const c = [];
        for (let i = 0; i <= 10; i++) {
          const t = -PI / 2 - ((PI / 2) * i) / 10;
          c.push(V((H + f + f * Math.cos(t)) * sx, 0.6, (H + f + f * Math.sin(t)) * sz));
        }
        add(g, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(c), 14, 0.75, 6), curbM);
      }
    const bar = (x, z, w, d) => flat(w, d, white, x, 0.08, z);
    for (const s of [-1, 1])
      for (let i = -3; i <= 3; i++) {
        bar(s * 51, i * 10, 14, 5);
        bar(i * 10, s * 51, 5, 14);
      }
    bar(-63, 18, 2.4, 34);
    bar(63, -18, 2.4, 34);
    bar(18, 63, 34, 2.4);
    bar(-18, -63, 34, 2.4);
  } else dash(0, L, 0, white);
  const free = (x, z, m) => nearU(x, z).q > m;
  /* cây và đèn dùng chung cho thế giới thực */
  const trees = T => {
    const rnd = rng(11),
      tr = new THREE.InstancedMesh(cyl(2.4, 34, 7, 1.5), std(0x6b4d33, 0.95), T.length),
      lf = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(17, 2), std(0xffffff, 0.9), T.length * 3),
      m = new THREE.Matrix4(),
      q = new THREE.Quaternion(),
      col = new THREE.Color();
    {
      const P = lf.geometry.attributes.position,
        N = lf.geometry.attributes.normal;
      for (let i = 0; i < P.count; i++) {
        const v = V(P.getX(i), P.getY(i), P.getZ(i)),
          k = 1 + 0.1 * Math.sin(v.x * 0.55) * Math.cos(v.z * 0.6) + 0.07 * Math.sin(v.y * 0.8 + v.x * 0.3);
        P.setXYZ(i, v.x * k, v.y * k * 0.86, v.z * k);
        v.y = v.y * 1.1 + 3;
        v.normalize();
        N.setXYZ(i, v.x, v.y, v.z);
      }
    }
    T.forEach(([x, z, s], i) => {
      m.compose(V(x, 17 * s, z), q.identity(), V(s, s, s));
      tr.setMatrixAt(i, m);
      const k = 0.72 + rnd() * 0.35;
      [
        [0, 46, 0, 1],
        [9, 38, 5, 0.72],
        [-8, 40, -6, 0.68],
      ].forEach((o, j) => {
        m.compose(V(x + o[0] * s, o[1] * s, z + o[2] * s), q.setFromAxisAngle(V(0, 1, 0), i + j), V(s * o[3], s * o[3], s * o[3]));
        lf.setMatrixAt(i * 3 + j, m);
        lf.setColorAt(i * 3 + j, col.setRGB(0.25 * k + 0.05 * (i % 3), 0.45 * k, 0.16 * k));
      });
    });
    for (const o of [tr, lf]) {
      o.castShadow = o.receiveShadow = true;
      o.frustumCulled = false;
      g.add(o);
    }
  };
  const poles = step => {
    const P = [];
    for (let s = 110; s < L - 60; s += step) if (!c8 || Math.min(Math.abs(dsU(s, 0)), Math.abs(dsU(s, a))) > 90) P.push(atU(s, Wk - 7));
    const m = new THREE.Matrix4(),
      q = new THREE.Quaternion(),
      one = V(1, 1, 1),
      n = P.length,
      post = new THREE.InstancedMesh(cyl(0.9, 72, 8, 0.6), M.dark, n),
      arm = new THREE.InstancedMesh(box(22, 1, 1.4), M.dark, n),
      head = new THREE.InstancedMesh(box(9, 1, 3, 0.3), std(0xfff7e0, 0.4, 0, {emissive: 0xffe6b0, emissiveIntensity: 0}), n);
    const pool = new THREE.InstancedMesh(
      new THREE.PlaneGeometry(190, 190),
      new THREE.MeshBasicMaterial({
        map: texCanvas(128, 128, (c, w) => {
          const r = c.createRadialGradient(64, 64, 0, 64, 64, 64);
          r.addColorStop(0, '#ffe2a8');
          r.addColorStop(0.35, '#a88a55');
          r.addColorStop(1, '#000');
          c.fillStyle = r;
          c.fillRect(0, 0, w, w);
        }),
        blending: THREE.AdditiveBlending,
        transparent: true,
        opacity: 0.42,
        depthWrite: false,
      }),
      n,
    );
    P.forEach((p, i) => {
      const t = p.h - PI / 2,
        c = Math.cos(t),
        s = Math.sin(t);
      q.setFromAxisAngle(V(0, 1, 0), -t);
      post.setMatrixAt(i, m.compose(V(p.x, 36, p.z), q, one));
      arm.setMatrixAt(i, m.compose(V(p.x + c * 10, 72, p.z + s * 10), q, one));
      head.setMatrixAt(i, m.compose(V(p.x + c * 20, 71, p.z + s * 20), q, one));
      pool.setMatrixAt(i, m.compose(V(p.x + c * 20, 1.5, p.z + s * 20), new THREE.Quaternion().setFromAxisAngle(V(1, 0, 0), -PI / 2), one));
    });
    for (const o of [post, arm, head, pool]) {
      o.castShadow = o != pool;
      o.frustumCulled = false;
      g.add(o);
    }
    pool.visible = false;
    lamps.push({head, pool});
  };
  const ground = (w, d, x, z, mt, rep) => {
    const t = mt.map;
    t.repeat.set(w / rep, d / rep);
    const m = add(g, new THREE.PlaneGeometry(w, d), mt, x, -0.35, z, {cast: false, rx: -PI / 2});
    return m;
  };
  if (k == 'street') {
    ground(6200, 5600, -50, -20, std(0xffffff, 1, 0, {map: grassT()}), 60);
    const rnd = rng(7);
    const HS = [],
      row = (x0, z0, dx, dz, n, ry) => {
        let d = 0;
        for (let i = 0; i < n; i++) {
          const w = 44 + Math.round(rnd() * 3) * 5,
            h = 70 + Math.round(rnd() * 4) * 20,
            dp = 62 + rnd() * 16;
          d += w / 2;
          HS.push({x: x0 + dx * d, z: z0 + dz * d, w, h, d: dp, ry});
          d += w / 2 + 1.5;
        }
      };
    row(86, -108, 1, 0, 7, 0);
    row(-108, 86, 0, 1, 5, -PI / 2);
    row(-440, -625, 1, 0, 8, 0);
    row(712, 60, 0, 1, 5, PI / 2);
    row(120, 560, 1, 0, 7, PI);
    row(-180, 130, -1, 0, 8, PI);
    row(-812, -400, 0, 1, 5, -PI / 2);
    const fac = facade(),
      side = [0xe3d6b8, 0xc5d2d5, 0xdcb89c, 0xd2d2cc, 0xbccaa9, 0xdcc684].map(c => std(c, 0.9)),
      roof = std(0x9c5a45, 0.9),
      tank = std(0xc9d0d4, 0.3, 0.8);
    HS.forEach((b, i) => {
      const c = Math.abs(Math.cos(b.ry)),
        s = Math.abs(Math.sin(b.ry)),
        hw = (b.w * c + b.d * s) / 2,
        hd = (b.w * s + b.d * c) / 2;
      for (const [px, pz] of [
        [-hw, -hd],
        [hw, -hd],
        [-hw, hd],
        [hw, hd],
        [0, -hd],
        [0, hd],
        [-hw, 0],
        [hw, 0],
        [0, 0],
      ])
        if (!free(b.x + px, b.z + pz, 66)) {
          b.bad = 1;
          return;
        }
      const q = i % 6,
        fl = clamp(Math.round(b.h / 20) - 2, 0, 5),
        o = grp(g, b.x, 0, b.z);
      o.rotation.y = -b.ry;
      add(o, box(b.w, b.h, b.d), [side[q], side[q], roof, side[q], fac[q][fl], side[q]], 0, b.h / 2, 0);
      for (let r = 1; r <= fl + 1; r++)
        if (r % 2 == i % 2 || r == 1) add(o, box(b.w - 4, 1.2, 7), side[q], 0, (r * b.h) / (fl + 2) + 0.5, b.d / 2 + 3);
      if (i % 3 == 0) add(o, cyl(6, 14, 16), tank, b.w * 0.15, b.h + 8, -8, {rz: PI / 2});
      add(o, box(b.w, 4, 2), side[(q + 1) % 6], 0, b.h + 2, b.d / 2 - 1);
      sol.push({x: b.x, z: b.z, w: 2 * hw, d: 2 * hd, h: b.h});
    });
    const T = [];
    for (let i = 0; i < 2600 && T.length < 120; i++) {
      const x = lerp(-900, 800, rnd()),
        z = lerp(-640, 600, rnd());
      if (
        free(x, z, 84) &&
        !T.some(p => Math.hypot(p[0] - x, p[1] - z) < 52) &&
        !HS.some(b => !b.bad && Math.abs(x - b.x) < b.w / 2 + b.d / 2 + 14 && Math.abs(z - b.z) < b.w / 2 + b.d / 2 + 14)
      )
        T.push([x, z, 0.75 + rnd() * 0.7]);
    }
    trees(T);
    poles(190);
  }
  if (k == 'campus') {
    ground(5200, 4800, 150, 160, std(0xffffff, 1, 0, {map: grassT()}), 60);
    const con = std(0xffffff, 0.92, 0, {map: paveT()}),
      lot = std(0xffffff, 0.92, 0, {map: asphT()});
    flat(196, 222, con, 42, 0.5, 165, 40);
    flat(196, 222, lot, 257, 0.5, 165, tex);
    /* sân trường: vạch sân bóng rổ, cột cờ, ghế, bồn cây */
    const ln = (x, z, w, d, m = white) => flat(w, d, m, x, 0.62, z);
    const X = 42,
      Z = 170;
    for (const s of [-1, 1]) {
      ln(X, Z + s * 70, 120, 0.8);
      ln(X + s * 60, Z, 0.8, 140);
    }
    ln(X, Z, 120, 0.8);
    {
      const r = flat(1, 1, white, X, 0.63, Z);
      r.geometry = new THREE.RingGeometry(17.2, 18, 48);
    }
    for (const s of [-1, 1]) {
      for (const q of [-24.5, 24.5]) ln(X + q, Z + s * 41, 0.8, 58);
      ln(X, Z + s * 12.4, 49, 0.8);
      const h = grp(g, X, 0, Z + s * 76);
      add(h, cyl(1, 30, 12), M.dark, 0, 15, 0);
      add(h, box(18, 10.5, 0.6), M.white, 0, 33, -s * 8);
      add(h, box(1.2, 1.2, 9), M.dark, 0, 30, -s * 4);
      const r = add(h, new THREE.TorusGeometry(2.25, 0.22, 8, 24), std(0xe8541c, 0.5), 0, 30.5, -s * 11);
      r.rotation.x = PI / 2;
      sol.push({x: X, z: Z + s * 76, w: 3, d: 3, h: 30});
    }
    add(g, cyl(0.7, 95, 12, 0.4), M.alu, -44, 47.5, 70);
    add(g, box(22, 14, 0.3), std(0x1f6fc0, 0.7), -33, 86, 70);
    add(g, cyl(9, 3, 24), std(0xcfc8b8, 0.9), -44, 1.5, 70);
    for (const [x, z] of [
      [-48, 110],
      [-48, 170],
      [-48, 230],
      [134, 262],
    ]) {
      add(g, box(6, 1, 18, 0.3), std(0x9a6b3f, 0.8), x, 4.4, z);
      for (const s of [-6, 6]) add(g, box(5, 4, 1.4), M.gray, x, 2, z + s);
      sol.push({x, z, w: 6, d: 18, h: 5});
    }
    /* bãi đỗ xe: ô 2,5 × 5 m, xe đỗ sẵn */
    for (const [z, r] of [
      [88, 1],
      [242, -1],
    ]) {
      for (let i = 0; i <= 7; i++) ln(170 + i * 25, z, 0.9, 50);
      for (const i of r > 0 ? [0, 2, 3, 6] : [1, 2, 5]) {
        const c = trafficCar(i == 3 ? 'van' : 'car', [0x2f3338, 0xe9e9e4, 0xb8322a, 0x7d8790, 0x2f6f7e, 0xc9b58a, 0x3c7d5a][i]);
        c.position.set(182.5 + i * 25, 0.6, z);
        c.rotation.y = r > 0 ? PI / 2 : -PI / 2;
        g.add(c);
        sol.push({x: 182.5 + i * 25, z, w: 18.5, d: i == 3 ? 54 : 45, h: i == 3 ? 26 : 15});
      }
    }
    {
      const t = flat(
        60,
        14,
        std(0xffffff, 0.8, 0, {
          transparent: true,
          map: texCanvas(512, 120, (c, w) => {
            c.clearRect(0, 0, w, 120);
            c.fillStyle = '#f3f3ee';
            c.font = '800 100px Barlow,Arial';
            c.textAlign = 'center';
            c.fillText('BÃI ĐỖ XE', w / 2, 96);
          }),
        }),
        257,
        0.66,
        165,
      );
    }
    /* dãy lớp học */
    const wall = std(0xf0d58a, 0.9),
      rf = std(0xa84d38, 0.85),
      col = std(0xffffff, 0.8),
      win = std(0x4b6a7a, 0.3, 0.2),
      fl = std(0xd9d4c7, 0.9);
    {
      const o = grp(g, 120, 0, -118);
      add(o, box(330, 108, 62), wall, 0, 54, -6);
      add(o, box(340, 5, 78), rf, 0, 111, 0);
      for (let f = 0; f < 3; f++) {
        add(o, box(332, 2.4, 14), fl, 0, 36 * f + 34.5, 31);
        if (f) add(o, box(332, 9, 0.8), col, 0, 36 * f + 5, 37.6);
        for (let i = 0; i < 11; i++) {
          const x = -150 + i * 30;
          add(o, box(17, 15, 0.6), win, x - 4, 36 * f + 20, 25.2);
          add(o, box(8, 26, 0.6), std(0x7a4b2c, 0.8), x + 10, 36 * f + 14, 25.2);
        }
      }
      for (let i = 0; i < 12; i++) add(o, box(2.6, 108, 2.6), col, -165 + i * 30, 54, 37);
      sol.push({x: 120, z: -118, w: 332, d: 76, h: 110});
    }
    const T = [];
    const rnd = rng(23);
    for (const p of [
      [-36, 64],
      [120, 64],
      [120, 262],
      [-36, 262],
      [362, 120],
      [362, 200],
    ])
      T.push([p[0], p[1], 0.62]);
    for (let i = 0; i < 900 && T.length < 64; i++) {
      const x = lerp(-420, 720, rnd()),
        z = lerp(-330, 640, rnd());
      if (
        free(x, z, 72) &&
        !(x > -90 && x < 390 && z > 20 && z < 310) &&
        !(z < -60 && z > -190 && x > -80 && x < 320) &&
        !T.some(p => Math.hypot(p[0] - x, p[1] - z) < 50)
      )
        T.push([x, z, 0.8 + rnd() * 0.6]);
    }
    trees(T);
    poles(230);
  }
  if (k == 'mini') {
    // phòng thử nghiệm: sàn epoxy, thảm sa bàn, bàn ghế đúng kích thước thật để dễ ước lượng
    const fl = std(0xffffff, 0.45, 0, {
      map: texCanvas(
        512,
        512,
        (c, w, h) => {
          c.fillStyle = '#b9c0c4';
          c.fillRect(0, 0, w, h);
          noise(c, w, h, 9000, 0.2, ['#a3abb0', '#cdd3d6'], 1.6);
          c.strokeStyle = '#9aa2a7';
          c.lineWidth = 2;
          c.strokeRect(0, 0, w, h);
        },
        {rep: 1},
      ),
    });
    ground(2300, 1900, -50, -20, fl, 200);
    const mat = flat(1500, 1090, std(0x6f8573, 0.95), -50, -0.15, -20);
    mat.position.y = -0.15;
    for (const [x, z, w, d] of [
      [-50, -566, 1500, 6],
      [-50, 526, 1500, 6],
      [-800, -20, 6, 1086],
      [700, -20, 6, 1086],
    ])
      add(g, box(w, 5, d, 1), std(0xf5b800, 0.8), x, 2, z);
    const wl = std(0xe9ebe8, 0.95),
      gl = std(0xcfe4ef, 0.2, 0.1, {emissive: 0xbcd9e8, emissiveIntensity: 0.35});
    for (const [x, z, w, d] of [
      [-50, -970, 2300, 10],
      [-1200, -20, 10, 1900],
    ])
      add(g, box(w, 320, d), wl, x, 160, z, {cast: false});
    for (let i = 0; i < 8; i++) {
      add(g, box(200, 130, 3), gl, -1050 + i * 285, 185, -963, {cast: false});
      add(g, box(208, 4, 5), M.dark, -1050 + i * 285, 118, -962, {cast: false});
    }
    const wood = std(0xc79a66, 0.6);
    for (const [x, z] of [
      [-600, -800],
      [-340, -800],
      [200, -800],
      [460, -800],
    ]) {
      add(g, box(180, 3, 75), wood, x, 74, z);
      for (const a of [-84, 84]) for (const b of [-33, 33]) add(g, box(4, 73, 4), M.dark, x + a, 36.5, z + b);
      add(g, box(34, 1.6, 24, 0.6), M.dark, x + 20, 76.4, z);
      const s = add(g, box(34, 22, 1, 0.4), M.dark, x + 20, 87, z - 14);
      s.rotation.x = -0.2;
      const s2 = add(g, box(32, 19.5, 0.2), gl, x + 20, 87.2, z - 13.3, {cast: false});
      s2.rotation.x = -0.2;
      add(g, cyl(18, 4, 20), M.blackR, x - 20, 46, z + 70);
      add(g, cyl(2.5, 44, 10), M.dark, x - 20, 23, z + 70);
      add(g, cyl(24, 3, 20), M.dark, x - 20, 2, z + 70);
    }
    /* vùng kiểm tra phanh trên đoạn thẳng dài: vạch mỗi 10 cm */
    const s0 = L - 330;
    for (let i = 0; i <= 10; i++) ribbon(s0 + i * 10 - 0.4, s0 + i * 10 + 0.4, 2.5, i % 5 ? 14 : 33, 0.09, i % 5 ? white : mk(0xe8322e));
    for (const i of [0, 5, 10]) {
      const p = atU(s0 + i * 10 + 3.4, 27),
        t = flat(
          10,
          5,
          std(0xffffff, 0.8, 0, {
            transparent: true,
            polygonOffset: true,
            polygonOffsetFactor: -6,
            map: texCanvas(256, 128, (c, w, h) => {
              c.clearRect(0, 0, w, h);
              c.fillStyle = '#fff';
              c.font = '800 104px Barlow,Arial';
              c.textAlign = 'center';
              c.fillText(i ? i * 10 : '0', w / 2, 100);
            }),
          }),
          p.x,
          0.1,
          p.z,
        );
      t.rotation.z = -p.h - PI / 2;
    }
    sol.push({x: -50, z: -970, w: 2300, d: 10, h: 320}, {x: -1200, z: -20, w: 10, d: 1900, h: 320});
  }
  return {g, sol, lamps};
}
export function setEnv(k) {
  const e = ENVS[k];
  if (ENV && built[ENV]) built[ENV].g.visible = false;
  ENV = k;
  E = e;
  U = e.U;
  [segs, L] = trace(e.path);
  LW = e.LW * U;
  HALF = e.HALF * U;
  WALK = e.WALK * U;
  LEN = L * U;
  SEG = segs.map(g => ({...g, s: g.s * U, n: g.n * U}));
  CROSS = e.cross != null ? [0, segs[e.cross].s * U] : [];
  SBEND = e.sb ? [segs[e.sb[0]].s * U, (segs[e.sb[1]].s + segs[e.sb[1]].n) * U] : [0, 0];
  const b = built[k] || (built[k] = build(k));
  town = b.g;
  solids = b.sol.map(o => ({x: o.x * U, z: o.z * U, w: o.w * U, d: o.d * U, h: o.h * U}));
  b.g.visible = true;
}
export function lampsOn(v) {
  for (const l of built[ENV].lamps) {
    l.head.material.emissiveIntensity = v;
    l.pool.visible = v > 2;
  }
}
