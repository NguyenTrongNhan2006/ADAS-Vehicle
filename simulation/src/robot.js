// Robot 4 bánh thử nghiệm ADAS, linh kiện lộ thiên trên khung 2 tầng. Bản vẽ trong nhóm car tính bằng cm, car.scale = 0,01 nên ra thế giới là mét.
// Mọi kích thước cơ khí là Estimated.
import {THREE, scene, M, PI, V, C, std, texCanvas, add, box, cyl, grp, clamp, lerp} from './core.js';
import {PHOTOS} from './photos.js';
import {PACKS} from './power.js';
const wbx = 11,
  R0 = 4,
  Y1 = 6.4,
  Y2 = 11.4,
  TH = 0.3; // cm: nửa wheelbase, bán kính bánh, mặt trên hai tầng, độ dày mica
export const DIM = {wb: 0.22, xf: 0.11, xr: -0.11, r: 0.04, half: 0.0995, nose: 0.176, tail: 0.176, cam: [0.154, 0.162, 0], pitch: 6}; // mét và độ
export const car = grp(scene),
  T = [null, grp(car), grp(car)];
car.scale.setScalar(0.01);
const t1 = T[1],
  t2 = T[2];
/* ---------- vật liệu khung ---------- */
const clear = (color, opacity, roughness, o = {}) => {
  const m = new THREE.MeshStandardMaterial({color, opacity, roughness, transparent: true, depthWrite: false, envMapIntensity: 1.5, ...o});
  m.onBeforeCompile = s => {
    s.fragmentShader = s.fragmentShader.replace(
      '#include <opaque_fragment>',
      `float sp=clamp(max(totalSpecular.r,max(totalSpecular.g,totalSpecular.b)),0.,1.);float al=diffuseColor.a+(1.-diffuseColor.a)*sp;gl_FragColor=vec4((totalDiffuse*diffuseColor.a+totalSpecular+totalEmissiveRadiance)/max(al,.001),al);`,
    );
  };
  return m;
};
const MICA = [clear(0xe9f6fa, 0.13, 0.06), clear(0xbfe6f2, 0.62, 0.16, {emissive: 0x6fb4c8, emissiveIntensity: 0.16})],
  POLY = [clear(0xdfe6ea, 0.17, 0.1), clear(0xa9bcc6, 0.6, 0.22, {emissive: 0x4c626e, emissiveIntensity: 0.12})];
const brush = texCanvas(
  512,
  512,
  (c, w, h) => {
    c.fillStyle = '#c3c8cc';
    c.fillRect(0, 0, w, h);
    for (let i = 0; i < 2600; i++) {
      c.globalAlpha = 0.05 + Math.random() * 0.12;
      c.fillStyle = i % 2 ? '#ffffff' : '#868d93';
      c.fillRect(Math.random() * w - 60, Math.random() * h, 60 + Math.random() * 240, 1);
    }
  },
  {rep: 1},
);
brush.repeat.set(0.07, 0.07);
const alM = new THREE.MeshStandardMaterial({color: 0xa3abb2, map: brush, metalness: 0.86, roughness: 0.36, envMapIntensity: 1.15}),
  ALU = [alM, std(0xd2d7db, 0.28, 0.95)];
const silver = std(0xd4d8dc, 0.24, 1),
  nylon = std(0xf3f1ea, 0.62),
  alu = M.alu,
  dark = std(0x23282d, 0.5, 0.4);
const sheet = (out, o, th) => {
  const s = new THREE.Shape(),
    n = out.length,
    R = 0.9;
  out.forEach(([x, z], i) => {
    const a = out[(i + n - 1) % n],
      b = out[(i + 1) % n],
      A = V(a[0] - x, a[1] - z, 0),
      B = V(b[0] - x, b[1] - z, 0),
      r = Math.min(R, A.length() / 2.2, B.length() / 2.2);
    A.setLength(r);
    B.setLength(r);
    i ? s.lineTo(x + A.x, z + A.y) : s.moveTo(x + A.x, z + A.y);
    s.quadraticCurveTo(x, z, x + B.x, z + B.y);
  });
  s.closePath();
  for (const [x, z, r] of o.hole) {
    const h = new THREE.Path();
    h.absarc(x, z, r || 0.17, 0, PI * 2);
    s.holes.push(h);
  }
  for (const [x, z, l, w, rot] of o.slot) {
    const h = new THREE.Path(),
      r = w / 2,
      a = l / 2 - r;
    if (rot) {
      h.absarc(x, z - a, r, PI, 0);
      h.absarc(x, z + a, r, 0, PI);
    } else {
      h.absarc(x - a, z, r, PI / 2, PI * 1.5);
      h.absarc(x + a, z, r, -PI / 2, PI / 2);
    }
    h.closePath();
    s.holes.push(h);
  }
  return new THREE.ExtrudeGeometry(s, {
    depth: th - 0.05,
    bevelEnabled: true,
    bevelSize: 0.025,
    bevelOffset: -0.025,
    bevelThickness: 0.025,
    bevelSegments: 2,
    curveSegments: 14,
  });
};
/* bu lông M3, đai ốc, trụ lục giác bạc và chân đế nylon cách điện cho PCB */
const headG = cyl(0.28, 0.2, 18),
  hexG = cyl(0.12, 0.03, 6),
  postG = cyl(0.32, 1, 6);
const screw = (p, x, z, y, down = false) => {
  const s = down ? -1 : 1;
  add(p, headG, silver, x, y + s * 0.1, z, {cast: false});
  add(p, hexG, M.black, x, y + s * 0.2, z, {cast: false});
};
const post = (p, x, z, y0, y1, m = silver) => {
    const q = add(p, postG, m, x, (y0 + y1) / 2, z);
    q.scale.y = y1 - y0;
    return q;
  },
  foot = (p, x, z, y0, y1) => post(p, x, z, y0, y1, nylon);
const POSTS = [
  [-16.1, 5.4],
  [-16.1, -5.4],
  [-5.4, 7.05],
  [-5.4, -7.05],
  [6.0, 7.05],
  [6.0, -7.05],
  [15.9, 4.3],
  [15.9, -4.3],
];
export const HOLES = {
  lo: {
    slot: [
      [-9.2, 0, 4.4, 0.7, 1],
      [12.1, 0, 3.4, 0.5, 1],
      [-6.6, -6.0, 1.6, 0.5],
      [-1.5, 7.35, 4.2, 0.4],
      [2.2, -7.35, 4.2, 0.4],
      [5.6, 5.9, 1.8, 0.4],
      [9.6, 0.7, 2.6, 0.4],
      [-15.7, -1.2, 2.2, 0.4, 1],
    ],
  },
  up: {
    slot: [
      [-16.55, 3.6, 4.2, 0.8, 1],
      [-16.55, -3.4, 3.4, 0.6, 1],
      [1.0, 5.2, 3.2, 0.8, 1],
      [8.5, -2.4, 3.0, 0.7, 1],
      [14.7, 3.1, 1.9, 0.6, 1],
      [-5.65, -4.4, 3.6, 0.6, 1],
    ],
  },
};
export const deck = {lo: {}, up: {}};
{
  const w1 = 8.1,
    wr = 6.5,
    wf = 5.7,
    L1 = [
      [-17.2, -6.3],
      [-15.4, -wr],
      [-7.0, -wr],
      [-6.4, -w1],
      [6.2, -w1],
      [6.8, -wf],
      [15.2, -wf],
      [17.2, -4.2],
      [17.2, 4.2],
      [15.2, wf],
      [6.8, wf],
      [6.2, w1],
      [-6.4, w1],
      [-7.0, wr],
      [-15.4, wr],
      [-17.2, 6.3],
    ];
  const L2 = [
    [-17.2, -6.6],
    [-16.2, -7.7],
    [11.4, -7.7],
    [15.2, -6.4],
    [17.2, -4.4],
    [17.2, 4.4],
    [15.2, 6.4],
    [11.4, 7.7],
    [-16.2, 7.7],
    [-17.2, 6.6],
  ];
  const row = (x0, x1, z, n) => Array.from({length: n}, (_, i) => [lerp(x0, x1, i / (n - 1)), z, 0.17]);
  const h1 = [
      ...POSTS,
      ...row(-3.6, 4.8, 6.75, 5).map(p => [p[0], 7.75, 0.13]),
      [-16.4, -2.9],
      [16.4, 1.6],
      [16.4, -1.6],
      [12.9, 4.7],
      [12.9, -4.7],
      [-9.3, -5.8],
      [14.5, -1.0, 0.55],
      [11.4, 1.8],
      [11.4, -1.9],
      [-6.2, -1.6],
      [-6.2, 1.6],
    ],
    h2 = [
      ...POSTS,
      ...row(-13.6, -3.4, 7.35, 6),
      ...row(8, 12, 6.9, 3),
      ...row(-1.2, 9, -7.4, 4),
      [16.6, 1.5],
      [16.6, -1.5],
      [9.4, 1.4],
      [9.4, 0.6],
      [12.2, 1.9],
      [12.2, -2.1],
    ];
  const mk = (p, L, o, th, mat, y, ord, mode) => {
    const m = add(p, sheet(L, o, th), mat, 0, y - 0.025, 0, {rx: PI / 2, cast: mat == ALU});
    m.renderOrder = ord;
    return m;
  };
  // tấm nhôm 2 mm tầng dưới giữ nguyên mặt đáy; tấm trên giữ nguyên mặt trên
  deck.lo.acr = mk(t1, L1, {hole: h1, slot: HOLES.lo.slot}, TH, MICA, Y1, 1);
  deck.lo.alu = mk(t1, L1, {hole: h1, slot: HOLES.lo.slot}, 0.2, ALU, Y1 - 0.1, 0);
  deck.up.acr = mk(t2, L2, {hole: h2, slot: HOLES.up.slot}, TH, MICA, Y2, 5);
  deck.up.pol = mk(t2, L2, {hole: h2, slot: HOLES.up.slot}, TH, POLY, Y2, 5);
  deck.up.alu = mk(t2, L2, {hole: h2, slot: HOLES.up.slot}, 0.2, ALU, Y2, 0);
  for (const [x, z] of POSTS) {
    post(t1, x, z, Y1 - 0.1, Y2 - 0.2);
    screw(t1, x, z, Y1 - TH, true);
    screw(t2, x, z, Y2);
  }
}
/* ---------- cơ khí tầng dưới: hai motor sau, lái trước, bánh 80 mm ---------- */
const yel = std(0xf6c500, 0.5);
function wheel(s) {
  const g = new THREE.Group(),
    sp = new THREE.Group(),
    k = R0 / 3.285;
  g.add(sp);
  sp.scale.set(k, k, 1);
  const pr = [
    [2.42, -1.25],
    [2.95, -1.28],
    [3.14, -1.05],
    [3.2, -0.5],
    [3.22, 0],
    [3.2, 0.5],
    [3.14, 1.05],
    [2.95, 1.28],
    [2.42, 1.25],
  ].map(a => new THREE.Vector2(...a));
  add(sp, new THREE.LatheGeometry(pr, 56), M.rubber, 0, 0, 0, {rx: PI / 2});
  const n = 30,
    tr = new THREE.InstancedMesh(box(0.42, 0.14, 1.12), M.rubber, n * 2),
    m = new THREE.Matrix4(),
    e = new THREE.Euler();
  for (let i = 0; i < n; i++)
    for (const q0 of [0, 1]) {
      const a = ((i + q0 * 0.5) / n) * PI * 2,
        q = new THREE.Quaternion()
          .setFromEuler(e.set(0, 0, a - PI / 2))
          .multiply(new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), (q0 ? 1 : -1) * 0.5));
      tr.setMatrixAt(i * 2 + q0, m.compose(V(Math.cos(a) * 3.21, Math.sin(a) * 3.21, q0 ? 0.62 : -0.62), q, V(1, 1, 1)));
    }
  tr.castShadow = true;
  sp.add(tr);
  const h = new THREE.Shape();
  h.absarc(0, 0, 2.46, 0, PI * 2);
  for (let i = 0; i < 5; i++) {
    const a = i * PI * 0.4,
      q = new THREE.Path();
    q.absarc(0, 0, 2.06, a + 0.17, a + PI * 0.4 - 0.17);
    q.absarc(0, 0, 0.95, a + PI * 0.4 - 0.38, a + 0.38, true);
    q.closePath();
    h.holes.push(q);
  }
  add(
    sp,
    new THREE.ExtrudeGeometry(h, {
      depth: 0.5,
      bevelEnabled: true,
      bevelSize: 0.05,
      bevelThickness: 0.05,
      bevelSegments: 2,
      curveSegments: 20,
    }),
    yel,
    0,
    0,
    s > 0 ? 0.55 : -1.05,
  );
  add(sp, new THREE.CylinderGeometry(2.44, 2.44, 2.3, 40, 1, true), std(0xe9b900, 0.55, 0, {side: THREE.DoubleSide}), 0, 0, 0, {
    rx: PI / 2,
  });
  add(sp, cyl(0.62, 2.1, 24), yel, 0, 0, 0, {rx: PI / 2});
  add(sp, cyl(0.3, 0.3, 6), silver, 0, 0, s * 1.2, {rx: PI / 2});
  return g;
}
export const wheels = [],
  tie = grp(t1);
