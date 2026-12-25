// Hành vi mô phỏng. PROPOSED SIMULATION FSM — NOT PRODUCTION FIRMWARE.
// Kết quả camera lấy từ hình học cảnh 3D cộng nhiễu, KHÔNG chạy mô hình AI.
import {PI, clamp, wrap, lerp, gauss} from './core.js';
import {at, near, ds, LEN, LW, crossDist, solids, U, E} from './road.js';
import {KIND, objs, obb, hit, stepObjs} from './objects.js';
import {DIM, OPT} from './robot.js';
import {power, PW, PACKS} from './power.js';
import {bus, FR, Rx, enc, hex} from './can.js';
export const DT = 10,
  K = 1 / 3.6; // mọi đại lượng là SI: m, m/s; K đổi km/h thật sang m/s, không nhân tỷ lệ
export const VMAX = 5.4; // km/h, tốc độ tối đa giả định của robot
export const PAR = {
  cruise: 4,
  fov: 66,
  lat: 60,
  light: 'day',
  gap: 0.14,
  kp: 2.5,
  pre: 0,
  pre0: 0.01,
  lka: true,
  tsr: true,
  aeb: true,
  avoid: false,
};
export const PHYS = {acc: 0.95, dec: 1.2, aeb: 3.3, stop: 2.1, coast: 0.55, steer: (28 * PI) / 180, slew: (320 * PI) / 180}; // Estimated
export const FLT = {cam: false, frz: false, vision: false, bcm: false, busoff: false, estop: false};
export const S = {},
  V_ = {},
  Ce = {},
  B = {}; // xe, Vision, Central, BCM
export const LOG = [];
export const say = (m, k = '') => {
  LOG.push({t: S.t, m, k});
  if (LOG.length > 160) LOG.shift();
  S.logN++;
};
export const MODE = {IDLE: 0, READY: 1, ASSIST_ACTIVE: 2, AEB_BRAKING: 2, FAULT_STOP: 3};
export const keys = {u: 0, d: 0, l: 0, r: 0};
const rx = {};
bus.subs = [
  {node: 'Central', on: (f, t) => (rx[f.id] && f.id != 0x200 ? rx[f.id].on(f.b, t) : null)},
  {node: 'BCM', on: (f, t) => (f.id == 0x200 ? rx[0x200].on(f.b, t) : null)},
];
export {rx};
export function reset(start = {}) {
  for (const i in FR) rx[i] = new Rx(+i);
  bus.reset();
  LOG.length = 0;
  const p = at(start.s || 0, LW / 2 + (start.off || 0));
  Object.assign(S, {
    t: 0,
    logN: 0,
    x: 0,
    z: 0,
    h: wrap(p.h + ((start.dh || 0) * PI) / 180),
    v: 0,
    steer: 0,
    cmd: 0,
    vt: 0,
    a: 0,
    pitch: 0,
    roll: 0,
    roll2: 0,
    brakeOn: false,
    push: 0,
    pushT: 0,
    hits: 0,
    hitO: null,
    s: start.s || 0,
    o: LW / 2,
    trail: [],
    dist: 0,
    laps: 0,
    maxE: 0,
  });
  S.x = p.x - (Math.cos(S.h) * DIM.wb) / 2;
  S.z = p.z - (Math.sin(S.h) * DIM.wb) / 2;
  derive();
  Object.assign(V_, {
    q: [],
    cur: null,
    dets: [],
    lane: null,
    hz: null,
    hzId: null,
    sign: {has: false, lim: 0},
    see: {},
    plan: null,
    cap: 0,
    lastOk: true,
    prev: {},
  });
  Object.assign(Ce, {
    st: 'IDLE',
    why: 'mới khởi động, chờ frame hợp lệ',
    at: 0,
    armed: false,
    clr: 0,
    int: 0,
    okT: 0,
    lim: null,
    set: 0,
    busoff: false,
    sawOff: false,
    lkaOn: false,
    manT: -1e9,
    lkaT: -1e9,
    hist: [],
    trk: 0,
    err: 0,
    vk: 1,
  });
  PW.w1 = 0;
  PW.used = 0;
  PW.soc = start.soc ?? PW.base ?? 0.85;
  PW.rate = start.rate ?? PW.urate ?? 1;
  PW.warn = 0;
  power(0, 0, 0);
  Object.assign(B, {btn: 0, pend: null, view: null, lost: false});
}
function derive() {
  const c = Math.cos(S.h),
    s = Math.sin(S.h);
  S.cx = S.x + (c * DIM.wb) / 2;
  S.cz = S.z + (s * DIM.wb) / 2;
  S.fx = S.x + c * DIM.wb;
  S.fz = S.z + s * DIM.wb;
  S.box = {x: S.cx, z: S.cz, h: S.h, a: DIM.nose, b: DIM.half};
  const n = near(S.fx, S.fz, S.s, 1.6 * LW + 0.6) || near(S.fx, S.fz, null, 9, S.h);
  if (n) {
    S.s = n.s;
    S.o = n.o;
  }
  S.e = S.o - LW / 2;
}
export const pressAssist = () => {
  B.pend = {v: B.btn ? 0 : 1, t: S.t + 30};
};
export function enter(st, why) {
  if (Ce.st == st) return;
  Ce.hist.unshift({t: S.t, a: Ce.st, b: st, why});
  if (Ce.hist.length > 12) Ce.hist.pop();
  say(`${Ce.st} → ${st}: ${why}`, st == 'FAULT_STOP' || st == 'AEB_BRAKING' ? 'bad' : 'fsm');
  Ce.st = st;
  Ce.why = why;
  Ce.at = S.t;
}

