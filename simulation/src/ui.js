// Bảng điều khiển.
import {THREE, $, st, C, texCanvas, clamp, PI} from './core.js';
import {car, parts, wires, view, GR, GC, PATHS, explode, applyView, setCam, setPack, OPT, DIM} from './robot.js';
import {PW, PACKS, LOAD, LOWV, CRIT, power, rail} from './power.js';
import {SHOTS} from './photos.js';
import {KIND, MOVES, objs} from './objects.js';
import {bus, FR, IDS, hex, dec, text} from './can.js';
import {S, V_, Ce, B, PAR, FLT, LOG, MODE, rx, K, VMAX, keys, pressAssist, shove, say, hazardDist} from './sim.js';
import {SCEN, desc} from './scen.js';
import {A, setView, setLight, buildFov, resize, studioView, BLIND, ANG, angle} from './view.js';
import {near, E, ENV, ENVS, LW, U} from './road.js';
let app;
const nf = (v, d = 1) => (Math.abs(v) < 0.5 * 10 ** -d ? 0 : v).toFixed(d).replace('.', ','),
  esc = s => String(s).replace(/[&<>"]/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'})[c]);
const cache = {},
  T = (id, t) => {
    if (cache[id] !== t) {
      cache[id] = t;
      $(id).textContent = t;
    }
  },
  H = (id, t) => {
    if (cache[id] !== t) {
      cache[id] = t;
      $(id).innerHTML = t;
    }
  },
  P = (e, v) => {
    e = typeof e == 'string' ? $(e) : e;
    const s = String(!!v);
    if (e.getAttribute('aria-pressed') !== s) e.setAttribute('aria-pressed', s);
  };
const seg = (id, L, get, set) => {
  const e = $(id);
  e.innerHTML = L.map(([v, t]) => `<button data-v="${v}">${t}</button>`).join('');
  const up = () => {
    for (const b of e.children) P(b, b.dataset.v == String(get()));
  };
  e.onclick = x => {
    const b = x.target.closest('button');
    if (b) {
      set(b.dataset.v);
      up();
      st.dirty = true;
    }
  };
  up();
  return up;
};
const VIEWS = [
    ['chase', 'Sau xe'],
    ['top', 'Từ trên'],
    ['driver', 'Trên xe'],
    ['cam', 'Camera'],
    ['hw', 'Phần cứng'],
    ['can', 'CAN'],
  ],
  MODES = [
    ['ext', 'Lắp hoàn chỉnh'],
    ['exp', 'Tách tầng'],
    ['chas', 'Khung, truyền động'],
    ['wire', 'Ẩn hai tấm khung'],
  ];
const TABS = ['drive', 'env', 'hw', 'pow', 'can'];
const FL = [
  ['cam', 'Camera mất dữ liệu'],
  ['frz', 'Pipeline ảnh treo'],
  ['vision', 'Tắt nguồn Vision ECU'],
  ['bcm', 'Tắt nguồn BCM'],
  ['busoff', 'Bus-off ở Central'],
];
const GAPS = [
  'Pack 4S1P sạc đầy 16,8 V. Driver motor phải chịu được mức này. TB6612FNG ghi tối đa 15 V nên không dùng trực tiếp với 4S; hãy chọn driver có định mức cao hơn hoặc dùng pack 2S, 3S.',
  'Bánh 80 mm cần khoảng 265 vòng/phút để đạt 4 km/h (1,11 m/s) và khoảng 360 vòng/phút để đạt 5,4 km/h. Motor vàng TT thường chỉ khoảng 200 vòng/phút, nên mô hình vẽ motor giảm tốc kim loại.',
  'Cảm biến tốc độ chưa có trong BOM. TSR cần giữ tốc độ, nên phải có encoder hoặc cảm biến tương đương. Tắt encoder ở mục Linh kiện đề xuất để thấy tốc độ trôi theo điện áp pin.',
  'Frame 0x200 không mang tốc độ xe và năm frame hiện có không mang điện áp pin. Cảnh báo pin trong mô phỏng là tính nội bộ ở Central, chưa có trên CAN.',
  'B3 của 0x180 tính bằng km/h với bước 1 km/h. Robot tối đa giả định 5,4 km/h, nên biển 30 hay 50 của ô tô được nhận dạng nhưng không giới hạn gì.',
  'Nút ngắt truyền động cắt luôn khả năng phanh bằng motor. Trong mô phỏng xe trôi khoảng 1 m từ 4 km/h.',
  'Camera chỉ cao khoảng 16 cm so với mặt đường. Vật thấp chỉ chiếm vài điểm ảnh ở xa, còn khi tới sát thì lọt vào vùng mù dưới ống kính. AEB nên nhớ vật vừa khuất; thử kịch bản Vật thấp sát đất ở Sa bàn với bản 102°.',
  'Camera 66° nhìn xa hơn, bản Wide 102° thấy xe cắt ngang sớm hơn. Thử hai bản ở Sa bàn, kịch bản Xe máy chạy ngang.',
  'Repo chưa có hành vi giữ khoảng cách hay nhường đường, nên xe bám sát rồi mới phanh bằng AEB.',
];
let ups = [],
  selId = 0x080,
  upEnv;
export const ui = {
  par() {
    $('iCru').value = PAR.cruise;
    $('iLat').value = PAR.lat;
    $('iGap').value = PAR.gap * 100;
    $('iKp').value = PAR.kp;
    T('oCru', nf(PAR.cruise) + ' km/h, ' + nf(PAR.cruise * K, 2) + ' m/s');
    T('oLat', PAR.lat + ' ms');
    T('oGap', Math.round(PAR.gap * 100) + ' cm');
    T('oKp', nf(PAR.kp));
    for (const [i, k] of [
      ['pLka', 'lka'],
      ['pTsr', 'tsr'],
      ['pAeb', 'aeb'],
      ['pAvoid', 'avoid'],
    ])
      P(i, PAR[k]);
    for (const u of ups) u();
  },
  all() {
    scenUi();
    T('sd', desc(A.scen));
    ui.par();
    for (const b of $('flt').children) P(b, FLT[b.dataset.f]);
    P('estop', FLT.estop);
    for (const b of $('world').children) P(b, (b.dataset.v == 'real') == E.real);
    for (const b of $('envs').children) {
      b.hidden = ENVS[b.dataset.v].real != E.real;
      P(b, b.dataset.v == ENV);
    }
    $('envw').hidden = !E.real;
    for (const b of $('pal').querySelectorAll('button')) b.hidden = !!KIND[b.dataset.t].off;
    T('envN', E.real ? `${ENVS[ENV].n}, kích thước thật, làn ${nf(LW, 1)} m` : `${ENVS[ENV].n}, làn ${Math.round(LW * 100)} cm`);
    viewUi();
    envSel();
    buildFov();
    logN = -1;
    cl.length = 0;
    st.dirty = true;
  },
  frame(f) {
    cl.push(f);
    if (cl.length > 150) cl.shift();
    dots(f);
    if (f.node == 'PC')
      T(
        'injR',
        `Gửi 0x${hex(f.id, 3)} lúc ${nf(f.t / 1000, 2)} s: ` +
          (f.res.length
            ? f.res.map(([n, r]) => `${n} ${r ? 'chấp nhận' : 'từ chối (' + rx[f.id].why + ')'}`).join(', ')
            : 'không ECU nào nhận'),
      );
  },
};
const cl = [];
let logN = -1;
function scenUi() {
  const L = Object.entries(SCEN).filter(([k, s]) => s.env.some(e => ENVS[e].real == E.real)),
    key = E.real + '';
  if (scenUi.k != key) {
    scenUi.k = key;
    $('scen').innerHTML = L.map(([k, s]) => `<button data-k="${k}">${s.n}</button>`).join('');
  }
  for (const b of $('scen').children) P(b, b.dataset.k == A.scen);
}
function viewUi() {
  for (const b of $('views').children) P(b, b.dataset.v == A.view);
  $('pip').hidden = A.view == 'cam' || A.view == 'scale' || studioView() || !A.pipOn;
  $('bar').hidden = A.view == 'scale';
  layUi();
  resize();
}
export function showTab(t) {
  A.tab = t;
  for (const b of $('tabs').children) b.setAttribute('aria-selected', b.dataset.t == t);
  for (const k of TABS) $('t-' + k).hidden = k != t;
  if (t == 'hw' && A.view != 'hw') go('hw');
  else if (t == 'can' && !studioView()) go('can');
  else if (t == 'pow' && A.view != 'hw') go('hw');
  else if (t == 'env' && A.view != 'top') go('top');
  else if (t == 'drive' && studioView()) go('chase');
  if (t == 'env') envSel();
  st.dirty = true;
}
function go(v) {
  setView(v);
  modeUi();
  viewUi();
}
const LAY = [
  ['pip', 'Ảnh camera góc nhỏ', '#fff'],
  ['fov', 'Vùng camera', '#35c65a'],
  ['lane', 'Làn và vùng AEB', C.lka],
  ['box', 'Khung nhận dạng', '#4aa3ff'],
  ['trail', 'Vệt đường đi', '#fff'],
  ['lab', 'Tên linh kiện', '#f5b800'],
  ['wire', 'Dây dẫn', '#f0600c'],
];
function layUi() {
  for (const b of $('lay').children) {
    const k = b.dataset.k,
      s = studioView();
    b.hidden =
      k == 'lab' || k == 'wire' ? !s : s || (A.view == 'cam' && (k == 'fov' || k == 'trail')) || (A.view == 'driver' && k == 'fov');
    P(b, A.lay[k]);
  }
  $('layw').hidden = A.view == 'scale';
}
function modeUi() {
  for (const b of $('modes').children) P(b, b.dataset.m == view.pick);
  $('exw').hidden = view.pick != 'exp';
  T('oEx', Math.round((view.want ?? 1) * 100) + ' %');
  $('iEx').value = (view.want ?? 1) * 100;
  for (const b of $('wg').children) P(b, view.groups.has(b.dataset.g));
  layUi();
}
/* ---------- linh kiện ---------- */
const badge = s => `<span class="tag ${s == 'Đã chốt' ? 'ok' : s == 'Phương án' ? 'alt' : 'est'}">${s}</span>`;
let hl = null;
const pin = `<svg viewBox="0 0 320 130" style="width:100%;background:#fff;border-radius:7px;font:600 13px Barlow,Arial"><rect x="110" y="16" width="100" height="98" rx="6" fill="#23282d"/><circle cx="123" cy="29" r="5" fill="#8b969e"/><text x="160" y="70" fill="#fff" text-anchor="middle">VP230</text>${['D', 'GND', 'VCC', 'R'].map((t, i) => `<rect x="92" y="${23 + i * 24}" width="18" height="9" fill="#a9b1b8"/><text x="84" y="${32 + i * 24}" text-anchor="end" fill="#15181b">${i + 1} ${t}</text>`).join('')}${['RS', 'CANH', 'CANL', 'Vref'].map((t, i) => `<rect x="210" y="${23 + i * 24}" width="18" height="9" fill="#a9b1b8"/><text x="236" y="${32 + i * 24}" fill="#15181b">${8 - i} ${t}</text>`).join('')}</svg>`;
const strand = w => (w.rib ? [GC.csi] : w.g.map((g, k) => (w.c ? w.c[k] : g == 'can' ? (k ? '#ffd23f' : GC.can) : GC[g])));
/* làm nổi một đường giao tiếp: các dây khác mờ đi, chỉ hiện nhãn linh kiện trên đường */
export function hot(k) {
  A.hk = k || null;
  A.hot = k ? new Set(PATHS[k][2]) : null;
  view.hot = k ? new Set(PATHS[k][1]) : null;
  for (const id of ['hot1', 'hot2']) for (const b of $(id).children) P(b, b.dataset.h == k);
  P('hotP', k == 'pw');
  if (k) {
    if (!studioView()) go('hw');
    if (view.pick == 'chas') {
      view.pick = 'ext';
      go('hw');
    }
  }
  applyView();
  st.dirty = true;
}
export function pickPart(id, w) {
  A.part = id || null;
  A.wire = w || null;
  if (hl) {
    hl.parent && hl.parent.remove(hl);
    hl = null;
  }
  if (w || (id && A.hk)) hot(null);
  for (const b of $('pl').querySelectorAll('button')) P(b, b.dataset.p == id);
  for (const b of $('wl').querySelectorAll('button')) P(b, b.dataset.w == w);
  view.hot = w ? new Set([w]) : A.hk ? view.hot : null;
  applyView();
  if (id) {
    const p = parts[id];
    hl = new THREE.BoxHelper(p.g, 0xf5b800);
    hl.material.toneMapped = false;
    hl.material.fog = false;
    car.parent.add(hl);
    $('info').innerHTML =
      `<div class="row sp"><h2>${p.n}</h2>${badge(p.s)}</div><p>${p.role}</p><ul>${p.f.map(t => `<li>${t}</li>`).join('')}</ul>${p.shot == 'sn' ? pin : p.shot ? `<img alt="${p.n}" src="${SHOTS[p.shot]}">` : ''}${p.cr ? `<p class="s">${p.cr}. ${p.shot && p.shot != 'sn' ? 'Ảnh lấy từ repo ADAS-Vehicle, đã thu nhỏ hoặc cắt.' : ''}</p>` : ''}`;
  } else if (w) {
    const q = wires.find(x => x.id == w),
      c = strand(q);
    $('info').innerHTML =
      `<div class="row sp"><h2>${q.n}</h2></div><p>${q.d}</p><div class="row">${[...new Set(q.g)].map(g => `<span class="row" style="gap:6px"><span style="width:26px;height:9px;border-radius:5px;background:${c[q.g.indexOf(g)]};box-shadow:0 0 0 1px var(--line)"></span>${GR[g]}</span>`).join('')}</div><p class="s">Đường đi dây trên xe là Proposed.</p>`;
  } else
    $('info').innerHTML =
      '<h2>Bấm vào linh kiện hoặc dây</h2><p class="m">Chọn trên xe hoặc trong danh sách bên dưới để xem vai trò, ảnh thật và nguồn ảnh.</p>';
  if (id || w) {
    if (A.tab != 'hw') {
      A.tab = 'hw';
      for (const b of $('tabs').children) b.setAttribute('aria-selected', b.dataset.t == 'hw');
      for (const k of TABS) $('t-' + k).hidden = k != 'hw';
    }
    $('info').scrollIntoView({block: 'nearest'});
  }
  st.dirty = true;
}
/* ---------- môi trường ---------- */
const deg = r => Math.round(((((r * 180) / PI) % 360) + 360) % 360);
export function envSel(live) {
  const o = A.sel,
    e = $('sel');
  if (live && o && upEnv) {
    upEnv();
    return;
  }
  $('undo').disabled = !app.canUndo();
  $('clear').disabled = !objs.length;
  $('ol').innerHTML =
    objs
      .map(
        q =>
          `<button data-i="${q.id}" aria-pressed="${q == o}" style="--c:${KIND[q.t].sign != null ? C.tsr : KIND[q.t].grp == 'người' ? '#ff8f1f' : KIND[q.t].grp == 'xe' ? '#4aa3ff' : '#8b969e'}"><span class="dot"></span>${KIND[q.t].n}<em>${q.mv == 'stay' ? 'đứng yên' : MOVES[q.mv].toLowerCase()}</em></button>`,
      )
      .join('') || '<p class="m">Chưa có vật thể nào.</p>';
  if (!o) {
    e.innerHTML = '<h2>Chưa chọn vật thể</h2><p class="m">Bấm một vật trên đường hoặc trong danh sách.</p>';
    upEnv = null;
    return;
  }
  const k = KIND[o.t],
    mv =
      k.sign != null || k.sp == 0
        ? ['stay']
        : k.grp == 'người'
          ? ['stay', 'cross', 'dart']
          : o.t == 'cart'
            ? ['stay', 'cross', 'dart']
            : ['stay', 'lane', 'cross', 'dart'];
  e.innerHTML = `<h2>${k.n}</h2>${mv.length > 1 ? `<select id="eMv" aria-label="Cách di chuyển">${mv.map(m => `<option value="${m}" ${m == o.mv ? 'selected' : ''}>${MOVES[m]}</option>`).join('')}</select>` : ''}
   <label class="sl">Hướng<output id="oR"></output><input type="range" id="eR" min="0" max="359" step="1"></label>${o.mv != 'stay' ? `<label class="sl">Tốc độ<output id="oV"></output><input type="range" id="eV" min="0" max="${E.real ? 8 : 1.8}" step="${E.real ? 0.1 : 0.02}"></label>` : ''}${o.mv == 'cross' || o.mv == 'dart' ? `<label class="sl">Quãng di chuyển<output id="oA"></output><input type="range" id="eA" min="${E.real ? 1 : 0.2}" max="${E.real ? 20 : 2}" step="${E.real ? 0.5 : 0.05}"></label>` : ''}${o.mv == 'dart' ? `<label class="sl">Bắt đầu băng qua khi xe còn cách<output id="oT"></output><input type="range" id="eT" min="${E.real ? 0.6 : 0.4}" max="${E.real ? 8 : 3}" step="${E.real ? 0.1 : 0.05}"></label>` : ''}
   <div class="row"><button class="b" id="eL">Đặt thẳng làn</button><button class="b" id="eD">Nhân đôi</button><button class="b red" id="eX">Xoá</button></div>`;
  upEnv = () => {
    const s = (i, v, t) => {
      const q = $(i);
      if (q) {
        if (document.activeElement != q) q.value = v;
        $('o' + i.slice(1)).textContent = t;
      }
    };
    s('eR', deg(o.r), deg(o.r) + '°');
    s('eV', o.v, `${nf(o.v, 2)} m/s, ${nf(o.v / K)} km/h`);
    s('eA', o.a, nf(o.a, 2) + ' m');
    s('eT', o.trig || 1.2, nf(o.trig || 1.2, 2) + ' m');
  };
  upEnv();
  if ($('eMv'))
    $('eMv').onchange = x =>
      app.edit(o, q => {
        q.mv = x.target.value;
        if (q.mv == 'lane') {
          const n = near(q.x, q.z);
          q.lane = n.o >= 0 ? 1 : -1;
          q.v = q.v || k.sp;
        }
        if (q.mv == 'dart') {
          q.a = Math.max(q.a, E.real ? 7 : 1);
          q.trig = q.trig || (E.real ? 2.6 : 1.2);
        }
        if (!q.v) q.v = k.sp || 0.2;
        q.ev = null;
      });
  const sl = (i, f) => {
    const q = $(i);
    if (!q) return;
    let s = 0;
    q.oninput = () => {
      if (!s) {
        app.snap();
        s = 1;
      }
      f(+q.value);
      if (i == 'eR') homeO(o);
      upEnv();
      app.keep();
      st.dirty = true;
    };
    q.onchange = () => {
      s = 0;
      $('undo').disabled = false;
    };
  };
  sl('eR', v => {
    o.r = (v * PI) / 180;
  });
  sl('eV', v => {
    o.v = v;
  });
  sl('eA', v => {
    o.a = v;
  });
  sl('eT', v => {
    o.trig = v;
  });
  $('eL').onclick = () =>
    app.edit(o, q => {
      const n = near(q.x, q.z),
        L =
          k.sign != null
            ? LW + (E.real ? 1.15 : 0.1)
            : Math.abs(n.o) > HAL
              ? Math.sign(n.o) * (HAL + 10 * U)
              : (Math.sign(n.o || 1) * LW) / 2,
        p = atR(n.s, L);
      q.x = p.x;
      q.z = p.z;
      q.r = L >= 0 ? p.h : p.h + PI;
      q.lane = 0;
    });
  $('eD').onclick = () => app.dup(o);
  $('eX').onclick = () => app.del(o);
}
import {at as atR, HALF as HAL} from './road.js';
import {home as homeO} from './objects.js';
/* ---------- CAN ---------- */
const LAYOUT = {
  0x080: [['counter u8'], ['b0 VALID', 'b1 HAZARD'], ['độ tin cậy u8, 1 %/LSB']],
  0x100: [
    ['counter u8'],
    ['b0 VALID'],
    ['lane offset i16, byte thấp'],
    ['byte cao, 1 mm/LSB'],
    ['heading error i16, byte thấp'],
    ['byte cao, 0,01°/LSB'],
  ],
  0x180: [['counter u8'], ['b0 VALID'], ['0 không giới hạn, 1 có'], ['giới hạn u8, 1 km/h/LSB']],
  0x200: [
    ['counter u8'],
    ['chế độ: 0 tắt, 1 sẵn sàng, 2 đang hỗ trợ, 3 dừng'],
    ['b0 AEB', 'b1 LKA', 'b2 TSR'],
    ['giới hạn đang áp dụng, km/h'],
    ['b0 mất AEB', 'b1 mất LKA', 'b2 mất TSR', 'b3 mất BCM', 'b4 bus-off', 'b5 lỗi điều khiển'],
  ],
  0x280: [['counter u8'], ['b0 ASSIST_REQ']],
};
const INJ = {0x080: '-- 03 5A', 0x100: '-- 01 64 00 00 00', 0x180: '-- 01 01 03', 0x200: '-- 02 00 00 00', 0x280: '-- 01'};
const col = i => `var(--${FR[i].c})`;
const NODE = [
  ['cam', 6, 14, 78, 36, 'Camera', 'CSI', 'vision'],
  ['pi', 102, 8, 140, 50, 'Raspberry Pi 5', 'MCP2515, SN65HVD230', 'vision'],
  ['usb', 262, 14, 102, 36, 'USB-CAN-FD', 'PC log', 'can'],
  ['h7', 34, 130, 124, 42, 'STM32H743ZI', 'Central, FDCAN', 'central'],
  ['f1', 214, 130, 124, 42, 'STM32F103', 'BCM, bxCAN', 'bcm'],
  ['act', 34, 196, 124, 30, 'Servo lái, motor', '', 'mut'],
  ['hmi', 214, 196, 124, 30, 'Nút, hiển thị, còi', '', 'mut'],
];
const PT = {
  v: [
    [45, 32],
    [172, 32],
    [172, 96],
    [96, 96],
    [96, 150],
  ],
  act: [
    [96, 150],
    [96, 211],
  ],
  s: [
    [96, 150],
    [96, 96],
    [276, 96],
    [276, 150],
    [276, 211],
  ],
  q: [
    [276, 211],
    [276, 150],
    [276, 96],
    [96, 96],
    [96, 150],
  ],
  pc: [
    [313, 32],
    [313, 96],
    [96, 96],
    [96, 150],
  ],
};
const dl = [];
let dw = {};
function dots(f) {
  if (A.tab != 'can') return;
  const w = performance.now(),
    k = f.node == 'PC' ? 'pc' : f.id;
  if (w - (dw[k] || 0) < 230) return;
  dw[k] = w;
  const put = (p, c, d = 0) => {
    let c0 = dl.find(q => !q.on);
    if (!c0) {
      if (dl.length > 24) return;
      const e = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
      e.setAttribute('r', 6);
      $('flow').append(e);
      c0 = {e};
      dl.push(c0);
    }
    Object.assign(c0, {on: 1, t: -d, p});
    c0.e.style.fill = c;
    c0.e.style.stroke = 'var(--bg)';
    c0.e.style.strokeWidth = 2;
  };
  if (f.node == 'PC') put(PT.pc, 'var(--can)');
  else if (f.id == 0x200) put(PT.s, col(f.id));
  else if (f.id == 0x280) put(PT.q, col(f.id));
  else {
    put(PT.v, col(f.id));
    if (f.id != 0x180 && (Ce.st == 'ASSIST_ACTIVE' || Ce.st == 'AEB_BRAKING')) put(PT.act, col(f.id), 1);
  }
}
function moveDots(dt) {
  for (const d of dl) {
    if (!d.on) continue;
    d.t += dt / 1.1;
    if (d.t >= 1) {
      d.on = 0;
      d.e.setAttribute('cx', -20);
      continue;
    }
    const t = Math.max(0, d.t),
      L = [];
    let s = 0;
    for (let i = 1; i < d.p.length; i++) {
      const l = Math.hypot(d.p[i][0] - d.p[i - 1][0], d.p[i][1] - d.p[i - 1][1]);
      L.push(l);
      s += l;
    }
    let q = t * s,
      i = 0;
    while (i < L.length - 1 && q > L[i]) q -= L[i++];
    const a = d.p[i],
      b = d.p[i + 1],
      k = q / L[i];
    d.e.setAttribute('cx', d.t < 0 ? -20 : a[0] + (b[0] - a[0]) * k);
    d.e.setAttribute('cy', a[1] + (b[1] - a[1]) * k);
  }
}
/* ---------- dựng bảng ---------- */
export function build(a) {
  app = a;
  $('views').innerHTML = VIEWS.map(([v, t]) => `<button data-v="${v}" aria-pressed="${v == A.view}">${t}</button>`).join('');
  $('world').onclick = e => {
    const v = e.target.dataset.v;
    if (v) {
      app.mode(v == 'real');
      if (studioView()) go('chase');
      if (A.tab != 'env' && A.tab != 'drive') showTab('drive');
    }
  };
  $('envs').innerHTML = Object.entries(ENVS)
    .map(([k, v]) => `<button data-v="${k}">${v.n}</button>`)
    .join('');
  $('envs').onclick = e => {
    const v = e.target.dataset.v;
    if (v && v != ENV) app.pick(v);
  };
  $('views').onclick = e => {
    const v = e.target.dataset.v;
    if (!v) return;
    go(v);
    if (v == 'hw' && A.tab != 'hw' && A.tab != 'pow') showTab('hw');
    if (v == 'can' && A.tab != 'can') showTab('can');
    if (!studioView() && (A.tab == 'hw' || A.tab == 'can' || A.tab == 'pow')) showTab('drive');
  };
  $('tabs').onclick = e => {
    const t = e.target.dataset.t;
    if (t) showTab(t);
  };
  $('lay').innerHTML = LAY.map(([k, t, c]) => `<button class="dk" data-k="${k}" style="--c:${c}">${t}</button>`).join('');
  $('lay').onclick = e => {
    const k = e.target.dataset.k;
    if (k) {
      A.lay[k] = !A.lay[k];
      if (k == 'pip') {
        A.pipOn = A.lay.pip;
        viewUi();
      }
      if (k == 'wire') {
        view.wires = A.lay.wire;
        applyView();
      }
      layUi();
      st.dirty = true;
    }
  };
  A.pipOn = true;
  $('pip').onclick = () => {
    go('cam');
    if (A.tab != 'drive' && A.tab != 'env') showTab('drive');
  };
  $('sideT').onclick = () => {
    const v = document.body.classList.toggle('wide');
    T('sideT', v ? 'Hiện bảng' : 'Ẩn bảng');
    resize();
    setView(A.view, true);
  };
  $('rate').onchange = e => {
    A.rate = +e.target.value;
  };
  hwUi();
  powUi();
  $('run').onclick = () => app.run(!A.run);
  $('reset').onclick = () => app.reset();
  $('step').onclick = () => {
    app.run(false);
    app.step(5);
  };
  $('scen').onclick = e => {
    const k = e.target.dataset.k;
    if (k) {
      A.start = null;
      app.load(k);
      if (A.view != 'scale' && (A.view == 'cam' || studioView())) go('chase');
    }
  };
  $('reload').onclick = () => {
    A.start = null;
    app.load(A.scen);
  };
  $('assist').onclick = () => {
    pressAssist();
    if (!A.run) app.run(true);
  };
  $('estop').onclick = () => {
    FLT.estop = !FLT.estop;
    P('estop', FLT.estop);
    say(FLT.estop ? 'Đã nhấn nút ngắt truyền động' : 'Đã nhả nút ngắt truyền động', FLT.estop ? 'bad' : '');
  };
  $('shL').onclick = () => shove(-1);
  $('shR').onclick = () => shove(1);
  $('auto').onclick = () => {
    A.auto = !A.auto;
    P('auto', A.auto);
  };
  for (const b of $('pad').children) {
    const k = b.dataset.k,
      s = v => e => {
        keys[k] = v;
        if (v && !A.run) app.run(true);
      };
    b.onpointerdown = s(1);
    b.onpointerup = b.onpointerleave = b.onpointercancel = s(0);
    b.onkeydown = e => {
      if (e.key == ' ' || e.key == 'Enter') s(1)();
    };
    b.onkeyup = s(0);
  }
  for (const [i, k] of [
    ['pLka', 'lka'],
    ['pTsr', 'tsr'],
    ['pAeb', 'aeb'],
    ['pAvoid', 'avoid'],
  ])
    $(i).onclick = () => {
      PAR[k] = !PAR[k];
      P(i, PAR[k]);
      say(`${{lka: 'LKA', tsr: 'TSR', aeb: 'AEB', avoid: 'Thử nghiệm né vật cản'}[k]}: ${PAR[k] ? 'bật' : 'tắt'}`, 'act');
      st.dirty = true;
    };
  for (const i of ['fov', 'fov2'])
    ups.push(
      seg(
        i,
        [
          [66, 'Bản thường 66°'],
          [102, 'Wide 102°'],
        ],
        () => PAR.fov,
        v => {
          PAR.fov = +v;
          buildFov();
          ui.par();
        },
      ),
    );
  ups.push(
    seg(
      'light',
      [
        ['day', 'Ngày'],
        ['dusk', 'Chiều'],
        ['night', 'Đêm'],
        ['fog', 'Sương mù'],
      ],
      () => PAR.light,
      v => {
        PAR.light = v;
        setLight(v);
      },
    ),
  );
  for (const [i, k] of [
    ['iCru', 'cruise'],
    ['iLat', 'lat'],
    ['iGap', 'gap'],
    ['iKp', 'kp'],
  ])
    $(i).oninput = e => {
      PAR[k] = +e.target.value / (k == 'gap' ? 100 : 1);
      ui.par();
    };
  $('flt').innerHTML = FL.map(([k, t]) => `<button class="sw" data-f="${k}" style="--c:#e8322e;display:flex">${t}</button>`).join('');
  $('flt').onclick = e => {
    const k = e.target.dataset.f;
    if (k) {
      FLT[k] = !FLT[k];
      P(e.target, FLT[k]);
      say(FL.find(f => f[0] == k)[1] + ': ' + (FLT[k] ? 'bật' : 'tắt'), FLT[k] ? 'bad' : '');
      st.dirty = true;
    }
  };
  const G = {};
  for (const k in KIND) (G[KIND[k].grp] ??= []).push(k);
  $('pal').innerHTML = Object.entries(G)
    .map(
      ([g, L]) => `<div class="pal" style="margin-bottom:8px">${L.map(k => `<button data-t="${k}">${KIND[k].n}</button>`).join('')}</div>`,
    )
    .join('');
  $('pal').onclick = e => {
    const t = e.target.dataset.t;
    if (t) {
      if (studioView() || A.view == 'cam' || A.view == 'driver') go('top');
      app.add(t);
    }
  };
  $('undo').onclick = () => app.undo();
  $('clear').onclick = () => app.clear();
  $('ol').onclick = e => {
    const b = e.target.closest('button');
    if (b) {
      A.sel = objs.find(o => o.id == b.dataset.i);
      envSel();
      st.dirty = true;
    }
  };
  $('modes').innerHTML = MODES.map(([k, t]) => `<button class="b" data-m="${k}">${t}</button>`).join('');
  $('modes').onclick = e => {
    const m = e.target.dataset.m;
    if (m) {
      view.pick = m;
      go.hw = 1;
      go('hw');
    }
  };
  $('iEx').oninput = e => {
    view.want = e.target.value / 100;
    explode(view.want);
    T('oEx', e.target.value + ' %');
    st.dirty = true;
  };
  $('angs').innerHTML = Object.entries(ANG)
    .map(([k, v]) => `<button class="b" data-a="${k}">${v[0]}</button>`)
    .join('');
  $('angs').onclick = e => {
    const k = e.target.dataset.a;
    if (k) {
      if (A.view != 'hw') go('hw');
      angle(k);
      st.dirty = true;
    }
  };
  $('demo').onclick = () => {
    A.demo = !A.demo;
    P('demo', A.demo);
    st.dirty = true;
  };
  for (const id of ['hot1', 'hot2']) {
    $(id).innerHTML = Object.entries(PATHS)
      .map(([k, v]) => `<button class="b" data-h="${k}">${v[0]}</button>`)
      .join('');
    $(id).onclick = e => {
      const k = e.target.dataset.h;
      if (k) hot(A.hk == k ? null : k);
    };
  }
  $('pl').innerHTML = [
    [2, 'Tầng trên, ba ECU, CAN và camera'],
    [1, 'Tầng dưới, pin, nguồn và chấp hành'],
  ]
    .map(
      ([t, n]) =>
        `<h3 style="margin:10px 0 2px">${n}</h3>` +
        Object.values(parts)
          .filter(p => p.tier == t)
          .map(p => `<button data-p="${p.id}" style="--c:${p.c}"><span class="dot"></span>${p.n}<em>${p.s}</em></button>`)
          .join(''),
    )
    .join('');
  $('pl').onclick = e => {
    const b = e.target.closest('button');
    if (b) pickPart(b.dataset.p);
  };
  $('wg').innerHTML = Object.entries(GR)
    .map(([k, n]) => `<button class="b" data-g="${k}">${n}</button>`)
    .join('');
  $('wg').onclick = e => {
    const g = e.target.dataset.g;
    if (g) {
      view.groups.has(g) ? view.groups.delete(g) : view.groups.add(g);
      applyView();
      modeUi();
      st.dirty = true;
    }
  };
  $('wl').innerHTML = wires
    .map(w => `<button data-w="${w.id}" style="--c:${strand(w)[0]}"><span class="dot"></span>${w.n}</button>`)
    .join('');
  $('wl').onclick = e => {
    const b = e.target.closest('button');
    if (b) {
      if (view.pick == 'chas') {
        view.pick = 'ext';
        go('hw');
      }
      pickPart(null, b.dataset.w);
    }
  };
  $('gaps').innerHTML = GAPS.map(t => `<li style="display:block;border-left:4px solid var(--road);padding-left:11px">${t}</li>`).join('');
  $('flow').innerHTML =
    `<line x1="84" y1="32" x2="102" y2="32"/><line x1="172" y1="58" x2="172" y2="96"/><line x1="313" y1="50" x2="313" y2="96"/><line x1="96" y1="96" x2="96" y2="130"/><line x1="276" y1="96" x2="276" y2="130"/><line x1="96" y1="172" x2="96" y2="196"/><line x1="276" y1="172" x2="276" y2="196"/><line class="bus" x1="18" y1="96" x2="354" y2="96"/><text x="34" y="86" class="sm">120 Ω</text><text x="340" y="86" class="sm">120 Ω</text><text x="232" y="86" class="sm">CANH / CANL</text>` +
    NODE.map(
      ([i, x, y, w, h, a, b, c]) =>
        `<g id="n-${i}" style="--c:var(--${c})"><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="7"/><text x="${x + w / 2}" y="${y + (b ? h / 2 - 2 : h / 2 + 4)}">${a}</text>${b ? `<text class="sm" x="${x + w / 2}" y="${y + h / 2 + 13}">${b}</text>` : ''}</g>`,
    ).join('');
  $('frs').innerHTML = IDS.map(i => {
    const f = FR[i];
    return `<button class="fr" data-i="${i}" style="--c:${col(i)}"><span class="h"><code>0x${hex(i, 3)}</code>${f.n}<em id="fs${i}"></em></span><span class="s">${f.tx} → ${f.rx}, mỗi ${f.per} ms, timeout ${f.to} ms</span><span class="by" id="fb${i}">--</span><span class="tx" id="ft${i}"></span><span class="bar"><i id="fa${i}"></i></span></button>`;
  }).join('');
  $('frs').onclick = e => {
    const b = e.target.closest('.fr');
    if (b) {
      selId = +b.dataset.i;
      byteUi();
      injUi(selId);
    }
  };
  $('injI').innerHTML = IDS.map(i => `<option value="${i}">0x${hex(i, 3)}</option>`).join('');
  const injUi = i => {
    $('injI').value = i;
    $('injB').value = INJ[i];
  };
  $('injI').onchange = e => injUi(+e.target.value);
  injUi(0x080);
  $('injS').onclick = () => {
    const i = +$('injI').value,
      t = $('injB')
        .value.trim()
        .split(/[\s,]+/),
      bad = t.length < 1 || t.length > 8 || t.some((x, k) => !(k == 0 && x == '--') && !/^[0-9a-f]{1,2}$/i.test(x));
    if (bad) {
      T('injR', 'Payload cần từ 1 đến 8 byte hex, cách nhau bằng dấu cách.');
      return;
    }
    const b = t.map((x, k) => (k == 0 && x == '--' ? (bus.st[i].b ? bus.st[i].b[0] + 1 : 0) & 255 : parseInt(x, 16)));
    bus.inject(i, b, S.t);
    if (!A.run) app.step(1);
  };
  $('clogP').onclick = e => P('clogP', $('clogP').getAttribute('aria-pressed') != 'true');
  byteUi();
  fsmUi();
  pickPart(null);
  modeUi();
  layUi();
  showTab('drive');
}
/* ---------- khung, camera, linh kiện đề xuất ---------- */
const FRM = {
  hyb: 'Hybrid: dưới nhôm 6061 dày 2 mm, trên polycarbonate trong 3 mm.',
  acr: 'Full Acrylic: hai tấm mica trong 3 mm. Dễ gia công, dễ nứt ở lỗ vít khi va đập.',
  alu: 'Full Aluminum: hai tấm nhôm 6061. Cứng nhất, che linh kiện tầng dưới và cần cách điện kỹ dưới board.',
};
function hwUi() {
  ups.push(
    seg(
      'frm',
      [
        ['acr', 'Full Acrylic'],
        ['alu', 'Full Aluminum'],
        ['hyb', 'Hybrid'],
      ],
      () => view.frame,
      v => {
        view.frame = v;
        applyView();
        T('frmN', FRM[v]);
      },
    ),
  );
  T('frmN', FRM[view.frame]);
  const cam = () => {
    const h = +$('iCh').value,
      p = +$('iCp').value;
    setCam(h, p);
    buildFov();
    T('oCh', nf(h) + ' cm');
    T('oCp', nf(p) + '°');
    T(
      'camN',
      `Tâm ống kính cách mặt đường ${nf(DIM.cam[1] * 100)} cm. Mặt đường gần nhất nhìn thấy cách đầu xe ${Math.round(BLIND() * 100)} cm.`,
    );
  };
  $('iCh').oninput = $('iCp').oninput = () => {
    cam();
    st.dirty = true;
  };
  cam();
  ups.push(cam0);
  $('opts').innerHTML = [
    ['enc', 'Encoder bánh sau'],
    ['imu', 'IMU'],
  ]
    .map(([k, t]) => `<button class="sw" data-o="${k}" aria-pressed="${OPT[k]}">${t}</button>`)
    .join('');
  $('opts').onclick = e => {
    const k = e.target.dataset.o;
    if (k) {
      OPT[k] = !OPT[k];
      P(e.target, OPT[k]);
      applyView();
      st.dirty = true;
    }
  };
}
const cam0 = () =>
  T(
    'camN',
    `Tâm ống kính cách mặt đường ${nf(DIM.cam[1] * 100)} cm. Mặt đường gần nhất nhìn thấy cách đầu xe ${Math.round(BLIND() * 100)} cm.`,
  );
/* ---------- pin và nguồn ---------- */
const INP = [
  ['pi', 'Pi 5 và camera', 'W'],
  ['mcu', 'NUCLEO, Blue Pill, CAN', 'W'],
  ['servo', 'Servo lái khi đánh lái', 'W'],
  ['motor', 'Hai motor ở 4 km/h', 'W'],
  ['eff', 'Hiệu suất DC-DC', '%'],
  ['use', 'Dung lượng dùng được', '%'],
];
function powUi() {
  ups.push(
    seg(
      'pack',
      Object.entries(PACKS).map(([k, p]) => [k, p.n]),
      () => PW.pack,
      v => {
        PW.pack = v;
        setPack(v);
        power(0, S.v || 0, 0);
        packN();
      },
    ),
  );
  packN();
  $('loads').innerHTML = INP.map(
    ([k, t, u]) =>
      `<label><span>${t}</span><input type="number" id="ld-${k}" min="${k == 'eff' ? 50 : k == 'use' ? 20 : 0}" max="${k == 'eff' || k == 'use' ? 100 : 80}" step="${k == 'eff' || k == 'use' ? 1 : 0.5}" value="${LOAD[k]}" inputmode="decimal"><i>${u}</i></label>`,
  ).join('');
  $('loads').oninput = e => {
    const k = e.target.id.slice(3),
      v = parseFloat(e.target.value),
      lo = +e.target.min,
      hi = +e.target.max,
      ok = v >= lo && v <= hi;
    e.target.toggleAttribute('aria-invalid', !ok);
    T('ldE', ok ? '' : `Nhập từ ${lo} đến ${hi}.`);
    if (ok) {
      LOAD[k] = v;
      power(0, S.v, 0);
      st.dirty = true;
    }
  };
  $('iSoc').oninput = e => {
    PW.soc = PW.base = e.target.value / 100;
    PW.w1 = 0;
    power(0, S.v, 0);
    st.dirty = true;
  };
  seg(
    'drain',
    [
      [1, 'Thời gian thật'],
      [120, 'Tua 120×'],
      [600, 'Tua 600×'],
    ],
    () => PW.rate,
    v => {
      PW.rate = PW.urate = +v;
    },
  );
  const N = [
      ['bat', 8, 58, 92, 46, 'Battery pack', ''],
      ['prot', 8, 140, 92, 62, 'BMS', ''],
      ['pdb', 134, 58, 82, 46, 'PDB', ''],
    ],
    BR = [
      ['pi', 'DC-DC Pi 5', '5 V/5 A, USB-C', '--vision'],
      ['mcu', 'DC-DC MCU, CAN', '5 V, 3,3 V từ board', '--central'],
      ['motor', 'Driver motor', 'điện áp pack', '--can'],
      ['servo', 'Nguồn servo', '6 V, Proposed', '--lka'],
    ];
  $('ptree').innerHTML =
    `<path class="w" d="M54 104V140"/><path class="w" d="M100 171H175V104"/>${BR.map((b, i) => `<path class="w" id="pw-${b[0]}" d="M216 81H236V${32 + i * 56}H252"/>`).join('')}${N.map(([i, x, y, w, h, t]) => `<g><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="7"/><text x="${x + w / 2}" y="${y + (i == 'prot' ? 18 : 20)}">${t}</text>${i == 'prot' ? '<text class="sm" x="54" y="175">Cầu chì</text><text class="sm" x="54" y="192">Công tắc chính</text>' : `<text class="sm" id="pt-${i}" x="${x + w / 2}" y="${y + 37}"></text>`}</g>`).join('')}${BR.map(([k, t, d, c], i) => `<g style="--c:var(${c})"><rect class="c" x="252" y="${8 + i * 56}" width="142" height="48" rx="7"/><text x="323" y="${26 + i * 56}">${t}</text><text class="sm" id="pt-${k}" x="323" y="${43 + i * 56}">${d}</text></g>`).join('')}`;
}
$('hotP') && ($('hotP').onclick = () => hot(A.hk == 'pw' ? null : 'pw'));
$('batP').onclick = () => {
  document.body.classList.contains('wide') && $('sideT').click();
  showTab('pow');
};
function packN() {
  const p = PACKS[PW.pack];
  H(
    'packN',
    `<span>Điện áp danh định</span><b>${nf(p.vn)} V</b><span>Khi sạc đầy</span><b>${nf(p.vf)} V</b><span>Dung lượng giả định</span><b>${nf(p.ah * 1000, 0)} mAh</b><span>Năng lượng danh định</span><b>${nf(p.wh)} Wh</b>`,
  );
  T(
    'packW',
    p.s == 2
      ? 'Pack 2S còn khoảng 7,2 V: DC-DC 5 V và nguồn servo 6 V phải chạy được khi pin tụt gần 6 V.'
      : p.s == 4
        ? 'Pack 4S sạc đầy 16,8 V: kiểm tra định mức của driver motor và mọi DC-DC trước khi nối.'
        : 'Pack 3S sạc đầy 12,6 V, hợp với nhiều driver motor 12 V phổ biến.',
  );
  for (const b of $('pl').querySelectorAll('[data-p=bat]')) b.childNodes[1].textContent = parts.bat.n;
  if (A.part == 'bat') pickPart('bat');
}
const hm = h => {
  const m = Math.round(h * 60);
  return m < 1 ? '0 phút' : m < 60 ? m + ' phút' : `${(m / 60) | 0} giờ ${String(m % 60).padStart(2, '0')} phút`;
};
function powLive() {
  const p = PACKS[PW.pack],
    s = Math.round(PW.soc * 100);
  T('bV', nf(PW.v, 1) + ' V');
  T('bS', s + ' %');
  T('bW', nf(PW.w, 1) + ' W');
  T('bT', hm(PW.rt));
  $('bBar').style.width = s + '%';
  $('bat').dataset.w = PW.warn;
  T(
    'bM',
    PW.warn == 2
      ? `Pin cạn: ${nf(PW.cell, 2)} V mỗi cell. Dừng robot, sạc lại.`
      : PW.warn == 1
        ? `Cảnh báo pin yếu: ${nf(PW.cell, 2)} V mỗi cell. Robot chạy nửa tốc độ.`
        : `${nf(PW.cell, 2)} V mỗi cell. Cảnh báo ở ${nf(LOWV, 1)} V, dừng ở ${nf(CRIT, 1)} V.`,
  );
  if (document.activeElement != $('iSoc')) $('iSoc').value = s;
  T('oSoc', s + ' %');
  T('pt-bat', nf(PW.v, 1) + ' V, ' + nf(PW.i, 1) + ' A');
  T('pt-pdb', nf(PW.w, 1) + ' W');
  for (const k in PW.br) {
    T('pt-' + k, `${k == 'pi' ? '5 V' : k == 'mcu' ? '5 V' : k == 'servo' ? '6 V' : nf(PW.v, 1) + ' V'}, ${nf(PW.br[k], 1)} W từ pin`);
    $('pw-' + k).style.strokeWidth = 1.5 + Math.min(7, PW.br[k] / 2.2);
  }
  for (const b of $('drain').children) P(b, +b.dataset.v == PW.rate);
}
function byteUi() {
  const f = FR[selId];
  for (const b of $('frs').children) P(b, +b.dataset.i == selId);
  $('bytes').innerHTML =
    `<h2 style="color:${col(selId)}">Byte của 0x${hex(selId, 3)}</h2><div class="byt">${LAYOUT[selId].map((l, i) => `<div><span>B${i}</span><code id="by${i}">--</code><span class="bits" id="bi${i}">${l.map(x => (l.length > 1 || /^b0/.test(x) ? `<span>${x}</span>` : x)).join('')}</span></div>`).join('')}</div><div class="row"><button class="b" id="cDrop">Chặn frame này</button><button class="b" id="cFrz">Đóng băng counter</button></div>`;
  const p = () => {
    P('cDrop', bus.drop[selId]);
    P('cFrz', bus.freeze[selId]);
  };
  p();
  $('cDrop').onclick = () => {
    bus.drop[selId] = !bus.drop[selId];
    p();
  };
  $('cFrz').onclick = () => {
    bus.freeze[selId] = !bus.freeze[selId];
    p();
  };
  byteUi.p = p;
  for (let i = 0; i < 6; i++) delete cache['by' + i];
}
function fsmUi() {
  const N = {
    IDLE: [8, 10, 96, 40, '#565f67'],
    READY: [138, 10, 96, 40, '#1763b0'],
    ASSIST_ACTIVE: [126, 72, 120, 40, '#1e7a35'],
    AEB_BRAKING: [262, 72, 104, 40, '#c9201c'],
    FAULT_STOP: [126, 134, 120, 40, '#15181b'],
  };
  $('fsm').innerHTML =
    `<defs><marker id="ar" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0L8 4L0 8z" style="fill:var(--mut);stroke:none"/></marker></defs>${['M104 25H136', 'M136 38H106', 'M175 50V70', 'M198 70V52', 'M246 86H260', 'M260 100H248', 'M186 112V132', 'M300 112V154H248', 'M126 154H62V52'].map((d, i) => (i == 8 ? `<path d="M126 154H20V62H150V52" marker-end="url(#ar)"/>` : `<path d="${d}" marker-end="url(#ar)"/>`)).join('')}${Object.entries(
      N,
    )
      .map(
        ([k, [x, y, w, h, c]]) =>
          `<g id="f-${k}" style="--c:${c}"><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="8"/><text x="${x + w / 2}" y="${y + h / 2 + 5}">${k}</text></g>`,
      )
      .join('')}`;
}
/* ---------- cập nhật định kỳ ---------- */
export const hmi = {};
let tl = 0,
  tw = 0;
const hc = parts.hmi.g.userData.scr,
  ht = texCanvas(270, 150, () => {});
hc.material.map = ht;
hc.material.needsUpdate = true;
function drawHmi() {
  const c = ht.image.getContext('2d'),
    v = B.view;
  c.fillStyle = '#0a0d10';
  c.fillRect(0, 0, 270, 150);
  c.textAlign = 'left';
  if (FLT.bcm) {
    ht.needsUpdate = true;
    return;
  }
  c.fillStyle = v ? '#8fe3a7' : '#ff6a5e';
  c.font = '700 27px Barlow,Arial';
  c.fillText(v ? ['TẮT HỖ TRỢ', 'SẴN SÀNG', 'ĐANG HỖ TRỢ', 'DỪNG THỬ'][v.mode] : 'MẤT LIÊN LẠC', 12, 34);
  if (v) {
    c.font = '600 22px Barlow,Arial';
    [
      ['LKA', v.lka, '#35cfe3'],
      ['TSR ' + (v.tsr ? v.lim : '--'), v.tsr, '#f8c935'],
      ['AEB', v.aeb, '#ff4b43'],
    ].forEach(([t, o, k], i) => {
      c.fillStyle = o ? k : '#2a3036';
      c.fillRect(12 + i * 84, 54, 78, 36);
      c.fillStyle = o ? '#0a0d10' : '#8b969e';
      c.fillText(t, 18 + i * 84, 80);
    });
    c.fillStyle = '#c3cbd1';
    c.font = '500 20px Barlow,Arial';
    c.fillText(v.err ? 'Lỗi 0x' + hex(v.err) : 'Không có lỗi', 12, 126);
  }
  ht.needsUpdate = true;
}
export const flash = {};
export function refresh(now) {
  moveDots(Math.min(0.1, (now - tw) / 1000));
  tw = now;
  if (hl && A.part) {
    hl.update();
    hl.visible = studioView() && parts[A.part].g.visible;
  }
  if (now - tl < 90 && !window.__still) return;
  tl = now;
  const c = V_.cur,
    run = Ce.st == 'ASSIST_ACTIVE' || Ce.st == 'AEB_BRAKING';
  T('spd', nf(Math.abs(S.v), 2));
  T('spd2', nf(Math.abs(S.v) / K) + ' km/h');
  const bs = Math.round(PW.soc * 100) + ' %';
  T('bat0', bs);
  T('batV', ` · ${nf(PW.v, 1)} V`);
  const b0 = $('batP');
  if (b0.dataset.w != PW.warn) b0.dataset.w = PW.warn;
  const L = Ce.lim;
  H('st', `<b>${Ce.st}</b><i>${esc(Ce.why)}</i>`);
  $('st').dataset.s = Ce.st;
  const tel = (i, on, off, t) => {
    const e = $(i);
    e.className = off ? 'off' : on ? 'on' : '';
    const b = e.lastElementChild;
    if (b.textContent != t) b.textContent = t;
  };
  tel('tL', Ce.lkaOn, !PAR.lka, PAR.lka ? nf((S.steer * 180) / PI, 0) + '°' : 'tắt');
  tel('tT', run && L != null, !PAR.tsr, PAR.tsr ? (rx[0x180].ok ? (L ? L + ' km/h' : 'tự do') : S.t < 300 ? 'chờ' : 'mất') : 'tắt');
  tel(
    'tA',
    Ce.st == 'AEB_BRAKING',
    !PAR.aeb,
    PAR.aeb ? (Ce.st == 'AEB_BRAKING' ? 'phanh' : rx[0x080].ok ? 'sẵn' : S.t < 300 ? 'chờ' : 'mất') : 'tắt',
  );
  const aeb = Ce.st == 'AEB_BRAKING',
    fs = Ce.st == 'FAULT_STOP';
  $('warn').className = !studioView() && ((aeb && S.v > 0.02) || S.hitO) ? 'on' : '';
  const bn = S.hitO
    ? `Va chạm với ${KIND[S.hitO.t].cls}`
    : aeb
      ? S.v > 0.02
        ? 'AEB đang phanh'
        : 'AEB giữ xe dừng'
      : fs
        ? 'Dừng thử nghiệm'
        : '';
  $('ban').hidden = !bn || studioView() || A.view == 'scale';
  if (bn) T('ban', bn);
  const tip =
    A.view == 'scale'
      ? ''
      : S.t == 0 && !A.run
        ? A.tab == 'env'
          ? 'Kéo vật trên mặt đường để đổi chỗ, kéo núm vàng để xoay.'
          : ''
        : fs
          ? B.btn
            ? 'Bấm nút hỗ trợ để tắt, chờ READY rồi bấm lại để chạy tiếp.'
            : Ce.st == 'FAULT_STOP'
              ? 'Đã tắt yêu cầu. Chờ đầu vào hợp lệ lại để về READY.'
              : ''
          : S.hitO
            ? 'Kéo vật ra ở tab Môi trường hoặc bấm Đặt lại.'
            : FLT.estop
              ? 'Truyền động đang bị ngắt, xe chỉ trôi rồi dừng.'
              : aeb && S.v < 0.02 && c && c.hz && (A.scen == 'stat' || A.scen == 'low')
                ? 'Mở tab Môi trường, kéo vật ra khỏi làn để xe chạy tiếp.'
                : PW.warn == 1 && A.run
                  ? 'Pin yếu: Central giảm còn nửa tốc độ. Xem tab Nguồn.'
                  : V_.plan
                    ? 'Experimental: đang dịch tâm làn để vòng qua vật cản.'
                    : Ce.st == 'READY' && A.run && S.t > 1500
                      ? 'Hỗ trợ đang tắt. Bấm nút hỗ trợ ADAS hoặc lái tay bằng phím mũi tên.'
                      : '';
  $('tip').hidden = !tip || studioView();
  if (tip) T('tip', tip);
  T('assist', `Nút hỗ trợ ADAS: ${B.btn ? 'bật' : 'tắt'}`);
  P('assist', B.btn);
  if (A.tab == 'drive') {
    for (const k in MODE) $('f-' + k).setAttribute('class', Ce.st == k ? 'on' : '');
    T('why', `${Ce.st}: ${Ce.why}.`);
    H(
      'hist',
      Ce.hist
        .slice(0, 4)
        .map(h => `<li><time>${nf(h.t / 1000)} s</time><span>${h.a} → ${h.b}: ${esc(h.why)}</span></li>`)
        .join(''),
    );
    const kv = (id, R) => H(id, R.map(([a, b]) => `<span>${a}</span><b>${b}</b>`).join('')),
      l = c && V_.okL;
    kv('kL', [
      ['Lane offset', l ? `${c.lane.off > 0 ? '+' : ''}${nf(c.lane.off / 10)} cm` : 'mất'],
      ['Heading error', l ? `${c.lane.psi > 0 ? '+' : ''}${nf(c.lane.psi)}°` : 'mất'],
      ['Tin cậy làn', l ? Math.round(c.lane.conf * 100) + ' %' : '--'],
      ['Góc lái', nf((S.steer * 180) / PI) + '°'],
      ['Lệch thật so với giữa làn', `${S.e > 0 ? '+' : ''}${nf(S.e * 100)} cm`],
    ]);
    const s = V_.sign;
    kv('kT', [
      ['Biển đã xác nhận', s.has ? s.lim + ' km/h' : 'không có'],
      ['Central đang áp dụng', L ? L + ' km/h' : 'không'],
      ['Tốc độ đặt', nf(Ce.set) + ' km/h, ' + nf(Ce.set * K, 2) + ' m/s'],
      ['Tối đa của robot (Estimated)', nf(VMAX) + ' km/h'],
    ]);
    const n = c && c.dets.filter(q => q.use && q.k.sign == null && q.inn && q.gap > 0).sort((a, b) => a.gap - b.gap)[0];
    kv('kA', [
      ['Vật gần nhất trong làn', n ? n.k.cls : 'không có'],
      ['Khoảng cách ước lượng', n ? nf(n.dist, 2) + ' m' : '--'],
      ['TTC', n && n.ttc < 20 ? nf(n.ttc) + ' s' : '--'],
      ['Ngưỡng phanh hiện tại', nf(hazardDist(), 2) + ' m'],
      ['HAZARD', c && c.hz ? `1, tin cậy ${Math.round(c.hz.conf * 100)} %` : '0'],
      ['Vùng mù mặt đường trước đầu xe', Math.round(BLIND() * 100) + ' cm'],
    ]);
    if (logN != S.logN) {
      logN = S.logN;
      H(
        'log',
        LOG.slice(-40)
          .reverse()
          .map(x => `<li class="${x.k == 'fsm' ? 'fsm_' : x.k}"><time>${nf(x.t / 1000, 2)}</time><span>${esc(x.m)}</span></li>`)
          .join(''),
      );
    }
  }
  if (A.tab == 'pow') powLive();
  if (A.tab == 'hw') {
    const w = (S.v * Math.tan(S.steer)) / DIM.wb,
      rp = s => ((S.v * (1 + (s * Math.tan(S.steer) * 0.0865) / DIM.wb)) / DIM.r / (2 * PI)) * 60,
      q = (o, v) => (OPT[o] ? v : 'đã tháo');
    H(
      'kI',
      [
        ['Encoder trái, phải', q('enc', `${nf(rp(1), 0)}, ${nf(rp(-1), 0)} vòng/phút`)],
        ['IMU, tốc độ quay', q('imu', nf((w * 180) / PI, 0) + ' °/s')],
        ['IMU, gia tốc dọc', q('imu', nf(S.a || 0, 1) + ' m/s²')],
      ]
        .map(([a, b]) => `<span>${a}</span><b>${b}</b>`)
        .join(''),
    );
  }
  if (A.tab == 'can') {
    T('bl', nf(bus.load) + ' %');
    byteUi.p && byteUi.p();
    for (const i of IDS) {
      const s = bus.st[i],
        r = rx[i],
        a = r.age(S.t),
        ok = r.ok;
      T('fb' + i, s.b ? s.b.map(v => hex(v)).join(' ') : 'chưa có frame');
      T('ft' + i, s.b ? `counter ${s.b[0]}, ${text[i](dec[i](s.b))}` + (r.rej ? `, từ chối ${r.rej}` : '') : '');
      const e = $('fs' + i);
      T('fs' + i, r.state);
      e.classList.toggle('x', !ok && S.t > 200);
      $('fa' + i).style.width = a == null ? '0' : Math.min(100, (a / FR[i].to) * 100) + '%';
    }
    const b = bus.st[selId].b;
    if (b)
      LAYOUT[selId].forEach((l, i) => {
        T('by' + i, hex(b[i] ?? 0));
        const q = $('bi' + i).children;
        for (let k = 0; k < q.length; k++) q[k].className = (b[i] >> +q[k].textContent[1]) & 1 ? 'on' : '';
      });
    $('n-pi').setAttribute('class', FLT.vision ? 'off' : '');
    $('n-h7').setAttribute('class', FLT.busoff ? 'off' : '');
    $('n-f1').setAttribute('class', FLT.bcm ? 'off' : '');
    $('n-cam').setAttribute('class', FLT.cam ? 'off' : '');
    if ($('clogP').getAttribute('aria-pressed') == 'true')
      T(
        'clog',
        cl
          .slice(-60)
          .reverse()
          .map(
            f =>
              `${(f.t / 1000).toFixed(2).padStart(7)}  ${hex(f.id, 3)} [${f.b.length}] ${f.b.map(v => hex(v)).join(' ')}${f.node == 'PC' ? '  PC' : ''}`,
          )
          .join('\n'),
      );
  }
  parts.hmi.g.userData.led.material.emissiveIntensity = B.view && (B.view.aeb || B.view.mode == 3) ? 2 : 0;
  parts.stop.g.userData.cap.position.y = FLT.estop ? 1.72 : 1.95;
  if (studioView() || A.view == 'driver' || window.__still) drawHmi();
}