const ZW = 8.65;
for (const [x, s, f] of [
  [wbx, -1, 1],
  [wbx, 1, 1],
  [-wbx, -1, 0],
  [-wbx, 1, 0],
]) {
  const p = grp(t1, x, R0, f ? s * 6.35 : s * ZW),
    w = wheel(s);
  p.add(w);
  if (f) {
    w.position.z = s * (ZW - 6.35);
    add(p, cyl(0.32, 2.7, 14), silver, 0, 0, 0);
    add(p, box(1.0, 1.5, 0.8, 0.15), dark, 0, 0, s * 0.4);
    add(p, cyl(0.24, 1.6, 12), silver, 0, 0, s * 1.2, {rx: PI / 2});
    add(p, box(2.5, 0.3, 0.6, 0.1), dark, 1.1, 0.2, -s * 0.1);
  }
  wheels.push({p, w, front: !!f});
}
{
  // cầu trước nhôm cố định, bắt vào tầng dưới bằng hai gối
  add(t1, box(1.5, 0.35, 12.2, 0.1), alu, wbx, R0 + 1.4, 0);
  add(t1, box(1.5, 0.35, 12.2, 0.1), alu, wbx, R0 - 1.4, 0);
  for (const s of [-1, 1]) {
    add(t1, box(1.3, 0.5, 1.6, 0.08), alu, wbx, R0 + 1.83, s * 3.4);
    for (const q of [-0.4, 0.4]) screw(t1, wbx + q, s * 3.4, Y1);
    add(t1, box(0.5, 2.5, 0.5, 0.08), alu, wbx - 0.5, R0, s * 4.4);
  }
  add(tie, cyl(0.17, 12.3, 12), silver, wbx + 2.2, R0 + 0.42, 0, {rx: PI / 2});
  add(tie, cyl(0.14, 1.2, 12), M.brass, wbx + 2.2, R0 + 1.0, -1.0);
  add(tie, box(0.6, 0.5, 0.6, 0.1), dark, wbx + 2.2, R0 + 0.42, -1.0);
  for (const s of [-1, 1]) {
    add(tie, new THREE.SphereGeometry(0.33, 14, 10), M.black, wbx + 2.2, R0 + 0.42, s * 6.2);
    add(tie, cyl(0.13, 0.9, 10), silver, wbx + 2.2, R0 + 0.3, s * 6.2);
  }
}
/* ---------- board ảnh thật ---------- */
const mats = {};
export const pend = [];
const photo = k => {
  if (mats[k]) return mats[k];
  const t = new THREE.Texture(),
    im = new Image();
  im.onload = () => {
    t.image = im;
    t.needsUpdate = true;
  };
  im.src = PHOTOS[k].src;
  pend.push(
    im
      .decode()
      .then(() => {
        t.image = im;
        t.needsUpdate = true;
      })
      .catch(() => {}),
  );
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return (mats[k] = new THREE.MeshPhysicalMaterial({map: t, roughness: 0.5, clearcoat: 0.2, clearcoatRoughness: 0.35}));
};
/* mặt board nằm ngang: ảnh phải = +x, ảnh dưới = +z trước khi xoay */
function board(p, key, x, y, z, th, side) {
  const P = PHOTOS[key],
    [a, b, c, d] = P.box,
    s = P.s,
    [tw, tH] = P.tex,
    cx = (a + c) / 2,
    cy = (b + d) / 2,
    g = grp(p, x, y, z),
    mt = photo(key);
  g.rotation.y = th;
  const quad = (x0, y0, x1, y1, h) => {
    const G = new THREE.PlaneGeometry((x1 - x0) / s, (y1 - y0) / s),
      U = G.attributes.uv;
    for (let i = 0; i < 4; i++) U.setXY(i, (U.getX(i) ? x1 : x0) / tw, 1 - (U.getY(i) ? y0 : y1) / tH);
    add(g, G, mt, ((x0 + x1) / 2 - cx) / s, h + 0.004, ((y0 + y1) / 2 - cy) / s, {rx: -PI / 2, cast: false});
  };
  const t = 0.16;
  add(g, box((c - a) / s, t, (d - b) / s), side, 0, t / 2, 0);
  quad(a, b, c, d, t);
  for (const [x0, y0, x1, y1, h] of P.up) {
    const f = h > 0.5 && h != 1 ? M.black : M.alu;
    add(
      g,
      box((x1 - x0) / s, h, (y1 - y0) / s),
      h >= 1.2 || h == 1 || h == 0.32 || h == 0.28 || h == 0.26 ? M.alu : M.blackR,
      ((x0 + x1) / 2 - cx) / s,
      t + h / 2,
      ((y0 + y1) / 2 - cy) / s,
    );
    quad(x0, y0, x1, y1, t + h);
  }
  g.userData.pt = (px, py, h = 0.2) => V((px - cx) / s, t + h, (py - cy) / s);
  return g;
}
const module = (p, x, y, z, w, d, mat, draw) => {
  const g = grp(p, x, y, z);
  add(g, box(w, 0.16, d, 0.04), mat, 0, 0.08, 0);
  draw(g);
  return g;
};
const chip = (g, x, z, w, d, h = 0.16) => add(g, box(w, h, d, 0.02), M.blackR, x, 0.16 + h / 2, z),
  hdr = (g, x, z, n, ax = 'x', h = 0.85) => {
    for (let i = 0; i < n; i++) {
      const o = (i - (n - 1) / 2) * 0.254,
        X = x + (ax == 'x' ? o : 0),
        Z = z + (ax == 'z' ? o : 0);
      add(g, box(0.24, 0.25, 0.24), M.blackR, X, 0.28, Z);
      add(g, box(0.064, h, 0.064), M.brass, X, 0.16 + h / 2, Z, {cast: false});
    }
  },
  term = (g, x, z, n = 2, ry = 0) => {
    const q = grp(g, x, 0.16, z);
    q.rotation.y = ry;
    add(q, box(n * 0.5, 0.95, 0.8, 0.05), M.blue, 0, 0.47, 0);
    for (let i = 0; i < n; i++) add(q, cyl(0.16, 0.06, 12), M.steel, (i - (n - 1) / 2) * 0.5, 0.96, 0, {cast: false});
  };
const label = (txt, w, h, col = '#fff', bg = '#111') =>
  std(0xffffff, 0.6, 0, {
    map: texCanvas(256, Math.round((256 * h) / w), (c, W, H) => {
      c.fillStyle = bg;
      c.fillRect(0, 0, W, H);
      c.fillStyle = col;
      const L = txt.split('\n');
      let f = Math.min((H / L.length) * 0.62, 200);
      c.font = `700 ${f}px Barlow,Arial`;
      while (Math.max(...L.map(t => c.measureText(t).width)) > W * 0.9) {
        f *= 0.92;
        c.font = `700 ${f}px Barlow,Arial`;
      }
      c.textAlign = 'center';
      L.forEach((t, i) => c.fillText(t, W / 2, (H / L.length) * (i + 0.5) + f * 0.34));
    }),
  });
const top = (g, txt, w, d, x, y, z, col, bg) =>
  add(g, new THREE.PlaneGeometry(w, d), label(txt, w, d, col, bg), x, y, z, {rx: -PI / 2, cast: false});

/* ---------- linh kiện ---------- */
export const parts = {};
const reg = (id, g, tier, o) => {
  parts[id] = {id, g, tier, ...o};
  g.traverse(m => {
    m.userData.part = id;
  });
  return g;
};
const E = 'Estimated',
  PR = 'Proposed',
  OK = 'Đã chốt',
  ALT = 'Phương án',
  comm = 'Wikimedia Commons, CC BY-SA 4.0',
  OPN = 'Tùy chọn, không nằm trong BOM chính thức';
/* chân đế nylon cách điện, vít trên board, vít dưới tấm khung; ps theo toạ độ xe */
const footG = grp(t2),
  feet = ps => {
    for (const [x, z] of ps) {
      foot(footG, x, z, Y2, Y2 + 0.9);
      screw(footG, x, z, Y2 + 1.06);
      screw(footG, x, z, Y2 - TH, true);
    }
  };