/* ---------- Vision ECU ---------- */
const cut = (ax, az, bx, bz, B) => {
  const c = Math.cos(B.h),
    s = Math.sin(B.h),
    L = (x, z) => [(x - B.x) * c + (z - B.z) * s, -(x - B.x) * s + (z - B.z) * c],
    [x0, y0] = L(ax, az),
    [x1, y1] = L(bx, bz);
  let t0 = 0,
    t1 = 1;
  for (const [p, d, r] of [
    [x0, x1 - x0, B.a],
    [y0, y1 - y0, B.b],
  ]) {
    if (Math.abs(d) < 1e-6) {
      if (Math.abs(p) > r) return null;
      continue;
    }
    let a = (-r - p) / d,
      b = (r - p) / d;
    if (a > b) [a, b] = [b, a];
    t0 = Math.max(t0, a);
    t1 = Math.min(t1, b);
    if (t0 > t1) return null;
  }
  return t0;
};
export const camPos = () => ({x: S.cx + Math.cos(S.h) * DIM.cam[0], z: S.cz + Math.sin(S.h) * DIM.cam[0], y: DIM.cam[1]});
const COND = {
  day: () => 1,
  dusk: () => 0.92,
  night: f => 0.86 * Math.exp(-Math.max(0, f / U - 120) / 330),
  fog: f => Math.exp(-f / U / 235),
};
function detect(o) {
  const k = KIND[o.t],
    c = camPos(),
    dx = o.px - c.x,
    dz = o.pz - c.z,
    ch = Math.cos(S.h),
    sh = Math.sin(S.h),
    f = dx * ch + dz * sh,
    sd = -dx * sh + dz * ch;
  if (f < 0.08) return null;
  const sign = k.sign != null,
    hw = sign ? 4.6 * U : Math.abs((k.l / 2) * Math.sin(o.ph - S.h)) + Math.abs((k.w / 2) * Math.cos(o.ph - S.h)),
    half = (PAR.fov * PI) / 360,
    T = Math.tan(half),
    lim = f * T;
  if (sd - hw > lim || sd + hw < -lim) return null;
  if (sign && Math.cos(o.ph - S.h) < 0.55) return null;
  const H = sign ? 9.2 * U : k.h,
    y0 = sign ? 26 * U : k.h * 0.6;
  if (!sign && k.h < DIM.cam[1] - f * Math.tan(Math.atan((T * 9) / 16) + (DIM.pitch * PI) / 180)) return null;
  const seen = clamp((Math.min(sd + hw, lim) - Math.max(sd - hw, -lim)) / (2 * hw), 0, 1),
    r = 640,
    fp = r / 2 / T,
    px = (H / f) * fp;
  if (px < 4) return null;
  let free = 0;
  for (const q of [-0.6, 0, 0.6]) {
    const tx = o.px - sh * hw * q,
      tz = o.pz + ch * hw * q;
    let bl = false;
    for (const b of solids) {
      const t = cut(c.x, c.z, tx, tz, {x: b.x, z: b.z, h: 0, a: b.w / 2, b: b.d / 2});
      if (t != null) {
        bl = true;
        break;
      }
    }
    if (!bl)
      for (const p of objs)
        if (p != o && KIND[p.t].sign == null) {
          const t = cut(c.x, c.z, tx, tz, obb(p));
          if (t != null && lerp(c.y, y0, t) < KIND[p.t].h) {
            bl = true;
            break;
          }
        }
    if (!bl) free++;
  }
  const vis = (free / 3) * seen;
  if (vis < 0.15) return null;
  const conf = clamp(
    (1 - Math.exp(-(px - 3) / 9)) * COND[PAR.light](f) * (0.4 + 0.6 * vis) * (sign ? Math.cos(o.ph - S.h) : 1) + gauss() * 0.012,
    0,
    0.99,
  );
  return {
    id: o.id,
    o,
    k,
    f,
    sd,
    px,
    vis,
    conf,
    dist:
      Math.max(
        0,
        f - (DIM.nose - DIM.cam[0]) - (sign ? 0 : Math.abs((k.l / 2) * Math.cos(o.ph - S.h)) + Math.abs((k.w / 2) * Math.sin(o.ph - S.h))),
      ) *
      (1 + gauss() * 0.012),
  };
}
const sm = x => {
  x = clamp(x, 0, 1);
  return x * x * x * (x * (x * 6 - 15) + 10);
};
export const shiftAt = (s, p = V_.plan) => {
  if (!p) return 0;
  const d = ds(p.s0, s);
  return d < 0 ? 0 : p.lat * (d < p.b ? sm(d / p.a) : 1 - sm((d - p.b) / (p.c - p.b)));
};
export const refLat = s => LW / 2 + shiftAt(s);
const need = c => c * (0.16 + PAR.lat / 1000 + 0.05) + (c * c) / (2 * PHYS.aeb * 0.8) + PAR.gap;
export const hazardDist = () => need(Math.max(0, S.v));
function frame() {
  // một khung hình 20 fps
  const L = S.v * (PAR.lat / 1000 + PAR.pre) + PAR.pre0,
    n = {s: S.s, o: S.o},
    pv = at(n.s + L),
    sl = (shiftAt(n.s + L + 0.04) - shiftAt(n.s + L - 0.04)) / 0.08;
  const e = refLat(n.s) - n.o,
    psi = wrap(pv.h + Math.atan(sl) - S.h),
    cr = crossDist(S.s),
    dim = PAR.light == 'fog' ? 0.8 : PAR.light == 'night' ? 0.88 : 1,
    ok = Math.abs(e) < LW * 0.92 && Math.abs(psi) < 1;
  const lane = {
    ok,
    off: e * 1000 + gauss() * (E.real ? 6 : 2),
    psi: (psi * 180) / PI + gauss() * 0.25,
    conf: ok ? clamp(0.97 * dim * (1 - Math.abs(n.o - LW / 2) / (LW * 2)) * (cr < 60 * U ? 0.74 : 1) + gauss() * 0.01, 0, 0.99) : 0,
    e,
    k: pv.k,
    cross: cr < 60 * U,
  };
  const D = [];
  for (const o of objs) {
    const d = detect(o);
    if (d && d.conf >= 0.3) D.push(d);
  }
  /* nguy cơ phía trước: hành lang bám theo làn tham chiếu */
  let hz = null;
  const sn = S.s + DIM.nose - DIM.xf;
  for (const d of D) {
    d.use = d.conf >= 0.5;
    if (d.k.sign != null || !d.use) continue;
    const o = d.o,
      q = near(o.px, o.pz, S.s, Math.max(3.3, LW * 5), null);
    if (!q || q.q > LW * 2) continue;
    const P = at(q.s),
      a = o.ph - P.h,
      hl = Math.abs((d.k.l / 2) * Math.cos(a)) + Math.abs((d.k.w / 2) * Math.sin(a)),
      hw = Math.abs((d.k.l / 2) * Math.sin(a)) + Math.abs((d.k.w / 2) * Math.cos(a));
    const gap = ds(sn, q.s) - hl,
      lat = q.o - refLat(q.s),
      cl = Math.abs(lat) - hw - DIM.half,
      va = o.vx * Math.cos(P.h) + o.vz * Math.sin(P.h),
      vl = -o.vx * Math.sin(P.h) + o.vz * Math.cos(P.h),
      c = S.v - va + gauss() * 0.015,
      ttc = c > 0.04 ? gap / c : 99,
      lp = lat + vl * Math.min(ttc, 1.5),
      cp = Math.abs(lp) - hw - DIM.half;
    Object.assign(d, {gap, lat: q.o, va, vl, ttc, inn: cl < 0.022, cross: Math.sign(lat) != Math.sign(lp) || cp < 0.015});
    if (gap < -0.2) continue;
    const inC = d.inn || (ttc < 1.5 && d.cross && Math.abs(vl) > 0.04),
      was = V_.hzId == o.id;
    if (inC && (gap < need(Math.max(c, 0)) || (was && gap < 0.78 && va < 0.18)) && (!hz || gap < hz.gap)) hz = d;
  }
  /* thử nghiệm né vật cản: chỉ dịch tâm làn tham chiếu trong 0x100, không thêm frame mới */
  if (V_.plan && (ds(V_.plan.s0, S.s) > V_.plan.c || !PAR.avoid)) {
    if (PAR.avoid) say('Thử nghiệm né: đã về lại làn', 'exp');
    V_.plan = null;
  }
  if (PAR.avoid && !V_.plan && S.v > 0.2) {
    const b = D.filter(
      d =>
        d.use &&
        d.k.sign == null &&
        d.o.t != 'person' &&
        d.inn &&
        Math.hypot(d.o.vx, d.o.vz) < 0.03 &&
        d.gap > 0.7 &&
        d.gap < (E.real ? 9 : 2.5),
    ).sort((a, b) => a.gap - b.gap)[0];
    if (b) {
      const P = at(sn + b.gap + 0.1),
        w = Math.abs((b.k.l / 2) * Math.sin(b.o.ph - P.h)) + Math.abs((b.k.w / 2) * Math.cos(b.o.ph - P.h)),
        hl = Math.abs((b.k.l / 2) * Math.cos(b.o.ph - P.h)) + Math.abs((b.k.w / 2) * Math.sin(b.o.ph - P.h)),
        sh = Math.max(-(LW - 0.03), b.lat - w - DIM.half - (E.real ? 0.35 : 0.06) - LW / 2),
        A = Math.max(0.8, Math.min(b.gap - 0.16, -sh * 4.5)),
        end = b.gap + 2 * hl + 0.28;
      let straight = true;
      for (let q = 0; q < end + A; q += 0.15) if (Math.abs(at(sn + q).k) > 1 / (300 * U)) straight = false;
      const lo = LW / 2 + sh - DIM.half - 0.1,
        free = !D.some(
          d =>
            d.use &&
            d.k.sign == null &&
            d != b &&
            d.lat < LW * 0.17 &&
            d.lat > -LW * 0.95 &&
            d.lat + d.k.w > lo &&
            d.gap > -0.3 &&
            d.gap < end + (E.real ? 14 : 2.3),
        ),
        x = crossDist(S.s + b.gap) > 140 * U,
        far = b.gap - 0.16 >= -sh * 3;
      const why = !straight ? 'đoạn cong' : !x ? 'gần ngã tư' : !free ? 'làn ngược có vật' : !far ? 'phát hiện quá gần' : '';
      if (!why) {
        V_.plan = {s0: S.s + Math.max(0, b.gap - 0.16 - A), a: A, b: b.gap + DIM.nose - DIM.xf + 2 * hl + 0.16, lat: sh};
        V_.plan.b -= Math.max(0, b.gap - 0.16 - A);
        V_.plan.c = V_.plan.b + Math.max(1.35, -sh * 3.5);
        say('Thử nghiệm né: dịch tâm làn tham chiếu sang trái ' + Math.round(-sh * 100) + ' cm', 'exp');
      } else if (V_.noWhy != why + b.id) {
        V_.noWhy = why + b.id;
        say('Thử nghiệm né: không né vì ' + why + ', để AEB xử lý', 'exp');
      }
    }
  }
  /* biển báo: cần 3 khung liên tiếp, đúng phía bên phải làn xe */
  for (const d of D) {
    if (d.k.sign == null) continue;
    const q = near(d.o.px, d.o.pz, S.s, Math.max(3.3, LW * 6), S.h);
    d.right = !!q && q.o > LW / 2 && q.o < LW * 2.5;
    d.use = d.conf >= 0.6 && d.px >= 13;
  }
  const sg = D.filter(d => d.k.sign != null && d.use && d.right).sort((a, b) => a.f - b.f)[0];
  for (const i in V_.see) if (!sg || +i != sg.id) delete V_.see[i];
  if (sg) {
    V_.see[sg.id] = (V_.see[sg.id] || 0) + 1;
    if (V_.see[sg.id] == 3) {
      const v = sg.k.sign;
      if ((V_.sign.has ? V_.sign.lim : 0) != v) {
        V_.sign = {has: v > 0, lim: v};
        say(v ? `Vision xác nhận biển giới hạn ${v} km/h` : 'Vision xác nhận hết giới hạn tốc độ', 'tsr');
      }
    }
  }
  V_.hzId = hz ? hz.id : null;
  return {
    t: S.t,
    lane,
    dets: D,
    hz: hz ? {id: hz.id, gap: hz.gap, ttc: hz.ttc, conf: hz.conf, cls: hz.k.cls} : null,
    sign: {...V_.sign},
    scene: clamp(0.95 * (PAR.light == 'fog' ? 0.78 : PAR.light == 'night' ? 0.86 : 1) + gauss() * 0.01, 0, 0.99),
  };
}
function vision() {
  const t = S.t;
  if (t % 50 == 10 && !FLT.vision) {
    if (!FLT.frz && !FLT.cam) V_.q.push(frame());
  }
  while (V_.q.length && t - V_.q[0].t >= PAR.lat) V_.cur = V_.q.shift();
  const c = V_.cur;
  if (t % 50 == 0 && !FLT.vision) {
    const age = c ? t - c.t : 1e9,
      okS = !FLT.cam && c,
      okA = okS && age < 150,
      okL = okS && age < 150 && c.lane.ok,
      okT = okS && age < 300;
    V_.age = age;
    V_.okL = okL;
    V_.okA = okA;
    bus.send('Vision', 0x080, enc[0x080]({valid: okA, hazard: okA && !!c.hz, conf: okA ? (c.hz ? c.hz.conf : c.scene) * 100 : 0}), t);
    bus.send('Vision', 0x100, enc[0x100]({valid: okL, off: okL ? c.lane.off : 0, psi: okL ? c.lane.psi : 0}), t);
    if (t % 100 == 0) bus.send('Vision', 0x180, enc[0x180]({valid: okT, has: okT && c.sign.has, lim: okT ? c.sign.lim : 0}), t);
  }
}
/* ---------- BCM ---------- */
function bcm() {
  const t = S.t;
  if (FLT.bcm) {
    B.lost = true;
    return;
  }
  if (B.pend && t >= B.pend.t) {
    B.btn = B.pend.v;
    B.pend = null;
    say(B.btn ? 'BCM: bấm nút, ASSIST_REQ=1' : 'BCM: bấm nút, ASSIST_REQ=0', 'bcm');
  }
  const r = rx[0x200];
  if (r.tick(t)) say('BCM: mất 0x200, xoá trạng thái trên màn hình', 'bad');
  B.lost = r.state != 'hợp lệ';
  B.view = B.lost ? null : r.d;
  if (t % 100 == 50) bus.send('BCM', 0x280, enc[0x280]({req: B.btn}), t);
}
/* ---------- Central ECU ---------- */
function central(dt) {
  const t = S.t,
    a = rx[0x080],
    l = rx[0x100],
    T = rx[0x180],
    b = rx[0x280];
  for (const r of [a, l, T, b]) if (r.tick(t)) say(`Central: 0x${hex(r.id, 3)} timeout sau ${r.f.to} ms`, 'bad');
  if (FLT.busoff && !Ce.busoff) {
    Ce.busoff = true;
    say('Central: bus-off', 'bad');
  }
  if (!FLT.busoff && Ce.busoff && Ce.st != 'FAULT_STOP') Ce.busoff = false;
  const okA = a.ok,
    okL = l.ok,
    okT = T.ok,
    okB = b.ok,
    req = okB && b.d.req,
    mv = S.v > 0.02,
    hz = okA && a.d.hazard && a.d.conf >= 60 && PAR.aeb,
    all = okA && okL && okB && !FLT.busoff;
  Ce.okT = all ? Ce.okT + DT : 0;
  const bad = FLT.busoff
    ? 'bus-off'
    : !okA
      ? `0x080 AEB ${a.state}`
      : !okL
        ? `0x100 LKA ${l.state}`
        : !okB
          ? `0x280 yêu cầu BCM ${b.state}`
          : Ce.trk > 1800
            ? 'xe không theo lệnh tốc độ'
            : PW.warn == 2
              ? 'pin cạn, dừng để bảo vệ pin'
              : '';
  switch (Ce.st) {
    case 'IDLE':
      if (all) enter('READY', '0x080, 0x100 và 0x280 đều hợp lệ');
      Ce.armed = false;
      break;
    case 'READY':
      if (!all) {
        enter('IDLE', bad);
        break;
      }
      if (!req) Ce.armed = true;
      else if (Ce.armed) enter('ASSIST_ACTIVE', 'ASSIST_REQ từ 0 lên 1');
      break;
    case 'ASSIST_ACTIVE':
      if (bad) {
        Ce.sawOff = false;
        enter('FAULT_STOP', bad);
      } else if (!req) {
        Ce.armed = true;
        enter('READY', 'ASSIST_REQ về 0');
      } else if (hz) enter('AEB_BRAKING', `HAZARD=1, tin cậy ${a.d.conf} %`);
      break;
    case 'AEB_BRAKING':
      if (bad) {
        Ce.sawOff = false;
        enter('FAULT_STOP', bad);
        break;
      }
      if (!req) {
        Ce.armed = true;
        enter('READY', 'ASSIST_REQ về 0');
        break;
      }
      Ce.clr = hz ? 0 : Ce.clr + DT;
      if (Ce.clr >= 800) enter('ASSIST_ACTIVE', 'HAZARD=0 trong 0,8 giây');
      break;
    case 'FAULT_STOP':
      if (okB && !req && !mv) Ce.sawOff = true;
      Ce.trk = 0;
      if (Ce.sawOff && Ce.okT >= 500 && !mv) {
        Ce.busoff = false;
        Ce.armed = true;
        enter('READY', 'đầu vào hợp lệ lại, đã nhận yêu cầu tắt');
      }
      break;
  }
  if (Ce.st != 'AEB_BRAKING') Ce.clr = 0;
  const run = Ce.st == 'ASSIST_ACTIVE' || Ce.st == 'AEB_BRAKING';
  /* TSR: mất hiệu lực thì bỏ giới hạn cũ nhưng không tự tăng tốc */
  const lim = PAR.tsr && okT && T.d.has ? T.d.lim : null;
  if (run && PAR.tsr && !okT) Ce.hold = Ce.hold ?? Math.min(PAR.cruise, S.v / K);
  else Ce.hold = null;
  Ce.lim = lim;
  let set = Math.min(PAR.cruise, VMAX, lim ?? 1e9, Ce.hold ?? 1e9);
  if (PW.warn == 1) set *= 0.5;
  if (Ce.st != 'ASSIST_ACTIVE') set = 0;
  Ce.set = set;
  let vt = set * K,
    dec = PHYS.dec,
    acc = PHYS.acc;
  if (Ce.st == 'AEB_BRAKING') dec = PHYS.aeb;
  if (Ce.st == 'FAULT_STOP') dec = PHYS.stop;
  let cmd = S.cmd;
  Ce.man = false;
  const m = keys.u || keys.d || keys.l || keys.r,
    man = !run && Ce.st != 'FAULT_STOP' && (m || Ce.manT > t - 400);
  if ((run || (S.v > 0.04 && !man)) && PAR.lka && okL) {
    const e = l.d.off / 1000,
      p = (l.d.psi * PI) / 180;
    Ce.int = clamp(Ce.int + clamp(e, -0.1, 0.1) * dt * 2, -0.05, 0.05);
    cmd = p + clamp(Math.atan((PAR.kp * e) / (S.v + 0.42)), -0.6, 0.6) + (S.v > 0.1 ? Ce.int : 0);
    if (Math.abs(e) > 0.015 || Math.abs(p) > 0.045) Ce.lkaT = t;
  } else if (run && !PAR.lka) {
    cmd = 0;
    Ce.int = 0;
  } else if (man) {
    {
      if (m) Ce.manT = t;
      Ce.man = true;
      vt = (keys.u - keys.d * 0.6) * 0.95;
      dec = 200;
      cmd = (keys.r - keys.l) * PHYS.steer * 0.8;
    }
  }
  Ce.lkaOn = run && PAR.lka && t - Ce.lkaT < 350;
  S.cmd = clamp(cmd, -PHYS.steer, PHYS.steer);
  S.vt = vt;
  S.dec = dec;
  S.acc = acc;
  Ce.trk = Ce.st == 'ASSIST_ACTIVE' && vt - S.v > 0.45 ? Ce.trk + DT : 0;
  Ce.err =
    (okA ? 0 : 1) |
    (okL ? 0 : 2) |
    (okT ? 0 : 4) |
    (okB ? 0 : 8) |
    (Ce.busoff ? 16 : 0) |
    (Ce.trk > 1800 || (Ce.st == 'FAULT_STOP' && /tốc độ|pin/.test(Ce.why)) ? 32 : 0);
  if (t % 50 == 20)
    bus.send(
      'Central',
      0x200,
      enc[0x200]({mode: MODE[Ce.st], aeb: Ce.st == 'AEB_BRAKING', lka: Ce.lkaOn, tsr: run && lim != null, lim: lim || 0, err: Ce.err}),
      t,
    );
}
/* ---------- động học ---------- */
function move(dt) {
  /* không có encoder: chạy hở vòng, tốc độ tỷ lệ điện áp pin */ const kv = OPT.enc ? 1 : (PW.v / PACKS[PW.pack].vn) * 0.93;
  Ce.vk = kv;
  const vt = S.vt * kv;
  let a = clamp((vt - S.v) * 5, -S.dec, S.acc);
  if (vt < 0 || S.v < 0) a = clamp((vt - S.v) * 5, -2, 2);
  if (FLT.estop) a = S.v > 0 ? -PHYS.coast : S.v < 0 ? PHYS.coast : 0;
  const v0 = S.v;
  S.v += a * dt;
  if ((FLT.estop && v0 * S.v < 0) || (Math.abs(S.v) < 0.006 && S.vt == 0)) S.v = 0;
  S.a += ((S.v - v0) / dt - S.a) * 0.12;
  S.brakeOn = (a < -0.4 && v0 > 0.01) || Ce.st == 'AEB_BRAKING' || Ce.st == 'FAULT_STOP';
  S.steer += clamp(S.cmd - S.steer, -PHYS.slew * dt, PHYS.slew * dt);
  const ox = S.x,
    oz = S.z,
    oh = S.h;
  S.h = wrap(S.h + ((S.v * Math.tan(S.steer)) / DIM.wb) * dt);
  S.x += Math.cos(S.h) * S.v * dt;
  S.z += Math.sin(S.h) * S.v * dt;
  if (S.pushT > 0) {
    S.pushT -= dt;
    const p = S.push * Math.min(1, S.v / 0.4);
    S.x -= Math.sin(S.h) * p * dt;
    S.z += Math.cos(S.h) * p * dt;
    S.h = wrap(S.h + S.push * 0.6 * dt);
  }
  const s0 = S.s;
  derive();
  let h = null;
  for (const q of solids)
    if (Math.abs(q.x - S.cx) < q.w / 2 + 0.3 && Math.abs(q.z - S.cz) < q.d / 2 + 0.3) {
      const b = {x: q.x, z: q.z, h: 0, a: q.w / 2, b: q.d / 2};
      if (hit(S.box, b)) {
        h = S.hitO && S.hitO._q == q ? S.hitO : {t: 'solid', _b: b, _q: q};
        break;
      }
    }
  if (!h)
    for (const o of objs)
      if (Math.abs(o.px - S.cx) + Math.abs(o.pz - S.cz) < k9(o) && hit(S.box, obb(o))) {
        h = o;
        break;
      }
  if (h) {
    if (S.hitO != h) {
      S.hitO = h;
      S.hits++;
      say(`VA CHẠM với ${KIND[h.t].cls} ở ${Math.abs(v0).toFixed(2).replace('.', ',')} m/s`, 'bad');
    }
    S.x = ox;
    S.z = oz;
    S.h = oh;
    S.v = 0;
    derive();
  } else if (S.hitO && !hit(S.box, S.hitO._b || obb(S.hitO), 0.06)) S.hitO = null;
  const d = ds(s0, S.s);
  S.dist += S.v * dt;
  if (S.s < s0 - LEN / 2) S.laps++;
  S.roll2 += (S.v * dt) / DIM.r;
  S.pitch = 0;
  S.roll = 0;
  S.e = S.o - LW / 2;
  if (S.t % 60 == 0 && S.v > 0.01) {
    S.trail.push(S.cx, S.cz);
    if (S.trail.length > 700) S.trail.splice(0, 2);
  }
}
const k9 = o => KIND[o.t].l + KIND[o.t].w + 0.6;
export function tick() {
  S.t += DT;
  const dt = DT / 1000;
  stepObjs(dt, S.t / 1000, {box: S.box, s: S.s, v: S.v});
  bus.off.Vision = FLT.vision;
  bus.off.BCM = FLT.bcm;
  bus.off.Central = FLT.busoff;
  vision();
  bcm();
  bus.flush(S.t);
  central(dt);
  bus.flush(S.t);
  power(dt, S.v, Math.abs(S.cmd - S.steer) + Math.abs(S.steer) * 0.2, true, FLT.estop);
  const w0 = PW.w1 || 0;
  if (PW.warn == 2) PW.rate = 1;
  if (PW.warn > w0) {
    PW.w1 = PW.warn;
    say(PW.warn == 2 ? 'Pin cạn' : 'Cảnh báo pin yếu, giảm tốc độ còn một nửa', 'bad');
  }
  move(dt);
}
export const shove = d => {
  S.push = d * 0.3 * (E.real ? 2.4 : 1);
  S.pushT = 0.42;
  say(d < 0 ? 'Tác động: đẩy xe lệch trái' : 'Tác động: đẩy xe lệch phải', 'act');
};