const legs = (g, xs, zs, h) => {
  for (const x of xs) for (const z of zs) foot(g, x, z, -h, 0);
};
const B2 = Y2 + 0.9;
let mast,
  camPf,
  mastP = [];
{
  // tầng trên, bên trái: Vision
  const pi = board(t2, 'pi', -10.8, B2, -4.35, PI, M.pcbG);
  feet([
    [-7.0, -6.8],
    [-7.0, -1.9],
    [-12.8, -6.8],
    [-12.8, -1.9],
  ]);
  const fc = pi.userData.pt(323, 176, 1.0),
    fan = grp(pi, fc.x, fc.y + 0.012, fc.z);
  add(fan, cyl(1.09, 0.012, 36), M.blackR, 0, 0, 0, {cast: false});
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * 2 * PI,
      b = add(fan, box(0.62, 0.03, 0.13), std(0x4a5056, 0.5), Math.cos(a) * 0.76, 0.02, Math.sin(a) * 0.76, {cast: false});
    b.rotation.y = -a + 0.55;
  }
  add(fan, cyl(0.44, 0.05, 24), std(0xe8e6dc, 0.6), 0, 0.02, 0, {cast: false});
  pi.userData.fan = fan;
  reg('pi', pi, 2, {
    n: 'Raspberry Pi 5 8GB',
    s: OK,
    c: C.vision,
    role: 'Vision ECU. Nhận ảnh từ camera, chạy perception và gửi ba frame 0x080, 0x100, 0x180.',
    f: [
      'microSD 128 GB',
      'Active Cooler: board thật của nhóm đã gắn sẵn tản nhiệt và quạt',
      'Nguồn 5 V/5 A qua USB-C, lấy từ DC-DC riêng',
      'CAN qua controller ngoài và SocketCAN',
    ],
    shot: 'pi',
    cr: 'Ảnh thật của nhóm ADAS-Vehicle',
  });
  mast = grp(t2, 14.35, Y2, 0);
  for (const s of [-1, 1]) {
    mastP.push(post(mast, 0, s * 1.55, 0, 2.9));
    screw(mast, 0, s * 1.55, -TH, true);
  }
  camPf = grp(mast);
  for (const s of [-1, 1]) screw(camPf, 0, s * 1.55, 3.05);
  add(camPf, box(1.3, 0.16, 4.2, 0.05), alu, 0, 2.98, 0);
  for (const s of [-1, 1]) {
    add(camPf, box(0.9, 2.4, 0.16, 0.05), alu, 0.0, 4.2, s * 1.62);
    add(camPf, cyl(0.42, 0.35, 20), M.blackR, 0, 4.75, s * 1.85, {rx: PI / 2});
  }
  const cam = grp(camPf, 0, 4.75, 0);
  add(cam, box(0.16, 2.7, 3.0, 0.05), alu, 0.12, -0.05, 0);
  {
    const P = PHOTOS.cam,
      b = board(cam, 'cam', 0, 0, 0, 0, M.pcbG);
    b.setRotationFromMatrix(new THREE.Matrix4().makeBasis(V(0, 0, -1), V(1, 0, 0), V(0, -1, 0)));
    b.position.set(0.45, 0.2, 0);
    const [lx, ly, lr] = P.lens,
      s = P.s,
      c = b.userData.pt(lx, ly, 0);
    add(b, cyl(lr / s, 0.35, 28), M.blackR, c.x, 0.16 + 0.67, c.z);
    const l = add(
      b,
      cyl((lr / s) * 0.5, 0.05, 24),
      new THREE.MeshPhysicalMaterial({color: 0x0c1830, roughness: 0.02, clearcoat: 1, envMapIntensity: 3}),
      c.x,
      1.03,
      c.z,
    );
    cam.userData.lens = l;
    for (const [x, y] of [
      [-1.05, -1.0],
      [1.05, -1.0],
      [-1.05, 0.25],
      [1.05, 0.25],
    ]) {
      add(b, cyl(0.2, 0.14, 14), silver, x, 0.23, y, {cast: false});
      foot(b, x, y, -0.25, 0);
    }
  }
  mast.userData.cam = cam;
  reg('cam', mast, 2, {
    n: 'Camera Module 3',
    s: ALT,
    c: C.vision,
    role: 'Nguồn ảnh cho perception, đặt ở đầu xe và nối CSI vào Pi 5. Bản thường 66° hoặc Wide 102° chưa chốt.',
    f: ['Sony IMX708 12 MP, autofocus', 'FoV ngang 66° hoặc 102° (theo BOM)', 'Giá đỡ chỉnh được độ cao và góc chúi: Proposed'],
    shot: 'cam',
    cr: 'Raspberry Pi Ltd, CC BY-SA 4.0',
  });
  reg(
    'mcp',
    module(t2, -3.4, Y2 + 0.7, -4.2, 2.8, 4.4, M.pcbB, g => {
      chip(g, 0, 0.1, 0.75, 1.2);
      add(g, box(0.42, 0.32, 1.1, 0.15), alu, 0.85, 0.32, -1.0);
      hdr(g, -1.1, 0, 7, 'z');
      hdr(g, 1.1, 0.9, 4, 'z');
      top(g, 'MCP2515', 1.1, 0.4, 0, 0.33, 0.1, '#cfd6dc', '#1c1f22');
      legs(g, [-1.2, 1.2], [-2, 2], 0.7);
    }),
    2,
    {
      n: 'MCP2515',
      s: ALT,
      c: C.can,
      role: 'CAN controller cho Pi 5 qua SPI và IRQ. Là phương án bring-up trong BOM, module cụ thể chưa chọn.',
      f: ['Kiểm tra mức logic 3,3 V', 'Kiểm tra tần số oscillator theo module', 'Hình khối trên xe là minh hoạ'],
      shot: 'mcp',
      cr: 'Seeed Wiki, ' + comm + ' (board ví dụ)',
    },
  );
}
const sn = (x, z, ry = 0) => {
  const g = module(t2, x, Y2 + 0.7, z, 2.6, 1.7, M.pcbG, g => {
    chip(g, 0, 0, 0.5, 0.4, 0.15);
    hdr(g, -0.95, 0, 4, 'z');
    term(g, 0.75, 0, 2, PI / 2);
    top(g, 'VP230', 0.46, 0.2, 0, 0.32, 0, '#cfd6dc', '#1c1f22');
    for (const q of [-1, 1]) foot(g, -0.15, q * 0.5, -0.7, 0);
  });
  g.rotation.y = ry;
  return g;
};
const snI = w => ({
  n: 'SN65HVD230 · ' + w,
  s: OK,
  c: C.can,
  role: `CAN transceiver 3,3 V của ${w} ECU: đổi TXD/RXD thành cặp CANH/CANL.`,
  f: ['Nguồn 3,3 V, decoupling sát VCC', 'Controller TX → D, R → controller RX', 'Tổng cộng 3 chiếc, mỗi ECU một chiếc'],
  shot: 'sn',
  cr: 'Pinout tự vẽ trong repo theo datasheet TI',
});
reg('snV', sn(0.2, -4.2, 0), 2, snI('Vision'));
reg('snC', sn(-0.5, 2.1, PI / 2), 2, snI('Central'));
reg('snB', sn(4.0, 1.7, PI / 2), 2, snI('BCM'));
{
  // tầng trên, bên phải: Central và BCM; trunk chạy giữa
  const h = board(t2, 'h7', -9.2, B2, 3.95, -PI / 2, M.white);
  feet([
    [-3.0, 1.0],
    [-3.3, 6.9],
    [-14.8, 1.0],
    [-14.8, 6.9],
  ]);
  reg('h7', h, 2, {
    n: 'NUCLEO-H743ZI',
    s: OK,
    c: C.central,
    role: 'Central ECU. Chạy FreeRTOS, phân xử AEB và LKA, PID, điều khiển servo lái và motor.',
    f: [
      'STM32H743ZIT6, Cortex-M7 400 MHz',
      'FDCAN chạy Classical CAN 500 kbit/s',
      'Pin mux chưa chốt',
      'Nguồn 5 V từ DC-DC, không nối thẳng vào pack',
    ],
    shot: 'h7',
    cr: 'Ảnh thật của nhóm ADAS-Vehicle',
  });
  const b = board(t2, 'bp', 4.75, Y2 + 0.8, 5.05, 0, M.pcbB);
  {
    const P = PHOTOS.bp,
      [x, y, r] = P.dia,
      c = b.userData.pt(x, y, 0),
      k = (r / P.s) * 1.24,
      m = add(b, box(k, 0.14, k), M.blackR, c.x, 0.23, c.z);
    m.rotation.y = PI / 4;
    const G = new THREE.PlaneGeometry(k, k),
      U = G.attributes.uv,
      R = r * 0.88;
    [
      [-1, 0],
      [0, -1],
      [0, 1],
      [1, 0],
    ].forEach(([u, v], i) => U.setXY(i, (x + u * R) / P.tex[0], 1 - (y + v * R) / P.tex[1]));
    const q = add(b, G, photo('bp'), c.x, 0.305, c.z, {cast: false});
    q.rotation.set(-PI / 2, 0, PI / 4);
  }
  legs(b, [-2.1, 2.1], [0], 0.8);
  reg('f1', b, 2, {
    n: 'STM32F103 Blue Pill',
    s: OK,
    c: C.bcm,
    role: 'BCM/Cockpit ECU. Debounce nút hỗ trợ, gửi 0x280, hiển thị trạng thái Central xác nhận qua 0x200.',
    f: ['STM32F103C8T6, bxCAN', 'Nút, hiển thị và cảnh báo'],
    shot: 'bp',
    cr: 'Avandalen, ' + comm,
  });
  reg(
    'hmi',
    module(t2, 5.0, Y2 + 0.7, -4.1, 4.6, 4.4, M.black, g => {
      add(g, box(3.0, 0.35, 2.0, 0.05), M.blackR, -0.6, 0.33, -1.0);
      g.userData.scr = add(
        g,
        new THREE.PlaneGeometry(2.7, 1.5),
        new THREE.MeshBasicMaterial({color: 0xffffff, toneMapped: false, fog: false}),
        -0.6,
        0.515,
        -1.0,
        {cast: false, rx: -PI / 2},
      );
      g.userData.btn = add(g, cyl(0.55, 0.6, 20), std(0x2b9a46, 0.4), -1.3, 0.5, 1.15);
      add(g, box(1.4, 0.3, 1.4, 0.05), M.blackR, -1.3, 0.3, 1.15);
      add(g, cyl(0.6, 0.75, 24), M.blackR, 1.2, 0.55, 1.1);
      g.userData.led = add(
        g,
        new THREE.SphereGeometry(0.24, 14, 10),
        std(0xff3b30, 0.3, 0, {emissive: 0xff2a1c, emissiveIntensity: 0}),
        1.6,
        0.36,
        -1.0,
      );
      legs(g, [-1.9, 1.9], [-1.8, 1.8], 0.7);
    }),
    2,
    {
      n: 'Nút, hiển thị, còi',
      s: PR,
      c: C.bcm,
      role: 'Giao diện của BCM: nút hỗ trợ, màn hình trạng thái và cảnh báo TSR/AEB.',
      f: ['Repo mới ghi chức năng, chưa chọn linh kiện', 'Hình khối là minh hoạ'],
    },
  );
  reg(
    'usb',
    (() => {
      const g = grp(t2, 10.5, Y2, 4.2);
      g.rotation.y = PI / 2;
      add(g, box(2.6, 1.5, 5.4, 0.2), M.black, 0, 0.77, 0);
      top(g, 'USB-CAN-FD', 4.6, 1.1, 0, 1.53, 0, '#f0600c', '#141619').rotation.set(-PI / 2, 0, PI / 2);
      add(g, box(1, 0.6, 0.9, 0.05), alu, 0, 0.7, 2.9);
      add(g, box(1.6, 0.8, 0.6, 0.05), M.green, 0, 0.7, -2.9);
      return g;
    })(),
    2,
    {
      n: 'Waveshare USB-CAN-FD',
      s: OK,
      c: C.can,
      role: 'Nối PC vào CAN bus để log và gửi frame khi bring-up. Tab CAN có ô gửi frame thử từ PC.',
      f: ['Dùng ở tốc độ Classical CAN 500 kbit/s', 'Kích thước vỏ: Estimated'],
    },
  );
  const tm = (x, id, w) =>
    reg(
      id,
      (() => {
        const g = grp(t2, x, Y2, -0.75);
        add(g, box(1.3, 0.35, 1.6, 0.08), M.yellow, 0, 0.18, 0);
        add(g, cyl(0.2, 0.8, 14), std(0xd8c39a, 0.6), 0, 0.62, 0, {rx: PI / 2});
        for (const [q, c] of [
          [-0.25, 0x7a4a21],
          [-0.1, 0xb3261c],
          [0.05, 0x7a4a21],
          [0.27, 0xc9a24b],
        ])
          add(g, cyl(0.205, 0.07, 14), std(c, 0.6), 0, 0.62, q, {rx: PI / 2, cast: false});
        return g;
      })(),
      2,
      {
        n: 'Termination 120 Ω · ' + w,
        s: OK,
        c: C.can,
        role: 'Kết thúc trunk CAN. Đúng hai điện trở ở hai đầu vật lý, đo CANH–CANL khi tắt nguồn được khoảng 60 Ω.',
        f: ['Tính cả điện trở tích hợp trên module nếu jumper đang bật'],
        shot: 'res',
        cr: 'Inductiveload, Public domain',
      },
    );
  tm(-15.9, 'rA', 'đầu sau');
  tm(11.0, 'rB', 'đầu trước');
  reg(
    'stop',
    (() => {
      const g = grp(t2, 11.2, Y2, -4.6);
      add(g, box(2.6, 1.2, 2.6, 0.2), M.yellow, 0, 0.6, 0);
      add(g, cyl(0.55, 0.7, 16), M.dark, 0, 1.4, 0);
      g.userData.cap = add(g, cyl(1.05, 0.65, 24, 0.95), M.red, 0, 1.95, 0);
      return g;
    })(),
    2,
    {
      n: 'Nút ngắt truyền động',
      s: PR,
      c: C.aeb,
      role: 'Cắt nguồn driver motor độc lập với firmware. Repo yêu cầu có nút này trước khi chạy xe.',
      f: ['Bấm “Ngắt truyền động” ở tab Lái để thử', 'Loại nút chưa chọn'],
    },
  );
  reg(
    'imu',
    module(t2, -1.2, Y2 + 0.5, 5.95, 1.8, 1.4, std(0x6a2fa0, 0.5), g => {
      chip(g, 0.1, 0, 0.4, 0.4, 0.1);
      hdr(g, -0.7, 0, 4, 'z', 0.7);
      top(g, 'IMU', 0.5, 0.24, 0.55, 0.17, 0.42, '#fff', '#6a2fa0');
      legs(g, [0.6], [-0.45, 0.45], 0.5);
    }),
    2,
    {
      n: 'IMU',
      s: PR,
      opt: 'imu',
      c: C.act,
      role: 'Đo tốc độ quay và gia tốc để minh hoạ hướng, chuyển động của xe.',
      f: [OPN, 'Có thể dùng để kiểm tra chéo Heading error khi vào cua'],
    },
  );
}
{
  // tầng dưới: chấp hành
  const mot = (s, id, w) =>
    reg(
      id,
      (() => {
        const g = grp(t1, -wbx, R0, 0);
        add(g, cyl(1.82, 2.4, 36), alu, 0, 0, s * 3.2, {rx: PI / 2});
        add(g, cyl(1.85, 2.2, 36), dark, 0, 0, s * 5.5, {rx: PI / 2});
        add(g, cyl(0.9, 0.35, 24), silver, 0, 0.0, s * 6.77, {rx: PI / 2});
        add(g, cyl(0.3, 1.5, 16), silver, 0, 0, s * 7.5, {rx: PI / 2});
        add(g, cyl(1.5, 0.2, 30), M.black, 0, 0, s * 1.95, {rx: PI / 2});
        for (const q of [-1.25, 1.25]) add(g, box(0.3, 0.5, 0.3), M.brass, q, 0.1, s * 1.72);
        add(g, box(3.4, 0.2, 2.6, 0.04), silver, 0, 1.98, s * 5.4);
        add(g, box(3.4, 3.7, 0.2, 0.04), silver, 0, 0.15, s * 6.72);
        for (const q of [-1.2, 1.2]) for (const z of [4.7, 6.1]) screw(g, q, s * z, Y1 - R0 - 0.1);
        return g;
      })(),
      1,
      {
        n: 'Motor giảm tốc ' + w,
        s: E,
        c: C.act,
        role: 'Dẫn động một bánh sau. Central ECU điều khiển lực kéo và phanh qua driver.',
        f: [
          'Repo: motor chưa chọn, số lượng 2 là Proposed',
          'Vẽ theo cỡ motor kim loại 37 mm: Estimated',
          'Bánh 80 mm cần khoảng 265 vòng/phút cho 4 km/h (1,11 m/s)',
        ],
      },
    );
  mot(-1, 'motL', 'trái');
  mot(1, 'motR', 'phải');
  reg(
    'enc',
    (() => {
      const g = grp(t1, -wbx, R0, 0);
      for (const s of [-1, 1]) {
        add(g, cyl(0.95, 0.12, 28), std(0x1f7a4d, 0.5), 0, 0, s * 1.74, {rx: PI / 2});
        add(g, cyl(0.55, 0.22, 24), M.black, 0, 0, s * 1.55, {rx: PI / 2});
        add(g, box(0.9, 0.35, 0.3, 0.03), M.white, 0, 0.72, s * 1.55);
      }
      return g;
    })(),
    1,
    {
      n: 'Wheel encoder',
      s: PR,
      opt: 'enc',
      c: C.act,
      role: 'Phản hồi tốc độ hai bánh sau cho vòng PID tốc độ.',
      f: [OPN, 'Tắt encoder: mô phỏng chạy hở vòng, tốc độ trôi theo điện áp pin'],
    },
  );
  reg(
    'servo',
    (() => {
      const g = grp(t1, 14.5, Y1 + 1.75, 0);
      add(g, box(2.0, 3.4, 4.0, 0.12), M.black, 0, 0, 0);
      add(g, box(1.9, 0.25, 5.6, 0.05), M.black, 0, -0.9, 0);
      for (const s of [-1, 1]) {
        add(g, box(1.7, 0.75, 0.7, 0.05), alu, 0, -1.4, s * 2.45);
        screw(g, 0, s * 2.45, -0.78);
      }
      add(g, cyl(0.38, 1.0, 16), M.brass, 0, -2.2, -1.0);
      const a = grp(g, 0, -2.75, -1.0);
      add(a, box(2.1, 0.22, 0.6, 0.1), M.white, -0.7, 0, 0);
      add(a, cyl(0.45, 0.26, 18), M.white, 0, 0, 0);
      g.userData.arm = a;
      add(g, new THREE.PlaneGeometry(3, 1.2), label('SERVO', 3, 1.2, '#fff', '#b3261c'), 1.02, 0.3, 0, {ry: PI / 2, cast: false});
      return g;
    })(),
    1,
    {
      n: 'Servo lái',
      s: E,
      c: C.act,
      role: 'Đánh lái hai bánh trước theo góc do LKA tính, qua cần servo và thanh lái ngang.',
      f: ['Repo: mã servo chưa chốt', 'Kích thước chuẩn 40 × 20 mm: Estimated', 'Góc lái tối đa trong mô phỏng: 28°'],
      shot: 'servo',
      cr: 'Віктор Ходєєв, Public domain',
    },
  );
  reg(
    'drv',
    module(t1, -12.3, Y1 + 0.6, -3.1, 4.4, 4.6, M.pcbB, g => {
      add(g, box(1.8, 0.9, 2.4, 0.05), dark, 0.2, 0.6, 0);
      for (let i = -4; i <= 4; i++) add(g, box(1.8, 0.5, 0.1), alu, 0.2, 1.0, i * 0.26);
      term(g, 1.75, -1.3, 2, PI / 2);
      term(g, 1.75, 1.3, 2, PI / 2);
      term(g, -1.75, 1.4, 2, PI / 2);
      hdr(g, -1.75, -1.0, 6, 'z', 0.6);
      legs(g, [-1.9, 1.9], [-2.0, 2.0], 0.7);
    }),
    1,
    {
      n: 'Driver motor',
      s: E,
      c: C.act,
      role: 'Nhận PWM từ Central ECU, cấp dòng cho hai motor sau.',
      f: ['Repo: driver chưa chọn', 'Phải chịu được điện áp pack khi sạc đầy', 'Dòng về tránh đi qua GND logic'],
    },
  );
}
/* ---------- pin và nguồn ---------- */
const cellM = std(0x2a8f7a, 0.42),
  nick = std(0xd9dce0, 0.35, 0.9),
  pcC = clear(0xdfeaf0, 0.12, 0.08),
  tray = std(0x1d2125, 0.6);
export const PKX = {s4: 4.35, s2p2: 4.35, s3p2: 6.25, lipo: 5.7}; // nửa chiều dài tới đầu nối
const batG = grp(t1, -1.4, Y1 - 0.1, 0),
  packG = {};
for (const k in PACKS) {
  const P = PACKS[k],
    g = (packG[k] = grp(batG)),
    n = P.k,
    li = P.cell == 'lipo',
    Lx = li ? 10.5 : n * 1.9,
    W = li ? 3.4 : 6.6;
  add(g, box(Lx + 0.7, 0.2, W + 0.7, 0.06), tray, 0, 0.28, 0);
  for (const x of [-1, 1])
    for (const z of [-1, 1]) {
      add(g, box(0.9, 0.14, 0.9, 0.03), alu, x * (Lx / 2 - 0.4), 0.17, z * (W / 2 + 0.55));
      screw(g, x * (Lx / 2 - 0.4), z * (W / 2 + 0.62), 0.24);
      foot(g, x * (Lx / 2 - 1.2), z * 1.2, 0, 0.18);
    }
  if (li) {
    add(g, box(10.5, 2.4, 3.4, 0.3), std(0x24282d, 0.35, 0.2), 0, 1.6, 0);
    top(g, 'LiPo 3S\n11,1 V · assumed', 8, 2.6, -0.3, 2.82, 0, '#15181b', '#f5b800');
  } else {
    for (let i = 0; i < n; i++) {
      const x = (i - (n - 1) / 2) * 1.9,
        f = P.p == 1 ? i % 2 : (i >> 1) % 2;
      add(g, cyl(0.92, 6.3, 28), cellM, x, 1.35, 0, {rx: PI / 2});
      add(g, cyl(0.9, 6.5, 28), nick, x, 1.35, 0, {rx: PI / 2});
      add(g, cyl(0.36, 0.12, 20), nick, x, 1.35, (f ? 1 : -1) * 3.3, {rx: PI / 2});
      add(g, cyl(0.925, 0.25, 28), std(0xf2f2ee, 0.5), x, 1.35, (f ? 1 : -1) * 2.95, {rx: PI / 2});
    }
    for (const s of [-1, 1])
      for (let i = 0; i < n - 1; i++) {
        const same = P.p == 2 && i >> 1 == (i + 1) >> 1,
          on = same || (P.p == 1 ? (i % 2 == 0) == s > 0 : ((i >> 1) % 2 == 0) == s > 0);
        if (on) add(g, box(2.3, 0.7, 0.05), nick, (i - (n - 1) / 2 + 0.5) * 1.9, 1.35, s * 3.3, {cast: false});
      }
    add(g, box(Lx + 0.5, 2.1, 7.1, 0.12), pcC, 0, 1.42, 0, {cast: false}).renderOrder = 2;
    top(
      g,
      P.n.replace('18650 ', '') + '\n' + P.vn.toFixed(1).replace('.', ',') + ' V · assumed',
      Math.min(6.4, Lx - 1.6),
      2.1,
      0,
      2.49,
      0,
      '#15181b',
      '#f5b800',
    );
  }
  for (const x of [-Lx / 2 + 1.3, Lx / 2 - 1.3]) {
    add(g, box(1.0, 0.07, W + 0.62, 0.02), M.blackR, x, li ? 2.86 : 2.53, 0, {cast: false});
    for (const s of [-1, 1]) add(g, box(1.0, li ? 2.6 : 2.3, 0.07, 0.02), M.blackR, x, li ? 1.55 : 1.4, s * (W / 2 + 0.31), {cast: false});
  }
  add(g, box(1.1, 0.8, 1.6, 0.1), M.yellow, PKX[k] - 0.55, 1.0, 0);
  for (const s of [-1, 1]) add(g, cyl(0.18, 0.3, 14), M.brass, PKX[k] + 0.05, 1.0, s * 0.4, {rz: PI / 2});
}
reg('bat', batG, 1, {
  n: 'Battery pack',
  s: PR,
  c: C.act,
  role: 'Pack pin đặt thấp, gần tâm xe, có khay, nắp bảo vệ trong và hai dây đai.',
  f: [],
});
reg(
  'bms',
  module(t1, -2.6, Y1 + 0.5, 5.45, 5.2, 1.9, std(0x7a1f2b, 0.5), g => {
    for (let i = 0; i < 4; i++) chip(g, -1.2 + i * 0.75, 0.35, 0.5, 0.5, 0.12);
    chip(g, 0.2, -0.45, 1.2, 0.5, 0.12);
    add(g, box(0.35, 0.35, 1.3, 0.05), nick, 2.35, 0.3, 0);
    add(g, box(0.35, 0.35, 1.3, 0.05), nick, -2.35, 0.3, 0);
    top(g, 'BMS', 0.8, 0.34, 1.75, 0.18, -0.5, '#fff', '#7a1f2b');
    legs(g, [-1.8, 1.8], [-0.6, 0.6], 0.6);
  }),
  1,
  {
    n: 'Mạch bảo vệ BMS',
    s: PR,
    c: C.aeb,
    role: 'Cân bằng cell, chống xả quá mức, quá dòng và ngắn mạch. Số cell của BMS phải khớp số S của pack.',
    f: ['Chọn dòng ngắt theo dòng đỉnh đo được', '4S1P, 2S2P, 3S2P và LiPo dùng BMS khác nhau'],
  },
);
reg(
  'fuse',
  (() => {
    const g = grp(t1, -7.4, Y1 - 0.1, 5.25);
    add(g, box(2.6, 0.9, 1.2, 0.12), M.blackR, 0, 0.55, 0);
    add(g, box(1.3, 0.62, 0.35, 0.05), std(0xd9372c, 0.4), 0, 1.15, 0);
    add(g, box(2.0, 0.55, 1.0, 0.1), pcC, 0, 1.25, 0, {cast: false});
    return g;
  })(),
  1,
  {n: 'Cầu chì chính', s: PR, c: C.aeb, role: 'Cắt mạch khi quá dòng, đặt sát pack nhất có thể.', f: ['Trị số chọn theo dòng đo thực tế']},
);
reg(
  'msw',
  (() => {
    const g = grp(t1, -16.0, Y1 - 0.1, 2.5);
    add(g, box(1.3, 1.4, 2.2, 0.12), M.blackR, 0, 0.8, 0);
    const r = add(g, box(0.2, 0.8, 1.3, 0.08), M.red, -0.7, 0.85, 0);
    r.rotation.z = 0.16;
    for (const s of [-1, 1]) add(g, box(0.3, 0.16, 0.5), M.brass, 0.75, 0.65, s * 0.5);
    return g;
  })(),
  1,
  {
    n: 'Công tắc nguồn chính',
    s: PR,
    c: C.act,
    role: 'Đóng, cắt toàn bộ nguồn sau cầu chì. Đặt ở đuôi xe để với tay tới.',
    f: ['Dòng định mức phải lớn hơn trị số cầu chì'],
  },
);
reg(
  'pdb',
  module(t1, -12.3, Y1 + 0.6, 3.2, 4.4, 4.4, M.black, g => {
    for (const z of [-1.65, -0.55, 0.55, 1.65]) {
      term(g, 1.7, z, 2, PI / 2);
      add(g, box(0.7, 0.45, 0.28, 0.04), std(0xd98a1f, 0.4), 0.55, 0.4, z);
      add(g, new THREE.SphereGeometry(0.09, 10, 8), std(0x35ff6a, 0.3, 0, {emissive: 0x1fdc55, emissiveIntensity: 1.6}), -0.1, 0.22, z, {
        cast: false,
      });
    }
    term(g, -1.7, 0, 2, PI / 2);
    add(g, box(0.5, 0.1, 3.6), M.brass, -0.75, 0.2, 0);
    legs(g, [-1.9, 1.9], [-1.95, 1.95], 0.7);
  }),
  1,
  {
    n: 'Power Distribution Board',
    s: PR,
    c: C.act,
    role: 'Chia nguồn thành bốn nhánh có cầu chì riêng: driver motor, Pi 5, MCU và CAN, servo. GND các nhánh gặp nhau tại đây.',
    f: [OPN, 'Repo yêu cầu bảo vệ đầu vào và tách nhánh motor khỏi logic'],
  },
);
const dc = (id, x, z, w, d, t, o) =>
  reg(
    id,
    module(t1, x, Y1 + 0.6, z, w, d, M.pcbG, g => {
      add(g, cyl(d * 0.27, 0.7, 20), dark, 0.15, 0.5, -0.1);
      chip(g, -w * 0.2, d * 0.24, 0.5, 0.45);
      term(g, -w / 2 + 0.4, 0, 2, PI / 2);
      term(g, w / 2 - 0.4, 0, 2, PI / 2);
      legs(g, [-w / 2 + 0.3, w / 2 - 0.3], [-d / 2 + 0.25, d / 2 - 0.25], 0.7);
      top(g, t, 1.0, 0.32, w * 0.14, 0.861, -0.1, '#fff', '#23282d');
    }),
    1,
    o,
  );
dc('buck', 8.0, 3.3, 4.2, 2.7, '5V 5A', {
  n: 'DC-DC 5 V/5 A cho Pi 5',
  s: PR,
  c: C.vision,
  role: 'Hạ điện áp pack xuống 5 V/5 A cho Raspberry Pi 5. Không nối pack thẳng vào Pi.',
  f: [
    'Mức 5 V/5 A theo BOM',
    'Dải đầu vào phải bao trùm từ pack cạn tới sạc đầy',
    'Pack 2S cạn khoảng 6 V: cần loại sụt áp thấp hoặc buck-boost',
  ],
});
dc('bk2', 8.0, -4.2, 2.9, 1.9, '5V', {
  n: 'DC-DC 5 V cho MCU và CAN',
  s: PR,
  c: C.central,
  role: 'Nguồn cho NUCLEO và Blue Pill. 3,3 V cho SN65HVD230 lấy từ board của từng ECU.',
  f: ['Tách khỏi nhánh Pi 5 để nhiễu tải không ảnh hưởng MCU', 'Module cụ thể chưa chọn'],
});
dc('bec', 8.0, -1.55, 2.9, 1.9, '6V', {
  n: 'Nguồn servo 6 V',
  s: PR,
  c: C.act,
  role: 'Nguồn riêng cho servo lái, chịu dòng đỉnh khi servo đảo chiều.',
  f: ['Điện áp chọn theo servo', 'Module cụ thể chưa chọn'],
});
export const MECH = new Set(['motL', 'motR', 'servo', 'enc']);
/* kẹp cáp và dây rút */
const clipG = [grp(t1), grp(t2)],
  clip = (i, x, y, z, w, h) => {
    const g = grp(clipG[i], x, y, z);
    add(g, box(0.8, 0.1, w + 0.5, 0.03), M.blackR, 0, 0.05, 0);
    add(g, box(0.28, 0.08, w + 0.16, 0.03), M.blackR, 0, h, 0, {cast: false});
    for (const s of [-1, 1]) add(g, box(0.28, h, 0.08, 0.02), M.blackR, 0, h / 2, s * (w / 2 + 0.06), {cast: false});
  };
for (const x of [-4.2, 0.4, 4.4]) clip(0, x, Y1 - 0.1, -4.95, 1.5, 1.35);
for (const x of [-11.2, 1.0, 8.6]) clip(1, x, Y2, -0.75, 0.7, 0.95);
for (const x of [-2.6, 3.0, 8.2]) clip(1, x, Y2, -7.0, 1.35, 0.5);
clip(1, 4.4, Y2, 6.95, 0.3, 0.5);
/* ---------- dây nối: màu theo loại, không gán số chân ---------- */
export const wireRoot = grp(car);
export const OFF = [0, 0, 0, 0, 0];
car.scale.setScalar(1);
car.updateMatrixWorld(true);
const lp = (id, px, py, h) => {
  const g = parts[id].g;
  g.updateMatrixWorld(true);
  const v = g.localToWorld((Array.isArray(px) ? V(...px) : g.userData.pt(px, py, h)).clone());
  return [parts[id].tier, v.x, v.y, v.z];
};
export const GC = {
  pow: '#e02a1f',
  gnd: '#111315',
  can: '#f0600c',
  spi: '#2f74e6',
  csi: '#e6e9ec',
  trx: '#23a55a',
  ctl: '#f2c200',
  hmi: '#8d5be0',
};
export const GR = {
  pow: 'Nguồn +',
  gnd: 'GND',
  can: 'CAN',
  spi: 'SPI và IRQ',
  csi: 'CSI camera',
  trx: 'TX/RX',
  ctl: 'Tín hiệu điều khiển',
  hmi: 'Nút, hiển thị',
};
const PG = ['pow', 'gnd'],
  TR = ['trx', 'trx', 'pow', 'gnd'],
  CN = ['can', 'can'],
  Lw = '#ffd23f',
  tz = -0.75,
  ty = Y2 + 0.62,
  h7 = (x, y) => lp('h7', x, y, 0.9),
  S = id => lp(id, [-0.95, 0.95, 0]),
  SO = id => lp(id, [1.2, 0.55, 0]),
  NC = 'Số chân chưa chốt.',
  a = Y1 + 0.3,
  b = Y1 + 0.8;
export const wires = [
  {
    id: 'csi',
    g: ['csi'],
    n: 'Camera Module 3 → Pi 5',
    d: 'CSI, cáp dẹt chạy dọc mép trái tầng trên.',
    rib: 1.3,
    cam: 3,
    p: [
      [2, 14.95, Y2 + 3.75, 0],
      [2, 15.35, Y2 + 2.8, 0],
      [2, 15.45, Y2 + 1.5, 0],
      [2, 15.05, Y2 + 0.55, -1.0],
      [2, 14.5, Y2 + 0.35, -3.4],
      [2, 14.0, Y2 + 0.35, -5.2],
      [2, 12.6, Y2 + 0.3, -6.7],
      [2, 10.6, Y2 + 0.3, -7.0],
      [2, -4, Y2 + 0.3, -7.0],
      [2, -8.6, Y2 + 2.7, -7.5],
      [2, -10.6, Y2 + 2.8, -7.2],
      lp('pi', 395, 405, 0.45),
    ],
  },
  {
    id: 'spi',
    g: ['spi', 'spi', 'spi', 'spi', 'spi', 'pow', 'gnd'],
    n: 'Pi 5 ↔ MCP2515',
    d: 'SPI (MOSI, MISO, SCLK, CE), IRQ, nguồn 3,3 V và GND. ' + NC,
    p: [lp('pi', 160, 35, 1.0), [2, -7.6, Y2 + 3.4, -2.2], [2, -5.6, Y2 + 3.0, -3.6], lp('mcp', [-1.1, 0.95, 0])],
    fan: 0.254,
  },
  {
    id: 'txV',
    g: TR,
    n: 'MCP2515 ↔ SN65HVD230 Vision',
    d: 'TXD, RXD, 3,3 V, GND.',
    p: [lp('mcp', [1.1, 0.95, 0.9]), [2, -1.7, Y2 + 2.6, -3.5], S('snV')],
    fan: 0.254,
  },
  {
    id: 'stV',
    g: CN,
    n: 'SN65HVD230 Vision → trunk',
    d: 'CANH/CANL, nhánh rẽ ngắn.',
    p: [SO('snV'), [2, 1.95, Y2 + 1.0, -3.2], [2, 1.8, ty, tz]],
    fan: 0.22,
    r: 0.1,
  },
  {
    id: 'fd',
    g: TR,
    n: 'STM32H743ZI ↔ SN65HVD230 Central',
    d: 'FDCAN TX/RX, 3,3 V, GND. ' + NC,
    p: [h7(70, 470), [2, -9.0, Y2 + 3.2, 1.3], [2, -3.4, Y2 + 2.9, 2.0], [2, -1.3, Y2 + 2.5, 3.4], S('snC')],
    fan: 0.22,
  },
  {
    id: 'stC',
    g: CN,
    n: 'SN65HVD230 Central → trunk',
    d: 'CANH/CANL, nhánh rẽ ngắn.',
    p: [SO('snC'), [2, -0.5, Y2 + 1.0, 0.2], [2, -0.5, ty, tz]],
    fan: 0.22,
    r: 0.1,
  },
  {
    id: 'bx',
    g: TR,
    n: 'STM32F103 ↔ SN65HVD230 BCM',
    d: 'bxCAN TX/RX, 3,3 V, GND. ' + NC,
    p: [lp('f1', 250, 35, 0.3), [2, 4.6, Y2 + 2.3, 3.9], S('snB')],
    fan: 0.254,
  },
  {
    id: 'stB',
    g: CN,
    n: 'SN65HVD230 BCM → trunk',
    d: 'CANH/CANL, nhánh rẽ ngắn.',
    p: [SO('snB'), [2, 4.0, Y2 + 1.0, 0], [2, 4.0, ty, tz]],
    fan: 0.22,
    r: 0.1,
  },
  {
    id: 'trunk',
    g: CN,
    n: 'CAN trunk 500 kbit/s',
    d: 'Cặp xoắn CANH/CANL, 120 Ω ở hai đầu.',
    twist: 1,
    p: [
      [2, -15.3, ty, tz],
      [2, -6, ty, tz],
      [2, 3, ty, tz],
      [2, 10.4, ty, tz],
    ],
    r: 0.13,
  },
  {
    id: 'stU',
    g: CN,
    n: 'USB-CAN-FD → trunk',
    d: 'CANH/CANL để log và gửi frame từ PC.',
    p: [lp('usb', [0, 0.75, -3.2]), [2, 6.9, Y2 + 0.9, 2.6], [2, 7.4, Y2 + 0.8, 0.6], [2, 7.4, ty, tz]],
    fan: 0.22,
    r: 0.1,
  },
  {
    id: 'pwm',
    g: ['ctl', 'ctl', 'ctl', 'ctl'],
    n: 'STM32H743ZI → Driver motor',
    d: 'PWM và chiều cho hai motor. ' + NC,
    p: [
      h7(368, 600),
      [2, -10.4, Y2 + 3.0, 7.0],
      [2, -4.6, Y2 + 2.8, 6.8],
      [2, -0.8, Y2 + 2.4, 5.0],
      [2, 1.0, Y2 + 0.9, 4.2],
      [1, 1.0, Y1 + 4.1, 4.2],
      [1, -1.5, Y1 + 3.3, 3.6],
      [1, -7.0, Y1 + 3.3, 2.2],
      [1, -11.5, Y1 + 3.3, -1.2],
      [1, -14.7, Y1 + 2.6, -3.0],
      lp('drv', [-1.75, 0.7, -1.0]),
    ],
    fan: 0.25,
  },
  {
    id: 'srv',
    g: ['ctl'],
    n: 'STM32H743ZI → Servo lái',
    d: 'PWM góc lái. ' + NC,
    p: [
      h7(368, 330),
      [2, -6.4, Y2 + 2.4, 7.3],
      [2, -3.2, Y2 + 2.0, 7.3],
      [2, -1.0, Y2 + 0.9, 7.15],
      [2, 1.4, Y2 + 0.3, 6.95],
      [2, 7.6, Y2 + 0.3, 6.9],
      [2, 12.2, Y2 + 0.3, 6.3],
      [2, 14.2, Y2 + 0.4, 5.1],
      [2, 14.7, Y2 + 0.25, 3.6],
      [2, 14.7, Y2 - 1.0, 3.1],
      [1, 14.6, Y1 + 3.0, 2.8],
      lp('servo', [-0.6, 0.4, 2.0]),
    ],
    r: 0.1,
  },
  {
    id: 'enw',
    opt: 'enc',
    g: ['ctl', 'ctl', 'pow', 'gnd'],
    n: 'Encoder → STM32H743ZI',
    d: 'Hai kênh A/B, nguồn và GND. ' + NC,
    p: [
      lp('enc', [0.2, 0.95, 1.55]),
      [1, -9.7, Y1 - 0.7, 0.6],
      [1, -9.3, Y1 + 0.8, 0.2],
      [1, -10.0, Y1 + 2.9, 0.9],
      [1, -14.6, Y1 + 3.5, 3.0],
      [1, -16.5, Y1 + 4.0, 3.55],
      [2, -16.55, Y2 + 0.4, 3.6],
      [2, -16.2, Y2 + 2.1, 3.6],
      [2, -14.4, Y2 + 3.2, 4.6],
      h7(368, 520),
    ],
    fan: 0.17,
    r: 0.06,
  },
  {
    id: 'imw',
    opt: 'imu',
    g: ['ctl', 'ctl', 'pow', 'gnd'],
    n: 'IMU → STM32H743ZI',
    d: 'SPI hoặc I²C, chưa chốt.',
    p: [lp('imu', [-0.7, 0.75, 0]), [2, -2.6, Y2 + 2.0, 6.1], [2, -4.0, Y2 + 2.6, 6.4], h7(368, 280)],
    fan: 0.2,
    r: 0.06,
  },
  {
    id: 'mL',
    g: ['pow', 'pow'],
    c: ['#e02a1f', '#7d1a14'],
    n: 'Driver motor → Motor trái',
    d: 'M+ và M−, đảo cực theo chiều quay nên không phải GND.',
    p: [lp('drv', [1.75, 0.9, -1.3]), [1, -9.4, Y1 + 1.1, -3.2], [1, -9.2, Y1 - 0.2, -1.5], lp('motL', [1.3, 0.35, -1.6])],
    fan: 0.35,
    r: 0.12,
  },
  {
    id: 'mR',
    g: ['pow', 'pow'],
    c: ['#e02a1f', '#7d1a14'],
    n: 'Driver motor → Motor phải',
    d: 'M+ và M−, đảo cực theo chiều quay nên không phải GND.',
    p: [lp('drv', [1.75, 0.9, 1.3]), [1, -9.3, Y1 + 1.1, -0.4], [1, -9.2, Y1 - 0.2, 1.2], lp('motR', [1.3, 0.35, 1.6])],
    fan: 0.35,
    r: 0.12,
  },
  {
    id: 'bpb',
    bat: 1,
    g: PG,
    n: 'Battery pack → BMS',
    d: 'Dây chính từ pack, đầu nối XT60 minh hoạ.',
    p: [[1, 3, Y1 + 0.9, 0], [1, 5.3, Y1 + 1.9, 1.3], [1, 4.9, Y1 + 2.1, 4.2], [1, 2.2, Y1 + 1.6, 5.6], lp('bms', [2.35, 0.5, 0])],
    fan: 0.42,
    r: 0.16,
  },
  {
    id: 'bfs',
    g: ['pow'],
    n: 'BMS → Cầu chì chính',
    d: 'Cực dương sau mạch bảo vệ.',
    p: [lp('bms', [-2.35, 0.5, 0.35]), [1, -5.6, Y1 + 1.1, 5.7], lp('fuse', [1.25, 0.65, 0])],
    r: 0.17,
  },
  {
    id: 'fsw',
    g: ['pow'],
    n: 'Cầu chì → Công tắc nguồn chính',
    d: 'Chạy dọc mép phải ra đuôi xe.',
    p: [
      lp('fuse', [-1.25, 0.65, 0]),
      [1, -9.8, Y1 + 0.7, 5.95],
      [1, -14.2, Y1 + 0.7, 5.95],
      [1, -15.05, Y1 + 0.8, 4.5],
      lp('msw', [0.8, 0.7, 0.5]),
    ],
    r: 0.17,
  },
  {
    id: 'swp',
    g: ['pow'],
    n: 'Công tắc → Power Distribution Board',
    d: 'Nguồn dương vào thanh phân phối.',
    p: [lp('msw', [0.8, 0.7, -0.5]), [1, -14.9, Y1 + 1.9, 2.3], lp('pdb', [-1.7, 1.0, -0.25])],
    r: 0.17,
  },
  {
    id: 'bgn',
    g: ['gnd'],
    n: 'BMS → GND phân phối',
    d: 'Cực âm sau mạch bảo vệ.',
    p: [
      lp('bms', [-2.35, 0.5, -0.4]),
      [1, -5.7, Y1 + 1.7, 4.6],
      [1, -7.4, Y1 + 2.0, 4.5],
      [1, -9.8, Y1 + 1.5, 5.75],
      [1, -14.0, Y1 + 1.5, 5.75],
      [1, -14.9, Y1 + 2.0, 4.6],
      lp('pdb', [-1.7, 1.0, 0.25]),
    ],
    r: 0.17,
  },
  {
    id: 'bbk',
    g: PG,
    n: 'PDB → DC-DC cho Pi 5',
    d: 'Nhánh logic 1, tách khỏi nhánh motor.',
    p: [
      lp('pdb', [1.7, 1.0, -0.55]),
      [1, -9.2, Y1 + 1.9, 1.2],
      [1, -8.6, Y1 + 1.6, -2.2],
      [1, -7.0, a, -4.45],
      [1, -4.2, a, -4.5],
      [1, 3.6, a, -4.5],
      [1, 5.2, Y1 + 1.3, -3.3],
      [1, 5.7, Y1 + 2.5, -0.6],
      [1, 5.5, Y1 + 2.2, 2.2],
      lp('buck', [-1.7, 0.95, 0]),
    ],
    fan: 0.28,
    r: 0.11,
  },
  {
    id: 'b2k',
    g: PG,
    n: 'PDB → DC-DC cho MCU và CAN',
    d: 'Nhánh logic 2.',
    p: [
      lp('pdb', [1.7, 1.0, 0.55]),
      [1, -8.7, Y1 + 2.4, 2.4],
      [1, -8.0, Y1 + 2.0, -2.4],
      [1, -6.8, a, -5.1],
      [1, -4.2, a, -5.15],
      [1, 3.6, a, -5.15],
      [1, 5.4, Y1 + 1.2, -4.6],
      lp('bk2', [-1.05, 0.95, 0]),
    ],
    fan: 0.28,
    r: 0.1,
  },
  {
    id: 'bsv',
    g: PG,
    n: 'PDB → Nguồn servo',
    d: 'Nhánh servo riêng.',
    p: [
      lp('pdb', [1.7, 1.0, 1.65]),
      [1, -8.4, Y1 + 2.9, 3.4],
      [1, -8.3, Y1 + 2.7, -3.0],
      [1, -7.5, b, -4.45],
      [1, -4.2, b, -4.45],
      [1, 4.4, b, -4.5],
      [1, 5.6, Y1 + 1.7, -3.2],
      lp('bec', [-1.05, 0.95, 0]),
    ],
    fan: 0.28,
    r: 0.1,
  },
  {
    id: 'est',
    g: ['pow'],
    n: 'PDB → Nút ngắt → Driver motor',
    d: 'Nhánh truyền động ở điện áp pack, cắt được bằng nút ngắt độc lập.',
    p: [
      lp('pdb', [1.7, 1.0, -1.9]),
      [1, -9.5, Y1 + 2.0, -0.6],
      [1, -8.8, Y1 + 1.6, -3.4],
      [1, -6.4, b, -5.0],
      [1, -4.2, b, -5.0],
      [1, 3.8, b, -5.0],
      [1, 6.0, Y1 + 2.7, -5.4],
      [1, 8.3, Y1 + 3.8, -3.2],
      [2, 8.5, Y2 + 0.5, -2.5],
      [2, 9.1, Y2 + 0.8, -3.5],
      lp('stop', [-1.3, 0.5, 0.5]),
      [2, 9.2, Y2 + 0.75, -4.9],
      [2, 8.5, Y2 + 0.55, -3.7],
      [2, 8.5, Y2 - 0.9, -3.4],
      [1, 6.0, Y1 + 3.1, -6.0],
      [1, 3.8, b, -5.45],
      [1, -4.2, b, -5.45],
      [1, -6.8, Y1 + 1.0, -5.5],
      [1, -9.0, Y1 + 2.6, -4.4],
      [1, -13.2, Y1 + 2.8, -1.2],
      lp('drv', [-1.75, 0.95, 1.65]),
    ],
    r: 0.13,
  },
  {
    id: 'gdr',
    g: ['gnd'],
    n: 'Driver motor → GND phân phối',
    d: 'Dòng về của motor đi riêng, không qua GND logic.',
    p: [lp('pdb', [1.7, 1.0, -1.4]), [1, -10.0, Y1 + 2.7, 0.5], [1, -13.0, Y1 + 2.6, -0.4], lp('drv', [-1.75, 0.95, 1.15])],
    r: 0.15,
  },
  {
    id: 'bsr',
    g: PG,
    n: 'Nguồn servo → Servo lái',
    d: '6 V Proposed, theo servo sẽ chọn.',
    p: [lp('bec', [1.05, 0.95, 0]), [1, 11.2, Y1 + 1.5, -1.4], lp('servo', [-1.0, -0.1, -0.9])],
    fan: 0.28,
    r: 0.1,
  },
  {
    id: 'v5p',
    g: PG,
    n: 'DC-DC → Pi 5',
    d: '5 V/5 A qua cáp USB-C.',
    p: [
      lp('buck', [1.7, 0.95, 0.2]),
      [1, 10.6, Y1 + 2.2, 2.2],
      [1, 7.8, Y1 + 3.5, 0.4],
      [1, -2.4, Y1 + 3.6, -3.2],
      [1, -5.65, Y1 + 3.8, -4.4],
      [2, -5.65, Y2 + 0.6, -5.4],
      [2, -6.2, Y2 + 1.1, -7.9],
      lp('pi', 98, 472, 0.2),
    ],
    fan: 0.24,
    r: 0.13,
  },
  {
    id: 'v5h',
    g: PG,
    n: 'DC-DC → NUCLEO-H743ZI',
    d: '5 V cho NUCLEO, jumper nguồn chọn theo tài liệu board.',
    p: [
      lp('bk2', [1.05, 0.95, 0.15]),
      [1, 10.1, Y1 + 2.4, -3.2],
      [1, 7.0, Y1 + 3.4, -0.4],
      [1, 3.0, Y1 + 3.9, 3.2],
      [1, 1.1, Y1 + 4.2, 5.3],
      [2, 1.0, Y2 + 1.0, 5.3],
      [2, -0.2, Y2 + 2.2, 6.9],
      [2, -1.8, Y2 + 2.7, 6.9],
      h7(345, 170),
    ],
    fan: 0.26,
  },
  {
    id: 'v5f',
    g: PG,
    n: 'DC-DC → STM32F103',
    d: '5 V cho Blue Pill.',
    p: [
      lp('bk2', [1.05, 0.95, -0.15]),
      [1, 10.0, Y1 + 2.0, -3.6],
      [1, 7.4, Y1 + 3.0, -0.7],
      [1, 3.4, Y1 + 3.5, 3.6],
      [1, 1.1, Y1 + 4.1, 6.1],
      [2, 1.0, Y2 + 1.1, 6.2],
      lp('f1', 62, 195, 0.3),
    ],
    fan: 0.254,
  },
  {
    id: 'hm',
    g: ['hmi', 'hmi', 'hmi', 'hmi'],
    n: 'STM32F103 ↔ Nút, hiển thị, còi',
    d: 'GPIO và bus hiển thị. ' + NC,
    p: [lp('f1', 440, 35, 0.3), [2, 6.6, Y2 + 2.7, 2.4], [2, 6.4, Y2 + 2.7, -0.9], lp('hmi', [1.0, 0.3, 2.0])],
    fan: 0.254,
  },
];
/* các đường để làm nổi bật */
export const PATHS = {
  cam: ['Camera → Pi 5', ['csi'], ['cam', 'pi']],
  vis: ['Pi 5 → CAN → H7', ['spi', 'txV', 'stV', 'trunk', 'stC', 'fd'], ['pi', 'mcp', 'snV', 'snC', 'h7', 'rA', 'rB']],
  act: ['H7 → Servo, motor', ['srv', 'pwm', 'mL', 'mR'], ['h7', 'servo', 'drv', 'motL', 'motR']],
  bcm: ['H7 ↔ F103 qua CAN', ['fd', 'stC', 'trunk', 'stB', 'bx'], ['h7', 'snC', 'snB', 'f1', 'rA', 'rB']],
  pw: [
    'Pin → các nhánh nguồn',
    ['bpb', 'bfs', 'fsw', 'swp', 'bgn', 'bbk', 'b2k', 'bsv', 'est', 'gdr', 'bsr', 'v5p', 'v5h', 'v5f'],
    ['bat', 'bms', 'fuse', 'msw', 'pdb', 'buck', 'bk2', 'bec', 'drv', 'stop'],
  ],
};
class Twist extends THREE.Curve {
  constructor(b, ph, r) {
    super();
    Object.assign(this, {b, ph, r});
  }
  getPoint(t, o = V()) {
    const p = this.b.getPoint(t),
      a = t * 2 * PI * 18 + this.ph;
    return o.set(p.x, p.y + Math.cos(a) * this.r, p.z + Math.sin(a) * this.r);
  }
}
const wm = {},
  wMat = c => wm[c] || (wm[c] = std(new THREE.Color(c), 0.5, 0));
const ribbon = (cv, w, n = 90) => {
  const p = [],
    ix = [],
    side = V(0, 0, 1);
  for (let i = 0; i <= n; i++) {
    const q = cv.getPoint(i / n),
      t = cv.getTangent(i / n),
      s = V(-t.z, 0, t.x);
    if (s.length() > 0.25) {
      s.normalize();
      if (s.dot(side) < 0) s.negate();
      side.lerp(s, 0.35).normalize();
    }
    for (const y of [0, 0.05]) for (const k of [-1, 1]) p.push(q.x + ((side.x * w) / 2) * k, q.y + y, q.z + ((side.z * w) / 2) * k);
    if (i < n) {
      const a = i * 4,
        b = a + 4;
      ix.push(
        a + 2,
        b + 2,
        a + 3,
        a + 3,
        b + 2,
        b + 3,
        a,
        a + 1,
        b,
        a + 1,
        b + 1,
        b,
        a,
        b,
        a + 2,
        a + 2,
        b,
        b + 2,
        a + 1,
        a + 3,
        b + 1,
        a + 3,
        b + 3,
        b + 1,
      );
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setIndex(ix);
  g.computeVertexNormals();
  return g;
};
const ribM = std(0xe6e9ec, 0.45, 0, {side: THREE.DoubleSide});
let camDy = 0;
export function buildWires() {
  for (const w of wires) {
    if (!w.obj) w.obj = grp(wireRoot);
    for (const m of [...w.obj.children]) {
      m.geometry.dispose();
      w.obj.remove(m);
    }
    const P = w.p.map(([t, x, y, z], i) => V(x, y + OFF[t] + (w.cam && i < w.cam ? camDy * (1 - (i / w.cam) * 0.5) : 0), z)),
      n = w.g.length;
    w.curve = new THREE.CatmullRomCurve3(P, false, 'centripetal');
    const seg = Math.min(150, 13 * P.length);
    if (w.rib) {
      const m = add(w.obj, ribbon(w.curve, w.rib), ribM);
      m.userData = {wire: w.id, grp: 'csi'};
      continue;
    }
    w.g.forEach((gr, k) => {
      const col = w.c ? w.c[k] : gr == 'can' ? (k ? Lw : GC.can) : GC[gr];
      let cv;
      if (w.twist) cv = new Twist(w.curve, k * PI, 0.15);
      else {
        const o = (k - (n - 1) / 2) * (w.fan || 0);
        cv =
          n > 1
            ? new THREE.CatmullRomCurve3(
                P.map((p, i) => {
                  const e = i == 0 || i == P.length - 1,
                    a = P[Math.max(0, i - 1)],
                    b = P[Math.min(P.length - 1, i + 1)],
                    dx = Math.abs(b.x - a.x),
                    dz = Math.abs(b.z - a.z),
                    hx = e ? endAx(w, i) : dx <= dz;
                  return V(p.x + (hx ? o : 0), p.y + (e ? 0 : (k % 3) * 0.08), p.z + (hx ? 0 : o));
                }),
                false,
                'centripetal',
              )
            : w.curve;
      }
      const m = add(w.obj, new THREE.TubeGeometry(cv, w.twist ? 420 : seg, w.r || 0.075, 6), wMat(col));
      m.userData = {wire: w.id, grp: gr};
    });
  }
  dimWires();
}
/* hướng xoè của các sợi ở đầu nối: theo hàng chân của module */
const EX = {
  fd: [1, 1],
  bx: [1, 1],
  pwm: [1, 0],
  hm: [1, 1],
  v5p: [0, 1],
  v5h: [0, 1],
  v5f: [0, 1],
  stC: [1, 1],
  stB: [1, 1],
  stV: [0, 1],
  stU: [1, 1],
  mL: [0, 0],
  mR: [0, 0],
  spi: [1, 0],
  txV: [0, 0],
  enw: [1, 1],
  imw: [0, 1],
};
function endAx(w, i) {
  const e = EX[w.id];
  return e ? !!e[i ? 1 : 0] : false;
}
/* ---------- chế độ xem, vật liệu khung, tách tầng, làm nổi ---------- */
export const view = {mode: 'ext', pick: 'ext', ex: 0, wires: true, groups: new Set(Object.keys(GR)), hot: null, frame: 'hyb'};
export const OPT = {enc: true, imu: true};
const dash = new THREE.LineSegments(
  new THREE.BufferGeometry(),
  new THREE.LineDashedMaterial({color: 0x9fb0ba, dashSize: 0.8, gapSize: 0.6, transparent: true, fog: false}),
);
car.add(dash);
const dimW = new THREE.MeshStandardMaterial({color: 0x6b757d, transparent: true, opacity: 0.16, depthWrite: false});
export function dimWires() {
  const h = view.hot;
  for (const w of wires) {
    w.obj.visible = !w.opt || OPT[w.opt];
    for (const m of w.obj.children) {
      m.userData.mat ??= m.material;
      const on = !h || h.has(w.id);
      m.material = on ? m.userData.mat : dimW;
      m.castShadow = on;
      m.visible = view.groups.has(m.userData.grp) || (!!h && on);
    }
  }
}
export function explode(e) {
  view.ex = e;
  OFF[2] = e * 15;
  t2.position.y = OFF[2];
  const p = [];
  for (const [x, z] of POSTS) p.push(x, Y2 - TH, z, x, Y2 - TH + OFF[2], z);
  dash.geometry.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  dash.computeLineDistances();
  dash.visible = e > 0.02;
  buildWires();
  applyView();
}
export function applyView() {
  const m = view.mode,
    F = view.frame,
    on = m != 'wire';
  for (const id in parts) {
    const p = parts[id];
    p.g.visible = (m != 'chas' || MECH.has(id)) && (!p.opt || OPT[p.opt]);
  }
  deck.lo.acr.visible = on && F == 'acr';
  deck.lo.alu.visible = on && F != 'acr';
  deck.up.acr.visible = on && F == 'acr';
  deck.up.alu.visible = on && F == 'alu';
  deck.up.pol.visible = on && F == 'hyb';
  footG.visible = m != 'chas';
  for (const c of clipG) c.visible = m != 'chas' && view.wires;
  wireRoot.visible = m != 'chas' && (view.wires || m == 'wire');
  dimWires();
}
/* camera chỉnh được: h = độ cao ống kính so với mặt đường (cm), góc chúi (độ) */
export function setCam(h, pitch) {
  camDy = h - (Y2 + 4.75);
  camPf.position.y = camDy;
  for (const p of mastP) {
    p.scale.y = 2.9 + camDy;
    p.position.y = (2.9 + camDy) / 2;
  }
  mast.userData.cam.rotation.z = (-pitch * PI) / 180;
  DIM.pitch = pitch;
  const e = t2.position.y;
  t2.position.y = 0;
  const c = car.position.clone(),
    r = car.rotation.y;
  car.position.set(0, 0, 0);
  car.rotation.y = 0;
  car.updateMatrixWorld(true);
  const l = mast.userData.cam.userData.lens.getWorldPosition(V());
  DIM.cam = [l.x / (car.scale.x == 1 ? 100 : 1), l.y / (car.scale.x == 1 ? 100 : 1), 0];
  car.position.copy(c);
  car.rotation.y = r;
  t2.position.y = e;
  buildWires();
}
/* đổi pack pin: hình khối, đầu nối và thông tin */
export function setPack(k) {
  for (const q in packG) packG[q].visible = q == k;
  const P = PACKS[k],
    w = wires.find(w => w.id == 'bpb');
  w.p[0] = [1, -1.4 + PKX[k] + 0.15, Y1 + 0.9, 0];
  w.p[1][1] = Math.max(5.0, -1.4 + PKX[k] + 0.75);
  const f = (v, d = 1) => v.toFixed(d).replace('.', ',');
  parts.bat.n = 'Battery pack ' + P.n;
  parts.bat.f = [
    `${f(P.vn)} V danh định, ${f(P.vf)} V khi sạc đầy`,
    `${f(P.ah, 1)} Ah assumed, khoảng ${f(P.wh)} Wh`,
    P.cell == 'lipo' ? 'LiPo: cần túi chống cháy khi sạc' : 'Cell 18650 dài 65 mm, đường kính 18,5 mm',
    'Không cấp thẳng vào Pi 5 hoặc MCU',
  ];
  buildWires();
}
explode(0);
setPack('s4');
setCam(16.2, 6);
car.scale.setScalar(0.01);
car.updateMatrixWorld(true);
applyView();
/* tư thế xe theo mô phỏng, toạ độ mét */
export function pose(S, dt = 0) {
  car.position.set(S.cx, 0, S.cz);
  car.rotation.y = -S.h;
  for (const w of wheels) {
    w.w.rotation.z = -S.roll2;
    if (w.front) w.p.rotation.y = -S.steer;
  }
  tie.position.z = Math.sin(S.steer) * 2.2;
  tie.position.x = (Math.cos(S.steer) - 1) * 2.2;
  parts.servo.g.userData.arm.rotation.y = S.steer * 1.37;
  parts.pi.g.userData.fan.rotation.y += dt * 22;
}
/* chi tiết dưới 4 mm không cần đổ bóng: giảm số lệnh vẽ của lượt bóng */
car.traverse(m => {
  if (!m.isMesh || !m.castShadow || m.isInstancedMesh || !m.geometry.attributes.position || m.userData.wire) return;
  m.geometry.computeBoundingSphere();
  const s = m.scale;
  if (m.geometry.boundingSphere.radius * Math.max(s.x, s.y, s.z) < 0.42) m.castShadow = false;
});
